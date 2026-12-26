// Printed song sheets for the kids' area, six kinds, all under kids/sheets/:
//
//   <slug>.pdf          the leader's sheet: words with each motion beside its
//                       line, the lesson and "try this". One Letter page where
//                       it fits (two where it can't): the type starts at
//                       12.5pt and steps down, never below 9.5pt, and no
//                       label below 8pt; a song too long for that gets two
//                       pages at 11pt. A chorus sung again with the same
//                       words collapses to one line.
//   choir/<slug>.pdf    the choir edition, for singers: words only, large
//                       type (16pt down to 12pt, then two pages), who sings
//                       each line, and every chorus written out in full each
//                       time it comes back.
//   Song-Planner.pdf    all 33 songs on two landscape pages for whoever plans
//                       the music: number, title, day, tune, length, lesson.
//   Kids-Songs-Flyer.pdf  one page to hand to families: a scan code, and all
//                       33 songs with their days (scripts/build-kids-flyer.js).
//   Kids-Songs-Bulletin-Insert.pdf  a half sheet for the Sunday bulletin, two
//                       to a page: a wheel of the church year to color and the
//                       same scan code (scripts/build-kids-insert.js).
//   Choir-Book.pdf      every choir sheet in one file, in church-year order: a
//                       cover, a contents page, then each song on a new page
//                       at the type size of its own sheet, with one run of
//                       page numbers and a bookmark for every song.
//
// Drawn in Stand's type (Source Serif 4, Source Sans 3), which is embedded
// under the names "Sheet Sans" and "Sheet Serif": a family called plain
// "Serif" is read as the generic one and printed in a fallback face.
// Run after a song's words, motions or lesson change:
//
//   npm run build:kids-sheets               → the PDFs whose sources changed
//   npm run build:kids-sheets -- --force    → every PDF
//   CHROMIUM_PATH=/path/to/chrome npm run build:kids-sheets
//
// The PDFs are committed; Vercel serves them as they are. files.json records
// each one's pages, size, hash, type size and a fingerprint of the HTML it was
// printed from, so tests/kids-sheets.test.js can tell when one is out of date.
// The fingerprint is of the HTML and of nothing else. A new Chromium, or a
// change to how a PDF is printed (FIT, printSheet(), buildBook() and
// addOutline() below, printForm() in scripts/build-kids-flyer.js, addFields()
// in scripts/workbook-form.js), leaves it as it is, so a plain build prints
// nothing: build with --force after either.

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
// Everything is sized in rem, which is the song's type size, and that steps
// down to fit the page. Nothing goes under SMALLEST: "Leader" and "Kids" are
// printed at it on every sheet, and so is the footer.
const SMALLEST = "8pt";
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
`.replace(/font-size:([\d.]+rem)/g, `font-size:max(${SMALLEST},$1)`);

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

const line = (r, everyone) => `<div class="ln">${r.w || everyone ? `<span class="who">${esc(r.w || "")}</span>` : ""}<span class="t">${esc(r.t)}</span>${r.m ? `<span class="m">${esc(r.m)}</span>` : ""}</div>`;
/**
 * The lines of one block. In a verse or a chorus, the lines after one for
 * everyone ("All") are everyone's too, up to the next label. They have a label
 * with nothing in it, so their words stand under the words of the first, as in
 * the choir edition. In a Kid Moment a line with no label is what to do.
 */
function lines(b) {
  let everyone = false;
  return b.rows.map(r => {
    if (r.w) everyone = r.w === "All" && isSung(b.h);
    return line(r, everyone);
  }).join("");
}

function blocks(sheet) {
  const seen = new Map();
  const out = [];
  for (const b of sheet) {
    if (/^(Narrator|How To Sing)/.test(b.h)) continue;
    const { label, note } = splitHead(b.h);
    const head = `<h2>${esc(label)}${note ? ` <i>${esc(note.replace(/^ALL\b,?\s*/i, (m, i, str) => str.length > m.length ? "everyone, " : "everyone"))}</i>` : ""}</h2>`;
    if (/^(Kid Moment|Big Finish)/.test(b.h)) {
      out.push(`<section class="call">${head.replace("<h2>", `<h2>${/^Kid/.test(b.h) ? MARK.star : MARK.spark}`)}${lines(b)}</section>`);
      continue;
    }
    const key = b.rows.map(r => r.t).join("|");
    const kind = label.replace(/\s*\d+$/, "");
    if (!b.rows.length || (key && seen.get(key))) {
      out.push(`<section class="blk">${head}<p class="again">${MARK.again}Sing the ${esc(kind.toLowerCase())} again, with the same motions.</p></section>`);
      continue;
    }
    if (key) seen.set(key, true);
    out.push(`<section class="blk">${head}${lines(b)}</section>`);
  }
  return out.join("\n");
}

const mmss = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
const colors = g => SEASON[g.season] || SEASON["All seasons"];
/** What stands over a song's title after its number: its season and its day, said once where they are one word (Easter Sunday's day is "Easter"). */
const seasonAndDay = g => [...new Set([g.season, g.date])].filter(Boolean);

/** One song's sheet without the page around it, so a season pack can print the same sheet. */
function sheetBody(g, icons) {
  const kicker = [`Song ${g.n}`, ...seasonAndDay(g)].map(esc).join("<span>·</span>");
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
const footType = size => `font:${size} "Sheet Sans",sans-serif;color:#5b6872`;
const FOOT = footType("7.5pt");
const pageCss = (left, { size = "Letter", margin = ".45in .6in .7in", foot = FOOT } = {}) => `@page{size:${size};margin:${margin};
@bottom-left{content:"${left}";${foot}}@bottom-center{content:"${SITE}/kids";${foot}}
@bottom-right{content:"Page " counter(page) " of " counter(pages);${foot}}}`;
const VARS = c => `--band:${c.band};--ink:${c.ink};--soft:${c.soft}`;
const doc = (title, css, body, style = "") => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${FONTS}${css}</style></head>
<body${style ? ` style="${style}"` : ""}>
${body}</body></html>`;

// The song's icon is drawn in pale colors for a dark card, so in print it
// sits on a dark disc: the same one on the leader's sheet, the choir edition,
// the choir book's cover and in the season packs. On the pale tint alone it
// all but disappears.
const ICON_DISC = "#132a3a";
// Chromium cuts off what reaches past the page's margins: at the right edge
// the hook of a last italic f ("hug yourself"), at the left the tail of a
// first j ("just like him"). So the margins stop ROOM short of the text on both
// sides, and all of it, footer included, stands where it would without this.
// The page's own text has to keep the same distance: body, on a leader's
// sheet, and .page, in a season pack, which prints these rules too.
const ROOM = 4; // in px, the unit a pack is measured in
const ROOM_CSS = `@page{margin-left:calc(.6in - ${ROOM}px);margin-right:calc(.6in - ${ROOM}px);@bottom-left{padding-left:${ROOM}px}@bottom-right{padding-right:${ROOM}px}}`;
// Beside a label ("Leader", "Kids", "All") stand its words or, where it has
// none, its direction, and when they are too long for the line they go on
// beside the label, never under it. In a Kid Moment or a Big Finish that is a
// grid. In a verse or an opener it is the most room they may take: the line
// less the label, its 4px margin and the 10px gap. There a motion that finds no
// room after the words goes to the next line, and a direction keeps to the
// right edge, as every motion does. Words that break do so near the middle, and
// none is left alone. A season pack nests these rules with CSS.
const LABEL_CSS = `.who{min-width:5em}
.who+.t:empty{display:none}
.call .ln:has(.who){display:grid;grid-template-columns:auto 1fr;align-items:baseline;column-gap:0}
.call .ln .m{grid-column:2;margin-left:0}
.blk .who+.t,.blk .who+.t:empty+.m{max-width:calc(100% - 14px - 5*max(${SMALLEST},.62rem))}
.who+.t,.who+.t:empty+.m{text-wrap:balance}
`;
// What the leader's own page adds to CSS. The disc: the icon's box keeps its
// size, so nothing else moves. A season pack has its own rule for it.
const SHEET_CSS = `.icon svg{background:${ICON_DISC};border-radius:50%}
${ROOM_CSS}
body{margin:0 ${ROOM}px}
${LABEL_CSS}`;

function html(g, icons) {
  return doc(`${g.title}: words and motions`, pageCss("Kids Songs · The Church Year", { foot: footType(SMALLEST) }) + CSS + SHEET_CSS, sheetBody(g, icons), VARS(colors(g)));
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
.icon svg{width:100%;height:100%;display:block;background:${ICON_DISC};border-radius:50%}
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
  const kicker = ["Choir edition", `Song ${g.n}`, ...seasonAndDay(g)].map(esc).join("<span>·</span>");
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
// The year whose dates the planner and the flyer print, for the days that move
// with Easter. They are over by the end of June, and parishes and schools hand
// things out in September: from July, tests/kids-sheets.test.js asks for the
// next year's.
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
<table><thead><tr><th scope="col"></th><th scope="col">Song</th><th scope="col">Day</th><th scope="col">Tune</th><th scope="col">Length</th><th scope="col">What it is about</th></tr></thead>
${runs(songs).map(r => `<tbody style="${VARS(colors(r))}"><tr class="season"><th scope="rowgroup" colspan="6">${esc(r.label)}<span>${r.songs.length} ${r.songs.length === 1 ? "song" : "songs"}</span></th></tr>
${r.songs.map(row).join("\n")}</tbody>`).join("\n")}</table>
<p class="note">Dates marked ${PLANNER_YEAR} are counted from Easter, ${monthDay(require("./build-kids-pack.js").easter(PLANNER_YEAR))}, ${PLANNER_YEAR}, as each song’s day describes. Some places keep a feast on a different day, so check your parish calendar.</p>`;
  return doc("Kids Songs: song planner", pageCss("Kids Songs · Song planner", { size: "11in 8.5in", margin: ".5in .55in .65in" }) + PLANNER_CSS, body);
}

// ---- The flyer: one page to hand to families (scripts/build-kids-flyer.js).
const FLYER_FILE = "Kids-Songs-Flyer.pdf";
// ---- The bulletin insert: a half sheet, two to a page (scripts/build-kids-insert.js).
const INSERT_FILE = "Kids-Songs-Bulletin-Insert.pdf";
// Both are laid out and printed by scripts of their own, each on one page.
const OWN = { flyer: "./build-kids-flyer.js", insert: "./build-kids-insert.js" };

// ---- Shared by everything below.
const DIR = path.join(ROOT, "kids", "sheets");
const FILES_JSON = path.join(DIR, "files.json");
const readJson = f => JSON.parse(fs.readFileSync(path.join(ROOT, "kids", f), "utf8"));
const fingerprint = html => crypto.createHash("sha256").update(html).digest("hex");
const down = (from, to, step) => Array.from({ length: Math.round((from - to) / step) + 1 }, (_, i) => Math.round((from - i * step) * 100) / 100);

// ---- The choir book: every choir sheet in one file, for a choir folder.
// Each song is printed again from the same words and layout as its own sheet,
// at the type size that sheet was fitted to, so a song reads the same in the
// book as on its single sheet. Only the footer differs: the book's pages are
// numbered in one run. The cover and contents are printed as one document, the
// songs one by one, and the pages are then joined and given bookmarks.
const BOOK_FILE = "Choir-Book.pdf";
const BOOK_FRONT = 2; // the cover and the contents page
const bookPageCss = (first, total) => `@page{size:Letter;margin:.45in .6in .7in;
@bottom-left{content:"Kids Songs · Choir book";${FOOT}}@bottom-center{content:"${SITE}/kids";${FOOT}}
@bottom-right{content:"Page " counter(page) " of ${total}";${FOOT}}}
html{counter-reset:page ${first - 1}}`;

const BOOK_CSS = `
*{box-sizing:border-box;margin:0;padding:0}
html{font-size:var(--fs,11pt)}
body{font-family:"Sheet Sans",sans-serif;color:#111;line-height:1.3;-webkit-print-color-adjust:exact;print-color-adjust:exact}
@page:first{@bottom-left{content:none}@bottom-center{content:none}@bottom-right{content:none}}
.cover{height:9.6in;display:flex;flex-direction:column;break-after:page;--band:#24506a;--ink:#24506a;--soft:#e6eef3}
.cover .head{border-radius:18pt;background:var(--soft);border-left:12pt solid var(--band);padding:30pt 30pt 32pt 32pt}
.kicker{font-weight:700;font-size:10pt;letter-spacing:.12em;text-transform:uppercase;color:var(--ink)}
.cover h1{font-family:"Sheet Serif",serif;font-weight:600;font-size:60pt;line-height:1;letter-spacing:-.015em;margin:10pt 0 14pt;color:#132a3a}
.cover .lead{font-family:"Sheet Serif",serif;font-style:italic;font-size:17pt;line-height:1.3;color:#333;max-width:26em}
.tiles{display:grid;grid-template-columns:repeat(11,1fr);gap:9pt;margin:auto 0}
.tile{aspect-ratio:1;border-radius:50%;background:${ICON_DISC};padding:5pt}
.tile svg{width:100%;height:100%;display:block}
.inside{display:grid;grid-template-columns:repeat(3,1fr);gap:12pt}
.inside div{border:1.5px solid #c9c2b3;border-radius:12pt;padding:12pt 14pt}
.inside b{display:block;font-size:8.5pt;letter-spacing:.12em;text-transform:uppercase;color:var(--ink);margin-bottom:4pt}
.inside p{font-family:"Sheet Serif",serif;font-size:13pt;line-height:1.36}
.cover .more{margin-top:auto;border-top:3px solid #111;padding-top:9pt;font-size:11.5pt;line-height:1.35}
.top{display:grid;grid-template-columns:auto 1fr;gap:26px;align-items:end;border-bottom:3px solid #111;padding-bottom:7px;margin-bottom:2px}
.top h1{font-family:"Sheet Serif",serif;font-weight:600;font-size:2.4rem;line-height:1.05;letter-spacing:-.01em}
.how{font-size:.98rem;line-height:1.3}
table{width:100%;border-collapse:collapse}
th,td{text-align:left;vertical-align:baseline;line-height:1.2;padding:.11rem .7rem .11rem 0;border-bottom:1px solid #8a8a8a}
thead th{font-size:.72rem;letter-spacing:.1em;text-transform:uppercase;border-bottom:2px solid #111;padding-top:.5rem}
tr.season th{background:var(--soft);border-left:9px solid var(--band);border-top:1.5px solid #111;border-bottom:1.5px solid #111;
  padding:.1rem .6rem;font-size:.72rem;letter-spacing:.1em;text-transform:uppercase}
td.n{font-weight:700;text-align:right;padding-right:.8rem;width:2.4em}
td.title{font-family:"Sheet Serif",serif;font-weight:600;font-size:1.08rem}
td.when{width:42%}
td.pg,th.pg{text-align:right;padding-right:.3rem;width:3.4em;font-weight:700;font-variant-numeric:tabular-nums}
`;

/**
 * Where each song starts in the book: the cover is page 1, the contents page
 * 2, and each song takes as many pages as its own choir sheet does (`files`
 * is the list files.json holds, or the one a build has just made).
 */
function bookPlan(files) {
  const { songs } = readJson("songs.json");
  let page = BOOK_FRONT + 1;
  const plan = songs.map(g => {
    const f = files.find(x => x.kind === "choir" && x.slug === g.slug);
    if (!f) throw new Error(`choir book: no choir sheet is recorded for ${g.slug}`);
    const at = { slug: g.slug, start: page, pages: f.pages, type: f.type };
    page += f.pages;
    return at;
  });
  return { songs: plan, total: page - 1 };
}

function bookFrontHtml(plan) {
  const { songs } = readJson("songs.json");
  const icons = readJson("card-icons.json");
  const { runs } = require("./build-kids-pages.js");
  const start = Object.fromEntries(plan.songs.map(s => [s.slug, s.start]));
  const row = g => `<tr data-song="${esc(g.slug)}" data-page="${start[g.slug]}"><td class="n">${g.n}</td><td class="title">${esc(g.title)}</td><td class="when">${esc(g.date)}</td><td class="pg">${start[g.slug]}</td></tr>`;
  const body = `<section class="cover"><header class="head"><p class="kicker">Kids Songs · The Church Year</p><h1>Choir book</h1>
<p class="lead">All ${songs.length} songs of the church year in one book: the words only, in large type, for singers.</p></header>
<div class="tiles" aria-hidden="true">${songs.map(g => `<div class="tile" style="${VARS(colors(g))}">${icons[g.icon] || ""}</div>`).join("")}</div>
<div class="inside"><div><b>In order</b><p>The songs follow the church year: one song for any time of year, then Advent onward. Each song starts on a new page.</p></div>
<div><b>For singers</b><p>Each page shows who sings each line. Every chorus is written out in full each time it comes back.</p></div>
<div><b>Find a song</b><p>The contents page lists each song with its day and its page. The page numbers run through the whole book.</p></div></div>
<p class="more">To watch a song, or to print its leader’s sheet with a motion beside each line, open <strong>${SITE}/kids/songs</strong>.</p></section>
<header class="top"><div><p class="kicker">Kids Songs · Choir book</p><h1>Contents</h1></div>
<p class="how">The songs are in church-year order. Each one starts on the page shown here.</p></header>
<table><thead><tr><th scope="col"></th><th scope="col">Song</th><th scope="col">Day</th><th scope="col" class="pg">Page</th></tr></thead>
${runs(songs).map(r => `<tbody style="${VARS(colors(r))}"><tr class="season"><th scope="rowgroup" colspan="4">${esc(r.label)}</th></tr>
${r.songs.map(row).join("\n")}</tbody>`).join("\n")}</table>`;
  return doc("Kids Songs: choir book", bookPageCss(1, plan.total) + BOOK_CSS, body);
}

/** One song as the book prints it: its choir sheet, at that sheet's type size, under the book's footer. */
function bookSongHtml(g, icons, at, total) {
  return doc(`${g.title}: choir book`, bookPageCss(at.start, total) + CHOIR_CSS + `:root{--fs:${at.type}pt}`, choirBody(g, icons), VARS(colors(g)));
}

/**
 * The choir book as it is built from `files`: the HTML of its front pages and
 * of each song, where each song starts, and one fingerprint of all of it.
 */
function bookSource(files) {
  const { songs } = readJson("songs.json");
  const icons = readJson("card-icons.json");
  const plan = bookPlan(files);
  const front = bookFrontHtml(plan);
  const parts = plan.songs.map((at, i) => ({ ...at, n: songs[i].n, title: songs[i].title, html: bookSongHtml(songs[i], icons, at, plan.total) }));
  return { kind: "book", slug: "choir-book", file: BOOK_FILE, front, songs: parts, total: plan.total, source: fingerprint([front, ...parts.map(p => p.html)].join("\n")) };
}

// ---- Reading a printed page back, to check the book against its contents,
// and a pack against what it should look like. For each page of a PDF made
// here, the pieces of text in the order they were drawn: { text, x, y, size },
// where a piece starts and how large it is in points, from the page's lower
// left corner. Enough for these files: each font's own table from glyph to
// letter, and the operators that place and draw text.
function pageRuns(pdf) {
  const { PDFName, PDFDict, PDFArray, PDFRawStream, PDFContentStream, decodePDFRawStream } = require("pdf-lib");
  const bytesOf = s => s instanceof PDFRawStream ? decodePDFRawStream(s).decode() : s instanceof PDFContentStream ? s.getUnencodedContents() : new Uint8Array();
  const latin = b => Buffer.from(b).toString("latin1");
  const utf16 = hex => { let out = ""; for (let i = 0; i + 4 <= hex.length; i += 4) out += String.fromCharCode(parseInt(hex.slice(i, i + 4), 16)); return out; };
  const maps = new Map();
  const mapOf = fontDict => {
    if (maps.has(fontDict)) return maps.get(fontDict);
    const map = new Map();
    const cmap = fontDict.lookup(PDFName.of("ToUnicode"));
    const text = cmap ? latin(bytesOf(cmap)) : "";
    for (const [, block] of text.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) for (const [, from, to] of block.matchAll(/<([0-9a-f]+)>\s*<([0-9a-f]+)>/gi)) map.set(parseInt(from, 16), utf16(to));
    for (const [, block] of text.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
      for (const [, lo, hi, to] of block.matchAll(/<([0-9a-f]+)>\s*<([0-9a-f]+)>\s*<([0-9a-f]+)>/gi)) {
        for (let c = parseInt(lo, 16); c <= parseInt(hi, 16); c++) map.set(c, String.fromCharCode(parseInt(to, 16) + c - parseInt(lo, 16)));
      }
      for (const [, lo, list] of block.matchAll(/<([0-9a-f]+)>\s*<[0-9a-f]+>\s*\[([^\]]*)\]/gi)) [...list.matchAll(/<([0-9a-f]+)>/gi)].forEach((m, i) => map.set(parseInt(lo, 16) + i, utf16(m[1])));
    }
    maps.set(fontDict, map);
    return map;
  };
  const START = [1, 0, 0, 1, 0, 0];
  const times = (a, b) => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3], a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]];
  // Text drawn by a page, and by the forms it draws (a page here is one form or a few). `at` is where the page has got to: scale and place.
  const read = (content, resources, at = START, depth = 0) => {
    const fonts = resources && resources.lookup(PDFName.of("Font"));
    const forms = resources && resources.lookup(PDFName.of("XObject"));
    const kept = [], runs = [];
    let map = new Map(), digits = 4, size = 0, line = START, run = null;
    for (const m of content.matchAll(/\/(\S+)\s+([\d.]+)\s+Tf|<([0-9a-f\s]*)>\s*Tj|\[((?:[^\]\\]|\\.)*)\]\s*TJ|\/(\S+)\s+Do|((?:-?[\d.]+\s+){6})(cm|Tm)\b|(?<=^|\s)(q|Q|BT)(?=\s|$)/gi)) {
      if (m[1] !== undefined) {
        const font = fonts instanceof PDFDict ? fonts.lookup(PDFName.of(m[1])) : null;
        map = font instanceof PDFDict ? mapOf(font) : new Map();
        // A glyph is four digits, or two in the font Chromium makes for letters with an outline.
        digits = font instanceof PDFDict && font.lookup(PDFName.of("Subtype")) === PDFName.of("Type3") ? 2 : 4;
        size = Number(m[2]);
        run = null;
      } else if (m[5] !== undefined) {
        const form = forms instanceof PDFDict ? forms.lookup(PDFName.of(m[5])) : null;
        if (form && form.dict && form.dict.lookup(PDFName.of("Subtype")) === PDFName.of("Form") && depth < 6) runs.push(...read(latin(bytesOf(form)), form.dict.lookup(PDFName.of("Resources")) || resources, at, depth + 1));
      } else if (m[7] !== undefined) {
        const matrix = m[6].trim().split(/\s+/).map(Number);
        if (m[7] === "cm") at = times(matrix, at);
        else { line = matrix; run = null; }
      } else if (m[8] !== undefined) {
        if (m[8] === "q") kept.push(at);
        else if (m[8] === "Q") at = kept.pop() || at;
        else { line = START; run = null; }
      } else {
        if (!run) {
          const [, , c, d, x, y] = times(line, at);
          runs.push(run = { text: "", x, y, size: size * Math.hypot(c, d) });
        }
        const hex = m[3] !== undefined ? m[3] : [...m[4].matchAll(/<([0-9a-f\s]*)>/gi)].map(x => x[1]).join("");
        const clean = hex.replace(/\s/g, "");
        for (let i = 0; i + digits <= clean.length; i += digits) run.text += map.get(parseInt(clean.slice(i, i + digits), 16)) || "";
      }
    }
    return runs;
  };
  return pdf.getPages().map(page => {
    const contents = page.node.Contents();
    const streams = contents instanceof PDFArray ? contents.asArray().map(r => pdf.context.lookup(r)) : contents ? [contents] : [];
    return read(streams.map(s => latin(bytesOf(s))).join("\n"), page.node.Resources());
  });
}
/** The text of each page, in the order it was drawn and with the spaces taken out (words are placed, not spaced). */
const pageTexts = pdf => pageRuns(pdf).map(runs => runs.map(r => r.text).join("").replace(/\s+/g, ""));
// Letters only as far as spacing and case go, and without the kicker's dots, which are drawn apart from its words.
const squash = s => String(s).replace(/[\s·]+/g, "").toLowerCase();

/**
 * What is wrong with a choir book, [] when nothing is: every song must start
 * on the page the contents page gives it, read from the pages themselves.
 */
function bookFaults(texts, book) {
  const faults = [];
  const { songs } = readJson("songs.json");
  const low = texts.map(squash);
  if (low.length !== book.total) faults.push(`${low.length} pages, not ${book.total}`);
  const contents = low[BOOK_FRONT - 1] || "";
  if (!contents.includes("contents")) faults.push(`page ${BOOK_FRONT} is not the contents page`);
  book.songs.forEach((at, i) => {
    const g = songs[i];
    const head = squash(`Choir edition Song ${g.n} ${g.season}`), title = squash(g.title);
    if (!contents.includes(squash(`${g.n}${g.title}${g.date}${at.start}`))) faults.push(`the contents page does not give ${g.slug} page ${at.start}`);
    const found = low.findIndex((t, p) => p >= BOOK_FRONT && t.includes(head) && t.includes(title)) + 1;
    if (found !== at.start) faults.push(`${g.slug} starts on page ${found || "none"}, and the contents page says ${at.start}`);
    for (let p = at.start; p < at.start + at.pages; p++) if (!(low[p - 1] || "").includes(squash(`Page ${p} of ${book.total}`))) faults.push(`page ${p} is not numbered "Page ${p} of ${book.total}"`);
  });
  return faults;
}

/**
 * Bookmarks, one a line: `items` are { title, page } with page counted from 1.
 * The PDF opens with them showing, unless `show` is false. A bookmark fits its
 * page to the window or, with `keepZoom`, goes to the top of it and leaves the
 * size the reader has set.
 */
function addOutline(pdf, items, { show = true, keepZoom = false } = {}) {
  const { PDFName, PDFHexString } = require("pdf-lib");
  const ctx = pdf.context;
  const pages = pdf.getPages();
  const root = ctx.nextRef();
  const refs = items.map(() => ctx.nextRef());
  items.forEach((it, i) => {
    const page = pages[it.page - 1];
    const d = ctx.obj({ Parent: root, Dest: keepZoom ? [page.ref, "XYZ", 0, page.getHeight(), 0] : [page.ref, "Fit"] });
    d.set(PDFName.of("Title"), PDFHexString.fromText(it.title));
    if (i > 0) d.set(PDFName.of("Prev"), refs[i - 1]);
    if (i < items.length - 1) d.set(PDFName.of("Next"), refs[i + 1]);
    ctx.assign(refs[i], d);
  });
  ctx.assign(root, ctx.obj({ Type: "Outlines", First: refs[0], Last: refs[refs.length - 1], Count: items.length }));
  pdf.catalog.set(PDFName.of("Outlines"), root);
  if (show) pdf.catalog.set(PDFName.of("PageMode"), PDFName.of("UseOutlines"));
}

/** The bookmarks of a PDF as [{ title, page }], page counted from 1. */
function outlineOf(pdf) {
  const { PDFName, PDFDict } = require("pdf-lib");
  const refs = pdf.getPages().map(p => p.ref);
  const out = [];
  const root = pdf.catalog.lookup(PDFName.of("Outlines"));
  for (let item = root instanceof PDFDict ? root.lookup(PDFName.of("First")) : null; item instanceof PDFDict; item = item.lookup(PDFName.of("Next"))) {
    out.push({ title: item.lookup(PDFName.of("Title")).decodeText(), page: refs.indexOf(item.lookup(PDFName.of("Dest")).get(0)) + 1 });
  }
  return out;
}
/**
 * The tags of a PDF, what a screen reader goes by, in reading order as
 * [{ tag, page, alt }]: "H1" for a page's title, "Figure" for a picture and so
 * on; the page it starts on, counted from 1; and a picture's description. []
 * for a PDF that has none.
 */
function tagsOf(pdf) {
  const { PDFName, PDFDict, PDFArray } = require("pdf-lib");
  const name = PDFName.of, pages = pdf.getPages().map(p => p.ref), out = [];
  // Hands back the page a tag is on: the one it names, or the first one named inside it.
  const walk = ref => {
    const tag = pdf.context.lookup(ref);
    if (tag instanceof PDFArray) return tag.asArray().map(walk).find(Boolean);
    if (!(tag instanceof PDFDict)) return undefined;
    const kind = tag.lookup(name("S")), entry = { tag: kind ? kind.decodeText() : "", alt: tag.has(name("Alt")) ? tag.lookup(name("Alt")).decodeText() : "" };
    if (kind) out.push(entry);
    const inside = walk(tag.get(name("K"))), page = tag.get(name("Pg")) || inside;
    entry.page = pages.indexOf(page) + 1;
    return page;
  };
  const root = pdf.catalog.lookup(name("StructTreeRoot"));
  if (root instanceof PDFDict) walk(root.get(name("K")));
  return out;
}
const bookmarks = book => [{ title: "Contents", page: BOOK_FRONT }, ...book.songs.map(s => ({ title: `${s.n}. ${s.title}`, page: s.start }))];

/** Prints the choir book from the choir sheets a build has just fitted. */
async function buildBook(page, files) {
  const { PDFDocument } = require("pdf-lib");
  const book = bookSource(files);
  const out = await PDFDocument.create();
  const add = async bytes => {
    const src = await PDFDocument.load(bytes);
    for (const p of await out.copyPages(src, src.getPageIndices())) out.addPage(p);
    return src.getPageCount();
  };
  const print = async html => {
    await page.setContent(html, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
  };
  // The contents page steps its type down until the cover and it make two pages.
  await print(book.front);
  let type = null;
  for (const size of down(12.5, 9, 0.25)) {
    await page.evaluate(v => document.documentElement.style.setProperty("--fs", `${v}pt`), size);
    const bytes = await page.pdf({ printBackground: true, preferCSSPageSize: true });
    if ((await PDFDocument.load(bytes)).getPageCount() !== BOOK_FRONT) continue;
    await add(bytes);
    type = size;
    break;
  }
  if (type === null) throw new Error(`${BOOK_FILE}: the cover and contents do not fit ${BOOK_FRONT} pages at any type size`);
  for (const s of book.songs) {
    await print(s.html);
    const count = await add(await page.pdf({ printBackground: true, preferCSSPageSize: true }));
    if (count !== s.pages) throw new Error(`${BOOK_FILE}: ${s.slug} takes ${count} pages in the book and ${s.pages} as its own sheet`);
  }
  out.setTitle("Kids Songs: choir book");
  out.setLanguage("en");
  addOutline(out, bookmarks(book));
  const bytes = await out.save();
  const faults = bookFaults(pageTexts(await PDFDocument.load(bytes)), book);
  if (faults.length) throw new Error(`${BOOK_FILE}: ${faults.join("; ")}`);
  return { bytes, pages: book.total, type };
}

// ---- What is built, and from what.

/** Every PDF printed straight from one HTML document, with that HTML. The choir book is made from these: see bookSource. */
function sources() {
  const { songs } = readJson("songs.json");
  const icons = readJson("card-icons.json");
  return [
    ...songs.map(g => ({ kind: "sheet", slug: g.slug, file: `${g.slug}.pdf`, html: html(g, icons) })),
    ...songs.map(g => ({ kind: "choir", slug: g.slug, file: `choir/${g.slug}.pdf`, html: choirHtml(g, icons) })),
    { kind: "planner", slug: "song-planner", file: PLANNER_FILE, html: plannerHtml(songs) },
    { kind: "flyer", slug: "kids-songs-flyer", file: FLYER_FILE, html: require(OWN.flyer).buildHtml(songs, icons) },
    { kind: "insert", slug: "kids-songs-bulletin-insert", file: INSERT_FILE, html: require(OWN.insert).buildHtml(songs) }
  ];
}
/** files.json's list ([] before the first build). One left with a merge's conflict markers, say, stops whoever reads it, by name and with the way out. */
function readFiles(file = FILES_JSON) {
  if (!fs.existsSync(file)) return [];
  let list, why = "it holds no list of files";
  try { list = JSON.parse(fs.readFileSync(file, "utf8")).files; } catch (e) { why = e.message; }
  if (!Array.isArray(list) || list.some(f => !f || typeof f !== "object")) throw new Error(`${path.relative(ROOT, file)} cannot be read (${why}): mend it, or write it again with npm run build:kids-sheets -- --force`);
  return list;
}

// The type sizes each kind may use, largest first, and the pages it may take.
// A leader's sheet that cannot fit one page at 9.5pt takes two at 11pt. A
// choir sheet aims for 14pt or more on one page and, among those sizes, takes
// the one that breaks the fewest sung lines in two (`fewestWraps`), the
// largest of those. Failing that it steps down as far as 12pt to stay on one
// page, and a song too long even for that takes two pages, never below 12pt.
const FIT = {
  sheet: [{ pages: 1, sizes: down(12.5, 9.5, 0.25) }, { pages: 2, sizes: [11] }],
  choir: [{ pages: 1, sizes: down(16, 14, 0.5), fewestWraps: true }, { pages: 1, sizes: down(13.5, 12, 0.5) },
    { pages: 2, sizes: down(16, 14, 0.5), fewestWraps: true }, { pages: 2, sizes: down(13.5, 12, 0.5) }],
  planner: [{ pages: 2, sizes: down(11.5, 8.5, 0.25) }]
};
// Sung lines that take more than one line of type at the size now set.
const wrapped = () => [...document.querySelectorAll(".blk .t, .words .t")].filter(el => el.getBoundingClientRect().height > parseFloat(getComputedStyle(el).lineHeight) * 1.5).length;

/** The PDF of one source, at the first of its kind's type sizes that fits its pages: { bytes, pages, type }. */
async function printSheet(page, s) {
  const { PDFDocument } = require("pdf-lib");
  await page.setContent(s.html, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  // Print at each size in turn and count the pages: the first that fits wins.
  let done = null;
  for (const { pages, sizes, fewestWraps } of FIT[s.kind]) {
    for (const size of sizes) {
      await page.evaluate(v => document.documentElement.style.setProperty("--fs", `${v}pt`), size);
      // The leader's sheets are tagged for a screen reader, as the season packs are: the title and each verse and chorus are headings.
      const bytes = await page.pdf({ printBackground: true, preferCSSPageSize: true, tagged: s.kind === "sheet" });
      const count = (await PDFDocument.load(bytes)).getPageCount();
      if (count > pages) continue;
      const wraps = fewestWraps ? await page.evaluate(wrapped) : 0;
      if (!done || wraps < done.wraps) done = { bytes, pages: count, type: size, wraps };
      if (!wraps) break;
    }
    if (done) break;
  }
  if (!done) throw new Error(`${s.file}: does not fit its pages at any type size`);
  return done;
}

/** Chromium as Playwright starts it: its own, or the one CHROMIUM_PATH names. */
const startChromium = () => require("playwright").chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });

/** Prints one source, whatever its kind: { bytes, pages, type }. */
const printOne = async (page, s) => OWN[s.kind] ? { bytes: await require(OWN[s.kind]).print(page, s.html), pages: 1, type: require(OWN[s.kind]).TYPE } : printSheet(page, s);

/**
 * Prints every PDF that is not what files.json records (every PDF, with
 * `force`), and writes files.json. One whose source is the recorded one, and
 * whose file is the one recorded, by hash, is left as it is: about one small
 * edit in ten leaves a PDF exactly as large as it was. Chromium is started only
 * if something has to be printed, so on an unchanged tree the build writes
 * nothing. Nothing is written until all of it has printed, so a build that
 * stops leaves the folder as it was; files.json goes last. A files.json that
 * cannot be read stops the build, unless it is forced. `dir`, `launch`,
 * `print`, `bind` and `log` are the tests' way in.
 */
async function build({ force = false, dir = DIR, launch = startChromium, print = printOne, bind = buildBook, log = console.log } = {}) {
  const json = path.join(dir, "files.json"), files = [], printed = new Map();
  let before = [], browser, page;
  try { before = readFiles(json); } catch (e) { if (!force) throw e; }
  const open = async () => {
    if (page) return page;
    browser = await launch();
    // 8.5in less the side margins, at 96px an inch: the width a choir sheet prints at, so its lines, which are counted on screen, break there as they will on paper.
    page = await browser.newPage({ viewport: { width: Math.round((8.5 - 1.2) * 96), height: 1000 }, colorScheme: "light" });
    await page.route(/^https?:/, r => r.abort());
    await page.emulateMedia({ media: "print" });
    return page;
  };
  const add = async (s, source, make) => {
    const was = before.find(f => f.file === s.file), at = path.join(dir, s.file);
    if (!force && was && was.source === source && fs.existsSync(at) && fingerprint(fs.readFileSync(at)) === was.sha256) return files.push(was);
    const { bytes, pages, type } = await make(await open());
    printed.set(s.file, bytes);
    files.push({ file: s.file, kind: s.kind, slug: s.slug, pages, type, bytes: bytes.length, sha256: fingerprint(bytes), source });
  };
  try {
    for (const s of sources()) await add(s, fingerprint(s.html), page => print(page, s));
    // The choir book last: it is printed from the choir sheets as they are now fitted.
    const book = bookSource(files);
    await add(book, book.source, page => bind(page, files));
  } finally { if (browser) await browser.close(); }
  for (const [file, bytes] of printed) {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    fs.writeFileSync(path.join(dir, file), bytes);
  }
  const text = JSON.stringify({ files }, null, 2) + "\n";
  if (!fs.existsSync(json) || fs.readFileSync(json, "utf8") !== text) fs.writeFileSync(json, text);
  for (const kind of ["sheet", "choir", "planner", "flyer", "insert", "book"]) {
    const list = files.filter(f => f.kind === kind), now = list.filter(f => printed.has(f.file));
    log(`${kind}: ${list.length} PDF${list.length === 1 ? "" : "s"}, ${now.length || "none"} printed${now.length ? ` (${now.map(f => `${f.slug}:${f.type}pt${f.pages > 1 ? `/${f.pages}pp` : ""}`).join(" ")})` : ""}`);
  }
}

/** The command line: --force, also when npm keeps it for itself (typed without the --), and nothing else. */
async function main(argv = process.argv.slice(2), env = process.env, run = build) {
  const unknown = argv.filter(arg => arg !== "--force");
  if (unknown.length) throw new Error(`build-kids-sheets does not know ${unknown.join(" ")}: its one option is --force, as in npm run build:kids-sheets -- --force`);
  return run({ force: argv.includes("--force") || env.npm_config_force === "true" });
}

module.exports = { CSS, LABEL_CSS, ROOM, ROOM_CSS, SHEET_CSS, CHOIR_CSS, SMALLEST, ICON_DISC, FONTS, SITE, DIR, SINGING, FINISH_REFRAIN, footType, pageCss, PLANNER_FILE, PLANNER_YEAR, FLYER_FILE, INSERT_FILE, BOOK_FILE, BOOK_FRONT, bookPlan, bookSource, bookFaults, bookmarks, addOutline, outlineOf, tagsOf, pageRuns, pageTexts, esc, colors, seasonAndDay, sheetBody, html, choirParts, choirHtml, plannerHtml, movedDate, monthDay, sources, fingerprint, readFiles, build, main };

if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
