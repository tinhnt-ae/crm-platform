#!/usr/bin/env node
// Finds code that breaks the UI rules a machine can see. From the repository root:
//   node .claude/skills/review-ui/scripts/check-style.mjs [file or folder ...]
// Without arguments it checks frontend/src/components and frontend/src/app. Exit code 1: something to fix.
// A line that breaks a rule on purpose ends with a comment: `style-ok: <reason>`.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../..",
);
const targets = process.argv.slice(2);
if (targets.length === 0)
  targets.push("frontend/src/components", "frontend/src/app");

const PALETTE =
  "red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone|white|black";
const COLOUR_UTILITY =
  "bg|text|border|ring|outline|fill|stroke|from|via|to|shadow|divide|decoration|placeholder|caret|accent";

const RULES = [
  [
    new RegExp(`\\b(${COLOUR_UTILITY})-(${PALETTE})(-\\d+)?(/\\d+)?(?![\\w-])`),
    "Raw palette colour. Use a semantic token (bg-primary, text-muted-foreground, ...).",
  ],
  [
    /#[0-9a-f]{6}\b|\[#[0-9a-f]{3,8}\]|\b(rgba?|hsla?|oklch)\(/i,
    "Hard-coded colour. Add or use a token in globals.css.",
  ],
  [
    /bg-(linear|radial|conic|gradient)-/,
    "Gradient. Surfaces here are flat: a tinted page and a white sheet.",
  ],
  [
    /\buppercase\b|tracking-wide/,
    "Uppercase or spaced-out label. Labels are sentence case at normal spacing.",
  ],
  [/\btransition-all\b/, "transition-all. List the properties that change."],
  [
    /transition-\[[^\]]*\b(width|height|margin|padding|top|left|right|bottom)\b/,
    "Animates layout. Only transform and opacity move.",
  ],
  [
    /(?<!["\w-])ease-(in-out|in|out|linear)(?![\w-])(?!")|"ease-(in-out|in|out|linear) /,
    "Built-in easing. Use ease-(--motion-out), --motion-move or --motion-panel.",
  ],
  [
    /\banimate-(spin|ping|pulse|bounce|in|out)\b/,
    "Animation outside the shared set. Use the utilities listed in the ui-motion skill.",
  ],
  [
    /\banimate-\[/,
    "One-off animation. Add a keyframe and a token to globals.css if nothing fits.",
  ],
  [
    /(starting|data-starting-style|data-ending-style|\[&\[hidden\]\]):scale-(0|[1-8]\d?|9[0-6]|\[0?\.([0-8]\d*|9[0-6]?)\])(?!\d)/,
    "Scales in from below 0.97.",
  ],
  [
    /transition-\[(?=[^\]]*\btransform\b)(?![^\]]*\b(scale|translate)\b)[^\]]*\](?=.*[\s":](scale|-?translate(-[xy])?)-)/,
    "Lists transform, but Tailwind sets scale or translate, so it jumps. List that property.",
  ],
  [
    /from "(motion|framer-motion|gsap|react-spring|@react-spring)[/"]/,
    "Animation library. CSS transitions and the Web Animations API cover this app.",
  ],
  [
    /\b(h|min-h|max-h)-screen\b|\b100vh\b/,
    "100vh is wrong on phones. Use dvh.",
  ],
  [/>\s*Loading\b[^<]*(…|\.\.\.)/, "Loading text. Show a Skeleton instead."],
  [/\(optional\)/i, "(optional). Mark the required fields with `required`."],
  [/\bfetch\(/, "Direct fetch. Call the backend through src/lib/api/."],
  [/\p{Extended_Pictographic}/u, "Emoji. Icons come from lucide-react."],
];

/** Files where a rule does not apply. */
const EXEMPT = { "atoms/spinner.tsx": /outside the shared set/ };

const LAYERS = ["atoms", "molecules", "organisms", "templates"];
const MAX_LINES = 240; // The guide is about 200.

function files(target) {
  const full = path.resolve(root, target);
  if (!fs.existsSync(full)) {
    console.error(`Not found: ${target}`);
    process.exit(2);
  }
  if (fs.statSync(full).isFile()) return [full];
  return fs
    .readdirSync(full, { recursive: true })
    .filter((name) => /\.(tsx?|jsx?)$/.test(name))
    .map((name) => path.join(full, name));
}

let problems = 0;
function report(file, line, message, source = "") {
  const exempt = Object.keys(EXEMPT).find((name) => file.endsWith(name));
  if (exempt && EXEMPT[exempt].test(message)) return;
  problems += 1;
  console.log(`${path.relative(root, file)}:${line}  ${message}`);
  if (source) console.log(`    ${source.trim().slice(0, 140)}`);
}

const checked = [...new Set(targets.flatMap(files))].filter(
  (file) => !/schema\.d\.ts$|\.test\.tsx?$/.test(file),
);
for (const file of checked) {
  const lines = fs.readFileSync(file, "utf8").split("\n");
  const layer = LAYERS.indexOf(
    path.relative(root, file).match(/components\/(\w+)\//)?.[1],
  );
  lines.forEach((text, index) => {
    // Comments explain; they are not the UI.
    if (/style-ok:/.test(text) || /^\s*(\/\/|\*|\/\*|\{\/\*)/.test(text))
      return;
    for (const [pattern, message] of RULES)
      if (pattern.test(text)) report(file, index + 1, message, text);
    const imported = text.match(/from "@\/components\/(\w+)\//)?.[1];
    if (layer >= 0 && imported && LAYERS.indexOf(imported) > layer)
      report(file, index + 1, `${LAYERS[layer]} import ${imported}.`, text);
  });
  if (lines.length > MAX_LINES)
    report(file, 1, `${lines.length} lines. Split it (about 200 a file).`);
}

console.log(
  problems
    ? `\n${problems} to fix or to justify in ${checked.length} files.`
    : `No problems in ${checked.length} files.`,
);
process.exit(problems ? 1 : 0);
