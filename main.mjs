// Fastest bulk IBAN checksum validator, Node standard library only.
// Reads /input/<id>.in, writes /output/<id>.out (MAKEFUN_INPUT_DIR /
// MAKEFUN_OUTPUT_DIR override the directories for local grading).
// One pass over the raw bytes: spaces skipped and a-z upper-cased through a
// 256-entry table (digit -> 0..9, letter -> 10..35, space -> -1, anything
// else -> -2, so UTF-8 bytes of non-ASCII letters are simply invalid).
// The first four characters are validated as they come and kept as `head`;
// the body accumulates into `acc`, reduced mod 97 only once it passes 1e12
// (acc * 100 stays far below 2^53, so every step is exact). The rearranged
// number is body * 10^6 + head, and 10^6 mod 97 = 27. A line that is already
// invalid (bad head, bad byte, or a 35th character) skips straight to its
// newline with indexOf instead of scanning the rest. Check digits 00, 01
// and 99 are accepted like any others; no country list is consulted.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const TAB = new Int8Array(256).fill(-2);
TAB[32] = -1;
for (let i = 0; i < 10; i++) TAB[48 + i] = i;
for (let i = 0; i < 26; i++) { TAB[65 + i] = 10 + i; TAB[97 + i] = 10 + i; }

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const id = readdirSync(inDir)[0];
const buf = readFileSync(inDir + '/' + id);
const n = buf.length;
let out = Buffer.allocUnsafe(Math.max(1024, n >> 1));
let o = 0, i = 0;
while (i < n) {
  if (o + 16 > out.length) {
    const bigger = Buffer.allocUnsafe(out.length * 2);
    out.copy(bigger);
    out = bigger;
  }
  // Head: first four non-space characters must be letter letter digit digit.
  let pos = 0, head = 0, c0 = 88, c1 = 88, ccOk = true, bad = false;
  while (pos < 4 && i < n && buf[i] !== 10) {
    const v = TAB[buf[i++]];
    if (v === -1) continue;
    if (pos < 2) {
      if (v >= 10) {
        if (pos === 0) c0 = v + 55; else c1 = v + 55;
        head = head * 100 + v;
      } else { bad = true; ccOk = false; }
    } else if (v >= 0 && v < 10) head = head * 10 + v;
    else bad = true;
    pos++;
  }
  let len = pos, acc = 0, valid = false;
  if (!bad && pos === 4) {
    let ok = true;
    while (i < n && buf[i] !== 10) {
      const v = TAB[buf[i++]];
      if (v >= 0) {
        acc = v < 10 ? acc * 10 + v : acc * 100 + v;
        if (acc > 1e12) acc %= 97;
        if (++len === 35) { ok = false; break; }
      } else if (v !== -1) { ok = false; break; }
    }
    if (ok) {
      if (i < n) i++; // consume the LF
      valid = len >= 15 && (acc * 27 + head) % 97 === 1;
    } else {
      const e = buf.indexOf(10, i);
      i = e === -1 ? n : e + 1;
    }
  } else {
    if (!ccOk || pos < 2) { c0 = 88; c1 = 88; }
    const e = buf.indexOf(10, i);
    i = e === -1 ? n : e + 1;
  }
  out[o++] = c0; out[o++] = c1;
  if (valid) {
    out[o++] = 32; out[o++] = 86; out[o++] = 65; out[o++] = 76;
    out[o++] = 73; out[o++] = 68; out[o++] = 10;
  } else {
    out[o++] = 32; out[o++] = 73; out[o++] = 78; out[o++] = 86;
    out[o++] = 65; out[o++] = 76; out[o++] = 73; out[o++] = 68; out[o++] = 10;
  }
}
writeFileSync(outDir + '/' + id.replace(/\.in$/, '.out'), out.subarray(0, o));
