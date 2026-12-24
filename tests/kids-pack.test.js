// The season packs as published in kids/packs/ (scripts/build-kids-pack.js):
// every pack in scripts/kids-packs.js, the released and the preview alike.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { PDFDocument } = require("pdf-lib");
const kit = require("../scripts/build-kids-pack.js");
const { ART } = require("../scripts/kids-pack-art.js");
const { packLink } = require("../scripts/build-kids-pages.js");
const sheets = require("../scripts/build-kids-sheets.js");

const ROOT = path.join(__dirname, "..");
const read = rel => fs.readFileSync(path.join(ROOT, rel), "utf8");
const { packs } = kit;
const songs = JSON.parse(read("kids/songs.json")).songs;
const PAGES = ["kids/church-year.html", "kids/for-grown-ups.html"];
let failed = 0;
async function test(name, fn) {
  try { await fn(); console.log(`✓ ${name}`); } catch (e) { failed++; console.error(`✗ ${name}\n  ${e.message}`); }
}
// WCAG relative luminance and contrast of two "#rrggbb" colors. Luminance is also how light a color prints in gray.
const luminance = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
const iso = d => d.toISOString().slice(0, 10);
const text = html => html.replace(/<style>[\s\S]*?<\/style>/, "").replace(/<svg[\s\S]*?<\/svg>/g, " ").replace(/<[^>]+>/g, " ");

(async () => {
  const files = kit.readFiles();
  await test("the packs are the Lent and Holy Week pack, released, and the Easter season pack, a preview", () => {
    assert.deepStrictEqual(packs.map(p => [p.slug, p.file, p.reviewed]), [["lent-holy-week", "Lent-and-Holy-Week-Pack.pdf", true], ["easter-season", "Easter-Season-Pack.pdf", false]]);
    assert.deepStrictEqual(files.map(f => [f.slug, f.file]), packs.map(p => [p.slug, p.file]), "run npm run build:kids-pack");
    assert.deepStrictEqual(fs.readdirSync(kit.DIR).sort(), [...packs.map(p => p.file), "files.json"].sort());
  });
  await test("every PDF is current with its words, pictures, songs and layout", () => {
    for (const p of packs) assert.strictEqual(files.find(f => f.slug === p.slug).source, kit.fingerprint(p), `${p.file}: run npm run build:kids-pack`);
  });
  await test("every PDF has the recorded size and page count: two pages, three a song, a path and two notes", async () => {
    for (const p of packs) {
      const entry = files.find(f => f.slug === p.slug);
      const bytes = fs.readFileSync(path.join(kit.DIR, entry.file));
      assert.strictEqual(bytes.length, entry.bytes, p.file);
      assert.strictEqual((await PDFDocument.load(bytes)).getPageCount(), entry.pages, p.file);
      assert.strictEqual(kit.buildHtml(p).pages, entry.pages, p.file);
      assert.strictEqual(entry.pages, 2 + 3 * p.lessons.length + 1 + p.letters.length, p.file);
    }
    assert.deepStrictEqual(files.map(f => f.pages), [26, 17]);
  });
  await test("every song of a pack's seasons has a lesson and a picture, in order, and no song is in two packs", () => {
    for (const p of packs) {
      const want = songs.filter(s => p.seasons.includes(s.season)).map(s => s.slug);
      assert.ok(want.length > 0, p.slug);
      assert.deepStrictEqual(p.lessons.map(l => l.slug), want, p.slug);
      for (const l of p.lessons) {
        assert.ok(ART[l.slug] && ART[l.slug].svg && ART[l.slug].caption, `${l.slug}: no picture`);
        // The picture is 700 by 760: a ray that runs past its edge is cut off in print.
        const lines = [...ART[l.slug].svg.matchAll(/<path d="M([\d.-]+) ([\d.-]+)L([\d.-]+) ([\d.-]+)"\/>/g)];
        for (const [, x1, y1, x2, y2] of lines) {
          for (const x of [x1, x2]) assert.ok(+x >= 0 && +x <= 700, `${l.slug}: a line reaches x ${x}`);
          for (const y of [y1, y2]) assert.ok(+y >= 0 && +y <= 760, `${l.slug}: a line reaches y ${y}`);
        }
        assert.ok(/^(\d )?[A-Z][a-z]+ \d+:\d+–\d+(; [A-Z][a-z]+ \d+:\d+–\d+)?$/.test(l.ref), `${l.slug}: ${l.ref}`);
        assert.strictEqual(l.talk.length, 3, l.slug);
        assert.strictEqual(l.make.steps.length, 3, l.slug);
        for (const k of ["tell", "pray", "know"]) assert.ok(l[k] && l[k].length > 40, `${l.slug}: ${k}`);
      }
    }
    assert.deepStrictEqual(packs[1].lessons.map(l => l.slug), ["easter-sunday", "divine-mercy-sunday", "ascension", "pentecost"]);
    assert.deepStrictEqual(Object.keys(ART), packs.flatMap(p => p.lessons.map(l => l.slug)));
  });
  await test("Easter and St. Joseph's day fall where the calendar puts them", () => {
    assert.deepStrictEqual([2024, 2025, 2026, 2027, 2028, 2029, 2038].map(y => iso(kit.easter(y))),
      ["2024-03-31", "2025-04-20", "2026-04-05", "2027-03-28", "2028-04-16", "2029-04-01", "2038-04-25"]);
    // A Sunday of Lent moves it to Monday; Holy Week moves it to the day before Palm Sunday.
    assert.deepStrictEqual([2027, 2028, 2008].map(y => iso(kit.stJoseph(y))), ["2027-03-19", "2028-03-20", "2008-03-15"]);
  });
  await test("the Lent pack's days are counted as before, St. Joseph's by its own rule", () => {
    const [lent] = packs;
    assert.deepStrictEqual(lent.dates.map(([name, rule]) => [name, iso(kit.dateOf(rule, 2028))]), [
      ["Ash Wednesday", "2028-03-01"], ["St. Patrick", "2028-03-17"], ["St. Joseph", "2028-03-20"], ["Palm Sunday", "2028-04-09"],
      ["Holy Thursday", "2028-04-13"], ["Good Friday", "2028-04-14"], ["Holy Saturday", "2028-04-15"], ["Easter Sunday", "2028-04-16"]]);
    assert.throws(() => kit.dateOf("someday", 2028));
  });
  await test("the Easter pack's days: Divine Mercy a week on, the Ascension on the fortieth day or the Sunday after, Pentecost on the fiftieth", () => {
    const easter = packs[1];
    assert.deepStrictEqual(easter.years, packs[0].years);
    const days = y => easter.dates.map(([, rule]) => kit.dateOf(rule, y));
    assert.deepStrictEqual(days(2027).map(iso), ["2027-03-28", "2027-04-04", "2027-05-06", "2027-05-09", "2027-05-16"]);
    assert.deepStrictEqual(days(2028).map(iso), ["2028-04-16", "2028-04-23", "2028-05-25", "2028-05-28", "2028-06-04"]);
    assert.deepStrictEqual(days(2029).map(iso), ["2029-04-01", "2029-04-08", "2029-05-10", "2029-05-13", "2029-05-20"]);
    // Sundays, but for Ascension Thursday.
    for (const y of easter.years) assert.deepStrictEqual(days(y).map(d => d.getUTCDay()), [0, 0, 4, 0, 0]);
    assert.ok(/check your parish calendar/.test(easter.datesNote));
    // The path has a step a day, Easter Sunday the first and Pentecost the fiftieth, with the four days of the songs marked.
    assert.strictEqual(easter.path.steps, 50);
    assert.deepStrictEqual(easter.path.marks, [1, 8, 40, 50]);
    assert.deepStrictEqual(easter.path.marks.map(n => n - 1), [0, 7, 39, 49]);
    // Where the Ascension is kept on Sunday, the path page names that step too.
    const sunday = easter.dates.find(([name]) => /kept on Sunday/.test(name))[1];
    assert.ok(easter.path.text.includes(`on Sunday, that is step ${sunday + 1}.`), easter.path.text);
    const html = kit.buildHtml(easter).html;
    for (const n of [1, 50]) assert.ok(html.includes(`class="num">${n}</text>`));
    assert.ok(!html.includes(`class="num">51</text>`));
    assert.strictEqual(packs[0].path.steps, 40);
  });
  await test("a day with a color of its own wears it: Pentecost is red in the Easter pack, and nothing else changes", () => {
    const [lent, easter] = packs;
    const vars = c => `--band:${c.band};--ink:${c.ink};--soft:${c.soft}`;
    const red = kit.DAY_COLOR.red, gold = sheets.colors({ season: "Easter" });
    assert.deepStrictEqual(easter.lessons.filter(l => l.color).map(l => [l.slug, l.color]), [["pentecost", "red"]]);
    assert.deepStrictEqual(lent.lessons.filter(l => l.color), []);
    // The color a pack names for a day is the one the song's own data gives it, and the lesson says so.
    for (const p of packs) for (const l of p.lessons.filter(x => x.color)) {
      const g = songs.find(s => s.slug === l.slug);
      assert.ok(g.feast.toLowerCase().startsWith(`${l.color} ·`), `${l.slug}: kids/songs.json says "${g.feast}"`);
      assert.ok(l.know.includes(`Its color is ${l.color}.`), l.slug);
      assert.deepStrictEqual(kit.lessonColors(l, g), kit.DAY_COLOR[l.color]);
    }
    assert.throws(() => kit.lessonColors({ slug: "pentecost", color: "teal" }, songs[0]));
    // The same red as the Holy Week songs, and not the season's gold.
    assert.deepStrictEqual(red, sheets.colors({ season: "Holy Week" }));
    assert.notDeepStrictEqual(red, gold);
    // The three pages of each song, in order: lesson, song sheet, coloring page.
    const pages = [...kit.buildHtml(easter).html.matchAll(/<section class="page ([^"]*)"[^>]*style="([^"]*)"/g)].map(m => [m[1].trim(), m[2]]);
    easter.lessons.forEach((l, i) => {
      const three = pages.slice(2 + i * 3, 5 + i * 3);
      assert.deepStrictEqual(three.map(p => p[0]), ["lesson", "sheet", l.color ? "color day" : "color"], l.slug);
      for (const [, style] of three) assert.ok(style.startsWith(`${vars(l.color ? red : gold)};`), `${l.slug}: ${style}`);
    });
    // Every other page of the pack keeps the season's colors.
    assert.strictEqual(pages.filter(p => p[1].startsWith(`${vars(red)};`)).length, 3);
    assert.strictEqual(pages.filter(p => p[1].startsWith(`${vars(gold)};`)).length, pages.length - 3);
    // The coloring page's title is outlined in the day's color, only where a day has one.
    const rule = ".color.day h2{-webkit-text-stroke-color:var(--ink)}";
    assert.ok(kit.buildHtml(easter).html.includes(rule));
    const lentHtml = kit.buildHtml(lent).html;
    assert.ok(!lentHtml.includes(rule) && !lentHtml.includes("color day"), "the Lent pack is laid out as before");
    // Text in the red reads on its tint and on white (WCAG AA for normal text, 4.5 to 1), as does the dark text set on the tint.
    for (const [text, ground] of [[red.ink, red.soft], [red.ink, "#ffffff"], ["#132a3a", red.soft], ["#3c4a54", red.soft], ["#1d2a33", red.soft]]) {
      assert.ok(contrast(text, ground) >= 4.5, `${text} on ${ground}: ${contrast(text, ground).toFixed(2)}`);
    }
    // Printed in gray, the red band still stands apart from its tint, from white, and from the gold of the other pages.
    assert.ok(contrast(red.band, red.soft) >= 3 && contrast(red.band, "#ffffff") >= 3 && contrast(red.band, gold.band) >= 3);
  });
  await test("both packs carry the same session plan and the same care notes, with the emergency numbers", () => {
    assert.deepStrictEqual(packs[1].session, packs[0].session);
    assert.deepStrictEqual(packs[1].care, packs[0].care);
    for (const p of packs) {
      const t = text(kit.buildHtml(p).html);
      assert.ok(t.includes("911") && t.includes("1-800-422-4453"), p.slug);
    }
  });
  await test("each pack has a note for home in English and in Spanish, of the same shape", () => {
    for (const p of packs) {
      assert.deepStrictEqual(p.letters.map(t => t.lang), ["en", "es"], p.slug);
      const [en, es] = p.letters;
      assert.strictEqual(es.body.length, en.body.length);
      assert.strictEqual(es.list.length, en.list.length);
      assert.strictEqual(es.fields.length, en.fields.length);
      assert.ok(es.title && es.title !== p.title, p.slug);
      const html = kit.buildHtml(p).html;
      assert.ok(html.includes(`<section class="page " lang="es"`) && html.includes(es.title), p.slug);
    }
  });
  await test("the packs' own words have no long dash, no link into the app and nothing but the kids' address", () => {
    for (const p of packs) {
      const t = text(kit.buildHtml(p).html);
      assert.ok(!t.includes("—"), `${p.slug}: an em dash`);
      const hosts = t.match(/[\w.-]+\.(org|com|app)[\w/.-]*/g) || [];
      for (const h of hosts) assert.ok(/^prayers\.dougdevitre\.org\/kids(\/|$)/.test(h), `${p.slug}: ${h}`);
      assert.ok(!/@/.test(t), p.slug);
    }
  });
  await test("the draft note and the Preview footer are in a pack exactly until its review", () => {
    for (const p of packs) {
      const html = kit.buildHtml(p).html;
      assert.strictEqual(html.includes(p.draft), !p.reviewed, p.slug);
      assert.strictEqual(html.includes("Preview, awaiting pastoral review"), !p.reviewed, p.slug);
      // Both states of every pack, whichever it is in today.
      const preview = kit.buildHtml({ ...p, reviewed: false }).html, released = kit.buildHtml({ ...p, reviewed: true }).html;
      assert.ok(preview.includes(`<p class="draft">${p.draft}</p>`) && preview.includes(`Stand Kids · ${p.title} · Preview, awaiting pastoral review`), p.slug);
      assert.ok(!released.includes(p.draft) && !released.includes("Preview"), p.slug);
      assert.ok(p.draft.startsWith("Preview: "), p.slug);
    }
  });
  await test("the site links to a pack exactly when it has been reviewed", () => {
    for (const p of packs) {
      for (const page of PAGES) assert.strictEqual(read(page).includes(`/kids/packs/${p.file}`), p.reviewed, `${page}, ${p.file}: run npm run build:seo`);
      assert.ok(packLink({ ...p, reviewed: true }).includes(`href="/kids/packs/${p.file}"`));
      assert.strictEqual(packLink({ ...p, reviewed: false }), "");
    }
  });
  await test("no page of the site, the sitemap included, names a pack that is still a preview", () => {
    const html = [];
    const walk = dir => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { if (e.isDirectory()) walk(path.join(dir, e.name)); else if (e.name.endsWith(".html")) html.push(path.join(dir, e.name)); } };
    walk(path.join(ROOT, "kids"));
    assert.ok(html.length > 30);
    const all = [...html, path.join(ROOT, "index.html"), path.join(ROOT, "sitemap.xml")];
    for (const p of packs.filter(p => !p.reviewed)) {
      for (const f of all) assert.ok(!fs.readFileSync(f, "utf8").includes(p.file), `${path.relative(ROOT, f)} names ${p.file}`);
    }
  });
  if (failed) { console.error(`${failed} failed`); process.exit(1); }
})();
