const MB = 1024 * 1024;

type Signature = "jpeg" | "png" | "gif" | "webp" | "pdf" | "ooxml" | "odf" | "ole" | "text";

export interface AttachmentRule {
  mimeType: string;
  maxSize: number;
  signature: Signature;
}

const image = (mimeType: string, signature: Signature): AttachmentRule => ({ mimeType, signature, maxSize: 2 * MB });
const document = (mimeType: string, signature: Signature): AttachmentRule => ({ mimeType, signature, maxSize: 5 * MB });
const OFFICE = "application/vnd.openxmlformats-officedocument";
const ODF = "application/vnd.oasis.opendocument";

const RULES: Record<string, AttachmentRule> = {
  jpg: image("image/jpeg", "jpeg"),
  jpeg: image("image/jpeg", "jpeg"),
  png: image("image/png", "png"),
  gif: image("image/gif", "gif"),
  webp: image("image/webp", "webp"),
  pdf: document("application/pdf", "pdf"),
  doc: document("application/msword", "ole"),
  xls: document("application/vnd.ms-excel", "ole"),
  ppt: document("application/vnd.ms-powerpoint", "ole"),
  docx: document(`${OFFICE}.wordprocessingml.document`, "ooxml"),
  xlsx: document(`${OFFICE}.spreadsheetml.sheet`, "ooxml"),
  pptx: document(`${OFFICE}.presentationml.presentation`, "ooxml"),
  odt: document(`${ODF}.text`, "odf"),
  ods: document(`${ODF}.spreadsheet`, "odf"),
  odp: document(`${ODF}.presentation`, "odf"),
  md: document("text/markdown", "text"),
  txt: document("text/plain", "text"),
  csv: document("text/csv", "text"),
};

export function attachmentRule(fileName: string): AttachmentRule | undefined {
  const extension = /\.([a-z0-9]+)$/i.exec(fileName)?.[1].toLowerCase() ?? "";
  return Object.hasOwn(RULES, extension) ? RULES[extension] : undefined;
}

function isText(buffer: Buffer): boolean {
  if (buffer.includes(0)) return false;
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(buffer);
    return true;
  } catch {
    return false;
  }
}

export function matchesSignature(signature: Signature, buffer: Buffer): boolean {
  const hex = buffer.subarray(0, 12).toString("hex");
  switch (signature) {
    case "jpeg": return hex.startsWith("ffd8ff");
    case "png": return hex.startsWith("89504e47");
    case "gif": return hex.startsWith("47494638");
    case "webp": return hex.startsWith("52494646") && buffer.subarray(8, 12).toString("ascii") === "WEBP";
    case "pdf": return hex.startsWith("25504446");
    // DOCX dan kawan-kawan adalah wadah ZIP. Penanda isinya dicek agar ZIP biasa yang diganti nama tetap ditolak.
    case "ooxml": return hex.startsWith("504b0304") && buffer.includes("[Content_Types].xml");
    case "odf": return hex.startsWith("504b0304")
      && buffer.subarray(30, 73).toString("ascii") === "mimetypeapplication/vnd.oasis.opendocument.";
    case "ole": return hex.startsWith("d0cf11e0a1b11ae1");
    case "text": return isText(buffer);
  }
}
