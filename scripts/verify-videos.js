#!/usr/bin/env node
/* Checks that every kids' song video is there and whole, on the host they play from.
 *
 *   node scripts/verify-videos.js
 *   node scripts/verify-videos.js http://localhost:8080
 *
 * The videos are not in this checkout: the song pages play them from a host of
 * their own (KIDS_MEDIA in scripts/build-kids-pages.js, fed by the kids-media
 * branch), so nothing else here notices when one is missing or was cut short
 * on its way there. Two were, from 14 December 2026, and all a visitor saw was
 * a player that never started.
 *
 * An mp4 is a row of parts, each giving its own length first. In a whole one
 * they add up to the size of the file, and one of them is the index ("moov"),
 * without which no browser can open it. So the first few bytes of each part are
 * enough, and no video is downloaded. Exits 1, naming each video and what is
 * wrong with it, if any is not whole.
 */

const { KIDS_MEDIA } = require("./build-kids-pages.js");
const songs = require("../kids/songs.json").songs;

/** The length and the name of the part that starts at byte `at`, and the size of the whole file. */
async function partAt(url, at, fetchImpl) {
  // No redirect: the pages may play videos from this one host, so a browser would not follow it.
  const res = await fetchImpl(url, { headers: { range: `bytes=${at}-${at + 15}` }, redirect: "manual", signal: AbortSignal.timeout(20000) });
  const type = res.headers.get("content-type") || "no content-type";
  const size = Number((res.headers.get("content-range") || "").split("/")[1]);
  if (res.status !== 206 || !type.startsWith("video/mp4") || !size) {
    // Some hosts ignore the range and send the whole file: stop it, or all 33 would come.
    if (res.body) await res.body.cancel();
    throw new Error(`HTTP ${res.status}, ${type}`);
  }
  const head = Buffer.from(await res.arrayBuffer());
  if (head.length < 8) return { size, name: "", length: 0 };
  // A length of 1 says the real one, too long for four bytes, follows the name.
  const length = head.readUInt32BE(0) === 1 && head.length === 16 ? Number(head.readBigUInt64BE(8)) : head.readUInt32BE(0);
  return { size, name: head.toString("latin1", 4, 8), length };
}

/** What is wrong with the video at this address: "" for a whole one. */
async function fault(url, fetchImpl) {
  let at = 0, size = Infinity, index = false;
  while (at < size) {
    const part = await partAt(url, at, fetchImpl);
    size = part.size;
    if (at === 0 && part.name !== "ftyp") return "not an mp4";
    if (part.name === "moov") index = true;
    if (part.length < 8) break; // its length was never filled in
    at += part.length;
  }
  if (!index) return "cut short: it has no index, so no browser can open it";
  return at === size ? "" : "cut short: its end is missing";
}

/**
 * Every song's video on `host`. `fetchImpl` and `delayMs` are injectable so the
 * check itself can be tested. Returns { ok, checked, failed } where failed
 * lists { slug, reason }, in the songs' order.
 */
async function checkVideos(host = KIDS_MEDIA, { slugs = songs.map(g => g.slug), fetchImpl = fetch, concurrency = 6, attempts = 3, delayMs = 2000 } = {}) {
  const base = String(host).replace(/\/+$/, "");
  const queue = [...slugs];
  const failed = [];
  async function worker() {
    while (queue.length) {
      const slug = queue.shift();
      let reason = "";
      // Tried again: a host that does not answer. Not tried again: a file that is broken.
      for (let attempt = 1; attempt <= attempts; attempt++) {
        try { reason = await fault(`${base}/${slug}.mp4`, fetchImpl); break; }
        catch (e) { reason = String(e && e.message || e); }
        if (attempt < attempts) await new Promise(r => setTimeout(r, delayMs));
      }
      if (reason) failed.push({ slug, reason });
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
  failed.sort((a, b) => slugs.indexOf(a.slug) - slugs.indexOf(b.slug));
  return { ok: failed.length === 0, checked: slugs.length, failed };
}

module.exports = { checkVideos };

if (require.main === module) {
  const host = process.argv[2] || KIDS_MEDIA;
  checkVideos(host).then(({ ok, checked, failed }) => {
    if (ok) return console.log(`✓ ${checked} song videos on ${host} are there and whole`);
    for (const f of failed) console.log(`✗ ${f.slug}.mp4: ${f.reason}`);
    console.log(`✗ ${failed.length} of ${checked} song videos on ${host} are missing or not whole`);
    process.exit(1);
  });
}
