#!/usr/bin/env node
// The Lent and Holy Week pack: kids/packs/<file>.pdf, one US Letter PDF for a
// parent, teacher or catechist. A cover, a page on leading, then three pages
// for each Lent and Holy Week song (lesson, song sheet, coloring page), a
// forty-step path to color, and a note for home in English and in Spanish.
//
//   npm run build:kids-pack
//   CHROMIUM_PATH=/path/to/chrome npm run build:kids-pack
//
// The words are in scripts/kids-pack-lent.js, the pictures in
// scripts/kids-pack-art.js, and the song sheets come from kids/songs.json
// through scripts/build-kids-sheets.js, so a song reads the same in both.
// kids/packs/files.json records the page count, the size and a fingerprint of
// the HTML, so tests/kids-pack.test.js can tell when the PDF is out of date.
// Until the pack's text is reviewed (`reviewed` in its content file), the PDF
// carries a draft note and no page on the site links to it.

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const sheets = require("./build-kids-sheets.js");
const pack = require("./kids-pack-lent.js");
const { ART, picture, pathSvg } = require("./kids-pack-art.js");

const ROOT = path.join(__dirname, "..");
const DIR = path.join(ROOT, "kids", "packs");
const FILES_JSON = path.join(DIR, "files.json");
const { esc, SITE } = sheets;
const readJson = f => JSON.parse(fs.readFileSync(path.join(ROOT, "kids", f), "utf8"));

// ---- Dates. Easter by the Gregorian computus (Meeus/Jones/Butcher).
function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const g = Math.floor((8 * b + 13) / 25), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return new Date(Date.UTC(y, Math.floor(n / 31) - 1, n % 31 + 1));
}
const plus = (date, days) => new Date(date.getTime() + days * 864e5);
const short = date => date.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
/** St. Joseph's day in the U.S. calendar: March 19, moved off a Sunday of Lent to Monday, and out of Holy Week to the day before Palm Sunday. */
function stJoseph(y) {
  const day = new Date(Date.UTC(y, 2, 19)), palm = plus(easter(y), -7);
  if (day >= palm) return plus(palm, -1);
  return day.getUTCDay() === 0 ? plus(day, 1) : day;
}
const DATES = [
  ["Ash Wednesday", y => plus(easter(y), -46)], ["St. Patrick", y => new Date(Date.UTC(y, 2, 17))], ["St. Joseph", stJoseph],
  ["Palm Sunday", y => plus(easter(y), -7)], ["Holy Thursday", y => plus(easter(y), -3)], ["Good Friday", y => plus(easter(y), -2)],
  ["Holy Saturday", y => plus(easter(y), -1)], ["Easter Sunday", easter]
];

// ---- Styles. The song sheets' own CSS sizes everything in rem and by bare
// element, so it is nested under .sheet and its rem made relative to --fs.
const sheetFonts = sheets.CSS.match(/@font-face\{[^}]*\}/g).join("\n").replace(/font-family:(Sans|Serif)/g, 'font-family:"Pack $1"');
const sheetRules = sheets.CSS.replace(/@font-face\{[^}]*\}/g, "").replace(/^(\*|html|body)\{[^}]*\}$/gm, "")
  .replace(/([\d.]+)rem/g, "calc(var(--fs) * $1)").replace(/font-family:(Sans|Serif)/g, 'font-family:"Pack $1"');

const CSS = `${sheetFonts}
@page{size:Letter;margin:.45in .6in .7in}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:"Pack Sans",sans-serif;font-size:11.5pt;color:#1d2a33;line-height:1.38;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.page{height:9.8in;break-after:page;display:flex;flex-direction:column;overflow:hidden}
.page:last-child{break-after:auto}
.page>*{flex:none}
.sheet{display:block;font-size:var(--fs);line-height:1.3;${sheetRules}}
h1,h2.big{font-family:"Pack Serif",serif;font-weight:600;color:#132a3a;line-height:1.08;letter-spacing:-.01em}
.top{border-left:10px solid var(--band);background:var(--soft);border-radius:14px;padding:13px 20px;margin-bottom:12px}
.top h2.big{font-size:25pt;margin-top:3px}
.kick{font-size:8.5pt;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--ink)}
.lab{font-size:9pt;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--ink);border-bottom:2px solid var(--band);padding-bottom:2px;margin-bottom:6px}
.sec{margin-bottom:13px}
.tell{font-family:"Pack Serif",serif;font-size:13pt;line-height:1.42}
.two{display:grid;grid-template-columns:1fr 1fr;gap:22px}
ul,ol{padding-left:1.25em}li{margin-bottom:4px}
li::marker{color:var(--ink);font-weight:700}
.need{color:#4c5962;margin:2px 0 6px}
.box{border-radius:12px;background:var(--soft);padding:11px 15px;margin-bottom:13px}
.box .lab{border:0;margin-bottom:2px;padding:0}
.box p.pray{font-family:"Pack Serif",serif;font-size:13pt;line-height:1.42}
.know{border:1.5px solid #ddd5c5;border-radius:12px;padding:11px 15px}
.know .lab{border:0;margin-bottom:2px;padding:0}
table{border-collapse:collapse;width:100%}
th,td{text-align:left;padding:4.5px 8px 4.5px 0;border-bottom:1px solid #e6e0d3;vertical-align:top}
thead th{font-size:9pt;color:var(--ink);border-bottom:2px solid var(--band)}
tbody th{font-weight:700;white-space:nowrap}
.cover{border-radius:18px;background:var(--soft);border-top:14px solid var(--band);padding:.62in .6in .4in;height:100%;display:flex;flex-direction:column}
.cover h1{font-size:42pt;white-space:nowrap;margin:10px 0 12px}
.cover .sub{font-family:"Pack Serif",serif;font-style:italic;font-size:16pt;color:#3c4a54;line-height:1.3}
.icons{display:flex;gap:16px;margin:.42in 0}
.icons{justify-content:space-between}
.icons svg{width:72px;height:72px}
.icons svg,.sheet .icon svg{background:#132a3a;border-radius:50%}
.cover td,.cover th{border-color:#d8cde6;font-size:12pt;padding:5px 8px 5px 0}
.cover td:last-child{text-align:right;color:#4c5962}
.cover .foot{margin-top:auto;font-size:10pt;color:#3c4a54}
.draft{font-weight:700;color:#8a2c1c;margin-top:6px}
.color{align-items:stretch}
.color h2{font-family:"Pack Sans";font-size:36pt;font-weight:700;text-align:center;color:#fff;-webkit-text-stroke:1.6pt #222;letter-spacing:.05em;line-height:1.1}
.color .cap{text-align:center;font-family:"Pack Serif",serif;font-size:15pt;margin:8px 0 6px}
.color .name{font-size:11pt;color:#4c5962}
.line{display:block;margin:4px auto 0;width:100%;fill:#fff;stroke:#222;stroke-width:5;stroke-linejoin:round;stroke-linecap:round}
.color .line{height:7.95in;margin-top:10px}
.color .name{margin-top:auto}
.lesson{font-size:13.2pt}
.lesson .tell{font-size:15.5pt}
.lesson .box p.pray{font-size:15pt}
.lesson .sec,.lesson .box{margin-bottom:17px}
.line text{fill:#fff;stroke-width:1.6;font-family:"Pack Sans";font-weight:700;font-size:38px;text-anchor:middle;letter-spacing:1px}
.line text.num{fill:#222;stroke:none;font-size:22px;letter-spacing:0}
.key{display:flex;justify-content:center;gap:34px;margin:8px 0 2px;font-size:12pt}
.key span:before{content:"";display:inline-block;width:17px;height:17px;border:2px solid #222;border-radius:50%;margin-right:7px;vertical-align:-3px}
.letter{font-size:13.5pt;line-height:1.45}
.letter p{margin-bottom:10px}
.letter .hello{font-family:"Pack Serif",serif;font-size:19pt;font-weight:600;color:#132a3a}
.letter dl{margin:14px 0 6px}
.letter .f{display:flex;align-items:flex-end;gap:10px;height:35px}
.letter .f b{white-space:nowrap}.letter .f i{flex:1;border-bottom:1.3px solid #7a858c}
`;

const VARS = c => `--band:${c.band};--ink:${c.ink};--soft:${c.soft}`;
const LENT = sheets.colors({ season: "Lent" });

function buildHtml() {
  const { songs } = readJson("songs.json");
  const icons = readJson("card-icons.json");
  const list = pack.lessons.map(l => {
    const g = songs.find(s => s.slug === l.slug);
    if (!g) throw new Error(`kids pack: no song ${l.slug} in kids/songs.json`);
    return { l, g };
  });
  const firstLesson = 3; // cover, leading, then three pages a song
  const pages = [];
  const add = (inner, { cls = "", c = LENT, lang = "", style = "" } = {}) =>
    pages.push(`<section class="page ${cls}"${lang ? ` lang="${lang}"` : ""} style="${VARS(c)};${style}">${inner}</section>`);
  const after = firstLesson + list.length * 3;

  add(`<div class="cover"><p class="kick">Stand Kids · A pack for home, class and church</p><h1>${esc(pack.title)}</h1>
<p class="sub">${esc(pack.subtitle)}</p>
<div class="icons" aria-hidden="true">${list.map(({ g }) => icons[g.icon] || "").join("")}</div>
<table><tbody><tr><th scope="row">Leading a session</th><td>page 2</td></tr>
${list.map(({ g }, i) => `<tr><th scope="row">${esc(g.title)}</th><td>pages ${firstLesson + i * 3}–${firstLesson + i * 3 + 2}</td></tr>`).join("\n")}
<tr><th scope="row">My path to Easter</th><td>page ${after}</td></tr><tr><th scope="row">A note for home, English and Spanish</th><td>pages ${after + 1}–${after + 2}</td></tr></tbody></table>
<div class="foot"><p>Free to print and copy for your family, class or parish. Print at actual size on US Letter paper. Every song is free to watch at <strong>${SITE}/kids/songs</strong></p>
${pack.reviewed ? "" : `<p class="draft">${esc(pack.draft)}</p>`}</div></div>`);

  add(`<header class="top"><p class="kick">For the person leading</p><h2 class="big">Leading a session</h2></header>
<div class="sec"><p>Each song has three pages: a <strong>lesson</strong> for you, the <strong>words and motions</strong>, and a <strong>coloring page</strong> to copy. Use one song or all seven. The times add up to half an hour; skip whatever doesn’t fit.</p></div>
<div class="sec"><p class="lab">One session, 30 minutes</p><table><tbody>${pack.session.map(([t, h, d]) => `<tr><td style="white-space:nowrap">${t}</td><th scope="row">${esc(h)}</th><td>${esc(d)}</td></tr>`).join("")}</tbody></table></div>
<div class="sec"><p class="lab">When to use each song</p><table><thead><tr><th scope="col">Day</th>${pack.years.map(y => `<th scope="col">${y}</th>`).join("")}</tr></thead><tbody>${DATES.map(([name, on]) => `<tr><th scope="row">${name}</th>${pack.years.map(y => `<td>${short(on(y))}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
<div class="know"><p class="lab">Taking care of the children</p><ul>${pack.care.map(t => `<li>${esc(t)}</li>`).join("")}</ul></div>`);

  for (const { l, g } of list) {
    const c = sheets.colors(g);
    add(`<header class="top"><p class="kick">Lesson · ${esc(g.date)}</p><h2 class="big">${esc(g.title)}</h2></header>
<div class="sec"><p class="lab">Tell the story · ${esc(l.ref)}</p><p class="tell">${esc(l.tell)}</p></div>
<div class="two"><div class="sec"><p class="lab">Talk about it</p><ul>${l.talk.map(t => `<li>${esc(t)}</li>`).join("")}</ul></div>
<div class="sec"><p class="lab">Make: ${esc(l.make.title)}</p><p class="need"><strong>You need:</strong> ${esc(l.make.need)}</p><ol>${l.make.steps.map(t => `<li>${esc(t)}</li>`).join("")}</ol></div></div>
<div class="box"><p class="lab">Pray together</p><p class="pray">${esc(l.pray)}</p></div>
<div class="know"><p class="lab">Good to know</p><p>${esc(l.know)}</p></div>`, { cls: "lesson", c });
    add(sheets.sheetBody(g, icons), { cls: "sheet", c, style: "--fs:12.5pt" });
    add(`<h2>${esc(g.title)}</h2>${picture(g.slug)}<p class="cap">${esc(ART[g.slug].caption)}</p><p class="name">Name:</p>`, { cls: "color", c });
  }

  add(`<header class="top"><p class="kick">For the children</p><h2 class="big">My path to Easter</h2></header>
<p>Lent has forty days, not counting Sundays. Start on Ash Wednesday. Each day but Sunday, do one small thing and color a step: one color for each kind. Missed a day? Just start again.</p>
<div class="key"><span>Pray</span><span>Fast</span><span>Give</span></div>${pathSvg()}<p class="name" style="margin-top:auto">Name:</p>`);

  for (const t of pack.letters) add(`<header class="top"><p class="kick">${esc(t.kicker)}</p><h2 class="big">${t.lang === "es" ? "Cuaresma y Semana Santa" : esc(pack.title)}</h2></header>
<div class="letter"><p class="hello">${esc(t.hello)}</p>${t.body.map(p => `<p>${esc(p)}</p>`).join("")}
<div class="box"><p class="lab">${esc(t.listTitle)}</p><ul>${t.list.map(([b, x]) => `<li><strong>${esc(b)}</strong> ${esc(x)}</li>`).join("")}</ul></div>
<p><strong>${esc(t.sing)}.</strong> ${esc(t.singText)} <strong>${SITE}/kids</strong></p>
${t.fields.map(f => `<div class="f"><b>${esc(f)}</b><i></i></div>`).join("")}
<p style="margin-top:20px">${esc(t.bye)}</p><div class="f"><i></i></div></div>`, { lang: t.lang });

  return { pages: pages.length, html: `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(pack.title)}: ${esc(pack.subtitle)}</title><style>${CSS}</style></head><body>${pages.join("\n")}</body></html>` };
}

const fingerprint = () => crypto.createHash("sha256").update(buildHtml().html).digest("hex");
const readFiles = () => fs.existsSync(FILES_JSON) ? JSON.parse(fs.readFileSync(FILES_JSON, "utf8")).files : [];

const FOOTER = `<div style="width:100%;font-family:Helvetica,Arial,sans-serif;font-size:7.5pt;color:#66727a;padding:0 0.6in;display:flex;justify-content:space-between">
<span>Stand Kids · ${esc(pack.title)}${pack.reviewed ? "" : " · Preview, awaiting pastoral review"}</span><span>${SITE}/kids</span><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>`;

async function build() {
  const { PDFDocument } = require("pdf-lib");
  const browser = await require("playwright").chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  try {
    const page = await browser.newPage({ viewport: { width: Math.round(7.3 * 96), height: 1000 }, colorScheme: "light" });
    await page.route(/^https?:/, r => r.abort());
    await page.emulateMedia({ media: "print" });
    const { html, pages } = buildHtml();
    await page.setContent(html, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    // Each song sheet steps its type down until it fits its page, as the
    // single sheets do; then nothing anywhere may run off its page.
    const over = await page.evaluate(() => {
      const spill = el => Math.max(el.scrollHeight - el.clientHeight, el.scrollWidth - el.clientWidth);
      for (const el of document.querySelectorAll(".sheet")) {
        for (let fs = 12.5; spill(el) > 0 && fs > 8.5; fs -= 0.25) el.style.setProperty("--fs", `${fs}pt`);
      }
      return [...document.querySelectorAll(".page")].map((el, i) => [i + 1, spill(el), el.style.getPropertyValue("--fs")]);
    });
    const bad = over.filter(([, by]) => by > 0);
    if (bad.length) throw new Error(`runs off the page: ${bad.map(([p, by]) => `page ${p} by ${by}px`).join(", ")}`);
    fs.mkdirSync(DIR, { recursive: true });
    const out = path.join(DIR, pack.file);
    const bytes = await page.pdf({ format: "Letter", printBackground: true, preferCSSPageSize: true, tagged: true, outline: true,
      displayHeaderFooter: true, headerTemplate: "<span></span>", footerTemplate: FOOTER });
    const count = (await PDFDocument.load(bytes)).getPageCount();
    if (count !== pages) throw new Error(`expected ${pages} pages, got ${count}`);
    fs.writeFileSync(out, bytes);
    fs.writeFileSync(FILES_JSON, JSON.stringify({ files: [{ slug: pack.slug, file: pack.file, pages, bytes: bytes.length, source: fingerprint() }] }, null, 2) + "\n");
    console.log(`Wrote ${path.relative(ROOT, out)}: ${pages} pages, ${Math.round(bytes.length / 1024)} KB (song sheets at ${over.filter(o => o[2]).map(o => o[2]).join(", ")})`);
  } finally { await browser.close(); }
}

module.exports = { pack, buildHtml, fingerprint, readFiles, easter, stJoseph, DIR };

if (require.main === module) build().catch(e => { console.error(e); process.exit(1); });
