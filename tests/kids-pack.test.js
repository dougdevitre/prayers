// The season packs as published in kids/packs/ (scripts/build-kids-pack.js):
// every pack in scripts/kids-packs.js, the released and the preview alike.
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { PDFDocument } = require("pdf-lib");
const kit = require("../scripts/build-kids-pack.js");
const { ART } = require("../scripts/kids-pack-art.js");
const { packLink, build: buildPages } = require("../scripts/build-kids-pages.js");
const sheets = require("../scripts/build-kids-sheets.js");

// The packs released so far: the one place these tests say it. The first
// test's name, the flags it expects and the list of previews all come from
// this list, and each pack's own `reviewed` flag has to agree with it. To
// release a pack, add its slug here in the same change as its flag (README,
// "Releasing a preview").
const RELEASED = ["lent-holy-week"];
// Every pack, in church-year order: its slug, its file and its name in a sentence.
const PACKS = [
  ["christmas-season", "Christmas-Season-Pack.pdf", "the Christmas season pack"],
  ["lent-holy-week", "Lent-and-Holy-Week-Pack.pdf", "the Lent and Holy Week pack"],
  ["easter-season", "Easter-Season-Pack.pdf", "the Easter season pack"]
];
const isReleased = slug => RELEASED.includes(slug);
const PREVIEWS = PACKS.map(([slug]) => slug).filter(slug => !isReleased(slug));
const STATES = PACKS.map(([slug, , name]) => `${name}, ${isReleased(slug) ? "released" : "a preview"}`);

const ROOT = path.join(__dirname, "..");
const read = rel => fs.readFileSync(path.join(ROOT, rel), "utf8");
const { packs } = kit;
const bySlug = slug => packs.find(p => p.slug === slug);
const christmas = bySlug("christmas-season"), lent = bySlug("lent-holy-week"), easter = bySlug("easter-season");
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
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
// The day of the week by Zeller's rule (0 is Sunday), worked out apart from the calendar the builder uses.
const zeller = d => {
  let y = d.getUTCFullYear(), m = d.getUTCMonth() + 1;
  if (m < 3) { m += 12; y -= 1; }
  const k = y % 100, j = Math.floor(y / 100);
  return (d.getUTCDate() + Math.floor(13 * (m + 1) / 5) + k + Math.floor(k / 4) + Math.floor(j / 4) + 5 * j + 6) % 7;
};
const text = html => html.replace(/<style>[\s\S]*?<\/style>/, "").replace(/<svg[\s\S]*?<\/svg>/g, " ").replace(/<[^>]+>/g, " ");
// What a child reads or hears of a lesson: its story, questions, activity and prayer, and the words under its picture. "Good to know" is for the adult.
const forChildren = l => [l.tell, ...l.talk, l.make.title, l.make.need, ...l.make.steps, l.pray, ART[l.slug].caption].join(" ");

(async () => {
  const files = kit.readFiles();
  await test(`the packs, in church-year order: ${STATES.slice(0, -1).join(", ")}, and ${STATES[STATES.length - 1]}`, () => {
    // RELEASED names real packs, each once, in church-year order; and every flag is as it says.
    assert.deepStrictEqual(PACKS.map(([slug]) => slug).filter(isReleased), RELEASED);
    assert.deepStrictEqual(packs.map(p => [p.slug, p.file, p.reviewed]), PACKS.map(([slug, file]) => [slug, file, isReleased(slug)]));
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
    assert.deepStrictEqual(files.map(f => f.pages), [26, 26, 17]);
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
    assert.deepStrictEqual(christmas.lessons.map(l => l.slug), ["christmas", "st-stephen", "holy-family", "holy-innocents", "mary-mother-of-god", "epiphany", "baptism-of-the-lord"]);
    assert.deepStrictEqual(easter.lessons.map(l => l.slug), ["easter-sunday", "divine-mercy-sunday", "ascension", "pentecost"]);
    assert.deepStrictEqual(Object.keys(ART), packs.flatMap(p => p.lessons.map(l => l.slug)));
    // A figure's ring of light is a circle behind its head, on the same center. Where Mary and Joseph are drawn with one, the child Jesus has one too:
    // three in each of the two pictures of the three of them.
    const rings = slug => {
      const centers = {};
      for (const [, x, y] of ART[slug].svg.matchAll(/<circle cx="([\d.-]+)" cy="([\d.-]+)" r="[\d.]+"\/>/g)) centers[`${x} ${y}`] = (centers[`${x} ${y}`] || 0) + 1;
      return Object.values(centers).filter(count => count > 1).length;
    };
    assert.deepStrictEqual(["holy-family", "holy-innocents"].map(rings), [3, 3]);
  });
  await test("Easter and St. Joseph's day fall where the calendar puts them", () => {
    assert.deepStrictEqual([2024, 2025, 2026, 2027, 2028, 2029, 2038].map(y => iso(kit.easter(y))),
      ["2024-03-31", "2025-04-20", "2026-04-05", "2027-03-28", "2028-04-16", "2029-04-01", "2038-04-25"]);
    // A Sunday of Lent moves it to Monday; Holy Week moves it to the day before Palm Sunday.
    assert.deepStrictEqual([2027, 2028, 2008].map(y => iso(kit.stJoseph(y))), ["2027-03-19", "2028-03-20", "2008-03-15"]);
  });
  await test("the Lent pack's days are counted as before, St. Joseph's by its own rule", () => {
    assert.deepStrictEqual(lent.dates.map(([name, rule]) => [name, iso(kit.dateOf(rule, 2028))]), [
      ["Ash Wednesday", "2028-03-01"], ["St. Patrick", "2028-03-17"], ["St. Joseph", "2028-03-20"], ["Palm Sunday", "2028-04-09"],
      ["Holy Thursday", "2028-04-13"], ["Good Friday", "2028-04-14"], ["Holy Saturday", "2028-04-15"], ["Easter Sunday", "2028-04-16"]]);
    assert.throws(() => kit.dateOf("someday", 2028));
    // Its table is headed by the plain year and gives no day of the week, as before.
    assert.deepStrictEqual(lent.years.map(y => kit.yearHead(lent, y)), ["2027", "2028", "2029"]);
    const html = kit.buildHtml(lent).html;
    assert.ok(html.includes(`<th scope="col">2027</th><th scope="col">2028</th><th scope="col">2029</th>`));
    assert.ok(html.includes(`<th scope="row">Ash Wednesday</th><td>Feb 10</td><td>Mar 1</td><td>Feb 14</td>`));
  });
  await test("the Easter pack's days: Divine Mercy a week on, the Ascension on the fortieth day or the Sunday after, Pentecost on the fiftieth", () => {
    assert.deepStrictEqual(easter.years, lent.years);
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
    assert.strictEqual(lent.path.steps, 40);
    // Neither path has changed: no dates under the numbers, and the numbers at their own size.
    for (const p of [lent, easter]) {
      assert.strictEqual(kit.pathOf(p), p.path, p.slug);
      const road = /<svg viewBox="-45 0 790 700"[\s\S]*?<\/svg>/.exec(kit.buildHtml(p).html)[0];
      assert.ok(!road.includes("font-size") && road.includes(`stroke-width="66"`), p.slug);
      assert.strictEqual((road.match(/<text /g) || []).length, p.path.steps + 1, p.slug);
    }
  });
  await test("the Christmas pack's days: fixed dates and the Sundays that move around them, in seasons that cross the new year", () => {
    assert.deepStrictEqual(christmas.years, [2026, 2027, 2028]);
    assert.deepStrictEqual(christmas.dates.map(([name]) => name), ["Christmas", "St. Stephen", "Holy Family", "Holy Innocents", "Mary, Mother of God",
      "Epiphany (January 6)", "Epiphany, where it is kept on Sunday", "Baptism of the Lord", "Baptism of the Lord, where Epiphany is kept on Sunday"]);
    // A season is counted from the year of its Christmas Day: from January 1 on, its days are in the next year.
    const days = y => christmas.dates.map(([, rule]) => kit.dateOf(rule, y));
    assert.deepStrictEqual(days(2026).map(iso), ["2026-12-25", "2026-12-26", "2026-12-27", "2026-12-28", "2027-01-01", "2027-01-06", "2027-01-03", "2027-01-10", "2027-01-10"]);
    assert.deepStrictEqual(days(2027).map(iso), ["2027-12-25", "2027-12-26", "2027-12-26", "2027-12-28", "2028-01-01", "2028-01-06", "2028-01-02", "2028-01-09", "2028-01-09"]);
    assert.deepStrictEqual(days(2028).map(iso), ["2028-12-25", "2028-12-26", "2028-12-31", "2028-12-28", "2029-01-01", "2029-01-06", "2029-01-07", "2029-01-07", "2029-01-08"]);
    // The days of the week, by Zeller's rule rather than by the calendar that found the dates.
    const week = y => days(y).map(d => DAYS[zeller(d)]);
    assert.deepStrictEqual(week(2026), ["Fri", "Sat", "Sun", "Mon", "Fri", "Wed", "Sun", "Sun", "Sun"]);
    assert.deepStrictEqual(week(2027), ["Sat", "Sun", "Sun", "Tue", "Sat", "Thu", "Sun", "Sun", "Sun"]);
    assert.deepStrictEqual(week(2028), ["Mon", "Tue", "Sun", "Thu", "Mon", "Sat", "Sun", "Sun", "Mon"]);
    // The table prints each day with its day of the week, under the two years of its season.
    assert.strictEqual(christmas.weekdays, true);
    assert.deepStrictEqual(christmas.years.map(y => kit.yearHead(christmas, y)), ["2026–27", "2027–28", "2028–29"]);
    assert.strictEqual(kit.yearHead({ dates: [["A day", "12-25"]] }, 2026), "2026");
    assert.strictEqual(kit.yearHead({ dates: [["A day", "12-25"], ["Another", "01-01+1"]] }, 2026), "2026–27");
    const html = kit.buildHtml(christmas).html;
    assert.ok(html.includes(`<th scope="col">Day</th><th scope="col">2026–27</th><th scope="col">2027–28</th><th scope="col">2028–29</th>`));
    const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    for (const [name, rule] of christmas.dates) {
      const cells = christmas.years.map(y => kit.dateOf(rule, y)).map(d => `<td>${DAYS[zeller(d)]}, ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}</td>`).join("");
      assert.ok(html.includes(`<th scope="row">${name}</th>${cells}</tr>`), `${name}: ${cells}`);
    }
    assert.ok(html.includes(`<th scope="row">Baptism of the Lord, where Epiphany is kept on Sunday</th><td>Sun, Jan 10</td><td>Sun, Jan 9</td><td>Mon, Jan 8</td></tr>`));
    // The rules themselves, over forty years.
    const day = 864e5;
    for (let y = 2020; y <= 2060; y++) {
      const christmasDay = kit.dateOf("12-25", y), family = kit.holyFamily(y), epiphany = kit.epiphanySunday(y), baptism = kit.baptism(y), afterSunday = kit.baptism(y, true);
      for (const d of [christmasDay, family, epiphany, baptism, afterSunday]) assert.strictEqual(d.getUTCDay(), zeller(d), iso(d));
      // The Holy Family: the Sunday from December 26 to 31, or December 30 when there is none because Christmas Day is itself a Sunday.
      assert.ok(iso(family) >= `${y}-12-26` && iso(family) <= `${y}-12-31`, iso(family));
      if (zeller(christmasDay) === 0) assert.strictEqual(iso(family), `${y}-12-30`);
      else assert.strictEqual(zeller(family), 0, iso(family));
      // The Epiphany where it is kept on a Sunday: the Sunday from January 2 to 8.
      assert.ok(zeller(epiphany) === 0 && iso(epiphany) >= `${y + 1}-01-02` && iso(epiphany) <= `${y + 1}-01-08`, iso(epiphany));
      // The Baptism of the Lord: the Sunday after January 6.
      assert.ok(zeller(baptism) === 0 && iso(baptism) >= `${y + 1}-01-07` && iso(baptism) <= `${y + 1}-01-13`, iso(baptism));
      // Where the Epiphany is kept on a Sunday it is the Sunday after that one, or the very next day when that Sunday is January 7 or 8.
      const late = epiphany.getUTCDate() > 6;
      assert.strictEqual(iso(afterSunday), iso(new Date(epiphany.getTime() + (late ? 1 : 7) * day)), String(y));
      assert.strictEqual(zeller(afterSunday), late ? 1 : 0, iso(afterSunday));
      if (!late) assert.strictEqual(iso(afterSunday), iso(baptism));
      // The season keeps its order whichever calendar a parish follows.
      assert.ok(family > christmasDay && epiphany > family && baptism > kit.dateOf("01-06+1", y) && afterSunday > epiphany, String(y));
    }
    // Christmas Day on a Sunday (2022, 2033) and on a Monday (2023): what the three seasons of the table do not show.
    const moving = y => [kit.holyFamily(y), kit.epiphanySunday(y), kit.baptism(y), kit.baptism(y, true)].map(iso);
    assert.deepStrictEqual([2022, 2023, 2033].map(moving), [
      ["2022-12-30", "2023-01-08", "2023-01-08", "2023-01-09"],
      ["2023-12-31", "2024-01-07", "2024-01-07", "2024-01-08"],
      ["2033-12-30", "2034-01-08", "2034-01-08", "2034-01-09"]]);
    assert.deepStrictEqual([2024, 2025].map(moving), [
      ["2024-12-29", "2025-01-05", "2025-01-12", "2025-01-12"],
      ["2025-12-28", "2026-01-04", "2026-01-11", "2026-01-11"]]);
    // Two of the songs' days can share a date. In these three seasons it happens once, and the note under the table says so.
    const shared = christmas.years.filter(y => new Set(days(y).slice(0, 5).map(iso)).size < 5);
    assert.deepStrictEqual(shared, [2027]);
    assert.strictEqual(iso(kit.holyFamily(2027)), iso(kit.dateOf("12-26", 2027)));
    assert.ok(christmas.datesNote.includes("In 2027, December 26 is a Sunday, so the Holy Family is kept that day in place of St. Stephen."));
    // It says that the Baptism of the Lord can be a Monday, as the last season of the table shows, and that parishes differ.
    assert.deepStrictEqual(christmas.years.map(y => zeller(kit.baptism(y, true))), [0, 0, 1]);
    assert.ok(christmas.datesNote.includes("can fall on a Monday"));
    assert.ok(/Parishes and countries differ, so check your parish calendar\.$/.test(christmas.datesNote));
    // Which days must be kept is the parish's to say, not the pack's.
    assert.ok(!/obligat/i.test(JSON.stringify(christmas)) && !/obligat/i.test(text(html)));
  });
  await test("a date rule names a real day: days from Easter, a month and day, that day in the next year, or a rule by name", () => {
    assert.strictEqual(iso(kit.dateOf(0, 2027)), "2027-03-28");
    assert.strictEqual(iso(kit.dateOf(-46, 2027)), "2027-02-10");
    assert.strictEqual(iso(kit.dateOf("03-17", 2027)), "2027-03-17");
    assert.strictEqual(iso(kit.dateOf("02-29", 2028)), "2028-02-29");
    assert.strictEqual(iso(kit.dateOf("12-31", 2026)), "2026-12-31");
    assert.strictEqual(iso(kit.dateOf("01-06+1", 2026)), "2027-01-06");
    assert.strictEqual(iso(kit.dateOf("st-joseph", 2028)), iso(kit.stJoseph(2028)));
    assert.strictEqual(iso(kit.dateOf("holy-family", 2026)), "2026-12-27");
    assert.strictEqual(iso(kit.dateOf("epiphany-sunday", 2026)), "2027-01-03");
    assert.strictEqual(iso(kit.dateOf("baptism", 2028)), "2029-01-07");
    assert.strictEqual(iso(kit.dateOf("baptism-sunday-epiphany", 2028)), "2029-01-08");
    // A rule that names no day stops the build, rather than printing a wrong date or a day that does not exist.
    for (const bad of ["someday", "", "12-32", "02-30", "02-29", "13-01", "00-10", "1-1", "12-25+2", "12-25 ", "toString", "constructor", null, undefined]) {
      assert.throws(() => kit.dateOf(bad, 2027), /^Error: kids pack: no (date rule|such day) /, JSON.stringify(bad));
    }
    // Every rule of every pack names a day in every year of its table.
    for (const p of packs) for (const [name, rule] of p.dates) for (const y of p.years) assert.ok(!Number.isNaN(kit.dateOf(rule, y).getTime()), `${p.slug}: ${name}`);
  });
  await test("the Christmas pack's path is the twelve days: a step a day from Christmas Day to January 5, and the Epiphany for its star", () => {
    const way = christmas.path;
    assert.strictEqual(way.title, "My twelve days of Christmas");
    assert.strictEqual(way.steps, 12);
    assert.strictEqual(way.end, "Epiphany!");
    for (const y of christmas.years) {
      const first = kit.dateOf(way.firstDay, y);
      const step = d => Math.round((d - first) / 864e5) + 1;
      assert.strictEqual(iso(first), `${y}-12-25`);
      assert.strictEqual(iso(new Date(first.getTime() + (way.steps - 1) * 864e5)), `${y + 1}-01-05`);
      // The steps with two rings are the songs' days that never move, by the pack's own table; the Epiphany, a day past the last step, is the star.
      const fixed = christmas.dates.filter(([, rule]) => /^\d\d-\d\d(\+1)?$/.test(rule)).map(([name, rule]) => [name, step(kit.dateOf(rule, y))]);
      assert.deepStrictEqual(fixed, [["Christmas", 1], ["St. Stephen", 2], ["Holy Innocents", 4], ["Mary, Mother of God", 8], ["Epiphany (January 6)", 13]]);
      assert.deepStrictEqual(way.marks, fixed.map(([, n]) => n).filter(n => n <= way.steps));
      // The Holy Family is somewhere among the twelve days, on a different step each year, so it has no ring.
      assert.ok(step(kit.holyFamily(y)) >= 2 && step(kit.holyFamily(y)) <= 7, String(y));
    }
    assert.deepStrictEqual(christmas.years.map(y => Math.round((kit.holyFamily(y) - kit.dateOf(way.firstDay, y)) / 864e5) + 1), [3, 2, 7]);
    assert.deepStrictEqual(way.marks, [1, 2, 4, 8]);
    // The page tells the children which step is which, and that Christmas goes on after the star.
    for (const say of ["Start at step 1 on Christmas Day, December 25.", "Christmas (1), St. Stephen (2), the Holy Innocents (4) and Mary, Mother of God (8)", "Step 12 is January 5.",
      "The star is the Epiphany, January 6,", "The Christmas season goes on until the Baptism of the Lord."]) assert.ok(way.text.includes(say), say);
    // Each step is drawn with its number and its date, the marked ones with a second ring, and the road ends at the star.
    const dates = ["Dec 25", "Dec 26", "Dec 27", "Dec 28", "Dec 29", "Dec 30", "Dec 31", "Jan 1", "Jan 2", "Jan 3", "Jan 4", "Jan 5"];
    assert.deepStrictEqual(kit.pathOf(christmas).labels, dates);
    assert.deepStrictEqual({ ...kit.pathOf(christmas), labels: undefined }, { ...way, labels: undefined });
    const road = /<svg viewBox="-45 0 790 700"[\s\S]*?<\/svg>/.exec(kit.buildHtml(christmas).html)[0];
    const words = [...road.matchAll(/<text [^>]*>([^<]*)<\/text>/g)].map(m => m[1]);
    assert.deepStrictEqual(words, [...dates.flatMap((d, i) => [String(i + 1), d]), "Epiphany!"]);
    assert.strictEqual((road.match(/<circle /g) || []).length, way.steps + way.marks.length);
    // The numbers are larger than on a path of forty or fifty steps, and each date half the height of its number.
    assert.strictEqual((road.match(/style="font-size:32px"/g) || []).length, way.steps);
    assert.strictEqual((road.match(/style="font-size:16px"/g) || []).length, way.steps);
  });
  await test("no path is cut off at the edge of its drawing: every ring, the star and the whole width of the road are inside it", () => {
    // The drawing is 790 wide, from -45, and 700 high (the viewBox of the path's SVG).
    const inside = (x, y, r) => x - r >= -45 && x + r <= 745 && y - r >= 0 && y + r <= 700;
    for (const p of packs) {
      const road = /<svg viewBox="-45 0 790 700"[\s\S]*?<\/svg>/.exec(kit.buildHtml(p).html)[0];
      const rings = [...road.matchAll(/<circle cx="([\d.-]+)" cy="([\d.-]+)" r="([\d.-]+)"\/>/g)].map(m => m.slice(1).map(Number));
      assert.strictEqual(rings.length, p.path.steps + (p.path.marks || []).length, p.slug);
      // Every line is drawn 5 wide, half of it outside the shape.
      for (const [x, y, r] of rings) assert.ok(inside(x, y, r + 2.5), `${p.slug}: a ring at ${x}, ${y}`);
      const star = /<path d="M([\d. L-]+)Z"\/><text x="350"/.exec(road)[1].split(/[ L]+/).map(Number);
      assert.strictEqual(star.length, 20, p.slug);
      for (let i = 0; i < star.length; i += 2) assert.ok(inside(star[i], star[i + 1], 2.5), `${p.slug}: the star reaches ${star[i]}, ${star[i + 1]}`);
      // The road is a wide line: its middle is followed along the straights and the turns, and half its width kept clear either side.
      const half = +/stroke-width="([\d.]+)" stroke-linecap/.exec(road)[1] / 2;
      const middle = [];
      let pen;
      for (const [, cmd, args] of /<path d="(M[^"]+)" fill="none"/.exec(road)[1].matchAll(/([MLCH])([^MLCH]*)/g)) {
        const v = args.split(/[ ,]+/).filter(Boolean).map(Number);
        if (cmd === "C") for (let t = 0.05; t < 1; t += 0.05) middle.push([0, 1].map(k => (1 - t) ** 3 * pen[k] + 3 * (1 - t) ** 2 * t * v[k] + 3 * (1 - t) * t * t * v[2 + k] + t ** 3 * v[4 + k]));
        pen = cmd === "H" ? [v[0], pen[1]] : v.slice(-2);
        middle.push(pen);
      }
      assert.ok(middle.length > p.path.steps, p.slug);
      for (const [x, y] of middle) assert.ok(inside(x, y, half), `${p.slug}: the road at ${Math.round(x)}, ${Math.round(y)}`);
    }
  });
  await test("a day with a color of its own wears it: Pentecost in the Easter pack, St. Stephen and the Holy Innocents in the Christmas pack, and nothing else changes", () => {
    const vars = c => `--band:${c.band};--ink:${c.ink};--soft:${c.soft}`;
    const red = kit.DAY_COLOR.red, gold = sheets.colors({ season: "Easter" });
    assert.deepStrictEqual(easter.lessons.filter(l => l.color).map(l => [l.slug, l.color]), [["pentecost", "red"]]);
    assert.deepStrictEqual(christmas.lessons.filter(l => l.color).map(l => [l.slug, l.color]), [["st-stephen", "red"], ["holy-innocents", "red"]]);
    assert.deepStrictEqual(lent.lessons.filter(l => l.color), []);
    // Christmas is a white and gold season, as Easter is: both packs print in the same gold.
    assert.deepStrictEqual(sheets.colors({ season: "Christmas" }), gold);
    for (const p of packs) for (const l of p.lessons) {
      const g = songs.find(s => s.slug === l.slug);
      // A red day in a white and gold season has to be named, or its pages would print in the season's gold.
      if (["Christmas", "Easter"].includes(g.season)) assert.strictEqual(l.color, g.feast.toLowerCase().startsWith("red ·") ? "red" : undefined, `${l.slug}: kids/songs.json says "${g.feast}"`);
      if (!l.color) continue;
      // The color a pack names for a day is the one the song's own data gives it, and the lesson says so.
      assert.ok(g.feast.toLowerCase().startsWith(`${l.color} ·`), `${l.slug}: kids/songs.json says "${g.feast}"`);
      assert.ok(l.know.includes(`Its color is ${l.color}.`), l.slug);
      assert.deepStrictEqual(kit.lessonColors(l, g), kit.DAY_COLOR[l.color]);
    }
    assert.throws(() => kit.lessonColors({ slug: "pentecost", color: "teal" }, songs[0]));
    // The same red as the Holy Week songs, and not the season's gold.
    assert.deepStrictEqual(red, sheets.colors({ season: "Holy Week" }));
    assert.notDeepStrictEqual(red, gold);
    const rule = ".color.day h2{-webkit-text-stroke-color:var(--ink)}";
    for (const [p, redPages] of [[easter, [12, 13, 14]], [christmas, [6, 7, 8, 12, 13, 14]]]) {
      // The three pages of each song, in order: lesson, song sheet, coloring page.
      const pages = [...kit.buildHtml(p).html.matchAll(/<section class="page ([^"]*)"[^>]*style="([^"]*)"/g)].map(m => [m[1].trim(), m[2]]);
      p.lessons.forEach((l, i) => {
        const three = pages.slice(2 + i * 3, 5 + i * 3);
        assert.deepStrictEqual(three.map(x => x[0]), ["lesson", "sheet", l.color ? "color day" : "color"], l.slug);
        for (const [, style] of three) assert.ok(style.startsWith(`${vars(l.color ? red : gold)};`), `${l.slug}: ${style}`);
      });
      // Every other page of the pack keeps the season's colors.
      assert.deepStrictEqual(pages.map((x, i) => x[1].startsWith(`${vars(red)};`) ? i + 1 : 0).filter(Boolean), redPages, p.slug);
      assert.strictEqual(pages.filter(x => x[1].startsWith(`${vars(gold)};`)).length, pages.length - redPages.length, p.slug);
      // The coloring page's title is outlined in the day's color, only where a day has one.
      assert.ok(kit.buildHtml(p).html.includes(rule), p.slug);
    }
    const lentHtml = kit.buildHtml(lent).html;
    assert.ok(!lentHtml.includes(rule) && !lentHtml.includes("color day"), "the Lent pack is laid out as before");
    // Text in the red reads on its tint and on white (WCAG AA for normal text, 4.5 to 1), as does the dark text set on the tint.
    for (const [text, ground] of [[red.ink, red.soft], [red.ink, "#ffffff"], ["#132a3a", red.soft], ["#3c4a54", red.soft], ["#1d2a33", red.soft]]) {
      assert.ok(contrast(text, ground) >= 4.5, `${text} on ${ground}: ${contrast(text, ground).toFixed(2)}`);
    }
    // Printed in gray, the red band still stands apart from its tint, from white, and from the gold of the other pages.
    assert.ok(contrast(red.band, red.soft) >= 3 && contrast(red.band, "#ffffff") >= 3 && contrast(red.band, gold.band) >= 3);
  });
  await test("every pack carries the same session plan and the same care notes, with the emergency numbers", () => {
    assert.strictEqual(packs.length, 3);
    for (const p of packs) {
      assert.deepStrictEqual(p.session, lent.session, p.slug);
      assert.deepStrictEqual(p.care, lent.care, p.slug);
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
  await test("the Christmas lessons tell the children only what is theirs to hear", () => {
    const lesson = slug => christmas.lessons.find(l => l.slug === slug);
    const html = kit.buildHtml(christmas).html;
    assert.deepStrictEqual(christmas.lessons.map(l => l.ref), ["Luke 2:1–20", "Acts 6:1–8; Acts 7:54–60", "Luke 2:39–40; Luke 2:51–52", "Matthew 2:13–15", "Luke 2:16–21", "Matthew 2:1–12", "Matthew 3:13–17"]);
    // The Holy Innocents: for the children, an angel's warning in a dream and the journey to safety in Egypt, and nothing of what the feast remembers.
    const innocents = lesson("holy-innocents");
    const unsaid = /kill|herod|\bdie[ds]?\b|dying|dead|death|murder|martyr|soldier|sword|slaughter|massacre|blood|danger|afraid|fear|scare|fright|weep|wept|\bcr(y|ies|ied)\b/i;
    assert.ok(!unsaid.test(forChildren(innocents)), forChildren(innocents));
    for (const say of ["angel", "dream", "Egypt", "safe"]) assert.ok(innocents.tell.includes(say), say);
    // The day's name is in front of the children, on their coloring page and on the path page, so a child may ask who the Holy Innocents are, or why it was not safe.
    // "Good to know" gives the adult words for that, and since a child hears them they keep the same rule as the telling.
    assert.strictEqual(songs.find(s => s.slug === "holy-innocents").title, "Holy Innocents");
    assert.ok(christmas.path.text.includes("the Holy Innocents") && innocents.tell.includes("it was not safe to stay"));
    const asked = /If a child asks who the Holy Innocents are, or why it was not safe, “([^”]{20,})” is enough\. /.exec(innocents.know);
    assert.ok(asked, innocents.know);
    assert.ok(!unsaid.test(asked[1]), asked[1]);
    // What it remembers is one sentence for the adult, in "Good to know", with the passage that tells it; both are there and nowhere else in the pack.
    assert.ok(/^This feast remembers [^.]*\(Matthew 2:16–18\); young children do not need the details[^.]*\. /.test(innocents.know));
    // The session plan offers a reading from the leader's own Bible. For this day and for St. Stephen's, the adult is told to tell the story with the page's words instead.
    assert.ok(innocents.know.includes("so tell only the journey to safety, with the words on this page."));
    for (const word of ["Matthew 2:16–18", "Herod", "killed"]) {
      assert.strictEqual(text(html).split(word).length - 1, 1, word);
      assert.strictEqual(innocents.know.split(word).length - 1, 1, word);
    }
    // Nor is it anywhere else a child reads or hears: the other lessons, the path to color and the notes for home.
    const heard = [...christmas.lessons.map(forChildren), christmas.path.title, christmas.path.text, JSON.stringify(christmas.letters)].join(" ");
    assert.ok(!/herod|kill|slaughter|massacre|murder|sword|soldier/i.test(heard));
    // St. Stephen: that he died for his faith is said once and plainly, with nothing of how.
    const stephen = lesson("st-stephen");
    assert.deepStrictEqual(forChildren(stephen).match(/\b(die[ds]?|dying|dead|death|martyr\w*)\b/gi), ["died"]);
    assert.ok(stephen.tell.includes(" He died for his faith in Jesus."));
    assert.ok(!/ston(e|ed|es|ing)\b|rocks?\b|thr(ew|ow)|dragged|blood|beat|struck|murder|kill/i.test(forChildren(stephen)));
    for (const say of ["no one went hungry", "spoke bravely about Jesus", "asked God to forgive them"]) assert.ok(stephen.tell.includes(say), say);
    assert.ok(stephen.know.includes("Children do not need to hear how he died, so tell the story with the words on this page."));
    // The wise men are not counted or crowned in the telling: Matthew gives three gifts, and "Good to know" says where the three kings come from.
    const epiphany = lesson("epiphany");
    assert.ok(!/\bthree\b|\bkings\b|camel/i.test(forChildren(epiphany)));
    assert.ok(epiphany.tell.includes("gold, frankincense and myrrh"));
    assert.ok(epiphany.know.includes("Matthew does not say how many wise men came, or that they were kings."));
    // The blessing for the door is written with the year of the first Epiphany in the table, on one line, and explained to the adult.
    const year = christmas.years[0] + 1;
    assert.ok(epiphany.make.steps[0].includes(`20 + C + M + B + ${year % 100}`.replace(/ /g, "\u00a0")), epiphany.make.steps[0]);
    assert.ok(epiphany.make.steps[0].includes(`in ${year + 1} end with ${(year + 1) % 100}.`));
    assert.ok(epiphany.know.includes("Caspar, Melchior and Balthasar") && epiphany.know.includes("“Christus mansionem benedicat”: may Christ bless this house."));
    // Christmas: Luke names a manger and no stable, and the questions are about Jesus, not about presents.
    assert.ok(!/stable|presents?\b|santa/i.test(forChildren(lesson("christmas"))));
    assert.ok(lesson("christmas").know.includes("The stable and the animals in the song come from tradition."));
    assert.ok(lesson("christmas").know.includes("This season is hard for some children"));
    // No child is asked about their own family or home, or about their own baptism, and the adult is told why.
    for (const l of christmas.lessons) assert.ok(!/\b(your|my) (own )?(family|home|house|mom|mother|dad|father|parents?|bapti\w+)\b|\byou were bapti/i.test(forChildren(l)), l.slug);
    assert.ok(lesson("holy-family").know.includes("Children live in many kinds of families and homes, and all are welcome here."));
    assert.ok(lesson("holy-family").know.includes("Do not ask children to describe, draw or count their family or their home."));
    assert.ok(lesson("baptism-of-the-lord").know.includes("Some children in your group may not be baptized") && lesson("baptism-of-the-lord").know.includes("never sort the group"));
    // Nothing to make needs a flame or food.
    for (const l of christmas.lessons) assert.ok(!/candle|flame|\bfire\b|match(es)?\b|lighter|\beat\b|snack|cookie|candy|bake/i.test([l.make.title, l.make.need, ...l.make.steps].join(" ")), l.slug);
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
      // One note for every pack, so a preview reads the same whichever season it is.
      assert.strictEqual(p.draft, lent.draft, p.slug);
    }
    assert.deepStrictEqual(packs.filter(p => !p.reviewed).map(p => p.slug), PREVIEWS);
  });
  await test("the site links to a pack exactly when it has been reviewed", () => {
    for (const p of packs) {
      for (const page of PAGES) assert.strictEqual(read(page).includes(`/kids/packs/${p.file}`), p.reviewed, `${page}, ${p.file}: run npm run build:seo`);
      assert.ok(packLink({ ...p, reviewed: true }).includes(`href="/kids/packs/${p.file}"`));
      assert.strictEqual(packLink({ ...p, reviewed: false }), "");
    }
  });
  await test("the page build stops, before it writes a page, when a released pack's PDF is behind its words: a preview, a released pack behind and a released pack current, for every pack", () => {
    const site = read("kids/index.html").match(/<link rel="canonical" href="([^"]+)\/kids" \/>/)[1];
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "stand-kids-pages-"));
    let made = 0;
    const out = () => { const dir = path.join(tmp, String(made++)); fs.mkdirSync(dir); return dir; };
    const written = dir => {
      const all = {};
      const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else all[path.relative(dir, f)] = fs.readFileSync(f, "utf8"); } };
      walk(dir);
      return all;
    };
    try {
      // As the packs are flagged today, with the list and files.json the builder reads itself: the site's own pages, byte for byte.
      const today = out();
      const paths = buildPages({ SITE_URL: site, out: today });
      const pages = written(today);
      assert.strictEqual(paths.length, songs.length + 5);
      assert.strictEqual(Object.keys(pages).length, paths.length);
      for (const [rel, html] of Object.entries(pages)) assert.strictEqual(html, read(rel), `${rel}: run npm run build:seo`);
      for (const p of packs) {
        const entry = files.find(f => f.slug === p.slug), others = files.filter(f => f.slug !== p.slug);
        const preview = { ...p, reviewed: false }, released = { ...p, reviewed: true };
        const list = pack => packs.map(q => q.slug === p.slug ? pack : q);
        // A preview: the pages are built whatever files.json says of it, and none links it.
        for (const record of [files, others, [...others, { ...entry, source: "0".repeat(64) }]]) {
          const dir = out();
          buildPages({ SITE_URL: site, packs: list(preview), files: record, out: dir });
          for (const page of PAGES) assert.ok(!written(dir)[page].includes(p.file), `${p.slug}, a preview, is linked from ${page}`);
        }
        // Released, with files.json behind: no entry, a PDF that is still the preview, or words changed since it was printed.
        const reworded = { ...released, lessons: released.lessons.map((l, i) => i ? l : { ...l, pray: `${l.pray} Amen.` }) };
        assert.notStrictEqual(kit.fingerprint(preview), kit.fingerprint(released), p.slug);
        assert.notStrictEqual(kit.fingerprint(reworded), kit.fingerprint(released), p.slug);
        for (const [why, pack, record] of [
          ["no entry", released, others],
          ["the PDF is still the preview", released, [...others, { ...entry, source: kit.fingerprint(preview) }]],
          ["the words changed after the PDF was made", reworded, [...others, { ...entry, source: kit.fingerprint(released) }]]]) {
          const dir = out();
          assert.throws(() => buildPages({ SITE_URL: site, packs: list(pack), files: record, out: dir }),
            { message: `kids/packs/files.json is behind ${p.file}: run npm run build:kids-pack` }, `${p.slug}, ${why}`);
          assert.deepStrictEqual(fs.readdirSync(dir), [], `${p.slug}, ${why}: the build wrote something before it stopped`);
        }
        // Released and current: built, and both pages link it.
        const dir = out();
        buildPages({ SITE_URL: site, packs: list(released), files: [...others, { ...entry, source: kit.fingerprint(released) }], out: dir });
        for (const page of PAGES) assert.ok(written(dir)[page].includes(`href="/kids/packs/${p.file}" download`), `${p.slug}, released, is not linked from ${page}`);
      }
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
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
