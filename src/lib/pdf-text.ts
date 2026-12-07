export type Inflate = (data: Uint8Array) => Promise<Uint8Array>;

const MAX_PDF_BYTES = 8 * 1024 * 1024;

export async function extractPdfText(bytes: Uint8Array, inflate: Inflate = inflateZlib): Promise<string> {
  if (bytes.length > MAX_PDF_BYTES) throw new Error("PDF must be 8 MB or smaller.");
  if (!isPdf(bytes)) throw new Error("Choose a PDF file.");

  const chunks: string[] = [];
  let cursor = 0;
  let streams = 0;
  while (cursor < bytes.length && streams < 200) {
    const streamAt = findAscii(bytes, "stream", cursor);
    if (streamAt < 0) break;
    const previous = streamAt === 0 ? 0 : bytes[streamAt - 1];
    if (previous !== undefined && previous !== 0 && previous !== 10 && previous !== 13 && previous !== 32 && previous !== 62) {
      cursor = streamAt + 6;
      continue;
    }
    let dataStart = streamAt + 6;
    if (bytes[dataStart] === 13 && bytes[dataStart + 1] === 10) dataStart += 2;
    else if (bytes[dataStart] === 10 || bytes[dataStart] === 13) dataStart += 1;

    const dict = latin1(bytes.subarray(Math.max(0, streamAt - 1200), streamAt));
    if (/\/Subtype\s*\/Image/.test(dict)) {
      cursor = dataStart + 1;
      continue;
    }

    const length = lastLength(dict);
    let dataEnd = -1;
    if (length != null && length >= 0 && dataStart + length <= bytes.length) {
      dataEnd = dataStart + length;
    } else {
      const end = findAscii(bytes, "endstream", dataStart);
      if (end < 0) break;
      dataEnd = end;
    }
    const raw = bytes.subarray(dataStart, dataEnd);
    cursor = Math.max(dataEnd, dataStart + 1);
    streams += 1;

    let content = raw;
    if (/\/FlateDecode/.test(dict)) {
      try {
        content = await inflate(raw);
      } catch {
        continue;
      }
    }
    const shown = extractShownText(latin1(content));
    if (shown) chunks.push(shown);
  }
  return chunks.join("\n");
}

export async function inflateZlib(data: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === "undefined") throw new Error("This browser can't read PDF text.");
  try {
    return await decompress(data, "deflate");
  } catch {
    return decompress(data.subarray(2), "deflate-raw");
  }
}

export function extractShownText(content: string): string {
  const parts: string[] = [];
  let index = 0;
  while (index < content.length) {
    const char = content[index];
    if (char === "[") {
      const end = content.indexOf("]", index + 1);
      if (end > index && /^\s*\]\s*TJ/.test(content.slice(end, end + 8))) {
        parts.push(...readStrings(content.slice(index + 1, end)).map(decodeUtf16));
        index = end + 1;
        continue;
      }
    }
    if (char === "(") {
      const literal = readLiteral(content, index);
      if (!literal) break;
      if (followedByTextOperator(content, literal.next)) parts.push(decodeUtf16(literal.text));
      index = literal.next;
      continue;
    }
    if (char === "<" && content[index + 1] !== "<") {
      const hex = readHex(content, index);
      if (!hex) {
        index += 1;
        continue;
      }
      if (followedByTextOperator(content, hex.next)) parts.push(hex.text);
      index = hex.next;
      continue;
    }
    index += 1;
  }
  return parts.map((part) => part.trim()).filter(Boolean).join("\n");
}

function readStrings(content: string): string[] {
  const parts: string[] = [];
  let index = 0;
  while (index < content.length) {
    if (content[index] === "(") {
      const literal = readLiteral(content, index);
      if (!literal) break;
      parts.push(literal.text);
      index = literal.next;
      continue;
    }
    if (content[index] === "<") {
      const hex = readHex(content, index);
      if (!hex) {
        index += 1;
        continue;
      }
      parts.push(hex.text);
      index = hex.next;
      continue;
    }
    index += 1;
  }
  return parts;
}

function isPdf(bytes: Uint8Array): boolean {
  return bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;
}

function lastLength(dict: string): number | null {
  const matches = [...dict.matchAll(/\/Length\s+(\d+)/g)];
  const last = matches[matches.length - 1];
  if (!last?.[1]) return null;
  const value = Number(last[1]);
  return Number.isFinite(value) ? value : null;
}

function followedByTextOperator(content: string, index: number): boolean {
  return /^\s*(?:Tj|TJ|'|")/.test(content.slice(index, index + 12));
}

function readLiteral(content: string, start: number): { text: string; next: number } | null {
  if (content[start] !== "(") return null;
  let index = start + 1;
  let depth = 1;
  let text = "";
  while (index < content.length && depth > 0) {
    const char = content[index];
    if (char === "\\") {
      const next = content[index + 1];
      if (next === "n" || next === "r") text += "\n";
      else if (next === "t") text += "\t";
      else if (next === "(" || next === ")" || next === "\\") text += next;
      else if (next !== undefined && next >= "0" && next <= "7") {
        let octal = next;
        let cursor = index + 2;
        for (let count = 0; count < 2 && (content[cursor] ?? "") >= "0" && (content[cursor] ?? "") <= "7"; count += 1, cursor += 1) {
          octal += content[cursor];
        }
        text += String.fromCharCode(Number.parseInt(octal, 8));
        index = cursor;
        continue;
      } else if (next === "\n" || next === "\r") {
        index += next === "\r" && content[index + 2] === "\n" ? 3 : 2;
        continue;
      } else if (next) text += next;
      index += 2;
      continue;
    }
    if (char === "(") {
      depth += 1;
      text += char;
    } else if (char === ")") {
      depth -= 1;
      if (depth === 0) {
        index += 1;
        break;
      }
      text += char;
    } else if (char !== undefined) {
      text += char;
    }
    index += 1;
  }
  return { text, next: index };
}

function readHex(content: string, start: number): { text: string; next: number } | null {
  const end = content.indexOf(">", start + 1);
  if (end < 0 || end - start > 4000) return null;
  const hex = content.slice(start + 1, end).replace(/\s+/g, "");
  if (!hex || hex.length % 2 !== 0 || /[^0-9a-fA-F]/.test(hex)) return null;
  let text = "";
  for (let index = 0; index < hex.length; index += 2) {
    text += String.fromCharCode(Number.parseInt(hex.slice(index, index + 2), 16));
  }
  return { text, next: end + 1 };
}

function decodeUtf16(text: string): string {
  if (text.charCodeAt(0) !== 0xfe || text.charCodeAt(1) !== 0xff) return text;
  let decoded = "";
  for (let index = 2; index + 1 < text.length; index += 2) {
    decoded += String.fromCharCode((text.charCodeAt(index) << 8) + text.charCodeAt(index + 1));
  }
  return decoded;
}

function findAscii(bytes: Uint8Array, ascii: string, from: number): number {
  const needle = [...ascii].map((char) => char.charCodeAt(0));
  const start = needle[0];
  if (start === undefined) return -1;
  for (let index = from; index <= bytes.length - needle.length; index += 1) {
    if (bytes[index] !== start) continue;
    let matched = true;
    for (let offset = 1; offset < needle.length; offset += 1) {
      if (bytes[index + offset] !== needle[offset]) {
        matched = false;
        break;
      }
    }
    if (matched) return index;
  }
  return -1;
}

function latin1(bytes: Uint8Array): string {
  let text = "";
  const step = 4096;
  for (let index = 0; index < bytes.length; index += step) {
    text += String.fromCharCode(...bytes.subarray(index, index + step));
  }
  return text;
}

async function decompress(data: Uint8Array, format: "deflate" | "deflate-raw"): Promise<Uint8Array> {
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream(format));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
