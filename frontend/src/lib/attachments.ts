const IMAGE_EXTENSIONS = ["jpg", "jpeg", "png", "gif", "webp"];
const DOCUMENT_EXTENSIONS = ["pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "odt", "ods", "odp", "md", "txt", "csv"];

export const ACCEPTED_FILES = [...IMAGE_EXTENSIONS, ...DOCUMENT_EXTENSIONS].map((extension) => `.${extension}`).join(",");
export const ATTACHMENT_HELP =
  "Maksimal 3 berkas. Gambar (JPG, PNG, GIF, WEBP) hingga 2 MB; PDF, Word, Excel, PowerPoint, OpenDocument, MD, TXT, atau CSV hingga 5 MB.";

export function validateFiles(files: File[]): string | null {
  if (files.length > 3) return "Maksimal tiga lampiran untuk setiap komentar.";
  for (const file of files) {
    const extension = file.name.includes(".") ? file.name.split(".").pop()!.toLowerCase() : "";
    const image = IMAGE_EXTENSIONS.includes(extension);
    if (!image && !DOCUMENT_EXTENSIONS.includes(extension)) {
      return `${file.name}: jenis berkas tidak didukung.`;
    }
    if (file.size > (image ? 2 : 5) * 1024 * 1024) {
      return `${file.name} melebihi batas ${image ? "2 MB untuk gambar" : "5 MB"}.`;
    }
  }
  return null;
}
