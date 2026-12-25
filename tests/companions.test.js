// Tests for the workbook's companions (scripts/build-companions.js): the
// small-group leader guide and the hard-moment cards, as published in
// workbook/ by scripts/publish-workbook.js. The files are checked as
// published, so a change to the content or the layout that leaves them behind
// fails here with the command that brings them up to date. Every prayer and
// step on a card has to be the app's own, word for word, in both languages;
// the guide's week-by-week plan has to be the journey's own days; its help
// lines have to be the app's; and a file that has not been released has to
// say so on every page and be linked from nowhere.
//
//   npm run test:unit

const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { PDFDocument, PDFName, PDFDict, PDFArray, PDFStream, PDFRef } = require("pdf-lib");
const { tracks } = require("../content.js");
const { esTracks } = require("../content.es.js");
const { appUi } = require("../ui.js");
const kit = require("../scripts/publish-workbook.js");
const workbook = require("../scripts/build-print-workbook.js");
const companions = require("../scripts/build-companions.js");

const ROOT = path.join(__dirname, "..");
let failures = 0;
async function test(name, fn) {
  try { await fn(); console.log("PASS " + name); }
  catch (e) { failures++; console.log("FAIL " + name); console.log("     " + (e && e.message ? e.message.split("\n")[0] : e)); }
}

const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const unesc = s => s.replace(/&quot;/g, "\"").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const read = rel => fs.readFileSync(path.join(ROOT, rel), "utf8");
/** What a page of a file says: its text, without styles, codes or markup. */
const textOf = html => unesc(html.replace(/<style\b[\s\S]*?<\/style>/g, " ").replace(/<svg\b[\s\S]*?<\/svg>/g, " ").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ");
const count = (s, part) => s.split(part).length - 1;

const FILES = companions.FILES;
const published = kit.readFiles();
const entry = f => published.find(x => x.file === f.file);
// A stand-in code for every address, so the tests can see which one a page carries.
const fakeQr = new Proxy({}, { get: (_, url) => `<svg data-for="${String(url)}"></svg>` });
const htmlFor = (f, reviewed) => companions.buildHtml({ kind: f.kind, lang: f.lang, qr: fakeQr, fontBase: "fonts/", reviewed }).html;
const guide = FILES.find(f => f.kind === "guide");
const cardFiles = FILES.filter(f => f.kind === "cards");
const pagesOf = html => html.split('<section class="page ').slice(1);

// The name of every font a PDF draws with, read from the file itself.
function fontsIn(pdf) {
  const names = new Set();
  for (const [, obj] of pdf.context.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFDict) || obj.lookup(PDFName.of("Type")) !== PDFName.of("Font")) continue;
    const descriptor = obj.lookup(PDFName.of("FontDescriptor"));
    const name = obj.lookup(PDFName.of("BaseFont")) || (descriptor instanceof PDFDict && descriptor.lookup(PDFName.of("FontName"))) || obj.lookup(PDFName.of("Subtype"));
    names.add(String(name).replace(/^\/(?:[A-Z]{6}\+)?/, ""));
  }
  return [...names].sort();
}

/** Everything in a PDF that could run, open, submit, import or launch, and every link it holds. */
function actionsIn(pdf) {
  const found = [], uris = [];
  const seen = new Set();
  const ACTIONS = ["JavaScript", "Launch", "SubmitForm", "ImportData", "ResetForm", "GoToR", "GoToE", "Rendition", "Movie", "Sound", "Hide", "URI"];
  const walk = obj => {
    if (obj instanceof PDFRef) { if (!seen.has(obj.tag)) { seen.add(obj.tag); walk(pdf.context.lookup(obj)); } return; }
    if (obj instanceof PDFStream) return walk(obj.dict);
    if (obj instanceof PDFArray) return obj.asArray().forEach(walk);
    if (!(obj instanceof PDFDict)) return;
    const type = obj.get(PDFName.of("S"));
    if (type instanceof PDFName && ACTIONS.includes(type.decodeText())) (type.decodeText() === "URI" ? uris : found).push(type.decodeText());
    for (const [key, value] of obj.entries()) {
      if (["JS", "AA", "OpenAction", "XFA", "EmbeddedFiles", "AcroForm"].includes(key.decodeText())) found.push(key.decodeText());
      walk(value);
    }
  };
  walk(pdf.context.trailerInfo.Root);
  return { found, uris };
}

// Every string in a table of copy; a function is called with stand-in
// arguments, so its wording is read too.
function strings(value, out = []) {
  const sample = { howto: 2, steady: 3, begin: 4, final: 40, day: () => 6, journey: "J", n: 1, title: "T", ref: "R" };
  if (typeof value === "string") out.push(value);
  else if (typeof value === "function") { try { strings(value(sample, 2, 3), out); } catch (e) { /* needs the real arguments; read from the page instead */ } }
  else if (value && typeof value === "object") for (const v of Object.values(value)) strings(v, out);
  return out;
}

/** A phone number, or any run of three or more digits. */
const numbersIn = text => text.match(/\b1-\d{3}-\d{3}-\d{4}\b|\b\d{3,}\b/g) || [];

(async () => {
  const pdfs = {};
  for (const f of FILES) {
    const file = path.join(kit.KIT_DIR, f.file);
    if (!fs.existsSync(file)) continue;
    const bytes = fs.readFileSync(file);
    pdfs[f.file] = { bytes, pdf: await PDFDocument.load(bytes, { updateMetadata: false }) };
  }

  await test("the three companions are published and recorded, each with the flag it was built with", () => {
    assert.deepStrictEqual(FILES.map(f => [f.kind, f.lang, f.file]), [
      ["guide", "en", "Stand-Leader-Guide.pdf"], ["cards", "en", "Stand-Moment-Cards.pdf"], ["cards", "es", "Stand-Tarjetas-Momentos-Dificiles.pdf"]
    ]);
    for (const f of FILES) {
      assert.strictEqual(typeof f.reviewed, "boolean", `${f.file}: one reviewed flag`);
      const e = entry(f);
      assert.ok(e, `workbook/files.json does not list ${f.file}: run npm run publish:workbook`);
      assert.deepStrictEqual([e.kind, e.lang, e.reviewed], [f.kind, f.lang, f.reviewed], `${f.file}: files.json is behind its flag: run npm run publish:workbook`);
      assert.ok(/^[0-9a-f]{64}$/.test(e.source), `${f.file}: a fingerprint`);
      assert.ok(pdfs[f.file], `${f.file} is missing from workbook/`);
    }
  });

  await test("each published file is current with the content and the layout", async () => {
    const stale = [];
    for (const f of FILES) if (await kit.fingerprint(entry(f)) !== entry(f).source) stale.push(f.file);
    assert.deepStrictEqual(stale, [], "out of date with what they are built from: run npm run publish:workbook, then npm run build:seo");
  });

  await test("each is a PDF of the recorded size, with a page count in range, on US Letter", () => {
    assert.ok(companions.MOMENTS.length >= 6 && companions.MOMENTS.length <= 8, `${companions.MOMENTS.length} moments`);
    for (const f of FILES) {
      const { bytes, pdf } = pdfs[f.file], e = entry(f);
      assert.strictEqual(bytes.subarray(0, 5).toString(), "%PDF-", f.file);
      assert.strictEqual(bytes.length, e.bytes, `${f.file}: ${bytes.length} bytes, files.json says ${e.bytes}`);
      assert.strictEqual(pdf.getPageCount(), e.pages, f.file);
      if (f.kind === "guide") assert.ok(e.pages >= 10 && e.pages <= 14, `the guide has ${e.pages} pages`);
      // One page per moment, after a first page that says what the cards are.
      else assert.strictEqual(e.pages, companions.MOMENTS.length + 1, f.file);
      assert.strictEqual(e.pages, pagesOf(htmlFor(f)).length, `${f.file}: a page spilled onto another`);
      for (const page of pdf.getPages()) assert.deepStrictEqual([Math.round(page.getWidth()), Math.round(page.getHeight())], [612, 792], f.file);
    }
  });

  await test("each is titled, tagged for screen readers in its language, and holds no script, form, action or link", () => {
    for (const f of FILES) {
      const { pdf } = pdfs[f.file];
      assert.strictEqual(pdf.getTitle(), companions.docTitle(f.kind, f.lang), f.file);
      assert.ok(pdf.catalog.has(PDFName.of("StructTreeRoot")), `${f.file}: tagged`);
      assert.strictEqual(pdf.catalog.lookup(PDFName.of("Lang")).decodeText(), f.lang, f.file);
      const { found, uris } = actionsIn(pdf);
      assert.deepStrictEqual(found, [], `${f.file}: no script, form or action`);
      assert.deepStrictEqual(uris, [], `${f.file}: no links`);
      const html = htmlFor(f);
      assert.ok(!/<a\b|<script\b|<form\b|<input\b|href=/.test(html), `${f.file}: markup that links or runs`);
    }
  });

  await test("only the repo's own fonts: in the pages' styles and in the files themselves", () => {
    for (const f of FILES) {
      const html = htmlFor(f);
      assert.ok(!/src="https?:/.test(html) && !/url\(["']?https?:/.test(html), `${f.file}: something from the network`);
      const faces = [...html.matchAll(/@font-face\{font-family:"([^"]+)";src:url\("([^"]+)"\)/g)];
      assert.ok(faces.length >= 4, f.file);
      for (const [, family, src] of faces) {
        assert.ok(/^Stand(Sans|Serif)$/.test(family), `${f.file}: ${family}`);
        assert.ok(fs.existsSync(path.join(ROOT, src)), `${f.file}: ${src} is not in fonts/`);
      }
      const style = html.match(/<style>([\s\S]*?)<\/style>/)[1].replace(/@font-face\{[^}]*\}/g, "");
      const used = [...style.matchAll(/font(?:-family)?:[^;}]*/g)].flatMap(m => m[0].match(/"[^"]+"/g) || []);
      assert.ok(used.length > 10, f.file);
      for (const family of used) assert.ok(/^"Stand(Sans|Serif)"$/.test(family), `${f.file}: ${family}`);
      assert.ok(!/\b(Helvetica|Arial|Times|Georgia|sans-serif|monospace)\b/.test(style), `${f.file}: a system font`);
      const fonts = fontsIn(pdfs[f.file].pdf);
      assert.ok(fonts.length >= 3, `${f.file}: ${fonts}`);
      for (const name of fonts) assert.ok(/^Source(Sans3|Serif4)-/.test(name), `${f.file}: drawn with ${name}`);
    }
  });

  /* ---------- the cards ---------- */

  // The content files as they are written, for the word-for-word check.
  const sources = { en: read("content.js") + read("content-journeys.js"), es: read("content.es.js") };
  const inSource = (lang, s) => sources[lang].includes(s) || sources[lang].includes(JSON.stringify(s).slice(1, -1)) || sources[lang].includes(s.replace(/'/g, "\\'"));

  await test("every card's prayer and step is the app's own, word for word, in English and in Spanish", () => {
    const seen = new Set();
    for (const m of companions.MOMENTS) {
      assert.ok(!seen.has(`${m.track} ${m.day}`), `${m.id}: a day used twice`);
      seen.add(`${m.track} ${m.day}`);
      for (const lang of ["en", "es"]) {
        const day = (lang === "es" ? esTracks : tracks)[m.track].days[m.day - 1];
        assert.ok(day, `${m.id}: no ${lang} ${m.track} day ${m.day}`);
        const card = companions.cardFor(m, lang);
        assert.strictEqual(card.prayer, day[4], `${lang} ${m.id}: the prayer`);
        assert.strictEqual(card.step, day[6], `${lang} ${m.id}: the step`);
        for (const [what, s] of [["prayer", card.prayer], ["step", card.step], ["day title", card.dayTitle]]) {
          assert.ok(s.length >= 3 && inSource(lang, s), `${lang} ${m.id}: its ${what} is not in the content files as written: “${s.slice(0, 50)}”`);
        }
      }
      // The Spanish card is the same day's Spanish text, not the English.
      assert.notStrictEqual(companions.cardFor(m, "es").prayer, companions.cardFor(m, "en").prayer, m.id);
    }
  });

  await test("each card prints its title, one line, the prayer and the step whole, and says where they come from", () => {
    for (const f of cardFiles) {
      const C = companions.CARDS_COPY[f.lang];
      const pages = pagesOf(htmlFor(f));
      const cards = companions.cardsFor(f.lang);
      assert.strictEqual(pages.length, cards.length + 1);
      cards.forEach((c, i) => {
        const page = pages[i + 1], name = `${f.lang} ${c.id}`;
        assert.ok(page.includes(`data-card="${c.id}"`), `${name}: on page ${i + 2}`);
        assert.ok(page.includes(`<h1 class="card-title">${esc(c.title)}</h1>`), `${name}: its title`);
        assert.ok(page.includes(`<p class="card-line">${esc(c.line)}</p>`), `${name}: its line`);
        assert.ok(page.includes(`<p class="card-prayer" data-quote="prayer">${esc(c.prayer)}</p>`), `${name}: the prayer, whole`);
        assert.ok(page.includes(`<p class="card-step" data-quote="step">${esc(c.step)}</p>`), `${name}: the step, whole`);
        assert.strictEqual(count(page, "data-quote="), 2, `${name}: one prayer and one step`);
        const from = C.from({ journey: c.journey, n: c.day, title: c.dayTitle, ref: c.ref });
        assert.ok(page.includes(esc(from)), `${name}: its source`);
        for (const part of [c.journey, String(c.day), c.dayTitle, c.ref]) assert.ok(from.includes(part), `${name}: the source names ${part}`);
        // The code opens that day, in that journey, in the card's language.
        assert.ok(page.includes(`data-for="${workbook.appLink(f.lang, c.day, c.track)}"`), `${name}: its code`);
        assert.strictEqual(c.title.length <= 48 && c.line.split(/\s+/).length <= 20, true, `${name}: a short title and one short line`);
      });
    }
  });

  await test("every page of the cards has the app's address and its page number in the footer", () => {
    for (const f of cardFiles) {
      pagesOf(htmlFor(f)).forEach((page, i) => {
        const foot = (page.match(/<footer>[\s\S]*?<\/footer>/) || [""])[0];
        assert.ok(foot.includes(companions.HOST), `${f.lang} page ${i + 1}: the address`);
        assert.ok(foot.includes(`<span class="num">${i + 1}</span>`), `${f.lang} page ${i + 1}: its number`);
      });
    }
  });

  await test("the cards carry the app's help lines: all of them on the first page, 988 and 911 on each card", () => {
    for (const f of cardFiles) {
      const ui = appUi[f.lang];
      const pages = pagesOf(htmlFor(f));
      assert.ok(pages[0].includes(workbook.supportHtml(f.lang)), `${f.lang}: the first page`);
      for (const page of pages.slice(1)) {
        assert.ok(page.includes(companions.cardHelp(f.lang)), f.lang);
        for (const key of ["sos.supportIntro", "sos.lifeline", "sos.emergency"]) assert.ok(page.includes(esc(ui[key])), `${f.lang}: ${key}`);
        const help = textOf(page.match(/<p class="help">[\s\S]*?<\/p>/)[0]);
        assert.deepStrictEqual([...new Set(numbersIn(help))].sort(), ["911", "988"], `${f.lang}: ${help}`);
      }
    }
  });

  /* ---------- the guide ---------- */

  const guideHtml = htmlFor(guide);
  const guidePages = pagesOf(guideHtml);
  const plan = companions.meetingPlan();

  await test("the guide's crisis numbers are exactly the app's, in the app's own words", () => {
    const support = workbook.supportHtml("en");
    assert.ok(count(guideHtml, support) >= 2, "the app's help lines, on the danger page and on the handout");
    const appNumbers = new Set(numbersIn(textOf(support)));
    for (const n of ["988", "741741", "1-800-799-7233", "1-800-422-4453", "911", "88788"]) assert.ok(appNumbers.has(n), `the app's help lines no longer give ${n}`);
    // Everything the guide says, but its edition's year and the days' chapter-and-verse.
    const said = textOf(guideHtml.replace(/<td class="d-r">[^<]*<\/td>/g, " ")).split(companions.GUIDE_COPY.edition).join(" ");
    const strangers = [...new Set(numbersIn(said))].filter(n => !appNumbers.has(n));
    assert.deepStrictEqual(strangers, [], "a number the app does not carry");
    for (const n of ["988", "741741", "1-800-799-7233", "1-800-422-4453", "911"]) assert.ok(said.includes(n), n);
    // The only addresses are the site's own and the app's helpline finder.
    const domains = [...new Set(said.match(/\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:org|com|net|gov)\b/g) || [])].sort();
    assert.deepStrictEqual(domains, ["findahelpline.com", companions.HOST].sort());
  });

  await test("the guide says what it is not, sends leaders to their own safeguarding rules, and claims no church's approval", () => {
    const said = textOf(guideHtml);
    for (const s of ["It is not counseling or therapy.", "It is not legal advice.", "It is not a substitute for professional help",
      "Follow your organization’s safeguarding rules and local law.", "This guide has not been reviewed or approved by any church or denomination."]) {
      assert.ok(said.includes(s), s);
    }
    assert.ok(said.includes(appUi.en["sos.disclaimer"]), "what Stand is not, in the app's words");
    for (const s of ["No one has to speak.", "No cross-talk, and no advice.", "Do not ask anyone to describe the other party", "When someone is overwhelmed"]) assert.ok(said.includes(s), s);
    assert.ok(!/\b(endorsed|imprimatur|nihil obstat|approved by the)\b/i.test(said), "a claim of approval");
  });

  await test("the week-by-week plan is the journey's own: every day once, with its title, reference and declaration, under its week", () => {
    const track = tracks[companions.JOURNEY];
    assert.strictEqual(plan.meetings.length, 6);
    assert.deepStrictEqual(plan.meetings.slice(1).flatMap(m => m.days.map(d => d.n)), track.days.map((_, i) => i + 1), "each of the thirty days, once, in order");
    plan.meetings.slice(1).forEach((m, i) => {
      assert.strictEqual(`${m.label} · ${m.theme}`, track.weeks[i], `meeting ${m.n}`);
      const page = guidePages.find(p => p.includes(esc(companions.GUIDE_COPY.meetingOf(m.n, 6))));
      assert.ok(page && page.includes(`<h1 class="page-title">${esc(m.theme)}</h1>`), `meeting ${m.n}: its page is titled with the week's own name`);
      for (const d of m.days) {
        const [title, ref, , , , declaration] = track.days[d.n - 1];
        assert.ok(page.includes(`<td class="d-n">${d.n}</td><td class="d-t">${esc(title)}</td><td class="d-r">${esc(ref)}</td><td class="d-d">${esc(declaration)}</td>`), `Day ${d.n}`);
      }
    });
    assert.deepStrictEqual(plan.meetings.map(m => m.days.length), [0, 7, 7, 7, 8, 1]);
  });

  await test("every workbook page the guide names is where the workbook has it", () => {
    const kinds = workbook.buildHtml({ qr: fakeQr, lang: "en", journey: companions.JOURNEY, fontBase: "fonts/" }).pages;
    assert.strictEqual(kinds[plan.pages.howto - 1], "howto");
    assert.strictEqual(kinds[plan.pages.steady - 1], "steady");
    assert.strictEqual(kinds[plan.pages.begin - 1], "begin");
    assert.strictEqual(kinds[plan.pages.final - 1], "final");
    const dayPages = kinds.map((k, i) => k === "day" ? i + 1 : 0).filter(Boolean);
    for (let n = 1; n <= 30; n++) {
      assert.strictEqual(plan.pages.day(n), dayPages[n - 1]);
      assert.ok(guideHtml.includes(`<td class="d-p">${dayPages[n - 1]}</td>`), `Day ${n}'s page`);
    }
    plan.meetings.forEach((m, i) => {
      assert.strictEqual(kinds[m.lookBack - 1], i === 0 ? "begin" : i === 5 ? "final" : "week", `meeting ${m.n} looks back on page ${m.lookBack}`);
      assert.strictEqual(m.prayerPage, dayPages[m.prayer.n - 1], `meeting ${m.n}'s prayer`);
      assert.ok(guideHtml.includes(esc(companions.GUIDE_COPY.pray(m.prayer, m.prayerPage))), `meeting ${m.n}'s prayer`);
    });
  });

  await test("each meeting has three open questions that name only days the group has read, and the session adds up", () => {
    plan.meetings.forEach((m, i) => {
      assert.strictEqual(m.questions.length, 3, `meeting ${m.n}`);
      for (const q of m.questions) {
        assert.ok(/\?$/.test(q), `meeting ${m.n}: “${q}” is not a question`);
        assert.ok(guideHtml.includes(`<li>${esc(q)}</li>`), `meeting ${m.n}: “${q.slice(0, 40)}”`);
        // Open: not one that "yes" or "no" answers.
        assert.ok(!/^(Do|Did|Are|Is|Was|Were|Have|Has|Can|Could|Will|Would)\b/.test(q.split(". ").pop()), `meeting ${m.n}: “${q}” is a yes-or-no question`);
      }
      const named = m.questions.flatMap(q => [...q.matchAll(/\bDay (\d+)\b/g)].map(x => Number(x[1])));
      const read = i === 0 ? [1] : i === 5 ? [1, 30] : m.days.map(d => d.n);
      for (const n of named) assert.ok(read.includes(n), `meeting ${m.n} asks about Day ${n}`);
    });
    assert.strictEqual(companions.SESSION.reduce((a, [minutes]) => a + minutes, 0), companions.SESSION_MINUTES);
    let clock = 0;
    for (const [minutes, title] of companions.SESSION) {
      const start = `${Math.floor(clock / 60)}:${String(clock % 60).padStart(2, "0")}`;
      assert.ok(guideHtml.includes(`<td class="t-start">${start}</td><td class="t-min">${minutes}</td><td><b>${esc(title)}.</b>`), `${start} ${title}`);
      clock += minutes;
    }
    assert.ok(guideHtml.includes(`${companions.SESSION_MINUTES} minutes`));
  });

  await test("the group agreement is one text, printed in the guide and on the first meeting's handout", () => {
    const list = companions.AGREEMENT.map(s => `<li>${esc(s)}</li>`).join("");
    assert.strictEqual(count(guideHtml, list), 2);
    const handout = guidePages[guidePages.length - 1];
    assert.ok(handout.startsWith("handout") && handout.includes(list), "the handout is the last page, on one page");
    assert.ok(handout.includes(workbook.supportHtml("en")), "the handout carries the help lines");
    assert.ok(/No one has to speak/.test(list) && /We do not describe other people or the details of anyone’s case/.test(list));
  });

  await test("every page of the guide has a page number in its footer", () => {
    guidePages.forEach((page, i) => {
      if (i === 0) return assert.ok(page.includes(`${companions.HOST} · 1</span>`), "the cover's foot");
      assert.ok(page.includes(`<span class="num">${i + 1}</span>`), `page ${i + 1}`);
    });
  });

  /* ---------- preview, and release ---------- */

  const NOTES = { en: /Preview/, es: /Vista previa/ };
  const copyOf = f => f.kind === "guide" ? companions.GUIDE_COPY : companions.CARDS_COPY[f.lang];

  await test("a file that is not released says so on its first page and in every footer; a released one says nothing", () => {
    for (const f of FILES) {
      const C = copyOf(f);
      const draft = htmlFor(f, false), pages = pagesOf(draft);
      assert.ok(pages[0].includes(`<p class="preview">${esc(C.preview)}</p>`), `${f.file}: the note on its first page`);
      assert.ok(NOTES[f.lang].test(C.preview) && NOTES[f.lang].test(C.previewFoot), f.file);
      pages.forEach((page, i) => assert.ok(page.includes(`<span class="preview-foot">${esc(C.previewFoot)}</span>`), `${f.file}: page ${i + 1}'s footer`));
      const released = htmlFor(f, true);
      assert.ok(!NOTES[f.lang].test(textOf(released)) && !released.includes('class="preview'), `${f.file}: a released file still says it is a preview`);
      assert.strictEqual(pagesOf(released).length, pages.length, f.file);
      // The file as published follows its flag.
      assert.strictEqual(htmlFor(f), f.reviewed ? released : draft, f.file);
    }
  });

  await test("each file has its own edition line beside its flag, a month and a year in its language, printed once on its first page; a new month on one line changes that file alone", () => {
    const MONTHS = {
      en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
      es: ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"]
    };
    // Which edition it is, then the month and the year, as the language writes them.
    const LINE = {
      en: new RegExp(`\\bedition, (${MONTHS.en.join("|")}) 20\\d\\d\\.$`),
      es: new RegExp(`\\bedición, (${MONTHS.es.join("|")}) de 20\\d\\d\\.$`)
    };
    for (const f of FILES) {
      // A file is released on its own, so the month is its own: one line for each file, not one for each language.
      assert.ok(typeof f.edition === "string" && LINE[f.lang].test(f.edition), `${f.file}: “${f.edition}”`);
      assert.strictEqual(copyOf(f).edition, f.edition, `${f.file} prints another file's edition line`);
      for (const reviewed of [false, true]) {
        const pages = pagesOf(htmlFor(f, reviewed));
        const where = `${f.file}, ${reviewed ? "released" : "a preview"}`;
        assert.deepStrictEqual(pages.map(p => count(p, `<p class="edition">${esc(f.edition)}</p>`)), pages.map((p, i) => i ? 0 : 1), where);
        assert.strictEqual(count(pages.join(""), 'class="edition"'), 1, where);
      }
    }
    // Releasing one file in a later month must not date another again: each line reaches its own file and no other.
    for (const f of FILES) {
      const before = FILES.map(x => htmlFor(x)), was = f.edition;
      f.edition = was.replace(/20\d\d/, "2099");
      try {
        FILES.forEach((x, i) => assert.strictEqual(htmlFor(x) !== before[i], x === f,
          x === f ? `${f.file}: a new month on its line does not reach its first page` : `a new month on ${f.file}'s line changes ${x.file}`));
      } finally { f.edition = was; }
    }
  });

  const W = { details: ({ pages, paper, size }) => `PDF · ${pages} · ${paper} · ${size}`, size: bytes => `${bytes} B`, paper: "US Letter" };
  const linksIn = html => [...html.matchAll(/<a\b[^>]*\bhref="\/workbook\/([^"]+)"[^>]*>/g)].map(m => ({ file: m[1], tag: m[0] }));

  await test("the download pages offer a companion only once it is released: both states", () => {
    const flags = reviewed => FILES.map(f => ({ ...f, reviewed }));
    const records = reviewed => published.map(f => "reviewed" in f ? { ...f, reviewed } : f);
    // Nothing released: nothing offered, and no section at all.
    for (const lang of ["en", "es"]) {
      assert.deepStrictEqual(companions.offered(lang, flags(false)), []);
      assert.strictEqual(companions.pageSection(lang, records(false), W, flags(false)), "");
    }
    // All released: each language's page offers its cards, and both the guide.
    const want = { en: ["Stand-Leader-Guide.pdf", "Stand-Moment-Cards.pdf"], es: ["Stand-Leader-Guide.pdf", "Stand-Tarjetas-Momentos-Dificiles.pdf"] };
    for (const lang of ["en", "es"]) {
      const section = companions.pageSection(lang, records(true), W, flags(true));
      const links = linksIn(section);
      assert.deepStrictEqual(links.map(l => l.file), want[lang], lang);
      for (const l of links) assert.ok(/\sdownload[\s>]/.test(l.tag) && l.tag.includes('type="application/pdf"'), `${lang}: ${l.file} is a download`);
      assert.ok(section.includes(esc(companions.PAGE_COPY[lang].heading)), lang);
      for (const file of want[lang]) assert.ok(section.includes(`PDF · ${published.find(f => f.file === file).pages} · US Letter`), `${lang}: ${file}'s pages`);
    }
    // The guide is in English: the Spanish page says so and marks where the link leads (hreflang).
    // The link's own words are Spanish, so it has no lang of its own.
    const es = linksIn(companions.pageSection("es", records(true), W, flags(true)))[0];
    assert.ok(/\shreflang="en"/.test(es.tag) && !/\slang=/.test(es.tag), es.tag);
    assert.ok(/inglés/.test(companions.PAGE_COPY.es.guide.heading) && /inglés/.test(companions.PAGE_COPY.es.guide.button));
    // One released at a time: only that one.
    const one = FILES.map(f => ({ ...f, reviewed: f.kind === "cards" && f.lang === "es" }));
    assert.deepStrictEqual(companions.offered("es", one).map(f => f.file), ["Stand-Tarjetas-Momentos-Dificiles.pdf"]);
    assert.deepStrictEqual(companions.offered("en", one), []);
    // A flag flipped without publishing fails the page build, naming the command.
    assert.throws(() => companions.pageSection("en", records(false), W, flags(true)), /npm run publish:workbook/);
  });

  await test("the section's heading names only what the page offers, and only the English guide on the Spanish page is marked as English: every combination, both pages", () => {
    const [guide, cardsEn, cardsEs] = ["Stand-Leader-Guide.pdf", "Stand-Moment-Cards.pdf", "Stand-Tarjetas-Momentos-Dificiles.pdf"];
    assert.deepStrictEqual(FILES.map(f => f.file), [guide, cardsEn, cardsEs]);
    const BOTH = { en: "For a group, and for a hard moment", es: "Para un grupo y para un momento difícil" };
    const GROUP = { en: "For a group", es: "Para un grupo" };
    const MOMENT = { en: "For a hard moment", es: "Para un momento difícil" };
    // [the files released, the English page's heading and files, the Spanish page's]; null where a page has no section.
    const cases = [
      [[], null, null],
      [[guide], [GROUP, [guide]], [GROUP, [guide]]],
      [[cardsEn], [MOMENT, [cardsEn]], null],
      [[cardsEs], null, [MOMENT, [cardsEs]]],
      [[guide, cardsEn], [BOTH, [guide, cardsEn]], [GROUP, [guide]]],
      [[guide, cardsEs], [GROUP, [guide]], [BOTH, [guide, cardsEs]]],
      [[cardsEn, cardsEs], [MOMENT, [cardsEn]], [MOMENT, [cardsEs]]],
      [[guide, cardsEn, cardsEs], [BOTH, [guide, cardsEn]], [BOTH, [guide, cardsEs]]]
    ];
    assert.strictEqual(new Set(cases.map(c => c[0].join())).size, 2 ** FILES.length);
    for (const [released, en, es] of cases) {
      const flags = FILES.map(f => ({ ...f, reviewed: released.includes(f.file) }));
      const records = published.map(f => "reviewed" in f ? { ...f, reviewed: released.includes(f.file) } : f);
      for (const [lang, want] of [["en", en], ["es", es]]) {
        const where = `${lang}, released: ${released.join(", ") || "none"}`;
        const section = companions.pageSection(lang, records, W, flags);
        if (!want) { assert.strictEqual(section, "", where); continue; }
        const [heading, files] = want;
        const headings = [...section.matchAll(/<h2>([^<]*)<\/h2>/g)].map(m => m[1]);
        assert.deepStrictEqual(headings, [esc(heading[lang])], `${where}: the heading is “${headings.join("”, “")}”`);
        const links = linksIn(section);
        assert.deepStrictEqual(links.map(l => l.file), files, where);
        for (const l of links) {
          // A link's words are in the page's language, so none has a lang; hreflang says where it leads, when that differs.
          assert.ok(!/\slang=/.test(l.tag), `${where}: ${l.file} has a lang`);
          assert.strictEqual((l.tag.match(/\shreflang="([^"]*)"/) || [])[1], lang === "es" && l.file === guide ? "en" : undefined, `${where}: ${l.file}`);
        }
      }
    }
  });

  await test("as committed: no page links to a companion that is not released, and the download pages offer the released ones", () => {
    const html = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "*.html"], { cwd: ROOT, encoding: "utf8" })
      .split("\n").filter(f => f && !f.startsWith(".review/") && !f.startsWith(".workbook/"));
    assert.ok(html.length > 250, `only ${html.length} pages`);
    const pages = Object.fromEntries(html.map(f => [f, read(f)]));
    for (const f of FILES.filter(x => !x.reviewed)) {
      const naming = html.filter(p => pages[p].includes(f.file));
      assert.deepStrictEqual(naming, [], `${f.file} is a preview, and a page names it`);
    }
    for (const [lang, page] of [["en", "workbook/index.html"], ["es", "es/cuaderno/index.html"]]) {
      const linked = linksIn(pages[page]).map(l => l.file).filter(file => FILES.some(f => f.file === file));
      assert.deepStrictEqual(linked, companions.offered(lang).map(f => f.file), `${page}: run npm run build:seo`);
    }
    // Neither the sitemap nor the service worker's list names a file.
    for (const f of FILES) assert.ok(!read("sitemap.xml").includes(f.file) && !read("sw.js").includes(f.file), f.file);
  });

  await test("the files are sent as downloads and kept out of search results, whatever their flag", () => {
    const vercel = JSON.parse(read("vercel.json"));
    const rule = vercel.headers.find(h => h.source === "/workbook/:file");
    assert.ok(rule, "no header rule for /workbook/:file");
    assert.deepStrictEqual(Object.fromEntries(rule.headers.map(h => [h.key, h.value])), { "Content-Disposition": "attachment", "X-Robots-Tag": "noindex" });
    // ":file" stands for one part of a path, which is all each name is.
    for (const f of FILES) assert.ok(/^[A-Za-z0-9-]+\.pdf$/.test(f.file), f.file);
    assert.ok(read("sw.js").includes('if (url.pathname.startsWith("/workbook/")) return;'));
  });

  /* ---------- the words ---------- */

  await test("the files' own words: no dashes for pauses, curly apostrophes, no author's name or address", () => {
    const own = strings([companions.GUIDE_COPY, companions.CARDS_COPY, companions.PAGE_COPY, companions.AGREEMENT, companions.SESSION, companions.MEETINGS,
      companions.MOMENTS.map(m => [m.en, m.es])]).filter(s => !Object.values(require("../scripts/web-source.json")).includes(s));
    assert.ok(own.length > 150, `${own.length} strings`);
    const bad = [];
    for (const s of own) {
      // The titles name the app ("Stand — …"), as the workbook's own do.
      if (/—/.test(s) && !/^Stand — /.test(s)) bad.push(`an em dash: “${s.slice(0, 50)}”`);
      if (/[A-Za-zÀ-ÿ]'[A-Za-zÀ-ÿ]/.test(s)) bad.push(`a straight apostrophe: “${s.slice(0, 50)}”`);
      if (/\b(organisation|counselling|colour|behaviour)\b/i.test(s)) bad.push(`British spelling: “${s.slice(0, 50)}”`);
    }
    assert.deepStrictEqual(bad, []);
    for (const f of FILES) {
      const html = htmlFor(f);
      assert.ok(!/[\w.+-]+@[\w-]+\.[a-z]{2,}/i.test(textOf(html)), `${f.file}: an email address`);
      assert.ok(!/\b(Claude|Anthropic|ChatGPT|OpenAI|GPT|AI-generated|language model)\b/i.test(html), `${f.file}: names a tool`);
    }
    // The Spanish cards speak to the reader without gender, as the app does.
    for (const m of companions.MOMENTS) assert.ok(!/\b(solo|sola|tranquilo|tranquila|listo|lista|cansado|cansada)\b/i.test(`${m.es.title} ${m.es.line}`), m.id);
  });

  if (failures) { console.log(`\n${failures} failing`); process.exit(1); }
  console.log("\nAll companion tests passed.");
})();
