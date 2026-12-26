// Share cards for the kids' area: kids/cards/<slug>.png (1200×630), one per
// song and one for the hub (kids.png). Each is the page's og:image and the
// card offered under its share row, so a song shared to WhatsApp, Facebook
// or Messages shows its own title, lesson and season. Drawn in Stand's
// colors and type (Source Serif 4, Source Sans 3) with the song's icon from
// the videos (kids/card-icons.json). Run after a song's title, lesson or
// season changes:
//
//   node scripts/build-kids-cards.js
//
// The PNGs are committed; Vercel serves them as they are.

const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const ROOT = path.join(__dirname, "..");
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const font = f => `data:font/woff;base64,${fs.readFileSync(path.join(ROOT, "fonts", f)).toString("base64")}`;
const SEASON = { "All seasons": "#24506a", "Advent": "#6b4c9a", "Christmas": "#f1c879", "Ordinary Time": "#1e7a49",
  "Lent": "#6b4c9a", "Holy Week": "#b3302e", "Easter": "#f1c879" };

// Not "Sans" and "Serif": those collide with the generic families.
const CSS = `
@font-face{font-family:"Card Serif";src:url(${font("source-serif-4-latin-600-normal.woff")});font-weight:600}
@font-face{font-family:"Card Serif";src:url(${font("source-serif-4-latin-400-italic.woff")});font-style:italic}
@font-face{font-family:"Card Sans";src:url(${font("source-sans-3-latin-400-normal.woff")});font-weight:400}
@font-face{font-family:"Card Sans";src:url(${font("source-sans-3-latin-700-normal.woff")});font-weight:700}
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;overflow:hidden}
.c{position:relative;width:1200px;height:630px;background:#173246;color:#f7f4ec;
  font-family:"Card Sans";display:grid;grid-template-columns:1fr 360px;gap:44px;align-items:center;padding:64px 70px 96px}
.band{position:absolute;left:0;right:0;top:0;height:14px}
.glow{display:none}
.k{display:inline-flex;align-items:center;gap:12px;padding:8px 20px 8px 12px;border-radius:999px;background:rgba(13,27,36,.55);
  font-weight:700;font-size:24px;letter-spacing:.06em;text-transform:uppercase;color:#efe1be}
.k i{width:22px;height:22px;border-radius:50%;border:3px solid #f7f4ec}
h1{font-family:"Card Serif";text-wrap:balance;font-weight:600;line-height:1.04;letter-spacing:-.01em;margin:26px 0 18px;color:#fff}
p{font-family:"Card Serif";text-wrap:balance;font-style:italic;font-size:31px;line-height:1.35;color:#efe1be}
.disc{width:360px;height:360px;border-radius:50%;background:rgba(247,244,236,.12);display:grid;place-items:center;position:relative}
.disc svg{width:320px;height:320px}
.foot{position:absolute;left:70px;right:70px;bottom:36px;display:flex;align-items:center;justify-content:space-between;font-size:23px;font-weight:700;color:#efe1be}
.mark{display:inline-flex;align-items:center;gap:12px;letter-spacing:.14em}
.mark b{display:grid;place-items:center;width:44px;height:44px;border-radius:50%;background:#f1c879;color:#132a3a;font-size:24px;letter-spacing:0}
.sing{background:#f1c879;color:#132a3a;border-radius:999px;padding:11px 26px;font-size:24px;letter-spacing:.02em}`;

function card({ band, dot, kicker, title, sub, art, cta }) {
  const size = title.length < 18 ? 88 : title.length < 28 ? 72 : 60;
  return `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}</style></head><body>
<div class="c"><div class="glow"></div><div class="band" style="background:${band}"></div>
<div><span class="k"><i style="background:${dot}"></i>${esc(kicker)}</span><h1 style="font-size:${size}px">${esc(title)}</h1><p>${esc(sub)}</p></div>
<div class="disc">${art}</div>
<div class="foot"><span class="mark"><b>♪</b>KIDS · prayers.dougdevitre.org/kids</span><span class="sing">${esc(cta)}</span></div>
</div></body></html>`;
}

(async () => {
  const { songs } = JSON.parse(fs.readFileSync(path.join(ROOT, "kids", "songs.json"), "utf8"));
  const icons = JSON.parse(fs.readFileSync(path.join(ROOT, "kids", "card-icons.json"), "utf8"));
  const out = path.join(ROOT, "kids", "cards");
  fs.mkdirSync(out, { recursive: true });
  const jobs = [["kids", card({ band: "#f1c879", dot: "#f1c879", kicker: "33 songs · first prayers", title: "Sing and pray through the church year",
    sub: "Free sing-along songs for children, from Advent to Christ the King.", art: icons[songs[0].icon], cta: "▶ Watch and sing" })]];
  for (const g of songs) {
    const color = SEASON[g.season] || "#24506a";
    jobs.push([g.slug, card({ band: color, dot: color, kicker: `Song ${g.n} · ${g.season}`, title: g.title, sub: g.lesson,
      art: icons[g.icon] || "", cta: "▶ Sing along" })]);
  }
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  for (const [name, html] of jobs) {
    await page.setContent(html, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(out, `${name}.png`), type: "png" });
  }
  await browser.close();
  console.log(`Wrote ${jobs.length} share cards to kids/cards/`);
})().catch(e => { console.error(e); process.exit(1); });
