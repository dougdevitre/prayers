// The printable season packs, in church-year order. scripts/build-kids-pack.js
// builds a PDF for each, scripts/build-kids-pages.js links the ones that have
// been reviewed, and tests/kids-pack.test.js checks every one.

module.exports = [require("./kids-pack-christmas.js"), require("./kids-pack-lent.js"), require("./kids-pack-easter.js")];
