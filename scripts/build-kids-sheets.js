// Printed song sheets for the kids' area, three kinds, all under kids/sheets/:
//
//   <slug>.pdf          the leader's sheet: words with each motion beside its
//                       line, the lesson and "try this". One Letter page where
//                       it fits (two where it can't): the type starts at
//                       12.5pt and steps down, never below 9.5pt; a song too
//                       long for that gets two pages at 11pt. A chorus sung
//                       again with the same words collapses to one line.
//   choir/<slug>.pdf    the choir edition, for singers: words only, large
//                       type (16pt down to 12pt, then two pages), who sings
//                       each line, and every chorus written out in full each
//                       time it comes back.
//   Song-Planner.pdf    all 33 songs on two landscape pages for whoever plans
//                       the music: number, title, day, tune, length, lesson.
//
// Drawn in Stand's type (Source Serif 4, Source Sans 3), which is embedded
// under the names "Sheet Sans" and "Sheet Serif": a family called plain
// "Serif" is read as the generic one and printed in a fallback face.
// Run after a song's words, motions or lesson change:
//
//   npm run build:kids-sheets
//   CHROMIUM_PATH=/path/to/chrome npm run build:kids-sheets
//
// The PDFs are committed; Vercel serves them as they are. files.json records
// each one's pages, size, type size and a fingerprint of the HTML it was
// printed from, so tests/kids-sheets.test.js can tell when one is out of date.

const crypto = require("crypto");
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

// Not "Sans" and "Serif": those collide with the generic families.
const FONTS = `
@font-face{font-family:"Sheet Sans";font-weight:400;src:url(${font("source-sans-3-latin-400-normal.woff")})}
@font-face{font-family:"Sheet Sans";font-weight:700;src:url(${font("source-sans-3-latin-700-normal.woff")})}
@font-face{font-family:"Sheet Serif";font-weight:400;src:url(${font("source-serif-4-latin-400-normal.woff")})}
@font-face{font-family:"Sheet Serif";font-weight:400;font-style:italic;src:url(${font("source-serif-4-latin-400-italic.woff")})}
@font-face{font-family:"Sheet Serif";font-weight:600;src:url(${font("source-serif-4-latin-600-normal.woff")})}
`;

// The leader's sheet. The season pack nests these rules under its own page
// (scripts/build-kids-pack.js), so the fonts and the page box are kept apart.
const CSS = `
*{box-sizing:border-box;margin:0;padding:0}
html{font-size:var(--fs,11pt)}
body{font-family:"Sheet Sans",sans-serif;color:#1d2a33;line-height:1.3;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.head{display:grid;grid-template-columns:1fr auto;gap:18px;align-items:center;border-radius:14px;
  background:var(--soft);padding:16px 20px 16px 22px;border-left:10px solid var(--band)}
.kicker{font-weight:700;font-size:.72rem;letter-spacing:.12em;text-transform:uppercase;color:var(--ink)}
.kicker span{opacity:.55;margin:0 .35em}
h1{font-family:"Sheet Serif",serif;font-weight:600;font-size:2.35rem;line-height:1.05;letter-spacing:-.01em;margin:5px 0 4px;color:#132a3a}
.lesson{font-family:"Sheet Serif",serif;font-style:italic;font-size:1.05rem;color:#3c4a54}
.icon{width:92px;height:92px;flex:none}
.icon svg{width:100%;height:100%;display:block}
.learn{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:12px 0 4px}
.card{border:1.5px solid #e3ddd0;border-radius:12px;padding:10px 14px}
.card b{display:block;font-size:.66rem;letter-spacing:.12em;text-transform:uppercase;color:var(--ink);margin-bottom:3px}
.card p{font-family:"Sheet Serif",serif;font-size:1rem;line-height:1.3}
.card.take p{font-weight:600}
.meta{display:flex;flex-wrap:wrap;gap:2px 18px;font-size:.74rem;color:#5b6872;margin:8px 2px 10px}
.meta strong{color:#1d2a33}
.meta span{white-space:nowrap}
.cols{column-count:2;column-gap:26px;column-rule:1px solid #ece7dc}
.blk{break-inside:avoid;margin:0 0 11px}
.blk h2,.call h2{display:flex;align-items:baseline;gap:6px;flex-wrap:wrap;font-size:.74rem;font-weight:700;letter-spacing:.1em;
  text-transform:uppercase;color:var(--ink);border-bottom:2px solid var(--band);padding-bottom:2px;margin-bottom:5px}
.blk h2 i{font-family:"Sheet Serif",serif;font-style:italic;font-weight:400;text-transform:none;letter-spacing:0;font-size:.86rem;color:#5b6872}
.ln{display:flex;flex-wrap:wrap;align-items:baseline;column-gap:10px;padding:3px 0;border-bottom:1px dotted #e6e0d3;break-inside:avoid}
.ln:last-child{border-bottom:0}
.ln .t{font-weight:700;font-size:.96rem}
.ln .t{flex:0 1 auto}
.ln .m{margin-left:auto;text-align:right;font-family:"Sheet Serif",serif;font-style:italic;font-size:.84rem;color:#5b6872}
.who{display:inline-block;min-width:5.4em;margin-right:4px;font-size:.62rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--ink)}
.again{font-family:"Sheet Serif",serif;font-style:italic;color:#3c4a54;font-size:.92rem}
.mk{width:.82em;height:.82em;flex:none;align-self:center;fill:currentColor}
.again .mk{color:var(--band);vertical-align:-.08em;margin-right:.35em}
.call{break-inside:avoid;margin:0 0 11px;border-radius:12px;background:var(--soft);padding:9px 12px}
.call h2{border:0;padding:0;margin-bottom:3px}
.call .ln .t{font-weight:400;font-family:"Sheet Serif",serif;font-size:.98rem}
.call .ln{display:block;border:0}
.call .ln .m{display:block;text-align:left}
`;

// The three small marks are drawn, not typed: the embedded type has no star,
// sparkle or turning arrow, and a typed one prints in whatever face the
// machine that builds the PDF happens to have.
const mark = d => `<svg class="mk" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const MARK = {
  star: mark("M12 1.8l3 6.7 7.2.8-5.4 4.9 1.6 7.2L12 17.7l-6.4 3.7 1.6-7.2-5.4-4.9 7.2-.8z"),
  spark: mark("M12 1c.9 6 3.6 9.1 10 11-6.4 1.9-9.1 5-10 11-.9-6-3.6-9.1-10-11C8.4 10.1 11.1 7 12 1z"),
  again: mark("M12 4V1L7.5 5.5 12 10V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-8z")
};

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
      out.push(`<section class="call">${head.replace("<h2>", `<h2>${/^Kid/.test(b.h) ? MARK.star : MARK.spark}`)}${b.rows.map(line).join("")}</section>`);
      continue;
    }
    const key = b.rows.map(r => r.t).join("|");
    const kind = label.replace(/\s*\d+$/, "");
    if (!b.rows.length || (key && seen.get(key))) {
      out.push(`<section class="blk">${head}<p class="again">${MARK.again}Sing the ${esc(kind.toLowerCase())} again, with the same motions.</p></section>`);
      continue;
    }
    if (key) seen.set(key, true);
    out.push(`<section class="blk">${head}${b.rows.map(line).join("")}</section>`);
  }
  return out.join("\n");
}

const mmss = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
const colors = g => SEASON[g.season] || SEASON["All seasons"];

/** One song's sheet without the page around it, so a season pack can print the same sheet. */
function sheetBody(g, icons) {
  const kicker = [`Song ${g.n}`, g.season, g.date].filter(Boolean).map(esc).join("<span>·</span>");
  const mins = g.duration ? mmss(g.duration) : "";
  return `<header class="head"><div><p class="kicker">${kicker}</p><h1>${esc(g.title)}</h1><p class="lesson">${esc(g.lesson)}</p></div>
<div class="icon" aria-hidden="true">${icons[g.icon] || ""}</div></header>
<div class="learn"><div class="card take"><b>Today we learned</b><p>${esc(g.take)}</p></div>
<div class="card"><b>Try this today</b><p>${esc(g.tryThis)}</p></div></div>
<p class="meta">${g.tune ? `<span>Tune: <strong>${esc(g.tune)}</strong></span>` : ""}${mins ? `<span>Video: <strong>${mins}</strong></span>` : ""}<span>Sing along: <strong>${SITE}/kids/songs/${esc(g.slug)}</strong></span></p>
<main class="cols">
${blocks(g.sheet)}
</main>`;
}

// ---- The page around a sheet. The footer is drawn in the page's margin
// boxes, so it is set in the sheet's own type and can count pages.
const FOOT = `font:7.5pt "Sheet Sans",sans-serif;color:#5b6872`;
const pageCss = (left, { size = "Letter", margin = ".45in .6in .7in" } = {}) => `@page{size:${size};margin:${margin};
@bottom-left{content:"${left}";${FOOT}}@bottom-center{content:"${SITE}/kids";${FOOT}}
@bottom-right{content:"Page " counter(page) " of " counter(pages);${FOOT}}}`;
const VARS = c => `--band:${c.band};--ink:${c.ink};--soft:${c.soft}`;
const doc = (title, css, body, style = "") => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${FONTS}${css}</style></head>
<body${style ? ` style="${style}"` : ""}>
${body}</body></html>`;

function html(g, icons) {
  return doc(`${g.title}: words and motions`, pageCss("Kids Songs · The Church Year") + CSS, sheetBody(g, icons), VARS(colors(g)));
}

// ---- The choir edition: the words a singer needs, large, and nothing else.
// No motions, no lesson cards and no narrator (the video's own voice). What
// stays is everything said or sung in the room, in order: the opener, how to
// sing it, every verse, every chorus in full each time, the Kid Moment and
// the Big Finish. --fs is the size of a sung line.
const CHOIR_CSS = `
*{box-sizing:border-box;margin:0;padding:0}
html{font-size:var(--fs,14pt)}
body{font-family:"Sheet Sans",sans-serif;color:#111;line-height:1.42;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.head{display:grid;grid-template-columns:1fr auto;gap:16px;align-items:center;border-radius:14px;
  background:var(--soft);padding:12px 18px 12px 20px;border-left:10px solid var(--band)}
.kicker{font-weight:700;font-size:8.5pt;letter-spacing:.12em;text-transform:uppercase;color:var(--ink)}
.kicker span{opacity:.6;margin:0 .35em}
h1{font-family:"Sheet Serif",serif;font-weight:600;font-size:25pt;line-height:1.05;letter-spacing:-.01em;margin:4px 0 5px;color:#132a3a}
.meta{display:flex;flex-wrap:wrap;gap:1px 18px;font-size:10.5pt;line-height:1.3;color:#333}
.meta strong{color:#111}
.icon{width:68px;height:68px;flex:none}
.icon svg{width:100%;height:100%;display:block}
.cols{column-count:2;column-gap:28px;column-rule:1px solid #c9c2b3;margin-top:14px}
.blk,.call{break-inside:avoid;margin:0 0 .95rem}
h2{display:flex;align-items:baseline;gap:4px 8px;flex-wrap:wrap;font-size:.74rem;line-height:1.3;font-weight:700;letter-spacing:.1em;
  text-transform:uppercase;color:var(--ink);border-bottom:2px solid var(--band);padding-bottom:2px;margin-bottom:4px}
h2 .chip{background:var(--ink);color:#fff;border-radius:99px;padding:0 .65em;font-size:.6rem;letter-spacing:.08em}
h2 i{font-family:"Sheet Serif",serif;font-style:italic;font-weight:400;text-transform:none;letter-spacing:0;font-size:.82rem;color:#333}
.again{border-left:4px solid var(--band);padding-left:10px}
.ln{display:grid;grid-template-columns:1fr;padding:1px 0;break-inside:avoid}
.g .ln{grid-template-columns:3.5em 1fr}
.t{padding-left:1.1em;text-indent:-1.1em}
.who{font-size:.62rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--ink);padding-top:.42em}
.call{border-radius:12px;background:var(--soft);padding:9px 12px}
.call h2{border:0;padding:0;margin-bottom:2px}
.mk{width:.82em;height:.82em;flex:none;align-self:center;fill:currentColor}
.call .t,.tell,.do{font-size:.93rem;line-height:1.36}
.call .who{padding-top:.36em}
.tell,.do,.dir{font-family:"Sheet Serif",serif}
.do,.dir{font-style:italic}
.tell,.g .do{padding:1px 0}
.words{margin-top:6px;padding-top:5px;border-top:1.5px solid var(--band)}
.words .lab{font-size:.62rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--ink)}
.words .t{font-family:"Sheet Sans",sans-serif;font-size:1rem;line-height:1.42}
`;

const isNarrator = h => /^Narrator/.test(h);
const isSung = h => /^(Verse|Chorus|Refrain)/.test(h);
const comesBack = h => /^(Chorus|Refrain)/.test(h);
const kindOf = h => splitHead(h).label.replace(/\s*\d+$/, "");
// A direction a singer needs is one about the voice: how loud, how fast, who
// echoes whom. One about the body ("marching in place") is a motion, and the
// choir edition leaves the motions out.
const SINGING = /\b(sings?|whispers?|loud|louder|loudest|soft|softly|quiet|quietly|fast|echo)\b/i;
// A direction typed into a line, such as "[whispers]", is set apart from the
// words; one that is a motion or a prop ("[flex arms]") is left out.
const words = t => esc(t).replace(/\s*\[([^\]]+)\]\s*/g, (m, d) => SINGING.test(d) ? ` <i class="dir">[${d}]</i> ` : " ").trim();
// The songs whose Big Finish has the chorus sung once more, so its words are
// given again in that box. Listed by hand from each Big Finish's own wording
// ("Sing the chorus one last time", "…for the last chorus"), never guessed
// from it by a pattern. tests/kids-sheets.test.js holds the other side: a Big
// Finish that names a chorus or refrain and is not here must be listed there.
const FINISH_REFRAIN = new Set(["the-church-year-song", "st-nicholas", "immaculate-conception", "our-lady-of-guadalupe", "st-stephen", "holy-family",
  "mary-mother-of-god", "baptism-of-the-lord", "st-john-bosco", "candlemas", "ash-wednesday", "st-joseph", "holy-thursday", "easter-sunday",
  "divine-mercy-sunday", "ascension", "pentecost", "trinity-sunday", "sts-peter-and-paul", "assumption-of-mary", "guardian-angels"]);

/**
 * A song's sheet as a singer reads it: the narrator's blocks left out, each
 * row's motion dropped, a heading's note kept only when it is about the
 * voice, and a chorus that comes back given its words again.
 * A row with no words of its own (the children answer in their own way)
 * keeps its note, as a direction.
 */
function choirParts(g) {
  const sheet = g.sheet;
  const last = {};
  let refrain = null;
  const parts = [];
  for (const b of sheet) {
    if (isNarrator(b.h)) continue;
    const { label, note } = splitHead(b.h);
    const kind = kindOf(b.h);
    let rows = b.rows;
    if (comesBack(b.h)) {
      if (rows.length) last[kind] = rows; else rows = last[kind];
      if (!rows) throw new Error(`choir edition: "${b.h}" comes back before its words are given`);
      refrain = { kind, rows };
    }
    const everyone = /^ALL\b/i.test(note);
    const part = { h: b.h, label, kind, everyone, note: SINGING.test(note) ? note.replace(/^ALL\b,?\s*/i, "") : "", sung: isSung(b.h), again: comesBack(b.h),
      rows: rows.map(r => r.t ? { w: r.w, t: r.t } : { w: r.w, note: r.m }).filter(r => r.t || r.note) };
    // "Sing the chorus one last time": the words are given again, right there.
    if (/^Big Finish/.test(b.h) && FINISH_REFRAIN.has(g.slug)) {
      if (!refrain) throw new Error(`choir edition: ${g.slug} is listed in FINISH_REFRAIN but has no chorus or refrain before its Big Finish`);
      part.refrain = refrain;
    }
    parts.push(part);
  }
  return parts;
}

function choirLine(r, gutter) {
  const who = r.w ? `<span class="who">${esc(r.w)}</span>` : gutter ? `<span class="who"></span>` : "";
  return `<div class="ln">${who}${r.t ? `<span class="t">${words(r.t)}</span>` : `<span class="do">${esc(r.note)}</span>`}</div>`;
}

function choirBlock(p) {
  const mark = /^Kid/.test(p.h) ? MARK.star : /^Big/.test(p.h) ? MARK.spark : "";
  const head = `<h2>${mark}<span>${esc(p.label)}</span>${p.everyone ? `<span class="chip">Everyone</span>` : ""}${p.note ? `<i>${esc(p.note)}</i>` : ""}</h2>`;
  const gutter = p.rows.some(r => r.w);
  if (p.sung) return `<section class="blk${p.again ? " again" : ""}${gutter ? " g" : ""}" data-part="${esc(p.label)}">${head}${p.rows.map(r => choirLine(r, gutter)).join("")}</section>`;
  // Opener, How To Sing, Kid Moment, Big Finish: a line someone says keeps its
  // speaker; a line with no speaker is what to do, set as a sentence.
  const body = p.rows.map(r => r.w || !r.t ? choirLine(r, gutter) : `<p class="tell">${words(r.t)}</p>`).join("");
  const again = p.refrain ? `<div class="words" data-part="${esc(p.refrain.kind)}"><p class="lab">The ${esc(p.refrain.kind.toLowerCase())}, to sing here</p>${p.refrain.rows.map(r => choirLine(r, p.refrain.rows.some(x => x.w))).join("")}</div>` : "";
  return `<section class="call${gutter ? " g" : ""}" data-part="${esc(p.label)}">${head}${body}${again}</section>`;
}

function choirBody(g, icons) {
  const kicker = ["Choir edition", `Song ${g.n}`, g.season, g.date].filter(Boolean).map(esc).join("<span>·</span>");
  return `<header class="head"><div><p class="kicker">${kicker}</p><h1>${esc(g.title)}</h1>
<p class="meta">${g.tune ? `<span>Tune: <strong>${esc(g.tune)}</strong></span>` : ""}${g.duration ? `<span>Video length: <strong>${mmss(g.duration)}</strong></span>` : ""}<span>Words only, for singers</span></p></div>
<div class="icon" aria-hidden="true">${icons[g.icon] || ""}</div></header>
<main class="cols">
${choirParts(g).map(choirBlock).join("\n")}
</main>`;
}

function choirHtml(g, icons) {
  return doc(`${g.title}: choir edition`, pageCss("Kids Songs · Choir edition") + CHOIR_CSS, choirBody(g, icons), VARS(colors(g)));
}

// ---- The planner: every song on two landscape pages, for whoever chooses
// the music. Only what kids/songs.json holds: no key, tempo or range.
const PLANNER_FILE = "Song-Planner.pdf";
const PLANNER_YEAR = 2027;
// The days that move with Easter, as each song's own "date" words them.
const FROM_EASTER = { "ash-wednesday": -46, "palm-sunday": -7, "holy-thursday": -3, "good-friday": -2, "holy-saturday": -1, "easter-sunday": 0,
  "divine-mercy-sunday": 7, "ascension": 39, "pentecost": 49, "trinity-sunday": 56, "corpus-christi": 60 };
const monthDay = d => d.toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" });

/** The day a song falls on in `year`, for the days that move with Easter; null where the song's own date already says it. */
function movedDate(g, year = PLANNER_YEAR) {
  const { easter, stJoseph } = require("./build-kids-pack.js");
  if (g.slug in FROM_EASTER) return new Date(easter(year).getTime() + FROM_EASTER[g.slug] * 864e5);
  if (g.slug === "st-joseph" && monthDay(stJoseph(year)) !== g.date) return stJoseph(year);
  return null;
}

const PLANNER_CSS = `
*{box-sizing:border-box;margin:0;padding:0}
html{font-size:var(--fs,10.5pt)}
body{font-family:"Sheet Sans",sans-serif;color:#111;line-height:1.25;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.top{display:grid;grid-template-columns:auto 1fr;gap:26px;align-items:end;border-bottom:3px solid #111;padding-bottom:7px;margin-bottom:2px}
.kicker{font-weight:700;font-size:.74rem;letter-spacing:.12em;text-transform:uppercase}
h1{font-family:"Sheet Serif",serif;font-weight:600;font-size:2.2rem;line-height:1.05;letter-spacing:-.01em;white-space:nowrap}
.how{font-size:.95rem;line-height:1.3}
table{width:100%;border-collapse:collapse}
thead{display:table-header-group}
tr{break-inside:avoid}
th,td{text-align:left;vertical-align:top;padding:.27rem .7rem .27rem 0;border-bottom:1px solid #8a8a8a}
thead th{font-size:.72rem;letter-spacing:.1em;text-transform:uppercase;border-bottom:2px solid #111;padding-top:.5rem;vertical-align:bottom}
tbody{break-inside:avoid}
tr.season{break-after:avoid}
tr.season th{background:var(--soft);border-left:9px solid var(--band);border-top:1.5px solid #111;border-bottom:1.5px solid #111;
  padding:.24rem .6rem;font-size:.82rem;letter-spacing:.1em;text-transform:uppercase}
tr.season th span{font-weight:400;letter-spacing:0;text-transform:none;margin-left:.8em}
td.n{font-weight:700;text-align:right;padding-right:.8rem;width:2.2em}
td.title{font-family:"Sheet Serif",serif;font-weight:600;font-size:1.06rem;width:19%}
td.title a{color:inherit;text-decoration:none}
td.when{width:19%}
td.when small{display:block;font-size:.86rem;font-weight:700}
td.tune{width:24%}
td.len{white-space:nowrap;width:4.2em}
td.lesson{font-family:"Sheet Serif",serif;font-style:italic;padding-right:0}
.note{font-size:.86rem;margin-top:.55rem}
`;

function plannerHtml(songs) {
  const { runs } = require("./build-kids-pages.js");
  const row = g => {
    const moved = movedDate(g);
    return `<tr data-song="${esc(g.slug)}"><td class="n">${g.n}</td><td class="title"><a href="https://${SITE}/kids/songs/${esc(g.slug)}">${esc(g.title)}</a></td>
<td class="when">${esc(g.date)}${moved ? `<small>${PLANNER_YEAR}: ${monthDay(moved)}</small>` : ""}</td><td class="tune">${esc(g.tune || "")}</td><td class="len">${g.duration ? mmss(g.duration) : ""}</td><td class="lesson">${esc(g.lesson)}</td></tr>`;
  };
  const body = `<header class="top"><div><p class="kicker">Kids Songs · The Church Year</p><h1>Song planner</h1></div>
<p class="how"><strong>How to use this:</strong> find the day you are planning for, then open that song at <strong>${SITE}/kids/songs</strong> to watch it and print its two sheets: the leader’s sheet (words and motions) and the choir edition (words only, in large type). The songs are in church-year order: one song for any time, then Advent onward. Length is the length of the video.</p></header>
<table><thead><tr><th scope="col"></th><th scope="col">Song</th><th scope="col">Day</th><th scope="col">Tune</th><th scope="col">Length</th><th scope="col">What it teaches</th></tr></thead>
${runs(songs).map(r => `<tbody style="${VARS(colors(r))}"><tr class="season"><th scope="rowgroup" colspan="6">${esc(r.label)}<span>${r.songs.length} ${r.songs.length === 1 ? "song" : "songs"}</span></th></tr>
${r.songs.map(row).join("\n")}</tbody>`).join("\n")}</table>
<p class="note">Dates marked ${PLANNER_YEAR} are counted from Easter, ${monthDay(require("./build-kids-pack.js").easter(PLANNER_YEAR))}, ${PLANNER_YEAR}, as each song’s day describes. Some places keep a feast on a different day, so check your parish calendar.</p>`;
  return doc("Kids Songs: song planner", pageCss("Kids Songs · Song planner", { size: "11in 8.5in", margin: ".5in .55in .65in" }) + PLANNER_CSS, body);
}

// ---- What is built, and from what.
const DIR = path.join(ROOT, "kids", "sheets");
const FILES_JSON = path.join(DIR, "files.json");
const readJson = f => JSON.parse(fs.readFileSync(path.join(ROOT, "kids", f), "utf8"));

/** Every PDF this script writes, with the HTML it is printed from. */
function sources() {
  const { songs } = readJson("songs.json");
  const icons = readJson("card-icons.json");
  return [
    ...songs.map(g => ({ kind: "sheet", slug: g.slug, file: `${g.slug}.pdf`, html: html(g, icons) })),
    ...songs.map(g => ({ kind: "choir", slug: g.slug, file: `choir/${g.slug}.pdf`, html: choirHtml(g, icons) })),
    { kind: "planner", slug: "song-planner", file: PLANNER_FILE, html: plannerHtml(songs) }
  ];
}
const fingerprint = html => crypto.createHash("sha256").update(html).digest("hex");
const readFiles = () => fs.existsSync(FILES_JSON) ? JSON.parse(fs.readFileSync(FILES_JSON, "utf8")).files : [];

// The type sizes each kind may use, largest first, and the pages it may take.
// A leader's sheet that cannot fit one page at 9.5pt takes two at 11pt. A
// choir sheet aims for 14pt or more on one page and, among those sizes, takes
// the one that breaks the fewest sung lines in two (`fewestWraps`), the
// largest of those. Failing that it steps down as far as 12pt to stay on one
// page, and a song too long even for that takes two pages, never below 12pt.
const down = (from, to, step) => Array.from({ length: Math.round((from - to) / step) + 1 }, (_, i) => Math.round((from - i * step) * 100) / 100);
const FIT = {
  sheet: [{ pages: 1, sizes: down(12.5, 9.5, 0.25) }, { pages: 2, sizes: [11] }],
  choir: [{ pages: 1, sizes: down(16, 14, 0.5), fewestWraps: true }, { pages: 1, sizes: down(13.5, 12, 0.5) },
    { pages: 2, sizes: down(16, 14, 0.5), fewestWraps: true }, { pages: 2, sizes: down(13.5, 12, 0.5) }],
  planner: [{ pages: 2, sizes: down(11.5, 8.5, 0.25) }]
};
// Sung lines that take more than one line of type at the size now set.
const wrapped = () => [...document.querySelectorAll(".blk .t, .words .t")].filter(el => el.getBoundingClientRect().height > parseFloat(getComputedStyle(el).lineHeight) * 1.5).length;

async function build() {
  const { PDFDocument } = require("pdf-lib");
  const browser = await require("playwright").chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  const files = [];
  try {
    // 8.5in less the side margins, at 96px an inch: the width a portrait sheet prints at, so lines break on screen where they will on paper.
    const page = await browser.newPage({ viewport: { width: Math.round((8.5 - 1.2) * 96), height: 1000 }, colorScheme: "light" });
    await page.route(/^https?:/, r => r.abort());
    await page.emulateMedia({ media: "print" });
    for (const s of sources()) {
      await page.setContent(s.html, { waitUntil: "load" });
      await page.evaluate(() => document.fonts.ready);
      // Print at each size in turn and count the pages: the first that fits wins.
      let done = null;
      for (const { pages, sizes, fewestWraps } of FIT[s.kind]) {
        for (const size of sizes) {
          await page.evaluate(v => document.documentElement.style.setProperty("--fs", `${v}pt`), size);
          const bytes = await page.pdf({ printBackground: true, preferCSSPageSize: true });
          const count = (await PDFDocument.load(bytes)).getPageCount();
          if (count > pages) continue;
          const wraps = fewestWraps ? await page.evaluate(wrapped) : 0;
          if (!done || wraps < done.wraps) done = { bytes, pages: count, type: size, wraps };
          if (!wraps) break;
        }
        if (done) break;
      }
      if (!done) throw new Error(`${s.file}: does not fit its pages at any type size`);
      const out = path.join(DIR, s.file);
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, done.bytes);
      files.push({ file: s.file, kind: s.kind, slug: s.slug, pages: done.pages, type: done.type, bytes: done.bytes.length, source: fingerprint(s.html) });
    }
  } finally { await browser.close(); }
  fs.writeFileSync(FILES_JSON, JSON.stringify({ files }, null, 2) + "\n");
  for (const kind of ["sheet", "choir", "planner"]) {
    const list = files.filter(f => f.kind === kind);
    console.log(`${kind}: ${list.length} PDF${list.length === 1 ? "" : "s"} (${list.map(f => `${f.slug}:${f.type}pt${f.pages > 1 ? `/${f.pages}pp` : ""}`).join(" ")})`);
  }
}

module.exports = { CSS, FONTS, SITE, DIR, SINGING, FINISH_REFRAIN, pageCss, PLANNER_FILE, PLANNER_YEAR, esc, colors, sheetBody, html, choirParts, choirHtml, plannerHtml, movedDate, sources, fingerprint, readFiles };

if (require.main === module) build().catch(e => { console.error(e); process.exit(1); });
