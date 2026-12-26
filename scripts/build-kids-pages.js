// The kids' area: /kids and its pages, generated from kids/songs.json (the 33
// church-year songs: words, motions and lessons) and the Prayer Book corpus.
//
//   /kids                    hub
//   /kids/songs              all 33 songs, in church-year order
//   /kids/songs/<slug>       one song: video with captions, lyrics and motions
//   /kids/prayers            first prayers, with the recordings the app uses
//   /kids/church-year        the seasons and their colors
//   /kids/for-grown-ups      how to use the songs at home, in class or at church
//
// Each song page links its two printed sheets and the grown-ups page links the
// song planner and the choir book: PDFs under kids/sheets/, made by
// scripts/build-kids-sheets.js.
//
// The kids' pages have their own menu and never link into the app, Steady me
// now or the fear journeys: a child who wanders off a song page lands on
// another song, not on a page written for an adult in a hard moment. They
// carry no script but share.js (the share row, as on the day pages) and the
// hub's kids/now.js, and collect nothing. Videos stream from the kids' media host
// (KIDS_MEDIA, also in the CSP's media-src); captions and posters are served
// from this site. English only for now, so each page is its own x-default.
//
// Run by scripts/build-day-pages.js (npm run build:seo), which adds the paths
// it returns to the sitemap.

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { prayerBook } = require("../prayerbook.js");
const { audioManifest } = require("../audio-manifest.js");
const PACKS = require("./kids-packs.js");
const { readFiles, fingerprint } = require("./build-kids-pack.js");
const { PLANNER_FILE, FLYER_FILE, INSERT_FILE, BOOK_FILE, seasonAndDay } = require("./build-kids-sheets.js");
const { shareLinks, shareIcons: ICON } = require("../share.js");

const KIDS_MEDIA = "https://prayers-kids-media.vercel.app";
const ROOT = path.join(__dirname, "..");
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const clip = (text, max) => {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const head = cut.slice(0, cut.lastIndexOf(" ")).replace(/[\s,;:—–-]+$/, "");
  return /[.!?]$/.test(head) ? head : head + "…";
};
const mmss = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

const SEASONS = {
  "All seasons": { cls: "all", about: "The whole year at once: a song to learn the seasons and their colors." },
  "Advent": { cls: "violet", color: "Violet", about: "Four weeks of getting ready for Jesus. We wait, we hope and we light one more candle each week." },
  "Christmas": { cls: "gold", color: "White and gold", about: "Jesus is born! We celebrate God coming to us as a little baby, and the people who welcomed him." },
  "Ordinary Time": { cls: "green", color: "Green", about: "The growing season. Green like plants, because this is when we grow in faith, day by day." },
  "Lent": { cls: "violet", color: "Violet", about: "Forty days to say sorry, give to others and pray. We make room in our hearts for Jesus." },
  "Holy Week": { cls: "red", color: "Red, violet and white", about: "The most important week of the year: Jesus’ last supper, his death on the cross and the quiet wait." },
  "Easter": { cls: "gold", color: "White and gold, red at Pentecost", about: "Jesus rose again! Fifty days of alleluias, ending with the Holy Spirit at Pentecost." }
};
// The church year in order, for the seasons page.
const SEASON_ORDER = ["Advent", "Christmas", "Ordinary Time", "Lent", "Holy Week", "Easter"];

// First prayers: the Prayer Book's own words and recordings (never retyped
// here, so a page cannot drift from the app), plus the Guardian Angel prayer,
// which the Prayer Book does not carry: its recording, in the same voice, is
// on the kids' media host.
const FIRST_PRAYERS = [
  { id: "sign-of-the-cross", when: "To begin and end every prayer. Touch forehead, chest, left shoulder, right shoulder." },
  { id: "our-father", when: "The prayer Jesus taught his friends." },
  { id: "hail-mary", when: "Saying hello to Mary, Jesus’ mother, and asking her to pray for us." },
  { id: "glory-be", when: "A short prayer of praise. Good at the end of anything." },
  { id: "grace-before-meals", when: "Before we eat, to say thank you." },
  { id: "come-holy-spirit", when: "When we need help to be brave, kind or wise." },
  { id: "angel-of-god", name: "Angel of God (Guardian Angel Prayer)", when: "At bedtime, or any time we feel alone.",
    text: "Angel of God, my guardian dear, to whom God’s love commits me here, ever this day be at my side, to light and guard, to rule and guide. Amen.",
    audio: `${KIDS_MEDIA}/angel-of-god.mp3` }
];

// The share row and card, as on Stand's day pages: four platform links that
// work without script, plus Copy link, Share… and Share card, which the
// deferred, same-origin share.js reveals where the device can do them.
const SHARE = { copy: "Copy link", copied: "Link copied", native: "Share…", x: "Share on X", facebook: "Share on Facebook",
  whatsapp: "Share on WhatsApp", email: "Share by email", url: "Page link", card: "Share as a card", download: "Download card", shareImage: "Share card" };
function shareBlock({ url, title, text, label, card, cardAlt }) {
  const links = shareLinks({ url, title, text });
  const platform = (name, l) => `<a class="share-link" href="${esc(links[name])}" target="_blank" rel="noopener noreferrer" aria-label="${esc(l)}" title="${esc(l)}">${ICON[name]}</a>`;
  const file = `stand-kids-${card}.png`;
  return `      <section class="landing-section kids-share">
        <nav class="share-row" aria-label="${esc(label)}" data-url="${esc(url)}" data-title="${esc(title)}" data-text="${esc(text)}">
          <span class="share-label">${esc(label)}</span>
          <button type="button" class="share-copy" data-copied="${esc(SHARE.copied)}" hidden>${ICON.link}<span>${esc(SHARE.copy)}</span></button>
          <button type="button" class="share-native" hidden>${ICON.share}<span>${esc(SHARE.native)}</span></button>
          ${platform("x", SHARE.x)}
          ${platform("facebook", SHARE.facebook)}
          ${platform("whatsapp", SHARE.whatsapp)}
          ${platform("email", SHARE.email)}
          <input class="share-url" type="text" readonly value="${esc(url)}" aria-label="${esc(SHARE.url)}" hidden />
        </nav>
        <figure class="share-card">
          <p class="section-kicker">${esc(SHARE.card)}</p>
          <a class="share-card-image" href="/kids/cards/${card}.png"><img src="/kids/cards/${card}.png" width="1200" height="630" loading="lazy" decoding="async" alt="${esc(cardAlt)}" /></a>
          <figcaption>
            <a class="share-card-download" href="/kids/cards/${card}.png" download="${file}">${ICON.download}<span>${esc(SHARE.download)}</span></a>
            <button type="button" class="share-card-native" data-file="${file}" hidden>${ICON.share}<span>${esc(SHARE.shareImage)}</span></button>
          </figcaption>
        </figure>
      </section>`;
}

function shell({ site, relPath, title, description, image, imageAlt, type = "website", main, current, script = "",
  card = "kids", shareText = description, shareLabel = "Share this page" }) {
  const url = `${site}${relPath}`;
  const nav = [["/kids", "Kids home"], ["/kids/songs", "Songs"], ["/kids/prayers", "Prayers"], ["/kids/church-year", "Church year"], ["/kids/for-grown-ups", "For grown-ups"]];
  const items = nav.filter(([h]) => h !== current).map(([h, l]) => `            <li><a href="${h}">${l}</a></li>`).join("\n");
  return `<!doctype html>
<html lang="en" class="theme-auto">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="theme-color" content="#132a3a" />
  <meta name="description" content="${esc(description)}" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:type" content="${type}" />
  <meta property="og:url" content="${url}" />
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
  <meta property="og:locale" content="en_US" />
  <link rel="alternate" hreflang="en" href="${url}" />
  <link rel="alternate" hreflang="x-default" href="${url}" />
  <link rel="canonical" href="${url}" />
  <link rel="icon" href="/icon.svg" type="image/svg+xml" />
  <link rel="stylesheet" href="/styles.css" />
  <link rel="stylesheet" href="/kids/kids.css" />
  <script src="/share.js" defer></script>
${script ? `  <script src="${script}" defer></script>
` : ""}  <title>${esc(title)}</title>
</head>
<body class="kids">
  <div class="app-shell kids-shell">
    <header class="topbar">
      <a class="brand" href="/kids" aria-label="Stand Kids"><span class="brand-mark">♪</span><span>KIDS</span></a>
      <nav class="site-nav" aria-label="Kids menu">
        <a class="nav-cta" href="/kids/songs">Songs</a>
        <details class="nav-menu">
          <summary>Menu</summary>
          <ul>
${items}
          </ul>
        </details>
      </nav>
    </header>
    <main>
${main}
${shareBlock({ url, title, text: shareText, label: shareLabel, card, cardAlt: imageAlt })}
    </main>
    <footer class="landing-footer kids-footer">
      <p class="footer-links"><a href="/kids/songs">Songs</a> · <a href="/kids/prayers">Prayers</a> · <a href="/kids/church-year">Church year</a> · <a href="/kids/for-grown-ups">For grown-ups</a> · <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a></p>
      <p>Free songs and prayers for children. No sign-in, no ads and nothing collected. Grown-ups: <a href="/">Stand, a prayer companion</a>.</p>
    </footer>
  </div>
</body>
</html>
`;
}

// A printable season pack (scripts/kids-packs.js), on its season's section of
// the church year page and on the grown-ups page, once its text has been
// reviewed (`reviewed` in the pack's own file). Until then no page links it,
// and build() stops if kids/packs/files.json is behind a reviewed pack.
const packLink = p => p.reviewed
  ? `<p class="sheet-link"><a class="pill-button" href="/kids/packs/${p.file}" download><span aria-hidden="true">⤓</span> Download the ${esc(p.title)} pack (PDF)</a></p>`
  : "";

const seasonPill = s => `<span class="season-pill season-${SEASONS[s].cls}">${esc(s)}</span>`;
// The day a song is for, to follow its title. Easter Sunday's day is "Easter": the title has said it, so nothing follows.
const dayAfterTitle = g => g.title.includes(g.date) ? "" : g.date;

// A wide card: poster beside the words, for the one song a page features.
function featureCard(g) {
  return `          <a class="kid-feature" href="/kids/songs/${g.slug}">
            <img src="/kids/posters/${g.slug}.jpg" width="640" height="360" loading="lazy" decoding="async" alt="" />
            <span class="kid-card-body"><span class="kid-card-meta">Song ${g.n} · ${esc(g.date)} · ${mmss(g.duration)}</span><span class="kid-feature-title">${esc(g.title)}</span><span class="kid-card-text">${esc(g.lesson)} Learn every season’s color and what it means.</span><span class="kid-feature-cta">▶ Watch and sing</span></span>
          </a>`;
}

// Prev/next at the foot of a song page: small cards with the poster.
function navCard(g, dir) {
  return `<a class="song-nav-card song-nav-${dir}" href="/kids/songs/${g.slug}"><img src="/kids/posters/${g.slug}.jpg" width="640" height="360" loading="lazy" decoding="async" alt="" /><span><span class="kid-card-meta">${dir === "prev" ? "← Previous" : "Next →"}</span><span class="song-nav-title">${esc(g.title)}</span></span></a>`;
}

function songCard(g) {
  return `          <a class="kid-card" href="/kids/songs/${g.slug}">
            <img src="/kids/posters/${g.slug}.jpg" width="640" height="360" loading="lazy" decoding="async" alt="" />
            <span class="kid-card-body"><span class="kid-card-meta">Song ${g.n} · ${esc(g.date)}</span><span class="kid-card-title">${esc(g.title)}</span><span class="kid-card-text">${esc(g.lesson)}</span></span>
          </a>`;
}

// Consecutive songs in the same season, so Ordinary Time appears where it
// falls in the year (after Christmas, and again after Easter).
function runs(songs) {
  const out = [];
  for (const g of songs) {
    const last = out[out.length - 1];
    if (last && last.season === g.season) last.songs.push(g); else out.push({ season: g.season, songs: [g] });
  }
  // Ordinary Time comes twice: name each stretch so the two don't read as one.
  const ot = out.filter(r => r.season === "Ordinary Time");
  if (ot.length === 2) { ot[0].label = "Ordinary Time · winter"; ot[1].label = "Ordinary Time · summer and fall"; }
  for (const r of out) r.label = r.label || r.season;
  return out;
}

function sheetBlock(b) {
  if (/^(Narrator|How To Sing)/.test(b.h)) return "";
  if (/^(Kid Moment|Big Finish)/.test(b.h)) {
    return `        <section class="lyrics-callout${/^Kid/.test(b.h) ? " callout-kid" : " callout-finish"}">
          <h3><span aria-hidden="true">${/^Kid/.test(b.h) ? "★" : "✦"}</span> ${esc(b.h)}</h3>
${b.rows.map(r => `          <p>${r.w ? `<span class="who">${esc(r.w)}</span> ` : ""}${esc(r.t)}${r.m ? ` <em>(${esc(r.m)})</em>` : ""}</p>`).join("\n")}
        </section>`;
  }
  const rows = b.rows.length ? b.rows.map(r => `            <tr><td>${r.w ? `<span class="who">${esc(r.w)}</span> ` : ""}${esc(r.t)}</td><td>${esc(r.m || "")}</td></tr>`).join("\n")
    : `            <tr><td colspan="2">Sing the chorus again, with the same motions.</td></tr>`;
  return `        <section class="lyrics-block">
          <h3>${esc(b.h)}</h3>
          <table class="lyrics-table">
            <thead><tr><th scope="col">Sing</th><th scope="col">Do</th></tr></thead>
            <tbody>
${rows}
            </tbody>
          </table>
        </section>`;
}

// `packs`, `files` and `out` are the tests' way in: the list of packs,
// kids/packs/files.json's list, and the folder the pages are written under.
function build({ SITE_URL, packs = PACKS, files = readFiles(), out = ROOT }) {
  // A reviewed pack is linked only if its record is current: the fingerprint
  // kids/packs/files.json holds for it has to be the pack's as it is now
  // (scripts/build-kids-pack.js). A flag set without a rebuild would link a
  // PDF that still says Preview on every page, so the build stops here,
  // before any kids page is written. npm run build:seo calls this after its
  // own pages and before the sitemap, so the day pages and the others have
  // been written again by then. The check reads the record, not the PDF:
  // tests/kids-pack.test.js ties each PDF to its record, by size, hash and
  // page count.
  for (const p of packs.filter(p => p.reviewed)) {
    const f = files.find(x => x.slug === p.slug);
    if (!f || f.source !== fingerprint(p)) throw new Error(`kids/packs/files.json is behind ${p.file}: run npm run build:kids-pack`);
  }
  const site = SITE_URL;
  const { songs } = JSON.parse(fs.readFileSync(path.join(ROOT, "kids", "songs.json"), "utf8"));
  const og = slug => `${site}/kids/cards/${slug}.png`;
  const hubImage = og("kids");
  const paths = [];
  const write = (relPath, html) => {
    const file = path.join(out, relPath.slice(1) + (fs.existsSync(path.join(out, relPath.slice(1))) && fs.statSync(path.join(out, relPath.slice(1))).isDirectory() ? "/index.html" : ".html"));
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, html);
    paths.push(relPath);
  };
  fs.mkdirSync(path.join(out, "kids", "songs"), { recursive: true });

  // /kids. Its script has an address of its own for each version, worked out from what is in it. For whoever has opened the app, the service worker (sw.js) keeps every script and hands out its old copy once more after a change: a new page with an old script would show neither the season nor "Coming up".
  const now = fs.readFileSync(path.join(ROOT, "kids", "now.js"), "utf8").replace(/\r\n/g, "\n");
  write("/kids", shell({
    site, relPath: "/kids", current: "/kids", image: hubImage, script: `/kids/now.js?${crypto.createHash("sha256").update(now).digest("hex").slice(0, 8)}`, imageAlt: "Kids songs for the church year",
    title: "Kids — songs and prayers for the church year — Stand",
    description: "Free sing-along songs and first prayers for children: 33 songs for the church year with captions and hand motions, and prayers to listen to.",
    main: `      <section class="landing-hero kids-hero">
        <p class="eyebrow">For children, families and classrooms</p>
        <h1>Sing and pray through the church year</h1>
        <p class="season-now" id="season-now"></p>
        <p class="landing-lead">Thirty-three short songs, one for each season and feast, with the words on screen and a hand motion for every line. And the first prayers every child learns, ready to listen to.</p>
        <div class="hero-actions"><a class="complete-button" href="/kids/songs">Watch the songs</a><a class="pill-button" href="/kids/prayers">First prayers</a></div>
      </section>
      <section class="landing-section this-week" id="this-week" hidden>
        <h2 class="section-kicker">Coming up</h2>
        <div class="kid-grid"></div>
      </section>
      <script type="application/json" id="kids-calendar">${JSON.stringify(songs.map(g => ({ slug: g.slug, title: g.title, date: g.date, season: g.season, lesson: g.lesson }))).replace(/</g, "\\u003c")}</script>
      <section class="landing-section">
        <h2 class="section-kicker">Explore</h2>
        <div class="kid-tiles">
          <a class="kid-tile tile-songs" href="/kids/songs"><span class="kid-tile-icon" aria-hidden="true">♪</span><span class="kid-tile-title">Songs</span><span class="kid-tile-text">33 sing-along videos, from Advent to Christ the King.</span></a>
          <a class="kid-tile tile-prayers" href="/kids/prayers"><span class="kid-tile-icon" aria-hidden="true">✦</span><span class="kid-tile-title">Prayers</span><span class="kid-tile-text">The Sign of the Cross, the Our Father, the Hail Mary and more.</span></a>
          <a class="kid-tile tile-year" href="/kids/church-year"><span class="kid-tile-icon" aria-hidden="true">◐</span><span class="kid-tile-title">Church year</span><span class="kid-tile-text">The seasons, their colors and what each one is for.</span></a>
          <a class="kid-tile tile-grown" href="/kids/for-grown-ups"><span class="kid-tile-icon" aria-hidden="true">☰</span><span class="kid-tile-title">For grown-ups</span><span class="kid-tile-text">How to lead a song, with lessons and coloring pages to print.</span></a>
        </div>
      </section>
      <section class="landing-section">
        <h2 class="section-kicker">Start here</h2>
        ${featureCard(songs[0])}
        <p class="more-link"><a href="/kids/songs">See all 33 songs →</a></p>
      </section>`
  }));

  // /kids/songs
  write("/kids/songs", shell({
    site, relPath: "/kids/songs", current: "/kids/songs", image: hubImage, imageAlt: "Kids songs for the church year",
    title: "Kids songs for the church year — all 33 — Stand",
    description: "All 33 sing-along songs for children, in church-year order from Advent to Christ the King, each with captions, lyrics and a hand motion for every line.",
    main: `      <section class="landing-hero kids-hero">
        <p class="eyebrow"><a href="/kids">Kids</a></p>
        <h1>Songs for the church year</h1>
        <p class="landing-lead">Each video is about two and a half minutes: a short story, a countdown, the song with every word on screen, a moment for the children to answer, and one thing to try today.</p>
      </section>
      <nav class="season-jump" aria-label="Jump to a season">${runs(songs).map((r, i) => `<a class="season-pill season-${SEASONS[r.season].cls}" href="#season-${i + 1}">${esc(r.label)}</a>`).join("")}</nav>
${runs(songs).map((r, i) => `      <section class="landing-section" id="season-${i + 1}">
        <h2 class="season-head"><span class="season-pill season-${SEASONS[r.season].cls}">${esc(r.label)}</span> <span class="season-count">${r.songs.length} ${r.songs.length === 1 ? "song" : "songs"}</span></h2>
        <p class="season-about">${esc(SEASONS[r.season].about)}</p>
        <div class="kid-grid">
${r.songs.map(songCard).join("\n")}
        </div>
      </section>`).join("\n")}`
  }));

  // /kids/songs/<slug>
  songs.forEach((g, i) => {
    const prev = songs[i - 1], next = songs[i + 1];
    write(`/kids/songs/${g.slug}`, shell({
      site, relPath: `/kids/songs/${g.slug}`, current: null, type: "video.other", image: og(g.slug), imageAlt: `Share card for the kids song ${g.title}: ${g.lesson}`,
      card: g.slug, shareLabel: "Share this song", shareText: `Sing along with the kids song “${g.title}”: ${g.lesson}`,
      title: `${g.title} — kids song — Stand`,
      description: clip(`A sing-along song for children for ${g.title}${dayAfterTitle(g) && ` (${dayAfterTitle(g)})`}: ${g.lesson} With captions, lyrics and hand motions.`, 160),
      main: `      <article class="devotional song-page">
        <p class="eyebrow"><a href="/kids/songs">Songs</a></p>
        <div class="title-row"><div><p class="day-number">Song ${g.n} · ${seasonAndDay(g).map((words, i) => i ? esc(words) : seasonPill(words)).join(" · ")}</p><h1>${esc(g.title)}</h1></div></div>
        <p class="song-lesson">${esc(g.lesson)}</p>
        <figure class="song-video">
          <video controls preload="none" playsinline width="1280" height="720" poster="/kids/posters/${g.slug}.jpg">
            <source src="${KIDS_MEDIA}/${g.slug}.mp4" type="video/mp4" />
            <track kind="captions" src="/kids/captions/${g.slug}.vtt" srclang="en" label="English" default />
            <a href="${KIDS_MEDIA}/${g.slug}.mp4">Watch ${esc(g.title)}</a>
          </video>
          <figcaption>${mmss(g.duration)} · Tune: ${esc(g.tune || "an original melody")} · Captions are on; use the CC button to turn them off.</figcaption>
        </figure>
        <section class="declaration-panel take-panel"><p class="section-kicker">Today we learned</p><p class="take-line">${esc(g.take)}</p><p class="try-this"><strong>Try this today:</strong> ${esc(g.tryThis)}</p></section>
        <h2 class="lyrics-heading">Words and motions</h2>
        <p class="sheet-link"><a class="pill-button" href="/kids/sheets/${g.slug}.pdf" download><span aria-hidden="true">⤓</span> Download the words and motions (PDF)</a> <a class="pill-button" href="/kids/sheets/choir/${g.slug}.pdf" download="${g.slug}-choir-edition.pdf"><span aria-hidden="true">⤓</span> Download the choir edition, words only (PDF)</a></p>
${g.sheet.map(sheetBlock).filter(Boolean).join("\n")}
        <p class="print-only">Song ${g.n} of 33 · Watch and sing along at ${site.replace(/^https:\/\//, "")}/kids/songs/${g.slug}</p>
        <nav class="song-nav" aria-label="Song navigation">${prev ? navCard(prev, "prev") : ""}${next ? navCard(next, "next") : ""}</nav>
        <p class="more-link"><a href="/kids/songs">All 33 songs</a></p>
      </article>`
    }));
  });

  // /kids/prayers
  const prayers = FIRST_PRAYERS.map(p => {
    const book = prayerBook.prayers().find(x => x.id === p.id);
    const rec = audioManifest.items && audioManifest.items[`en/prayer/${p.id}`];
    return { ...p, name: p.name || (book && book.name.en), text: p.text || (book && book.text.en.trim()), audio: p.audio || (rec ? `${audioManifest.base}/${rec.key}` : null) };
  });
  for (const p of prayers) if (!p.name || !p.text) throw new Error(`kids prayer ${p.id}: not in the Prayer Book`);
  write("/kids/prayers", shell({
    site, relPath: "/kids/prayers", current: "/kids/prayers", image: hubImage, imageAlt: "First prayers for children",
    title: "First prayers for kids — listen and learn — Stand",
    description: "The first prayers children learn: the Sign of the Cross, the Our Father, the Hail Mary, the Glory Be, grace before meals and the Guardian Angel prayer.",
    main: `      <section class="landing-hero kids-hero">
        <p class="eyebrow"><a href="/kids">Kids</a></p>
        <h1>First prayers</h1>
        <p class="landing-lead">Read them together, or press play and pray along. Start with one, say it every day for a week, then add the next.</p>
        <nav class="prayer-jump" aria-label="Jump to a prayer">${prayers.map(p => `<a href="#${p.id}">${esc(p.name.replace(/ \(.*\)$/, ""))}</a>`).join("")}</nav>
      </section>
${prayers.map(p => `      <section class="prayer-panel kids-prayer" id="${p.id}">
        <h2 class="prayer-title">${esc(p.name)}</h2>
        <p class="prayer-when">${esc(p.when)}</p>
        <p>${esc(p.text)}</p>
${p.audio ? `        <audio controls preload="none" src="${p.audio}" aria-label="Listen: ${esc(p.name)}"></audio>\n` : ""}      </section>`).join("\n")}`
  }));

  // /kids/church-year
  write("/kids/church-year", shell({
    site, relPath: "/kids/church-year", current: "/kids/church-year", image: hubImage, imageAlt: "The seasons of the church year",
    title: "The church year for kids — seasons and colors — Stand",
    description: "The seasons of the church year explained for children: Advent, Christmas, Ordinary Time, Lent, Holy Week and Easter, with their colors and songs.",
    main: `      <section class="landing-hero kids-hero">
        <p class="eyebrow"><a href="/kids">Kids</a></p>
        <h1>The church year</h1>
        <p class="landing-lead">The Church has its own calendar. It starts with Advent, four weeks before Christmas, and every season has a color you can spot at Mass.</p>
        <div class="hero-actions"><a class="complete-button" href="/kids/songs/${songs[0].slug}">Sing the church year song</a></div>
      </section>
${SEASON_ORDER.map(s => {
  const list = songs.filter(g => g.season === s);
  return `      <section class="landing-section season-block season-${SEASONS[s].cls}-edge">
        <h2>${seasonPill(s)} <span class="season-color">${esc(SEASONS[s].color)}</span></h2>
        <p>${esc(SEASONS[s].about)}</p>
        <ul class="season-songs">${list.map(g => `<li><a href="/kids/songs/${g.slug}">${esc(g.title)}</a>${dayAfterTitle(g) && ` <span>${esc(dayAfterTitle(g))}</span>`}</li>`).join("")}</ul>${packs.filter(p => p.season === s && p.reviewed).map(p => `\n        ${packLink(p)}`).join("")}
      </section>`;
}).join("\n")}`
  }));

  // /kids/for-grown-ups
  write("/kids/for-grown-ups", shell({
    site, relPath: "/kids/for-grown-ups", current: "/kids/for-grown-ups", image: hubImage, imageAlt: "How to lead the kids songs",
    title: "Leading the kids songs — a guide for grown-ups — Stand",
    description: "How to use the 33 church-year songs at home, in a classroom or at children’s liturgy: picking a song, teaching the motions, printing the words and leading.",
    main: `      <section class="landing-hero kids-hero">
        <p class="eyebrow"><a href="/kids">Kids</a></p>
        <h1>For grown-ups</h1>
        <p class="landing-lead">The songs are made to be led by anyone: a parent at the kitchen table, a teacher with a projector, a catechist before children’s liturgy.</p>
      </section>
      <section class="landing-section">
        <h2 class="section-kicker">How to lead a song</h2>
        <div class="feature-grid">
          <div class="feature-card"><h3>Pick the feast</h3><p>Songs are in church-year order. The <a href="/kids/church-year">church year page</a> lists which songs go with which season.</p></div>
          <div class="feature-card"><h3>Teach the motions first</h3><p>Every song page has the words with a motion for each line. Practice two or three lines before you press play.</p></div>
          <div class="feature-card"><h3>Read the cues</h3><p>On screen, “Your turn” means the children answer, “Leader” is the grown-up’s line, and “Everyone” sings together.</p></div>
          <div class="feature-card"><h3>Print the words</h3><p>Every song page has a PDF of the words and motions to hand out. Printing the page itself works too: the menu and video drop away.</p></div>
          <div class="feature-card"><h3>Captions on</h3><p>Captions are on by default, so the words show even on a TV or projector. Turn them off with the CC button.</p></div>
          <div class="feature-card"><h3>Nothing collected</h3><p>No sign-in, no ads, no tracking and no comments. The videos play from our own media host.</p></div>
        </div>
      </section>
      <section class="landing-section">
        <h2 class="section-kicker">For music directors and choirs</h2>
        <p>Every song page has two sheets to print. The leader’s sheet has the words with a motion beside each line, the lesson and one thing to try. The choir edition is for singers: the words only, in large type, with who sings each line and every chorus written out in full each time it comes back.</p>
        <p>The song planner lists all 33 songs in church-year order on two pages, with each song’s day, tune and length.</p>
        <p class="sheet-link"><a class="pill-button" href="/kids/sheets/${PLANNER_FILE}" download><span aria-hidden="true">⤓</span> Download the song planner (PDF)</a></p>
        <p>The choir book has every choir edition in one file, in church-year order, for a choir folder. It opens with a contents page, each song starts on a new page and the page numbers run through the whole book.</p>
        <p class="sheet-link"><a class="pill-button" href="/kids/sheets/${BOOK_FILE}" download><span aria-hidden="true">⤓</span> Download the choir book (PDF)</a></p>
      </section>
${packs.some(p => p.reviewed) ? `      <section class="landing-section">
        <h2 class="section-kicker">Ready to print</h2>
        ${packs.filter(p => p.reviewed).map(p => `<p>${esc(p.subtitle)}, with a note to send home in English and Spanish.</p>
        ${packLink(p)}`).join("\n        ")}
      </section>\n` : ""}      <section class="landing-section" id="share">
        <h2 class="section-kicker">Share the songs with families</h2>
        <p>Two things to print, each with a code that opens the songs and a line for the name of your church or school. Type the name in before printing, or write it by hand. You are welcome to print as many as you need. The songs follow the Roman Catholic calendar, with its feasts of Mary and the saints.</p>
        <p>The flyer is one page to hand out or pin up. It lists all 33 songs with their days.</p>
        <p class="sheet-link"><a class="pill-button" href="/kids/sheets/${FLYER_FILE}" download><span aria-hidden="true">⤓</span> Download the flyer (PDF)</a></p>
        <p>The bulletin insert is a half sheet with a wheel of the church year for children to color. It comes two to a page, with a line to cut along, and has no dates on it, so it fits any Sunday. Type the name on one half and it shows on both. Print it on white paper: the white parts are left blank.</p>
        <p class="sheet-link"><a class="pill-button" href="/kids/sheets/${INSERT_FILE}" download><span aria-hidden="true">⤓</span> Download the bulletin insert (PDF)</a></p>
      </section>
      <section class="landing-section">
        <h2 class="section-kicker">Prayer for you, too</h2>
        <p>Stand is a free prayer companion for grown-ups, for the days when worry is loud. <a href="/">Find out about Stand</a>.</p>
      </section>`
  }));

  return paths;
}

module.exports = { build, KIDS_MEDIA, SEASONS, packLink, runs };

if (require.main === module) {
  const paths = build({ SITE_URL: (process.env.SITE_URL || "https://prayers.dougdevitre.org").replace(/\/+$/, "") });
  console.log(`Wrote ${paths.length} kids pages`);
}
