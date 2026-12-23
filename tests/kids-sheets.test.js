// The printed song sheets as published in kids/sheets/ (scripts/build-kids-sheets.js):
// a leader's sheet and a choir edition for each song, and the song planner.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { PDFDocument, PDFDict, PDFName } = require("pdf-lib");
const kit = require("../scripts/build-kids-sheets.js");
const pack = require("../scripts/build-kids-pack.js");

const ROOT = path.join(__dirname, "..");
const read = rel => fs.readFileSync(path.join(ROOT, rel), "utf8");
const { songs } = JSON.parse(read("kids/songs.json"));
const { esc } = kit;
let failed = 0;
async function test(name, fn) {
  try { await fn(); console.log(`✓ ${name}`); } catch (e) { failed++; console.error(`✗ ${name}\n  ${e.message}`); }
}
const REBUILD = "run npm run build:kids-sheets";
const sources = kit.sources();
const files = kit.readFiles();
const of = kind => sources.filter(s => s.kind === kind);
const entry = file => files.find(f => f.file === file);
const isRefrain = h => /^(Chorus|Refrain)/.test(h);
// The sung lines of each chorus or refrain in a choir sheet, as printed.
const refrains = html => [...html.matchAll(/<section class="blk again[^"]*"[^>]*>(.*?)<\/section>/gs)]
  .map(m => [...m[1].matchAll(/<span class="t">(.*?)<\/span>/g)].map(x => x[1]));

// The name of every font a PDF draws with, read from the file itself.
async function fontsIn(file) {
  const doc = await PDFDocument.load(fs.readFileSync(file));
  const names = new Set();
  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFDict) || obj.lookup(PDFName.of("Type")) !== PDFName.of("Font")) continue;
    const descriptor = obj.lookup(PDFName.of("FontDescriptor"));
    const name = obj.lookup(PDFName.of("BaseFont")) || (descriptor instanceof PDFDict && descriptor.lookup(PDFName.of("FontName"))) || obj.lookup(PDFName.of("Subtype"));
    names.add(String(name).replace(/^\/(?:[A-Z]{6}\+)?/, ""));
  }
  return [...names].sort();
}
// The directions the choir edition leaves out, each decided by hand: a
// heading's note or a bracketed direction that is about the body or a prop,
// not the voice. A new one in kids/songs.json has to be added to one side.
const MOTION_NOTES = ["walk in a circle holding hands", "walking slowly like camels", "stand tall and strong", "crouch low, then rise slowly",
  "start crouched low, like seeds", "start crouched and rise slowly", "the sign of the cross", "walk slowly, like a procession",
  "gently flap arms like wings", "marching in place", "march slowly, like a royal parade"];
const MOTION_BRACKETS = ["holds up a purple card", "white card", "green card", "red card", "flex arms", "hands out", "pretend to juggle",
  "turns the lights down", "turns the lights back up"];
// A Big Finish that names the chorus or refrain without having it sung again there.
const FINISH_NAMES_ONLY = ["holy-saturday", "all-saints"];

(async () => {
  await test("every song has a leader's sheet and a choir edition, and there is one planner", () => {
    assert.strictEqual(songs.length, 33);
    assert.deepStrictEqual(of("sheet").map(s => s.file), songs.map(g => `${g.slug}.pdf`));
    assert.deepStrictEqual(of("choir").map(s => s.file), songs.map(g => `choir/${g.slug}.pdf`));
    assert.deepStrictEqual(of("planner").map(s => s.file), [kit.PLANNER_FILE]);
    assert.deepStrictEqual(files.map(f => f.file), sources.map(s => s.file), REBUILD);
  });
  await test("every PDF is current with the words, the layout and the type it was printed from", () => {
    const stale = sources.filter(s => (entry(s.file) || {}).source !== kit.fingerprint(s.html)).map(s => s.file);
    assert.deepStrictEqual(stale, [], REBUILD);
  });
  await test("every PDF has the recorded size and page count, and no other PDF sits beside them", async () => {
    for (const f of files) {
      const bytes = fs.readFileSync(path.join(kit.DIR, f.file));
      assert.strictEqual(bytes.length, f.bytes, `${f.file}: ${REBUILD}`);
      assert.strictEqual((await PDFDocument.load(bytes)).getPageCount(), f.pages, f.file);
    }
    const onDisk = [...fs.readdirSync(kit.DIR), ...fs.readdirSync(path.join(kit.DIR, "choir")).map(f => `choir/${f}`)].filter(f => f.endsWith(".pdf")).sort();
    assert.deepStrictEqual(onDisk, files.map(f => f.file).sort());
  });
  await test("the type is never smaller than each kind allows, and nothing runs past two pages", () => {
    for (const f of files) {
      assert.ok(f.pages >= 1 && f.pages <= 2, `${f.file}: ${f.pages} pages`);
      if (f.kind === "sheet") assert.ok(f.type >= 9.5, `${f.file}: ${f.type}pt`);
      if (f.kind === "choir") assert.ok(f.type >= 12, `${f.file}: ${f.type}pt`);
    }
  });
  await test("every sheet is set in the embedded type under its own names, never a bare Sans or Serif", () => {
    for (const s of [...sources, { file: "the season pack", html: pack.buildHtml().html }]) {
      const families = [...s.html.matchAll(/font-family:\s*([^;}]+)/g)].map(m => m[1].trim());
      assert.ok(families.length > 5, s.file);
      for (const f of families) assert.ok(/^"Sheet (Sans|Serif)"(,(sans-serif|serif))?$/.test(f), `${s.file}: font-family:${f}`);
      for (const face of ["Sheet Sans", "Sheet Serif"]) assert.ok(s.html.includes(`@font-face{font-family:"${face}";`), `${s.file}: ${face} is not embedded`);
      assert.ok(!/font:[^;}]*\b(Helvetica|Arial)\b/.test(s.html), `${s.file}: a system font`);
    }
  });
  await test("every PDF, the season pack too, draws with the embedded type alone", async () => {
    const all = [...files.map(f => path.join(kit.DIR, f.file)), ...pack.readFiles().map(f => path.join(pack.DIR, f.file))];
    assert.strictEqual(all.length, 68);
    for (const file of all) {
      const fonts = await fontsIn(file);
      assert.ok(fonts.length > 0, file);
      for (const f of fonts) assert.ok(/^Source(Sans3|Serif4)-/.test(f), `${path.relative(ROOT, file)}: drawn with ${f}`);
    }
  });
  await test("the choir edition keeps a direction about the voice and drops one about the body", () => {
    const notes = new Set(), brackets = new Set();
    for (const g of songs) {
      const html = of("choir").find(s => s.slug === g.slug).html;
      const body = html.slice(html.indexOf("<body"));
      for (const b of g.sheet.filter(x => !/^Narrator/.test(x.h))) {
        const note = (/\((.*)\)\s*$/.exec(b.h) || [, ""])[1].replace(/^ALL\b,?\s*/i, "");
        if (note) {
          notes.add(note);
          assert.strictEqual(body.includes(`<i>${esc(note)}</i>`), !MOTION_NOTES.includes(note), `${g.slug}: the heading note "${note}"`);
          assert.strictEqual(kit.SINGING.test(note), !MOTION_NOTES.includes(note), `"${note}": decide whether it is about the voice`);
        }
        for (const r of b.rows) for (const [, d] of (r.t || "").matchAll(/\[([^\]]+)\]/g)) {
          brackets.add(d);
          assert.strictEqual(body.includes(`[${esc(d)}]`), !MOTION_BRACKETS.includes(d), `${g.slug}: the direction [${d}]`);
          assert.strictEqual(kit.SINGING.test(d), !MOTION_BRACKETS.includes(d), `[${d}]: decide whether it is about the voice`);
        }
      }
      assert.ok(!/<span class="t">\s|\s<\/span>|<p class="tell">\s/.test(body), `${g.slug}: a stray space where a direction was`);
    }
    for (const n of MOTION_NOTES) assert.ok(notes.has(n), `"${n}" is no longer in kids/songs.json`);
    for (const d of MOTION_BRACKETS) assert.ok(brackets.has(d), `[${d}] is no longer in kids/songs.json`);
    assert.ok(notes.size > MOTION_NOTES.length && brackets.size > MOTION_BRACKETS.length);
  });
  await test("the choir edition gives the chorus again in the Big Finish for the songs listed, and only those", () => {
    for (const g of songs) {
      const html = of("choir").find(s => s.slug === g.slug).html;
      const finish = g.sheet.find(b => /^Big Finish/.test(b.h));
      const names = finish.rows.some(r => /\b(chorus|refrain)\b/i.test(r.t));
      const listed = kit.FINISH_REFRAIN.has(g.slug);
      assert.strictEqual((html.match(/<div class="words"/g) || []).length, listed ? 1 : 0, g.slug);
      if (listed) assert.ok(names, `${g.slug}: its Big Finish does not name a chorus or refrain`);
      else assert.strictEqual(names, FINISH_NAMES_ONLY.includes(g.slug), `${g.slug}: decide whether its Big Finish sings the chorus again`);
      if (!listed) continue;
      const last = g.sheet.filter(b => isRefrain(b.h) && b.rows.length).pop();
      const printed = [...html.split('<div class="words"')[1].split("</section>")[0].matchAll(/<span class="t">(.*?)<\/span>/g)].map(m => m[1]);
      assert.deepStrictEqual(printed, last.rows.map(r => esc(r.t)), g.slug);
    }
    assert.strictEqual(kit.FINISH_REFRAIN.size, 21);
  });
  await test("the choir edition has the words without the motions, the lesson cards or the narrator", () => {
    for (const g of songs) {
      const html = of("choir").find(s => s.slug === g.slug).html;
      const body = html.slice(html.indexOf("<body"));
      assert.ok(!body.includes('class="m"'), g.slug);
      for (const gone of ["Today we learned", "Try this today", "with the same motions"]) assert.ok(!body.includes(gone), `${g.slug}: ${gone}`);
      // Everything the sheet keeps, to tell a motion from words that happen to match it.
      const rows = g.sheet.filter(b => !/^Narrator/.test(b.h)).flatMap(b => b.rows);
      const kept = [g.title, g.tune, ...g.sheet.map(b => b.h), ...rows.map(r => r.t || r.m)].join("\n");
      for (const r of rows) {
        // A direction typed into a line, "[whispers]", is set apart from its words.
        if (r.t) assert.ok(esc(r.t).split(/\[[^\]]+\]/).every(part => body.includes(part.trim())), `${g.slug}: the line "${r.t}" is missing`);
        if (r.t && r.m && !kept.includes(r.m)) assert.ok(!body.includes(esc(r.m)), `${g.slug}: the motion "${r.m}" is printed`);
      }
      for (const b of g.sheet.filter(x => /^Narrator/.test(x.h))) for (const r of b.rows) if (!kept.includes(r.t)) assert.ok(!body.includes(esc(r.t)), `${g.slug}: the narrator's line is printed`);
    }
  });
  await test("the choir edition writes every chorus and refrain out in full, each time it comes back", () => {
    let again = 0;
    for (const g of songs) {
      const want = [];
      const last = {};
      for (const b of g.sheet.filter(x => isRefrain(x.h))) {
        const kind = b.h.replace(/\s*\(.*$/, "");
        if (b.rows.length) last[kind] = b.rows; else again++;
        want.push(last[kind].map(r => esc(r.t)));
      }
      const got = refrains(of("choir").find(s => s.slug === g.slug).html);
      assert.deepStrictEqual(got, want, g.slug);
      for (const lines of got) assert.ok(lines.length > 0, g.slug);
    }
    assert.ok(again > 30, "the songs repeat their choruses");
  });
  await test("the choir edition names the song, its day, its tune and its length", () => {
    for (const g of songs) {
      const html = of("choir").find(s => s.slug === g.slug).html;
      for (const part of [`Song ${g.n}`, esc(g.season), esc(g.date), `<h1>${esc(g.title)}</h1>`, `Tune: <strong>${esc(g.tune)}</strong>`,
        `${Math.floor(g.duration / 60)}:${String(Math.round(g.duration % 60)).padStart(2, "0")}`, `${kit.SITE}/kids`, "counter(page)"]) assert.ok(html.includes(part), `${g.slug}: ${part}`);
    }
  });
  await test("the planner lists all 33 songs in church-year order, with what the data holds and no more", () => {
    const html = of("planner")[0].html;
    assert.deepStrictEqual([...html.matchAll(/<tr data-song="([^"]+)"/g)].map(m => m[1]), songs.map(g => g.slug));
    for (const g of songs) {
      const row = html.slice(html.indexOf(`<tr data-song="${g.slug}"`)).split("</tr>")[0];
      for (const part of [`>${g.n}<`, esc(g.title), esc(g.date), esc(g.tune), esc(g.lesson)]) assert.ok(row.includes(part), `${g.slug}: ${part}`);
    }
    assert.deepStrictEqual([...html.matchAll(/<th scope="col">([^<]*)<\/th>/g)].map(m => m[1]), ["", "Song", "Day", "Tune", "Length", "What it teaches"]);
    assert.ok(!/\b(key of|tempo|bpm|vocal range)\b/i.test(html.slice(html.indexOf("<body"))));
    assert.ok(html.includes("How to use this:") && html.includes(`${kit.SITE}/kids/songs`));
    assert.ok(html.includes("size:11in 8.5in"));
  });
  await test("the planner's dates for the days that move are counted from Easter, and labelled with their year", () => {
    assert.strictEqual(kit.PLANNER_YEAR, 2027);
    const day = slug => kit.movedDate(songs.find(g => g.slug === slug));
    const iso = d => d.toISOString().slice(0, 10);
    assert.deepStrictEqual(["ash-wednesday", "palm-sunday", "holy-thursday", "good-friday", "holy-saturday", "easter-sunday", "divine-mercy-sunday", "ascension", "pentecost", "trinity-sunday", "corpus-christi"].map(s => iso(day(s))),
      ["2027-02-10", "2027-03-21", "2027-03-25", "2027-03-26", "2027-03-27", "2027-03-28", "2027-04-04", "2027-05-06", "2027-05-16", "2027-05-23", "2027-05-27"]);
    assert.strictEqual(iso(day("easter-sunday")), iso(pack.easter(2027)));
    // Wednesday; Sunday; Thursday, Friday, Saturday; then Sundays, but for the two Thursdays.
    assert.deepStrictEqual(["ash-wednesday", "palm-sunday", "holy-thursday", "good-friday", "holy-saturday", "ascension", "pentecost", "corpus-christi"].map(s => day(s).getUTCDay()), [3, 0, 4, 5, 6, 4, 0, 4]);
    // A day with a date of its own is left as the data words it.
    for (const slug of ["christmas", "st-patrick", "st-joseph", "holy-family", "christ-the-king"]) assert.strictEqual(day(slug), null, slug);
    const html = of("planner")[0].html;
    assert.strictEqual((html.match(/<small>2027: /g) || []).length, 11);
    assert.ok(html.includes("<small>2027: February 10</small>") && html.includes("Dates marked 2027"));
  });
  await test("each song page links both editions, and the grown-ups page links the planner", () => {
    for (const g of songs) {
      const page = read(`kids/songs/${g.slug}.html`);
      // The two files share a name, so the choir edition is saved under one of its own.
      for (const link of [`href="/kids/sheets/${g.slug}.pdf" download>`, `href="/kids/sheets/choir/${g.slug}.pdf" download="${g.slug}-choir-edition.pdf">`]) assert.ok(page.includes(link), `${g.slug}: ${link} (run npm run build:seo)`);
    }
    const grown = read("kids/for-grown-ups.html");
    assert.ok(grown.includes(`href="/kids/sheets/${kit.PLANNER_FILE}" download`), "run npm run build:seo");
    assert.ok(grown.includes("For music directors and choirs"));
  });
  if (failed) { console.error(`${failed} failed`); process.exit(1); }
})();
