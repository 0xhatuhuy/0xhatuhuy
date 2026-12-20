// Draws the profile cards and README.md from config.json.
// Run: node profile/render.mjs   (Node 18+, no dependencies)
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const config = JSON.parse(readFileSync(join(here, "config.json"), "utf8"));
const W = 700;
const intro = `${config.name}. ${config.field}: ${config.focus}.`;

const themes = {
  dark: {
    card: "#111B3A", line: "#2B4180", block: "#182650", text: "#F0EFE0", muted: "#9DB4DC",
    accent: "#83D7EA", edge: "#4688BD", flash: "#F0EFE0", field: "#1A2954", sealInk: "#83D7EA",
  },
  light: {
    card: "#F0EFE0", line: "#B9C3D6", block: "#FAF9F0", text: "#304B8E", muted: "#4A5F95",
    accent: "#304B8E", edge: "#1B2C5A", flash: "#4688BD", field: "#E3E4DA", sealInk: "#304B8E",
  },
};

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const svg = (w, h, t, title, css, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img">
<title>${esc(title)}</title>
<style>
text{font-family:ui-monospace,SFMono-Regular,"Cascadia Mono",Menlo,Consolas,"DejaVu Sans Mono",monospace;fill:${t.text}}
.b{font-weight:700}.m{fill:${t.muted}}
${css}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style>
<rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="8" fill="${t.card}" stroke="${t.line}"/>
${body}
</svg>
`;

// ---------- Header: encrypted bytes that decode into the name ----------
const font = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01110"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
};

function nameColumns(name) {
  const cols = [];
  for (const ch of name.toUpperCase()) {
    if (ch === " ") { cols.push("0000000", "0000000", "0000000"); continue; }
    const glyph = font[ch];
    if (!glyph) throw new Error(`No pixel glyph for "${ch}" in name; use A-Z and spaces`);
    for (let x = 0; x < 5; x++) cols.push(glyph.map((row) => row[x]).join(""));
    cols.push("0000000");
  }
  cols.pop();
  return cols;
}

// The site's 祿 seal, redrawn in the theme's ink.
const seal = (x, y, size, t) => `<g transform="translate(${x} ${y}) scale(${size / 100})">
<clipPath id="seal"><circle cx="50" cy="50" r="44"/></clipPath>
<path clip-path="url(#seal)" fill="none" stroke="${t.sealInk}" stroke-width="6.5" d="M28 0V20M8 31H40L17 55M28 43V100M34 50L41 57M50 21H70V46M54 33.5H70M46 46H100M63 46V100M47 58H57M47 75L57 67M78 55L69 62M69 64L100 90"/>
<circle cx="50" cy="50" r="44" fill="none" stroke="${t.sealInk}" stroke-width="7"/></g>`;

function header(t) {
  const name = nameColumns(config.name);
  const COLS = name.length + 4, ROWS = 11, PAD = 20, TOP = 20;
  const pitch = (W - PAD * 2) / COLS, size = pitch - 2.4;
  // One loop: decode, hold with two waves, encrypt again. Every column runs it STEP later than the last.
  const LOOP = 11, START = 0.7, STEP = 0.028;
  const x = (c) => (PAD + c * pitch + 1.2).toFixed(2), y = (r, dy = 0) => (TOP + r * pitch + dy).toFixed(2);
  const cell = (c, r, dy, cls) => `<rect class="${cls}" x="${x(c)}" y="${y(r, dy)}" width="${size.toFixed(2)}" height="${size.toFixed(2)}" rx="2"/>`;
  let seed = 0x401000;
  const byte = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) >> 16 & 255).toString(16).padStart(2, "0");

  const fs = pitch * 0.68;
  const each = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
  const delay = (c) => `style="animation-delay:${(START + c * STEP).toFixed(3)}s"`;
  const bytes = (c) => {
    const left = PAD + (c + 0.5) * pitch - fs * 0.6;
    const at = each(ROWS, () => `${left.toFixed(1)} ${(left + fs * 0.6).toFixed(1)}`).join(" ");
    const down = each(ROWS, (r) => `${y(r, pitch * 0.64)} ${y(r, pitch * 0.64)}`).join(" ");
    return `<text class="n" ${delay(c)} x="${at}" y="${down}">${each(ROWS, byte).join("")}</text>`;
  };
  const row = `<g id="row" class="f">${each(COLS, (c) => cell(c, 0, 0, "f")).join("")}</g>`;
  const field = row + each(ROWS - 1, (r) => `<use href="#row" y="${((r + 1) * pitch).toFixed(2)}"/>`).join("");
  const lit = name.map((col, i) => {
    const rows = [...col].flatMap((v, r) => (v === "1" ? [r + 2] : []));
    return rows.length ? `<g class="c" ${delay(i + 2)}>${rows.map((r) => cell(i + 2, r, 1.8, "e") + cell(i + 2, r, -0.6, "l")).join("")}</g>\n` : "";
  }).join("");
  const wave = (p) => `${p}%,${p + 6}%{transform:none;color:${t.accent}}${p + 3}%{transform:translateY(-5px);color:${t.flash}}`;
  const base = TOP + ROWS * pitch + 18;
  return svg(W, Math.round(base + 74), t, intro,
    `.f{fill:${t.field}}.c{color:${t.accent}}.l{fill:currentColor}.e{fill:${t.edge}}
.n{opacity:0;font-size:${fs.toFixed(1)}px;fill:${t.muted};animation:n ${LOOP}s linear infinite backwards}@keyframes n{0%,84%,100%{opacity:1}.5%,83.5%{opacity:0}}
.a{animation:k .4s steps(1) infinite}.z{animation:k .4s steps(1) -.2s infinite}@keyframes k{0%{opacity:1}50%,100%{opacity:0}}
.c{animation:c ${LOOP}s linear infinite backwards}@keyframes c{0%{opacity:0;transform:translateY(-7px)}3%{opacity:1;transform:none}${wave(32)}${wave(58)}81%{opacity:1;transform:none}84%,100%{opacity:0;transform:translateY(7px)}}`,
    `${field}
<g class="a">${each(COLS, bytes).join("\n")}</g>
<g class="z">${each(COLS, bytes).join("\n")}</g>
${lit}${seal(PAD, base, 54, t)}
<text x="${PAD + 70}" y="${base + 23}" font-size="21" class="b">${esc(config.name)}</text>
<text x="${PAD + 70}" y="${base + 46}" font-size="15.5" class="m">${esc(`${config.field}: ${config.focus}`)}</text>`);
}

// ---------- Control-flow graph of an analysis ----------
function analysis(t) {
  const a = config.analysis, H = 62, LOOP = 10;
  // [x, y, width, [start, end] seconds in the loop when the block is running]
  const blocks = {
    triage: [60, 58, 270, [0, 1.2], [3.8, 4.8]], unpack: [462, 58, 214, [1.9, 3.1]],
    static: [24, 172, 306, [5.6, 7.2]], dynamic: [370, 172, 306, [5.6, 7.2]], report: [200, 286, 300, [8, 9.6]],
  };
  // [path, start, end]: when the sample travels along the edge
  const edges = [
    ["M330 78H461", 1.2, 1.9], ["M462 102H331", 3.1, 3.8],
    ["M177 120V171", 4.8, 5.6], ["M230 120V146H523V171", 4.8, 5.6],
    ["M177 234V260H300V285", 7.2, 8], ["M523 234V260H400V285", 7.2, 8],
  ];
  const at = (sec) => `${(sec / LOOP * 100).toFixed(2)}%`;
  const idle = `stroke:${t.line};stroke-width:1`, busy = `stroke:${t.accent};stroke-width:2.5`;
  const css = Object.entries(blocks).map(([id, [, , , ...runs]]) => `.${id}{animation:${id} ${LOOP}s linear infinite}@keyframes ${id}{0%,100%{${idle}}${runs.map(([s, e]) => `${at(s)}{${idle}}${at(s + 0.15)},${at(e)}{${busy}}${at(e + 0.2)}{${idle}}`).join("")}}
.${id}-p{animation:${id}-p ${LOOP}s linear infinite}@keyframes ${id}-p{0%{transform:scaleX(0);opacity:0}${runs.map(([s, e]) => `${s ? `${at(s - 0.01)}{transform:scaleX(0);opacity:0}` : ""}${at(s)}{transform:scaleX(0);opacity:1}${at(e)}{transform:none;opacity:1}${at(e + 0.2)}{transform:none;opacity:0}${at(e + 0.21)}{transform:scaleX(0);opacity:0}`).join("")}100%{transform:scaleX(0);opacity:0}}`)
    .concat(edges.map(([, s, e], i) => `.e${i}{animation:e${i} ${LOOP}s linear infinite}@keyframes e${i}{0%,${at(s - 0.01)}{opacity:0;stroke-dashoffset:16}${at(s)}{opacity:1;stroke-dashoffset:16}${at(e)}{opacity:1;stroke-dashoffset:-100}${at(e + 0.01)},100%{opacity:0;stroke-dashoffset:-100}}`)).join("\n");
  const box = ([id, [x, y, w]], i) => `<rect class="${id}" x="${x}" y="${y}" width="${w}" height="${H}" rx="3" fill="${t.block}" stroke="${t.line}"/>
<rect class="p ${id}-p" x="${x + 1}" y="${y + H - 5}" width="${w - 2}" height="4"/>
<text x="${x + 14}" y="${y + 25}" font-size="15.5" class="b">${id}</text>
<text x="${x + w - 14}" y="${y + 25}" font-size="12" class="m" text-anchor="end">0x${(0x401000 + i * 0x40).toString(16)}</text>
<text x="${x + 14}" y="${y + 47}" font-size="14" class="m">${esc(a[id])}</text>`;
  const edge = ([d], i) => `<path d="${d}" fill="none" stroke="${t.muted}" stroke-width="1.5" marker-end="url(#a)"/>
<path class="s e${i}" d="${d}" pathLength="100"/>`;
  return svg(W, 372, t, `How a sample is analyzed: ${Object.entries(a).map(([k, v]) => `${k} (${v})`).join(", ")}.`,
    `.p{fill:${t.accent};opacity:0;transform-box:fill-box;transform-origin:left}.s{fill:none;stroke:${t.accent};stroke-width:5;stroke-dasharray:16 200;opacity:0}
${css}`,
    `<defs><marker id="a" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" fill="${t.muted}"/></marker></defs>
<text x="24" y="35" font-size="16" class="b">analyze(sample)</text>
${edges.map(edge).join("\n")}
<text x="396" y="71" font-size="12.5" class="m" text-anchor="middle">if packed</text>
<text x="396" y="118" font-size="12.5" class="m" text-anchor="middle">again</text>
${Object.entries(blocks).map(box).join("\n")}`);
}

// ---------- Tools: each one shown by the keyword you type first ----------
function tools(t) {
  const n = config.tools.length, gap = 12, w = (W - 48 - gap * (n - 1)) / n, TURN = 1.5;
  return svg(W, 158, t, `Tools: ${config.tools.map((x) => x.name).join(", ")}`,
    `.o{animation:o ${n * TURN}s ease-in-out infinite backwards}@keyframes o{0%,${(100 / n).toFixed(2)}%,100%{stroke:${t.line};stroke-width:1}${(20 / n).toFixed(2)}%,${(80 / n).toFixed(2)}%{stroke:${t.accent};stroke-width:2.5}}
.g{animation:g ${n * TURN}s ease-in-out infinite backwards}@keyframes g{0%,${(100 / n).toFixed(2)}%,100%{transform:none}${(40 / n).toFixed(2)}%{transform:translateY(-6px)}}
.q{fill:${t.accent};animation:q 1.1s steps(1) infinite}@keyframes q{50%,100%{opacity:0}}`,
    `<text x="24" y="35" font-size="16" class="b">ls tools/</text><rect class="q" x="118" y="22" width="9" height="16"/>
${config.tools.map((tool, i) => {
    const x = 24 + i * (w + gap), mid = (x + w / 2).toFixed(1), delay = `animation-delay:${i * TURN}s`;
    return `<rect class="o" style="${delay}" x="${x.toFixed(1)}" y="52" width="${w.toFixed(1)}" height="84" rx="5" fill="${t.block}" stroke="${t.line}"/>
<text x="${mid}" y="94" font-size="28" class="b g" text-anchor="middle" style="fill:${t.accent};${delay}">${esc(tool.glyph)}</text>
<text x="${mid}" y="121" font-size="15" text-anchor="middle">${esc(tool.name)}</text>`;
  }).join("\n")}`);
}

const link = (l) => (t) => svg(344, 70, t, `${l.label}: ${l.text}`, "",
  `<text x="20" y="29" font-size="13.5" class="m">${esc(l.label)}</text>
<text x="20" y="52" font-size="17" class="b">${esc(l.text)}</text>`);

// ---------- Output ----------
mkdirSync(join(here, "cards"), { recursive: true });

function card(id, draw, alt, width = "100%") {
  for (const [theme, t] of Object.entries(themes)) writeFileSync(join(here, "cards", `${id}-${theme}.svg`), draw(t));
  return `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${id}-dark.svg"><img src="profile/cards/${id}-light.svg" width="${width}" alt="${esc(alt)}"></picture>`;
}

const p = (html) => `<p align="center">\n${html}\n</p>\n`;
writeFileSync(join(here, "..", "README.md"), [
  "<!-- Generated by profile/render.mjs. Edit profile/config.json, then run: node profile/render.mjs -->\n",
  p(card("header", header, intro)),
  p(card("analysis", analysis, `How I analyze a sample: ${Object.entries(config.analysis).map(([k, v]) => `${k}: ${v}`).join("; ")}`)),
  p(card("tools", tools, `Tools: ${config.tools.map((x) => x.name).join(", ")}`)),
  p(config.links.map((l) => `<a href="${esc(l.url)}">${card(`link-${l.id}`, link(l), `${l.label}: ${l.text}`, "49%")}</a>`).join("\n")),
].join("\n"));
console.log("README.md and cards written");
