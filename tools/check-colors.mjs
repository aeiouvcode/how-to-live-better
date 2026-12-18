#!/usr/bin/env node
// Fails if index.html carries a literal colour in a colour-bearing property outside the
// token blocks, unless the line carries an explicit `literal-ok:` note saying why.
//
// Every contrast defect found on this page was a literal colour in a themed page: a
// citation ink of #34343b that could not follow the theme, a white label on the accent,
// and four badge overrides that duplicated a token with a hand-picked hex. A token is
// checked against a floor once; a literal has to be checked on every surface it lands on.
//
// Allowed without a note: colours inside a :root or html.dark block, which is where the
// palette lives. Allowed with a note: a shadow, a scrim, or an ink that is deliberately
// the same in both themes.
//
//   node tools/check-colors.mjs            # report
//   node tools/check-colors.mjs --strict   # exit 1 when an unallowed literal is found

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, "..", "index.html"), "utf8");

const tokenSpans = [];
for (const m of src.matchAll(/(:root|html\.dark)\s*\{[^}]*\}/g)) tokenSpans.push([m.index, m.index + m[0].length]);
const inTokens = i => tokenSpans.some(([a, b]) => i >= a && i < b);

const COLOUR = /#[0-9a-fA-F]{3,8}\b|\brgba?\([^)]*\)|\bhsla?\([^)]*\)/g;
const PROPERTY = /\b(color|background|background-color|border|border-[a-z]+|border-top|border-right|border-bottom|border-left|fill|stroke|outline|outline-color)\s*:\s*([^;}]+)/g;
const SKIP_PROP = /^(box-shadow|text-shadow|--)/;

const findings = [];
for (const m of src.matchAll(PROPERTY)) {
  const prop = m[1];
  if (SKIP_PROP.test(prop)) continue;
  const valueStart = m.index + m[0].indexOf(m[2]);
  const value = m[2];
  for (const c of value.matchAll(COLOUR)) {
    const at = valueStart + c.index;
    if (inTokens(at)) continue;
    const lineStart = src.lastIndexOf("\n", at) + 1;
    const lineEnd = src.indexOf("\n", at);
    const line = src.slice(lineStart, lineEnd === -1 ? src.length : lineEnd);
    if (/literal-ok:/.test(line)) continue;
    findings.push({ line: src.slice(0, at).split("\n").length, prop, colour: c[0] });
  }
}

if (!findings.length) {
  console.log("no unallowed literal colours outside the token blocks");
} else {
  console.log(`${findings.length} unallowed literal colour${findings.length === 1 ? "" : "s"}:`);
  for (const f of findings) console.log(`  line ${f.line}: ${f.prop}: ${f.colour}`);
}

if (process.argv.includes("--strict") && findings.length) process.exit(1);
