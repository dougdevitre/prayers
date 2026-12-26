// The season packs as published in kids/packs/ (scripts/build-kids-pack.js):
// every pack in scripts/kids-packs.js, the released and the preview alike.
const assert = require("assert");
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const { PDFDocument, PDFName } = require("pdf-lib");
const kit = require("../scripts/build-kids-pack.js");
const { ART } = require("../scripts/kids-pack-art.js");
const { packLink, build: buildPages } = require("../scripts/build-kids-pages.js");
const sheets = require("../scripts/build-kids-sheets.js");
const { twice, echoes } = require("./repeats.js");

// The packs released so far: the one place these tests say it. The first
// test's name, the flags it expects and the list of previews all come from
// this list, and each pack's own `reviewed` flag has to agree with it. To
// release a pack, add its slug here in the same change as its flag (README,
// "Releasing a preview").
const RELEASED = ["christmas-season", "lent-holy-week"];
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
// What a failure says when the packs are not the ones this file expects. Where a pack's flag and RELEASED disagree: which packs, and where the steps are.
// Where every flag agrees, it is a slug or a file name that differs from PACKS.
const releaseHelp = () => {
  const off = packs.filter(p => p.reviewed !== isReleased(p.slug)).map(p => p.slug);
  return off.length
    ? `${off.join(", ")}: the reviewed flag in the pack's own file and RELEASED, at the top of tests/kids-pack.test.js, disagree. A release sets both: README, “Releasing a preview”`
    : "the packs in scripts/kids-packs.js (slug, file) are not the ones PACKS, at the top of tests/kids-pack.test.js, lists";
};
// A fingerprint or a hash with its last character changed, or its first, and nothing else.
const lastChanged = source => source.slice(0, -1) + (source.endsWith("0") ? "1" : "0");
const firstChanged = source => (source.startsWith("0") ? "1" : "0") + source.slice(1);
const sha256 = data => crypto.createHash("sha256").update(data).digest("hex");
// A stand-in for Chromium, for the tests that run the build itself. What it prints for a pack is a few bytes that say which print they are,
// handed back with the pack's own page count and fingerprint, as the real one does; and it keeps count of what was asked of it.
function standIn() {
  const asked = { launched: 0, closed: 0, printed: [] };
  let prints = 0;
  return {
    launch: async () => { asked.launched++; return { close: async () => { asked.closed++; } }; },
    print: async (browser, pack) => {
      asked.printed.push(pack.slug);
      return { bytes: Buffer.from(`${pack.file}, print ${++prints}`), pages: kit.buildHtml(pack).pages, source: kit.fingerprint(pack), sheets: ["12.5pt"] };
    },
    // What was asked since the last look.
    take: () => { const was = { ...asked, printed: [...asked.printed] }; asked.launched = asked.closed = 0; asked.printed.length = 0; return was; }
  };
}
// Every file in a folder is given an old date, so that one written after that shows.
const OLD = new Date("2001-01-01T00:00:00Z");
const age = dir => { for (const f of fs.readdirSync(dir)) fs.utimesSync(path.join(dir, f), OLD, OLD); };
const written = dir => fs.readdirSync(dir).filter(f => fs.statSync(path.join(dir, f)).mtimeMs !== OLD.getTime()).sort();
// The record a build leaves for a pack: the pack as it is now, and the PDF that is in the folder.
const recordOf = (p, dir) => { const bytes = fs.readFileSync(path.join(dir, p.file)); return { slug: p.slug, file: p.file, pages: kit.buildHtml(p).pages, bytes: bytes.length, sha256: sha256(bytes), source: kit.fingerprint(p) }; };
const songs = JSON.parse(read("kids/songs.json")).songs;
const titleOf = slug => songs.find(s => s.slug === slug).title;
const PAGES = ["kids/church-year.html", "kids/for-grown-ups.html"];
// A pack's PDF as it is in kids/packs, to read back what was printed.
const printed = p => PDFDocument.load(fs.readFileSync(path.join(kit.DIR, p.file)), { updateMetadata: false });
// The pictures a PDF has a description of, for a screen reader: [page, description], in reading order.
const described = pdf => sheets.tagsOf(pdf).filter(t => t.tag === "Figure").map(t => [t.page, t.alt]);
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
  // A wrong version of the builder can write in kids/packs, or empty it, though a test gave it another folder: what is there now is put back at the end,
  // and a file that was not there is named.
  const packsNow = fs.readdirSync(kit.DIR).map(f => [path.join(kit.DIR, f), fs.readFileSync(path.join(kit.DIR, f))]);
  await test(`the packs, in church-year order: ${STATES.slice(0, -1).join(", ")}, and ${STATES[STATES.length - 1]}`, () => {
    // RELEASED names real packs, each once, in church-year order; and every flag is as it says.
    assert.deepStrictEqual(PACKS.map(([slug]) => slug).filter(isReleased), RELEASED,
      `RELEASED, at the top of tests/kids-pack.test.js, names each released pack's slug once, in church-year order (${PACKS.map(([slug]) => slug).join(", ")}): README, “Releasing a preview”`);
    assert.deepStrictEqual(packs.map(p => [p.slug, p.file, p.reviewed]), PACKS.map(([slug, file]) => [slug, file, isReleased(slug)]), releaseHelp());
    assert.deepStrictEqual(files.map(f => [f.slug, f.file]), packs.map(p => [p.slug, p.file]), "run npm run build:kids-pack");
    assert.deepStrictEqual(fs.readdirSync(kit.DIR).sort(), [...packs.map(p => p.file), "files.json"].sort());
  });
  await test("every PDF is current with its words, pictures, songs and layout", () => {
    for (const p of packs) assert.strictEqual(files.find(f => f.slug === p.slug).source, kit.fingerprint(p), `${p.file}: run npm run build:kids-pack`);
  });
  await test("every PDF is the one recorded, by size and by hash, and has the recorded page count: two pages, three a song, a path and two notes", async () => {
    for (const p of packs) {
      const entry = files.find(f => f.slug === p.slug);
      const bytes = fs.readFileSync(path.join(kit.DIR, entry.file));
      // The page build trusts the record; this is what ties the PDF on disk to it.
      const remedy = `${p.file}: the PDF is not the one files.json records: run npm run build:kids-pack`;
      assert.strictEqual(bytes.length, entry.bytes, `${remedy} (${bytes.length} bytes, ${entry.bytes} recorded)`);
      // A PDF with other words in it can come out at the very same size: the hash is what tells them apart.
      assert.strictEqual(sha256(bytes), entry.sha256, `${remedy} (it has the recorded size, and other bytes)`);
      const count = (await PDFDocument.load(bytes)).getPageCount();
      assert.strictEqual(count, entry.pages, `${remedy} (${count} pages, ${entry.pages} recorded)`);
      assert.strictEqual(kit.buildHtml(p).pages, entry.pages, p.file);
      assert.strictEqual(entry.pages, 2 + 3 * p.lessons.length + 1 + p.letters.length, p.file);
    }
    assert.deepStrictEqual(files.map(f => f.pages), [26, 26, 17]);
  });
  await test("every page of a printed pack has one bookmark, by the name of what is on the page", async () => {
    for (const p of packs) {
      const want = [p.title, "Leading a session", ...p.lessons.flatMap(l => ["lesson", "words and motions", "coloring page"].map(part => `${titleOf(l.slug)}: ${part}`)), p.path.title, ...p.letters.map(t => t.kicker)];
      assert.strictEqual(new Set(want).size, want.length, `${p.slug}: two pages would have the same bookmark`);
      assert.deepStrictEqual(sheets.outlineOf(await printed(p)), want.map((title, i) => ({ title, page: i + 1 })), `${p.file}: run npm run build:kids-pack -- --force`);
    }
    // A bookmark goes to the top of its page and leaves the reader's zoom as it is (the 0), and a pack does not open with the list of them showing.
    for (const p of packs) {
      const pdf = await printed(p), pages = pdf.getPages(), to = [];
      for (let item = pdf.catalog.lookup(PDFName.of("Outlines")).lookup(PDFName.of("First")); item; item = item.lookup(PDFName.of("Next"))) to.push(item.lookup(PDFName.of("Dest")).toString());
      assert.deepStrictEqual(to, pages.map(page => `[ ${page.ref} /XYZ 0 792 0 ]`), p.file);
      assert.ok(!pdf.catalog.has(PDFName.of("PageMode")), `${p.file} opens with its bookmarks showing`);
    }
    const names = sheets.outlineOf(await printed(christmas)).map(b => b.title);
    assert.deepStrictEqual([...names.slice(0, 6), ...names.slice(-3)], ["Christmas Season", "Leading a session", "Christmas: lesson", "Christmas: words and motions", "Christmas: coloring page",
      "St. Stephen: lesson", "My twelve days of Christmas", "A note for home", "Una nota para la casa"]);
  });
  await test("every picture is described for someone who cannot see it, with the words written in it, on its own page of the printed pack; and a coloring page has its title once", async () => {
    for (const [slug, { alt, svg }] of Object.entries(ART)) {
      // A sentence or more, and nothing in it that would have to be escaped: it goes into the picture's HTML as it is.
      assert.ok(/^[A-Z][^"<>&]{60,}\.”?$/.test(alt), `${slug}: ${alt}`);
      for (const [, words] of svg.matchAll(/<text[^>]*>([^<]+)<\/text>/g)) assert.ok(alt.toLowerCase().includes(words.toLowerCase()), `${slug}: “${words}” is written in the picture, and its description does not say so`);
    }
    const roads = {
      "christmas-season": "A winding road of 12 numbered steps, each with its date, from Dec 25 to Jan 5. It ends at a star with the word “Epiphany!” in it.",
      "lent-holy-week": "A winding road of 40 numbered steps. It ends at a star with the word “Easter!” in it.",
      "easter-season": "A winding road of 50 numbered steps. It ends at a star with the word “Pentecost!” in it."
    };
    for (const p of packs) {
      // Under each description is its own drawing, and both are on their song's page.
      const drawn = kit.buildHtml(p).html.split("<section ").filter(part => part.includes('<p class="cap">'));
      assert.strictEqual(drawn.length, p.lessons.length, p.slug);
      p.lessons.forEach((l, i) => assert.ok(drawn[i].includes(`aria-label="${ART[l.slug].alt}" class="line">${ART[l.slug].svg}</svg>`), `${l.slug}: the picture is another song's`));
      const pdf = await printed(p), pages = sheets.pageRuns(pdf);
      assert.deepStrictEqual(described(pdf), [...p.lessons.map((l, i) => [5 + 3 * i, ART[l.slug].alt]), [3 + 3 * p.lessons.length, roads[p.slug]]], p.file);
      // Letters outlined with CSS are drawn twice, the inside and then the line: a screen reader said “ChristmasChristmas”. The title is the only type of 36 points.
      // Nothing but the build and this places it, so a slip could cut it off at the top: its letters stand 729 points up the page.
      p.lessons.forEach((l, i) => {
        const title = pages[4 + 3 * i].filter(r => Math.round(r.size) === 36);
        assert.strictEqual(title.map(r => r.text).join(""), titleOf(l.slug), `${p.file}, page ${5 + 3 * i}`);
        for (const r of title) assert.ok(Math.abs(r.y - 729) < 0.5, `${p.file}, page ${5 + 3 * i}: the title stands at ${r.y.toFixed(1)}`);
      });
    }
  });
  await test("a screen reader finds a heading on every page of a printed pack: one first-level heading, or on a coloring page its title, a second-level one", async () => {
    for (const p of packs) {
      const tags = sheets.tagsOf(await printed(p)), coloring = p.lessons.map((l, i) => 5 + 3 * i);
      const headings = Array.from({ length: kit.buildHtml(p).pages }, (_, i) => tags.filter(t => t.page === i + 1 && /^H\d$/.test(t.tag)).map(t => t.tag));
      headings.forEach((on, i) => {
        if (coloring.includes(i + 1)) assert.deepStrictEqual(on, ["H2"], `${p.file}, page ${i + 1}`);
        else assert.ok(on[0] === "H1" && on.lastIndexOf("H1") === 0, `${p.file}, page ${i + 1}: ${on.join(", ") || "no heading"}`);
      });
    }
  });
  // Where the words of a song stand beside their label, and the room at the sides of a page, are checked in tests/kids-sheets.test.js, for the packs and the single sheets alike.
  await test("no type in a printed pack is smaller than 8 points", async () => {
    for (const p of packs) {
      // 8 points comes out of Chromium as 7.995.
      const small = sheets.pageRuns(await printed(p)).flatMap((runs, i) => runs.filter(r => r.text.trim() && r.size < 7.99).map(r => `page ${i + 1}, ${r.size.toFixed(2)} points: ${r.text}`));
      assert.deepStrictEqual(small, [], p.file);
    }
  });
  await test("nothing needs printing: every pack's record and PDF are current and the record is laid out as the build writes it, so building the packs again prints none and writes nothing", () => {
    for (const p of packs) {
      assert.strictEqual(kit.needsPrint(p, files.find(f => f.slug === p.slug), kit.DIR), false,
        `${p.file} would be printed again: run npm run build:kids-pack and commit the PDF and kids/packs/files.json together`);
    }
    // The build writes files.json only when its text would change: this is the text it would write.
    assert.strictEqual(read("kids/packs/files.json"), JSON.stringify({ files }, null, 2) + "\n", "kids/packs/files.json would be written again: run npm run build:kids-pack");
  });
  await test("a pack is printed again exactly when its record or its PDF is behind: no entry, another file's entry, an entry with a part missing, a changed fingerprint, another page count, a missing PDF, a PDF of another size or of the same size with other bytes, or when forced", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "stand-kids-pack-"));
    try {
      for (const p of packs) {
        // A record of the pack as it is now, and in the folder the file it records, by size and by hash, under the pack's own name.
        const blank = Buffer.alloc(2048);
        const entry = { slug: p.slug, file: p.file, pages: kit.buildHtml(p).pages, bytes: blank.length, sha256: sha256(blank), source: kit.fingerprint(p) };
        const pdf = path.join(tmp, p.file);
        assert.strictEqual(kit.needsPrint(p, entry, tmp), true, `${p.slug}: no PDF in the folder`);
        // The folder asked about is the one looked in: the record of the real PDF, whose file is not in this folder.
        const real = files.find(f => f.slug === p.slug);
        assert.strictEqual(kit.needsPrint(p, real, tmp), true, `${p.slug}: the real record, in a folder without the PDF`);
        fs.writeFileSync(pdf, blank);
        assert.strictEqual(kit.needsPrint(p, entry, tmp), false, `${p.slug}: current`);
        assert.strictEqual(kit.needsPrint(p, entry, tmp, false), false, `${p.slug}: current, not forced`);
        assert.strictEqual(kit.needsPrint(p, entry, tmp, true), true, `${p.slug}: forced`);
        assert.strictEqual(kit.needsPrint(p, undefined, tmp), true, `${p.slug}: no entry`);
        assert.strictEqual(kit.needsPrint(p, { ...entry, file: `Other-${p.file}` }, tmp), true, `${p.slug}: the entry names another file`);
        assert.strictEqual(kit.needsPrint(p, { ...entry, source: "0".repeat(64) }, tmp), true, `${p.slug}: another fingerprint`);
        assert.strictEqual(kit.needsPrint(p, { ...entry, source: lastChanged(entry.source) }, tmp), true, `${p.slug}: a fingerprint that differs in its last character`);
        assert.strictEqual(kit.needsPrint(p, { ...entry, source: firstChanged(entry.source) }, tmp), true, `${p.slug}: a fingerprint that differs in its first character`);
        assert.strictEqual(kit.needsPrint(p, { ...entry, source: kit.fingerprint({ ...p, reviewed: !p.reviewed }) }, tmp), true, `${p.slug}: printed in the other state, preview or released`);
        // A page count that is not the pack's: the build puts the record right by printing.
        for (const pages of [entry.pages - 1, entry.pages + 1, 0]) assert.strictEqual(kit.needsPrint(p, { ...entry, pages }, tmp), true, `${p.slug}: ${pages} pages recorded`);
        // An entry with a part missing records nothing: it is never taken for a current one.
        for (const part of ["file", "pages", "bytes", "sha256", "source"]) {
          const { [part]: gone, ...rest } = entry;
          assert.strictEqual(kit.needsPrint(p, rest, tmp), true, `${p.slug}: an entry with no ${part}`);
        }
        // A recorded size that is not the PDF's, though the hash is: the size is compared too.
        for (const bytes of [entry.bytes - 1, entry.bytes + 1]) assert.strictEqual(kit.needsPrint(p, { ...entry, bytes }, tmp), true, `${p.slug}: ${bytes} bytes recorded`);
        // One byte either way: the PDF another Chromium prints is 105 bytes off.
        for (const size of [entry.bytes - 1, entry.bytes + 1, entry.bytes + 105, 0]) {
          fs.writeFileSync(pdf, Buffer.alloc(size));
          assert.strictEqual(kit.needsPrint(p, entry, tmp), true, `${p.slug}: a PDF of ${size} bytes, ${entry.bytes} recorded`);
        }
        // The recorded size and other bytes, which is what a PDF with one letter changed can be: one byte differs, the first or the last.
        for (const at of [0, entry.bytes - 1]) {
          const other = Buffer.from(blank);
          other[at] = 1;
          fs.writeFileSync(pdf, other);
          assert.strictEqual(kit.needsPrint(p, entry, tmp), true, `${p.slug}: a PDF of the recorded size whose byte ${at} differs`);
        }
        fs.writeFileSync(pdf, blank);
        // And a record of another PDF of that size.
        assert.strictEqual(kit.needsPrint(p, { ...entry, sha256: lastChanged(entry.sha256) }, tmp), true, `${p.slug}: a hash that differs in its last character`);
        assert.strictEqual(kit.needsPrint(p, { ...entry, sha256: firstChanged(entry.sha256) }, tmp), true, `${p.slug}: a hash that differs in its first character`);
        assert.strictEqual(kit.needsPrint(p, entry, tmp), false, `${p.slug}: current again`);
        fs.rmSync(pdf);
        assert.strictEqual(kit.needsPrint(p, entry, tmp), true, `${p.slug}: the PDF is gone`);
      }
      assert.deepStrictEqual(fs.readdirSync(tmp), [], "asking writes nothing");
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  });
  await test("the build itself, in a temporary folder with a stand-in for Chromium: a first build prints every pack, the next prints none and writes nothing, a pack that is behind is printed alone while the others keep their PDFs and their entries, a forced build prints all, and entries are found by slug", async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "stand-kids-build-"));
    const dir = path.join(tmp, "packs"), json = path.join(dir, "files.json");
    const pdf = p => path.join(dir, p.file);
    try {
      const chromium = standIn(), lines = [];
      const build = (options = {}) => kit.build({ dir, launch: chromium.launch, print: chromium.print, log: line => lines.push(line), ...options });
      const all = packs.map(p => p.slug), everything = [...packs.map(p => p.file), "files.json"].sort();
      const save = files => fs.writeFileSync(json, JSON.stringify({ files }, null, 2) + "\n");
      // A first build, where there is no folder yet: every pack, in order, in one browser, closed after; then the PDFs and the record, in the packs' order.
      await build();
      assert.deepStrictEqual(chromium.take(), { launched: 1, closed: 1, printed: all });
      assert.deepStrictEqual(fs.readdirSync(dir).sort(), everything);
      packs.forEach((p, i) => assert.strictEqual(fs.readFileSync(pdf(p), "utf8"), `${p.file}, print ${i + 1}`));
      assert.strictEqual(fs.readFileSync(json, "utf8"), JSON.stringify({ files: packs.map(p => recordOf(p, dir)) }, null, 2) + "\n");
      assert.deepStrictEqual(lines.splice(0), packs.map(p => `Wrote ${path.relative(ROOT, pdf(p))}: ${kit.buildHtml(p).pages} pages, 0 KB${p.reviewed ? "" : ", preview"} (song sheets at 12.5pt)`));
      // Again: nothing is behind, so no browser is started, nothing is printed and no file is written.
      age(dir);
      await build();
      assert.deepStrictEqual(chromium.take(), { launched: 0, closed: 0, printed: [] });
      assert.deepStrictEqual(written(dir), []);
      assert.deepStrictEqual(lines.splice(0), packs.map(p => `· ${p.title}: unchanged → ${path.relative(ROOT, pdf(p))}`));
      // One pack behind, each way it can be, for each pack in turn: that pack is printed, alone. The others' PDFs are not written,
      // and their entries are kept as they are, down to a note this build knows nothing of.
      const BEHIND = {
        "no entry, as for a new pack": (p, files) => files.filter(f => f.slug !== p.slug),
        "the record of its other state, as after a release": (p, files) => files.map(f => f.slug === p.slug ? { ...f, source: kit.fingerprint({ ...p, reviewed: !p.reviewed }) } : f),
        "a wrong page count in its record": (p, files) => files.map(f => f.slug === p.slug ? { ...f, pages: f.pages - 1 } : f),
        "no PDF": p => fs.rmSync(pdf(p)),
        "a PDF of the recorded size with other bytes": p => { const bytes = fs.readFileSync(pdf(p)); bytes[0] ^= 1; fs.writeFileSync(pdf(p), bytes); }
      };
      for (const p of packs) for (const [why, put] of Object.entries(BEHIND)) {
        const kept = kit.readFiles(json).map(f => f.slug === p.slug ? f : { ...f, note: `kept: ${p.slug}, ${why}` });
        save(put(p, kept) || kept);
        age(dir);
        await build();
        assert.deepStrictEqual(chromium.take(), { launched: 1, closed: 1, printed: [p.slug] }, `${p.slug}, ${why}`);
        assert.deepStrictEqual(written(dir), [p.file, "files.json"].sort(), `${p.slug}, ${why}`);
        assert.deepStrictEqual(kit.readFiles(json), packs.map(q => q.slug === p.slug ? recordOf(q, dir) : kept.find(f => f.slug === q.slug)), `${p.slug}, ${why}`);
        assert.strictEqual(lines.splice(0).filter(l => l.startsWith("Wrote ")).length, 1, `${p.slug}, ${why}`);
      }
      // Forced: every pack again, though none is behind.
      age(dir);
      await build({ force: true });
      assert.deepStrictEqual(chromium.take(), { launched: 1, closed: 1, printed: all });
      assert.deepStrictEqual(written(dir), everything);
      assert.deepStrictEqual(kit.readFiles(json), packs.map(p => recordOf(p, dir)));
      // An entry is found by its slug, not by its place, and the record is written in the packs' own order:
      // a list turned round, with an entry for a pack that is no more, prints nothing and is put in order.
      save([{ slug: "ordinary-time", file: "Ordinary-Time-Pack.pdf", pages: 1, bytes: 1, sha256: "0", source: "0" }, ...kit.readFiles(json).reverse()]);
      age(dir);
      await build();
      assert.deepStrictEqual(chromium.take(), { launched: 0, closed: 0, printed: [] });
      assert.deepStrictEqual(written(dir), ["files.json"]);
      assert.deepStrictEqual(kit.readFiles(json), packs.map(p => recordOf(p, dir)));
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  });
  await test("a pack that fails to print leaves nothing written: no folder where there was none, and where every pack is current no PDF, not even of the packs that printed before the one that failed, and no files.json; the browser is closed; and where a PDF cannot be written the record is left as it was", async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "stand-kids-build-"));
    const dir = path.join(tmp, "packs");
    try {
      const chromium = standIn();
      const build = (options = {}) => kit.build({ dir, launch: chromium.launch, print: chromium.print, log: () => {}, ...options });
      // A printer that fails on one pack, as when a page of it runs off.
      const failsOn = p => async (browser, pack) => { if (pack === p) throw new Error(`${p.file} runs off the page`); return chromium.print(browser, pack); };
      const before = p => packs.slice(0, packs.indexOf(p)).map(q => q.slug);
      // A first build whose second pack fails: the first pack had printed, and there is still no folder.
      await assert.rejects(build({ print: failsOn(packs[1]) }), { message: `${packs[1].file} runs off the page` });
      assert.deepStrictEqual(chromium.take(), { launched: 1, closed: 1, printed: before(packs[1]) });
      assert.ok(!fs.existsSync(dir), "a first build that failed left a folder");
      // Every pack current, then forced with each pack failing in turn: the folder stays byte for byte as it was, and no file in it is written.
      await build();
      chromium.take();
      const state = () => fs.readdirSync(dir).sort().map(f => [f, fs.readFileSync(path.join(dir, f), "utf8")]);
      const was = state();
      for (const p of packs) {
        age(dir);
        await assert.rejects(build({ force: true, print: failsOn(p) }), { message: `${p.file} runs off the page` }, p.slug);
        assert.deepStrictEqual(chromium.take(), { launched: 1, closed: 1, printed: before(p) }, p.slug);
        assert.deepStrictEqual(written(dir), [], `${p.slug}: something was written before the build failed`);
        assert.deepStrictEqual(state(), was, p.slug);
      }
      // Chromium not starting at all: the same.
      age(dir);
      await assert.rejects(build({ force: true, launch: async () => { throw new Error("no Chromium here"); } }), { message: "no Chromium here" });
      assert.deepStrictEqual(chromium.take(), { launched: 0, closed: 0, printed: [] });
      assert.deepStrictEqual([written(dir), state()], [[], was]);
      // So the folder is still current: a plain build after all that prints nothing.
      await build();
      assert.deepStrictEqual(chromium.take(), { launched: 0, closed: 0, printed: [] });
      assert.deepStrictEqual(written(dir), []);
      // A PDF that cannot be written, here because a folder has its name: the record is written last, so it is not written at all.
      // It stays behind the pack, and the next build prints the pack again.
      const last = packs[packs.length - 1], json = path.join(dir, "files.json"), record = fs.readFileSync(json, "utf8");
      fs.rmSync(path.join(dir, last.file));
      fs.mkdirSync(path.join(dir, last.file));
      age(dir);
      await assert.rejects(build());
      assert.deepStrictEqual(chromium.take(), { launched: 1, closed: 1, printed: [last.slug] });
      assert.deepStrictEqual([written(dir), fs.readFileSync(json, "utf8")], [[], record]);
      fs.rmdirSync(path.join(dir, last.file));
      await build();
      assert.deepStrictEqual(chromium.take(), { launched: 1, closed: 1, printed: [last.slug] });
      assert.deepStrictEqual(kit.readFiles(json), packs.map(p => recordOf(p, dir)));
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  });
  await test("a files.json that cannot be read stops a plain build before it prints, and whoever else reads it, by name and with the way out; a forced build prints every pack and writes it again", async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "stand-kids-build-"));
    const dir = path.join(tmp, "packs"), json = path.join(dir, "files.json");
    try {
      const chromium = standIn();
      const build = (options = {}) => kit.build({ dir, launch: chromium.launch, print: chromium.print, log: () => {}, ...options });
      // No file at all is an empty list: that is the first build.
      assert.deepStrictEqual(kit.readFiles(json), []);
      await build();
      chromium.take();
      const good = fs.readFileSync(json, "utf8");
      // What a merge leaves when two branches printed the same pack, half a file, an empty one, and JSON that is not the list.
      const conflict = good.replace(/^( +"bytes": \d+,\n)/m, "<<<<<<< HEAD\n$1=======\n      \"bytes\": 1,\n>>>>>>> other\n");
      assert.ok(conflict.includes("<<<<<<< HEAD") && conflict.includes(">>>>>>> other"));
      const UNREADABLE = { "a merge's conflict markers": conflict, "half a file": good.slice(0, good.length >> 1), "an empty file": "", "no list": "{}\n", "null": "null\n", "a list of something else": "{\"files\":[null]}\n" };
      const named = e => e.message.startsWith(`${path.relative(ROOT, json)} cannot be read (`) && e.message.endsWith("): mend it, or write it again with npm run build:kids-pack -- --force");
      for (const [why, text] of Object.entries(UNREADABLE)) {
        fs.writeFileSync(json, text);
        age(dir);
        assert.throws(() => kit.readFiles(json), named, why);
        await assert.rejects(build(), named, why);
        assert.deepStrictEqual(chromium.take(), { launched: 0, closed: 0, printed: [] }, why);
        assert.deepStrictEqual([written(dir), fs.readFileSync(json, "utf8")], [[], text], why);
        await build({ force: true });
        assert.deepStrictEqual(chromium.take(), { launched: 1, closed: 1, printed: packs.map(p => p.slug) }, why);
        assert.deepStrictEqual(kit.readFiles(json), packs.map(p => recordOf(p, dir)), why);
      }
      // The real one is named as the README names it.
      assert.strictEqual(path.relative(ROOT, path.join(kit.DIR, "files.json")).split(path.sep).join("/"), "kids/packs/files.json");
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  });
  await test("the command line: --force forces, after npm's -- or kept by npm itself, a plain run forces nothing, and an argument the script does not know stops it before it builds; and the script as npm starts it, misspelt, plain and forced", async () => {
    const ran = [];
    const run = async options => { ran.push(options); return "built"; };
    assert.strictEqual(await kit.main([], {}, run), "built");
    await kit.main(["--force"], {}, run);
    // npm run build:kids-pack --force, without the --: npm keeps the flag for itself and sets npm_config_force for the script.
    await kit.main([], { npm_config_force: "true" }, run);
    await kit.main(["--force"], { npm_config_force: "true" }, run);
    await kit.main([], { npm_config_force: "false" }, run);
    await kit.main([], { npm_config_force: "" }, run);
    assert.deepStrictEqual(ran.splice(0), [{ force: false }, { force: true }, { force: true }, { force: true }, { force: false }, { force: false }]);
    const refusal = unknown => ({ message: `build-kids-pack does not know ${unknown}: its one option is --force, as in npm run build:kids-pack -- --force` });
    for (const argv of [["--froce"], ["-f"], ["force"], ["--force=true"], ["--Force"], ["--force", "--froce"], ["--froce", "--force"]]) {
      await assert.rejects(kit.main(argv, {}, run), refusal(argv.filter(arg => arg !== "--force").join(" ")), JSON.stringify(argv));
      await assert.rejects(kit.main(argv, { npm_config_force: "true" }, run), refusal(argv.filter(arg => arg !== "--force").join(" ")), JSON.stringify(argv));
    }
    assert.deepStrictEqual(ran, [], "a build was started with an argument the script does not know");
    // The script itself, as npm starts it. It is given a Chromium that is not there, so it can print nothing: what it does without one is what is asked.
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "stand-kids-script-"));
    const env = { ...process.env, TMPDIR: tmp, CHROMIUM_PATH: path.join(tmp, "no-chromium-here") };
    delete env.npm_config_force;
    const script = (args, more = {}) => {
      const { status, stdout, stderr } = spawnSync(process.execPath, [path.join(ROOT, "scripts", "build-kids-pack.js"), ...args], { cwd: ROOT, env: { ...env, ...more }, encoding: "utf8" });
      return { status, stdout, stderr };
    };
    const state = () => fs.readdirSync(kit.DIR).sort().map(f => [f, fs.statSync(path.join(kit.DIR, f)).mtimeMs, sha256(fs.readFileSync(path.join(kit.DIR, f)))]);
    const was = state();
    try {
      // npm run build:kids-pack -- --froce: it stops with status 1 before it builds, and says which argument and what to write instead.
      const typo = script(["--froce"]);
      assert.deepStrictEqual([typo.status, typo.stdout], [1, ""], typo.stderr);
      assert.ok(typo.stderr.includes(refusal("--froce").message), typo.stderr);
      // npm run build:kids-pack, with every pack current: a line for each, and no Chromium looked for.
      const plain = script([]);
      assert.deepStrictEqual([plain.status, plain.stdout], [0, packs.map(p => `· ${p.title}: unchanged → ${path.join("kids", "packs", p.file)}\n`).join("")],
        `a plain run did not leave every pack as it is. If a pack's words have changed, run npm run build:kids-pack.\n${plain.stderr}`);
      // npm run build:kids-pack --force: it goes for the Chromium it is given, and stops with status 1 when that is not there.
      const forced = script([], { npm_config_force: "true" });
      assert.deepStrictEqual([forced.status, forced.stdout], [1, ""], forced.stderr);
      assert.ok(forced.stderr.includes(env.CHROMIUM_PATH), forced.stderr);
      assert.deepStrictEqual(state(), was, "the script wrote in kids/packs");
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  });
  await test("printing a pack measures it as wide as it prints, asks for Letter paper, the backgrounds and the tags, hands the PDF back with a bookmark for each page and writes nothing, and refuses a page that runs over and a PDF of another page count", async () => {
    // A pack under a file name of its own, so that a print that did write would leave a new file, and not write over a pack's PDF.
    const p = { ...packs[0], file: "Stand-In-Pack.pdf" }, { pages } = kit.buildHtml(p);
    const blank = async n => { const doc = await PDFDocument.create(); for (let i = 0; i < n; i++) doc.addPage(); return Buffer.from(await doc.save()); };
    // A stand-in for the browser: `over` is what measuring the pages finds (the page, how far it runs over, a song sheet's type size), and `bytes` the PDF.
    let closed = 0, asked, measured;
    const browser = (over, bytes) => ({ newPage: async ({ viewport }) => (measured = viewport.width, { route() {}, emulateMedia() {}, setContent() {}, evaluate: async () => over, pdf: async options => { asked = options; return bytes; }, close() { closed++; } }) });
    const good = await blank(pages), was = fs.readdirSync(kit.DIR).sort();
    try {
      const { bytes, ...rest } = await kit.print(browser([[1, 0, ""], [4, 0, "12.5pt"]], good), p);
      assert.deepStrictEqual(rest, { pages, source: kit.fingerprint(p), sheets: ["12.5pt"] });
      // The paper less its two margins, which leave room for a letter that reaches past the text: a song's type is fitted to the lines it will print with.
      assert.strictEqual(measured, Math.round(96 * (8.5 - 2 * 0.6)) + 2 * sheets.ROOM);
      // Chromium's own outline is not asked for: it is the headings, each verse and chorus among them.
      assert.deepStrictEqual(asked, { format: "Letter", printBackground: true, preferCSSPageSize: true, tagged: true });
      assert.deepStrictEqual(sheets.outlineOf(await PDFDocument.load(bytes)), kit.buildHtml(p).bookmarks.map((title, i) => ({ title, page: i + 1 })));
      assert.deepStrictEqual(fs.readdirSync(kit.DIR).sort(), was, "print() wrote the PDF itself: the build writes it, once every pack has printed");
      await assert.rejects(kit.print(browser([[8, 0, ""], [9, 429, ""], [12, 3, "8.5pt"]], good), p), { message: `${p.file} runs off the page: page 9 by 429px, page 12 by 3px` });
      await assert.rejects(kit.print(browser([], await blank(pages - 1)), p), { message: `${p.file}: expected ${pages} pages, got ${pages - 1}` });
      assert.strictEqual(closed, 3, "a page was left open");
    } finally { fs.rmSync(path.join(kit.DIR, p.file), { force: true }); }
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
    const rule = ".color.day h2 text{stroke:var(--ink)}";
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
  await test("no list of supplies and no idea for home says a word, or a few, twice in a row, and no idea begins with its label's verb again, in another form", () => {
    // Punctuation between the two changes nothing: “blue paper, paper”, and “Sing.” before “Sing a carol”. Two things that rightly meet so, such as green paper and paper cups, go in another order.
    assert.deepStrictEqual(["blue paper, paper, tape", "Sing. Sing a carol", "A strip of blue paper, blue paper", "protecting children. Children can tell", "tell a safe grown-up. Grown-up friends listen", "Saints are holy. Holy people love God"].map(twice),
      ["paper, paper", "Sing. Sing", "blue paper, blue paper", "children. Children", "grown-up. Grown-up", "holy. Holy"]);
    for (const good of ["Paper, crayons, glue, yellow paper", "Paper strips, tape", "A pom-pom each, glue", "Holy, holy, holy! God is love", "¡Aleluya! ¡Aleluya!"]) assert.strictEqual(twice(good), "", good);
    // For each label, an idea that begins with its verb again, and one that begins with another word, however like it.
    for (const [lang, label, again, other] of [
      ["es", "Cantar.", "Canten un villancico", "Elijan un villancico"], ["es", "Cantar.", "¡Canten juntos!", "Cambien la letra"], ["es", "Orar.", "Oremos juntos", "Ordenen la mesa"], ["es", "Dar.", "Denle un abrazo a alguien", "Digan gracias"],
      ["es", "Dar.", "Darle algo a alguien", "De una canasta, saquen un nombre"], ["es", "Ayunar.", "Ayunen un día", "Ayuden a alguien"], ["es", "Acoger.", "Acojan a alguien", "Acompañen a alguien"], ["es", "Rezar.", "Recen juntos", "Recuerden a alguien"],
      ["es", "Practicar.", "Practiquen un canto", "Preparen un canto"], ["es", "Vencer.", "Venzan el mal con el bien", "Vengan a misa"], ["es", "Distinguir.", "Distingan el bien", "Digan la verdad"], ["es", "Reunirse.", "Reúnanse a la mesa", "Regalen una sonrisa"],
      ["en", "Give.", "Giving a toy away", "Put aside a toy"], ["en", "Fasting.", "Fast from one treat", "Choose one treat"], ["en", "Pray.", "Prayers at bedtime", "Practice a prayer"], ["en", "Care.", "Caring for a pet", "Carry a bag for someone"]
    ]) assert.deepStrictEqual([echoes([label, again], lang), echoes([label, other], lang)], [true, false], `${label} ${again} / ${other}`);
    for (const p of packs) {
      for (const l of p.lessons) assert.ok(l.make.need && !twice(l.make.need), `${p.slug}, ${l.slug}: ${l.make.need}`);
      for (const t of p.letters) {
        assert.strictEqual(t.list.length, 3, `${p.slug}, ${t.lang}: ${t.listTitle}`);
        for (const idea of t.list) assert.ok(!twice(idea.join(" ")) && !echoes(idea, t.lang), `${p.slug}, ${t.lang}: ${idea.join(" ")}`);
      }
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
    assert.deepStrictEqual(packs.filter(p => !p.reviewed).map(p => p.slug), PREVIEWS, releaseHelp());
  });
  await test("the site links to a pack exactly when it has been reviewed", () => {
    for (const p of packs) {
      for (const page of PAGES) assert.strictEqual(read(page).includes(`/kids/packs/${p.file}`), p.reviewed, `${page}, ${p.file}: run npm run build:seo`);
      assert.ok(packLink({ ...p, reviewed: true }).includes(`href="/kids/packs/${p.file}"`));
      assert.strictEqual(packLink({ ...p, reviewed: false }), "");
    }
  });
  await test("the page build stops, before it writes a kids page, when files.json is behind a released pack: a preview, a released pack behind and a released pack current, for every pack", () => {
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
      const own = [];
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
        // Released, with files.json behind: the build stops, names the pack and the command, and has written nothing under its folder.
        const stops = (why, options) => {
          const dir = out();
          assert.throws(() => buildPages({ SITE_URL: site, out: dir, ...options }),
            { message: `kids/packs/files.json is behind ${p.file}: run npm run build:kids-pack` }, `${p.slug}, ${why}`);
          assert.deepStrictEqual(fs.readdirSync(dir), [], `${p.slug}, ${why}: the build wrote something before it stopped`);
        };
        const reword = pack => ({ ...pack, lessons: pack.lessons.map((l, i) => i ? l : { ...l, pray: `${l.pray} Amen.` }) });
        const reworded = reword(released);
        assert.notStrictEqual(kit.fingerprint(preview), kit.fingerprint(released), p.slug);
        assert.notStrictEqual(kit.fingerprint(reworded), kit.fingerprint(released), p.slug);
        // No entry, a record that is still the preview's, words changed since the record was made, or a fingerprint one character off.
        stops("no entry", { packs: list(released), files: others });
        stops("the record is still the preview's", { packs: list(released), files: [...others, { ...entry, source: kit.fingerprint(preview) }] });
        stops("the words changed after the record was made", { packs: list(reworded), files: [...others, { ...entry, source: kit.fingerprint(released) }] });
        stops("a fingerprint that differs in its last character", { packs: list(released), files: [...others, { ...entry, source: lastChanged(kit.fingerprint(released)) }] });
        stops("an entry with no fingerprint", { packs: list(released), files: [...others, { ...entry, source: undefined }] });
        // An empty list, which is what the build reads when files.json is missing. This pack is the only one released, so it is the one named.
        stops("an empty list of files", { packs: packs.map(q => q.slug === p.slug ? released : { ...q, reviewed: false }), files: [] });
        // A pack released today, by the two ways in that npm run build:seo itself uses: the builder's own list of packs, and files.json as the builder reads it.
        // Each is tried with the other given, and into a temporary folder. Both left to the builder at once, writing into the site itself, is the one call
        // npm run build:seo makes, and no test here can make it behind: that would take a copy of the whole site.
        if (p.reviewed) {
          stops("the builder's own list of packs, with its entry missing", { files: others });
          stops("files.json as the builder reads it, with the words changed", { packs: list(reword(p)) });
          own.push(p.slug);
        }
        // Released and current: built, and both pages link it.
        const dir = out();
        buildPages({ SITE_URL: site, packs: list(released), files: [...others, { ...entry, source: kit.fingerprint(released) }], out: dir });
        for (const page of PAGES) assert.ok(written(dir)[page].includes(`href="/kids/packs/${p.file}" download`), `${p.slug}, released, is not linked from ${page}`);
      }
      assert.deepStrictEqual(own, RELEASED, "the builder's own list and its own files.json are tried for every pack released today");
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
  fs.mkdirSync(kit.DIR, { recursive: true });
  for (const [file, bytes] of packsNow) {
    if (fs.existsSync(file) && fs.readFileSync(file).equals(bytes)) continue;
    fs.writeFileSync(file, bytes);
    failed++;
    console.error(`✗ a test changed ${path.relative(ROOT, file)}, which has been put back`);
  }
  for (const file of fs.readdirSync(kit.DIR).map(f => path.join(kit.DIR, f))) {
    if (packsNow.some(([was]) => was === file)) continue;
    failed++;
    console.error(`✗ a test left ${path.relative(ROOT, file)} behind: delete it`);
  }
  if (failed) { console.error(`${failed} failed`); process.exit(1); }
})();
