export interface PdfItem {
  str: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Line {
  y: number;
  height: number;
  items: PdfItem[];
}

const STARTS_NEW = /^(?:\*?[A-Ea-e][.)]\s|(?:câu|question)\s*\d|\d+(?:\.\d+)*[.:)]\s|đáp\s*án)/iu;
const PAGE_NUMBER = /^(?:trang|page)?\s*\d+(?:\s*\/\s*\d+)?$/iu;

/**
 * Ghép các mảnh chữ của một trang PDF thành dòng theo vị trí.
 * Chỉ số trên/dưới được ghi lại bằng ^ và _ đúng như vị trí của chúng, không tự suy đoán công thức.
 */
export function layoutPdfPage(items: PdfItem[]): string[] {
  const lines: Line[] = [];
  const sorted = items
    .filter((item) => item.str.trim() !== "")
    .sort((a, b) => b.height - a.height);

  for (const item of sorted) {
    let best: Line | null = null;
    for (const line of lines) {
      const distance = Math.abs(item.y - line.y);
      if (distance <= line.height * 0.6 && (!best || distance < Math.abs(item.y - best.y))) {
        best = line;
      }
    }
    if (best) best.items.push(item);
    else lines.push({ y: item.y, height: item.height || 10, items: [item] });
  }
  lines.sort((a, b) => b.y - a.y);

  const built = lines.map((line) => {
    const parts = [...line.items].sort((a, b) => a.x - b.x);
    let text = "";
    let previous: PdfItem | null = null;
    for (const item of parts) {
      const str = item.str;
      if (previous) {
        const gap = item.x - (previous.x + previous.width);
        const spaced = text.endsWith(" ") || str.startsWith(" ");
        if (gap > line.height * 3) text += spaced ? "  " : "   ";
        else if (gap > line.height * 0.18 && !spaced) text += " ";
      }
      const offset = item.y - line.y;
      const small = item.height < line.height * 0.8;
      const piece = str.trim();
      if (small && offset > line.height * 0.12) {
        text += piece.length > 1 ? `^{${piece}}` : `^${piece}`;
      } else if (small && offset < -line.height * 0.08) {
        text += piece.length > 1 ? `_{${piece}}` : `_${piece}`;
      } else {
        text += str;
      }
      previous = item;
    }
    const first = parts[0];
    const last = parts.at(-1);
    return {
      text: text.trim(),
      left: first ? first.x : 0,
      right: last ? last.x + last.width : 0,
      y: line.y,
      height: line.height,
    };
  });

  const content = built.filter(
    (line, index) =>
      line.text !== "" &&
      !((index === 0 || index === built.length - 1) && PAGE_NUMBER.test(line.text)),
  );
  if (content.length === 0) return [];

  const left = Math.min(...content.map((line) => line.left));
  const right = Math.max(...content.map((line) => line.right));
  const wrapAt = left + (right - left) * 0.9;

  // Dòng chạy hết lề phải rồi xuống dòng là một câu bị ngắt: nối lại.
  const result: string[] = [];
  let previous: (typeof content)[number] | null = null;
  for (const line of content) {
    const wrapped =
      previous !== null &&
      previous.right >= wrapAt &&
      previous.y - line.y < previous.height * 1.9 &&
      !STARTS_NEW.test(line.text);
    const lastIndex = result.length - 1;
    const lastText = result[lastIndex];
    if (wrapped && lastText !== undefined) result[lastIndex] = `${lastText} ${line.text}`;
    else result.push(line.text);
    previous = line;
  }
  return result;
}
