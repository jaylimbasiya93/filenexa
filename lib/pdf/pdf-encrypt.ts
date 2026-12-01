/**
 * Pure TypeScript PDF 1.4 Standard Security Handler (RC4-128 / V=2, R=3) encryptor.
 * Works on PDFs serialized by pdf-lib with `{ useObjectStreams: false }`.
 */

import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFHexString,
  PDFName,
  PDFNumber,
  PDFRawStream,
  PDFRef,
  PDFString,
} from 'pdf-lib';

const PDF_PADDING = new Uint8Array([
  0x28, 0xbf, 0x4e, 0x5e, 0x4e, 0x75, 0x8a, 0x41,
  0x64, 0x00, 0x4e, 0x56, 0xff, 0xfa, 0x01, 0x08,
  0x2e, 0x2e, 0x00, 0xb6, 0xd0, 0x68, 0x3e, 0x80,
  0x2f, 0x0c, 0xa9, 0xfe, 0x64, 0x53, 0x69, 0x7a,
]);

// Compact RFC 1321 MD5 for PDF RC4-128 key derivation
function md5(input: Uint8Array): Uint8Array {
  const k = new Int32Array([
    -680876936, -389564586, 606105819, -1044525330, -176418897, 1200080426,
    -1473231341, -45705983, 1770035416, -1958414417, -42063, -1990404162,
    1804603682, -40341101, -1502002290, 1236535329, -165796510, -1069501632,
    643717713, -373897302, -701558691, 38016083, -660478335, -405537848,
    568446438, -1019803690, -187363961, 1163531501, -1444681467, -51403784,
    1735328473, -1926607734, -378558, -2022574463, 1839030562, -35309556,
    -1530992060, 1272893353, -155497632, -1094730640, 681279174, -358537222,
    -722521979, 76029189, -640364487, -421815835, 530742520, -995338651,
    -198630844, 1126891415, -1416354905, -57434055, 1700485571, -1894986606,
    -1051523, -2054922799, 1873313359, -30611744, -1560198380, 1309151649,
    -145523070, -1120210379, 718787259, -343485551,
  ]);
  const s = [
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
    5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
    6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
  ];

  const bitLen = input.length * 8;
  const padLen = ((56 - ((input.length + 1) % 64)) + 64) % 64;
  const msg = new Uint8Array(input.length + 1 + padLen + 8);
  msg.set(input);
  msg[input.length] = 0x80;
  const view = new DataView(msg.buffer);
  view.setUint32(msg.length - 8, bitLen >>> 0, true);
  view.setUint32(msg.length - 4, Math.floor(bitLen / 0x100000000), true);

  let a0 = 0x67452301;
  let b0 = 0xefcdab89;
  let c0 = 0x98badcfe;
  let d0 = 0x10325476;

  for (let offset = 0; offset < msg.length; offset += 64) {
    let a = a0;
    let b = b0;
    let c = c0;
    let d = d0;

    for (let i = 0; i < 64; i++) {
      let f = 0;
      let g = 0;
      if (i < 16) {
        f = (b & c) | (~b & d);
        g = i;
      } else if (i < 32) {
        f = (d & b) | (~d & c);
        g = (5 * i + 1) % 16;
      } else if (i < 48) {
        f = b ^ c ^ d;
        g = (3 * i + 5) % 16;
      } else {
        f = c ^ (b | ~d);
        g = (7 * i) % 16;
      }

      const word = view.getInt32(offset + g * 4, true);
      const sum = (a + f + k[i] + word) | 0;
      a = d;
      d = c;
      c = b;
      const rot = (sum << s[i]) | (sum >>> (32 - s[i]));
      b = (b + rot) | 0;
    }

    a0 = (a0 + a) | 0;
    b0 = (b0 + b) | 0;
    c0 = (c0 + c) | 0;
    d0 = (d0 + d) | 0;
  }

  const out = new Uint8Array(16);
  const outView = new DataView(out.buffer);
  outView.setInt32(0, a0, true);
  outView.setInt32(4, b0, true);
  outView.setInt32(8, c0, true);
  outView.setInt32(12, d0, true);
  return out;
}

function rc4(key: Uint8Array, data: Uint8Array): Uint8Array {
  const s = new Uint8Array(256);
  for (let i = 0; i < 256; i++) s[i] = i;
  let j = 0;
  for (let i = 0; i < 256; i++) {
    j = (j + s[i] + key[i % key.length]) & 0xff;
    const tmp = s[i];
    s[i] = s[j];
    s[j] = tmp;
  }

  const out = new Uint8Array(data.length);
  let i = 0;
  j = 0;
  for (let k = 0; k < data.length; k++) {
    i = (i + 1) & 0xff;
    j = (j + s[i]) & 0xff;
    const tmp = s[i];
    s[i] = s[j];
    s[j] = tmp;
    out[k] = data[k] ^ s[(s[i] + s[j]) & 0xff];
  }
  return out;
}

function padPassword(password: string): Uint8Array {
  const encoded = new TextEncoder().encode(password);
  const out = new Uint8Array(32);
  const copyLen = Math.min(32, encoded.length);
  out.set(encoded.subarray(0, copyLen), 0);
  if (copyLen < 32) {
    out.set(PDF_PADDING.subarray(0, 32 - copyLen), copyLen);
  }
  return out;
}

function computeOwnerKey(ownerPassword: string, userPassword: string): Uint8Array {
  let digest = md5(padPassword(ownerPassword || userPassword));
  for (let i = 0; i < 50; i++) {
    digest = md5(digest);
  }
  const key = digest.subarray(0, 16);
  let result = rc4(key, padPassword(userPassword));
  for (let i = 1; i <= 19; i++) {
    const modKey = new Uint8Array(16);
    for (let k = 0; k < 16; k++) modKey[k] = key[k] ^ i;
    result = rc4(modKey, result);
  }
  return result;
}

function computeFileEncryptionKey(
  userPassword: string,
  oValue: Uint8Array,
  permissions: number,
  fileId: Uint8Array
): Uint8Array {
  const padded = padPassword(userPassword);
  const buf = new Uint8Array(32 + 32 + 4 + fileId.length);
  buf.set(padded, 0);
  buf.set(oValue, 32);
  new DataView(buf.buffer).setInt32(64, permissions, true);
  buf.set(fileId, 68);

  let digest = md5(buf);
  for (let i = 0; i < 50; i++) {
    digest = md5(digest.subarray(0, 16));
  }
  return digest.subarray(0, 16);
}

function computeUserKey(encKey: Uint8Array, fileId: Uint8Array): Uint8Array {
  const buf = new Uint8Array(PDF_PADDING.length + fileId.length);
  buf.set(PDF_PADDING, 0);
  buf.set(fileId, PDF_PADDING.length);
  const hash = md5(buf);

  let result = rc4(encKey, hash);
  for (let i = 1; i <= 19; i++) {
    const modKey = new Uint8Array(16);
    for (let k = 0; k < 16; k++) modKey[k] = encKey[k] ^ i;
    result = rc4(modKey, result);
  }

  const out = new Uint8Array(32);
  out.set(result, 0);
  out.set(PDF_PADDING.subarray(0, 16), 16);
  return out;
}

function objectKey(encKey: Uint8Array, objNum: number, genNum: number): Uint8Array {
  const input = new Uint8Array(encKey.length + 5);
  input.set(encKey, 0);
  input[encKey.length] = objNum & 0xff;
  input[encKey.length + 1] = (objNum >> 8) & 0xff;
  input[encKey.length + 2] = (objNum >> 16) & 0xff;
  input[encKey.length + 3] = genNum & 0xff;
  input[encKey.length + 4] = (genNum >> 8) & 0xff;
  return md5(input);
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function pdfStringBytes(str: PDFString): Uint8Array {
  const raw = str.asString();
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) {
    bytes[i] = raw.charCodeAt(i) & 0xff;
  }
  return bytes;
}

function hexStringBytes(hex: PDFHexString): Uint8Array {
  const clean = hex.asString().replace(/[^0-9a-fA-F]/g, '');
  const padded = clean.length % 2 === 1 ? clean + '0' : clean;
  const out = new Uint8Array(padded.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(padded.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function encryptNestedStrings(
  obj: unknown,
  objKey: Uint8Array,
  visited: Set<unknown>
): unknown {
  if (!obj || typeof obj !== 'object' || visited.has(obj)) return obj;
  visited.add(obj);

  if (obj instanceof PDFString) {
    const encrypted = rc4(objKey, pdfStringBytes(obj));
    return PDFHexString.of(toHex(encrypted));
  }
  if (obj instanceof PDFHexString) {
    const encrypted = rc4(objKey, hexStringBytes(obj));
    return PDFHexString.of(toHex(encrypted));
  }
  if (obj instanceof PDFArray) {
    const size = obj.size();
    for (let i = 0; i < size; i++) {
      const item = obj.get(i);
      const replaced = encryptNestedStrings(item, objKey, visited);
      if (replaced !== item && replaced instanceof PDFHexString) {
        obj.set(i, replaced);
      }
    }
    return obj;
  }
  if (obj instanceof PDFDict) {
    for (const [key, value] of obj.entries()) {
      const replaced = encryptNestedStrings(value, objKey, visited);
      if (replaced !== value && replaced instanceof PDFHexString) {
        obj.set(key, replaced);
      }
    }
    return obj;
  }
  if (obj instanceof PDFRawStream) {
    encryptNestedStrings(obj.dict, objKey, visited);
    const encryptedContents = rc4(objKey, obj.contents);
    return PDFRawStream.of(obj.dict, encryptedContents);
  }
  return obj;
}

export async function encryptPdfWithPassword(
  pdfBytes: Uint8Array,
  userPassword: string,
  ownerPassword = ''
): Promise<Uint8Array> {
  if (!userPassword) {
    throw new Error('Please enter a password to protect the PDF.');
  }

  const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: false });
  const context = pdfDoc.context;

  // Deterministic 16-byte file ID
  const fileId = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(fileId);
  } else {
    for (let i = 0; i < 16; i++) fileId[i] = (i * 37 + 13) & 0xff;
  }

  // Standard PDF permission flags: allow print & copy/accessibility (-3904 + print bits = -4)
  const permissions = -4;
  const oValue = computeOwnerKey(ownerPassword || userPassword, userPassword);
  const encKey = computeFileEncryptionKey(userPassword, oValue, permissions, fileId);
  const uValue = computeUserKey(encKey, fileId);

  const visited = new Set<unknown>();
  for (const [ref, obj] of context.enumerateIndirectObjects()) {
    const objKey = objectKey(encKey, ref.objectNumber, ref.generationNumber);
    const updated = encryptNestedStrings(obj, objKey, visited);
    if (updated !== obj && updated instanceof PDFRawStream) {
      context.assign(ref, updated);
    }
  }

  const encryptDict = context.obj({
    Filter: PDFName.of('Standard'),
    V: PDFNumber.of(2),
    R: PDFNumber.of(3),
    Length: PDFNumber.of(128),
    P: PDFNumber.of(permissions),
    O: PDFHexString.of(toHex(oValue)),
    U: PDFHexString.of(toHex(uValue)),
  });
  const encryptRef: PDFRef = context.register(encryptDict);

  const idHex = PDFHexString.of(toHex(fileId));
  const idArray = context.obj([idHex, idHex]);

  context.trailerInfo.Encrypt = encryptRef;
  context.trailerInfo.ID = idArray;

  return pdfDoc.save({ useObjectStreams: false });
}
