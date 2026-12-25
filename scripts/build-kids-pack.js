#!/usr/bin/env node
// The season packs: kids/packs/<file>.pdf, each one US Letter PDF for a
// parent, teacher or catechist. A cover, a page on leading, then three pages
// for each of the season's songs (lesson, song sheet, coloring page), a path
// of steps to color, and a note for home in English and in Spanish.
//
//   npm run build:kids-pack                  → the packs that changed
//   npm run build:kids-pack -- --force       → every pack
//   CHROMIUM_PATH=/path/to/chrome npm run build:kids-pack
//
// scripts/kids-packs.js lists the packs. Each pack's words are in its own
// file (scripts/kids-pack-christmas.js, scripts/kids-pack-lent.js,
// scripts/kids-pack-easter.js), the pictures in scripts/kids-pack-art.js, and
// the song sheets come from kids/songs.json through
// scripts/build-kids-sheets.js, so a song reads the same in both.
//
// kids/packs/files.json records each pack's page count, the size and the hash
// of its PDF, and a fingerprint of its HTML: every word, the pictures, the
// styles and the type it embeds. A pack whose fingerprint and page count are
// the ones recorded, and whose PDF is the one recorded, by size and by hash,
// is not printed again, so building again changes nothing in git and
// releasing one pack leaves the others' files as they are. Nothing is written
// until every pack that needs printing has printed, so a pack that fails to
// print leaves the folder as it was.
//
// The fingerprint is of the HTML and of nothing else. Two things change a PDF
// and leave every fingerprint as it is: a new Chromium, which can print the
// same HTML differently, and a change to how this script prints (print(),
// below: the viewport, the steps a song sheet's type takes down to fit its
// page, the options of page.pdf, the bookmarks, which addOutline() in
// scripts/build-kids-sheets.js writes). Build with --force after either.
//
// The record is read by the tests and by the page build. tests/kids-pack.test.js
// holds each pack to it by fingerprint, and each PDF by size, hash and page
// count; tests/kids-sheets.test.js takes from it the packs whose type it
// checks. The page build, scripts/build-kids-pages.js, stops on it: a released
// pack whose record is behind its words is not linked.
//
// Until a pack's text is reviewed (`reviewed` in its content file), its PDF
// carries a draft note and no page on the site links to it.

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const sheets = require("./build-kids-sheets.js");
const packs = require("./kids-packs.js");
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

// ---- The days of the Christmas season, which begins in one year and ends in
// the next. Each rule takes the year of the season's Christmas Day: the
// season of 2026 runs into January 2027.
const utc = (y, month, day) => new Date(Date.UTC(y, month - 1, day));
/** The first Sunday on or after a day. */
const sundayFrom = date => plus(date, (7 - date.getUTCDay()) % 7);
/** The Holy Family: the Sunday from December 26 to 31, or December 30 when there is none because Christmas Day is itself a Sunday. */
function holyFamily(y) {
  const sunday = sundayFrom(utc(y, 12, 26));
  return sunday.getUTCFullYear() === y ? sunday : utc(y, 12, 30);
}
/** The Epiphany where it is kept on a Sunday, as in the United States: the Sunday from January 2 to 8. Elsewhere it is January 6. */
const epiphanySunday = y => sundayFrom(utc(y + 1, 1, 2));
/** The Baptism of the Lord: the Sunday after January 6. Where the Epiphany is kept on a Sunday (`sundayEpiphany`) and that Sunday is January 7 or 8, it moves to the Monday after. */
function baptism(y, sundayEpiphany = false) {
  const epiphany = epiphanySunday(y);
  return sundayEpiphany && epiphany.getUTCDate() > 6 ? plus(epiphany, 1) : sundayFrom(utc(y + 1, 1, 7));
}

// The days with a rule of their own, by the name a pack gives the rule.
const RULES = {
  "st-joseph": stJoseph,
  "holy-family": holyFamily,
  "epiphany-sunday": epiphanySunday,
  "baptism": y => baptism(y),
  "baptism-sunday-epiphany": y => baptism(y, true)
};
/** The day a pack's date rule names in year `y`: a number is days from Easter Sunday, "MM-DD" a fixed day, "MM-DD+1" that day in the year after `y`, and a name one of RULES. */
function dateOf(rule, y) {
  if (typeof rule === "number") return plus(easter(y), rule);
  if (Object.hasOwn(RULES, rule)) return RULES[rule](y);
  const m = /^(\d\d)-(\d\d)(\+1)?$/.exec(rule);
  if (!m) throw new Error(`kids pack: no date rule ${rule}`);
  const date = utc(y + (m[3] ? 1 : 0), +m[1], +m[2]);
  if (date.getUTCMonth() !== m[1] - 1 || date.getUTCDate() !== +m[2]) throw new Error(`kids pack: no such day ${rule}`);
  return date;
}
// With the day of the week, for a pack of fixed dates (`weekdays` in its file): "Fri, Dec 25".
const weekday = date => date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
/** The heading of a year's column in a pack's table of days: the year, or "2026–27" where the pack's days run on into the next year. */
const yearHead = (pack, y) => pack.dates.some(([, rule]) => dateOf(rule, y).getUTCFullYear() > y) ? `${y}–${String(y + 1).slice(-2)}` : String(y);
/** A pack's path as scripts/kids-pack-art.js draws it. Where the pack names the day of the first step (`firstDay`, a date rule), every step is labeled with its date. */
const pathOf = pack => !pack.path.firstDay ? pack.path
  : { ...pack.path, labels: Array.from({ length: pack.path.steps }, (_, i) => short(plus(dateOf(pack.path.firstDay, pack.years[0]), i))) };
const COUNT = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];

// ---- Styles. The footer is drawn in the page's margin boxes, as on the
// single sheets, so it is in the same embedded type. The pack is set in the song sheets' own embedded type
// ("Sheet Sans", "Sheet Serif"). The sheets' CSS sizes everything in rem and
// by bare element, so it is nested under .sheet and its rem made relative to --fs.
// A sheet's type steps down to fit its page, and its small labels with it: in
// a pack they stop at SMALLEST, and the footer is printed at that size too.
// In a Kid Moment or a Big Finish, words too long for the line beside a label
// ("Leader") go on under the words, not under the label.
const SMALLEST = "8pt";
const sheetRules = sheets.CSS.replace(/^(\*|html|body)\{[^}]*\}$/gm, "")
  .replace(/font-size:([\d.]+)rem/g, `font-size:max(${SMALLEST},calc(var(--fs) * $1))`).replace(/([\d.]+)rem/g, "calc(var(--fs) * $1)");

// ---- A day with a color of its own. A pack wears its season's colors, and a
// lesson may name the color of its day where that differs (`color` in the
// pack's file): Pentecost is red, at the end of a white and gold season, and
// so are St. Stephen and the Holy Innocents in the middle of another. The
// three pages of that song then take that color, and the title of its coloring
// page is outlined in it. The red is the one the Holy Week songs wear. A pack
// with no such lesson is laid out exactly as before.
const DAY_COLOR = { red: sheets.colors({ season: "Holy Week" }) };
const DAY_CSS = `.color.day h2 text{stroke:var(--ink)}
`;
// A coloring page's title: letters with an outline and nothing inside, drawn
// as SVG. CSS draws an outlined letter twice, the inside and then the line, and
// the PDF then holds the title twice, for a screen reader and for a search. It
// stands where CSS set it. SVG text does not wrap: print() measures it.
const outlined = title => `<h2><svg><text x="50%" y=".8538em">${esc(title)}</text></svg></h2>`;

/** The colors a lesson's pages wear: its day's own where the pack names one, else its song's season's. */
function lessonColors(l, g) {
  if (!l.color) return sheets.colors(g);
  if (!DAY_COLOR[l.color]) throw new Error(`kids pack: no color "${l.color}" for ${l.slug}`);
  return DAY_COLOR[l.color];
}

const css = pack => `${sheets.FONTS}
${sheets.pageCss(`Stand Kids · ${pack.title}${pack.reviewed ? "" : " · Preview, awaiting pastoral review"}`.replace(/["\\]/g, ""), { foot: sheets.footType(SMALLEST) })}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:"Sheet Sans",sans-serif;font-size:11.5pt;color:#1d2a33;line-height:1.38;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.page{height:9.8in;break-after:page;display:flex;flex-direction:column;overflow:hidden}
.page:last-child{break-after:auto}
.page>*{flex:none}
.sheet{display:block;font-size:var(--fs);line-height:1.3;${sheetRules}}
.sheet .call .ln:has(.who+.t:not(:empty)){display:grid;grid-template-columns:auto 1fr;align-items:baseline;column-gap:0}
.sheet .call .ln .m{grid-column:1/-1;margin-left:0}
.sheet .call .who{min-width:5em}
h1{font-family:"Sheet Serif",serif;font-weight:600;color:#132a3a;line-height:1.08;letter-spacing:-.01em}
.top{border-left:10px solid var(--band);background:var(--soft);border-radius:14px;padding:13px 20px;margin-bottom:12px}
.top h1{font-size:25pt;margin-top:3px}
.kick{font-size:8.5pt;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--ink)}
.lab{font-size:9pt;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--ink);border-bottom:2px solid var(--band);padding-bottom:2px;margin-bottom:6px}
.sec{margin-bottom:13px}
.tell{font-family:"Sheet Serif",serif;font-size:13pt;line-height:1.42}
.two{display:grid;grid-template-columns:1fr 1fr;gap:22px}
ul,ol{padding-left:1.25em}li{margin-bottom:4px}
li::marker{color:var(--ink);font-weight:700}
.need{color:#4c5962;margin:2px 0 6px}
.box{border-radius:12px;background:var(--soft);padding:11px 15px;margin-bottom:13px}
.box .lab{border:0;margin-bottom:2px;padding:0}
.box p.pray{font-family:"Sheet Serif",serif;font-size:13pt;line-height:1.42}
.know{border:1.5px solid #ddd5c5;border-radius:12px;padding:11px 15px}
.know .lab{border:0;margin-bottom:2px;padding:0}
table{border-collapse:collapse;width:100%}
th,td{text-align:left;padding:4.5px 8px 4.5px 0;border-bottom:1px solid #e6e0d3;vertical-align:top}
thead th{font-size:9pt;color:var(--ink);border-bottom:2px solid var(--band)}
tbody th{font-weight:700;white-space:nowrap}
.cover{border-radius:18px;background:var(--soft);border-top:14px solid var(--band);padding:.62in .6in .4in;height:100%;display:flex;flex-direction:column}
.cover h1{font-size:42pt;white-space:nowrap;margin:10px 0 12px}
.cover .sub{font-family:"Sheet Serif",serif;font-style:italic;font-size:16pt;color:#3c4a54;line-height:1.3}
.icons{display:flex;gap:16px;margin:.42in 0}
.icons{justify-content:space-between}
.icons svg{width:72px;height:72px}
.icons svg,.sheet .icon svg{background:#132a3a;border-radius:50%}
.cover td,.cover th{border-color:#d8cde6;font-size:12pt;padding:5px 8px 5px 0}
.cover td:last-child{text-align:right;color:#4c5962}
.cover .foot{margin-top:auto;font-size:10pt;color:#3c4a54}
.draft{font-weight:700;color:#8a2c1c;margin-top:6px}
.color{align-items:stretch}
.color h2{font-size:36pt;line-height:1.1}
.color h2 svg{display:block;width:100%;height:1.1em;overflow:visible}
.color h2 text{fill:none;stroke:#222;stroke-width:1.6pt;font-family:"Sheet Sans";font-weight:700;letter-spacing:.05em;text-anchor:middle}
.color .cap{text-align:center;font-family:"Sheet Serif",serif;font-size:15pt;margin:8px 0 6px}
.color .name{font-size:11pt;color:#4c5962}
.line{display:block;margin:4px auto 0;width:100%;fill:#fff;stroke:#222;stroke-width:5;stroke-linejoin:round;stroke-linecap:round}
.color .line{height:7.95in;margin-top:10px}
.color .name{margin-top:auto}
.lesson{font-size:13.2pt}
.lesson .tell{font-size:15.5pt}
.lesson .box p.pray{font-size:15pt}
.lesson .sec,.lesson .box{margin-bottom:17px}
.line text{fill:none;stroke-width:1.6;font-family:"Sheet Sans";font-weight:700;font-size:38px;text-anchor:middle;letter-spacing:1px}
.line text.num{fill:#222;stroke:none;font-size:22px;letter-spacing:0}
.key{display:flex;justify-content:center;gap:34px;margin:8px 0 2px;font-size:12pt}
.key span:before{content:"";display:inline-block;width:17px;height:17px;border:2px solid #222;border-radius:50%;margin-right:7px;vertical-align:-3px}
.letter{font-size:13.5pt;line-height:1.45}
.letter p{margin-bottom:10px}
.letter .hello{font-family:"Sheet Serif",serif;font-size:19pt;font-weight:600;color:#132a3a}
.letter dl{margin:14px 0 6px}
.letter .f{display:flex;align-items:flex-end;gap:10px;height:35px}
.letter .f b{white-space:nowrap}.letter .f i{flex:1;border-bottom:1.3px solid #7a858c}
${pack.lessons.some(l => l.color) ? DAY_CSS : ""}${pack.css || ""}`;

const VARS = c => `--band:${c.band};--ink:${c.ink};--soft:${c.soft}`;

function buildHtml(pack) {
  const { songs } = readJson("songs.json");
  const icons = readJson("card-icons.json");
  const list = pack.lessons.map(l => {
    const g = songs.find(s => s.slug === l.slug);
    if (!g) throw new Error(`kids pack: no song ${l.slug} in kids/songs.json`);
    if (!ART[l.slug]) throw new Error(`kids pack: no picture for ${l.slug} in scripts/kids-pack-art.js`);
    return { l, g };
  });
  const SEASON = sheets.colors({ season: pack.season });
  const firstLesson = 3; // cover, leading, then three pages a song
  const pages = [], bookmarks = [];
  // Every page has a bookmark in the PDF, by the name it is added with. The
  // name is in the HTML too, so changing one changes the fingerprint.
  const add = (bookmark, inner, { cls = "", c = SEASON, lang = "", style = "" } = {}) => {
    bookmarks.push(bookmark);
    pages.push(`<section class="page ${cls}"${lang ? ` lang="${lang}"` : ""} data-bookmark="${esc(bookmark)}" style="${VARS(c)};${style}">${inner}</section>`);
  };
  const after = firstLesson + list.length * 3;

  add(pack.title, `<div class="cover"><p class="kick">Stand Kids · A pack for home, class and church</p><h1>${esc(pack.title)}</h1>
<p class="sub">${esc(pack.subtitle)}</p>
<div class="icons" aria-hidden="true">${list.map(({ g }) => icons[g.icon] || "").join("")}</div>
<table><tbody><tr><th scope="row">Leading a session</th><td>page 2</td></tr>
${list.map(({ g }, i) => `<tr><th scope="row">${esc(g.title)}</th><td>pages ${firstLesson + i * 3}–${firstLesson + i * 3 + 2}</td></tr>`).join("\n")}
<tr><th scope="row">${esc(pack.path.title)}</th><td>page ${after}</td></tr><tr><th scope="row">A note for home, English and Spanish</th><td>pages ${after + 1}–${after + 2}</td></tr></tbody></table>
<div class="foot"><p>Free to print and copy for your family, class or parish. Print at actual size on US Letter paper. Every song is free to watch at <strong>${SITE}/kids/songs</strong></p>
${pack.reviewed ? "" : `<p class="draft">${esc(pack.draft)}</p>`}</div></div>`);

  add("Leading a session", `<header class="top"><p class="kick">For the person leading</p><h1>Leading a session</h1></header>
<div class="sec"><p>Each song has three pages: a <strong>lesson</strong> for you, the <strong>words and motions</strong>, and a <strong>coloring page</strong> to copy. Use one song or all ${COUNT[list.length] || list.length}. The times add up to half an hour; skip whatever doesn’t fit.</p></div>
<div class="sec"><p class="lab">One session, 30 minutes</p><table><tbody>${pack.session.map(([t, h, d]) => `<tr><td style="white-space:nowrap">${t}</td><th scope="row">${esc(h)}</th><td>${esc(d)}</td></tr>`).join("")}</tbody></table></div>
<div class="sec"><p class="lab">When to use each song</p><table><thead><tr><th scope="col">Day</th>${pack.years.map(y => `<th scope="col">${yearHead(pack, y)}</th>`).join("")}</tr></thead><tbody>${pack.dates.map(([name, rule]) => `<tr><th scope="row">${esc(name)}</th>${pack.years.map(y => `<td>${(pack.weekdays ? weekday : short)(dateOf(rule, y))}</td>`).join("")}</tr>`).join("")}</tbody></table>${pack.datesNote ? `<p class="need">${esc(pack.datesNote)}</p>` : ""}</div>
<div class="know"><p class="lab">Taking care of the children</p><ul>${pack.care.map(t => `<li>${esc(t)}</li>`).join("")}</ul></div>`);

  for (const { l, g } of list) {
    const c = lessonColors(l, g);
    add(`${g.title}: lesson`, `<header class="top"><p class="kick">Lesson · ${esc(g.date)}</p><h1>${esc(g.title)}</h1></header>
<div class="sec"><p class="lab">Tell the story · ${esc(l.ref)}</p><p class="tell">${esc(l.tell)}</p></div>
<div class="two"><div class="sec"><p class="lab">Talk about it</p><ul>${l.talk.map(t => `<li>${esc(t)}</li>`).join("")}</ul></div>
<div class="sec"><p class="lab">Make: ${esc(l.make.title)}</p><p class="need"><strong>You need:</strong> ${esc(l.make.need)}</p><ol>${l.make.steps.map(t => `<li>${esc(t)}</li>`).join("")}</ol></div></div>
<div class="box"><p class="lab">Pray together</p><p class="pray">${esc(l.pray)}</p></div>
<div class="know"><p class="lab">Good to know</p><p>${esc(l.know)}</p></div>`, { cls: "lesson", c });
    add(`${g.title}: words and motions`, sheets.sheetBody(g, icons), { cls: "sheet", c, style: "--fs:12.5pt" });
    add(`${g.title}: coloring page`, `${outlined(g.title)}${picture(g.slug)}<p class="cap">${esc(ART[g.slug].caption)}</p><p class="name">Name:</p>`, { cls: l.color ? "color day" : "color", c });
  }

  add(pack.path.title, `<header class="top"><p class="kick">For the children</p><h1>${esc(pack.path.title)}</h1></header>
<p>${esc(pack.path.text)}</p>
<div class="key">${pack.path.key.map(k => `<span>${esc(k)}</span>`).join("")}</div>${pathSvg(pathOf(pack))}<p class="name" style="margin-top:auto">Name:</p>`);

  for (const t of pack.letters) add(t.kicker, `<header class="top"><p class="kick">${esc(t.kicker)}</p><h1>${esc(t.title || pack.title)}</h1></header>
<div class="letter"><p class="hello">${esc(t.hello)}</p>${t.body.map(p => `<p>${esc(p)}</p>`).join("")}
<div class="box"><p class="lab">${esc(t.listTitle)}</p><ul>${t.list.map(([b, x]) => `<li><strong>${esc(b)}</strong> ${esc(x)}</li>`).join("")}</ul></div>
<p><strong>${esc(t.sing)}.</strong> ${esc(t.singText)} <strong>${SITE}/kids</strong></p>
${t.fields.map(f => `<div class="f"><b>${esc(f)}</b><i></i></div>`).join("")}
<p style="margin-top:20px">${esc(t.bye)}</p><div class="f"><i></i></div></div>`, { lang: t.lang });

  return { pages: pages.length, bookmarks, html: `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(pack.title)}: ${esc(pack.subtitle)}</title><style>${css(pack)}</style></head><body>${pages.join("\n")}</body></html>` };
}

const sha256 = data => crypto.createHash("sha256").update(data).digest("hex");
const fingerprint = pack => sha256(buildHtml(pack).html);

/**
 * files.json's list ([] before the first build). A file that does not hold
 * that list, one left with a merge's conflict markers for instance, stops
 * whoever reads it, by name and with the way out.
 */
function readFiles(file = FILES_JSON) {
  if (!fs.existsSync(file)) return [];
  let list, why = "it holds no list of files";
  try { list = JSON.parse(fs.readFileSync(file, "utf8")).files; } catch (e) { why = e.message; }
  if (!Array.isArray(list) || list.some(f => !f || typeof f !== "object")) {
    throw new Error(`${path.relative(ROOT, file)} cannot be read (${why}): mend it, or write it again with npm run build:kids-pack -- --force`);
  }
  return list;
}

/**
 * Prints a pack and hands back the PDF, unwritten: its bytes, its page count,
 * the fingerprint of the HTML it was printed from and the type size each song
 * sheet came to. Its bookmarks are put in here, one a page: Chromium's own are
 * the headings, every verse and chorus of every song among them. Like
 * Chromium's, they leave the reader's zoom as it is, for whoever reads the page
 * enlarged. How this prints is in no fingerprint: after a change here, build
 * with --force.
 */
async function print(browser, pack) {
  const page = await browser.newPage({ viewport: { width: Math.round(7.3 * 96), height: 1000 }, colorScheme: "light" });
  try {
    await page.route(/^https?:/, r => r.abort());
    await page.emulateMedia({ media: "print" });
    const { html, pages, bookmarks } = buildHtml(pack);
    await page.setContent(html, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    // Each song sheet steps its type down until it fits its page, as the
    // single sheets do; then nothing anywhere may run off its page. An outlined
    // title that is too long runs off it without counting as overflow, so it is
    // measured, with the 3px that its outline adds.
    const over = await page.evaluate(() => {
      const tooWide = title => Math.ceil(title.getBBox().width + 3 - title.ownerSVGElement.clientWidth);
      const spill = el => Math.max(el.scrollHeight - el.clientHeight, el.scrollWidth - el.clientWidth, ...[...el.querySelectorAll(".color h2 text")].map(tooWide));
      for (const el of document.querySelectorAll(".sheet")) {
        for (let fs = 12.5; spill(el) > 0 && fs > 8.5; fs -= 0.25) el.style.setProperty("--fs", `${fs}pt`);
      }
      return [...document.querySelectorAll(".page")].map((el, i) => [i + 1, spill(el), el.style.getPropertyValue("--fs")]);
    });
    const bad = over.filter(([, by]) => by > 0);
    if (bad.length) throw new Error(`${pack.file} runs off the page: ${bad.map(([p, by]) => `page ${p} by ${by}px`).join(", ")}`);
    const pdf = await require("pdf-lib").PDFDocument.load(await page.pdf({ format: "Letter", printBackground: true, preferCSSPageSize: true, tagged: true }), { updateMetadata: false });
    const count = pdf.getPageCount();
    if (count !== pages) throw new Error(`${pack.file}: expected ${pages} pages, got ${count}`);
    sheets.addOutline(pdf, bookmarks.map((title, i) => ({ title, page: i + 1 })), { show: false, keepZoom: true });
    return { bytes: Buffer.from(await pdf.save()), pages, source: sha256(html), sheets: over.filter(o => o[2]).map(o => o[2]) };
  } finally { await page.close(); }
}

/**
 * Whether a pack has to be printed. It is left as it is only when files.json
 * has an entry for it (`entry`; none for a new pack) that names the same file
 * and records the pack as it is now, by fingerprint and page count, and the
 * PDF in `dir` is the one recorded, by size and by hash: a PDF of the same
 * size with other words in it is printed again. `force` prints it whatever
 * the record says. Nothing is written and no browser is needed, so the tests
 * can ask.
 */
function needsPrint(pack, entry, dir = DIR, force = false) {
  if (force || !entry || entry.file !== pack.file) return true;
  const { html, pages } = buildHtml(pack);
  if (entry.source !== sha256(html) || entry.pages !== pages) return true;
  const out = path.join(dir, pack.file);
  if (!fs.existsSync(out) || fs.statSync(out).size !== entry.bytes) return true;
  return sha256(fs.readFileSync(out)) !== entry.sha256;
}

/** Chromium as Playwright starts it: its own, or the one CHROMIUM_PATH names. */
const startChromium = () => require("playwright").chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });

/**
 * Prints the packs that have changed since files.json recorded them (every
 * pack, with `force`) and writes files.json, in the order of
 * scripts/kids-packs.js. A pack that is already current keeps its PDF and its
 * entry as they are, Chromium is started only if something has to be printed,
 * and files.json is written only if its text changes: on an unchanged tree
 * the build writes nothing. Nothing is written until every pack that needs
 * printing has printed, so a pack that fails to print leaves the folder as it
 * was. Then the PDFs are written, and files.json last: if a PDF cannot be
 * written the record stays as it was, and the next build prints again what no
 * longer matches it.
 *
 * A files.json that cannot be read stops the build, unless it is forced: a
 * forced build needs no record, and writes the file again.
 *
 * `dir`, `launch`, `print` and `log` are the tests' way in: the folder, what
 * starts the browser, what prints a pack in it, and where the lines go.
 */
async function build({ force = false, dir = DIR, launch = startChromium, print: printer = print, log = console.log } = {}) {
  const json = path.join(dir, "files.json");
  let before = [];
  try { before = readFiles(json); } catch (e) { if (!force) throw e; }
  const files = [], printed = [];
  let browser;
  try {
    for (const pack of packs) {
      const entry = before.find(f => f.slug === pack.slug);
      if (!needsPrint(pack, entry, dir, force)) {
        log(`· ${pack.title}: unchanged → ${path.relative(ROOT, path.join(dir, pack.file))}`);
        files.push(entry);
        continue;
      }
      browser = browser || await launch();
      const made = await printer(browser, pack);
      printed.push({ pack, ...made });
      files.push({ slug: pack.slug, file: pack.file, pages: made.pages, bytes: made.bytes.length, sha256: sha256(made.bytes), source: made.source });
    }
  } finally { if (browser) await browser.close(); }
  fs.mkdirSync(dir, { recursive: true });
  for (const { pack, bytes, pages, sheets: sizes } of printed) {
    const out = path.join(dir, pack.file);
    fs.writeFileSync(out, bytes);
    log(`Wrote ${path.relative(ROOT, out)}: ${pages} pages, ${Math.round(bytes.length / 1024)} KB${pack.reviewed ? "" : ", preview"} (song sheets at ${sizes.join(", ")})`);
  }
  const text = JSON.stringify({ files }, null, 2) + "\n";
  if (!fs.existsSync(json) || fs.readFileSync(json, "utf8") !== text) fs.writeFileSync(json, text);
}

/**
 * The command line. `--force` prints every pack. So does npm's own --force:
 * `npm run build:kids-pack --force`, without the `--`, never reaches this
 * script as an argument, since npm keeps it, and npm_config_force is how npm
 * says so. Any other argument that reaches the script stops the build before
 * it starts. Any other flag typed without the `--` stays with npm too, so the
 * script cannot catch a misspelt one.
 */
async function main(argv = process.argv.slice(2), env = process.env, run = build) {
  const unknown = argv.filter(arg => arg !== "--force");
  if (unknown.length) throw new Error(`build-kids-pack does not know ${unknown.join(" ")}: its one option is --force, as in npm run build:kids-pack -- --force`);
  return run({ force: argv.includes("--force") || env.npm_config_force === "true" });
}

module.exports = { packs, buildHtml, lessonColors, DAY_COLOR, fingerprint, readFiles, needsPrint, print, build, main, easter, stJoseph, holyFamily, epiphanySunday, baptism, dateOf, yearHead, pathOf, DIR };

if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
