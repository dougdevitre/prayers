// Words that say themselves twice: "children. Children" under a song's title,
// or "Cantar. Canten" in a note for home. They read badly in print, and no
// other test sees them. kids-sheets.test.js and kids-pack.test.js use these
// two rules, and kids-pack.test.js tries each on lines of both kinds.

// The first word, or run of words, that comes twice in a row in a line, as it
// stands there, or "". What is between the two changes nothing: "blue paper,
// paper". "grown-up" and "God's" are one word each. An acclamation may come
// again: "Holy, holy, holy".
const WORD = "\\p{L}+(?:['’-]\\p{L}+)*";
const TWICE = new RegExp(`(?<!\\p{L})(${WORD}(?: ${WORD})*)\\P{L}+\\1(?!\\p{L})`, "giu");
const ACCLAMATIONS = ["holy", "santo", "alleluia", "aleluya", "hosanna", "amen", "amén"];
const twice = line => ([...line.matchAll(TWICE)].find(([, words]) => !ACCLAMATIONS.includes(words.toLowerCase())) || [""])[0];

// Whether an idea for home begins with its label's word in another regular
// form: "Cantar. Canten un villancico", "Give. Giving a toy". Such a form
// begins with the stem, the word without its ending; a last c, g or z of it
// may be spelled another way to keep its sound ("Acoger", "Acojan"). The stem
// of "Orar" or "Dar" begins many other words, so there the whole form counts
// ("Oren", "Den"). An irregular form ("Hacer", "Hagan") gets past.
const SPELLINGS = { c: "(?:z?c|qu)", g: "[gj]", z: "[cz]" };
const first = words => words.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().match(/\p{L}+/u)[0];
function echoes([label, idea]) {
  const stem = first(label).replace(/(?<=\p{L})(?:[aei]r|e)$/u, "");
  const start = stem.replace(/[cgz]$/, last => SPELLINGS[last]);
  return new RegExp(stem.length < 3 ? `^${start}[ae]n$` : `^${start}`).test(first(idea));
}

module.exports = { twice, echoes };
