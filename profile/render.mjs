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
    accent: "#83D7EA", edge: "#4688BD", field: "#1A2954", sealInk: "#83D7EA",
  },
  light: {
    card: "#F0EFE0", line: "#B9C3D6", block: "#FAF9F0", text: "#304B8E", muted: "#4A5F95",
    accent: "#304B8E", edge: "#1B2C5A", field: "#E3E4DA", sealInk: "#304B8E",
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
  const START = 0.7, STEP = 0.028; // seconds: first column decodes, then one column per step
  const x = (c) => (PAD + c * pitch + 1.2).toFixed(2), y = (r, dy = 0) => (TOP + r * pitch + dy).toFixed(2);
  const cell = (c, r, dy, cls) => `<rect class="${cls}" x="${x(c)}" y="${y(r, dy)}" width="${size.toFixed(2)}" height="${size.toFixed(2)}" rx="2"/>`;
  let seed = 0x401000;
  const byte = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) >> 16 & 255).toString(16).padStart(2, "0");

  const fs = pitch * 0.68;
  const bytes = (c, cls) => {
    const left = PAD + (c + 0.5) * pitch - fs * 0.6;
    const at = Array.from({ length: ROWS }, () => `${left.toFixed(1)} ${(left + fs * 0.6).toFixed(1)}`).join(" ");
    const down = Array.from({ length: ROWS }, (_, r) => `${y(r, pitch * 0.64)} ${y(r, pitch * 0.64)}`).join(" ");
    return `<text class="${cls}" x="${at}" y="${down}">${Array.from({ length: ROWS }, byte).join("")}</text>`;
  };

  const field = [], noise = [], lit = [];
  for (let c = 0; c < COLS; c++) {
    const at = (START + c * STEP).toFixed(3);
    for (let r = 0; r < ROWS; r++) field.push(cell(c, r, 0, "f"));
    noise.push(`<g class="n" style="animation-duration:${at}s">${bytes(c, "a")}${bytes(c, "z")}</g>`);
    const rows = [...(name[c - 2] ?? "")].flatMap((v, i) => (v === "1" ? [i + 2] : []));
    if (rows.length) lit.push(`<g class="c" style="animation-delay:${at}s">${rows.map((r) => cell(c, r, 1.8, "e") + cell(c, r, -0.6, "l")).join("")}</g>`);
  }
  const base = TOP + ROWS * pitch + 18;
  return svg(W, Math.round(base + 74), t, intro,
    `.f{fill:${t.field}}.l{fill:${t.accent}}.e{fill:${t.edge}}
.n{opacity:0;animation:n linear}@keyframes n{0%,100%{opacity:1}}
.n text{font-size:${fs.toFixed(1)}px;fill:${t.muted}}.a{animation:k .22s steps(1) 12}.z{animation:k .22s steps(1) -.11s 12}@keyframes k{0%{opacity:1}50%,100%{opacity:0}}
.c{animation:c .35s ease-out backwards}@keyframes c{from{opacity:0;transform:translateY(-7px)}}`,
    `${field.join("")}\n${noise.join("\n")}\n${lit.join("\n")}
${seal(PAD, base, 54, t)}
<text x="${PAD + 70}" y="${base + 23}" font-size="21" class="b">${esc(config.name)}</text>
<text x="${PAD + 70}" y="${base + 46}" font-size="15.5" class="m">${esc(`${config.field}: ${config.focus}`)}</text>`);
}

// ---------- Control-flow graph of an analysis ----------
function analysis(t) {
  const a = config.analysis, H = 62;
  const blocks = {
    triage: [60, 58, 270], unpack: [462, 58, 214], static: [24, 172, 306],
    dynamic: [370, 172, 306], report: [200, 286, 300],
  };
  const order = ["triage", "unpack", "triage", "static", "dynamic", "report"];
  const DUR = 9, step = 100 / order.length;
  // One pass through the graph, like a debugger stepping from block to block.
  const trace = Object.keys(blocks).map((id) => {
    const stops = order.flatMap((o, i) => (o === id ? [i] : []));
    const frames = stops.map((i) => `${(i * step).toFixed(2)}%,${((i + 1) * step - 1).toFixed(2)}%{stroke:${t.accent};stroke-width:2.5}${i ? `${(i * step - 1).toFixed(2)}%,` : ""}${((i + 1) * step).toFixed(2)}%{stroke:${t.line};stroke-width:1}`).join("");
    return `.${id}{animation:${id} ${DUR}s linear infinite}@keyframes ${id}{${stops.includes(0) ? "" : `0%{stroke:${t.line};stroke-width:1}`}${frames}100%{stroke:${t.line};stroke-width:1}}`;
  }).join("\n");
  const box = ([id, [x, y, w]], i) => `<rect class="${id}" x="${x}" y="${y}" width="${w}" height="${H}" rx="3" fill="${t.block}" stroke="${t.line}"/>
<text x="${x + 14}" y="${y + 25}" font-size="15.5" class="b">${id}</text>
<text x="${x + w - 14}" y="${y + 25}" font-size="12" class="m" text-anchor="end">0x${(0x401000 + i * 0x40).toString(16)}</text>
<text x="${x + 14}" y="${y + 47}" font-size="14" class="m">${esc(a[id])}</text>`;
  const edge = (d) => `<path d="${d}" fill="none" stroke="${t.muted}" stroke-width="1.5" marker-end="url(#a)"/>`;
  return svg(W, 372, t, `How a sample is analyzed: ${Object.entries(a).map(([k, v]) => `${k} (${v})`).join(", ")}.`, trace,
    `<defs><marker id="a" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" fill="${t.muted}"/></marker></defs>
<text x="24" y="35" font-size="16" class="b">analyze(sample)</text>
${edge("M330 78H461")}${edge("M462 102H331")}
<text x="396" y="71" font-size="12.5" class="m" text-anchor="middle">if packed</text>
<text x="396" y="118" font-size="12.5" class="m" text-anchor="middle">again</text>
${edge("M177 120V171")}${edge("M230 120V146H523V171")}
${edge("M177 234V260H300V285")}${edge("M523 234V260H400V285")}
${Object.entries(blocks).map(box).join("\n")}`);
}

// ---------- Tools: each one shown by the keyword you type first ----------
function tools(t) {
  const n = config.tools.length, gap = 12, w = (W - 48 - gap * (n - 1)) / n;
  return svg(W, 158, t, `Tools: ${config.tools.map((x) => x.name).join(", ")}`, "",
    `<text x="24" y="35" font-size="16" class="b">ls tools/</text>
${config.tools.map((tool, i) => {
    const x = 24 + i * (w + gap), mid = (x + w / 2).toFixed(1);
    return `<rect x="${x.toFixed(1)}" y="52" width="${w.toFixed(1)}" height="84" rx="5" fill="${t.block}" stroke="${t.line}"/>
<text x="${mid}" y="94" font-size="28" class="b" text-anchor="middle" style="fill:${t.accent}">${esc(tool.glyph)}</text>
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
