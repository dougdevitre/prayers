// Words that say themselves twice: "children. Children" under a song's title,
// or "Cantar. Canten" in a note for home. They read badly in print, and no
// other test sees them. kids-sheets.test.js uses the first rule, kids-pack.test.js
// uses both and tries each on lines it should refuse and lines it should not.

// The first word, or run of words, that comes twice in a row in a line, as it
// stands there, or "". What is between the two changes nothing: "blue paper,
// paper". "grown-up" and "God's" are one word each. An acclamation may come
// again after a comma or an exclamation mark ("Holy, holy, holy"), and not
// after a full stop ("Saints are holy. Holy people...").
const WORD = "\\p{L}+(?:['’-]\\p{L}+)*";
const TWICE = new RegExp(`(?<!\\p{L})(${WORD}(?: ${WORD})*)(?!['’-]\\p{L})(\\P{L}+)\\1(?!\\p{L})`, "giu");
const ACCLAMATIONS = ["holy", "santo", "alleluia", "aleluya", "hosanna", "amen", "amén"];
const sung = (words, between) => ACCLAMATIONS.includes(words.toLowerCase()) && /^[,!¡\s]+$/.test(between);
const twice = line => ([...line.matchAll(TWICE)].find(([, words, between]) => !sung(words, between)) || [""])[0];

// Whether an idea for home begins with its label's verb again, in another
// form: "Cantar. Canten un villancico", "Give. Giving a toy". A form is the
// stem, the verb without its ending, and one of the endings below. In Spanish
// a pronoun may follow ("Dar. Darle"), and the stem's last c, g or z may be
// spelled another way to keep its sound ("Acoger. Acojan"). What gets past: an
// irregular form ("Hacer. Hagan"), one that speaks to a single person
// ("Cantar. Canta"), which no note does, and a noun ("Orar. Oraciones").
const SPELLINGS = { c: "(?:c|qu|zc?)", g: "(?:gu?|j)", z: "[cz]" };
const FORMS = {
  en: label => `${label.replace(/(?:(?<=[aeiouy].*)ing|e)$/, "")}(?:e[sd]?|s|e?ing|ers?)?`,
  es: label => `${label.replace(/(?<=.)[aei]r(?:se)?$/, "").replace(/gu$/, "g").replace(/[cgz]$/, last => SPELLINGS[last])}(?:[aei]r|[ae]n|[ae]mos?|ando|[iy]endo)(?:[mts]e|nos|les?|l[ao]s?)?`
};
const first = words => words.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().match(/\p{L}+/u)[0];
const echoes = ([label, idea], lang) => new RegExp(`^${FORMS[lang](first(label))}$`).test(first(idea));

module.exports = { twice, echoes };
