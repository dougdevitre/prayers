// Generates static, crawlable pages for every day of every track, plus the
// fear index, sitemap.xml and robots.txt. The app itself is a hash-routed
// SPA, which search engines can't index per-day — these pages carry the
// content and link into the app.
//
//   node scripts/build-day-pages.js
//   SITE_URL=https://staging.example.com node scripts/build-day-pages.js
//
// SITE_URL defaults to production. It used to default to empty, which meant
// forgetting the environment variable silently shipped pages with no
// canonical link and no sitemap at all — a failure with no symptom. The
// default is the committed output, and CI diffs it, so a wrong value is
// visible in review rather than absent from the crawl.
//
// Core days publish under day/ (stable URLs); other tracks under track/<id>/.
//
// It also writes the Prayer Book (the traditional prayers, one page each, with
// a page of their own for the Roman Catholic ones), the privacy policy and
// terms of use in both languages, the workbook kit's download page (a preview
// until the pastoral review is done; scripts/publish-workbook.js), and the 404
// page Vercel serves for any unknown path.

const fs = require("fs");
const path = require("path");
const { tracks, fearIndex } = require("../content.js");
const { esTracks, esGroups, esFearIndex } = require("../content.es.js");

const SITE_URL = (process.env.SITE_URL || "https://prayers.dougdevitre.org").replace(/\/+$/, "");
const OG_IMAGE = `${SITE_URL}/og-card.png`;
const root = path.join(__dirname, "..");

// slugify is shared with the app's calendar reminder (logic.js), so the
// links the app writes and the pages this generates cannot drift.
const { slugify } = require("../logic.js");
const { shareLinks, shareIcons: ICON } = require("../share.js");
// Each day page previews with its own card (api/card.js renders it); the
// address carries a hash of what the card shows, so an edit is a new URL.
const { cardFor, prayerCardFor, rosaryCardFor, cardPath } = require("../cards.js");
const { rosary, rosarySteps, mysteryRef, daysLabel, rosaryPagePath } = require("../rosary.js");
const { prayerBook } = require("../prayerbook.js");
const kit = require("./publish-workbook.js");
const { copyFor: workbookCopy, journeyFor: workbookJourney, WORKBOOK_JOURNEYS } = require("./build-print-workbook.js");
const companions = require("./build-companions.js");
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
// Meta descriptions are cut to 155 characters; at a word, with an ellipsis,
// rather than mid-word ("…it is to stand. Standing means refu").
const clip = (text, max) => {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  const head = (space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:—–-]+$/, "");
  // A cut that lands on a sentence's end reads complete as it is.
  return /[.!?]$/.test(head) ? head : head + "…";
};
const pageName = (track, i) => `${String(i + 1).padStart(2, "0")}-${slugify(track.days[i][0])}`;

// Every generated page carries the same nav and footer, in its own language.
// A search visitor lands on day 14 of a courage story far more often than on
// the landing page, and those pages used to be dead ends.
const APP = "/app";
// A link into the app from a page in `code`'s language, ready to go in an
// href (a query's & is written &amp;). The app keeps the language a reader
// chose, so a Spanish page asks for Spanish: a first visit, or a reader
// pressing "Calma ahora" in a hard moment, opens in the language they were
// reading. English pages leave a reader's choice alone.
const appLink = (code, query = "", hash = "") => {
  const q = [query, code === "es" ? "lang=es" : ""].filter(Boolean).join("&amp;");
  return `${APP}${q ? `?${q}` : ""}${hash}`;
};

// The one public contact address, used by the privacy policy and the terms.
// It is published on those pages, so change it here (and rebuild) if a
// dedicated inbox replaces it.
const CONTACT_EMAIL = "dougdevitre@gmail.com";

// Both locales. `prefix` is the URL prefix ("" for English, "/es" for Spanish)
// and is also the directory the pages are written into.
const LOCALES = [
  {
    code: "en", prefix: "", tracks, fearIndex, groups: null,
    nav: [
      { href: appLink("en"), label: "Open the app", app: true },
      { href: appLink("en", "sos=1"), label: "Steady me now" },
      { href: "/fears", label: "Start from a fear" },
      { href: "/prayers", label: "Prayer Book" },
      { href: "/prayers/rosary", label: "Rosary" },
      { href: "/kids", label: "Kids" },
      { href: "/", label: "What Stand does" }
    ],
    legal: [
      { href: "/privacy", label: "Privacy" },
      { href: "/terms", label: "Terms" }
    ],
    openApp: "Open the app", menu: "Menu", navLabel: "Main", brandHome: "/",
    footerNote: "Free, and private by default.",
    reflection: "Reflection", pray: "Pray", declare: "Declare", practice: "Today’s practice", amen: "Amen.",
    dayWord: "Day", dayNav: n => `Day ${n}`,
    openDay: n => `Open Day ${n} in the app — with guided audio`,
    pageTitle: (n, t) => `Day ${n}: ${t} — Stand`,
    describe: (t, track) => `“${t}”: a prayer from Stand${track.id === "core" ? ", a 30-day journey from fear to faith" : ` — ${track.name}`}.`,
    daysWord: n => `${n} days`, openInApp: "open in the app",
    fearsTitle: "Where are you right now? — Stand",
    fearsDesc: "Say what you are afraid of \u2014 a court date, a diagnosis, a child, a bill, the dark \u2014 and start with the prayers written for it.",
    fearsEyebrow: "Start where you are", fearsHeading: "Where are you right now?",
    fearsLead: "You do not have to start at day one, and you do not have to know which journey you need. Find the sentence that sounds like your week, and begin there.",
    fearsCloseHeading: "None of these quite fit?",
    fearsCloseBody: "Open the app and press \u201cSteady me now\u201d. It takes ninety seconds and asks nothing of you first.",
    sosLabel: "Steady me now",
    switchLabel: "Español",
    imageAlt: "Stand — a prayer companion for fear",
    cardAlt: (n, t) => `Day ${n}: ${t} — the day’s reflection and the start of its prayer, from Stand`,
    share: { label: "Share this day", copy: "Copy link", copied: "Link copied", native: "Share…", x: "Share on X", facebook: "Share on Facebook", whatsapp: "Share on WhatsApp", email: "Share by email", url: "Page link",
      card: "Share as a card", download: "Download card", shareImage: "Share card",
      cardAlt: (n, t) => `Share card for Day ${n}: ${t}, with the day’s verse, reflection and prayer` },
    // The Prayer Book. Interface words only: the prayers, their names and the
    // section names and notes all come from prayers.js.
    book: {
      title: "Prayer Book — Stand",
      description: "Traditional Christian prayers in English and Spanish: the Our Father, the Creed, the Hail Mary, the Angelus and more, to read, share and listen to.",
      eyebrow: "Prayer Book", heading: "Prayer Book",
      lead: n => `${n} traditional prayers, in English and in Spanish. Read them here, share them, or listen to a recording in the app.`,
      catholicTitle: "Roman Catholic prayers — Prayer Book — Stand",
      catholicDescription: "Roman Catholic prayers in English and Spanish: the Hail Mary, Hail Holy Queen, Act of Contrition, Angelus, Memorare and the Prayer to St. Michael.",
      catholicLead: n => `${n} Roman Catholic devotions, in English and in Spanish. The prayers shared across the wider Christian tradition follow below.`,
      catholicLink: "The Roman Catholic prayers on a page of their own",
      pageTitle: name => `${name} — Prayer Book — Stand`,
      describe: name => `“${name}”, from the Stand Prayer Book, in English and Spanish.`,
      pray: "Pray",
      open: "Listen in the app — with a recording",
      openShort: "listen in the app",
      prayerNav: "Prayer navigation",
      shareLabel: "Share this prayer",
      imageAlt: name => `${name} — the opening of the prayer, from the Stand Prayer Book`,
      cardAlt: name => `Share card for ${name}, with the whole prayer`
    },
    // The Rosary's pages. Interface words only: the mysteries, their verses,
    // the Fatima Prayer and the prayers' names are rosary.js's and prayers.js's.
    rosary: {
      title: "The Rosary — Prayer Book — Stand",
      description: "How to pray the Rosary, step by step: the prayers in order, the Joyful, Luminous, Sorrowful and Glorious Mysteries, and which to pray each day.",
      lead: "Five decades of prayer, each opening on a moment in the life of Christ and his mother. Here are the order of prayer and the mysteries for each day, in English and in Spanish; the app goes through it with you one bead at a time.",
      openToday: "Pray today’s Rosary in the app",
      openSet: name => `Pray ${name.replace(/^The /, "the ")} in the app`,
      orderHeading: "The order of prayer",
      threeHailMarys: virtues => `Three Hail Marys, ${virtues.charAt(0).toLowerCase()}${virtues.slice(1)}`,
      eachDecade: "Then, for each of the five mysteries:",
      announce: "Announce the mystery, and pause on its verse",
      tenHailMarys: "Ten Hail Marys",
      optional: "(optional)",
      finally: "To close:",
      daysHeading: "The mysteries by day",
      prayedOn: days => `Prayed on ${days}.`,
      source: "The mysteries and the days they are prayed on follow St John Paul II’s apostolic letter",
      sourceTitle: "Rosarium Virginis Mariae",
      teaser: "The Rosary, step by step, with the mysteries for each day of the week.",
      teaserLink: "Pray the Rosary",
      ordinals: ["first", "second", "third", "fourth", "fifth"],
      mysteryHeading: (ordinal, adjective) => `The ${ordinal} ${adjective} Mystery`,
      setTitle: name => `${name} — The Rosary — Stand`,
      setDescribe: (name, days) => `${name} of the Rosary, prayed on ${days}: each of the five with a verse of scripture, in English and Spanish, to read and pray.`,
      setNav: "Mysteries navigation",
      shareLabel: "Share these mysteries",
      imageAlt: name => `${name}: the five mysteries of the Rosary, from Stand`,
      cardAlt: name => `Share card for ${name}, with the five mysteries and their references`,
      overviewImageAlt: "The Rosary: the four sets of mysteries and the days they are prayed on, from Stand",
      overviewShareLabel: "Share the Rosary",
      overviewCardAlt: "Share card for the Rosary, with the four sets of mysteries and the days they are prayed on"
    },
    // The workbook kit's download page. The file names, page counts, sizes and
    // edition lines come from the kit itself (workbook/files.json and the
    // workbook's own copy).
    workbook: {
      path: "/workbook", navLabel: "Printable workbook",
      title: "The 30-day workbooks — Stand",
      description: "Both 30-day journeys, Stand and Shelter, as free workbooks to print and write in by hand or to fill in on screen, with a flyer for churches.",
      eyebrow: "Printable workbook", heading: "The 30-day workbooks",
      lead: "Thirty days of Scripture, prayer and one small practice, with room to write down what you notice along the way. Every day is also in the app, where it can be read aloud.",
      preview: "This is a preview.",
      editionsKicker: "Download", editionsHeading: "Two journeys, each in two editions",
      print: { heading: "To print", body: "For pen and paper: lines to write on, circles to fill in, and a tracker for the thirty days.", button: "Download the print edition" },
      fillable: { heading: "To fill in on screen", body: "The same pages, with boxes to type in and circles to tap. Open it in a PDF app that can fill in forms, and save after each day. What you type stays in your copy of the file, which sends none of it anywhere.", button: "Download the fillable edition" },
      other: ["En español:", "los cuadernos de 30 días"],
      groupsKicker: "For churches and groups", groupsHeading: "Share Stand with your congregation",
      groupsLead: "A flyer for the notice board and a half-sheet insert for the bulletin, each with a code that opens the app and the help lines. Each has a line for your church’s name: type it in before printing, or write it by hand.",
      flyer: { heading: "Flyer", body: "One page, for a notice board or a table at the back." },
      insert: { heading: "Bulletin insert", body: "Two half sheets on one page, to cut along the dashed line." },
      paper: { print: "US Letter", fillable: "US Letter", flyer: "US Letter", insert: "US Letter, landscape" },
      langNames: { en: "English", es: "Español" },
      groupsNote: "Print at actual size (100%). You are welcome to print as many flyers and inserts as you need. If a group is praying through the thirty days together, each person can download their own copy of the workbook, or you can share this page’s link.",
      aboutKicker: "Good to know", aboutHeading: "Plain files, kept private",
      about: "These are plain PDF files, with no tracking and nothing that runs when you open them. Stand offers spiritual encouragement and prayer. It is not medical, mental health, legal or financial advice, and it is not a substitute for a licensed professional. If you need help now, the numbers are in every file and in the app.",
      details: ({ pages, paper, size }) => `PDF · ${pages} ${pages === 1 ? "page" : "pages"} · ${paper} · ${size}`,
      size: bytes => bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)}\u00a0KB` : `${(bytes / 1024 / 1024).toFixed(1)}\u00a0MB`
    }
  },
  {
    code: "es", prefix: "/es", tracks: esTracks, fearIndex: esFearIndex, groups: esGroups,
    nav: [
      { href: appLink("es"), label: "Abrir la app", app: true },
      { href: appLink("es", "sos=1"), label: "Calma ahora" },
      { href: "/es/fears", label: "Empezar por un miedo" },
      { href: "/es/oraciones", label: "Devocionario" },
      { href: "/es/oraciones/rosario", label: "Rosario" },
      { href: "/kids", label: "Para niños (en inglés)" },
      { href: "/es", label: "Qué hace Stand" }
    ],
    legal: [
      { href: "/es/privacy", label: "Privacidad" },
      { href: "/es/terms", label: "Términos" }
    ],
    openApp: "Abrir la app", menu: "Menú", navLabel: "Principal", brandHome: "/es",
    footerNote: "Gratis y privado por defecto.",
    reflection: "Reflexión", pray: "Ora", declare: "Declara", practice: "Práctica de hoy", amen: "Amén.",
    dayWord: "Día", dayNav: n => `Día ${n}`,
    openDay: n => `Abrir el día ${n} en la app — con audio guiado`,
    pageTitle: (n, t) => `Día ${n}: ${t} — Stand`,
    describe: (t, track) => `«${t}»: una oración de Stand${track.id === "core" ? ", un camino de 30 días del miedo a la fe" : ` — ${track.name}`}.`,
    daysWord: n => `${n} días`, openInApp: "abrir en la app",
    fearsTitle: "¿Dónde estás ahora mismo? — Stand",
    fearsDesc: "Di a qué le tienes miedo \u2014 una cita en el tribunal, un diagnóstico, un hijo, una cuenta, la oscuridad \u2014 y empieza con las oraciones escritas para eso.",
    fearsEyebrow: "Empieza donde estás", fearsHeading: "¿Dónde estás ahora mismo?",
    fearsLead: "No tienes que empezar en el día uno, ni saber qué camino necesitas. Encuentra la frase que se parezca a tu semana y empieza ahí.",
    fearsCloseHeading: "¿Ninguna encaja del todo?",
    fearsCloseBody: "Abre la app y pulsa «Calma ahora». Son noventa segundos y no te pide nada primero.",
    sosLabel: "Calma ahora",
    switchLabel: "English",
    imageAlt: "Stand — un compañero de oración para el miedo",
    cardAlt: (n, t) => `Día ${n}: ${t} — la reflexión del día y el comienzo de su oración, de Stand`,
    share: { label: "Compartir este día", copy: "Copiar enlace", copied: "Enlace copiado", native: "Compartir…", x: "Compartir en X", facebook: "Compartir en Facebook", whatsapp: "Compartir en WhatsApp", email: "Compartir por correo", url: "Enlace de la página",
      card: "Compartir como tarjeta", download: "Descargar tarjeta", shareImage: "Compartir tarjeta",
      cardAlt: (n, t) => `Tarjeta para compartir del Día ${n}: ${t}, con el versículo, la reflexión y la oración del día` },
    book: {
      title: "Devocionario — Stand",
      description: "Oraciones cristianas tradicionales en español y en inglés: el Padre Nuestro, el Credo, el Ave María, el Ángelus y más, para leer, compartir y escuchar.",
      eyebrow: "Devocionario", heading: "Devocionario",
      lead: n => `${n} oraciones tradicionales, en español y en inglés. Léelas aquí, compártelas o escucha una grabación en la app.`,
      catholicTitle: "Oraciones católicas romanas — Devocionario — Stand",
      catholicDescription: "Oraciones católicas romanas en español y en inglés: el Ave María, la Salve, el Acto de Contrición, el Ángelus, el Memorare y la oración a San Miguel.",
      catholicLead: n => `${n} devociones católicas romanas, en español y en inglés. Más abajo están las oraciones compartidas por la tradición cristiana en general.`,
      catholicLink: "Las oraciones católicas romanas en su propia página",
      pageTitle: name => `${name} — Devocionario — Stand`,
      describe: name => `«${name}», del Devocionario de Stand, en español y en inglés.`,
      pray: "Ora",
      open: "Escuchar en la app — con una grabación",
      openShort: "escuchar en la app",
      prayerNav: "Navegación de oraciones",
      shareLabel: "Compartir esta oración",
      imageAlt: name => `${name}: el comienzo de la oración, del Devocionario de Stand`,
      cardAlt: name => `Tarjeta para compartir de ${name}, con la oración completa`
    },
    rosary: {
      title: "El Santo Rosario — Devocionario — Stand",
      description: "Cómo rezar el Rosario paso a paso: las oraciones en orden, los misterios gozosos, luminosos, dolorosos y gloriosos, y cuáles rezar cada día.",
      lead: "Cinco decenas de oración, cada una abierta a un momento de la vida de Cristo y de su madre. Aquí están el orden de las oraciones y los misterios de cada día, en español y en inglés; la app te acompaña cuenta por cuenta.",
      openToday: "Rezar el Rosario de hoy en la app",
      openSet: name => `Rezar los ${name.toLocaleLowerCase("es")} en la app`,
      orderHeading: "El orden de las oraciones",
      threeHailMarys: virtues => `Tres avemarías, ${virtues.charAt(0).toLowerCase()}${virtues.slice(1)}`,
      eachDecade: "Después, por cada uno de los cinco misterios:",
      announce: "Anuncia el misterio y detente en su versículo",
      tenHailMarys: "Diez avemarías",
      optional: "(opcional)",
      finally: "Para terminar:",
      daysHeading: "Los misterios de cada día",
      prayedOn: days => `Se rezan los ${days}.`,
      source: "Los misterios y los días en que se rezan siguen la carta apostólica de san Juan Pablo II",
      sourceTitle: "Rosarium Virginis Mariae",
      teaser: "El Rosario paso a paso, con los misterios de cada día de la semana.",
      teaserLink: "Rezar el Rosario",
      ordinals: ["Primer", "Segundo", "Tercer", "Cuarto", "Quinto"],
      mysteryHeading: (ordinal, adjective) => `${ordinal} misterio ${adjective}`,
      setTitle: name => `${name} — El Santo Rosario — Stand`,
      setDescribe: (name, days) => `Los ${name.toLowerCase()} del Rosario, que se rezan los ${days}: cada uno con un versículo de la Escritura, en español y en inglés.`,
      setNav: "Navegación de misterios",
      shareLabel: "Compartir estos misterios",
      imageAlt: name => `${name}: los cinco misterios del Rosario, de Stand`,
      cardAlt: name => `Tarjeta para compartir de los ${name.toLowerCase()}, con los cinco misterios y sus citas`,
      overviewImageAlt: "El Rosario: los cuatro grupos de misterios y los días en que se rezan, de Stand",
      overviewShareLabel: "Compartir el Rosario",
      overviewCardAlt: "Tarjeta para compartir del Rosario, con los cuatro grupos de misterios y los días en que se rezan"
    },
    workbook: {
      path: "/es/cuaderno", navLabel: "Cuaderno para imprimir",
      title: "Los cuadernos de 30 días — Stand",
      description: "Los dos caminos de 30 días, Firme y Abrigo, como cuadernos gratuitos para imprimir y escribir a mano o rellenar en pantalla, con un volante para iglesias.",
      eyebrow: "Cuaderno para imprimir", heading: "Los cuadernos de 30 días",
      lead: "Treinta días de Escritura, oración y una pequeña práctica, con espacio para escribir lo que vas notando en el camino. Cada día también está en la app, donde se puede escuchar en voz alta.",
      preview: "Esta es una vista previa.",
      editionsKicker: "Descargar", editionsHeading: "Dos caminos, cada uno en dos ediciones",
      print: { heading: "Para imprimir", body: "Para papel y lápiz: líneas para escribir, círculos para rellenar y un registro de los treinta días.", button: "Descargar la edición para imprimir" },
      fillable: { heading: "Para rellenar en pantalla", body: "Las mismas páginas, con recuadros para escribir y círculos para marcar. Ábrelo en una app de PDF que permita rellenar formularios y guarda después de cada día. Lo que escribas se queda en tu copia del archivo, que no lo envía a ninguna parte.", button: "Descargar la edición rellenable" },
      other: ["In English:", "the 30-day workbooks"],
      groupsKicker: "Para iglesias y grupos", groupsHeading: "Comparte Stand con tu comunidad",
      groupsLead: "Un volante para el tablón de anuncios y una media hoja para el boletín, cada uno con un código que abre la app y con las líneas de ayuda. Los dos tienen una línea para el nombre de tu iglesia: escríbelo en pantalla antes de imprimir, o a mano.",
      flyer: { heading: "Volante", body: "Una hoja, para el tablón de anuncios o una mesa a la entrada." },
      insert: { heading: "Media hoja para el boletín", body: "Dos medias hojas en una página, para cortar por la línea punteada." },
      paper: { print: "tamaño carta", fillable: "tamaño carta", flyer: "tamaño carta", insert: "tamaño carta, horizontal" },
      langNames: { en: "English", es: "Español" },
      groupsNote: "Imprime a tamaño real (100 %). Puedes imprimir todos los volantes y medias hojas que necesites. Si un grupo va a orar junto los treinta días, cada persona puede descargar su propia copia del cuaderno, o pueden compartir el enlace de esta página.",
      aboutKicker: "Para tener en cuenta", aboutHeading: "Archivos sencillos y privados",
      about: "Son archivos PDF sencillos, sin rastreo y sin nada que se ejecute al abrirlos. Stand ofrece acompañamiento espiritual y oración. No es consejo médico, de salud mental, legal ni financiero, y no sustituye a un profesional con licencia. Si necesitas ayuda ahora, los números están en cada archivo y en la app.",
      details: ({ pages, paper, size }) => `PDF · ${pages} ${pages === 1 ? "página" : "páginas"} · ${paper} · ${size}`,
      size: bytes => bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)}\u00a0KB` : `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")}\u00a0MB`
    }
  }
];

// The workbook's download page joins the menus, the footers and the sitemap
// once the pastoral review is done (scripts/publish-workbook.js); until then
// it is a preview, reached only by its link.
const WORKBOOK_PUBLIC = kit.isPublic();
if (WORKBOOK_PUBLIC) {
  for (const L of LOCALES) L.nav.splice(L.nav.length - 1, 0, { href: L.workbook.path, label: L.workbook.navLabel });
}

// A <details> disclosure rather than a scripted dropdown: these pages carry
// no JavaScript beyond the deferred share.js enhancement, the production CSP
// allows none inline, and the open state is announced natively. `alt` is the same page in the other language, so a
// reader who lands on the wrong one can cross over in a tap.
function siteNav(L, current, alt) {
  const items = L.nav.filter(l => l.href !== current)
    .map(l => `            <li><a href="${l.href}">${l.label}</a></li>`)
    .concat(alt ? [`            <li><a href="${alt}" hreflang="${L.code === "en" ? "es" : "en"}">${L.switchLabel}</a></li>`] : [])
    .join("\n");
  return `      <nav class="site-nav" aria-label="${L.navLabel}">
        <a class="nav-cta" href="${appLink(L.code)}">${L.openApp}</a>
        <details class="nav-menu">
          <summary>${L.menu}</summary>
          <ul>
${items}
          </ul>
        </details>
      </nav>`;
}

// The privacy policy and terms close the list on every page, after the
// ways onward.
function siteFooter(L, current) {
  const links = L.nav.filter(l => l.href !== current && !l.app)
    .concat(L.legal.filter(l => l.href !== current))
    .map(l => `<a href="${l.href}">${l.label}</a>`).join(" \u00b7 ");
  return `    <footer class="landing-footer">
      <a class="complete-button" href="${appLink(L.code)}">${L.openApp}</a>
      <p class="footer-links">${links}</p>
      <p>${L.footerNote}</p>
    </footer>`;
}

// Shared social card. One image for every page: a link to any of these pages
// used to preview as a blank grey box, because no og:image existed anywhere
// in the repo. Regenerate the image with scripts/build-og-card.js.
//
// hreflang pairs each page with its translation and names the English one as
// x-default, so a search engine serves the right language rather than
// treating the two as duplicates of each other.
function socialMeta({ L, title, description, type, relPath, altPath, image = OG_IMAGE, imageAlt = L.imageAlt }) {
  const alternates = altPath ? [
    `  <link rel="alternate" hreflang="en" href="${SITE_URL}${L.code === "en" ? relPath : altPath}" />`,
    `  <link rel="alternate" hreflang="es" href="${SITE_URL}${L.code === "es" ? relPath : altPath}" />`,
    `  <link rel="alternate" hreflang="x-default" href="${SITE_URL}${L.code === "en" ? relPath : altPath}" />`
  ].join("\n") + "\n" : "";
  // Width, height and alt let a scraper lay the card out before it fetches
  // the image (and give the alt text screen readers announce in a feed);
  // the twitter:* names are what X reads first, falling back to og:* only
  // sometimes, so they are stated rather than assumed.
  return `  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:type" content="${type}" />
  <meta property="og:url" content="${SITE_URL}${relPath}" />
  <meta property="og:image" content="${image}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="${esc(imageAlt)}" />
  <meta property="og:site_name" content="Stand" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(title)}" />
  <meta name="twitter:description" content="${esc(description)}" />
  <meta name="twitter:image" content="${image}" />
  <meta name="twitter:image:alt" content="${esc(imageAlt)}" />
  <meta property="og:locale" content="${L.code === "es" ? "es_ES" : "en_US"}" />
  <meta property="og:locale:alternate" content="${L.code === "es" ? "en_US" : "es_ES"}" />
${alternates}  <link rel="canonical" href="${SITE_URL}${relPath}" />`;
}

// Structured data for one day: an Article in a series, with its translation
// and a breadcrumb trail. The landing page already carries a WebSite and a
// SoftwareApplication under the same CSP — a JSON-LD block is data, not a
// script, so script-src 'self' does not block it (the smoke suite checks).
// "</" is escaped so no content string could ever close the script element.
function structuredData({ L, track, id, i, title, ref, description, relPath, altPath, other, image }) {
  const url = `${SITE_URL}${relPath}`;
  const altUrl = `${SITE_URL}${altPath}`;
  const seriesUrl = `${SITE_URL}${urlBaseFor(L, id)}/${slugs[L.code][id][0]}`;
  const article = {
    "@type": "Article",
    "@id": `${url}#article`,
    headline: `${L.dayNav(i + 1)}: ${title}`,
    name: title,
    description,
    url,
    mainEntityOfPage: url,
    inLanguage: L.code,
    image,
    isAccessibleForFree: true,
    citation: ref,
    position: i + 1,
    isPartOf: { "@type": "CreativeWorkSeries", "@id": `${seriesUrl}#series`, name: track.name, url: seriesUrl, inLanguage: L.code },
    publisher: { "@type": "Organization", name: "Stand", url: `${SITE_URL}/` }
  };
  // The two languages point at each other, so a search engine sees one work
  // in two languages rather than two works.
  article[L.code === "en" ? "workTranslation" : "translationOfWork"] = { "@type": "Article", "@id": `${altUrl}#article`, inLanguage: other };
  const breadcrumb = {
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Stand", item: `${SITE_URL}${L.brandHome}` },
      { "@type": "ListItem", position: 2, name: track.short, item: seriesUrl },
      { "@type": "ListItem", position: 3, name: `${L.dayNav(i + 1)}: ${title}`, item: url }
    ]
  };
  return JSON.stringify({ "@context": "https://schema.org", "@graph": [article, breadcrumb] }, null, 2).replace(/<\//g, "<\\/");
}

// The share row on every day page: copy the link, the device's share sheet,
// and four intent links. The links are plain anchors and work with no
// JavaScript at all; the two buttons start hidden and share.js reveals them,
// so a reader without scripts never sees a control that does nothing. Icons
// come from share.js, inline SVG, so the page loads nothing from any
// platform. The caption is the verse and its reference, the same text the
// app shares.
function shareRow({ L, url, title, text, label = L.share.label }) {
  const links = shareLinks({ url, title, text });
  const S = { ...L.share, label };
  const platform = (name, label) => `<a class="share-link" href="${esc(links[name])}" target="_blank" rel="noopener noreferrer" aria-label="${esc(label)}" title="${esc(label)}">${ICON[name]}</a>`;
  return `        <nav class="share-row" aria-label="${esc(S.label)}" data-url="${esc(url)}" data-title="${esc(title)}" data-text="${esc(text)}">
          <span class="share-label">${esc(S.label)}</span>
          <button type="button" class="share-copy" data-copied="${esc(S.copied)}" hidden>${ICON.link}<span>${esc(S.copy)}</span></button>
          <button type="button" class="share-native" hidden>${ICON.share}<span>${esc(S.native)}</span></button>
          ${platform("x", S.x)}
          ${platform("facebook", S.facebook)}
          ${platform("whatsapp", S.whatsapp)}
          ${platform("email", S.email)}
          <input class="share-url" type="text" readonly value="${esc(url)}" aria-label="${esc(S.url)}" hidden />
        </nav>`;
}

// The day's share card (api/card.js renders it): shown on the page, with a
// Download link that needs no script, and a Share button that share.js
// reveals only where the device can share an image file. Site-relative, so
// it works on previews and in the test server as well as in production.
function shareCard({ L, card, fileName, alt }) {
  const src = cardPath(card, "post");
  const S = L.share;
  return `        <figure class="share-card">
          <p class="section-kicker">${esc(S.card)}</p>
          <a class="share-card-image" href="${src}"><img src="${src}" width="1080" height="1350" loading="lazy" decoding="async" alt="${esc(alt)}" /></a>
          <figcaption>
            <a class="share-card-download" href="${src}" download="${esc(fileName)}">${ICON.download}<span>${esc(S.download)}</span></a>
            <button type="button" class="share-card-native" data-file="${esc(fileName)}" hidden>${ICON.share}<span>${esc(S.shareImage)}</span></button>
          </figcaption>
        </figure>`;
}

function weekFor(track, i) {
  const w = track.weeks;
  if (w.length < 5) return w[0];
  return i < 7 ? w[0] : i < 14 ? w[1] : i < 21 ? w[2] : i < 29 ? w[3] : w[4];
}

// Page names for both locales up front, so each page can link to its
// translation: same track, same day index, different slug.
const localeOf = code => LOCALES.find(L => L.code === code);
const trackFor = (L, id) => L.code === "en" ? tracks[id] : { ...tracks[id], ...L.tracks[id] };
const slugs = {};
for (const L of LOCALES) {
  slugs[L.code] = {};
  for (const id of Object.keys(tracks)) {
    slugs[L.code][id] = trackFor(L, id).days.map((_, i) => pageName(trackFor(L, id), i));
  }
}
const urlBaseFor = (L, id) => id === "core" ? `${L.prefix}/day` : `${L.prefix}/track/${id}`;
const dayPath = (code, id, i) => `${urlBaseFor(localeOf(code), id)}/${slugs[code][id][i]}`;

const allPaths = [];

for (const L of LOCALES) {
  const other = L.code === "en" ? "es" : "en";
  for (const id of Object.keys(tracks)) {
    const track = trackFor(L, id);
    const dirRel = id === "core" ? path.join(L.prefix.slice(1), "day") : path.join(L.prefix.slice(1), "track", id);
    const urlBase = urlBaseFor(L, id);
    // Every journey's days name the journey, Stand's too (reminder.js appDayLink).
    const appQuery = `track=${id}`;
    fs.mkdirSync(path.join(root, dirRel), { recursive: true });

    for (let i = 0; i < track.days.length; i++) {
      const [title, ref, verse, reflection, prayer, declaration, action] = track.days[i];
      const pageTitle = L.pageTitle(i + 1, title);
      const description = clip(`${L.describe(title, track)} ${reflection}`, 155);
      const relPath = `${urlBase}/${slugs[L.code][id][i]}`;
      const altPath = dayPath(other, id, i);
      const card = cardFor(L.code, id, i);
      if (!card || card.slug !== slugs[L.code][id][i]) throw new Error(`share card for ${relPath} does not match its page`);
      const image = `${SITE_URL}${cardPath(card, "og")}`;
      const imageAlt = L.cardAlt(i + 1, title);
      const prev = i > 0 ? `<a href="${urlBase}/${slugs[L.code][id][i - 1]}">← ${L.dayNav(i)}</a>` : "<span></span>";
      const next = i < track.days.length - 1 ? `<a href="${urlBase}/${slugs[L.code][id][i + 1]}">${L.dayNav(i + 2)} →</a>` : "<span></span>";

      const html = `<!doctype html>
<html lang="${L.code}" class="theme-auto">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="theme-color" content="#132a3a" />
  <meta name="description" content="${esc(description)}" />
${socialMeta({ L, title: pageTitle, description, type: "article", relPath, altPath, image, imageAlt })}
  <link rel="icon" href="/icon.svg" type="image/svg+xml" />
  <link rel="stylesheet" href="/styles.css" />
  <title>${esc(pageTitle)}</title>
  <script type="application/ld+json">
${structuredData({ L, track, id, i, title, ref, description, relPath, altPath, other, image })}
  </script>
</head>
<body>
  <div class="app-shell">
    <header class="topbar">
      <a class="brand" href="${L.brandHome}" aria-label="Stand"><span class="brand-mark">✦</span><span>STAND</span></a>
${siteNav(L, relPath, altPath)}
    </header>
    <main>
      <article class="devotional">
        <p class="eyebrow">${esc(weekFor(track, i))}</p>
        <div class="title-row"><div><p class="day-number">${L.dayWord} ${String(i + 1).padStart(2, "0")}</p><h1>${esc(title)}</h1></div></div>
        <blockquote class="scripture"><p>“${esc(verse)}”</p><cite>${esc(ref)}</cite></blockquote>
        <section class="content-section"><h2>${L.reflection}</h2><p>${esc(reflection)}</p></section>
        <section class="prayer-panel"><p class="section-kicker">${L.pray}</p><p>${esc(prayer)}</p><p class="amen">${L.amen}</p></section>
        <section class="declaration-panel"><p class="section-kicker">${L.declare}</p><p>${esc(declaration)}</p></section>
        <section class="action-panel" id="practice"><div class="action-icon">→</div><div><p class="section-kicker">${L.practice}</p><p>${esc(action)}</p></div></section>
${shareRow({ L, url: `${SITE_URL}${relPath}`, title: pageTitle, text: `“${verse}” — ${ref}` })}
${shareCard({ L, card, fileName: `stand-${id === "core" ? "" : `${id}-`}${slugs[L.code][id][i]}.png`, alt: L.share.cardAlt(i + 1, title) })}
        <a class="complete-button" href="${appLink(L.code, appQuery, `#${i + 1}`)}">${L.openDay(i + 1)}</a>
        <nav class="day-nav" aria-label="${L.code === "es" ? "Navegación de días" : "Day navigation"}">${prev}${next}</nav>
      </article>
    </main>
${siteFooter(L, relPath)}
  </div>
  <script src="/share.js" defer></script>
</body>
</html>
`;
      fs.writeFileSync(path.join(root, dirRel, `${slugs[L.code][id][i]}.html`), html);
      allPaths.push(relPath);
    }
  }

  // The fear index as a crawlable page. These phrases are close to what
  // people actually search for, and they existed only inside a dialog.
  // Built from the same fearIndex the app uses, so the two cannot drift.
  const relPath = `${L.prefix}/fears`;
  const altPath = `${other === "en" ? "" : "/es"}/fears`;
  const rows = L.fearIndex.filter(([, id]) => tracks[id]).map(([label, id]) => ({
    label, id, track: trackFor(L, id), href: dayPath(L.code, id, 0)
  }));
  const groups = [];
  for (const row of rows) {
    const key = tracks[row.id].group || "";
    const name = L.groups ? (L.groups[key] || key) : key;
    const group = groups.find(g => g.name === name);
    if (group) group.rows.push(row); else groups.push({ name, rows: [row] });
  }
  const sections = groups.map(group => `
      <section class="landing-section">
        <h2 class="section-kicker">${esc(group.name)}</h2>
        <div class="feature-grid">
${group.rows.map(row => `          <div class="feature-card">
            <h3><a href="${row.href}">${esc(row.label)}</a></h3>
            <p>${esc(row.track.name)} \u00b7 ${L.daysWord(row.track.days.length)} \u00b7 <a href="${appLink(L.code, `track=${row.id}`)}">${L.openInApp}</a></p>
          </div>`).join("\n")}
        </div>
      </section>`).join("\n");

  const html = `<!doctype html>
<html lang="${L.code}" class="theme-auto">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="theme-color" content="#132a3a" />
  <meta name="description" content="${esc(L.fearsDesc)}" />
${socialMeta({ L, title: L.fearsTitle, description: L.fearsDesc, type: "website", relPath, altPath })}
  <link rel="icon" href="/icon.svg" type="image/svg+xml" />
  <link rel="stylesheet" href="/styles.css" />
  <title>${esc(L.fearsTitle)}</title>
</head>
<body>
  <div class="app-shell">
    <header class="topbar">
      <a class="brand" href="${L.brandHome}" aria-label="Stand"><span class="brand-mark">\u2726</span><span>STAND</span></a>
${siteNav(L, relPath, altPath)}
    </header>
    <main>
      <section class="landing-hero">
        <p class="eyebrow">${esc(L.fearsEyebrow)}</p>
        <h1>${esc(L.fearsHeading)}</h1>
        <p class="landing-lead">${esc(L.fearsLead)}</p>
        <a class="complete-button" href="${appLink(L.code)}">${L.openApp}</a>
      </section>
${sections}
      <section class="landing-section landing-close">
        <h2>${esc(L.fearsCloseHeading)}</h2>
        <p>${esc(L.fearsCloseBody)}</p>
        <a class="complete-button sos-cta" href="${appLink(L.code, "sos=1")}">${L.sosLabel}</a>
      </section>
    </main>
${siteFooter(L, relPath)}
  </div>
</body>
</html>
`;
  fs.mkdirSync(path.join(root, L.prefix.slice(1) || "."), { recursive: true });
  fs.mkdirSync(path.join(root, L.prefix.slice(1), "fears"), { recursive: true });
  fs.writeFileSync(path.join(root, L.prefix.slice(1), "fears", "index.html"), html);
}

// ---------------------------------------------------------------------
// The Prayer Book: the traditional prayers from prayers.js, one page each,
// listed on /prayers (/es/oraciones), with the Roman Catholic ones also on a
// page of their own. prayerbook.js decides the order and the addresses; the
// words, names and section names are the corpus's own, so a page cannot say
// anything the app does not. Each prayer page has its own share card
// (cards.js, track "prayers") and opens the prayer in the app.
const bookPaths = [];

function bookPage({ L, title, description, relPath, altPath, type = "website", image, imageAlt, head = "", main }) {
  return `<!doctype html>
<html lang="${L.code}" class="theme-auto">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="theme-color" content="#132a3a" />
  <meta name="description" content="${esc(description)}" />
${socialMeta({ L, title, description, type, relPath, altPath, image, imageAlt })}
  <link rel="icon" href="/icon.svg" type="image/svg+xml" />
  <link rel="stylesheet" href="/styles.css" />
  <title>${esc(title)}</title>
${head}</head>
<body>
  <div class="app-shell">
    <header class="topbar">
      <a class="brand" href="${L.brandHome}" aria-label="Stand"><span class="brand-mark">✦</span><span>STAND</span></a>
${siteNav(L, relPath, altPath)}
    </header>
    <main>
${main}
    </main>
${siteFooter(L, relPath)}
  </div>
${type === "article" ? `  <script src="/share.js" defer></script>\n` : ""}</body>
</html>
`;
}

// Each language's own app link: the prayer opens in the app, in the page's
// language (app.js reads ?prayer= and ?lang=).
const appPrayerLink = (L, id) => appLink(L.code, `prayer=${id}`);

// A section of prayer cards, as on the fear index.
function bookSection(L, tradition, { id, more } = {}) {
  const B = L.book;
  const cards = prayerBook.prayers().filter(p => p.tradition === tradition).map(p => `          <div class="feature-card">
            <h3><a href="${prayerBook.prayerPath(L.code, p.id)}">${esc(p.name[L.code])}</a></h3>
            <p>${esc(clip(p.text[L.code].trim(), 110))} · <a href="${appPrayerLink(L, p.id)}">${B.openShort}</a></p>
          </div>`).join("\n");
  return `      <section class="landing-section"${id ? ` id="${id}"` : ""}>
        <h2 class="section-kicker">${esc(prayerBook.label(tradition, L.code))}</h2>
        <p class="tradition-note">${esc(prayerBook.note(tradition, L.code))}</p>
        <div class="feature-grid">
${cards}
        </div>${more ? `\n        <p class="landing-fineprint"><a href="${more.href}">${esc(more.label)}</a></p>` : ""}
      </section>`;
}

function prayerStructuredData({ L, item, title, description, relPath, altPath, image }) {
  const url = `${SITE_URL}${relPath}`;
  const bookUrl = `${SITE_URL}${prayerBook.bookPath(L.code)}`;
  const article = {
    "@type": "Article",
    "@id": `${url}#article`,
    headline: item.name[L.code],
    name: item.name[L.code],
    description,
    url,
    mainEntityOfPage: url,
    inLanguage: L.code,
    image,
    isAccessibleForFree: true,
    isPartOf: { "@type": "CreativeWork", "@id": `${bookUrl}#book`, name: L.book.heading, url: bookUrl, inLanguage: L.code },
    publisher: { "@type": "Organization", name: "Stand", url: `${SITE_URL}/` }
  };
  article[L.code === "en" ? "workTranslation" : "translationOfWork"] = { "@type": "Article", "@id": `${SITE_URL}${altPath}#article`, inLanguage: L.code === "en" ? "es" : "en" };
  const trail = [["Stand", `${SITE_URL}${L.brandHome}`], [L.book.heading, bookUrl]];
  if (prayerBook.sectionSlugs[item.tradition]) trail.push([prayerBook.label(item.tradition, L.code), `${SITE_URL}${prayerBook.sectionPath(L.code, item.tradition)}`]);
  trail.push([item.name[L.code], url]);
  const breadcrumb = {
    "@type": "BreadcrumbList",
    itemListElement: trail.map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item }))
  };
  return JSON.stringify({ "@context": "https://schema.org", "@graph": [article, breadcrumb] }, null, 2).replace(/<\//g, "<\\/");
}

// The Rosary's pages sit inside the book: /prayers/rosary and one page per set
// of mysteries (/prayers/rosary/joyful), /es/oraciones/rosario/gozosos.
const rosaryPath = (code, set) => rosaryPagePath(code, set && set.id);

function rosaryTeaser(L) {
  const R = L.rosary;
  return `      <section class="landing-section" id="rosary">
        <h2 class="section-kicker">${esc(rosary.name[L.code])}</h2>
        <p>${esc(R.teaser)} <a href="${rosaryPath(L.code)}">${esc(R.teaserLink)} →</a></p>
      </section>`;
}

for (const L of LOCALES) {
  const other = L.code === "en" ? "es" : "en";
  const B = L.book;
  const dir = path.join(root, prayerBook.bookPath(L.code).slice(1));
  fs.mkdirSync(dir, { recursive: true });
  const all = prayerBook.prayers();

  // One page per prayer, in book order, each linking to the next.
  all.forEach((item, i) => {
    const name = item.name[L.code];
    const text = item.text[L.code].trim();
    const relPath = prayerBook.prayerPath(L.code, item.id);
    const altPath = prayerBook.prayerPath(other, item.id);
    const title = B.pageTitle(name);
    const description = clip(`${B.describe(name)} ${text}`, 155);
    const card = prayerCardFor(L.code, item.id);
    const image = `${SITE_URL}${cardPath(card, "og")}`;
    const link = (p, arrowFirst) => `<a href="${prayerBook.prayerPath(L.code, p.id)}">${arrowFirst ? "← " : ""}${esc(p.name[L.code])}${arrowFirst ? "" : " →"}</a>`;
    const prev = i > 0 ? link(all[i - 1], true) : "<span></span>";
    const next = i < all.length - 1 ? link(all[i + 1], false) : "<span></span>";
    const main = `      <article class="devotional prayer-page">
        <p class="eyebrow"><a href="${prayerBook.bookPath(L.code)}">${B.eyebrow}</a></p>
        <div class="title-row"><div><p class="day-number"><a href="${prayerBook.sectionPath(L.code, item.tradition)}">${esc(prayerBook.label(item.tradition, L.code))}</a></p><h1>${esc(name)}</h1></div></div>
        <p class="tradition-note">${esc(prayerBook.note(item.tradition, L.code))}</p>
        <section class="prayer-panel"><p class="section-kicker">${B.pray}</p><p>${esc(text)}</p></section>
${shareRow({ L, url: `${SITE_URL}${relPath}`, title, text: card.prayerLead, label: B.shareLabel })}
${shareCard({ L, card, fileName: `stand-${L.code === "en" ? "prayer" : "oracion"}-${card.slug}.png`, alt: B.cardAlt(name) })}
        <a class="complete-button" href="${appPrayerLink(L, item.id)}">${B.open}</a>
        <nav class="day-nav" aria-label="${B.prayerNav}">${prev}${next}</nav>
      </article>`;
    const head = `  <script type="application/ld+json">
${prayerStructuredData({ L, item, title, description, relPath, altPath, image })}
  </script>
`;
    fs.writeFileSync(path.join(dir, `${card.slug}.html`), bookPage({ L, title, description, relPath, altPath, type: "article", image, imageAlt: B.imageAlt(name), head, main }));
    bookPaths.push(relPath);
  });

  // The book: every section, in order. Only the Roman Catholic section has a
  // page of its own, linked from its heading's section.
  {
    const relPath = prayerBook.bookPath(L.code);
    const altPath = prayerBook.bookPath(other);
    const sections = prayerBook.sections.map(t => bookSection(L, t, {
      id: t,
      more: prayerBook.sectionSlugs[t] && { href: prayerBook.sectionPath(L.code, t), label: B.catholicLink }
    })).join("\n");
    const main = `      <section class="landing-hero">
        <p class="eyebrow">${B.eyebrow}</p>
        <h1>${esc(B.heading)}</h1>
        <p class="landing-lead">${esc(B.lead(all.length))}</p>
        <a class="complete-button" href="${appLink(L.code)}">${L.openApp}</a>
      </section>
${rosaryTeaser(L)}
${sections}`;
    fs.writeFileSync(path.join(dir, "index.html"), bookPage({ L, title: B.title, description: B.description, relPath, altPath, main }));
    bookPaths.push(relPath);
  }

  // The Roman Catholic prayers on their own, then the shared ones.
  for (const tradition of Object.keys(prayerBook.sectionSlugs)) {
    const relPath = prayerBook.sectionPath(L.code, tradition);
    const altPath = prayerBook.sectionPath(other, tradition);
    const count = all.filter(p => p.tradition === tradition).length;
    const rest = prayerBook.sections.filter(t => t !== tradition).map(t => bookSection(L, t)).join("\n");
    const main = `      <section class="landing-hero">
        <p class="eyebrow"><a href="${prayerBook.bookPath(L.code)}">${B.eyebrow}</a></p>
        <h1>${esc(prayerBook.label(tradition, L.code))}</h1>
        <p class="landing-lead">${esc(B.catholicLead(count))}</p>
        <a class="complete-button" href="${appLink(L.code)}">${L.openApp}</a>
      </section>
${rosaryTeaser(L)}
${bookSection(L, tradition)}
${rest}`;
    fs.writeFileSync(path.join(root, `${relPath.slice(1)}.html`), bookPage({ L, title: B.catholicTitle, description: B.catholicDescription, relPath, altPath, main }));
    bookPaths.push(relPath);
  }
}

// The Rosary: how it is prayed and the mysteries for each day, then one page
// per set of mysteries, each with its verses, its own card, and a link that
// opens that set in the app's guided Rosary.
function rosaryStructuredData({ L, set, title, description, relPath, altPath, image }) {
  const url = `${SITE_URL}${relPath}`;
  const bookUrl = `${SITE_URL}${prayerBook.bookPath(L.code)}`;
  const overviewUrl = `${SITE_URL}${rosaryPath(L.code)}`;
  const article = {
    "@type": "Article", "@id": `${url}#article`, headline: set.name[L.code], name: set.name[L.code], description, url,
    mainEntityOfPage: url, inLanguage: L.code, image, isAccessibleForFree: true,
    citation: set.mysteries.map(m => mysteryRef(m, L.code)),
    isPartOf: { "@type": "CreativeWork", "@id": `${overviewUrl}#rosary`, name: rosary.name[L.code], url: overviewUrl, inLanguage: L.code },
    publisher: { "@type": "Organization", name: "Stand", url: `${SITE_URL}/` }
  };
  article[L.code === "en" ? "workTranslation" : "translationOfWork"] = { "@type": "Article", "@id": `${SITE_URL}${altPath}#article`, inLanguage: L.code === "en" ? "es" : "en" };
  const trail = [["Stand", `${SITE_URL}${L.brandHome}`], [L.book.heading, bookUrl], [rosary.name[L.code], overviewUrl], [set.name[L.code], url]];
  const breadcrumb = { "@type": "BreadcrumbList", itemListElement: trail.map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })) };
  return JSON.stringify({ "@context": "https://schema.org", "@graph": [article, breadcrumb] }, null, 2).replace(/<\//g, "<\\/");
}

for (const L of LOCALES) {
  const other = L.code === "en" ? "es" : "en";
  const B = L.book;
  const R = L.rosary;
  const code = L.code;
  fs.mkdirSync(path.join(root, rosaryPath(code).slice(1)), { recursive: true });
  const prayerLink = id => `<a href="${prayerBook.prayerPath(code, id)}">${esc(prayerBook.byId(id).name[code])}</a>`;

  // The overview: the order of prayer, the Fatima Prayer, the sets by day.
  {
    const relPath = rosaryPath(code);
    const altPath = rosaryPath(other);
    const card = rosaryCardFor(code);
    const image = `${SITE_URL}${cardPath(card, "og")}`;
    const main = `      <section class="landing-hero">
        <p class="eyebrow"><a href="${prayerBook.bookPath(code)}">${B.eyebrow}</a></p>
        <h1>${esc(rosary.name[code])}</h1>
        <p class="landing-lead">${esc(R.lead)}</p>
        <a class="complete-button" href="${appLink(code, "rosary=today")}">${esc(R.openToday)}</a>
      </section>
      <section class="landing-section" id="order">
        <h2 class="section-kicker">${R.orderHeading}</h2>
        <ol class="rosary-order">
          <li>${prayerLink("sign-of-the-cross")}</li>
          <li>${prayerLink("apostles-creed")}</li>
          <li>${prayerLink("our-father")}</li>
          <li>${esc(R.threeHailMarys(rosary.virtues[code]))} (${prayerLink("hail-mary")})</li>
          <li>${prayerLink("glory-be")}</li>
          <li>${esc(R.eachDecade)}
            <ol>
              <li>${esc(R.announce)}</li>
              <li>${prayerLink("our-father")}</li>
              <li>${esc(R.tenHailMarys)} (${prayerLink("hail-mary")})</li>
              <li>${prayerLink("glory-be")}</li>
              <li><a href="#fatima">${esc(rosary.fatima.name[code])}</a> ${esc(R.optional)}</li>
            </ol>
          </li>
          <li>${esc(R.finally)} ${prayerLink("hail-holy-queen")}, ${prayerLink("sign-of-the-cross")}</li>
        </ol>
        <section class="prayer-panel" id="fatima"><h3 class="section-kicker">${esc(rosary.fatima.name[code])}</h3><p>${esc(rosary.fatima.text[code])}</p></section>
      </section>
      <section class="landing-section" id="days">
        <h2 class="section-kicker">${R.daysHeading}</h2>
        <div class="feature-grid">
${rosary.sets.map(set => `          <div class="feature-card">
            <h3><a href="${rosaryPath(code, set)}">${esc(set.name[code])}</a></h3>
            <p>${esc(R.prayedOn(daysLabel(set, code)))} ${esc(set.mysteries.map(m => m.name[code]).join(" · "))}</p>
          </div>`).join("\n")}
        </div>
        <p class="landing-fineprint">${esc(R.source)} <a href="https://www.vatican.va/content/john-paul-ii/${code}/apost_letters/2002/documents/hf_jp-ii_apl_20021016_rosarium-virginis-mariae.html"><cite>${R.sourceTitle}</cite></a> (2002).</p>
      </section>
      <section class="landing-section" id="share">
${shareRow({ L, url: `${SITE_URL}${relPath}`, title: R.title, text: R.description, label: R.overviewShareLabel })}
${shareCard({ L, card, fileName: `stand-${code === "es" ? "rosario" : "rosary"}.png`, alt: R.overviewCardAlt })}
      </section>`;
    fs.writeFileSync(path.join(root, relPath.slice(1), "index.html"), bookPage({ L, title: R.title, description: R.description, relPath, altPath, image, imageAlt: R.overviewImageAlt, main }));
    bookPaths.push(relPath);
  }

  // One page per set of mysteries.
  rosary.sets.forEach((set, i) => {
    const name = set.name[code];
    const days = daysLabel(set, code);
    const relPath = rosaryPath(code, set);
    const altPath = rosaryPath(other, set);
    const title = R.setTitle(name);
    const description = clip(R.setDescribe(name, days), 160);
    const card = rosaryCardFor(code, set.id);
    const image = `${SITE_URL}${cardPath(card, "og")}`;
    const link = (s, arrowFirst) => `<a href="${rosaryPath(code, s)}">${arrowFirst ? "← " : ""}${esc(s.name[code])}${arrowFirst ? "" : " →"}</a>`;
    const prev = i > 0 ? link(rosary.sets[i - 1], true) : "<span></span>";
    const next = i < rosary.sets.length - 1 ? link(rosary.sets[i + 1], false) : "<span></span>";
    const mysteries = set.mysteries.map((m, n) => `        <section class="content-section rosary-mystery" id="${m.id}">
          <p class="section-kicker">${esc(R.mysteryHeading(R.ordinals[n], set.adjective[code]))}</p>
          <h2>${esc(m.name[code])}</h2>
          <blockquote class="scripture"><p>“${esc(m.verse[code])}”</p><cite>${esc(mysteryRef(m, code))}</cite></blockquote>${m.note ? `
          <p class="tradition-note">${esc(m.note[code])}</p>` : ""}
        </section>`).join("\n");
    const main = `      <article class="devotional prayer-page rosary-page">
        <p class="eyebrow"><a href="${rosaryPath(code)}">${esc(rosary.name[code])}</a></p>
        <div class="title-row"><div><p class="day-number">${esc(R.prayedOn(days).replace(/\.$/, ""))}</p><h1>${esc(name)}</h1></div></div>
${mysteries}
${shareRow({ L, url: `${SITE_URL}${relPath}`, title, text: card.prayerLead, label: R.shareLabel })}
${shareCard({ L, card, fileName: `stand-${code === "es" ? "rosario" : "rosary"}-${card.slug}.png`, alt: R.cardAlt(name) })}
        <a class="complete-button" href="${appLink(code, `rosary=${set.id}`)}">${esc(R.openSet(name))}</a>
        <nav class="day-nav" aria-label="${R.setNav}">${prev}${next}</nav>
      </article>`;
    const head = `  <script type="application/ld+json">
${rosaryStructuredData({ L, set, title, description, relPath, altPath, image })}
  </script>
`;
    fs.writeFileSync(path.join(root, `${relPath.slice(1)}.html`), bookPage({ L, title, description, relPath, altPath, type: "article", image, imageAlt: R.imageAlt(name), head, main }));
    bookPaths.push(relPath);
  });
}

// ---------------------------------------------------------------------
// Privacy policy and terms of use, in both languages.
//
// Plain language, short sections, nothing claimed that the code does not do:
// every statement below was checked against this repository (localStorage
// only, no cookies or analytics, the Cache API for offline audio, Vercel
// hosting, the /calendar.ics query, the scrubbed /api/report error reports,
// pre-rendered ElevenLabs narration). If the app changes what it stores or
// sends, these pages must change with it.
//
// Section bodies are trusted markup written here, not content, so they are
// not escaped; headings are. Paragraph text stays on one line because
// .content-section p is white-space:pre-line.
const DRAFT_NOTE = "Plain-language draft for review by an attorney before publication.";
const contactLink = `<a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>`;
const para = s => `<p>${s}</p>`;
const list = items => `<ul>\n${items.map(i => `            <li>${i}</li>`).join("\n")}\n          </ul>`;

// Plain-language draft for review by an attorney before publication.
const PRIVACY = {
  slug: "privacy",
  en: {
    title: "Privacy — Stand",
    description: "How Stand handles your information, in plain language: no account, no cookies, no tracking, and what you write stays on your device.",
    eyebrow: "Privacy policy",
    heading: "Privacy",
    summary: "Stand has no account, no cookies, no advertising and no tracking, and it never sells or shares your personal data. What you write, save and choose in the app stays on your own device; we never see it. Like any website, Stand is delivered by a hosting company, which receives basic technical information in order to send you the pages. The sections below explain each of these in a little more detail.",
    sections: [
      ["What Stand does not do", [
        list(["No account and no sign-in.", "No cookies.", "No advertising.", "No analytics or tracking scripts.", "No selling or sharing of your personal data."])
      ]],
      ["What stays on your device", [
        para("Everything you enter in Stand — your progress, notes, journal, fear check-ins, favorites and preferences — is stored only on your own device, in your browser’s local storage. It is not sent to us or to anyone else."),
        para("It leaves your device only if you choose to take it out: by downloading your journal as a text file (.txt), by downloading a backup file (.json), or by sharing."),
        para("Stand has no password of its own. Anyone who can open your device can open Stand and read what you have written there, and a downloaded journal or backup file is not locked either. If that is a concern, keep those files somewhere private; “Erase all data” removes everything from this device.")
      ]],
      ["Removing your data", [
        para("You can delete everything at any time with “Erase all data” in the app. Clearing your browser’s stored data for this site deletes it too."),
        para("One thing to know on iPhone: Safari may delete a website’s stored data after about a week without a visit, unless the site has been added to your Home Screen. If your notes matter to you, please download a backup from time to time.")
      ]],
      ["Listening offline", [
        para("If you turn on “Keep a week of audio on this device”, audio recordings are saved on your device, in the browser’s cache, so they can play without a connection. Turning it off, or erasing all data, deletes them.")
      ]],
      ["Hosting", [
        para("The website and the audio recordings are served by Vercel, our hosting provider; the recordings come from stand-audio.vercel.app. Like any web host, Vercel receives technical information with each request, such as your IP address, your browser type and the page you asked for, in order to deliver the site and protect it. You can read <a href=\"https://vercel.com/legal/privacy-policy\">Vercel’s privacy notice</a>.")
      ]],
      ["Error reports", [
        para("If part of Stand stops working on your device, the app sends a short technical report to our host so we can fix it: the kind of error, a shortened error message with any quoted text removed, the file and line in Stand’s own code where it happened, and the page it happened on. It never includes your notes, your progress or anything you typed, and it carries no identifier. At most three reports are sent per visit, and none if your browser sends the Global Privacy Control signal. Reports are kept only in our host’s logs, for a short time.")
      ]],
      ["Calendar reminders", [
        para("Calendar reminders show each day’s title, verse and practice in your calendar, where anyone who can see your calendar or your lock screen can read them. If you turn on “Private” in the reminder options, each reminder says only “Stand — daily prayer”, with a link into the app."),
        para("If you subscribe to Stand’s calendar feed (/calendar.ics), your calendar app will request a link from time to time. That link contains only the journey, the day to start on, a date, a time, the language and a few option settings. It contains no notes and no personal details. The request is handled by our host.")
      ]],
      ["Your lock screen", [
        para("While Stand plays a prayer, your phone may show it on the lock screen and in notifications. There, Stand names a day only as “Guided prayer” with the day’s number, never by its title or what it is about, and Steady me now only as “Guided prayer”. Traditional prayers, such as the Angelus, appear under their own names. Your phone may also show Stand’s name and icon and the website’s address.")
      ]],
      ["Recorded narration", [
        para("The spoken narration was produced ahead of time with ElevenLabs text-to-speech. Nothing you enter in Stand is ever sent to ElevenLabs or to any AI service.")
      ]],
      ["Sharing", [
        para("When you use Share, Copy link, or a link to X, Facebook, WhatsApp or email, what happens next is governed by that platform. Stand adds no tracking parameters to the links it shares.")
      ]],
      ["Children", [
        para("Stand is not directed to children under 13.")
      ]],
      ["Changes to this policy", [
        para("If this policy changes, the new version will be posted on this page with a new date.")
      ]],
      ["Contact", [
        para(`If you have a question about your privacy, you can write to ${contactLink}.`)
      ]]
    ],
    updated: "Last updated: 18 October 2026"
  },
  es: {
    title: "Privacidad — Stand",
    description: "Cómo trata Stand tu información, en palabras sencillas: sin cuenta, sin cookies, sin rastreo, y lo que escribes se queda en tu dispositivo.",
    eyebrow: "Política de privacidad",
    heading: "Privacidad",
    summary: "Stand no tiene cuentas, ni cookies, ni publicidad, ni rastreo, y nunca vende ni comparte tus datos personales. Lo que escribes, guardas y eliges en la app se queda en tu propio dispositivo; nosotros nunca lo vemos. Como cualquier sitio web, Stand llega a ti a través de una empresa de alojamiento, que recibe información técnica básica para poder enviarte las páginas. Aquí abajo te lo explicamos con un poco más de detalle.",
    sections: [
      ["Lo que Stand no hace", [
        list(["No hay cuenta ni inicio de sesión.", "No usa cookies.", "No muestra publicidad.", "No lleva scripts de analítica ni de rastreo.", "No vende ni comparte tus datos personales."])
      ]],
      ["Lo que se queda en tu dispositivo", [
        para("Todo lo que introduces en Stand —tu progreso, tus notas, tu diario, tus registros del miedo, tus favoritos y tus preferencias— se guarda solo en tu propio dispositivo, en el almacenamiento local del navegador. No se envía ni a nosotros ni a nadie."),
        para("Solo sale de tu dispositivo si tú decides sacarlo: al descargar tu diario como archivo de texto (.txt), al descargar un respaldo (.json) o al compartir."),
        para("Stand no tiene contraseña propia. Cualquiera que pueda abrir tu dispositivo puede abrir Stand y leer lo que escribiste, y un diario o un respaldo descargado tampoco está protegido. Si eso te preocupa, guarda esos archivos en un lugar privado; “Borrar todos los datos” elimina todo de este dispositivo.")
      ]],
      ["Cómo borrar tus datos", [
        para("Puedes borrarlo todo cuando quieras con “Borrar todos los datos” en la app. Si borras los datos guardados de este sitio en tu navegador, también desaparecen."),
        para("Algo importante en iPhone: Safari puede borrar los datos que guarda un sitio web si pasa alrededor de una semana sin que lo visites, a menos que hayas añadido el sitio a tu pantalla de inicio. Si tus notas son valiosas para ti, descarga un respaldo de vez en cuando.")
      ]],
      ["Escuchar sin conexión", [
        para("Si activas «Guardar una semana de audio en este dispositivo», las grabaciones de audio se guardan en tu dispositivo, en la caché del navegador, para que suenen aunque no tengas internet. Al desactivarla, o al borrar todos los datos, se eliminan.")
      ]],
      ["Alojamiento", [
        para("El sitio web y las grabaciones de audio los sirve Vercel, nuestro proveedor de alojamiento; las grabaciones llegan desde stand-audio.vercel.app. Como cualquier servidor web, Vercel recibe información técnica con cada solicitud —por ejemplo, tu dirección IP, el tipo de navegador y la página que pediste— para poder entregarte el sitio y protegerlo. Puedes leer el <a href=\"https://vercel.com/legal/privacy-policy\">aviso de privacidad de Vercel</a>.")
      ]],
      ["Informes de errores", [
        para("Si alguna parte de Stand deja de funcionar en tu dispositivo, la app envía un breve informe técnico a nuestro proveedor de alojamiento para que podamos arreglarlo: el tipo de error, un mensaje de error abreviado sin el texto entre comillas, el archivo y la línea del código de Stand donde ocurrió, y la página en la que estabas. Nunca incluye tus notas, tu progreso ni nada de lo que escribiste, y no lleva ningún identificador. Se envían como máximo tres informes por visita, y ninguno si tu navegador envía la señal Global Privacy Control. Los informes se guardan solo en los registros de nuestro proveedor, por poco tiempo.")
      ]],
      ["Recordatorios en el calendario", [
        para("Los recordatorios muestran en tu calendario el título, el versículo y la práctica de cada día, y cualquiera que pueda ver tu calendario o tu pantalla bloqueada puede leerlos. Si activas «Privado» en las opciones del recordatorio, cada uno dice solo «Stand — oración diaria», con un enlace a la app."),
        para("Si te suscribes al calendario de Stand (/calendar.ics), tu app de calendario pedirá un enlace de vez en cuando. Ese enlace contiene solo el camino, el día en que empiezas, una fecha, una hora, el idioma y algunas opciones. No contiene notas ni datos personales. La solicitud la atiende nuestro proveedor de alojamiento.")
      ]],
      ["Tu pantalla bloqueada", [
        para("Mientras Stand reproduce una oración, tu teléfono puede mostrarla en la pantalla bloqueada y en las notificaciones. Allí, Stand nombra un día solo como «Oración guiada» con el número del día, nunca con su título ni con su tema, y Calma ahora solo como «Oración guiada». Las oraciones tradicionales, como el Ángelus, aparecen con su propio nombre. Tu teléfono también puede mostrar el nombre y el icono de Stand y la dirección del sitio web.")
      ]],
      ["Narración grabada", [
        para("La narración se grabó de antemano con la tecnología de texto a voz de ElevenLabs. Nada de lo que introduces en Stand se envía nunca a ElevenLabs ni a ningún servicio de inteligencia artificial.")
      ]],
      ["Compartir", [
        para("Cuando usas Compartir, Copiar enlace o un enlace a X, Facebook, WhatsApp o el correo, lo que ocurre después depende de esa plataforma y de sus propias reglas. Stand no añade parámetros de rastreo a los enlaces que comparte.")
      ]],
      ["Menores", [
        para("Stand no está dirigido a menores de 13 años.")
      ]],
      ["Cambios en esta política", [
        para("Si esta política cambia, publicaremos la nueva versión en esta página con una fecha nueva.")
      ]],
      ["Contacto", [
        para(`Si tienes alguna pregunta sobre tu privacidad, puedes escribir a ${contactLink}.`)
      ]]
    ],
    updated: "Última actualización: 18 de octubre de 2026"
  }
};

// Plain-language draft for review by an attorney before publication.
const TERMS = {
  slug: "terms",
  en: {
    title: "Terms of use — Stand",
    description: "The terms for using Stand, in plain language: spiritual encouragement rather than professional advice, where to find help in a crisis, and what you may share.",
    eyebrow: "Terms of use",
    heading: "Terms of use",
    summary: "Stand is a free companion for prayer when you are afraid. It offers spiritual encouragement, not medical, mental health, legal or financial advice, and it does not take the place of a licensed professional. If you are in crisis or in danger, please reach out for help now; the numbers are below. Stand is offered freely and as it is, and we ask only that you use it kindly.",
    sections: [
      ["What Stand is", [
        para("Stand offers spiritual encouragement and prayer. It is not medical, mental health, legal or financial advice, and it is not a substitute for a licensed professional."),
        para("The journeys about health and money pray alongside medical care and practical steps, never instead of them.")
      ]],
      ["If you are in crisis", [
        para("You do not have to carry this alone. If you are in the United States:"),
        list(["Call or text <a href=\"tel:988\">988</a>.", "Text HOME to 741741.", "For domestic violence, call the National Domestic Violence Hotline at <a href=\"tel:+18007997233\">1-800-799-7233</a>, or text START to 88788.", "If a child may be at risk, call or text the Childhelp National Child Abuse Hotline at <a href=\"tel:+18004224453\">1-800-422-4453</a>.", "If you are in immediate danger, call <a href=\"tel:911\">911</a>."]),
        para("Outside the United States, you can find a local helpline at <a href=\"https://findahelpline.com\">findahelpline.com</a>.")
      ]],
      ["Scripture", [
        para("The scripture in Stand is in the public domain: the World English Bible in English and the Reina-Valera 1909 in Spanish.")
      ]],
      ["Stand’s own words and recordings", [
        para("The original text, prayers and recordings in Stand belong to the Stand project. You are welcome to use them for your own personal, non-commercial prayer, and to share links to them with anyone.")
      ]],
      ["Offered freely, as it is", [
        para("Stand is free. It is provided “as is”, without warranties of any kind. The service may change, and it may stop.")
      ]],
      ["Using Stand", [
        para("Please use Stand kindly and lawfully, and do not try to disrupt the service.")
      ]],
      ["Your privacy", [
        para("How Stand handles information is explained in the <a href=\"/privacy\">privacy policy</a>.")
      ]],
      ["Contact", [
        para(`If you have a question about these terms, you can write to ${contactLink}.`)
      ]]
    ],
    updated: "Last updated: 17 October 2026"
  },
  es: {
    title: "Términos de uso — Stand",
    description: "Los términos de Stand, en palabras sencillas: acompañamiento espiritual y no consejo profesional, dónde buscar ayuda en una crisis y qué puedes compartir.",
    eyebrow: "Términos de uso",
    heading: "Términos de uso",
    summary: "Stand es un compañero gratuito para orar cuando tienes miedo. Ofrece acompañamiento espiritual, no consejo médico, de salud mental, legal ni financiero, y no ocupa el lugar de un profesional con licencia. Si estás en crisis o en peligro, busca ayuda ahora; los números están más abajo. Stand se ofrece gratis y tal como es, y solo te pedimos que lo uses con amabilidad.",
    sections: [
      ["Qué es Stand", [
        para("Stand ofrece acompañamiento espiritual y oración. No es consejo médico, de salud mental, legal ni financiero, y no sustituye a un profesional con licencia."),
        para("Los caminos sobre salud y dinero acompañan con oración la atención médica y los pasos prácticos; nunca los sustituyen.")
      ]],
      ["Si estás en crisis", [
        para("No tienes que cargar con esto a solas. Si estás en Estados Unidos:"),
        list(["Llama al <a href=\"tel:988\">988</a> y marca 2, o envía un mensaje de texto con la palabra AYUDA al 988.", "Envía HOLA por mensaje de texto al 741741.", "Ante la violencia doméstica, llama a la Línea Nacional de Violencia Doméstica al <a href=\"tel:+18007997233\">1-800-799-7233</a>; hay atención en español.", "Si un niño puede estar en riesgo, llama o envía un mensaje de texto a Childhelp, la línea nacional contra el abuso infantil, al <a href=\"tel:+18004224453\">1-800-422-4453</a>; hay intérpretes.", "Si estás en peligro inmediato, llama al <a href=\"tel:911\">911</a>."]),
        para("Fuera de Estados Unidos, puedes encontrar una línea de ayuda local en <a href=\"https://findahelpline.com\">findahelpline.com</a>.")
      ]],
      ["La Escritura", [
        para("La Escritura en Stand es de dominio público: la World English Bible en inglés y la Reina-Valera 1909 en español.")
      ]],
      ["Las palabras y grabaciones de Stand", [
        para("Los textos, las oraciones y las grabaciones originales de Stand pertenecen al proyecto Stand. Puedes usarlos para tu oración personal, sin fines comerciales, y compartir enlaces a ellos con quien quieras.")
      ]],
      ["Gratis y tal como es", [
        para("Stand es gratuito. Se ofrece “tal cual”, sin garantías de ningún tipo. El servicio puede cambiar, y también puede dejar de existir.")
      ]],
      ["Cómo usar Stand", [
        para("Te pedimos que uses Stand con amabilidad y dentro de la ley, y que no intentes interrumpir el servicio.")
      ]],
      ["Tu privacidad", [
        para("Cómo trata Stand la información se explica en la <a href=\"/es/privacy\">política de privacidad</a>.")
      ]],
      ["Contacto", [
        para(`Si tienes alguna pregunta sobre estos términos, puedes escribir a ${contactLink}.`)
      ]]
    ],
    updated: "Última actualización: 18 de octubre de 2026"
  }
};

// One document in one language, in the same shell as the fear index: the
// hero carries the plain summary, and each heading is a real h2 so the
// outline does not skip a level.
const legalPaths = [];
for (const doc of [PRIVACY, TERMS]) {
  for (const L of LOCALES) {
    const d = doc[L.code];
    const relPath = `${L.prefix}/${doc.slug}`;
    const altPath = `${L.code === "en" ? "/es" : ""}/${doc.slug}`;
    const sections = d.sections.map(([heading, body]) => `        <section class="content-section">
          <h2 class="section-kicker">${esc(heading)}</h2>
${body.map(b => `          ${b}`).join("\n")}
        </section>`).join("\n");
    const html = `<!doctype html>
<!-- ${DRAFT_NOTE} -->
<html lang="${L.code}" class="theme-auto">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="theme-color" content="#132a3a" />
  <meta name="description" content="${esc(d.description)}" />
${socialMeta({ L, title: d.title, description: d.description, type: "website", relPath, altPath })}
  <link rel="icon" href="/icon.svg" type="image/svg+xml" />
  <link rel="stylesheet" href="/styles.css" />
  <title>${esc(d.title)}</title>
</head>
<body>
  <div class="app-shell">
    <header class="topbar">
      <a class="brand" href="${L.brandHome}" aria-label="Stand"><span class="brand-mark">✦</span><span>STAND</span></a>
${siteNav(L, relPath, altPath)}
    </header>
    <main>
      <section class="landing-hero">
        <p class="eyebrow">${esc(d.eyebrow)}</p>
        <h1>${esc(d.heading)}</h1>
        <p class="landing-lead">${esc(d.summary)}</p>
      </section>
      <section class="landing-section">
${sections}
        <p class="landing-fineprint">${esc(d.updated)}</p>
      </section>
    </main>
${siteFooter(L, relPath)}
  </div>
</body>
</html>
`;
    fs.mkdirSync(path.join(root, L.prefix.slice(1), doc.slug), { recursive: true });
    fs.writeFileSync(path.join(root, L.prefix.slice(1), doc.slug, "index.html"), html);
    legalPaths.push(relPath);
  }
}

// The workbook kit's download page, /workbook and /es/cuaderno: the files
// scripts/publish-workbook.js built into workbook/, as files.json lists them,
// each language's workbook first and both languages' flyers, then the
// companions that have been released (scripts/build-companions.js). A preview
// until the pastoral review is done: it asks not to be indexed, and says why.
const workbookPaths = [];
{
  const files = kit.readFiles();
  const find = (lang, kind, journey = "core") => {
    const f = files.find(x => x.lang === lang && x.kind === kind && (x.journey || "core") === journey);
    if (!f) throw new Error(`workbook/files.json lists no ${lang} ${journey} ${kind}: run npm run publish:workbook`);
    return f;
  };
  for (const L of LOCALES) {
    const W = L.workbook;
    const other = LOCALES.find(o => o !== L);
    const relPath = W.path, altPath = other.workbook.path;
    const fileLink = (f, label) => `<a class="complete-button" href="/workbook/${f.file}" download type="application/pdf"${f.lang === L.code ? "" : ` hreflang="${f.lang}" lang="${f.lang}"`}>${esc(label)}</a>`;
    // One card per journey and edition: "Stand · To print", "Shelter · To print"…
    const edition = (journey, kind) => {
      const f = find(L.code, kind, journey), E = W[kind];
      const [name, subtitle] = workbookJourney(L.code, journey).name.split(" — ");
      return `          <div class="feature-card download-card">
            <h3>${esc(name)} · ${esc(E.heading)}</h3>
            <p>${esc(subtitle)}. ${esc(E.body)}</p>
            ${fileLink(f, `${E.button} (${name})`)}
            <p class="landing-fineprint">${esc(W.details({ pages: f.pages, paper: W.paper[kind], size: W.size(f.bytes) }))}. ${esc(workbookCopy(L.code, kind === "fillable", journey).edition)}</p>
          </div>`;
    };
    const share = kind => {
      const both = [L.code, other.code].map(lang => find(lang, kind));
      const sizes = both.map(f => `${W.langNames[f.lang]}\u00a0${W.size(f.bytes)}`).join(", ");
      return `          <div class="feature-card download-card">
            <h3>${esc(W[kind].heading)}</h3>
            <p>${esc(W[kind].body)}</p>
            <div class="download-links">
              ${both.map(f => fileLink(f, W.langNames[f.lang])).join("\n              ")}
            </div>
            <p class="landing-fineprint">${esc(W.details({ pages: both[0].pages, paper: W.paper[kind], size: sizes }))}</p>
          </div>`;
    };
    // The companions this page offers, as its own section: nothing at all
    // until one is released (`reviewed` in scripts/build-companions.js).
    const more = companions.pageSection(L.code, files, { details: W.details, size: W.size, paper: W.paper.print });
    const main = `      <section class="landing-hero">
        <p class="eyebrow">${esc(W.eyebrow)}</p>
        <h1>${esc(W.heading)}</h1>
        <p class="landing-lead">${esc(W.lead)}</p>${WORKBOOK_PUBLIC ? "" : `
        <p class="landing-fineprint">${esc(W.preview)} ${esc(workbookCopy(L.code).draft)}</p>`}
      </section>
      <section class="landing-section">
        <p class="section-kicker">${esc(W.editionsKicker)}</p>
        <h2>${esc(W.editionsHeading)}</h2>
        <div class="feature-grid">
${WORKBOOK_JOURNEYS.flatMap(journey => ["print", "fillable"].map(kind => edition(journey, kind))).join("\n")}
        </div>
        <p class="landing-fineprint" lang="${other.code}">${esc(W.other[0])} <a href="${altPath}" hreflang="${other.code}">${esc(W.other[1])}</a></p>
      </section>
      <section class="landing-section">
        <p class="section-kicker">${esc(W.groupsKicker)}</p>
        <h2>${esc(W.groupsHeading)}</h2>
        <p>${esc(W.groupsLead)}</p>
        <div class="feature-grid">
${share("flyer")}
${share("insert")}
        </div>
        <p class="landing-fineprint">${esc(W.groupsNote)}</p>
      </section>${more}
      <section class="landing-section">
        <p class="section-kicker">${esc(W.aboutKicker)}</p>
        <h2>${esc(W.aboutHeading)}</h2>
        <p>${esc(W.about)}</p>
      </section>`;
    const head = WORKBOOK_PUBLIC ? "" : `  <meta name="robots" content="noindex" />\n`;
    fs.mkdirSync(path.join(root, relPath.slice(1)), { recursive: true });
    fs.writeFileSync(path.join(root, relPath.slice(1), "index.html"), bookPage({ L, title: W.title, description: W.description, relPath, altPath, head, main }));
    if (WORKBOOK_PUBLIC) workbookPaths.push(relPath);
  }
}

// The 404 page. Vercel serves /404.html for any path that matches nothing,
// at that path, so a reader never knows which language they meant: one
// page carries both, and every link is absolute. It is never indexed and
// is not in the sitemap, and it carries no canonical or hreflang, since it
// stands in for whatever URL was mistyped. No script.
{
  const [en, es] = LOCALES;
  const description = "This page could not be found. Open Stand, steady yourself, or start from the home page.";
  const html = `<!doctype html>
<html lang="en" class="theme-auto">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="theme-color" content="#132a3a" />
  <meta name="robots" content="noindex" />
  <meta name="description" content="${esc(description)}" />
  <link rel="icon" href="/icon.svg" type="image/svg+xml" />
  <link rel="stylesheet" href="/styles.css" />
  <title>Page not found · Página no encontrada — Stand</title>
</head>
<body>
  <div class="app-shell">
    <header class="topbar">
      <a class="brand" href="/" aria-label="Stand"><span class="brand-mark">✦</span><span>STAND</span></a>
${siteNav(en, null, "/es")}
    </header>
    <main>
      <section class="landing-hero">
        <p class="eyebrow">Page not found</p>
        <h1>This page isn’t here.</h1>
        <p class="landing-lead">The link may be old, or a letter may have slipped — it happens. You can open the app, take ninety steady seconds, or start again from the home page.</p>
        <div class="hero-actions">
          <a class="complete-button" href="${appLink("en")}">${en.openApp}</a>
          <a class="complete-button sos-cta" href="${appLink("en", "sos=1")}">${en.sosLabel}</a>
        </div>
        <p class="landing-fineprint"><a href="/">Go to the home page</a></p>
      </section>
      <section class="landing-section landing-close" lang="es">
        <p class="section-kicker">Página no encontrada</p>
        <h2>Esta página no está aquí.</h2>
        <p>Puede que el enlace sea antiguo o que se haya colado una letra; son cosas que pasan. Puedes abrir la app, tomarte noventa segundos para recuperar la calma o empezar de nuevo desde la página de inicio.</p>
        <div class="hero-actions">
          <a class="complete-button" href="${appLink("es")}">${es.openApp}</a>
          <a class="complete-button sos-cta" href="${appLink("es", "sos=1")}">${es.sosLabel}</a>
        </div>
        <p class="landing-fineprint"><a href="/es">Ir a la página de inicio en español</a></p>
      </section>
    </main>
${siteFooter(en, null)}
  </div>
</body>
</html>
`;
  fs.writeFileSync(path.join(root, "404.html"), html);
}

// The landing pages are hand-written, not generated, but belong in the
// sitemap. /app is the SPA shell with no crawlable content of its own; the
// 404 page is deliberately absent. The kids' area (/kids) has a generator of
// its own, English only for now.
const kidsPaths = require("./build-kids-pages.js").build({ SITE_URL });
const urls = [`${SITE_URL}/`, `${SITE_URL}/es`, `${SITE_URL}/fears`, `${SITE_URL}/es/fears`,
  ...legalPaths.map(p => `${SITE_URL}${p}`),
  ...workbookPaths.map(p => `${SITE_URL}${p}`),
  ...bookPaths.map(p => `${SITE_URL}${p}`),
  ...kidsPaths.map(p => `${SITE_URL}${p}`),
  ...allPaths.map(p => `${SITE_URL}${p}`)];
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${u}</loc></url>`).join("\n")}\n</urlset>\n`;
fs.writeFileSync(path.join(root, "sitemap.xml"), sitemap);
fs.writeFileSync(path.join(root, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${SITE_URL}/sitemap.xml\n`);

console.log(`Wrote ${allPaths.length} day pages across ${LOCALES.length} languages, both fear indexes, ${bookPaths.length} Prayer Book pages, ${legalPaths.length} privacy and terms pages, the workbook pages (${WORKBOOK_PUBLIC ? "public" : "a preview, until the pastoral review is done"}), 404.html, sitemap.xml (${urls.length} URLs) and robots.txt`);
