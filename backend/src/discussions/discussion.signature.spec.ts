import { hasMatchingSignature } from "./discussion.service";

describe("Attachment signatures", () => {
  it("accepts matching image and PDF signatures", () => {
    expect(hasMatchingSignature("image/png", Buffer.from([0x89, 0x50, 0x4e, 0x47]))).toBe(true);
    expect(hasMatchingSignature("application/pdf", Buffer.from("%PDF-1.7"))).toBe(true);
  });

  it("rejects mismatched signatures", () => {
    expect(hasMatchingSignature("image/png", Buffer.from("not an image"))).toBe(false);
  });
});
