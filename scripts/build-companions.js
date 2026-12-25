#!/usr/bin/env node
// Two companions to the 30-day workbook, printed the way the workbook is:
//
//   Stand-Leader-Guide.pdf                  a guide for a volunteer leading a
//                                           small group through the workbook
//                                           (English)
//   Stand-Moment-Cards.pdf                  one page per hard moment, in large
//   Stand-Tarjetas-Momentos-Dificiles.pdf   type, for a bag or the fridge
//                                           (English, Spanish)
//
//   npm run build:companions                → all three, in .workbook/
//   npm run build:companions -- --lang es   → the Spanish cards only
//   CHROMIUM_PATH=/path/to/chrome npm run build:companions
//
// The copies the site serves are built by npm run publish:workbook into
// workbook/, with the workbooks and the flyers, and recorded in
// workbook/files.json (scripts/publish-workbook.js).
//
// `reviewed`, in FILES below, says whether a file is released. While it is
// false the PDF says it is a preview on its first page and in every footer,
// and no page on the site links to it, though anyone given its address can
// open it (vercel.json sends everything under /workbook/ as a download and
// keeps it out of search results). Setting it to true and running
// npm run publish:workbook and npm run build:seo takes the note off and
// offers the file on the workbook's download pages.
//
// The guide's week-by-week plan is read from content.js: the days, their
// titles, references and declarations, the journey's own week labels, and
// the workbook page each one is on (scripts/build-print-workbook.js). The
// help lines are the app's own, from ui.js, as the workbook prints them.
//
// On the cards, every prayer and every step is the app's, word for word:
// MOMENTS names a journey and a day, and the card prints that day's prayer
// and practice from content.js (content.es.js in Spanish). Only the title
// and the one line under it are written here.
//
// Pages are fixed-size boxes printed by Chromium, like the workbook's; the
// build fails, naming the page, if anything runs off one.

const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const { tracks } = require("../content.js");
const { appUi } = require("../ui.js");
const web = require("./web-source.json");
const workbook = require("./build-print-workbook.js");
const { SITE, OUT_DIR, journeyFor, appLink, daysFor, weekGroups, makeQr, supportHtml, fontCss } = workbook;

const HOST = new URL(SITE).host;

// The three files, each on its own line: its flag, and the edition line it
// prints on its first page. A file is released on its own, so its month is
// checked on its own line when its flag is set (README, "Releasing a
// preview"). The other two lines stay as they are, and those files are not
// printed again.
const FILES = [
  { kind: "guide", lang: "en", file: "Stand-Leader-Guide.pdf", reviewed: false, edition: "First edition, December 2026." },
  { kind: "cards", lang: "en", file: "Stand-Moment-Cards.pdf", reviewed: false, edition: "First edition, December 2026." },
  { kind: "cards", lang: "es", file: "Stand-Tarjetas-Momentos-Dificiles.pdf", reviewed: false, edition: "Primera edición, diciembre de 2026." }
];
const fileFor = (kind, lang) => FILES.find(f => f.kind === kind && f.lang === lang);

/** The companions a language's download page offers: the released ones in
 *  that language, and the released guide on both (it is in English only). */
function offered(lang, files = FILES) {
  return files.filter(f => f.reviewed && (f.lang === lang || f.kind === "guide"));
}

const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// What a download page says about each companion, once it is released.
const PAGE_COPY = {
  en: {
    kicker: "Also to print", heading: "For a group, and for a hard moment", headingGuide: "For a group", headingCards: "For a hard moment",
    guide: { heading: "Small-group leader guide", body: () => "For a volunteer leading a group through the 30-day workbook in six meetings: how to set up the group, a plan for each meeting, questions for each week, and what to do when someone needs more help.", button: "Download the leader guide" },
    cards: { heading: "Hard-moment cards", body: n => `${n} cards in large type, one for each hard moment, each with a prayer and one step from the app. For a bag, the car or the fridge.`, button: "Download the cards" }
  },
  es: {
    kicker: "También para imprimir", heading: "Para un grupo y para un momento difícil", headingGuide: "Para un grupo", headingCards: "Para un momento difícil",
    guide: { heading: "Guía para acompañar un grupo pequeño (en inglés)", body: () => "Para una persona voluntaria que acompaña a un grupo por el cuaderno de 30 días en seis encuentros: cómo organizar el grupo, un plan para cada encuentro, preguntas para cada semana y qué hacer cuando alguien necesita más ayuda. Por ahora está solo en inglés.", button: "Descargar la guía (en inglés)" },
    cards: { heading: "Tarjetas para momentos difíciles", body: n => `${n} tarjetas en letra grande, una para cada momento difícil, cada una con una oración y un paso tomados de la app. Para el bolso, el auto o el refrigerador.`, button: "Descargar las tarjetas" }
  }
};

/**
 * The section a language's download page gives the companions: a card and a
 * download link for each one offered(lang) lists, or nothing at all while
 * none is released. `published` is workbook/files.json's list, for each
 * file's pages and size; `details`, `size` and `paper` are the page's own
 * (scripts/build-day-pages.js), so a companion's line reads like a workbook's.
 * On the Spanish page the link to the guide says the file is in English
 * (hreflang); the link's own words are Spanish, so it carries no lang.
 */
function pageSection(lang, published, { details, size, paper }, files = FILES) {
  const list = offered(lang, files);
  if (!list.length) return "";
  const P = PAGE_COPY[lang];
  const cards = list.map(c => {
    const f = published.find(x => x.file === c.file);
    if (!f || f.reviewed !== c.reviewed) throw new Error(`workbook/files.json is behind ${c.file}: run npm run publish:workbook`);
    const E = P[c.kind];
    return `          <div class="feature-card download-card">
            <h3>${esc(E.heading)}</h3>
            <p>${esc(E.body(MOMENTS.length))}</p>
            <a class="complete-button" href="/workbook/${f.file}" download type="application/pdf"${f.lang === lang ? "" : ` hreflang="${f.lang}"`}>${esc(E.button)}</a>
            <p class="landing-fineprint">${esc(details({ pages: f.pages, paper, size: size(f.bytes) }))}</p>
          </div>`;
  });
  // The heading names only what the page offers: the guide, the cards, or both.
  const kinds = new Set(list.map(c => c.kind));
  const heading = kinds.size > 1 ? P.heading : kinds.has("guide") ? P.headingGuide : P.headingCards;
  return `
      <section class="landing-section">
        <p class="section-kicker">${esc(P.kicker)}</p>
        <h2>${esc(heading)}</h2>
        <div class="feature-grid">
${cards.join("\n")}
        </div>
      </section>`;
}

const STAR = `<svg class="star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0L14.6 9.4L24 12L14.6 14.6L12 24L9.4 14.6L0 12L9.4 9.4Z"/></svg>`;

/* ------------------------------------------------------------------ */
/* The hard-moment cards                                               */
/* ------------------------------------------------------------------ */

// Each moment, and the day of the app that speaks to it. The prayer and the
// step printed on the card are that day's own; nothing here is a prayer.
const MOMENTS = [
  { id: "court", track: "core", day: 28,
    en: { title: "Before a court date", line: "Today’s outcome is not yours to carry alone. Read this slowly, aloud if you can." },
    es: { title: "Antes de una cita en el tribunal", line: "Hoy no tienes que cargar el resultado a solas. Lee esto despacio, en voz alta si puedes." } },
  { id: "meeting", track: "core", day: 4,
    en: { title: "Before a hard meeting or handoff", line: "You are about to be somewhere tense. Take one slow breath before you go in." },
    es: { title: "Antes de un encuentro o una entrega difícil", line: "Vas a estar en un lugar tenso. Respira despacio una vez antes de entrar." } },
  { id: "message", track: "core", day: 15,
    en: { title: "After a difficult message", line: "Nothing has to be answered in this minute." },
    es: { title: "Después de un mensaje difícil", line: "No hace falta responder en este minuto." } },
  { id: "night", track: "night", day: 3,
    en: { title: "A night you cannot sleep", line: "It is late, and worries are louder at this hour." },
    es: { title: "Una noche sin poder dormir", line: "Es tarde, y a esta hora las preocupaciones suenan más fuerte." } },
  { id: "morning", track: "shelter", day: 24,
    en: { title: "A morning you do not want to start", line: "Pray this first. The step is for tomorrow morning." },
    es: { title: "Una mañana que no quieres empezar", line: "Ora esto primero. El paso es para mañana por la mañana." } },
  { id: "anger", track: "core", day: 9,
    en: { title: "When anger rises", line: "Anger is telling you something. It does not have to decide what you do next." },
    es: { title: "Cuando sube la ira", line: "La ira te está diciendo algo. No tiene que decidir lo que haces ahora." } },
  { id: "panic", track: "storm", day: 2,
    en: { title: "When panic hits", line: "Pause where you are, if you safely can. Breathe out slowly, then read." },
    es: { title: "Cuando llega el pánico", line: "Haz una pausa donde estás, si puedes hacerlo con seguridad. Exhala despacio y luego lee." } },
  { id: "waiting", track: "shelter", day: 20,
    en: { title: "When you are waiting on a date or a decision", line: "Not knowing when is hard. You do not have to know today." },
    es: { title: "Cuando esperas una fecha o una decisión", line: "No saber cuándo es difícil. Hoy no necesitas saberlo." } }
];
for (const m of MOMENTS) {
  if (!tracks[m.track] || !tracks[m.track].days[m.day - 1]) throw new Error(`the "${m.id}" card names ${m.track} day ${m.day}, which content.js does not have`);
}

// The cards' own words. Everything else on a card is the app's text. The
// edition line is the file's own, read from its line in FILES each time.
const CARDS_COPY = {
  en: {
    docTitle: "Stand — Hard-moment cards",
    series: "Hard-moment cards",
    get edition() { return fileFor("cards", "en").edition; },
    preview: "Preview. The Stand project has not yet reviewed these cards; a later edition will follow that review.",
    previewFoot: "Preview, awaiting review",
    kicker: "For a hard moment",
    coverKicker: "To print and keep close",
    coverTitle: "Hard-moment cards",
    coverLead: n => `${n} cards for ${n} hard moments. Print the ones you need and keep each where the moment tends to find you: a bag, the car, the fridge.`,
    howTitle: "How to use a card",
    how: ["Stop, and take one slow breath.", "Pray the prayer, aloud if you can.", "Take the one step. Only that one."],
    wordsTitle: "Whose words these are",
    words: "Every prayer and every step on these cards is from the Stand app, word for word. The small print on each card names the journey and the day it comes from, and the code opens that day in the app.",
    listTitle: "The cards",
    page: n => `page ${n}`,
    isntTitle: "What these cards are, and are not",
    isnt: "They offer prayer and spiritual encouragement. They are not legal, medical or mental health advice, and they are not a substitute for a licensed professional.",
    pray: "Pray", step: "One step",
    from: ({ journey, n, title, ref }) => `From the Stand app: ${journey}, Day ${n}, “${title}” (${ref}).`,
    scan: "Scan to open this day in the app",
    qrLabel: url => `QR code: ${url}`
  },
  es: {
    docTitle: "Stand — Tarjetas para momentos difíciles",
    series: "Tarjetas para momentos difíciles",
    get edition() { return fileFor("cards", "es").edition; },
    preview: "Vista previa. El proyecto Stand aún no ha revisado estas tarjetas; una edición posterior seguirá esa revisión.",
    previewFoot: "Vista previa, pendiente de revisión",
    kicker: "Para un momento difícil",
    coverKicker: "Para imprimir y tener cerca",
    coverTitle: "Tarjetas para momentos difíciles",
    coverLead: n => `${n} tarjetas para ${n} momentos difíciles. Imprime las que necesites y deja cada una donde ese momento suele encontrarte: el bolso, el auto, el refrigerador.`,
    howTitle: "Cómo usar una tarjeta",
    how: ["Detente y respira despacio una vez.", "Ora la oración, en voz alta si puedes.", "Da ese paso. Solo ese."],
    wordsTitle: "De quién son estas palabras",
    words: "Cada oración y cada paso de estas tarjetas viene de la app Stand, palabra por palabra. La letra pequeña de cada tarjeta nombra el camino y el día de donde viene, y el código abre ese día en la app.",
    listTitle: "Las tarjetas",
    page: n => `página ${n}`,
    isntTitle: "Qué son estas tarjetas, y qué no son",
    isnt: "Ofrecen oración y acompañamiento espiritual. No son consejo legal, médico ni de salud mental, y no sustituyen a un profesional con licencia.",
    pray: "Ora", step: "Un paso",
    from: ({ journey, n, title, ref }) => `De la app Stand: ${journey}, día ${n}, «${title}» (${ref}).`,
    scan: "Escanea para abrir este día en la app",
    qrLabel: url => `Código QR: ${url}`
  }
};

/** One card's words in a language: the title and line from MOMENTS, and the
 *  day's own title, reference, prayer and practice from the content. */
function cardFor(m, lang = "en") {
  const J = journeyFor(lang, m.track);
  const [title, ref, , , prayer, , practice] = J.days[m.day - 1];
  return { id: m.id, track: m.track, day: m.day, ...m[lang], journey: J.short, dayTitle: title, ref, prayer, step: practice, url: appLink(lang, m.day, m.track) };
}
const cardsFor = (lang = "en") => MOMENTS.map(m => cardFor(m, lang));

/** The two help lines a card carries, in the app's own words. */
function cardHelp(lang) {
  const ui = appUi[lang];
  return `<p class="help">${esc(ui["sos.supportIntro"])} <b>988</b> ${esc(ui["sos.lifeline"])} · <b>911</b> ${esc(ui["sos.emergency"])}</p>`;
}

function cardsHtml({ qr, lang = "en", fontBase, reviewed = fileFor("cards", lang).reviewed }) {
  const C = CARDS_COPY[lang];
  const cards = cardsFor(lang);
  const total = cards.length + 1;
  const foot = n => `<footer>
    <span class="brand">${STAR}<span>Stand</span><span class="sep">·</span><span class="series">${esc(C.series)}</span><span class="sep">·</span><span class="series">${esc(HOST)}</span></span>
    <span class="foot-right">${reviewed ? "" : `<span class="preview-foot">${esc(C.previewFoot)}</span>`}<span class="num">${n}</span></span>
  </footer>`;
  const pages = [];
  pages.push(`<section class="page cards-cover">
  <p class="kicker">${esc(C.coverKicker)}</p>
  <h1 class="page-title">${esc(C.coverTitle)}</h1>
  <p class="lead">${esc(C.coverLead(cards.length))}</p>
  ${reviewed ? "" : `<p class="preview">${esc(C.preview)}</p>`}
  <div class="two">
    <div>
      <h2 class="label">${esc(C.howTitle)}</h2>
      <ol class="how">${C.how.map(s => `<li>${esc(s)}</li>`).join("")}</ol>
      <h2 class="label">${esc(C.wordsTitle)}</h2>
      <p>${esc(C.words)}</p>
      <h2 class="label">${esc(C.isntTitle)}</h2>
      <p>${esc(C.isnt)}</p>
      <p class="edition">${esc(C.edition)}</p>
    </div>
    <div>
      <h2 class="label">${esc(C.listTitle)}</h2>
      <ul class="card-list">${cards.map((c, i) => `<li><span>${esc(c.title)}</span><span class="pg">${esc(C.page(i + 2))}</span></li>`).join("")}</ul>
    </div>
  </div>
  ${supportHtml(lang)}
  ${foot(1)}</section>`);
  cards.forEach((c, i) => {
    if (!qr[c.url]) throw new Error(`no QR code for ${c.url}`);
    pages.push(`<section class="page card" data-card="${c.id}">
  <p class="mast">${STAR}<span>Stand</span><span class="mast-kicker">${esc(C.kicker)}</span></p>
  <h1 class="card-title">${esc(c.title)}</h1>
  <p class="card-line">${esc(c.line)}</p>
  <h2 class="label">${esc(C.pray)}</h2>
  <p class="card-prayer" data-quote="prayer">${esc(c.prayer)}</p>
  <h2 class="label">${esc(C.step)}</h2>
  <p class="card-step" data-quote="step">${esc(c.step)}</p>
  <div class="card-source">
    <div class="qr" role="img" aria-label="${esc(C.qrLabel(c.url))}">${qr[c.url]}</div>
    <div>
      <p class="from">${esc(C.from({ journey: c.journey, n: c.day, title: c.dayTitle, ref: c.ref }))}</p>
      <p class="scan">${esc(C.scan)} · ${esc(HOST)}</p>
    </div>
  </div>
  ${cardHelp(lang)}
  ${foot(i + 2)}</section>`);
  });
  if (pages.length !== total) throw new Error("the cards' page count is off");
  const html = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><title>${esc(C.docTitle)}</title><style>
${fontCss(fontBase)}
${CSS}</style></head><body class="cards">${pages.join("\n")}</body></html>`;
  return { html, pages: pages.length };
}

/* ------------------------------------------------------------------ */
/* The leader guide                                                    */
/* ------------------------------------------------------------------ */

const JOURNEY = "core"; // the guide follows the Stand workbook

// The agreement the group keeps, printed in the guide and on the handout.
const AGREEMENT = [
  "What is said here stays here. We do not repeat it, post it or pass it on, even as a prayer request.",
  "Who is here stays here too. We do not tell others who comes to this group.",
  "No one has to speak. “Pass” is a complete answer.",
  "We listen without fixing. No advice, no interrupting, and no answering what someone else has shared.",
  "We speak about ourselves: what I felt, what I did, what I am praying for. We do not describe other people or the details of anyone’s case.",
  "Phones are silent and put away. Nothing is recorded.",
  "One limit: if someone may be in danger, the leader will get help."
];

// A meeting, in order: minutes, what it is, how to lead it.
const SESSION_MINUTES = 75;
const SESSION = [
  [5, "Arrive and settle", "Have the chairs ready before anyone comes. Greet each person by name, and start on time."],
  [5, "Opening pause", "Three slow breaths together: in for four, hold for four, out for six. Then read one verse from the week aloud, once, slowly."],
  [3, "The agreement", "Read it in full at the first meeting. After that, one sentence is enough: “What is said here stays here, no one has to speak, and if someone may be in danger I will get help.” If anyone is new, read it in full and give them the handout."],
  [12, "Check-in round", "One sentence each: “Where is my fear today, from 1 to 5?” No follow-up questions. Anyone may pass."],
  [10, "Looking back on the week", "Everyone opens the workbook to the week’s look-back page. Read the week’s declarations aloud, one each around the circle, then give two quiet minutes to mark the one each person wants to keep."],
  [25, "Open questions", "Ask the week’s questions one at a time. Allow silence; count slowly to ten before you speak again. Let everyone who wishes speak once before anyone speaks twice. Thank each person and move on without comment."],
  [5, "One practice for the week ahead", "Each person names one practice they want to try from the days ahead, or simply says “I’ll keep going.”"],
  [7, "Closing prayer", "Pray the week’s prayer aloud together from the workbook, then keep a short silence. Anyone who wants to may say one word they are taking home."],
  [3, "Close", "Name the days to read before next time, and remind the group where the help numbers are in the workbook. End on time, and stay a few minutes in case someone wants a quiet word."]
];
if (SESSION.reduce((a, [m]) => a + m, 0) !== SESSION_MINUTES) throw new Error(`the session plan should add up to ${SESSION_MINUTES} minutes`);

// What each meeting adds to the days it looks back on: three open questions,
// the day whose prayer closes the meeting, and a note for the leader. The
// days, their titles and the week's name come from content.js; a question
// that names a day is checked against that day's place in the week below.
const MEETINGS = [
  { // the first meeting: nothing has been read yet
    questions: [
      "What would you like this group to be for you over the next six weeks?",
      "What helps you feel steady, even a little?",
      "What would make it easier to come back next week?"
    ],
    prayer: 1,
    note: "Keep this meeting light. No one needs to say why they have come. Read the agreement in full, give out the workbooks and the handout, and try the Steady me now page together so that everyone has done it once before they need it."
  },
  {
    questions: [
      "Day 1 asks what standing in truth would look like right now. Where did you notice yourself standing this week, even briefly?",
      "Day 6 says the mind does not need to solve everything today. What did you set down this week, or wish you could?",
      "Day 7 asks for one short verse to return to. Which verse or phrase did you come back to?"
    ],
    prayer: 5,
    note: "Day 2 asks people to sort a hard situation into what is known, believed and unknown. Invite people to say what the sorting was like, not what the situation is."
  },
  {
    questions: [
      "Day 9 says anger can carry information. Speaking only about yourself, what did you learn this week about what sits underneath yours?",
      "Day 13 asks for only enough hope for the next step. What was one next step this week?",
      "Day 14 calls rest part of faithfulness. What made rest hard this week, or possible?"
    ],
    prayer: 14,
    note: "Day 13 is about despair. Read “If someone may be in danger” in this guide again before you meet. If anyone speaks of having no hope at all, ask for a quiet word with them before they leave."
  },
  {
    questions: [
      "Day 15 asks us to read an emotional message twice before sending it. What changed when you slowed your words down this week?",
      "Day 17 says a boundary protects peace without punishing. What has helped you tell the difference, in yourself?",
      "Day 19 calls forgiveness a process. Without telling us who or what, where are you in that process today?"
    ],
    prayer: 17,
    note: "This is the week most likely to pull the group toward other people and the details of a case. Say at the start: “This week we speak about our own words, our own limits and our own hearts.” No one should be told to forgive faster, to reconcile, or to give anyone access that is not safe. The workbook itself says that forgiveness does not require unlimited access (Day 17) and does not erase accountability or wise distance (Day 19)."
  },
  {
    questions: [
      "Day 22 says courage is faithful movement while fear is present. What is one thing you did this week while still afraid?",
      "Day 28 separates what belongs to us from what does not. What did you put down, and what did you keep?",
      "Day 27 says small faithful acts add up. What small thing do you want to keep doing?"
    ],
    prayer: 28,
    note: "Next week is the last meeting. Say so now, so that the ending surprises no one."
  },
  {
    questions: [
      "Read what you wrote before Day 1. What do you notice now?",
      "Which declaration will you keep?",
      "Day 30 asks for one practice to carry into the next thirty days. Which will you carry?"
    ],
    prayer: 30,
    note: "Say plainly that the group is ending, and thank people for coming. Name what continues: the app, the other 30-day journey, the Prayer Book and Steady me now. Do not promise support you cannot give; tell people who in your church or ministry they can turn to."
  }
];

/**
 * The six meetings, with everything the content decides: the week's name and
 * days as the journey gives them, the workbook pages they are on, and the
 * day whose prayer closes the meeting.
 */
function meetingPlan() {
  const lang = "en";
  const groups = weekGroups(lang, JOURNEY);
  if (groups.length !== MEETINGS.length - 1) throw new Error(`the guide plans ${MEETINGS.length} meetings for ${MEETINGS.length - 1} parts of the journey; content.js has ${groups.length}`);
  const days = daysFor(lang, JOURNEY);
  // The workbook's pages, in order, as it builds them.
  const kinds = workbook.buildHtml({ qr: new Proxy({}, { get: () => "" }), lang, journey: JOURNEY, fontBase: "/fonts/" }).pages;
  const pageOf = kind => kinds.indexOf(kind) + 1;
  const dayPages = kinds.map((k, i) => k === "day" ? i + 1 : 0).filter(Boolean);
  const weekPages = kinds.map((k, i) => k === "week" ? i + 1 : 0).filter(Boolean);
  const pages = { howto: pageOf("howto"), steady: pageOf("steady"), begin: pageOf("begin"), tracker: pageOf("tracker"), final: pageOf("final"), day: n => dayPages[n - 1] };
  const span = g => g.length > 1 ? `Days ${g[0].n}–${g[g.length - 1].n}` : `Day ${g[0].n}`;
  const meetings = MEETINGS.map((M, i) => {
    const back = i === 0 ? null : groups[i - 1]; // the days this meeting looks back on
    const ahead = i === 0 ? groups[0] : i < groups.length ? groups[i] : null; // the days to read before the next one
    // The last meeting takes Day 30 with the last full week's reading.
    const read = i === 0 ? null : back;
    const [label, theme] = back ? back[0].week.split(" · ") : ["", ""];
    const m = {
      n: i + 1, questions: M.questions, note: M.note,
      label, theme: i === 0 ? "Beginning" : theme,
      days: read || [],
      span: read ? span(read) : "",
      lookBack: i === 0 ? pages.begin : i <= weekPages.length ? weekPages[i - 1] : pages.final,
      prayer: days[M.prayer - 1], prayerPage: pages.day(M.prayer),
      next: ahead ? span(ahead) : ""
    };
    // A question may only name a day this meeting has read.
    // (The last meeting's first question is the workbook's own, which looks
    // back to the page before Day 1.)
    const allowed = i === 0 ? [1] : [...m.days.map(d => d.n), ...(ahead ? [] : [1])];
    for (const q of [...M.questions, M.note]) for (const [, n] of q.matchAll(/\bDay (\d+)\b/g)) {
      if (!allowed.includes(Number(n))) throw new Error(`meeting ${m.n} names Day ${n}, which it has not read`);
    }
    if (i > 0 && !m.days.some(d => d.n === M.prayer)) throw new Error(`meeting ${m.n} closes with Day ${M.prayer}, which it has not read`);
    return m;
  });
  return { meetings, pages, days };
}

// The guide's own words.
const GUIDE_COPY = {
  docTitle: "Stand — Small-group leader guide",
  series: "Leader guide",
  get edition() { return fileFor("guide", "en").edition; },
  preview: "Preview. The Stand project has not yet reviewed this guide; a later edition will follow that review.",
  previewFoot: "Preview, awaiting review",
  coverKicker: "A guide for small-group leaders",
  coverSub: "Leading a group through the 30-day workbook",
  coverLead: `Six meetings of ${SESSION_MINUTES} minutes each, for a parish group, a recovery ministry or a support group praying through the thirty days together.`,
  epigraph: { source: web["Ephesians 6:10–13"], from: "Therefore", ref: "Ephesians 6:13" },

  whoKicker: "Before you begin", whoTitle: "Who this guide is for",
  who: "This guide is for a volunteer: someone willing to open a room, keep time and pray with a few people who are going through a hard season. You do not need training in theology or counseling. You need to be steady, kind and able to keep a confidence.",
  isTitle: "What the group is",
  is: "A place to pray the same thirty days side by side. Each person uses their own copy of the Stand workbook at home, about ten minutes a day, and the group meets once a week to look back on that week together.",
  isntTitle: "What the group is not",
  isnt: [
    "It is not counseling or therapy. No one here is treating anyone.",
    "It is not legal advice. The group does not discuss anyone’s case, and the leader does not tell anyone what to do about a legal matter.",
    "It is not a substitute for professional help: a doctor, a counselor, a lawyer, an advocate or a pastor. A person can be in this group and see any of them.",
    "It is not a place to settle who is right. People come with different stories, and the group does not need to weigh them."
  ],
  faithTitle: "About faith",
  faith: "Stand is Christian. Its Scripture is from the World English Bible, and its daily prayers are written in plain words that people from many Christian traditions can pray. The app’s Prayer Book names the prayers shared across the wider Christian tradition and those that are specifically Roman Catholic devotions, so a group can choose what fits its own church. This guide has not been reviewed or approved by any church or denomination. If your group meets under a parish or a ministry, ask the person responsible before you begin, and follow their lead.",
  needTitle: "What you need",
  need: host => [
    `A copy of the Stand workbook for each person, free to download and print at ${host}/workbook. It is also in Spanish.`,
    "The handout on the last page of this guide, one for each person.",
    "A room with a door that closes, a clock you can see, water and tissues."
  ],

  setupKicker: "Before the first meeting", setupTitle: "Setting up the group",
  setup: [
    ["Size", "Four to eight people and one leader. If you can, ask a second person to help, so that someone can step out of the room with anyone who needs a moment."],
    ["Length", `Six meetings, once a week, ${SESSION_MINUTES} minutes each. Begin and end on time; people in a hard season often have childcare, work and appointments to plan around.`],
    ["Room", "A quiet room where you will not be overheard or interrupted. Set the chairs in a circle, with a clear way to the door, so that anyone can step out without asking."],
    ["Who comes", "Adults who choose to come. After the second meeting, keep the group closed, so that no one is telling their story to new faces each week. If two people who are in a dispute with each other both ask to join, do not seat them in the same group; ask the person responsible for your ministry how to offer each of them a place."],
    ["Safeguarding", "Before the first meeting, ask the person responsible for your ministry what its safeguarding rules are and who you tell if you are worried about someone."]
  ],
  agreementTitle: "The group agreement",
  agreementLead: "Read it aloud at the first meeting, slowly, and ask whether anyone wants a line explained. It is also on the handout.",
  agreementLimit: page => `The last line matters. Say it at the start, so that no one is surprised later. Page ${page} says what it means for you.`,

  planKicker: "Every meeting", planTitle: `A meeting, minute by minute`,
  planLead: "The same shape every week, so that people know what is coming. A steady routine is a kindness to someone whose weeks are not steady.",
  planCols: ["Start", "Minutes", "What happens"],
  planScale: scale => `The check-in uses the workbook’s own scale: ${scale}. It is not a score, and no one comments on anyone’s number.`,
  planShort: "If you have only an hour, shorten the open questions to ten minutes, ask one question instead of three, and keep everything else.",

  careKicker: "For the leader", careTitle: "Leading with care",
  care: [
    ["No one has to speak.", "Say it at every meeting, and mean it. Do not go around the circle in a way that puts someone on the spot; let people speak when they are ready, and let “pass” be enough. Silence is not a problem to solve."],
    ["No cross-talk, and no advice.", "When someone finishes, say “Thank you” and nothing more. Do not answer, correct, reassure or add a story of your own, and gently stop others who do: “Let’s let that stand, and hear the next person.” People in a hard season are given a great deal of advice. This hour is a rest from it."],
    ["Not the other person, and not the case.", "Do not ask anyone to describe the other party, what happened between them, or where their case stands. If someone begins to, bring it back kindly: “Thank you. For this hour, let’s stay with what you are carrying and what you are praying for.” This protects the person speaking, the people who are not in the room, and the group."],
    ["Scripture is not a way to hurry anyone.", "Do not use a verse to move someone out of fear, anger or grief. The workbook says that anger can carry information and that forgiveness can be a process. Let people be where they are."]
  ],
  overwhelmTitle: "When someone is overwhelmed",
  overwhelm: page => [
    "Slow down. Stop the discussion and say so plainly: “Let’s pause for a moment.”",
    "Offer, do not instruct: “Would it help to breathe together, or to step outside for a minute?” Let them choose. Do not touch anyone without asking.",
    `If they would like it, use the Steady me now page (page ${page} of the workbook): three slow breaths, the verse, the short prayer.`,
    "Do not ask them to explain, and do not gather the group around them unless they ask for it.",
    "When they are ready, ask what they would like: to stay, to sit quietly or to go home. If they go, see that they do not leave alone and upset.",
    "Afterwards, say simply to the group: “Thank you for giving that room.” Then go on, or end early."
  ],
  selfTitle: "Look after yourself",
  self: "You will hear hard things. Do not carry them alone: speak with the person responsible for your ministry, without names or details where you can. If the group stirs up your own story, that is a reason to get support, not a failure.",

  dangerKicker: "The one limit to confidentiality", dangerTitle: "If someone may be in danger",
  dangerLead: "What is said in the group stays in the group, with one limit that the agreement names from the first meeting: if someone may be in danger, the leader gets help. You are not asked to judge how serious it is or to handle it alone.",
  danger: [
    ["If someone says they may harm themselves", [
      "Stay calm, and thank them for telling you.",
      "Do not leave them alone, and do not promise to keep it secret.",
      "Away from the group, ask whether they will call or text one of the lines below with you now. Stay with them while they do.",
      "If they are in immediate physical danger, call 911."
    ]],
    ["If someone says a child is being hurt or is in danger", [
      "Listen, and do not question them for details. That is the work of people trained to do it.",
      "Do not promise to keep it secret.",
      "The Childhelp line below can be called or texted at any hour.",
      "If a child is in immediate physical danger, call 911."
    ]],
    ["If someone says they are not safe at home", [
      "Offer the National Domestic Violence Hotline below, which is open at any hour, and let them decide what to do with it.",
      "Ask before you tell anyone else.",
      "If they are in immediate physical danger, call 911."
    ]]
  ],
  tell: "If someone may harm themselves, or a child may be in danger, tell the person responsible for your ministry the same day.",
  reporterTitle: "If you are a mandated reporter",
  reporter: "Some leaders are required to report certain concerns. Follow your organization’s safeguarding rules and local law.",
  linesNote: "These are the help lines the Stand app and workbook carry, word for word.",

  glanceKicker: "The plan", glanceTitle: "Six meetings at a glance",
  glanceLead: "The workbook groups its thirty days into four weeks and a last day. The group reads a week at home, then meets to look back on it.",
  glanceCols: ["Meeting", "Looks back on", "Workbook page", "Read before the next meeting"],
  glanceFirst: "Where are you right now?",
  glanceLast: "The group ends here.",
  shelter: "This guide follows the Stand workbook. Shelter, the other 30-day journey, has the same pages in its workbook, but the questions here are written for Stand.",

  meetingOf: (n, total) => `Meeting ${n} of ${total}`,
  lookingBack: span => `Looking back on ${span}`,
  daysTitle: "The days this meeting looks back on",
  dayCols: ["Day", "Title", "Scripture", "Declaration", "Page"],
  firstLead: "No one has read anything yet. This meeting is for arriving, agreeing how the group will work and beginning Day 1 together.",
  firstTitle: "In the room",
  first: p => [
    "Welcome each person, and read the group agreement in full.",
    `Give out the workbooks and the handout. Turn together to “How to use this workbook” (page ${p.howto}) and read the daily rhythm aloud.`,
    `Try the Steady me now page together (page ${p.steady}), so that everyone has done it once.`,
    `Give five quiet minutes for “Where are you right now?” (page ${p.begin}). What people write there is for them alone; no one reads it out.`,
    `Read Day 1 together (page ${p.day(1)}): the verse, the reflection and the prayer.`
  ],
  questionsTitle: "Open questions",
  questionsHint: "Choose two or three. Ask one, then wait.",
  bookTitle: "In the workbook",
  book: page => `The look-back page for this week is page ${page}.`,
  bookFinal: (dayPage, page) => `Day 30 is on page ${dayPage}, and “Looking back on thirty days” on page ${page}.`,
  prayTitle: "Pray together",
  pray: (d, page) => `The prayer of Day ${d.n}, ${d.title} (workbook page ${page}).`,
  noteTitle: "For the leader",
  nextTitle: "Before next time",
  next: span => `Read ${span} at home, one day at a time.`,
  nextLast: (span, page) => `Read ${span} at home, and fill in “Looking back on thirty days” (page ${page}) before you come.`,

  handKicker: "For the first meeting", handTitle: "Welcome to this group",
  handLead: "For the next six weeks we will pray through the thirty days of the Stand workbook. At home: about ten minutes a day. Here: once a week, to look back on the week together.",
  handBlanks: ["We meet on", "at", "Where", "Leader", "How to reach them"],
  handAgreement: "Our agreement",
  handIsTitle: "What this group is, and is not",
  handIs: "We pray together and listen to one another. This group is not counseling, and it is not legal, medical or mental health advice. It does not take the place of a doctor, a counselor, a lawyer, an advocate or a pastor.",
  handWeekTitle: "This week",
  handWeek: p => [
    `Read “How to use this workbook” (page ${p.howto}).`,
    `Finish “Where are you right now?” (page ${p.begin}). It is for you alone.`,
    `Begin Day 1 (page ${p.day(1)}), and go on a day at a time through Day 7.`
  ],
  handScan: "Every day can be read aloud in the Stand app. Free, with no account.",
  qrLabel: url => `QR code: ${url}`
};

function guideHtml({ qr, fontBase, reviewed = fileFor("guide", "en").reviewed }) {
  const lang = "en";
  const C = GUIDE_COPY;
  const ui = appUi[lang];
  const track = journeyFor(lang, JOURNEY);
  const { meetings, pages: P } = meetingPlan();
  const appUrl = appLink(lang);
  if (!qr[appUrl]) throw new Error(`no QR code for ${appUrl}`);
  const epigraph = C.epigraph.source.slice(C.epigraph.source.indexOf(C.epigraph.from));
  const support = supportHtml(lang);

  const pages = [];
  const page = (cls, body, { footer = true } = {}) => {
    const n = pages.length + 1;
    const foot = footer ? `<footer>
      <span class="brand">${STAR}<span>Stand</span><span class="sep">·</span><span class="series">${esc(C.series)}</span></span>
      <span class="foot-right">${reviewed ? "" : `<span class="preview-foot">${esc(C.previewFoot)}</span>`}<span class="num">${n}</span></span>
    </footer>` : "";
    pages.push({ cls, html: `<section class="page ${cls}">${body}${foot}</section>` });
    return n;
  };
  // The page "If someone may be in danger" lands on, which earlier pages name.
  const DANGER_PAGE = 6;

  /* cover */
  page("cover", `
  <div class="cover-frame">
    <p class="kicker">${esc(C.coverKicker)}</p>
    <h1 class="cover-title">Stand</h1>
    <p class="cover-sub">${esc(C.coverSub)}</p>
    <p class="cover-lead">${esc(C.coverLead)}</p>
    <blockquote class="cover-verse">“${esc(epigraph)}”</blockquote>
    <p class="ref cover-ref">${esc(C.epigraph.ref)}</p>
    <div class="cover-notes">
      ${reviewed ? "" : `<p class="preview">${esc(C.preview)}</p>`}
      <p class="edition">${esc(C.edition)}</p>
    </div>
    <div class="cover-foot"><span class="brand">${STAR}<span>Stand</span></span><span>${reviewed ? "" : `<span class="preview-foot">${esc(C.previewFoot)}</span> · `}${esc(HOST)} · 1</span></div>
  </div>`, { footer: false });

  /* who it is for */
  page("who", `
  <p class="kicker">${esc(C.whoKicker)}</p>
  <h1 class="page-title">${esc(C.whoTitle)}</h1>
  <p class="lead">${esc(C.who)}</p>
  <h2 class="label">${esc(C.isTitle)}</h2>
  <p>${esc(C.is)}</p>
  <h2 class="label">${esc(C.isntTitle)}</h2>
  <ul class="plain">${C.isnt.map(s => `<li>${esc(s)}</li>`).join("")}</ul>
  <h2 class="label">${esc(C.faithTitle)}</h2>
  <p>${esc(C.faith)}</p>
  <h2 class="label">${esc(C.needTitle)}</h2>
  <ul class="plain">${C.need(HOST).map(s => `<li>${esc(s)}</li>`).join("")}</ul>
`);

  /* setting up */
  page("setup", `
  <p class="kicker">${esc(C.setupKicker)}</p>
  <h1 class="page-title">${esc(C.setupTitle)}</h1>
  <dl class="defs">${C.setup.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>
  <div class="boxed">
    <h2 class="label">${esc(C.agreementTitle)}</h2>
    <p class="hint">${esc(C.agreementLead)}</p>
    <ol class="agreement">${AGREEMENT.map(s => `<li>${esc(s)}</li>`).join("")}</ol>
  </div>
  <p class="after-box">${esc(C.agreementLimit(DANGER_PAGE))}</p>`);

  /* the session plan */
  let clock = 0;
  const rows = SESSION.map(([minutes, title, text]) => {
    const start = `${Math.floor(clock / 60)}:${String(clock % 60).padStart(2, "0")}`;
    clock += minutes;
    return `<tr><td class="t-start">${start}</td><td class="t-min">${minutes}</td><td><b>${esc(title)}.</b> ${esc(text)}</td></tr>`;
  }).join("");
  page("plan", `
  <p class="kicker">${esc(C.planKicker)}</p>
  <h1 class="page-title">${esc(C.planTitle)}</h1>
  <p class="lead">${esc(C.planLead)}</p>
  <table class="plan-table"><thead><tr>${C.planCols.map(c => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table>
  <p class="after-box">${esc(C.planScale(ui["checkin.scale"]))}</p>
  <p>${esc(C.planShort)}</p>`);

  /* leading with care */
  page("care", `
  <p class="kicker">${esc(C.careKicker)}</p>
  <h1 class="page-title">${esc(C.careTitle)}</h1>
  ${C.care.map(([k, v]) => `<p class="rule-item"><b>${esc(k)}</b> ${esc(v)}</p>`).join("\n  ")}
  <div class="boxed">
    <h2 class="label">${esc(C.overwhelmTitle)}</h2>
    <ol class="agreement">${C.overwhelm(P.steady).map(s => `<li>${esc(s)}</li>`).join("")}</ol>
  </div>
  <h2 class="label">${esc(C.selfTitle)}</h2>
  <p>${esc(C.self)}</p>`);

  /* danger */
  const dangerPage = page("danger", `
  <p class="kicker">${esc(C.dangerKicker)}</p>
  <h1 class="page-title">${esc(C.dangerTitle)}</h1>
  <p class="lead">${esc(C.dangerLead)}</p>
  ${C.danger.map(([k, list]) => `<h2 class="label">${esc(k)}</h2>
  <ul class="plain">${list.map(s => `<li>${esc(s)}</li>`).join("")}</ul>`).join("\n  ")}
  <p class="tell"><b>${esc(C.tell)}</b></p>
  <h2 class="label">${esc(C.reporterTitle)}</h2>
  <p>${esc(C.reporter)}</p>
  <div class="lines">
    <p class="hint">${esc(C.linesNote)}</p>
    ${support}
  </div>`);
  if (dangerPage !== DANGER_PAGE) throw new Error(`"If someone may be in danger" is on page ${dangerPage}; the guide's other pages say ${DANGER_PAGE}`);

  /* the meetings */
  const total = meetings.length;
  const glance = `<table class="glance-table"><thead><tr>${C.glanceCols.map(c => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${meetings.map(m => `<tr>
      <td class="g-n">${m.n}</td>
      <td>${m.n === 1 ? `<b>${esc(m.theme)}</b><br>“${esc(C.glanceFirst)}”` : `<b>${esc(m.label)} · ${esc(m.theme)}</b><br>${esc(m.span)}: ${m.days.map(d => esc(d.title)).join(" · ")}`}</td>
      <td class="g-p">${m.lookBack}</td>
      <td>${m.next ? esc(m.next) : esc(C.glanceLast)}</td></tr>`).join("")}</tbody></table>`;
  const questions = m => `<h2 class="label">${esc(C.questionsTitle)}</h2>
  <p class="hint">${esc(C.questionsHint)}</p>
  <ol class="questions">${m.questions.map(q => `<li>${esc(q)}</li>`).join("")}</ol>`;
  const tail = m => `<div class="two tail">
    <div>
      <h2 class="label">${esc(C.prayTitle)}</h2>
      <p>${esc(C.pray(m.prayer, m.prayerPage))}</p>
      ${m.next ? `<h2 class="label">${esc(C.nextTitle)}</h2>
      <p>${esc(m.n === total - 1 ? C.nextLast(m.next, P.final) : C.next(m.next))}</p>` : ""}
    </div>
    <div class="note">
      <h2 class="label">${esc(C.noteTitle)}</h2>
      <p>${esc(m.note)}</p>
    </div>
  </div>`;
  for (const m of meetings) {
    if (m.n === 1) {
      page("glance", `
  <p class="kicker">${esc(C.glanceKicker)}</p>
  <h1 class="page-title">${esc(C.glanceTitle)}</h1>
  <p class="lead">${esc(C.glanceLead)}</p>
  ${glance}
  <p class="after-box">${esc(C.shelter)}</p>`);
      page("meeting first", `
  <p class="kicker">${esc(C.meetingOf(m.n, total))}</p>
  <h1 class="page-title">${esc(m.theme)}</h1>
  <p class="lead">${esc(C.firstLead)}</p>
  <h2 class="label">${esc(C.firstTitle)}</h2>
  <ol class="agreement">${C.first(P).map(s => `<li>${esc(s)}</li>`).join("")}</ol>
  ${questions(m)}
  ${tail(m)}`);
      continue;
    }
    const last = m.n === total;
    page("meeting", `
  <p class="kicker">${esc(C.meetingOf(m.n, total))} · ${esc(m.label)}</p>
  <h1 class="page-title">${esc(m.theme)}</h1>
  <p class="lead">${esc(C.lookingBack(m.span))}</p>
  <h2 class="label">${esc(C.daysTitle)}</h2>
  <table class="days-table"><thead><tr>${C.dayCols.map(c => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${m.days.map(d => `<tr><td class="d-n">${d.n}</td><td class="d-t">${esc(d.title)}</td><td class="d-r">${esc(d.ref)}</td><td class="d-d">${esc(d.declaration)}</td><td class="d-p">${P.day(d.n)}</td></tr>`).join("")}</tbody></table>
  <h2 class="label">${esc(C.bookTitle)}</h2>
  <p>${esc(last ? C.bookFinal(P.day(30), P.final) : C.book(m.lookBack))}</p>
  ${questions(m)}
  ${tail(m)}`);
  }

  /* the handout */
  const [on, at, where, leader, reach] = C.handBlanks;
  page("handout", `
  <p class="kicker">${esc(C.handKicker)}</p>
  <h1 class="page-title">${esc(C.handTitle)}</h1>
  <p class="lead">${esc(C.handLead)}</p>
  <div class="hand-blanks">
    <p><span>${esc(on)}</span><span class="blank"></span><span>${esc(at)}</span><span class="blank short"></span></p>
    <p><span>${esc(where)}</span><span class="blank"></span></p>
    <p><span>${esc(leader)}</span><span class="blank"></span><span>${esc(reach)}</span><span class="blank"></span></p>
  </div>
  <div class="two">
    <div>
      <h2 class="label">${esc(C.handAgreement)}</h2>
      <ol class="agreement small">${AGREEMENT.map(s => `<li>${esc(s)}</li>`).join("")}</ol>
    </div>
    <div>
      <h2 class="label">${esc(C.handWeekTitle)}</h2>
      <ul class="plain">${C.handWeek(P).map(s => `<li>${esc(s)}</li>`).join("")}</ul>
      <p>${esc(workbook.COPY.en.missBody)}</p>
      <h2 class="label">${esc(C.handIsTitle)}</h2>
      <p>${esc(C.handIs)}</p>
      <div class="hand-scan">
        <div class="qr" role="img" aria-label="${esc(C.qrLabel(appUrl))}">${qr[appUrl]}</div>
        <p>${esc(C.handScan)} <b>${esc(HOST)}</b></p>
      </div>
    </div>
  </div>
  ${support}`);

  const html = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><title>${esc(C.docTitle)}</title><style>
${fontCss(fontBase)}
${CSS}</style></head><body class="guide">${pages.map(p => p.html).join("\n")}</body></html>`;
  return { html, pages: pages.length, kinds: pages.map(p => p.cls), track: track.short };
}

/* ------------------------------------------------------------------ */
/* Shared: the look, the build                                         */
/* ------------------------------------------------------------------ */

// The workbook's own look: ink on white with gold accents, the same faces.
const CSS = `
@page{size:8.5in 11in;margin:0}
:root{--ink:#132a3a;--gold:#b88732;--gold-text:#8a6420;--muted:#4f5f69;--rule:#b9c3c9;--tint:#fbf5e8;--sage:#eef3ef;--note:#8a2c1c}
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:#fff}
body{font-family:"StandSans";color:var(--ink);font-size:10.5pt;line-height:1.45;-webkit-print-color-adjust:exact;print-color-adjust:exact}
p{margin:0 0 6pt}
.page{width:8.5in;height:11in;padding:.55in .62in .42in;display:flex;flex-direction:column;overflow:hidden;break-after:page;position:relative}
.kicker,.label{font-family:"StandSans";font-weight:700;text-transform:uppercase;color:var(--gold-text);letter-spacing:.16em}
.kicker{font-size:8pt;margin:0}
.label{font-size:7.5pt;margin:11pt 0 4pt}
.page-title{font:400 27pt/1.1 "StandSerif";letter-spacing:-.015em;margin:4pt 0 10pt}
.lead{font-size:11pt;margin-bottom:4pt}
.hint{font-size:8.5pt;color:var(--muted);margin:0 0 4pt}
.blank{display:inline-block;flex:1;border-bottom:.75pt solid var(--ink);min-width:1in;height:14pt}
.blank.short{flex:0 0 1.3in}
footer{margin-top:auto;padding-top:8pt;display:flex;justify-content:space-between;align-items:flex-end;font-size:8pt;color:var(--muted)}
.brand{display:inline-flex;align-items:center;gap:6pt;font-weight:700;letter-spacing:.3em;text-transform:uppercase;color:var(--ink);font-size:8pt}
.brand .sep,.brand .series{letter-spacing:.06em;font-weight:400;color:var(--muted);text-transform:none}
.star{width:9pt;height:9pt;fill:var(--gold)}
.foot-right{display:inline-flex;align-items:baseline;gap:10pt}
.num{font-weight:700;color:var(--ink)}
.preview,.preview-foot{color:var(--note);font-weight:700}
.preview{font-size:10pt;margin:8pt 0 0}
.edition{font-size:9pt;color:var(--muted);margin:6pt 0 0}
.two{display:grid;grid-template-columns:1fr 1fr;gap:26pt}
.plain{margin:0 0 4pt;padding-left:14pt}
.plain li{margin:0 0 3pt}
.support{margin-top:10pt;border:1.25pt solid var(--gold);padding:10pt 16pt 7pt;font-size:9.5pt}
.support-intro{font-family:"StandSerif";font-weight:600;font-size:10.5pt}
.support ul{margin:0 0 5pt;padding-left:14pt;line-height:1.5}
.support .fine{font-size:8.5pt;color:var(--muted);margin:0}
.qr svg{display:block;width:100%;height:100%}

/* the guide */
.guide .page{font-size:11pt}
.guide .lead{font-size:12pt}
.guide .meeting{font-size:10.5pt}
.guide .meeting .lead{font-size:11pt}
.cover{padding:.6in}
.cover-frame{flex:1;border:1.5pt solid var(--gold);padding:1.1in .8in .6in;display:flex;flex-direction:column}
.cover .kicker{font-size:10pt}
.cover-title{font:400 92pt/1 "StandSerif";letter-spacing:-.03em;margin:14pt 0 4pt}
.cover-sub{font:italic 20pt/1.3 "StandSerif";margin:0 0 26pt}
.cover-lead{font-size:12.5pt;max-width:5in;line-height:1.5}
.cover-verse{font:italic 13pt/1.5 "StandSerif";border-left:2.5pt solid var(--gold);padding-left:12pt;margin:30pt 0 0;max-width:5in}
.ref{font-weight:700;font-size:8.5pt;color:var(--muted);padding:3pt 0 0 13.5pt;margin:0}
.cover-notes{margin-top:auto;margin-bottom:26pt;max-width:5in}
.cover-foot{display:flex;justify-content:space-between;align-items:center;font-size:9pt;color:var(--muted);border-top:.75pt solid var(--gold);padding-top:10pt}
.defs{margin:0 0 4pt;display:grid;grid-template-columns:1.05in 1fr;gap:7pt 10pt}
.defs dt{font:600 11pt/1.35 "StandSerif"}
.defs dd{margin:0}
.boxed{border:1.25pt solid var(--gold);background:var(--tint);padding:4pt 16pt 8pt;margin-top:12pt}
.boxed .label{margin-top:8pt}
.agreement{margin:2pt 0 2pt;padding-left:18pt}
.agreement li{margin:0 0 4pt;padding-left:2pt}
.agreement.small{font-size:10.3pt;line-height:1.4}
.tell{margin-top:6pt}
.after-box{margin-top:10pt}
.plan-table,.glance-table,.days-table{width:100%;border-collapse:collapse;margin:6pt 0 2pt}
th{font-size:7.5pt;font-weight:700;text-transform:uppercase;letter-spacing:.1em;color:var(--gold-text);text-align:left;padding:0 8pt 4pt 0;border-bottom:.75pt solid var(--ink)}
td{vertical-align:top;padding:6pt 8pt 6pt 0;border-bottom:.75pt solid var(--rule)}
.t-start{font:600 12pt/1.3 "StandSerif";width:.6in}
.t-min{width:.7in;font-weight:700}
.plan-table td{font-size:10.5pt}
.rule-item{margin:0 0 8pt}
.rule-item b{font-family:"StandSerif";font-weight:600;font-size:11.5pt}
.lines{margin-top:auto}
.lines .hint{margin:0 0 -4pt}
.glance-table td{font-size:9.5pt;line-height:1.35;padding:5pt 8pt 5pt 0}
.g-n{font:400 15pt/1.1 "StandSerif";width:.75in}
.g-p{width:.95in;font-weight:700}
.glance-table td{padding:8pt 8pt 8pt 0;font-size:10.5pt}
.days-table td{font-size:9.6pt;line-height:1.3;padding:3.5pt 8pt 3.5pt 0}
.d-n{font:400 13pt/1.1 "StandSerif";width:.4in}
.d-t{font-weight:700;width:1.45in}
.d-r{color:var(--muted);width:1.25in}
.d-d{font-family:"StandSerif"}
.d-p{width:.4in;font-weight:700;text-align:right;padding-right:0}
.days-table th:last-child{text-align:right;padding-right:0}
.questions{margin:2pt 0 2pt;padding-left:18pt;font:400 11pt/1.42 "StandSerif"}
.questions li{margin:0 0 5pt;padding-left:2pt}
.tail{margin-top:6pt}
.note{background:var(--sage);border-radius:3pt;padding:0 12pt 6pt}
.note .label{margin-top:9pt}
.hand-blanks{margin:8pt 0 2pt}
.hand-blanks p{display:flex;align-items:flex-end;gap:8pt;margin:0 0 9pt;font:400 11pt "StandSerif"}
.hand-scan{display:flex;align-items:center;gap:10pt;margin-top:8pt}
.hand-scan .qr{flex:none;width:.95in;height:.95in}
.hand-scan p{margin:0;font-size:10pt}
.handout .support{margin-top:auto}
.handout footer{margin-top:0}

/* the cards */
.cards .page{padding:.6in .7in .42in}
.cards-cover .lead{font-size:14pt;max-width:6.4in}
.cards-cover .two{margin-top:6pt}
.cards-cover .two p{font-size:11.5pt}
.how{margin:2pt 0 4pt;padding-left:20pt;font:400 14pt/1.5 "StandSerif"}
.card-list{list-style:none;margin:0;padding:0;border-top:.75pt solid var(--rule)}
.card-list li{display:flex;justify-content:space-between;gap:10pt;padding:5.5pt 0;border-bottom:.75pt solid var(--rule);font:400 13pt/1.3 "StandSerif"}
.card-list .pg{flex:none;font:700 8.5pt/1.6 "StandSans";color:var(--muted)}
.cards-cover .support{margin-top:auto}
.cards-cover footer{margin-top:0}
.mast{display:flex;align-items:center;gap:8pt;font-weight:700;letter-spacing:.3em;text-transform:uppercase;font-size:11pt;margin:0}
.mast .star{width:13pt;height:13pt}
.mast-kicker{margin-left:auto;font-size:9pt;letter-spacing:.16em;color:var(--gold-text)}
.card-title{font:400 41pt/1.08 "StandSerif";letter-spacing:-.02em;margin:.34in 0 10pt;text-wrap:balance}
.card-line{font-size:16.5pt;line-height:1.38;margin:0 0 .08in;max-width:6.4in;text-wrap:pretty}
.card .label{font-size:10.5pt;margin:15pt 0 7pt}
.card-prayer{font:400 22.5pt/1.4 "StandSerif";padding:16pt 20pt;border:1.5pt solid var(--gold);background:var(--tint);margin:0;text-wrap:pretty}
.card-step{font:600 18pt/1.38 "StandSerif";border-left:3pt solid var(--gold);padding-left:14pt;margin:0;text-wrap:pretty}
.card-source{display:flex;align-items:center;gap:12pt;margin-top:auto;padding-top:14pt}
.card-source .qr{flex:none;width:.9in;height:.9in}
.card-source p{margin:0}
.from{font-size:11pt}
.scan{font-size:10pt;color:var(--muted)}
.help{font-size:9.5pt;line-height:1.4;color:var(--muted);border-top:.75pt solid var(--rule);margin:10pt 0 0;padding-top:7pt}
.help b{color:var(--ink)}
.card footer{margin-top:0}
`;

/** Every address a file's codes open. */
const qrTargets = (kind, lang = "en") => kind === "guide" ? [appLink("en")] : cardsFor(lang).map(c => c.url);

/**
 * The HTML one file is printed from. `qr` maps each of qrTargets(kind, lang)
 * to an SVG; `fontBase` is the URL the bundled fonts load from; `reviewed`
 * defaults to the file's own flag.
 */
function buildHtml({ kind, lang = "en", qr, fontBase = `file://${path.join(ROOT, "fonts")}/`, reviewed }) {
  const file = fileFor(kind, lang);
  if (!file) throw new Error(`no ${lang} ${kind}`);
  const flag = reviewed === undefined ? file.reviewed : reviewed;
  return kind === "guide" ? guideHtml({ qr, fontBase, reviewed: flag }) : cardsHtml({ qr, lang, fontBase, reviewed: flag });
}

const docTitle = (kind, lang = "en") => kind === "guide" ? GUIDE_COPY.docTitle : CARDS_COPY[lang].docTitle;

/** Prints one file to a PDF; fails, naming the page, if anything runs off one. */
async function build({ kind, lang = "en", out = path.join(OUT_DIR, fileFor(kind, lang).file), log = console.log } = {}) {
  const { chromium } = require("playwright");
  const file = fileFor(kind, lang);
  const name = `${lang} ${kind}`;
  const { html } = buildHtml({ kind, lang, qr: await makeQr(qrTargets(kind, lang)) });
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const htmlFile = out.replace(/\.pdf$/, ".html");
  fs.writeFileSync(htmlFile, html);
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  let report;
  try {
    const tab = await browser.newPage({ viewport: { width: 816, height: 1056 } });
    await tab.goto(`file://${htmlFile}`, { waitUntil: "load" });
    await tab.evaluate(() => document.fonts.ready);
    report = await tab.evaluate(() => [...document.querySelectorAll(".page")].map((p, i) => {
      const box = p.getBoundingClientRect();
      // Anything past the page's own margins (0.4in at the foot, 0.5in at the
      // side), or a block that has slid under the footer.
      const foot = p.querySelector("footer");
      const floor = foot ? foot.getBoundingClientRect().top + 1 : box.bottom - 0.4 * 96 + 1;
      const overflow = [...p.querySelectorAll("*")].filter(e => {
        const r = e.getBoundingClientRect();
        return r.width && r.height && !e.closest("footer") && (r.bottom > floor || r.right > box.right - 0.5 * 96 + 1);
      }).map(e => (typeof e.className === "string" ? e.className : "") || e.tagName).slice(0, 3);
      return { page: i + 1, kind: p.className.replace("page ", ""), overflow, clipped: p.scrollHeight > p.clientHeight + 1 };
    }));
    await tab.pdf({ path: out, width: "8.5in", height: "11in", printBackground: true, preferCSSPageSize: true, tagged: true });
    fs.rmSync(htmlFile, { force: true });
  } finally {
    await browser.close();
  }
  const bad = report.filter(r => r.overflow.length || r.clipped);
  for (const r of bad) log(`✗ ${name} page ${r.page} (${r.kind}) runs off the page: ${r.overflow.join(", ") || "clipped"}`);
  log(bad.length ? `✗ ${name}: ${bad.length} of ${report.length} pages overflow` : `✓ ${name}: ${report.length} pages${file.reviewed ? "" : ", preview"}, nothing runs off a page → ${path.relative(ROOT, out)}`);
  return { ok: !bad.length, report, widgets: [], out };
}

if (require.main === module) {
  const i = process.argv.indexOf("--lang");
  const lang = i >= 0 ? process.argv[i + 1] : null;
  const files = FILES.filter(f => !lang || f.lang === lang);
  if (!files.length) { console.error(`--lang must be one of ${[...new Set(FILES.map(f => f.lang))].join(", ")}`); process.exit(2); }
  (async () => {
    let ok = true;
    for (const f of files) ok = (await build({ kind: f.kind, lang: f.lang })).ok && ok;
    process.exit(ok ? 0 : 1);
  })().catch(e => { console.error(e); process.exit(1); });
}

module.exports = {
  FILES, PAGE_COPY, MOMENTS, CARDS_COPY, GUIDE_COPY, AGREEMENT, SESSION, SESSION_MINUTES, MEETINGS, JOURNEY, HOST,
  fileFor, offered, pageSection, cardFor, cardsFor, cardHelp, meetingPlan, qrTargets, docTitle, buildHtml, build
};
