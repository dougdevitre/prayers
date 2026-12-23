// Song sheets for the kids' area: kids/sheets/<slug>.pdf, one Letter page per
// song where it fits (two where it can't). A layout made for paper, not a
// print of the web page: a season-colored header with the song's icon, the
// lesson and "try this" side by side, then the words in two columns with each
// motion beside its line, and the Kid Moment and Big Finish as callouts. A
// chorus sung again with the same words collapses to one line. When a song
// is short the type starts large (12.5pt) and steps down (never below 9.5pt) until it
// fits one page; a song too long for that gets two pages at full size. Drawn in Stand's type (Source Serif 4, Source Sans 3). Run
// after a song's words, motions or lesson change:
//
//   node scripts/build-kids-sheets.js
//
// The PDFs are committed; Vercel serves them as they are.

const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const font = f => `data:font/woff;base64,${fs.readFileSync(path.join(ROOT, "fonts", f)).toString("base64")}`;

// Band = the season's own color; ink = a shade of it dark enough for text on white.
const SEASON = {
  "All seasons":   { band: "#24506a", ink: "#24506a", soft: "#e6eef3" },
  "Advent":        { band: "#6b4c9a", ink: "#5a3f84", soft: "#efeaf6" },
  "Christmas":     { band: "#e2b54f", ink: "#7a5a0c", soft: "#faf1db" },
  "Ordinary Time": { band: "#1e7a49", ink: "#1a6b40", soft: "#e5f2ea" },
  "Lent":          { band: "#6b4c9a", ink: "#5a3f84", soft: "#efeaf6" },
  "Holy Week":     { band: "#b3302e", ink: "#9c2826", soft: "#f8e7e6" },
  "Easter":        { band: "#e2b54f", ink: "#7a5a0c", soft: "#faf1db" },
};
const SITE = "prayers.dougdevitre.org";
const PAGE_H = 11 * 96, MARGIN_TOP = 0.45 * 96, MARGIN_BOTTOM = 0.7 * 96;
const USABLE = PAGE_H - MARGIN_TOP - MARGIN_BOTTOM;

const CSS = `
@font-face{font-family:Sans;font-weight:400;src:url(${font("source-sans-3-latin-400-normal.woff")})}
@font-face{font-family:Sans;font-weight:700;src:url(${font("source-sans-3-latin-700-normal.woff")})}
@font-face{font-family:Serif;font-weight:400;src:url(${font("source-serif-4-latin-400-normal.woff")})}
@font-face{font-family:Serif;font-weight:400;font-style:italic;src:url(${font("source-serif-4-latin-400-italic.woff")})}
@font-face{font-family:Serif;font-weight:600;src:url(${font("source-serif-4-latin-600-normal.woff")})}
*{box-sizing:border-box;margin:0;padding:0}
html{font-size:var(--fs,11pt)}
body{font-family:Sans;color:#1d2a33;line-height:1.3;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.head{display:grid;grid-template-columns:1fr auto;gap:18px;align-items:center;border-radius:14px;
  background:var(--soft);padding:16px 20px 16px 22px;border-left:10px solid var(--band)}
.kicker{font-weight:700;font-size:.72rem;letter-spacing:.12em;text-transform:uppercase;color:var(--ink)}
.kicker span{opacity:.55;margin:0 .35em}
h1{font-family:Serif;font-weight:600;font-size:2.35rem;line-height:1.05;letter-spacing:-.01em;margin:5px 0 4px;color:#132a3a}
.lesson{font-family:Serif;font-style:italic;font-size:1.05rem;color:#3c4a54}
.icon{width:92px;height:92px;flex:none}
.icon svg{width:100%;height:100%;display:block}
.learn{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:12px 0 4px}
.card{border:1.5px solid #e3ddd0;border-radius:12px;padding:10px 14px}
.card b{display:block;font-size:.66rem;letter-spacing:.12em;text-transform:uppercase;color:var(--ink);margin-bottom:3px}
.card p{font-family:Serif;font-size:1rem;line-height:1.3}
.card.take p{font-weight:600}
.meta{display:flex;flex-wrap:wrap;gap:2px 18px;font-size:.74rem;color:#5b6872;margin:8px 2px 10px}
.meta strong{color:#1d2a33}
.meta span{white-space:nowrap}
.cols{column-count:2;column-gap:26px;column-rule:1px solid #ece7dc}
.blk{break-inside:avoid;margin:0 0 11px}
.blk h2,.call h2{display:flex;align-items:baseline;gap:6px;flex-wrap:wrap;font-size:.74rem;font-weight:700;letter-spacing:.1em;
  text-transform:uppercase;color:var(--ink);border-bottom:2px solid var(--band);padding-bottom:2px;margin-bottom:5px}
.blk h2 i{font-family:Serif;font-style:italic;font-weight:400;text-transform:none;letter-spacing:0;font-size:.86rem;color:#5b6872}
.ln{display:flex;flex-wrap:wrap;align-items:baseline;column-gap:10px;padding:3px 0;border-bottom:1px dotted #e6e0d3;break-inside:avoid}
.ln:last-child{border-bottom:0}
.ln .t{font-weight:700;font-size:.96rem}
.ln .t{flex:0 1 auto}
.ln .m{margin-left:auto;text-align:right;font-family:Serif;font-style:italic;font-size:.84rem;color:#5b6872}
.who{display:inline-block;min-width:5.4em;margin-right:4px;font-size:.62rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--ink)}
.again{font-family:Serif;font-style:italic;color:#3c4a54;font-size:.92rem}
.again:before{content:"↻ ";font-style:normal;color:var(--band);font-weight:700}
.call{break-inside:avoid;margin:0 0 11px;border-radius:12px;background:var(--soft);padding:9px 12px}
.call h2{border:0;padding:0;margin-bottom:3px}
.call .ln .t{font-weight:400;font-family:Serif;font-size:.98rem}
.call .ln{display:block;border:0}
.call .ln .m{display:block;text-align:left}
`;

function splitHead(h) {
  const m = /^(.*?)\s*\((.*)\)\s*$/.exec(h);
  return m ? { label: m[1], note: m[2] } : { label: h, note: "" };
}

const line = r => `<div class="ln">${r.w && r.w !== "All" ? `<span class="who">${esc(r.w)}</span>` : ""}<span class="t">${esc(r.t)}</span>${r.m ? `<span class="m">${esc(r.m)}</span>` : ""}</div>`;

function blocks(sheet) {
  const seen = new Map();
  const out = [];
  for (const b of sheet) {
    if (/^(Narrator|How To Sing)/.test(b.h)) continue;
    const { label, note } = splitHead(b.h);
    const head = `<h2>${esc(label)}${note ? ` <i>${esc(note.replace(/^ALL\b,?\s*/i, (m, i, str) => str.length > m.length ? "everyone, " : "everyone"))}</i>` : ""}</h2>`;
    if (/^(Kid Moment|Big Finish)/.test(b.h)) {
      out.push(`<section class="call">${head.replace("<h2>", `<h2>${/^Kid/.test(b.h) ? "★" : "✦"} `)}${b.rows.map(line).join("")}</section>`);
      continue;
    }
    const key = b.rows.map(r => r.t).join("|");
    const kind = label.replace(/\s*\d+$/, "");
    if (!b.rows.length || (key && seen.get(key))) {
      out.push(`<section class="blk">${head}<p class="again">Sing the ${esc(kind.toLowerCase())} again, with the same motions.</p></section>`);
      continue;
    }
    if (key) seen.set(key, true);
    out.push(`<section class="blk">${head}${b.rows.map(line).join("")}</section>`);
  }
  return out.join("\n");
}

const colors = g => SEASON[g.season] || SEASON["All seasons"];

/** One song's sheet without the page around it, so a season pack can print the same sheet. */
function sheetBody(g, icons) {
  const kicker = [`Song ${g.n}`, g.season, g.date].filter(Boolean).map(esc).join("<span>·</span>");
  const mins = g.duration ? `${Math.floor(g.duration / 60)}:${String(Math.round(g.duration % 60)).padStart(2, "0")}` : "";
  return `<header class="head"><div><p class="kicker">${kicker}</p><h1>${esc(g.title)}</h1><p class="lesson">${esc(g.lesson)}</p></div>
<div class="icon" aria-hidden="true">${icons[g.icon] || ""}</div></header>
<div class="learn"><div class="card take"><b>Today we learned</b><p>${esc(g.take)}</p></div>
<div class="card"><b>Try this today</b><p>${esc(g.tryThis)}</p></div></div>
<p class="meta">${g.tune ? `<span>Tune: <strong>${esc(g.tune)}</strong></span>` : ""}${mins ? `<span>Video: <strong>${mins}</strong></span>` : ""}<span>Sing along: <strong>${SITE}/kids/songs/${esc(g.slug)}</strong></span></p>
<main class="cols">
${blocks(g.sheet)}
</main>`;
}

function html(g, icons) {
  const c = colors(g);
  return `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}</style></head>
<body style="--band:${c.band};--ink:${c.ink};--soft:${c.soft}">
${sheetBody(g, icons)}</body></html>`;
}

const FOOTER = `<div style="width:100%;font-family:Helvetica,Arial,sans-serif;font-size:7.5pt;color:#7a858c;padding:0 0.6in;display:flex;justify-content:space-between">
<span>♪ Kids Songs · The Church Year</span><span>${SITE}/kids</span><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>`;

module.exports = { CSS, SITE, esc, colors, sheetBody };

if (require.main === module) (async () => {
  const { songs } = JSON.parse(fs.readFileSync(path.join(ROOT, "kids", "songs.json"), "utf8"));
  const icons = JSON.parse(fs.readFileSync(path.join(ROOT, "kids", "card-icons.json"), "utf8"));
  const out = path.join(ROOT, "kids", "sheets");
  fs.mkdirSync(out, { recursive: true });
  const browser = await require("playwright").chromium.launch();
  // 8.5in minus 0.6in side margins, at 96px per inch: the width the PDF lays out at.
  const page = await browser.newPage({ viewport: { width: Math.round((8.5 - 1.2) * 96), height: 1000 }, colorScheme: "light" });
  await page.route(/^https?:/, r => r.abort());
  const report = [];
  for (const g of songs) {
    await page.setContent(html(g, icons), { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    await page.emulateMedia({ media: "print" });
    // Step the type down a little at a time until it fits one page; stop at 9.5pt.
    let fs_ = 12.5;
    for (;;) {
      await page.evaluate(v => document.documentElement.style.setProperty("--fs", `${v}pt`), fs_);
      const h = await page.evaluate(() => document.body.scrollHeight);
      if (h <= USABLE - 6) break;
      // Still too long at 9.5pt: give it two pages at full size instead.
      if (fs_ <= 9.5) { fs_ = 11; await page.evaluate(() => document.documentElement.style.setProperty("--fs", "11pt")); break; }
      fs_ = Math.round((fs_ - 0.25) * 100) / 100;
    }
    await page.pdf({ path: path.join(out, `${g.slug}.pdf`), format: "Letter", printBackground: true,
      displayHeaderFooter: true, headerTemplate: "<span></span>", footerTemplate: FOOTER,
      margin: { top: "0.45in", bottom: "0.7in", left: "0.6in", right: "0.6in" } });
    report.push(`${g.slug}:${fs_}`);
  }
  await browser.close();
  console.log(`Wrote ${songs.length} song sheets to kids/sheets/ (type size: ${report.join(" ")})`);
})().catch(e => { console.error(e); process.exit(1); });
