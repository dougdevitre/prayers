// Tests for scripts/verify-deploy.js, against a local server rather than the
// real site: one serving this checkout (must pass), one serving a tampered
// copy (must name exactly what is behind), and one polling until it catches up.
// And for scripts/verify-videos.js, against small files made here.
//
//   npm run test:unit

const assert = require("assert");
const http = require("http");
const { execFile } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { FILES, checkOnce, verifyDeploy } = require("../scripts/verify-deploy.js");
const { checkVideos } = require("../scripts/verify-videos.js");
const { songs } = require("../kids/songs.json");

const ROOT = path.join(__dirname, "..");
let failures = 0;
async function test(name, fn) {
  try { await fn(); console.log("PASS " + name); }
  catch (e) { failures++; console.log("FAIL " + name); console.log("     " + (e && e.message ? e.message.split("\n")[0] : e)); }
}

// The same cleanUrls behaviour as production: /x -> x.html, /dir -> dir/index.html.
function serve(root) {
  const server = http.createServer((req, res) => {
    let file = req.url.split("?")[0];
    if (file === "/") file = "/index.html";
    let full = path.join(root, file);
    if (!fs.existsSync(full) || fs.statSync(full).isDirectory()) {
      for (const c of [full + ".html", path.join(full, "index.html")]) if (fs.existsSync(c)) { full = c; break; }
    }
    let body;
    try { body = fs.readFileSync(full); } catch { res.writeHead(404); return res.end("not found"); }
    res.writeHead(200); res.end(body);
  });
  return new Promise(resolve => server.listen(0, () => resolve({ server, url: `http://localhost:${server.address().port}` })));
}

// A copy of just the checked files, so it can be tampered with.
function copyChecked() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "stand-deploy-"));
  for (const [file] of FILES) {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    fs.copyFileSync(path.join(ROOT, file), path.join(dir, file));
  }
  return dir;
}

(async () => {
  await test("every checked file exists in the repository", () => {
    for (const [file] of FILES) assert.ok(fs.existsSync(path.join(ROOT, file)), `${file} is missing`);
    assert.ok(FILES.some(([f]) => f === "sw.js") && FILES.some(([f]) => f === "app/index.html"));
  });

  await test("a site serving this checkout passes", async () => {
    const { server, url } = await serve(ROOT);
    try {
      const r = await checkOnce(url);
      assert.deepStrictEqual(r.behind, []);
      assert.strictEqual(r.ok, true);
      assert.strictEqual(r.checked, FILES.length);
    } finally { server.close(); }
  });

  await test("a site behind by one file and missing another names both, and nothing else", async () => {
    const dir = copyChecked();
    fs.appendFileSync(path.join(dir, "sw.js"), "\n// stale\n");
    fs.unlinkSync(path.join(dir, "reminder.js"));
    const { server, url } = await serve(dir);
    try {
      const r = await checkOnce(url);
      assert.strictEqual(r.ok, false);
      assert.deepStrictEqual(r.behind.map(b => b.path).sort(), ["/reminder.js", "/sw.js"]);
      assert.ok(r.behind.find(b => b.path === "/reminder.js").reason.startsWith("HTTP 404"));
      assert.ok(/differs at byte \d+/.test(r.behind.find(b => b.path === "/sw.js").reason));
    } finally { server.close(); fs.rmSync(dir, { recursive: true, force: true }); }
  });

  await test("an unreachable site is reported, not thrown", async () => {
    const r = await checkOnce("http://localhost:1", { files: FILES.slice(0, 1) });
    assert.strictEqual(r.ok, false);
    assert.ok(r.behind[0].reason.startsWith("fetch failed"));
  });

  await test("polling keeps trying until the site catches up, then stops", async () => {
    const dir = copyChecked();
    fs.appendFileSync(path.join(dir, "app.js"), "\n// stale\n");
    const { server, url } = await serve(dir);
    const log = [];
    try {
      // The second attempt finds the file caught up.
      setTimeout(() => fs.copyFileSync(path.join(ROOT, "app.js"), path.join(dir, "app.js")), 150);
      const r = await verifyDeploy(url, { attempts: 5, delayMs: 200, log: m => log.push(m) });
      assert.strictEqual(r.ok, true);
      assert.ok(r.attempts >= 2 && r.attempts <= 3, `caught up on attempt ${r.attempts}`);
      assert.strictEqual(log.length, r.attempts - 1);
    } finally { server.close(); fs.rmSync(dir, { recursive: true, force: true }); }
  });

  await test("polling gives up after the last attempt with the site still behind", async () => {
    const dir = copyChecked();
    fs.appendFileSync(path.join(dir, "app.js"), "\n// stale\n");
    const { server, url } = await serve(dir);
    try {
      const r = await verifyDeploy(url, { attempts: 2, delayMs: 10 });
      assert.strictEqual(r.ok, false);
      assert.strictEqual(r.attempts, 2);
      assert.deepStrictEqual(r.behind.map(b => b.path), ["/app.js"]);
    } finally { server.close(); fs.rmSync(dir, { recursive: true, force: true }); }
  });

  // An mp4 as the check reads it: a row of parts, each with its length, its name and what is in it.
  const part = (name, inside, length = 8 + inside) => {
    const b = Buffer.alloc(8 + inside);
    b.writeUInt32BE(length); b.write(name, 4, "latin1");
    return b;
  };
  const whole = Buffer.concat([part("ftyp", 24), part("moov", 500), part("free", 0), part("mdat", 9000)]);
  // Answers as the videos' host does: with the bytes asked for, and the size of all of it.
  const host = files => {
    const server = http.createServer((req, res) => {
      const body = files[req.url];
      if (!body) { res.writeHead(404, { "content-type": "text/plain" }); return res.end("NOT_FOUND"); }
      const [from, to] = req.headers.range.match(/\d+/g).map(Number), some = body.subarray(from, to + 1);
      server.sent += some.length;
      res.writeHead(206, { "content-type": "video/mp4", "content-range": `bytes ${from}-${from + some.length - 1}/${body.length}` });
      res.end(some);
    });
    server.sent = 0;
    return new Promise(resolve => server.listen(0, () => resolve({ server, url: `http://localhost:${server.address().port}/` })));
  };

  await test("the videos' check passes whole videos from a few bytes of each, and names every one that is missing, cut short or no video, and why", async () => {
    const long = part("mdat", 5000, 1); // too long for its first four bytes: its length follows its name
    long.writeBigUInt64BE(BigInt(long.length), 8);
    const { server, url } = await host({
      "/whole.mp4": whole,
      "/long.mp4": Buffer.concat([part("ftyp", 24), part("moov", 500), long]),
      // As two were in December 2026: still being written when they were stored.
      "/no-index.mp4": Buffer.concat([part("ftyp", 24), part("free", 0), part("mdat", 9000, 0)]),
      "/no-end.mp4": whole.subarray(0, whole.length - 1),
      "/not-even-that.mp4": whole.subarray(0, 36),
      "/no-video.mp4": Buffer.from("<!doctype html><title>Not found</title>")
    });
    try {
      const good = await checkVideos(url, { slugs: ["whole", "long"], delayMs: 0 });
      assert.deepStrictEqual(good, { ok: true, checked: 2, failed: [] });
      assert.ok(server.sent <= 7 * 16, `${server.sent} bytes read of two videos with seven parts`);
      const bad = await checkVideos(url, { slugs: ["no-index", "whole", "no-end", "not-even-that", "no-video", "missing"], delayMs: 0 });
      assert.deepStrictEqual(bad, { ok: false, checked: 6, failed: [
        { slug: "no-index", reason: "cut short: it has no index, so no browser can open it" },
        { slug: "no-end", reason: "cut short: its end is missing" },
        { slug: "not-even-that", reason: "cut short: it has no index, so no browser can open it" },
        { slug: "no-video", reason: "not an mp4" },
        { slug: "missing", reason: "HTTP 404, text/plain" }] });
    } finally { server.close(); }
  });

  await test("the videos' check asks for the very video of every song's page, once more where the host does not answer, and takes neither a whole file for a few bytes nor another address for that one", async () => {
    const pages = songs.map(g => /<source src="([^"]+)" type="video\/mp4"/.exec(fs.readFileSync(path.join(ROOT, "kids", "songs", `${g.slug}.html`), "utf8"))[1]);
    const reply = (status, body, size) => ({ status, body: { cancel: async () => { cancelled++; } }, arrayBuffer: async () => body,
      headers: new Headers({ "content-type": "video/mp4", "content-range": `bytes 0-15/${size}` }) });
    const asked = [];
    let cancelled = 0;
    const once = async (address, { headers }) => {
      const first = !asked.includes(address), from = Number(/\d+/.exec(headers.range)[0]);
      asked.push(address);
      if (first && address === pages[3]) throw new Error("socket hang up");
      if (first && address === pages[4]) return reply(503, Buffer.alloc(0), 0);
      return reply(206, whole.subarray(from, from + 16), whole.length);
    };
    assert.deepStrictEqual(await checkVideos(undefined, { fetchImpl: once, delayMs: 0 }), { ok: true, checked: 33, failed: [] });
    assert.deepStrictEqual([...new Set(asked)].sort(), [...pages].sort());
    assert.strictEqual(cancelled, 1);
    // A host that gives all of it, whatever is asked: said, after three tries, and none of it read.
    const all = await checkVideos(undefined, { slugs: ["christmas"], fetchImpl: async () => reply(200, whole, whole.length), delayMs: 0 });
    assert.deepStrictEqual(all.failed, [{ slug: "christmas", reason: "HTTP 200, video/mp4" }]);
    assert.strictEqual(cancelled, 4);
    // One that sends browsers on to another address: the pages may not play from there.
    const moved = http.createServer((req, res) => { res.writeHead(302, { location: "/elsewhere" + req.url }); res.end(); });
    await new Promise(resolve => moved.listen(0, resolve));
    try {
      const sent = await checkVideos(`http://localhost:${moved.address().port}`, { slugs: ["christmas"], delayMs: 0 });
      assert.deepStrictEqual(sent.failed, [{ slug: "christmas", reason: "HTTP 302, no content-type" }]);
    } finally { moved.close(); }
  });

  await test("npm run verify:videos ends well when all 33 videos are whole, and fails, with a line for each that is not, when one is cut short", async () => {
    const files = Object.fromEntries(songs.map(g => [`/${g.slug}.mp4`, whole]));
    const { server, url } = await host(files);
    const run = () => new Promise(resolve => execFile(process.execPath, [path.join(ROOT, "scripts", "verify-videos.js"), url], (e, out, err) => resolve([e ? e.code : 0, out.trim().split("\n"), err])));
    try {
      assert.deepStrictEqual(await run(), [0, [`✓ 33 song videos on ${url} are there and whole`], ""]);
      files["/palm-sunday.mp4"] = whole.subarray(0, 5000);
      assert.deepStrictEqual(await run(), [1, ["✗ palm-sunday.mp4: cut short: its end is missing", `✗ 1 of 33 song videos on ${url} are missing or not whole`], ""]);
    } finally { server.close(); }
  });

  if (failures) { console.log(`\n${failures} failing`); process.exit(1); }
  console.log("\nAll deploy-check tests passed.");
})();
