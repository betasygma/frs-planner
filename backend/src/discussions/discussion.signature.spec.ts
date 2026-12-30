import { attachmentRule, matchesSignature } from "./attachment.rules";

const accepts = (name: string, buffer: Buffer) => {
  const rule = attachmentRule(name);
  return Boolean(rule && matchesSignature(rule.signature, buffer));
};

describe("Attachment rules", () => {
  it("accepts images, documents, and text whose content matches", () => {
    expect(accepts("a.PNG", Buffer.from([0x89, 0x50, 0x4e, 0x47]))).toBe(true);
    expect(accepts("a.gif", Buffer.from("GIF89a"))).toBe(true);
    expect(accepts("a.webp", Buffer.from("RIFF0000WEBP"))).toBe(true);
    expect(accepts("a.pdf", Buffer.from("%PDF-1.7"))).toBe(true);
    expect(accepts("a.doc", Buffer.from("d0cf11e0a1b11ae1", "hex"))).toBe(true);
    expect(accepts("a.xls", Buffer.from("d0cf11e0a1b11ae1", "hex"))).toBe(true);
    expect(accepts("catatan.md", Buffer.from("# Judul é"))).toBe(true);
  });

  it("rejects mismatched content and binary text files", () => {
    expect(accepts("a.png", Buffer.from("not an image"))).toBe(false);
    expect(accepts("a.docx", Buffer.from("plain"))).toBe(false);
    expect(accepts("a.txt", Buffer.from([0x41, 0x00]))).toBe(false);
    expect(accepts("a.csv", Buffer.from([0xff, 0xfe, 0x41]))).toBe(false);
  });

  it("accepts OOXML and OpenDocument containers but not a renamed plain ZIP", () => {
    const zip = (entry: string) => Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.alloc(26), Buffer.from(entry)]);
    expect(accepts("a.docx", zip("[Content_Types].xml"))).toBe(true);
    expect(accepts("a.odt", zip("mimetypeapplication/vnd.oasis.opendocument.text"))).toBe(true);
    expect(accepts("a.docx", zip("foto.jpg"))).toBe(false);
    expect(accepts("a.odt", zip("foto.jpg"))).toBe(false);
  });

  it("rejects ZIP archives", () => {
    expect(accepts("a.zip", Buffer.from([0x50, 0x4b, 0x03, 0x04]))).toBe(false);
  });

  it.each(["a.mp3", "a.mp4", "a.svg", "a.html", "a.exe", "a.docm", "pdf", "a.constructor"])(
    "does not allow %s",
    (name) => expect(attachmentRule(name)).toBeUndefined(),
  );
});
