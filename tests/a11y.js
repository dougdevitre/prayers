// Accessibility audit: axe-core against every page shape and every app
// dialog, in light and dark, at phone width.
//
//   npm run test:a11y
//
// The smoke suite checks the contrast and labels it knows about; this checks
// the ones nobody has thought of yet. It found a 3.9:1 subtitle on the
// selected journey chip that no hand-written check covered.
//
// Rules: WCAG 2.0/2.1/2.2 A and AA, plus axe's best practices. Any violation
// fails the run and is printed with the page, theme and elements involved.
// Set CHROMIUM_PATH to use a preinstalled browser.

const http = require("http");
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const ROOT = path.join(__dirname, "..");
const PORT = Number(process.env.A11Y_PORT || 8193);
const AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const cardHandler = require("../api/card.js");

const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".webmanifest": "application/manifest+json", ".woff": "font/woff" };

// The same routes as the smoke server: cleanUrls, the /cards rewrite, the
// site's 404 page, and an empty audio manifest so nothing reaches the audio host.
const server = http.createServer((req, res) => {
  let file = req.url.split("#")[0].split("?")[0];
  const card = /^\/cards\/([^/]+)\/([^/]+)\/([^/]+)$/.exec(file);
  if (card) {
    req.url = `/api/card?${new URLSearchParams({ lang: card[1], track: card[2], file: card[3] })}`;
    return cardHandler(req, res);
  }
  if (file === "/") file = "/index.html";
  if (file === "/audio-manifest.js") {
    res.writeHead(200, { "Content-Type": "text/javascript" });
    return res.end(`const audioManifest = { version: 1, enabled: true, base: "", items: {} };\n`);
  }
  let full = path.join(ROOT, file);
  if (!fs.existsSync(full) || fs.statSync(full).isDirectory()) {
    for (const candidate of [full + ".html", path.join(full, "index.html")]) {
      if (fs.existsSync(candidate)) { full = candidate; break; }
    }
  }
  try {
    const data = fs.readFileSync(full);
    res.writeHead(200, { "Content-Type": MIME[path.extname(full)] || "application/octet-stream" });
    res.end(data);
  } catch {
    res.writeHead(404, { "Content-Type": "text/html" });
    res.end(fs.readFileSync(path.join(ROOT, "404.html")));
  }
});

// [path, what to open in the app first]
const PAGES = [
  ["/"], ["/es"], ["/fears"], ["/es/fears"],
  ["/day/01-stand"], ["/es/day/01-firmeza"], ["/track/wall/04-fifty-two-days"],
  ["/privacy"], ["/es/terms"], ["/no-such-page"], ["/workbook"], ["/es/cuaderno"],
  ["/kids"], ["/kids/songs"], ["/kids/songs/st-john-bosco"], ["/kids/prayers"], ["/kids/church-year"], ["/kids/for-grown-ups"],
  ["/prayers"], ["/es/oraciones/catolicas"], ["/prayers/rosary"], ["/es/oraciones/rosario/gozosos"], ["/prayers/st-michael"], ["/es/oraciones/angelus"], ["/app?prayer=memorare&lang=es"], ["/app", "#libraryButton > #bookEntry"], ["/app", "#bookButton > #rosaryEntry"], ["/app?rosary=sorrowful&lang=es", "#rosaryNext > #rosaryNext > #rosaryNext > #rosaryNext"],
  ["/app", "welcome"], ["/app", "day"], ["/app", "#sosButton"], ["/app", "#prayerButton"],
  ["/app", "#journalButton"], ["/app", "#shareButton"], ["/app", "#libraryButton"], ["/app", "es"]
];

async function open(browser, scheme, url, mode, width = 390) {
  const page = await browser.newPage({ viewport: { width, height: width === 390 ? 844 : 640 }, colorScheme: scheme });
  await page.goto(`http://localhost:${PORT}${url}`, { waitUntil: "networkidle" });
  if (!mode) return page;
  if (mode === "es") {
    await page.evaluate(() => { state.lang = "es"; save(); });
    await page.reload({ waitUntil: "networkidle" });
  }
  if (mode !== "welcome" && await page.evaluate(() => Boolean(document.getElementById("welcomeDialog")?.open))) {
    await page.click("#beginButton");
    await page.waitForTimeout(300);
  }
  // The app has its own theme toggle rather than following the device.
  if (scheme === "dark" && !(await page.evaluate(() => document.documentElement.classList.contains("dark") || document.body.classList.contains("dark")))) {
    await page.click("#themeButton");
    await page.waitForTimeout(200);
  }
  // "#a > #b" clicks one, then the other: a dialog opened from a dialog.
  if (mode.startsWith("#")) {
    for (const selector of mode.split(" > ")) {
      await page.click(selector);
      await page.waitForTimeout(500);
    }
  }
  return page;
}

(async () => {
  await new Promise(r => server.listen(PORT, r));
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  let checked = 0;
  const failures = [];
  for (const scheme of ["light", "dark"]) {
    for (const [url, mode] of PAGES) {
      const page = await open(browser, scheme, url, mode);
      await page.addScriptTag({ content: AXE });
      const violations = await page.evaluate(async () => (await axe.run(document, {
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] }
      })).violations.map(v => ({
        id: v.id, impact: v.impact, help: v.help,
        nodes: v.nodes.slice(0, 3).map(n => n.target.join(" ") + (n.any[0] ? ` (${n.any[0].message})` : ""))
      })));
      const where = `${scheme} ${url}${mode ? ` [${mode}]` : ""}`;
      checked++;
      if (violations.length) failures.push({ where, violations });
      console.log(`${violations.length ? "FAIL" : "PASS"} ${where}`);
      await page.close();
    }
  }

  // Reflow (WCAG 1.4.10): every screen at 320 CSS pixels wide, which is also
  // what 1280 pixels looks like at 400% zoom, must read without scrolling
  // sideways, the page and any open dialog alike. Axe does not test this.
  // Anything wider than the screen is named, unless it sits inside its own
  // horizontally scrolling box (the one sanctioned way to show a wide thing).
  const reflow = [];
  for (const [url, mode] of PAGES) {
    const page = await open(browser, "light", url, mode, 320);
    const wide = await page.evaluate(() => {
      const limit = window.innerWidth + 1;
      const scrollsSideways = el => { for (let e = el.parentElement; e; e = e.parentElement) { const o = getComputedStyle(e).overflowX; if (o === "auto" || o === "scroll") return true; } return false; };
      const visible = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden"; };
      const out = [];
      if (document.documentElement.scrollWidth > limit) out.push(`page is ${document.documentElement.scrollWidth}px wide`);
      for (const d of document.querySelectorAll("dialog[open]")) if (d.scrollWidth > d.clientWidth + 1) out.push(`dialog#${d.id} scrolls sideways (${d.scrollWidth}px)`);
      for (const el of document.querySelectorAll("body *")) {
        if (!visible(el) || scrollsSideways(el)) continue;
        const r = el.getBoundingClientRect();
        if (r.right > limit && !el.closest("dialog:not([open])")) out.push(`${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}${el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).join(".") : ""} ends at ${Math.round(r.right)}px`);
      }
      return out.slice(0, 5);
    });
    const where = `320px ${url}${mode ? ` [${mode}]` : ""}`;
    checked++;
    if (wide.length) reflow.push({ where, wide });
    console.log(`${wide.length ? "FAIL" : "PASS"} ${where}`);
    await page.close();
  }

  // Tap targets (WCAG 2.5.5): every control a finger has to hit is at least
  // 44 by 44 CSS pixels, at phone width, on every screen. A link inside a
  // sentence is exempt, as the criterion allows: it is sized by its text.
  // A checkbox or radio counts as its label, which is what takes the tap.
  // Every dialog also has a name, so a screen reader says what opened.
  const targets = [];
  for (const [url, mode] of PAGES) {
    const page = await open(browser, "light", url, mode);
    const small = await page.evaluate(() => {
      const MIN = 44;
      const visible = el => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
      const layer = document.querySelector("dialog[open]") || document.body;
      const name = el => `${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}${typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\s+/).join(".") : ""} “${(el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 24)}”`;
      const inSentence = a => {
        if (getComputedStyle(a).display !== "inline") return false;
        const block = a.closest("p, li, figcaption, dd, td, cite, small, blockquote");
        return Boolean(block) && block.textContent.trim().length > a.textContent.trim().length + 2;
      };
      const out = [];
      for (const d of document.querySelectorAll("dialog")) {
        const labelled = d.getAttribute("aria-label") || (d.getAttribute("aria-labelledby") || "").split(/\s+/).some(id => document.getElementById(id)?.textContent.trim());
        if (!labelled) out.push(`dialog#${d.id} has no accessible name`);
      }
      for (const el of layer.querySelectorAll("a[href], button, select, input:not([type=hidden]), textarea, summary, [role=button], [tabindex='0']")) {
        if (!visible(el) || el.closest("[inert]") || (el.tagName === "A" && inSentence(el))) continue;
        let box = el;
        // A link stretched over its card (an absolute ::after) is the card.
        const after = getComputedStyle(el, "::after");
        if (after.content !== "none" && after.position === "absolute" && el.offsetParent) box = el.offsetParent;
        if (el.matches("input[type=checkbox], input[type=radio]")) box = el.closest("label") || (el.id && document.querySelector(`label[for="${el.id}"]`)) || el;
        const r = box.getBoundingClientRect();
        if (r.width < MIN - 0.5 || r.height < MIN - 0.5) out.push(`${name(el)} is ${Math.round(r.width)}×${Math.round(r.height)}`);
      }
      return [...new Set(out)];
    });
    const where = `targets ${url}${mode ? ` [${mode}]` : ""}`;
    checked++;
    if (small.length) targets.push({ where, small });
    console.log(`${small.length ? "FAIL" : "PASS"} ${where}`);
    await page.close();
  }

  await browser.close();
  server.close();
  for (const t of targets) console.log(`\n${t.where}:\n  ${t.small.join("\n  ")}`);
  for (const r of reflow) console.log(`\n${r.where} does not reflow:\n  ${r.wide.join("\n  ")}`);
  for (const f of failures) {
    console.log(`\n${f.where}`);
    for (const v of f.violations) {
      console.log(`  ${v.id} [${v.impact}] ${v.help}`);
      for (const n of v.nodes) console.log(`    ${n}`);
    }
  }
  if (failures.length || reflow.length || targets.length) { console.log(`\n${failures.length + reflow.length + targets.length} of ${checked} screens fail`); process.exit(1); }
  console.log(`\nNo accessibility violations on ${checked} screens.`);
})().catch(e => { console.error(e); process.exit(1); });
