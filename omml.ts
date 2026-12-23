/** Chuyển công thức Word (OMML) sang LaTeX để hiển thị bằng KaTeX, giữ nguyên cấu trúc gốc. */

const NARY: Record<string, string> = {
  "∑": "\\sum",
  "∏": "\\prod",
  "∐": "\\coprod",
  "∫": "\\int",
  "∬": "\\iint",
  "∭": "\\iiint",
  "∮": "\\oint",
  "⋃": "\\bigcup",
  "⋂": "\\bigcap",
  "⋁": "\\bigvee",
  "⋀": "\\bigwedge",
};

const ACCENTS: Record<string, string> = {
  "\u0302": "\\hat",
  "\u0303": "\\tilde",
  "\u0304": "\\bar",
  "\u0305": "\\overline",
  "\u0307": "\\dot",
  "\u0308": "\\ddot",
  "\u20d7": "\\vec",
  "\u0306": "\\breve",
  "\u030c": "\\check",
};

const DELIMITERS: Record<string, string> = {
  "{": "\\{",
  "}": "\\}",
  "‖": "\\|",
  "⌊": "\\lfloor",
  "⌋": "\\rfloor",
  "⌈": "\\lceil",
  "⌉": "\\rceil",
  "〈": "\\langle",
  "〉": "\\rangle",
  "⟨": "\\langle",
  "⟩": "\\rangle",
};

export function escapeTex(text: string): string {
  return text.replace(/\\/g, "\\backslash ").replace(/([%#&$_{}])/g, "\\$1");
}

function child(el: Element, name: string): Element | null {
  for (const item of Array.from(el.children)) if (item.nodeName === name) return item;
  return null;
}

function childrenOf(el: Element, name: string): Element[] {
  return Array.from(el.children).filter((item) => item.nodeName === name);
}

function prop(el: Element, pr: string, name: string): string | null {
  const holder = child(el, pr);
  const item = holder ? child(holder, name) : null;
  return item ? item.getAttribute("m:val") : null;
}

function part(el: Element, name: string): string {
  const item = child(el, name);
  return item ? convertChildren(item) : "";
}

function delimiter(char: string | null, fallback: string): string {
  if (char === null) return fallback;
  if (char === "") return ".";
  return DELIMITERS[char] ?? char;
}

function convertChildren(el: Element): string {
  return Array.from(el.children).map(convert).join("");
}

function convert(el: Element): string {
  const name = el.nodeName;
  if (name.endsWith("Pr")) return "";
  switch (name) {
    case "m:r": {
      const text = childrenOf(el, "m:t")
        .map((item) => item.textContent ?? "")
        .join("");
      const rPr = child(el, "m:rPr");
      const normal = rPr ? child(rPr, "m:nor") : null;
      if (normal && normal.getAttribute("m:val") !== "0") return `\\text{${escapeTex(text)}}`;
      return escapeTex(text);
    }
    case "m:f":
      return `\\frac{${part(el, "m:num")}}{${part(el, "m:den")}}`;
    case "m:sSup":
      return `{${part(el, "m:e")}}^{${part(el, "m:sup")}}`;
    case "m:sSub":
      return `{${part(el, "m:e")}}_{${part(el, "m:sub")}}`;
    case "m:sSubSup":
      return `{${part(el, "m:e")}}_{${part(el, "m:sub")}}^{${part(el, "m:sup")}}`;
    case "m:sPre":
      return `{}_{${part(el, "m:sub")}}^{${part(el, "m:sup")}}{${part(el, "m:e")}}`;
    case "m:rad": {
      const degree = part(el, "m:deg");
      const hidden = prop(el, "m:radPr", "m:degHide");
      return degree && hidden !== "1" && hidden !== "on"
        ? `\\sqrt[${degree}]{${part(el, "m:e")}}`
        : `\\sqrt{${part(el, "m:e")}}`;
    }
    case "m:d": {
      const open = delimiter(prop(el, "m:dPr", "m:begChr"), "(");
      const close = delimiter(prop(el, "m:dPr", "m:endChr"), ")");
      const separator = prop(el, "m:dPr", "m:sepChr") ?? "|";
      const inner = childrenOf(el, "m:e")
        .map(convertChildren)
        .join(` \\middle${separator === "|" ? "|" : (DELIMITERS[separator] ?? separator)} `);
      return `\\left${open} ${inner} \\right${close}`;
    }
    case "m:m": {
      const rows = childrenOf(el, "m:mr").map((row) =>
        childrenOf(row, "m:e").map(convertChildren).join(" & "),
      );
      return `\\begin{matrix} ${rows.join(" \\\\ ")} \\end{matrix}`;
    }
    case "m:eqArr": {
      const rows = childrenOf(el, "m:e").map(convertChildren);
      return `\\begin{matrix} ${rows.join(" \\\\ ")} \\end{matrix}`;
    }
    case "m:nary": {
      const char = prop(el, "m:naryPr", "m:chr") ?? "∫";
      const operator = NARY[char] ?? `\\mathop{${char}}`;
      const sub = part(el, "m:sub");
      const sup = part(el, "m:sup");
      return `${operator}${sub ? `_{${sub}}` : ""}${sup ? `^{${sup}}` : ""}{${part(el, "m:e")}}`;
    }
    case "m:func": {
      const nameEl = child(el, "m:fName");
      const plain = nameEl && nameEl.children.length === 1 && nameEl.children[0]?.nodeName === "m:r";
      const fname = nameEl ? convertChildren(nameEl) : "";
      const shown = plain && /^[A-Za-z]+$/.test(fname) ? `\\operatorname{${fname}}` : fname;
      return `${shown}{${part(el, "m:e")}}`;
    }
    case "m:limLow": {
      const base = part(el, "m:e");
      const shown = /^[A-Za-z]+$/.test(base) ? `\\mathrm{${base}}` : base;
      return `\\mathop{${shown}}\\limits_{${part(el, "m:lim")}}`;
    }
    case "m:limUpp": {
      const base = part(el, "m:e");
      const shown = /^[A-Za-z]+$/.test(base) ? `\\mathrm{${base}}` : base;
      return `\\mathop{${shown}}\\limits^{${part(el, "m:lim")}}`;
    }
    case "m:acc": {
      const char = prop(el, "m:accPr", "m:chr") ?? "\u0302";
      return `${ACCENTS[char] ?? "\\hat"}{${part(el, "m:e")}}`;
    }
    case "m:bar": {
      const position = prop(el, "m:barPr", "m:pos");
      return `${position === "top" ? "\\overline" : "\\underline"}{${part(el, "m:e")}}`;
    }
    case "m:groupChr": {
      const position = prop(el, "m:groupChrPr", "m:pos");
      return `${position === "top" ? "\\overbrace" : "\\underbrace"}{${part(el, "m:e")}}`;
    }
    default:
      return convertChildren(el);
  }
}

export function ommlToLatex(el: Element): string {
  return convertChildren(el).trim();
}
