// Accept only bounded, single-scan baseline JPEG. Drop application and comment segments.
export function cleanJpeg(bytes: Uint8Array) {
  const bad = () => {
    throw Error('invalid image');
  };
  if (bytes.length > 2000000 || bytes[0] !== 255 || bytes[1] !== 216) bad();
  const parts: Uint8Array[] = [bytes.slice(0, 2)];
  let i = 2, frame = false, huffman = false, quant = false;
  while (i + 4 <= bytes.length) {
    const start = i;
    if (bytes[i++] !== 255) bad();
    const tag = bytes[i++], size = bytes[i] * 256 + bytes[i + 1];
    if (size < 2 || i + size > bytes.length) bad();
    if (tag === 192) {
      if (frame || size < 11 || bytes[i + 2] !== 8) bad();
      const h = bytes[i + 3] * 256 + bytes[i + 4], w = bytes[i + 5] * 256 + bytes[i + 6];
      if (!w || !h || w * h > 12000000 || w > 6000 || h > 6000) bad();
      frame = true;
    } else if (tag === 196) huffman = true;
    else if (tag === 219) quant = true;
    else if (tag === 218) {
      if (!frame || !huffman || !quant || size < 8) bad();
      i += size;
      while (i < bytes.length) {
        if (bytes[i++] !== 255) continue;
        const marker = bytes[i++];
        if (marker === 0 || (marker >= 208 && marker <= 215)) continue;
        if (marker !== 217 || i !== bytes.length) bad();
        parts.push(bytes.slice(start));
        const output = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
        let offset = 0;
        for (const p of parts) {
          output.set(p, offset);
          offset += p.length;
        }
        return output;
      }
      bad();
    } else if (tag === 254 || (tag >= 224 && tag <= 239)) {
      i += size;
      continue;
    } else if (tag !== 221) bad();
    i += size;
    parts.push(bytes.slice(start, i));
  }
  throw Error('incomplete image');
}
