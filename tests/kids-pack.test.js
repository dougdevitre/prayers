// The Lent and Holy Week pack as published in kids/packs/ (scripts/build-kids-pack.js).
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { PDFDocument } = require("pdf-lib");
const kit = require("../scripts/build-kids-pack.js");
const { ART } = require("../scripts/kids-pack-art.js");
const { packLink } = require("../scripts/build-kids-pages.js");

const ROOT = path.join(__dirname, "..");
const read = rel => fs.readFileSync(path.join(ROOT, rel), "utf8");
const { pack } = kit;
let failed = 0;
async function test(name, fn) {
  try { await fn(); console.log(`✓ ${name}`); } catch (e) { failed++; console.error(`✗ ${name}\n  ${e.message}`); }
}
const iso = d => d.toISOString().slice(0, 10);

(async () => {
  const [entry] = kit.readFiles();
  await test("the PDF is current with its words, pictures, songs and layout", () => {
    assert.strictEqual(entry.source, kit.fingerprint(), "run npm run build:kids-pack");
  });
  await test("the PDF has the recorded size and page count", async () => {
    const bytes = fs.readFileSync(path.join(kit.DIR, entry.file));
    assert.strictEqual(bytes.length, entry.bytes);
    assert.strictEqual((await PDFDocument.load(bytes)).getPageCount(), entry.pages);
    assert.strictEqual(kit.buildHtml().pages, entry.pages);
  });
  await test("every Lent and Holy Week song has a lesson and a picture, in order", () => {
    const want = JSON.parse(read("kids/songs.json")).songs.filter(s => ["Lent", "Holy Week"].includes(s.season)).map(s => s.slug);
    assert.deepStrictEqual(pack.lessons.map(l => l.slug), want);
    assert.deepStrictEqual(Object.keys(ART), want);
  });
  await test("Easter and St. Joseph's day fall where the calendar puts them", () => {
    assert.deepStrictEqual([2024, 2025, 2026, 2027, 2028, 2029, 2038].map(y => iso(kit.easter(y))),
      ["2024-03-31", "2025-04-20", "2026-04-05", "2027-03-28", "2028-04-16", "2029-04-01", "2038-04-25"]);
    // A Sunday of Lent moves it to Monday; Holy Week moves it to the day before Palm Sunday.
    assert.deepStrictEqual([2027, 2028, 2008].map(y => iso(kit.stJoseph(y))), ["2027-03-19", "2028-03-20", "2008-03-15"]);
  });
  await test("the draft note is in the pack exactly until its review", () => {
    assert.strictEqual(kit.buildHtml().html.includes(pack.draft), !pack.reviewed);
  });
  await test("the site links to the pack exactly when it has been reviewed", () => {
    for (const page of ["kids/church-year.html", "kids/for-grown-ups.html"]) {
      assert.strictEqual(read(page).includes(`/kids/packs/${pack.file}`), pack.reviewed, `${page}: run npm run build:seo`);
    }
    assert.ok(packLink({ ...pack, reviewed: true }).includes(`href="/kids/packs/${pack.file}"`));
  });
  if (failed) { console.error(`${failed} failed`); process.exit(1); }
})();
