import { layoutPdfPage, type PdfItem } from "./pdf-layout";

/** Đọc chữ từ file PDF ngay trên trình duyệt (pdf.js). Chỉ gọi từ trình duyệt. */
export async function extractPdfText(file: File): Promise<string> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const worker = await import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;

  const document = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const lines: string[] = [];
  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
    const page = await document.getPage(pageNumber);
    const content = await page.getTextContent();
    const items: PdfItem[] = [];
    for (const item of content.items) {
      if (!("str" in item)) continue;
      const x = item.transform[4];
      const y = item.transform[5];
      if (typeof x !== "number" || typeof y !== "number") continue;
      items.push({ str: item.str, x, y, width: item.width, height: item.height });
    }
    lines.push(...layoutPdfPage(items));
  }
  await document.cleanup();
  return lines.join("\n");
}
