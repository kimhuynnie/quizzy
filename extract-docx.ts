import { escapeTex, ommlToLatex } from "./omml";

interface Level {
  format: string;
  text: string;
  start: number;
}

const QUESTION_START = /^(?:(?:câu|question)\s*\d|\d+(?:\.\d+)*[.:)](?:\s|$))/iu;
const WRAPPERS = new Set([
  "w:hyperlink",
  "w:ins",
  "w:smartTag",
  "w:sdt",
  "w:sdtContent",
  "w:fldSimple",
  "w:moveTo",
]);

function child(el: Element, name: string): Element | null {
  for (const item of Array.from(el.children)) if (item.nodeName === name) return item;
  return null;
}

function val(el: Element | null): string | null {
  return el ? el.getAttribute("w:val") : null;
}

function isOn(el: Element | null): boolean {
  if (!el) return false;
  const value = val(el);
  return value !== "0" && value !== "false" && value !== "none";
}

/** Chữ được làm nổi bật (đậm, tô màu, gạch chân) thường là cách đề đánh dấu đáp án đúng. */
function isEmphasized(rPr: Element | null): boolean {
  if (!rPr) return false;
  if (isOn(child(rPr, "w:b")) || isOn(child(rPr, "w:u")) || isOn(child(rPr, "w:highlight"))) {
    return true;
  }
  const color = val(child(rPr, "w:color"));
  return color !== null && color !== "auto" && color.toLowerCase() !== "000000";
}

function roman(value: number): string {
  const table: [number, string][] = [
    [1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"],
    [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"],
  ];
  let rest = value;
  let out = "";
  for (const [amount, symbol] of table) {
    while (rest >= amount) {
      out += symbol;
      rest -= amount;
    }
  }
  return out;
}

function formatCounter(value: number, format: string): string {
  switch (format) {
    case "upperLetter":
      return String.fromCharCode(65 + ((value - 1) % 26));
    case "lowerLetter":
      return String.fromCharCode(97 + ((value - 1) % 26));
    case "upperRoman":
      return roman(value);
    case "lowerRoman":
      return roman(value).toLowerCase();
    default:
      return String(value);
  }
}

function parseNumbering(xml: Document | null): Map<string, Map<number, Level>> {
  const result = new Map<string, Map<number, Level>>();
  if (!xml) return result;
  const abstracts = new Map<string, Map<number, Level>>();
  for (const abstract of Array.from(xml.getElementsByTagName("w:abstractNum"))) {
    const levels = new Map<number, Level>();
    for (const level of Array.from(abstract.getElementsByTagName("w:lvl"))) {
      levels.set(Number(level.getAttribute("w:ilvl") ?? 0), {
        format: val(child(level, "w:numFmt")) ?? "decimal",
        text: val(child(level, "w:lvlText")) ?? "",
        start: Number(val(child(level, "w:start")) ?? 1),
      });
    }
    abstracts.set(abstract.getAttribute("w:abstractNumId") ?? "", levels);
  }
  for (const num of Array.from(xml.getElementsByTagName("w:num"))) {
    const levels = abstracts.get(val(child(num, "w:abstractNumId")) ?? "");
    if (levels) result.set(num.getAttribute("w:numId") ?? "", levels);
  }
  return result;
}

/** Đọc file DOCX ngay trên trình duyệt: chữ, số thứ tự tự động và công thức Word. */
export async function extractDocxText(file: File): Promise<string> {
  const { default: JSZip } = await import("jszip");
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const documentXml = await zip.file("word/document.xml")?.async("string");
  if (!documentXml) throw new Error("File DOCX không hợp lệ.");
  const numberingXml = await zip.file("word/numbering.xml")?.async("string");
  const parser = new DOMParser();
  const xml = parser.parseFromString(documentXml, "application/xml");
  const numbering = parseNumbering(
    numberingXml ? parser.parseFromString(numberingXml, "application/xml") : null,
  );
  const counters = new Map<string, number[]>();

  const numberPrefix = (paragraph: Element): string => {
    const pPr = child(paragraph, "w:pPr");
    const numPr = pPr ? child(pPr, "w:numPr") : null;
    const numId = numPr ? val(child(numPr, "w:numId")) : null;
    if (!numPr || !numId || numId === "0") return "";
    const levelIndex = Number(val(child(numPr, "w:ilvl")) ?? 0);
    const levels = numbering.get(numId);
    const level = levels?.get(levelIndex);
    if (!level || level.format === "bullet" || level.format === "none") return "";
    if (level.format === "decimal") {
      // Câu mới: các danh sách A, B, C, D bắt đầu lại từ A.
      for (const [id, values] of counters) {
        const formats = numbering.get(id);
        values.forEach((_, index) => {
          if (formats?.get(index)?.format.endsWith("Letter")) values[index] = 0;
        });
      }
    }
    const values = counters.get(numId) ?? [];
    const before = values[levelIndex];
    values[levelIndex] = (before === undefined || before === 0 ? level.start - 1 : before) + 1;
    values.length = levelIndex + 1;
    counters.set(numId, values);
    const label = level.text.replace(/%(\d)/g, (_, digit: string) => {
      const index = Number(digit) - 1;
      return formatCounter(values[index] ?? 1, levels?.get(index)?.format ?? "decimal");
    });
    return label ? `${label} ` : "";
  };

  const resetLetters = () => {
    for (const [id, values] of counters) {
      const formats = numbering.get(id);
      values.forEach((_, index) => {
        if (formats?.get(index)?.format.endsWith("Letter")) values[index] = 0;
      });
    }
  };

  const lines: string[] = [];
  for (const paragraph of Array.from(xml.getElementsByTagName("w:p"))) {
    let text = "";
    let runs = 0;
    let emphasized = 0;

    const walk = (el: Element) => {
      for (const node of Array.from(el.children)) {
        const name = node.nodeName;
        if (name === "w:r") {
          const rPr = child(node, "w:rPr");
          const align = rPr ? val(child(rPr, "w:vertAlign")) : null;
          let piece = "";
          for (const item of Array.from(node.children)) {
            switch (item.nodeName) {
              case "w:t":
                piece += item.textContent ?? "";
                break;
              case "w:tab":
                piece += "   ";
                break;
              case "w:br":
              case "w:cr":
                piece += "\n";
                break;
              case "w:noBreakHyphen":
                piece += "-";
                break;
              case "w:sym":
                piece += "\uFFFD";
                break;
              case "w:drawing":
              case "w:object":
              case "w:pict":
                piece += " [hình/công thức dạng ảnh] ";
                break;
              default:
                break;
            }
          }
          if (piece.trim()) {
            runs += 1;
            if (isEmphasized(rPr)) emphasized += 1;
          }
          if (align === "superscript" && piece.trim()) text += `$^{${escapeTex(piece.trim())}}$`;
          else if (align === "subscript" && piece.trim()) text += `$_{${escapeTex(piece.trim())}}$`;
          else text += piece;
        } else if (name === "m:oMath") {
          text += `$${ommlToLatex(node)}$`;
        } else if (name === "m:oMathPara") {
          for (const math of Array.from(node.children)) {
            if (math.nodeName === "m:oMath") text += `$${ommlToLatex(math)}$`;
          }
        } else if (WRAPPERS.has(name)) {
          walk(node);
        }
      }
    };
    walk(paragraph);

    const prefix = numberPrefix(paragraph);
    if (!prefix && QUESTION_START.test(text.trim())) resetLetters();
    const content = `${prefix}${text}`;
    if (!content.trim()) continue;
    const marked = runs > 0 && emphasized === runs;
    lines.push(`${marked ? "*" : ""}${content}`);
  }
  return lines.join("\n");
}
