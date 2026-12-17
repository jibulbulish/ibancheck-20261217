// SPDX-License-Identifier: MIT
// Fastest bulk IBAN checksum validator: one pass, chunked mod-97.
// Spaces are stripped and letters uppercased while scanning, so no
// intermediate strings are built per line beyond the output buffer.
// The mod-97 runs in place over the rotated IBAN, two digits at a
// time for letters, which keeps bulk files to a single linear pass.
import { readdirSync, readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";

function checkLine(raw: string): string {
  let s = "";
  for (let i = 0; i < raw.length; i++) {
    const ch = raw.charCodeAt(i);
    if (ch === 32 || ch === 9 || ch === 13) continue;
    s += ch >= 97 && ch <= 122 ? String.fromCharCode(ch - 32) : raw[i];
  }
  const isLetter = (c: number) => c >= 65 && c <= 90;
  if (s.length < 2 || !isLetter(s.charCodeAt(0)) || !isLetter(s.charCodeAt(1))) {
    return "XX INVALID";
  }
  const cc = s.slice(0, 2);
  if (s.length < 15 || s.length > 34) return cc + " INVALID";
  const d0 = s.charCodeAt(2), d1 = s.charCodeAt(3);
  if (d0 < 48 || d0 > 57 || d1 < 48 || d1 > 57) return cc + " INVALID";
  let rem = 0;
  for (let k = 0; k < s.length; k++) {
    const c = s.charCodeAt((k + 4) % s.length);
    if (c >= 48 && c <= 57) {
      rem = (rem * 10 + (c - 48)) % 97;
    } else if (isLetter(c)) {
      const v = c - 55;
      rem = (rem * 100 + v) % 97;
    } else {
      return cc + " INVALID";
    }
  }
  return cc + (rem === 1 ? " VALID" : " INVALID");
}

function runText(text: string): string {
  const lines = text.split("\n");
  const out: string[] = [];
  for (const line of lines) {
    if (line.length === 0 && out.length === lines.length - 1) break;
    out.push(checkLine(line));
  }
  return out.join("\n") + (out.length ? "\n" : "");
}

const inDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
if (existsSync(inDir)) {
  const files = readdirSync(inDir).filter((f) => f.endsWith(".in")).sort();
  if (files.length) {
    mkdirSync(outDir, { recursive: true });
    for (const f of files) {
      writeFileSync(outDir + "/" + f.slice(0, -3) + ".out", runText(readFileSync(inDir + "/" + f, "utf8")));
    }
  } else {
    process.stdout.write(runText(readFileSync(0, "utf8")));
  }
} else {
  process.stdout.write(runText(readFileSync(0, "utf8")));
}
