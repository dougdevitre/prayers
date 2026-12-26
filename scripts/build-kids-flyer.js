// The flyer for the kids songs: one US Letter page to hand to families or to
// pin to a notice board. The heading, a scan code that opens /kids and what is
// there; then every song with its day, to keep on the fridge, with a circle to
// fill in once it has been sung; and a line for the name of whoever shares it,
// a form field to type into before printing or a rule to write on by hand.
//
// Titles, seasons and days are read from kids/songs.json. A day that moves
// with Easter is printed as a date, marked with its year: the song planner's
// (PLANNER_YEAR in scripts/build-kids-sheets.js), so setting that one year
// moves both. Every other day is in the song's own words.
//
// Printed with the song sheets, by npm run build:kids-sheets, and recorded
// with them in kids/sheets/files.json. The build fails, saying what, if
// anything runs off the page or a title and its day do not fit on one line. It
// has to work on an office printer in black and white: the code and the small
// type are pure black, since a printer sets navy as a pattern of dots, and no
// season is known by its color alone.

const { PDFDocument } = require("pdf-lib");
const { addFields } = require("./workbook-form.js");
const sheets = require("./build-kids-sheets.js");
const { runs, SEASONS } = require("./build-kids-pages.js");
const { easter, epiphanySunday } = require("./build-kids-pack.js");
const PACKS = require("./kids-packs.js");

const { FLYER_FILE } = sheets;
const TYPE = 11; // the size of its running text, in points
const TITLE = "Children’s songs for the church year";
const ADDRESS = `${sheets.SITE}/kids`;
const SHARED = "Shared with you by";
const { esc, monthDay } = sheets;

// ---- The days.
/** A song's day as the flyer words it. */
function dayOf(g, year = sheets.PLANNER_YEAR) {
  const date = sheets.movedDate(g, year);
  return date ? `${monthDay(date)}, ${year}` : g.date;
}
// The feasts that many parishes, most in the United States among them, keep on a Sunday, and which Sunday it is in a year. Each is marked with a star, and a line below the songs gives the three dates. (Where Epiphany’s Sunday is January 7 or 8, next in 2029, those parishes keep the Baptism of the Lord on the Monday after it. The flyer still has the song’s own “Sunday after Epiphany”.)
const SUNDAY = {
  "epiphany": year => epiphanySunday(year - 1),
  "ascension": year => new Date(easter(year).getTime() + 42 * 864e5),
  "corpus-christi": year => new Date(easter(year).getTime() + 63 * 864e5)
};

// ---- The scan code: black squares on white, as one drawing so no line shows between them.
// Its clear edge, four squares wide, is left by the layout.
function codeSvg() {
  const { modules } = require("qrcode").create(`https://${ADDRESS}`, { errorCorrectionLevel: "M" });
  const n = modules.size;
  let d = "";
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (!modules.get(y, x)) continue;
      const from = x;
      while (x + 1 < n && modules.get(y, x + 1)) x++;
      d += `M${from} ${y}h${x + 1 - from}v1H${from}z`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}"><path d="${d}" fill="#000"/></svg>`;
}

// ---- The year: a heading for each season and, under it, its songs on a
// string, each with a circle. In points: a heading is HEAD high, a song ROW.
// Both are whole pixels (32 and 18), so the browser rounds nothing and every
// song stands beside its circle.
const HEAD = 24, ROW = 13.5, X = 13;
// Each season's picture, by the name of a song icon, and its color in words, where the site's own (SEASONS) want more said: the first song sings “purple”.
const LOOK = {
  "All seasons": { icon: "wheel", name: "Start here", note: "learn every season’s color" },
  "Advent": { icon: "candle", note: "violet, or purple" },
  "Christmas": { icon: "manger" },
  "Ordinary Time · winter": { icon: "juggle", note: "winter, green" },
  "Lent": { icon: "cross", note: "violet, or purple" },
  "Holy Week": { icon: "palm" },
  "Easter": { icon: "tomb" },
  "Ordinary Time · summer and fall": { icon: "bird", note: "summer and fall, green" }
};
// The icons are drawn for a screen. Their greens and reds are lightened here, or they would sink into the disc in black and white.
const PALER = { "#24965A": "#8AD6AC", "#2FA866": "#8AD6AC", "#3DB872": "#A9E5C3", "#BA3634": "#EF9B8C", "#6B4C9A": "#B79FDE" };
const paler = svg => svg.replace(/#[0-9A-Fa-f]{6}/g, c => PALER[c.toUpperCase()] || c);

function string(band, icon, n, end) {
  const tall = HEAD + n * ROW, foot = end ? tall - ROW / 2 : tall + 4;
  const circles = Array.from({ length: n }, (_, i) => `<circle cx="${X}" cy="${HEAD + (i + 0.5) * ROW}" r="5.2"/>`).join("");
  const art = paler(icon).replace(/<svg [^>]*>/, `<svg x="${X - 11.5}" y="${HEAD / 2 - 11.5}" width="23" height="23" viewBox="0 0 200 200">`);
  return `<svg class="string" viewBox="0 0 26 ${tall}" style="height:${tall}pt" aria-hidden="true"><path d="M${X} ${HEAD / 2}V${foot}" stroke="${band}" stroke-width="4"/>
<g fill="#fff" stroke="#000" stroke-width="1.1">${circles}</g><circle cx="${X}" cy="${HEAD / 2}" r="12" fill="${sheets.ICON_DISC}" stroke="${band}" stroke-width="2"/>${art}</svg>`;
}

const CSS = `
@page{size:Letter;margin:0}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:#fff}
body{font-family:"Sheet Sans",sans-serif;font-size:${TYPE}pt;line-height:14.25pt;color:#000;-webkit-print-color-adjust:exact;print-color-adjust:exact}
main{display:flex;flex-direction:column;width:612pt;height:792pt;padding:33pt 39.6pt 34pt;overflow:hidden}
h1,h2,h3{font-family:"Sheet Serif",serif;font-weight:600;color:#132a3a}
h1{margin-top:-7pt;font-size:55pt;line-height:.95;letter-spacing:-.018em;white-space:nowrap}
a{color:inherit;text-decoration:none}
ul{list-style:none}
.scan{display:grid;grid-template-columns:156pt 1fr;gap:23.5pt;align-items:center;margin-top:15.5pt}
.code,.code img{display:block;width:156pt;height:156pt}
.scan h2{font-size:28.5pt;line-height:1.05;letter-spacing:-.01em;white-space:nowrap}
.address{margin:3pt 0 9pt;font-size:18.5pt;line-height:1.25;font-weight:700}
.facts{font-family:"Sheet Serif",serif;font-size:13pt;line-height:19.5pt}
.year{margin-top:22pt;border-top:1pt solid #000;padding-top:5pt}
.yearhead{display:flex;justify-content:space-between;align-items:baseline}
.yearhead h2{font-size:17pt;line-height:18.5pt}
.cols{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20pt;margin-top:3pt}
.season{display:grid;grid-template-columns:33pt minmax(0,1fr)}
.string{grid-row:1/3;display:block;width:26pt;overflow:visible}
h3{height:${HEAD}pt;padding-top:4.5pt;font-size:14pt;line-height:17pt;white-space:nowrap}
h3 span{margin-left:3pt;font-family:"Sheet Sans",sans-serif;font-weight:400;font-size:11pt;color:#000}
.season li{display:flex;justify-content:space-between;align-items:baseline;gap:8pt;height:${ROW}pt;line-height:${ROW}pt;white-space:nowrap}
.season li a{font-family:"Sheet Serif",serif;font-weight:600;font-size:11.5pt}
.day sup{display:inline-block;width:0;font-size:11pt;vertical-align:baseline}
.dates{margin-top:8.25pt;line-height:13.5pt;padding-left:33pt}
.also{margin-top:6pt;border-top:1pt solid #000;padding-top:4.5pt}
.shared{display:flex;align-items:flex-end;gap:7pt;margin-top:auto}
.shared b{flex:none;font-size:11.5pt}
.blank{flex:1;height:15pt;margin-right:9pt;border-bottom:1pt solid #000}
.from{flex:none;font-size:10.5pt;line-height:12.5pt}
`;

function buildHtml(songs, icons, year = sheets.PLANNER_YEAR) {
  // The seasons whose lessons are released, so a pack's release changes this line and the tests ask for the flyer again.
  const taught = PACKS.filter(p => p.reviewed).flatMap(p => p.seasons).join(", ").replace(/, ([^,]*)$/, " and $1");
  const row = g => `<li><a href="https://${ADDRESS}/songs/${esc(g.slug)}">${esc(g.title)}</a> <span class="day">${esc(dayOf(g, year))}${SUNDAY[g.slug] ? "<sup>*</sup>" : ""}</span></li>`;
  const season = (r, i, all) => {
    const look = LOOK[r.label], c = sheets.colors(r), last = i === all.length - 1;
    if (!look) throw new Error(`${FLYER_FILE}: no picture for ${r.label}`);
    return `<section class="season">${string(c.band, icons[look.icon], r.songs.length, last)}
<h3>${esc(look.name || r.season)} <span>${esc(look.note || SEASONS[r.season].color.replace(/^./, c => c.toLowerCase()))}</span></h3>
<ul>${r.songs.map(row).join("\n")}</ul></section>`;
  };
  const list = runs(songs), cut = list.findIndex(r => r.season === "Holy Week");
  const column = part => part.map(season).join("\n");
  const code = `<img alt="Scan code that opens ${ADDRESS}" src="data:image/svg+xml;base64,${Buffer.from(codeSvg()).toString("base64")}">`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(TITLE)}</title><style>${sheets.FONTS}${CSS}</style></head>
<body><main>
<h1>Children’s songs <br>for the church year</h1>
<section class="scan"><a class="code" href="https://${ADDRESS}">${code}</a>
<div><h2>Scan to watch and sing</h2>
<p class="address"><a href="https://${ADDRESS}">${ADDRESS}</a></p>
<ul class="facts"><li>${songs.length} videos in English, two to three minutes each.</li>
<li>Familiar tunes, such as <i>Twinkle, Twinkle, Little Star</i>.</li>
<li>Words on screen, and hand motions under each video.</li>
<li>Free. No sign-in, no ads and nothing collected.</li></ul></div></section>
<section class="year"><div class="yearhead"><h2>What to sing, and when</h2><p>At home: after each song, fill in its circle.</p></div>
<div class="cols"><div>${column(list.slice(0, cut))}</div>
<div>${column(list.slice(cut))}
<p class="dates">* In many parishes: ${songs.filter(g => SUNDAY[g.slug]).map(g => monthDay(SUNDAY[g.slug](year))).join(", ")}. <br>These and the ${year} dates change every year.</p></div></div></section>
<p class="also"><b>To listen to:</b> the first prayers children learn. <b>To print:</b> words and motions, or words only, on each song’s page; this&nbsp;flyer, and lessons with coloring pages for ${esc(taught)}, under “For grown-ups.”</p>
<p class="shared"><b>${SHARED}</b><span class="blank" data-field="shared-by" data-kind="text" data-tip="${SHARED}: the name of your church or school" data-size="11"></span><span class="from">From Stand, a free Christian <br>prayer companion on the web</span></p>
</main></body></html>`;
}

/** What is wrong with the page as laid out, [] when nothing is: runs in the browser. */
function faultsOnPage() {
  const main = document.querySelector("main"), box = main.getBoundingClientRect(), pad = getComputedStyle(main), out = [];
  const edge = { left: box.left + parseFloat(pad.paddingLeft) - 1, right: box.right - parseFloat(pad.paddingRight) + 1, top: box.top + parseFloat(pad.paddingTop) - 10, bottom: box.bottom - parseFloat(pad.paddingBottom) + 1 };
  const name = e => `${e.tagName.toLowerCase()} “${(e.textContent || "").trim().slice(0, 40)}”`;
  for (const e of main.querySelectorAll("*")) {
    // A date's star hangs in the margin on purpose.
    if (e.closest("svg") && e.tagName !== "svg" || e.tagName === "SUP") continue;
    const r = e.getBoundingClientRect();
    if (r.width && r.height && (r.left < edge.left || r.right > edge.right || r.top < edge.top || r.bottom > edge.bottom)) out.push(`${name(e)} runs off the page`);
  }
  if (main.scrollHeight > main.clientHeight + 1) out.push("the page is too full");
  // A heading may not wrap and keeps its box, so one too long for its line runs on past it.
  for (const h of main.querySelectorAll("h1,h2,h3")) if (h.scrollWidth > h.clientWidth) out.push(`${name(h)} is too long for its line`);
  const parts = [...main.children].map(e => e.getBoundingClientRect());
  for (let i = 1; i < parts.length; i++) if (parts[i].top < parts[i - 1].bottom - 1) out.push(`${name(main.children[i])} runs into what is above it`);
  // A column keeps its width, so a title and a day too long to share a line run past the end of it.
  for (const li of main.querySelectorAll(".season li")) {
    if (li.lastElementChild.getBoundingClientRect().right > li.getBoundingClientRect().right + 1) out.push(`${name(li)}: the title and the day are too long for one line`);
  }
  return out;
}

/**
 * Prints a page that has form fields, its `html` set in `page`, a Playwright
 * page: this flyer's, and the bulletin insert's (scripts/build-kids-insert.js).
 * What is typed into a field prints in black, like the words beside it. Throws,
 * naming `file` and what `faults` found in the browser, if the page does not
 * hold it all.
 */
async function printForm(page, html, file, faults) {
  await page.setContent(html, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  const found = await page.evaluate(faults);
  if (found.length) throw new Error(`${file}: ${found.join("; ")}`);
  const fields = await page.evaluate(() => [...document.querySelectorAll("[data-field]")].map(el => {
    const r = el.getBoundingClientRect(), d = el.dataset;
    return { page: 0, name: d.field, kind: d.kind, tip: d.tip, size: Number(d.size), hit: { x: r.left, y: r.top, w: r.width, h: r.height } };
  }));
  const bytes = await page.pdf({ printBackground: true, preferCSSPageSize: true, tagged: true });
  const pdf = await PDFDocument.load(await addFields(bytes, fields), { updateMetadata: false });
  for (const field of pdf.getForm().getFields()) field.acroField.setDefaultAppearance(`0 g /Helvetica ${fields.find(f => f.name === field.getName()).size} Tf`);
  return Buffer.from(await pdf.save({ useObjectStreams: false, updateFieldAppearances: false }));
}

/** Prints the flyer in `page`. */
const print = (page, html) => printForm(page, html, FLYER_FILE, faultsOnPage);

module.exports = { TYPE, TITLE, ADDRESS, SHARED, SUNDAY, dayOf, codeSvg, buildHtml, printForm, print };
