export function hasImageSignature(bytes: Uint8Array, mimeType: string) {
  const matches = (start: number, signature: number[]) =>
    signature.every((byte, index) => bytes[start + index] === byte);

  switch (mimeType) {
    case "image/jpeg": return matches(0, [0xff, 0xd8, 0xff]);
    case "image/png": return matches(0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case "image/webp": return matches(0, [0x52, 0x49, 0x46, 0x46]) && matches(8, [0x57, 0x45, 0x42, 0x50]);
    case "image/gif": return matches(0, [0x47, 0x49, 0x46, 0x38]) &&
      (bytes[4] === 0x37 || bytes[4] === 0x39) && bytes[5] === 0x61;
    default: return false;
  }
}
