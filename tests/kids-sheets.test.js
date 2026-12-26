// The printed song sheets as published in kids/sheets/ (scripts/build-kids-sheets.js):
// a leader's sheet and a choir edition for each song, the song planner, the
// flyer for families (scripts/build-kids-flyer.js), the bulletin insert
// (scripts/build-kids-insert.js), and the choir book that gathers every choir
// edition into one file.
const assert = require("assert");
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");
const vm = require("vm");
const { PDFDocument, PDFDict, PDFName, decodePDFRawStream } = require("pdf-lib");
const kit = require("../scripts/build-kids-sheets.js");
const flyer = require("../scripts/build-kids-flyer.js");
const insert = require("../scripts/build-kids-insert.js");
const { runs, SEASONS } = require("../scripts/build-kids-pages.js");
const pack = require("../scripts/build-kids-pack.js");
const { twice } = require("./repeats.js");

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

// WCAG relative luminance and contrast of two "#rrggbb" colors.
const luminance = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };

(async () => {
  await test("every song has a leader's sheet and a choir edition, and there is one planner, one flyer and one bulletin insert", () => {
    assert.strictEqual(songs.length, 33);
    assert.deepStrictEqual(of("sheet").map(s => s.file), songs.map(g => `${g.slug}.pdf`));
    assert.deepStrictEqual(of("choir").map(s => s.file), songs.map(g => `choir/${g.slug}.pdf`));
    assert.deepStrictEqual(of("planner").map(s => s.file), [kit.PLANNER_FILE]);
    assert.deepStrictEqual(of("flyer").map(s => s.file), [kit.FLYER_FILE]);
    assert.deepStrictEqual(of("insert").map(s => s.file), [kit.INSERT_FILE]);
    assert.deepStrictEqual(files.map(f => f.file), [...sources.map(s => s.file), kit.BOOK_FILE], REBUILD);
  });
  await test("every PDF is current with the words, the layout and the type it was printed from", () => {
    const stale = sources.filter(s => (entry(s.file) || {}).source !== kit.fingerprint(s.html)).map(s => s.file);
    assert.deepStrictEqual(stale, [], REBUILD);
    // The choir book is printed from the choir sheets as they were fitted: their words, type sizes and pages.
    assert.strictEqual(entry(kit.BOOK_FILE).source, kit.bookSource(files).source, `${kit.BOOK_FILE}: ${REBUILD}`);
  });
  await test("the build, in a temporary copy with a stand-in for Chromium: on this tree it prints and writes nothing; what is behind is printed alone and recorded, the choir book from the sizes now fitted; a build that stops leaves all as it was; and a record that cannot be read is written again by a forced build", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "kids-sheets-")), json = path.join(dir, "files.json"), at = f => path.join(dir, f);
    try {
      fs.cpSync(kit.DIR, dir, { recursive: true });
      let made = [], n = 0;
      const record = () => JSON.parse(fs.readFileSync(json, "utf8")).files, of = f => record().find(x => x.file === f);
      const state = () => files.map(f => kit.fingerprint(fs.readFileSync(at(f.file)))).join() + fs.readFileSync(json, "utf8");
      const page = { route: async () => {}, emulateMedia: async () => {} }, launch = async () => ({ newPage: async () => page, close: async () => {} });
      const print = async (p, s) => { made.push(s.file); return { bytes: Buffer.from(`${s.file}, print ${++n}`), pages: 1, type: 12 }; };
      const bind = async (p, list) => { made.push(kit.BOOK_FILE); return { bytes: Buffer.from(`the book, print ${++n}, ${list.filter(f => f.kind === "choir").map(f => f.type).join()}`), pages: 35, type: 10 }; };
      const run = async (more = {}) => { made = []; await kit.build({ dir, launch, print, bind, log: () => {}, ...more }); return made; };
      const clean = state();
      assert.deepStrictEqual(await run({ launch: () => { throw new Error(`a PDF would be printed again: ${REBUILD}`); } }), []);
      assert.strictEqual(state(), clean, "a build with nothing to print writes something");
      // Behind: a PDF that is gone, one of the same size with a byte changed, and one whose source has changed.
      fs.rmSync(at("christmas.pdf"));
      const bytes = fs.readFileSync(at(kit.PLANNER_FILE)); bytes[bytes.length - 9] ^= 1; fs.writeFileSync(at(kit.PLANNER_FILE), bytes);
      fs.writeFileSync(json, fs.readFileSync(json, "utf8").replace(of("choir/easter-sunday.pdf").source, "0".repeat(64)));
      const others = record().filter(f => !["christmas.pdf", kit.PLANNER_FILE, "choir/easter-sunday.pdf", kit.BOOK_FILE].includes(f.file));
      assert.deepStrictEqual(await run(), ["christmas.pdf", "choir/easter-sunday.pdf", kit.PLANNER_FILE, kit.BOOK_FILE]);
      assert.deepStrictEqual(record().filter(f => others.some(o => o.file === f.file)), others);
      assert.deepStrictEqual(record().map(f => f.file), files.map(f => f.file));
      for (const f of record()) assert.deepStrictEqual([f.bytes, f.sha256], [fs.statSync(at(f.file)).size, kit.fingerprint(fs.readFileSync(at(f.file)))], f.file);
      assert.strictEqual(of("choir/easter-sunday.pdf").type, 12);
      assert.ok(fs.readFileSync(at(kit.BOOK_FILE), "utf8").includes(record().filter(f => f.kind === "choir").map(f => f.type).join()), "the book is not at the sizes now fitted");
      assert.strictEqual(of(kit.BOOK_FILE).source, kit.bookSource(record()).source);
      // Forced: every one. Stopped on the way: nothing written.
      const whole = state();
      await assert.rejects(run({ force: true, bind: async () => { throw new Error("stopped"); } }), /stopped/);
      assert.strictEqual(state(), whole);
      assert.strictEqual((await run({ force: true })).length, files.length);
      fs.writeFileSync(json, "<<<<<<< HEAD\n");
      await assert.rejects(run(), /files\.json cannot be read .* -- --force/s);
      assert.strictEqual((await run({ force: true })).length, files.length);
      const asked = async (argv, env = {}) => { let got; await kit.main(argv, env, async o => { got = o; }); return got.force; };
      assert.deepStrictEqual([await asked([]), await asked(["--force"]), await asked([], { npm_config_force: "true" })], [false, true, true]);
      await assert.rejects(kit.main(["--forse"], {}, async () => {}), /does not know --forse/);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });
  await test("every PDF has the recorded size and page count, and no other PDF sits beside them", async () => {
    for (const f of files) {
      const bytes = fs.readFileSync(path.join(kit.DIR, f.file));
      assert.deepStrictEqual([bytes.length, kit.fingerprint(bytes)], [f.bytes, f.sha256], `${f.file} is not the PDF recorded: ${REBUILD}`);
      assert.strictEqual((await PDFDocument.load(bytes)).getPageCount(), f.pages, f.file);
    }
    const onDisk = [...fs.readdirSync(kit.DIR), ...fs.readdirSync(path.join(kit.DIR, "choir")).map(f => `choir/${f}`)].filter(f => f.endsWith(".pdf")).sort();
    assert.deepStrictEqual(onDisk, files.map(f => f.file).sort());
  });
  await test("the type is never smaller than each kind allows, and nothing runs past two pages", () => {
    const choirPages = files.filter(f => f.kind === "choir").reduce((n, f) => n + f.pages, 0);
    assert.strictEqual(entry(kit.BOOK_FILE).pages, kit.BOOK_FRONT + choirPages, "the choir book is its cover, its contents and the choir sheets");
    for (const f of files.filter(x => x.kind !== "book")) {
      assert.ok(f.pages >= 1 && f.pages <= 2, `${f.file}: ${f.pages} pages`);
      if (f.kind === "sheet") assert.ok(f.type >= 9.5, `${f.file}: ${f.type}pt`);
      if (f.kind === "choir") assert.ok(f.type >= 12, `${f.file}: ${f.type}pt`);
      if (["flyer", "insert"].includes(f.kind)) assert.ok(f.type >= 11 && f.pages === 1, `${f.file}: ${f.type}pt, ${f.pages} pages`);
    }
  });
  await test("every sheet and every share card is set in the embedded type under its own names, never a bare Sans or Serif", () => {
    const book = kit.bookSource(files);
    for (const s of [...sources, { file: `${kit.BOOK_FILE}, cover and contents`, html: book.front }, { file: `${kit.BOOK_FILE}, a song`, html: book.songs[0].html }, ...pack.packs.map(p => ({ file: `the season pack ${p.file}`, html: pack.buildHtml(p).html }))]) {
      const families = [...s.html.matchAll(/font-family:\s*([^;}]+)/g)].map(m => m[1].trim());
      assert.ok(families.length > 5, s.file);
      for (const f of families) assert.ok(/^"Sheet (Sans|Serif)"(,(sans-serif|serif))?$/.test(f), `${s.file}: font-family:${f}`);
      for (const face of ["Sheet Sans", "Sheet Serif"]) assert.ok(s.html.includes(`@font-face{font-family:"${face}";`), `${s.file}: ${face} is not embedded`);
      assert.ok(!/font:[^;}]*\b(Helvetica|Arial)\b/.test(s.html), `${s.file}: a system font`);
    }
    // A card is a picture, so its type is read from the script that draws it.
    const cards = [...read("scripts/build-kids-cards.js").matchAll(/font-family:\s*([^;}]+)/g)].map(m => m[1]);
    assert.ok(cards.length > 5, "scripts/build-kids-cards.js");
    for (const f of cards) assert.ok(/^"Card (Sans|Serif)"$/.test(f), `the share cards: font-family:${f}`);
  });
  await test("every PDF, the season packs too, draws with the embedded type alone", async () => {
    const all = [...files.map(f => path.join(kit.DIR, f.file)), ...pack.readFiles().map(f => path.join(pack.DIR, f.file))];
    // 70 sheets and the three season packs.
    assert.strictEqual(all.length, 73);
    for (const file of all) {
      let fonts = await fontsIn(file);
      // The flyer and the insert have one more, which prints nothing by itself: the one a name typed into their form is set in.
      if ([kit.FLYER_FILE, kit.INSERT_FILE].includes(path.basename(file))) {
        assert.ok(fonts.includes("Helvetica"), `${path.basename(file)}: its form has no type to be filled in with`);
        fonts = fonts.filter(f => f !== "Helvetica");
      }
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
  await test("the choir edition shows each song's icon on the dark disc the cover uses, so it reads in print", () => {
    const icons = JSON.parse(read("kids/card-icons.json"));
    assert.strictEqual(kit.ICON_DISC, "#132a3a");
    const disc = `.icon svg{width:100%;height:100%;display:block;background:${kit.ICON_DISC};border-radius:50%}`;
    assert.ok(kit.CHOIR_CSS.includes(disc) && kit.CHOIR_CSS.includes(".icon{width:68px;height:68px;flex:none}"));
    const book = kit.bookSource(files);
    // The cover's tiles are the same disc, and every song page of the book carries the choir sheet's own rule.
    assert.ok(book.front.includes(`.tile{aspect-ratio:1;border-radius:50%;background:${kit.ICON_DISC};padding:5pt}`));
    for (const g of songs) {
      const html = of("choir").find(s => s.slug === g.slug).html;
      assert.ok(icons[g.icon], `${g.slug}: no icon`);
      for (const page of [html, book.songs.find(s => s.slug === g.slug).html]) {
        assert.ok(page.includes(disc), `${g.slug}: the icon has no disc`);
        assert.ok(page.includes(`<div class="icon" aria-hidden="true">${icons[g.icon]}</div>`), `${g.slug}: the icon is not in the header`);
      }
      // The disc is far darker than the header's tint, in color and in gray alike.
      assert.ok(contrast(kit.ICON_DISC, kit.colors(g).soft) >= 7, g.slug);
    }
  });
  await test("the leader's sheet shows each song's icon on the same dark disc, by a rule of its own page", () => {
    const icons = JSON.parse(read("kids/card-icons.json"));
    const disc = `.icon svg{background:${kit.ICON_DISC};border-radius:50%}`;
    const leaders = of("sheet");
    assert.strictEqual(leaders.length, 33);
    // The disc fills the icon's own box, which keeps its size, so nothing else on the sheet moves.
    assert.ok(kit.CSS.includes(".icon{width:92px;height:92px;flex:none}") && kit.CSS.includes(".icon svg{width:100%;height:100%;display:block}"));
    for (const g of songs) {
      const html = leaders.find(s => s.slug === g.slug).html;
      const style = html.slice(html.indexOf("<style>"), html.indexOf("</style>"));
      assert.ok(icons[g.icon], `${g.slug}: no icon`);
      assert.ok(style.includes(disc), `${g.slug}: the icon has no disc`);
      // After CSS the page has SHEET_CSS, and nothing after it.
      assert.ok(style.includes(kit.CSS), `${g.slug}: the shared CSS is not in the page`);
      assert.strictEqual(style.slice(style.indexOf(kit.CSS) + kit.CSS.length), kit.SHEET_CSS, `${g.slug}: what the page adds to the shared CSS`);
      assert.ok(html.includes(`<div class="icon" aria-hidden="true">${icons[g.icon]}</div>`), `${g.slug}: the icon is not in the header`);
      // The disc is far darker than the header's tint, in color and in gray alike.
      assert.ok(contrast(kit.ICON_DISC, kit.colors(g).soft) >= 7, g.slug);
    }
    // Of those rules the disc is the only one about the icon, so no other undoes it.
    assert.deepStrictEqual(kit.SHEET_CSS.split("\n").filter(rule => rule.includes("icon")), [disc]);
    // A season pack nests the shared CSS under its own page and gives the song sheets it prints the same disc there.
    for (const p of pack.packs) assert.ok(pack.buildHtml(p).html.includes(`.sheet .icon svg{background:${kit.ICON_DISC};border-radius:50%}`), `${p.file}: its song sheets have no disc`);
  });
  // A leader's sheet as printed, and the pieces of text on it in the order they were drawn: a label, a row of words, a motion.
  const load = file => PDFDocument.load(fs.readFileSync(file), { updateMetadata: false });
  const printed = s => load(path.join(kit.DIR, s.file));
  const inked = runs => runs.filter(r => r.text.trim());
  const pieces = async s => inked(kit.pageRuns(await printed(s)).flat());
  // Every page of every season pack: its HTML, and the pieces of text on it as printed.
  const packPages = async () => {
    const all = [];
    for (const p of pack.packs) {
      const runs = kit.pageRuns(await load(path.join(pack.DIR, p.file)));
      pack.buildHtml(p).html.split('<section class="page ').slice(1).forEach((html, i) => all.push({ at: `${p.file}, page ${i + 1}`, html, on: inked(runs[i]) }));
    }
    return all;
  };
  // The song sheets a leader sings from: each song's own, and, in a season pack, the page of words and motions of every song it teaches, in the order it teaches them.
  const songSheets = async () => {
    const all = [], taught = pack.packs.flatMap(p => p.lessons.map(l => l.slug));
    for (const s of of("sheet")) all.push({ at: s.file, slug: s.slug, html: s.html, on: await pieces(s) });
    for (const p of await packPages()) if (p.html.startsWith('sheet"')) all.push({ ...p, slug: taught[all.length - 33] });
    assert.strictEqual(all.length, 33 + taught.length);
    return all.map(s => ({ ...s, g: songs.find(g => g.slug === s.slug) }));
  };
  // The line over a song's title. Easter Sunday's day has the name of its season, "Easter", and that is said once.
  const over = g => [`Song ${g.n}`, g.season, ...g.date === g.season ? [] : [g.date]];
  // The color of the label a season has on the web.
  const LABEL = { "All seasons": "all", Advent: "violet", Christmas: "gold", "Ordinary Time": "green", Lent: "violet", "Holy Week": "red", Easter: "gold" };
  await test("over its title every song has its number, its season and its day, and none of them twice (Easter Sunday is “Song 21 · Easter”): on its web page, and as printed on its leader's sheet, in its season pack, on its choir edition and in the choir book", async () => {
    assert.strictEqual(over(songs.find(g => g.slug === "easter-sunday")).join(" · "), "Song 21 · Easter");
    // As printed: the 18 songs of the season packs, the first page of the 33 leader's sheets and of the 33 choir editions, and those again in the choir book.
    const all = (await songSheets()).slice(33), bound = kit.pageRuns(await load(path.join(kit.DIR, kit.BOOK_FILE)));
    for (const s of [...of("sheet"), ...of("choir")]) all.push({ at: s.file, kind: s.kind, slug: s.slug, on: inked(kit.pageRuns(await printed(s))[0]) });
    for (const s of kit.bookSource(files).songs) all.push({ at: `${kit.BOOK_FILE}, page ${s.start}`, kind: "choir", slug: s.slug, on: inked(bound[s.start - 1]) });
    assert.strictEqual(all.length, 117);
    for (const { at, kind, slug, on } of all) {
      const g = songs.find(x => x.slug === slug), first = kind === "choir" ? ["Choir edition"] : [];
      // The title is the largest type on the page; a long one takes two lines, and the first of them counts.
      const largest = Math.max(...on.map(r => r.size)), title = on.filter(r => r.size > largest - 0.01).sort((a, b) => b.y - a.y || a.x - b.x);
      assert.ok(g.title.startsWith(title[0].text.trim()), `${at}: “${title[0].text}” is the largest type, not the title`);
      const above = on.filter(r => r.y > title[0].y + 0.01).sort((a, b) => (Math.abs(b.y - a.y) < 0.01 ? a.x - b.x : b.y - a.y));
      assert.strictEqual(above.map(r => r.text.trim()).join(" "), [...first, ...over(g)].join(" · ").toUpperCase(), at);
      assert.ok(above[0].y - above[above.length - 1].y < 0.01, `${at}: more than one line over the title`);
    }
    // On the web, from the top of the page's own text: the link to all songs, and the line.
    for (const g of songs) {
      const [, above] = /<main>(.*?)<h1>/s.exec(read(`kids/songs/${g.slug}.html`)) || [, ""];
      assert.strictEqual(above.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim(), `Songs ${over(g).map(esc).join(" · ")}`, `/kids/songs/${g.slug} (run npm run build:seo)`);
      assert.ok(above.includes(`<span class="season-pill season-${LABEL[g.season]}">${g.season}</span>`), `/kids/songs/${g.slug}: the season is not on the label of its color`);
    }
  });
  await test("a song's day follows its title in its page's description and in its season's list on the church-year page, and nothing follows Easter Sunday, whose day is “Easter”", () => {
    const day = g => g.slug === "easter-sunday" ? "" : g.date;
    for (const g of songs) {
      const said = [...read(`kids/songs/${g.slug}.html`).matchAll(/<meta (?:name|property)="(?:og:|twitter:)?description" content="([^"]*)"/g)].map(m => m[1]);
      assert.strictEqual(said.length, 3, g.slug);
      const start = esc(`A sing-along song for children for ${g.title}${day(g) && ` (${day(g)})`}: `);
      for (const words of said) assert.ok(words.startsWith(start), `/kids/songs/${g.slug} (run npm run build:seo): ${words}`);
    }
    // Every song but the one for the whole year is in the list of its season, in church-year order.
    const lists = [...read("kids/church-year.html").matchAll(/<h2><span class="season-pill [^"]*">([^<]*)<\/span>.*?<ul class="season-songs">(.*?)<\/ul>/gs)].map(m => [m[1], m[2]]);
    assert.deepStrictEqual(lists.map(([season]) => season).sort(), [...new Set(songs.map(g => g.season))].filter(s => s !== "All seasons").sort());
    for (const [season, list] of lists) assert.strictEqual(list, songs.filter(g => g.season === season)
      .map(g => `<li><a href="/kids/songs/${g.slug}">${esc(g.title)}</a>${day(g) && ` <span>${esc(day(g))}</span>`}</li>`).join(""), `/kids/church-year, ${season} (run npm run build:seo)`);
  });
  await test("a song says one thing under its title and another under “Today we learned”, on its web page and on its leader's sheet, and neither says a word, or a few, twice in a row", () => {
    const plain = words => words.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
    const sheets = new Map(of("sheet").map(s => [s.slug, s.html]));
    for (const g of songs) {
      assert.notStrictEqual(plain(g.lesson), plain(g.take), `${g.slug}: ${g.lesson}`);
      for (const words of [g.lesson, g.take]) assert.strictEqual(twice(words), "", `${g.slug}: ${words}`);
      for (const [at, html, shown] of [
        [`/kids/songs/${g.slug} (run npm run build:seo)`, read(`kids/songs/${g.slug}.html`), /<p class="song-lesson">(.*?)<\/p>.*<p class="section-kicker">Today we learned<\/p><p class="take-line">(.*?)<\/p>/s],
        [`the leader's sheet of ${g.slug}`, sheets.get(g.slug), /<p class="lesson">(.*?)<\/p>.*<b>Today we learned<\/b><p>(.*?)<\/p>/s]
      ]) assert.deepStrictEqual((shown.exec(html) || []).slice(1), [esc(g.lesson), esc(g.take)], at);
    }
  });
  await test("nothing on a leader's sheet is printed smaller than 8 points: not a label, and not the footer", async () => {
    for (const s of of("sheet")) {
      const on = await pieces(s);
      for (const words of ["TODAY WE LEARNED", "Page"]) assert.ok(on.some(r => r.text.trim() === words), `${s.file}: “${words}” is not on it as it was`);
      // 8 points comes out of Chromium as 7.995.
      assert.deepStrictEqual(on.filter(r => r.size < 7.99).map(r => `${r.size.toFixed(2)} points: ${r.text}`), [], s.file);
    }
  });
  await test("every line of a song is printed on the leader's sheet, and in a season pack, in its place: under each heading and its note, every line with its words, its motion and, where it has a speaker, its label (“Leader”, “Kids” and, where everyone joins in, “All”), and for a chorus that comes back, that it does", async () => {
    const flat = text => text.replace(/\s+/g, "");
    let everyone = 0, again = 0;
    for (const { at, g, on } of await songSheets()) {
      const page = flat(on.map(r => r.text).join("")), sung = new Set(), parts = [];
      // Not on the sheet: the narrator's lines and how to sing the song.
      for (const b of g.sheet.filter(b => !/^(Narrator|How To Sing)/.test(b.h))) {
        const [, name, note = ""] = /^(.*?)(?: \((.*)\))?$/.exec(b.h), words = b.rows.map(r => r.t).join("|");
        // A chorus is given in full the first time only.
        const back = isRefrain(b.h) && (!words || sung.has(words));
        sung.add(words);
        parts.push(flat([name.toUpperCase(), note.replace(/^ALL(, )?/, "everyone$1"),
          ...back ? [`Sing the ${name.toLowerCase()} again, with the same motions.`] : b.rows.map(r => r.w.toUpperCase() + r.t + r.m)].join("")));
        if (back) again++;
        else everyone += b.rows.filter(r => r.w === "All").length;
      }
      for (const part of parts) assert.ok(page.includes(part), `${at}: not printed as it is in the song: ${part.slice(0, 90)}`);
      assert.ok(page.includes(parts.join("")), `${at}: printed in another order, or with something between`);
    }
    assert.ok(everyone > 20 && again > 80, `${everyone} lines for everyone, and ${again} choruses that come back`);
  });
  await test("on a leader's sheet, and in a season pack, the words stand beside their label, and a direction where there are no words; too long for that line, they go on beside the label, never under it and never one word alone; and the lines everyone goes on with stand under the words beside “All”: every such line of every song", async () => {
    const joined = rows => esc(rows.map(r => r.text).join("")).replace(/\s+/g, "");
    let lines = 0, long = 0, further = 0;
    for (const { at: sheet, html, on } of await songSheets()) {
      let last, start; // the last label, and where the words beside it start
      for (const [, who, words, direction] of html.matchAll(/<span class="who">([^<]*)<\/span><span class="t">([^<]*)<\/span>(?:<span class="m">([^<]+)<\/span>)?/g)) {
        const at = `${sheet}, ${who || `going on from ${last}`}: ${words || direction}`, all = (words || direction).replace(/\s+/g, ""), rows = [];
        // On to its label or, where that is empty, to its words: past the motion of the line before.
        while (on.length && (who ? on[0].text !== who.toUpperCase() : !all.startsWith(joined(on.slice(0, 1))))) on.shift();
        const label = who ? on.shift() : null;
        assert.ok(label || !who, `${at}: no label`);
        // One piece of text for each row they take.
        while (on.length && joined(rows) !== all) rows.push(on.shift());
        assert.ok(joined(rows) === all, `${at}: not there after the label`);
        if (who) {
          assert.ok(rows[0].y === label.y, `${at}: not on the label's line`);
          // The label's own column is 40 points wide, and nothing else starts in it.
          for (const r of rows) assert.ok(r.x > label.x + 40, `${at}: “${r.text}” starts under the label`);
          [last, start] = [who, rows[0].x];
        } else {
          assert.ok(last === "All" && words, `${at}: only words everyone goes on with have an empty label`);
          further++;
        }
        // Words start at one left edge. A direction in an opener keeps to the right edge, as every motion there.
        if (words) for (const r of rows) assert.ok(Math.abs(r.x - start) < 0.01, `${at}: “${r.text}” starts at ${r.x.toFixed(1)}, the words beside ${last} at ${start.toFixed(1)}`);
        lines++;
        if (rows.length === 1) continue;
        long++;
        for (const r of rows) assert.ok(/\S\s+\S/.test(r.text), `${at}: “${r.text}” is alone on its row`);
      }
      // In a verse or a chorus, no line after one for everyone is without a label, its own or an empty one.
      for (const [, verse] of html.matchAll(/<section class="blk">([\s\S]*?)<\/section>/g)) {
        const after = verse.split('<span class="who">All</span>')[1];
        if (after) assert.ok(!after.includes('<div class="ln"><span class="t">'), `${sheet}: a line after “All” is not under its words`);
      }
    }
    assert.ok(lines > 300 && long > 40 && further > 15, `${lines} lines with a label, ${long} of them longer than a row, and ${further} that go on from “All”`);
  });
  // The letters of a page as they are drawn, across it and in points: where each starts and ends, and the area that is printed there. That is the page's own, or a smaller one set inside it and dropped again (q, Q).
  const letters = page => {
    const drawn = Buffer.from(decodePDFRawStream(page.node.Contents()).decode()).toString("latin1");
    const fonts = page.node.Resources().lookup(PDFName.of("Font")), known = {}, kept = [], all = [];
    // How wide a font's letters are, in thousandths of the type size, by code: a list from one code on, or one width for the codes from one to another.
    const widths = name => {
      const font = fonts.lookup(PDFName.of(name)), own = font.lookup(PDFName.of("Widths")), wide = [];
      if (own) return { code: /../g, wide: String(own).match(/[\d.]+/g).map(Number) }; // the font Chromium makes for letters with an outline
      const kin = font.lookup(PDFName.of("DescendantFonts")).lookup(0);
      for (const [, first, list, last, same] of String(kin.lookup(PDFName.of("W"))).matchAll(/(\d+) (?:\[ ([\d. ]+) \]|(\d+) ([\d.]+))/g)) {
        (list ? list.split(" ") : Array(last - first + 1).fill(same)).forEach((w, i) => { wide[Number(first) + i] = Number(w); });
      }
      return { code: /..../g, wide, other: Number(String(kin.lookup(PDFName.of("DW")))) };
    };
    // How far across the page a point is, by the sizes, turns and moves in force there (cm).
    let row = [1, 0, 0], area = [0, 612], font, size, x, y;
    const across = (x, y) => x * row[0] + y * row[1] + row[2];
    for (const { groups: g } of drawn.matchAll(/(?<=^|\s)(?<step>[qQ])(?=\s)|(?<cm>(?:-?[\d.]+ ){6})cm\b|(?<box>(?:-?[\d.]+ ){4})re\s+W\*? n\b|(?<shape>[hlc]\s+W\*? n)\b|\/(?<font>\S+) (?<size>[\d.]+) Tf\b|1 0 0 -1 (?<start>-?[\d.]+ -?[\d.]+) Tm\b|(?<on>-?[\d.]+) 0 Td\b|<(?<codes>[\dA-F]+)> Tj\b/g)) {
      if (g.step === "q") kept.push([row, area]);
      else if (g.step) [row, area] = kept.pop();
      else if (g.cm) {
        const [a, b, c, d, e, f] = g.cm.split(" ").map(Number);
        row = [a * row[0] + b * row[1], c * row[0] + d * row[1], across(e, f)];
      } else if (g.box) {
        const [left, top, w, h] = g.box.split(" ").map(Number), sides = [across(left, top), across(left + w, top), across(left, top + h), across(left + w, top + h)];
        area = [Math.max(area[0], Math.min(...sides)), Math.min(area[1], Math.max(...sides))];
      } else if (g.shape) area = [612, 0]; // round corners, say: no letter may be drawn in it
      else if (g.font) [font, size] = [known[g.font] ||= widths(g.font), Number(g.size) / 1000];
      else if (g.start) [x, y] = g.start.split(" ").map(Number);
      else if (g.on) x += Number(g.on);
      else {
        let from = x;
        for (const code of g.codes.match(font.code)) {
          const to = from + (font.wide[parseInt(code, 16)] ?? font.other) * size;
          all.push({ from: across(from, y), to: across(to, y), area });
          from = to;
        }
      }
    }
    return all;
  };
  // The whole of a file: every letter stands well inside the area that is printed there, and all but the footers between the same two edges, .6in from the sides of the paper.
  const whole = (file, pdf) => {
    const runs = kit.pageRuns(pdf), edge = 0.6 * 72;
    let left = 612, right = 0;
    pdf.getPages().forEach((page, i) => {
      const at = `${file}, page ${i + 1}`, all = letters(page), text = runs[i].map(r => r.text).join("");
      // Two letters drawn as one ("fi") make it a little less than all.
      assert.ok(all.length > 0.98 * text.length, `${at}: ${all.length} letters read, of ${text.length}`);
      for (const { from, to, area } of all) {
        assert.ok(from - area[0] > 2.5 && area[1] - to > 2.5, `${at}: a letter from ${from.toFixed(1)} to ${to.toFixed(1)}, where the page is printed from ${area[0].toFixed(1)} to ${area[1].toFixed(1)}`);
        if (area[0] > 0) [left, right] = [Math.min(left, from), Math.max(right, to)]; // a footer has the whole page
      }
    });
    assert.ok(Math.abs(left - edge) < 0.5 && right < 612 - edge + 0.5, `${file}: the text stands from ${left.toFixed(1)} to ${right.toFixed(1)}`);
  };
  await test("no letter of a leader's sheet is cut off at the side: each stands more than 2.5 points inside the area that is printed there, and the hook of a last f or the tail of a first j needs less than 2", async () => {
    for (const s of of("sheet")) whole(s.file, await printed(s));
  });
  await test("nor is a letter on any page of a season pack, a word in one of its pictures included", async () => {
    for (const p of pack.packs) whole(p.file, await load(path.join(pack.DIR, p.file)));
  });
  await test("a leader's sheet is tagged for a screen reader: the song's name is its heading, and each verse, chorus and moment has one under it", async () => {
    for (const s of of("sheet")) {
      assert.ok(s.html.includes(`<h1>${esc(songs.find(g => g.slug === s.slug).title)}</h1>`), `${s.file}: its heading is not the song's name`);
      assert.deepStrictEqual(kit.tagsOf(await printed(s)).map(t => t.tag).filter(t => /^H\d$/.test(t)), ["H1", ...s.html.match(/<h2>/g).map(() => "H2")], s.file);
    }
  });
  await test("the planner lists all 33 songs in church-year order, with what the data holds and no more", () => {
    const html = of("planner")[0].html;
    assert.deepStrictEqual([...html.matchAll(/<tr data-song="([^"]+)"/g)].map(m => m[1]), songs.map(g => g.slug));
    for (const g of songs) {
      const row = html.slice(html.indexOf(`<tr data-song="${g.slug}"`)).split("</tr>")[0];
      for (const part of [`>${g.n}<`, esc(g.title), esc(g.date), esc(g.tune), esc(g.lesson)]) assert.ok(row.includes(part), `${g.slug}: ${part}`);
    }
    assert.deepStrictEqual([...html.matchAll(/<th scope="col">([^<]*)<\/th>/g)].map(m => m[1]), ["", "Song", "Day", "Tune", "Length", "What it is about"]);
    assert.ok(!/\b(key of|tempo|bpm|vocal range)\b/i.test(html.slice(html.indexOf("<body"))));
    assert.ok(html.includes("How to use this:") && html.includes(`${kit.SITE}/kids/songs`));
    assert.ok(html.includes("size:11in 8.5in"));
  });
  await test("the planner's dates for the days that move are counted from Easter, and labelled with their year", () => {
    // The rules, on the dates of 2027.
    const day = slug => kit.movedDate(songs.find(g => g.slug === slug), 2027);
    const iso = d => d.toISOString().slice(0, 10);
    assert.deepStrictEqual(["ash-wednesday", "palm-sunday", "holy-thursday", "good-friday", "holy-saturday", "easter-sunday", "divine-mercy-sunday", "ascension", "pentecost", "trinity-sunday", "corpus-christi"].map(s => iso(day(s))),
      ["2027-02-10", "2027-03-21", "2027-03-25", "2027-03-26", "2027-03-27", "2027-03-28", "2027-04-04", "2027-05-06", "2027-05-16", "2027-05-23", "2027-05-27"]);
    assert.strictEqual(iso(day("easter-sunday")), iso(pack.easter(2027)));
    // Wednesday; Sunday; Thursday, Friday, Saturday; then Sundays, but for the two Thursdays.
    assert.deepStrictEqual(["ash-wednesday", "palm-sunday", "holy-thursday", "good-friday", "holy-saturday", "ascension", "pentecost", "corpus-christi"].map(s => day(s).getUTCDay()), [3, 0, 4, 5, 6, 4, 0, 4]);
    // A day with a date of its own is left as the data words it.
    for (const slug of ["christmas", "st-patrick", "st-joseph", "holy-family", "christ-the-king"]) assert.strictEqual(day(slug), null, slug);
    // And as printed, for the year the planner is made for.
    const html = of("planner")[0].html, year = kit.PLANNER_YEAR, moved = songs.filter(g => kit.movedDate(g));
    assert.ok(moved.length >= 11);
    assert.deepStrictEqual([...html.matchAll(/<small>([^<]*)<\/small>/g)].map(m => m[1]),
      moved.map(g => `${year}: ${kit.movedDate(g).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" })}`));
    assert.ok(html.includes(`Dates marked ${year}`));
  });
  await test("the dates the planner and the flyer print are not over, and none of the year before is still to come", () => {
    // The last is Corpus Christi, by June 24 of any year, or the Sunday after it.
    const year = kit.PLANNER_YEAR, last = y => flyer.SUNDAY["corpus-christi"](y).getTime();
    for (let y = 2024; y < 2100; y++) assert.ok(last(y) < Date.UTC(y, 6, 1), String(y));
    assert.ok(Date.now() < Date.UTC(year, 6, 1), `the dates of ${year} are over: set PLANNER_YEAR to ${year + 1} in scripts/build-kids-sheets.js, then ${REBUILD}`);
    assert.ok(Date.now() > last(year - 1), `PLANNER_YEAR is ${year}, and the dates of ${year - 1} are not over yet`);
  });

  // kids/now.js as /kids runs it, on a day of the year: the season it names, and the cards under “Coming up”, as [slug, when].
  const nowCode = read("kids/now.js"), hub = read("kids/index.html"), calendar = /<script type="application\/json" id="kids-calendar">(.*?)<\/script>/s.exec(hub)[1];
  const now = (day, hour = 9) => {
    const el = () => ({ kids: [], appendChild(c) { this.kids.push(c); } }), grid = el(), season = el();
    const box = { hidden: true, querySelector: s => s === ".kid-grid" && hub.includes('class="kid-grid"') ? grid : null }, ids = { "kids-calendar": { textContent: calendar }, "season-now": season, "this-week": box };
    const Day = class extends Date { constructor(...a) { super(...(a.length ? a : [day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), hour])); } };
    vm.runInNewContext(nowCode, { Date: Day, document: { getElementById: id => hub.includes(` id="${id}"`) && ids[id] || null, createElement: el } });
    return box.hidden ? { cards: [] } : { season: season.textContent, cards: grid.kids.map(a => [a.href.replace("/kids/songs/", ""), a.kids[1].kids[0].textContent]) };
  };
  // Where a printed page's links go, and anything in the file that would run or fetch by itself.
  const inside = pdf => {
    const links = [], actions = [];
    for (const [, obj] of pdf.context.enumerateIndirectObjects()) {
      if (!(obj instanceof PDFDict)) continue;
      for (const key of ["JS", "AA", "OpenAction", "XFA", "EmbeddedFiles"]) if (obj.has(PDFName.of(key))) actions.push(key);
      const a = obj.lookup(PDFName.of("A")) instanceof PDFDict ? obj.lookup(PDFName.of("A")) : obj;
      if (a.lookup(PDFName.of("URI"))) links.push(a.lookup(PDFName.of("URI")).decodeText());
    }
    return { links: links.sort(), actions };
  };
  const bare = s => s.replace(/\s+/g, "").replace(/ʼ/g, "’");

  // ---- The flyer.
  // Its songs as the page lists them: [slug, title, day, whether the day has a star].
  const listed = html => [...html.matchAll(/<li><a href="https:\/\/prayers\.dougdevitre\.org\/kids\/songs\/([^"]+)">([^<]*)<\/a> <span class="day">([^<]*)(<sup>\*<\/sup>)?<\/span><\/li>/g)].map(m => [m[1], m[2], m[3], Boolean(m[4])]);
  await test("the flyer lists all 33 songs in church-year order, under their seasons, each with a link to its page", () => {
    const html = of("flyer")[0].html, rows = listed(html);
    assert.deepStrictEqual(rows.map(r => r.slice(0, 2)), songs.map(g => [g.slug, esc(g.title)]));
    for (const [slug] of rows) assert.ok(fs.existsSync(path.join(ROOT, `kids/songs/${slug}.html`)), slug);
    const seasons = [...html.matchAll(/<h3[^>]*>([^<]*) <span>([^<]*)<\/span><\/h3>\s*<ul>(.*?)<\/ul>/gs)];
    assert.deepStrictEqual(seasons.map(m => [m[1], m[2], listed(m[3]).length]), [["Start here", "learn every season’s color", 1], ["Advent", "violet, or purple", 3], ["Christmas", "white and gold", 7], ["Ordinary Time", "winter, green", 2],
      ["Lent", "violet, or purple", 3], ["Holy Week", "red, violet and white", 4], ["Easter", "white and gold, red at Pentecost", 4], ["Ordinary Time", "summer and fall, green", 9]]);
    // A circle to fill in beside every song, and no more.
    assert.deepStrictEqual([...html.matchAll(/<g fill="#fff"[^>]*>(.*?)<\/g>/gs)].map(m => m[1].split("<circle").length - 1), seasons.map(m => listed(m[3]).length));
  });
  await test("on the flyer a day that moves with Easter is a date marked with its year, any other day is in the song's own words, and the three feasts many parishes keep on a Sunday have a star and those Sundays", () => {
    const html = flyer.buildHtml(songs, JSON.parse(read("kids/card-icons.json")), 2027);
    const dates = { "ash-wednesday": "February 10", "palm-sunday": "March 21", "holy-thursday": "March 25", "good-friday": "March 26", "holy-saturday": "March 27", "easter-sunday": "March 28", "divine-mercy-sunday": "April 4",
      "ascension": "May 6", "pentecost": "May 16", "trinity-sunday": "May 23", "corpus-christi": "May 27" };
    assert.deepStrictEqual(listed(html).map(r => r[2]), songs.map(g => dates[g.slug] ? `${dates[g.slug]}, 2027` : g.date));
    // St. Joseph moves off a Sunday of Lent, as on the planner.
    assert.strictEqual(flyer.dayOf(songs.find(g => g.slug === "st-joseph"), 2028), "March 20, 2028");
    assert.deepStrictEqual(listed(html).filter(r => r[3]).map(r => r[0]), ["epiphany", "ascension", "corpus-christi"]);
    assert.ok(html.includes('<p class="dates">* In many parishes: January 3, May 9, May 30. <br>These and the 2027 dates change every year.</p>'));
    for (let y = 2024; y < 2100; y++) {
      const [epiphany, ascension, corpus] = ["epiphany", "ascension", "corpus-christi"].map(slug => flyer.SUNDAY[slug](y));
      // The Sunday from January 2 to 8, and for the other two the one after their Thursday.
      assert.deepStrictEqual([epiphany.getUTCFullYear(), epiphany.getUTCMonth(), epiphany.getUTCDay()], [y, 0, 0], String(y));
      assert.ok(epiphany.getUTCDate() >= 2 && epiphany.getUTCDate() <= 8, String(y));
      for (const [slug, sunday] of [["ascension", ascension], ["corpus-christi", corpus]]) assert.strictEqual(sunday - kit.movedDate(songs.find(g => g.slug === slug), y), 3 * 864e5, `${slug} ${y}`);
    }
  });
  await test("under “Coming up” /kids has a song as today's on the day the flyer prints for it, and on the Sunday it gives for a feast many parishes keep then, and no longer on the day after", () => {
    const coming = day => now(day).cards;
    const later = (day, n) => new Date(day.getTime() + n * 864e5);
    for (let y = 2027; y < 2041; y++) {
      const year = d => new Date(`${d}, ${y} UTC`);
      const days = songs.flatMap(g => [kit.movedDate(g, y) || (/^[A-Z][a-z]+ \d+$/.test(g.date) ? year(g.date) : null), flyer.SUNDAY[g.slug] && flyer.SUNDAY[g.slug](y)].filter(Boolean).map(d => [g.slug, d]));
      assert.ok(days.length >= 30);
      for (const [slug, day] of days) assert.ok(coming(day).some(c => c[0] === slug && c[1] === "Today"), `${slug}, ${day.toISOString().slice(0, 10)}: ${JSON.stringify(coming(day))}`);
      for (const slug of Object.keys(flyer.SUNDAY)) {
        const last = [flyer.SUNDAY[slug](y), slug === "epiphany" ? year("January 6") : kit.movedDate(songs.find(g => g.slug === slug), y)].sort((a, b) => b - a)[0];
        assert.ok(!coming(later(last, 1)).some(([s]) => s === slug), `${slug} ${y}: still there on the day after`);
      }
      // The last days of a year look ahead into the next.
      assert.ok(coming(year("December 31")).some(c => c.join() === "mary-mother-of-god,Tomorrow"), `December 31, ${y}: ${JSON.stringify(coming(year("December 31")))}`);
    }
  });
  await test("the code on the flyer, and on both copies of the insert, opens the kids pages and is drawn square for square", () => {
    const { modules } = require("qrcode").create("https://prayers.dougdevitre.org/kids", { errorCorrectionLevel: "M" });
    const codes = ["flyer", "insert"].flatMap(kind => [...of(kind)[0].html.matchAll(/<img alt="([^"]*)" src="data:image\/svg\+xml;base64,([^"]+)">/g)]);
    assert.strictEqual(codes.length, 3);
    for (const [, alt, data] of codes) {
      assert.strictEqual(alt, "Scan code that opens prayers.dougdevitre.org/kids");
      const svg = Buffer.from(data, "base64").toString();
      assert.ok(svg.includes(`viewBox="0 0 ${modules.size} ${modules.size}"`) && svg.includes('fill="#000"'));
      const drawn = Array.from({ length: modules.size }, () => Array(modules.size).fill(0));
      for (const m of svg.matchAll(/M(\d+) (\d+)h(\d+)v1H(\d+)z/g)) for (let x = +m[1]; x < +m[1] + +m[3]; x++) drawn[+m[2]][x]++;
      assert.deepStrictEqual(drawn, Array.from({ length: modules.size }, (_, y) => Array.from({ length: modules.size }, (_, x) => modules.get(y, x) ? 1 : 0)));
    }
    // The page round the flyer's: four squares clear on every side. The insert's build measures its own (faultsOnPage in scripts/build-kids-insert.js).
    const html = of("flyer")[0].html, square = 156 / modules.size, at = name => Number(new RegExp(`\\.${name}\\{[^}]*?margin-top:([\\d.]+)pt`).exec(html)[1]);
    assert.ok(/\.scan\{[^}]*grid-template-columns:156pt 1fr;gap:23\.5pt/.test(html) && 23.5 >= 4 * square && at("year") >= 4 * square && 39.6 >= 4 * square);
  });
  await test("the flyer as printed is one Letter page a screen reader can follow, with nothing smaller than 10.5 points, one field for a name, and links to these pages alone", async () => {
    const pdf = await PDFDocument.load(fs.readFileSync(path.join(kit.DIR, kit.FLYER_FILE)), { updateMetadata: false });
    const { width, height } = pdf.getPage(0).getSize();
    assert.deepStrictEqual([pdf.getPageCount(), Math.round(width), Math.round(height)], [1, 612, 792]);
    assert.strictEqual(pdf.getTitle(), "Children’s songs for the church year");
    assert.strictEqual(pdf.catalog.lookup(PDFName.of("Lang")).decodeText(), "en");
    const tags = kit.tagsOf(pdf), count = tag => tags.filter(t => t.tag === tag).length;
    assert.deepStrictEqual([count("H1"), count("H2"), count("H3"), count("Figure")], [1, 2, 8, 1]);
    assert.strictEqual(tags.find(t => t.tag === "Figure").alt, "Scan code that opens prayers.dougdevitre.org/kids");
    // Chrome's viewer reads aloud and copies in the order the page is drawn, whatever its tags say.
    const drawn = kit.pageTexts(pdf)[0], rows = listed(of("flyer")[0].html).map(([, title, day, star]) => `${title}${day}${star ? "*" : ""}`.replace(/\s+/g, ""));
    assert.deepStrictEqual(rows.filter(r => !drawn.includes(r)), [], "a song drawn apart from its day");
    assert.ok(drawn.indexOf("*Inmanyparishes") > drawn.indexOf(rows.at(-1)), "the notes are drawn before the songs");
    for (const run of kit.pageRuns(pdf)[0]) assert.ok(run.size >= 10.49, `“${run.text}” is ${run.size.toFixed(2)} points`);
    const fields = pdf.getForm().getFields();
    assert.deepStrictEqual(fields.map(f => [f.getName(), f.constructor.name, f.acroField.getWidgets().length]), [["shared-by", "PDFTextField", 1]]);
    assert.strictEqual(fields[0].acroField.dict.lookup(PDFName.of("TU")).decodeText(), "Shared with you by: the name of your church or school");
    assert.strictEqual(fields[0].acroField.getDefaultAppearance(), "0 g /Helvetica 11 Tf", "a name is typed in another size or not in black");
    // The field stands beside its label, and the words a reader goes by are read from the page itself: the address most of all, for whoever cannot scan the code.
    const runs = kit.pageRuns(pdf)[0], label = runs.find(r => r.text.trim() === "Shared with you by"), box = fields[0].acroField.getWidgets()[0].getRectangle();
    assert.ok(label && box.x > label.x && box.y < label.y && label.y < box.y + box.height, "the field is not beside its label");
    const words = bare(runs.map(r => r.text).join("")), [, tune] = /such as <i>([^<]*)<\/i>/.exec(of("flyer")[0].html);
    for (const said of ["Children’s songs for the church year", "Scan to watch and sing prayers.dougdevitre.org/kids 33 videos in English, two to three minutes each.", "Words on screen, and hand motions under each video.", "At home: after each song, fill in its circle.", "To print: words and motions, or words only, on each song’s page; this flyer, and lessons with coloring pages for"]) assert.ok(words.includes(bare(said)), `“${said}” is not printed`);
    assert.ok(songs.every(g => [2, 3].includes(Math.round(g.duration / 60))), "the songs' length");
    assert.ok(songs.some(g => g.tune === tune), `no song is sung to “${tune}”`);
    const { links, actions } = inside(pdf);
    assert.deepStrictEqual(actions, []);
    // The kids pages twice: from the code and from the address printed beside it.
    assert.deepStrictEqual(links, [...Array(2).fill("https://prayers.dougdevitre.org/kids"), ...songs.map(g => `https://prayers.dougdevitre.org/kids/songs/${g.slug}`)].sort());
  });
  // ---- The bulletin insert.
  const list = words => words.join(", ").replace(/, ([^,]*)$/, " and $1");
  await test("the insert's wheel has the church year's seasons in order, with Pentecost at the end of Easter, each in the site's own colors, and the song its code leads to first sings of them all", () => {
    const { html } = of("insert")[0], { PARTS } = insert, names = PARTS.map(p => p.name), colors = p => p.colors.map(c => c[0]);
    assert.deepStrictEqual(names.filter(n => n !== "Pentecost"), runs(songs).map(r => r.season).filter(s => s !== "All seasons"));
    assert.strictEqual(names.indexOf("Pentecost"), names.indexOf("Easter") + 1);
    assert.deepStrictEqual(PARTS.map(p => p.at), PARTS.map(p => p.at).sort((a, b) => a - b), "the parts do not go round in order");
    assert.deepStrictEqual([...html.matchAll(/<textPath[^>]*>([^<]*)<\/textPath>/g)].map(m => m[1]), names);
    for (const p of PARTS) {
      const said = SEASONS[p.name === "Pentecost" ? "Easter" : p.name].color.toLowerCase().replace("violet", "purple"), [season, day] = said.split(", red at pentecost");
      assert.strictEqual(list(colors(p)), p.name === "Pentecost" && day !== undefined ? "red" : season, p.name);
      // Each word stands in its own part: Easter has the first two thirds of its place, Pentecost the last.
      const [middle, half] = p.name === "Easter" ? [232.5, 30] : p.name === "Pentecost" ? [277.5, 15] : [p.at, 22.5];
      for (const [color, x, y] of p.colors) assert.ok(Math.abs((Math.atan2(x, -y) * 180 / Math.PI - middle + 900) % 360 - 180) < half && Math.hypot(x, y) > 39 && Math.hypot(x, y) < 135, `${p.name}: “${color}” stands in another part`);
    }
    // Holy Week's colors in the order of its days, from the middle out, each in its own band.
    const edges = [39, ...[...html.matchAll(/A(78|110) \1 0 0 0/g)].map(m => +m[1]), 135], holy = PARTS[names.indexOf("Holy Week")].colors;
    assert.strictEqual(edges.length, 4);
    holy.forEach(([color, , y], i) => assert.ok(y - 9 > edges[i] && y < edges[i + 1], `Holy Week: “${color}” is not in band ${i + 1}`));
    // The wheel in words, for whoever cannot see it: the same parts in the same order, and no color out of place.
    const alt = [...html.matchAll(/ role="img" aria-label="([^"]*)"/g)].map(m => m[1]), all = ["purple", "white", "gold", "green", "red"];
    assert.ok(alt.length === 2 && alt[0] === alt[1]);
    const told = alt[0].split(new RegExp(`(${[...new Set(names)].join("|")}): `)).slice(1);
    assert.deepStrictEqual(told.filter((_, i) => i % 2 === 0), names);
    PARTS.forEach((p, i) => assert.deepStrictEqual(all.filter(c => new RegExp(`\\b${c}\\b`).test(told[2 * i + 1])).sort(), [...new Set(colors(p))].sort(), p.name));
    // “Learn these colors in “The Church Year Song,” to the tune of …”
    const sung = songs[0].sheet.flatMap(b => b.rows.map(r => r.t)).join(" ").toLowerCase();
    assert.deepStrictEqual([...new Set(PARTS.flatMap(colors))].filter(c => !sung.includes(c)), []);
    assert.ok(songs[0].tune === "Twinkle, Twinkle, Little Star" && html.includes(`Learn these colors in “${songs[0].title},” to the tune of <i>${songs[0].tune}</i>`));
    // Nothing on it goes out of date.
    const words = html.slice(html.indexOf("<main>")).replace(/<svg class="drawing".*?<\/svg>|<[^>]*>/gs, " ");
    assert.ok(!/\b(19|20)\d\d\b|\b(January|February|March|April|May|June|July|August|September|October|November|December)\b/.test(words), "a date");
  });
  await test("“Which season is it? Scan to see.”: on every Sunday of the fourteen years from 2027, and every day of the first, /kids names the part of the wheel we are in, a Sunday's from the evening before", () => {
    // By the address of the script as it is: the app's service worker would hand a returning visitor an older one.
    const version = crypto.createHash("sha256").update(nowCode).digest("hex").slice(0, 8);
    assert.ok(hub.includes(`<script src="/kids/now.js?${version}" defer></script>`), "/kids does not run now.js as it is (run npm run build:seo)");
    // Two parts share a name: the page says which, by the part before it.
    const names = insert.PARTS.map((p, i, all) => `Now in the church year:\n${p.name}${p.name === "Ordinary Time" ? `, after ${all[i - 1].name}` : ""}`), seen = new Set();
    for (let day = new Date(Date.UTC(2027, 0, 1)); day.getUTCFullYear() < 2041; day = new Date(day.getTime() + 864e5)) {
      if (day.getUTCFullYear() > 2027 && day.getUTCDay()) continue;
      const { season } = now(day);
      assert.ok(names.includes(season), `${day.toISOString().slice(0, 10)}: ${season}`);
      seen.add(season);
    }
    assert.deepStrictEqual([...seen].sort(), [...names].sort());
    for (const [day, hour, name] of [["2026-12-24", 14, "Advent"], ["2026-12-24", 15, "Christmas"], ["2027-01-10", 9, "Christmas"], ["2027-01-11", 9, "Ordinary Time, after Christmas"], ["2027-02-09", 9, "Ordinary Time, after Christmas"], ["2027-02-10", 9, "Lent"], ["2027-03-20", 9, "Lent"], ["2027-03-20", 17, "Holy Week"], ["2027-03-27", 21, "Holy Week"], ["2027-03-28", 9, "Easter"], ["2027-05-15", 9, "Easter"], ["2027-05-15", 17, "Pentecost"], ["2027-05-17", 9, "Ordinary Time, after Pentecost"], ["2027-11-27", 9, "Ordinary Time, after Pentecost"], ["2027-11-27", 17, "Advent"]])
      assert.strictEqual(now(new Date(`${day}T00:00:00Z`), hour).season, `Now in the church year:\n${name}`, `${day}, ${hour}:00`);
  });
  await test("the insert as printed is one landscape Letter page of two copies alike, read out once, with nothing smaller than 10.9 points, one field for a name shown on both, and links to the kids pages alone", async () => {
    const pdf = await PDFDocument.load(fs.readFileSync(path.join(kit.DIR, kit.INSERT_FILE)), { updateMetadata: false });
    const { width, height } = pdf.getPage(0).getSize();
    assert.deepStrictEqual([pdf.getPageCount(), Math.round(width), Math.round(height)], [1, 792, 612]);
    assert.strictEqual(pdf.getTitle(), "Color the church year: a bulletin insert for the children’s songs");
    assert.strictEqual(pdf.catalog.lookup(PDFName.of("Lang")).decodeText(), "en");
    // A screen reader meets one copy: the other is drawn, and left out of the tags.
    const tags = kit.tagsOf(pdf), count = tag => tags.filter(t => t.tag === tag).length;
    assert.deepStrictEqual([count("H1"), count("H2"), count("Figure"), count("Link")], [1, 1, 2, 2]);
    const figures = tags.filter(t => t.tag === "Figure").map(t => t.alt);
    assert.ok(figures[0].startsWith("A wheel to color") && figures[1] === "Scan code that opens prayers.dougdevitre.org/kids", figures.join(" | "));
    const runs = kit.pageRuns(pdf)[0], [left, right] = [runs.filter(r => r.x < 396), runs.filter(r => r.x >= 396)];
    for (const run of runs) assert.ok(run.size >= 10.9, `“${run.text}” is ${run.size.toFixed(2)} points`);
    // The same words in the same places, half a page apart.
    assert.deepStrictEqual(right.map(r => [r.text, Math.round(r.x - 396), Math.round(r.y)]), left.map(r => [r.text, Math.round(r.x), Math.round(r.y)]));
    const words = bare(left.map(r => r.text).join(""));
    for (const said of ["Color the church year Color it all, or begin with the church season we are in now.", "Scan for 33 free songs prayers.dougdevitre.org/kids Sing-along videos for children. Learn these colors in “The Church Year Song,” to the tune of Twinkle, Twinkle, Little Star. No sign-in, no ads and nothing collected. Shared with you by From Stand, a free Christian prayer companion on the web",
      "The church year starts here.", "For white, leave it blank.", "Which season is it? Scan to see.", "No gold? Use yellow.", "Jesus"]) assert.ok(words.includes(bare(said)), `“${said}” is not printed`);
    // Size 0: the app a name is typed in fits it to the rule, and shows it on both copies, beside the label.
    const fields = pdf.getForm().getFields(), widgets = fields[0].acroField.getWidgets().map(w => w.getRectangle());
    assert.deepStrictEqual(fields.map(f => [f.getName(), f.constructor.name, f.acroField.getWidgets().length]), [["shared-by", "PDFTextField", 2]]);
    assert.strictEqual(fields[0].acroField.dict.lookup(PDFName.of("TU")).decodeText(), "Shared with you by: the name of your church or school");
    assert.strictEqual(fields[0].acroField.getDefaultAppearance(), "0 g /Helvetica 0 Tf");
    const labels = runs.filter(r => r.text.trim() === "Shared with you by");
    assert.strictEqual(labels.length, 2);
    labels.forEach((l, i) => assert.ok(widgets[i].x > l.x && widgets[i].x + widgets[i].width <= 396 * (i + 1) - 27 && widgets[i].y < l.y && l.y < widgets[i].y + widgets[i].height, `copy ${i + 1}: the field is not beside its label`));
    assert.deepStrictEqual(inside(pdf), { links: Array(4).fill("https://prayers.dougdevitre.org/kids"), actions: [] });
  });
  await test("the choir book has all 33 songs in church-year order, each as its own choir sheet prints it", () => {
    const book = kit.bookSource(files);
    assert.deepStrictEqual(book.songs.map(s => s.slug), songs.map(g => g.slug));
    assert.strictEqual(book.songs.length, 33);
    const body = html => html.slice(html.indexOf("<body"));
    for (const s of book.songs) {
      const sheet = entry(`choir/${s.slug}.pdf`);
      // The same words and layout as the single sheet, at the size that sheet was fitted to.
      assert.strictEqual(body(s.html), body(of("choir").find(c => c.slug === s.slug).html), s.slug);
      assert.deepStrictEqual([s.type, s.pages], [sheet.type, sheet.pages], s.slug);
      assert.ok(s.html.includes(`:root{--fs:${sheet.type}pt}`) && sheet.type >= 12, s.slug);
      // One run of page numbers: the footer counts on from the page the song starts on.
      assert.ok(s.html.includes(`html{counter-reset:page ${s.start - 1}}`) && s.html.includes(`"Page " counter(page) " of ${book.total}"`), s.slug);
    }
    // The cover, the contents, then song after song with no page between.
    assert.strictEqual(book.songs[0].start, kit.BOOK_FRONT + 1);
    book.songs.forEach((s, i) => assert.strictEqual(s.start + s.pages, i + 1 < book.songs.length ? book.songs[i + 1].start : book.total + 1, s.slug));
    // The contents page: number, title, day and page for every song, in order.
    const rows = [...book.front.matchAll(/<tr data-song="([^"]+)" data-page="(\d+)">(.*?)<\/tr>/g)];
    assert.deepStrictEqual(rows.map(r => r[1]), songs.map(g => g.slug));
    rows.forEach((r, i) => {
      const g = songs[i];
      assert.strictEqual(r[3], `<td class="n">${g.n}</td><td class="title">${esc(g.title)}</td><td class="when">${esc(g.date)}</td><td class="pg">${book.songs[i].start}</td>`, g.slug);
      assert.strictEqual(Number(r[2]), book.songs[i].start, g.slug);
    });
    assert.ok(!/\b(key of|tempo|bpm|vocal range)\b/i.test(body(book.front)) && !body(book.front).includes("—"));
  });
  await test("in the choir book as printed, every song starts on the page its contents page gives, and has a bookmark there", async () => {
    const book = kit.bookSource(files);
    const pdf = await PDFDocument.load(fs.readFileSync(path.join(kit.DIR, kit.BOOK_FILE)));
    assert.strictEqual(pdf.getPageCount(), book.total);
    // Read from the pages themselves: the contents page's own numbers, each song's heading and each footer.
    const texts = kit.pageTexts(pdf);
    assert.deepStrictEqual(kit.bookFaults(texts, book), [], REBUILD);
    const flat = t => t.replace(/[\s·]+/g, "").toLowerCase();
    assert.ok(flat(texts[0]).includes("choirbook") && !/page\d+of\d+/.test(flat(texts[0])), "the cover is page 1, and carries no page number");
    assert.ok(flat(texts[kit.BOOK_FRONT - 1]).includes(flat(`Page ${kit.BOOK_FRONT} of ${book.total}`)));
    for (const s of book.songs) {
      const g = songs.find(x => x.slug === s.slug);
      assert.ok(flat(texts[s.start - 1]).includes(flat(`Choir edition ${over(g).join(" ")} ${g.title}`)), `${s.slug}: page ${s.start}`);
      // A song's second page carries on its words, and no other song's heading.
      for (let p = s.start + 1; p < s.start + s.pages; p++) assert.ok(!flat(texts[p - 1]).includes("choiredition"), `${s.slug}: page ${p}`);
    }
    // The check itself notices a book whose pages have moved.
    const moved = [...texts.slice(0, kit.BOOK_FRONT), texts[kit.BOOK_FRONT + 1], texts[kit.BOOK_FRONT], ...texts.slice(kit.BOOK_FRONT + 2)];
    assert.ok(kit.bookFaults(moved, book).length > 0 && kit.bookFaults(texts.slice(0, -1), book).length > 0);
    // Bookmarks: the contents page, then one for each song, on its first page.
    assert.deepStrictEqual(kit.outlineOf(pdf), [{ title: "Contents", page: kit.BOOK_FRONT }, ...book.songs.map((s, i) => ({ title: `${songs[i].n}. ${songs[i].title}`, page: s.start }))]);
  });
  await test("each song page links both editions, and the grown-ups page links the planner, the choir book, the flyer and the bulletin insert", () => {
    for (const g of songs) {
      const page = read(`kids/songs/${g.slug}.html`);
      // The two files share a name, so the choir edition is saved under one of its own.
      for (const link of [`href="/kids/sheets/${g.slug}.pdf" download>`, `href="/kids/sheets/choir/${g.slug}.pdf" download="${g.slug}-choir-edition.pdf">`]) assert.ok(page.includes(link), `${g.slug}: ${link} (run npm run build:seo)`);
    }
    const grown = read("kids/for-grown-ups.html");
    assert.ok(grown.includes(`href="/kids/sheets/${kit.PLANNER_FILE}" download`), "run npm run build:seo");
    assert.ok(grown.includes(`href="/kids/sheets/${kit.BOOK_FILE}" download`), "run npm run build:seo");
    const section = grown.slice(grown.indexOf("For music directors and choirs")).split("</section>")[0];
    assert.ok(section.includes(kit.PLANNER_FILE) && section.includes(kit.BOOK_FILE), "both are offered under For music directors and choirs");
    const share = grown.slice(grown.indexOf("Share the songs with families")).split("</section>")[0];
    for (const file of [kit.FLYER_FILE, kit.INSERT_FILE]) assert.ok(share.includes(`href="/kids/sheets/${file}" download`), `${file} is offered under Share the songs with families (run npm run build:seo)`);
  });
  if (failed) { console.error(`${failed} failed`); process.exit(1); }
})();
