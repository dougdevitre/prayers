// Prints each kids' song page to kids/sheets/<slug>.pdf: the words and the
// motions on A4/Letter-safe pages, from the page's own print styles (the menu,
// video and links drop away). Run after scripts/build-kids-pages.js whenever a
// song's words, motions or lesson change:
//
//   node scripts/build-kids-sheets.js
//
// The PDFs are committed; Vercel serves them as they are.

const fs = require("fs");
const http = require("http");
const path = require("path");
const { chromium } = require("playwright");

const ROOT = path.join(__dirname, "..");
const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".png": "image/png", ".woff2": "font/woff2" };

function serve() {
  return http.createServer((req, res) => {
    const clean = decodeURIComponent(req.url.split("?")[0]).replace(/\.\.+/g, "");
    const base = path.join(ROOT, clean);
    const file = [base, `${base}.html`, path.join(base, "index.html")].find(f => fs.existsSync(f) && fs.statSync(f).isFile());
    if (!file) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  });
}

(async () => {
  const { songs } = JSON.parse(fs.readFileSync(path.join(ROOT, "kids", "songs.json"), "utf8"));
  const out = path.join(ROOT, "kids", "sheets");
  fs.mkdirSync(out, { recursive: true });
  const server = serve();
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  const page = await browser.newPage({ colorScheme: "light" });
  // Videos and recordings live on another host; a sheet needs none of them.
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  for (const g of songs) {
    await page.goto(`${origin}/kids/songs/${g.slug}`, { waitUntil: "load" });
    await page.emulateMedia({ media: "print" });
    await page.pdf({ path: path.join(out, `${g.slug}.pdf`), format: "Letter", printBackground: false,
      margin: { top: "0.6in", bottom: "0.6in", left: "0.7in", right: "0.7in" } });
  }
  await browser.close();
  server.close();
  console.log(`Wrote ${songs.length} song sheets to kids/sheets/`);
})().catch(e => { console.error(e); process.exit(1); });
