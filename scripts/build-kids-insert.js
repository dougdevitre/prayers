// The bulletin insert for the kids songs: a half sheet to tuck into the Sunday
// bulletin, two copies to a landscape US Letter page with a dashed line to cut
// along. Each copy has a wheel of the church year for a child to color; the
// scan code that opens /kids, whose first song teaches those colors; and a line
// for the name of whoever shares it, a form field to type into before printing
// (one field for both copies, so the name is typed once) or a rule to write on
// by hand.
//
// It has no year and no date on it, so it fits any Sunday and never goes out
// of date. “Which season is it?” is answered by /kids itself, near the top of
// the page (kids/now.js), in the names the wheel uses.
//
// Printed with the song sheets, by npm run build:kids-sheets, and recorded
// with them in kids/sheets/files.json. The build fails, saying what, if
// anything runs past a copy's margins or into the wheel, or stands too near the
// code for a phone to read it. It has to work on an office copier in black and
// white: every line is a point thick or more, the type is pure black, and each
// part of the wheel has its colors in words.

const sheets = require("./build-kids-sheets.js");
const flyer = require("./build-kids-flyer.js");

const { INSERT_FILE, esc } = sheets;
const { ADDRESS, SHARED } = flyer;
const TYPE = 11; // the size of its running text, in points
const TITLE = "Color the church year";

// ---- The wheel. One unit of the drawing is a little less than a point on
// paper. It goes clockwise from the top, as the year does, and an arrowhead on
// the rim leads from each season to the next. Pentecost has none before it: it
// is the last day of Easter, so it shares Easter's part.
//
// Each part's name stands on the rim, where no crayon covers it, with its
// middle `at` so many degrees; in the lower half it is turned to stay upright.
// Its colors, each [word, x, y], stand in the part itself. The song says
// purple, and the church year page violet.
const PARTS = [
  { name: "Advent", at: 0, colors: [["purple", 0, -62.5]] },
  { name: "Christmas", at: 45, colors: [["white", 65.5, -42], ["gold", 69, -73.3]] },
  { name: "Ordinary Time", at: 90, colors: [["green", 103, 25]] },
  { name: "Lent", at: 135, colors: [["purple", 67.5, 97.5]] },
  { name: "Holy Week", at: 180, colors: [["red", 0, 61], ["purple", 0, 97], ["white", 0, 126]] },
  { name: "Easter", at: 232.5, colors: [["white", -70, 91.5], ["gold", -76, 50.3]] },
  { name: "Pentecost", at: 275.5, colors: [["red", -69, -5]] },
  { name: "Ordinary Time", at: 315, colors: [["green", -64, -43]] }
];
const NEXT = [22.5, 67.5, 112.5, 157.5, 202.5, 292.5, 337.5];
// The same for whoever cannot see it.
const ALT = "A wheel to color, with a part for each season of the church year. It starts at the top and goes around the way a clock does. Advent: purple, with four candles. Christmas: white, with a gold star. Ordinary Time: green, with a young plant. Lent: purple, with a cross. Holy Week: red, purple and white. Easter: white, with a gold sun, and at its end Pentecost: red, with a flame. Ordinary Time: green, with a tree. The word in the middle is Jesus.";

const turned = (href, a) => `<use href="#${href}" transform="rotate(${a})"/>`;
const named = ({ name, at }) => {
  const low = at > 100 && at < 260;
  return `<text transform="rotate(${low ? at - 180 : at})"><textPath href="#${low ? "under" : "over"}" startOffset="50%">${name}</textPath></text>`;
};
// Drawn once, for both copies.
const WHEEL = `<svg class="drawing" aria-hidden="true"><defs>
<path id="over" d="M-93.5-111.5A145.5 145.5 0 0 1 93.5-111.5"/><path id="under" d="M-99 118A154 154 0 0 0 99 118"/>
<path id="pane" d="M-12.6-36.9L-41-105.6A20 20 0 0 1-26.5-132.9A135.5 135.5 0 0 1 26.5-132.9A20 20 0 0 1 41-105.6L12.6-36.9A39 39 0 0 0-12.6-36.9Z"/>
<path id="pane2" d="M-25.8-29.3L-78.3-81.9A20 20 0 0 1-75.3-112.6A135.5 135.5 0 0 1 75.3-112.6A20 20 0 0 1 78.3-81.9L25.8-29.3A39 39 0 0 0-25.8-29.3Z"/>
<path id="next" d="M-2.2-154L2.4-149.6-2.2-145.2"/>
<g id="candle"><path d="M-4.2-1V-23H4.2V-1M0-23V-26"/><path d="M0-39C4.2-33.6 5-31.8 5-29.8A5 5 0 0 1-5-29.8C-5-31.8-4.2-33.6 0-39Z"/></g>
<path id="leaf" d="M0 0C2.6-4.8 8.6-6 13.6-2.6C10 2 4 3 0 0Z"/>
<g id="sprig"><use href="#leaf" transform="translate(14.5 1.5) rotate(4)"/><use href="#leaf" transform="translate(7 4) rotate(32)"/><use href="#leaf" transform="translate(8 0) rotate(-14)"/><use href="#leaf" transform="translate(0 4) rotate(28)"/><use href="#leaf" transform="translate(0 1) rotate(-10)"/></g>
<g id="wheel">
<g class="panes"><circle r="164"/>${[0, 45, 90, 135, 180, 315].map(a => turned("pane", a)).join("")}${turned("pane2", 247.5)}<circle r="34"/></g>
<g class="line">
<g transform="translate(0 -86)">${[-20.4, -6.8, 6.8, 20.4].map(x => `<use href="#candle" x="${x}"/>`).join("")}<use href="#sprig"/><use href="#sprig" transform="scale(-1 1)"/><circle cx="-2.6" cy="3.4" r="2.6"/><circle cx="2.6" cy="3.4" r="2.6"/><circle cy="-.6" r="2.6"/></g>
<path transform="translate(69 -78)" d="M0-27.3L8.7-11.9L26-8.5L14 4.6L16.1 22.1L0 14.8L-16.1 22.1L-14 4.6L-26-8.5L-8.7-11.9Z"/>
<g transform="translate(102 9.5)"><path class="open" d="M0-3V-20"/><path d="M-20 1C-15-6 15-6 20 1Z"/><path d="M0-17C-3-31-14-36-25-34C-24-22-13-14 0-17ZM0-20C3-34 14-40 26-38C24-25 13-17 0-20Z"/><path class="open" d="M0-17C-6-22-11-25.6-17-28M0-20C6-26 11-29.4 17.6-32"/></g>
<path transform="translate(67 60.5)" d="M-5.2-23.5H5.2V-12H16V-1.6H5.2V23.5H-5.2V-1.6H-16V-12H-5.2Z"/>
<path class="open" d="M-27.5 73A78 78 0 0 0 27.5 73M-39.8 102.6A110 110 0 0 0 39.8 102.6"/>
<path class="open" d="M0-39V-135.5" transform="rotate(262.5)"/>
<g transform="translate(-76 46)"><circle r="19"/>${Array.from({ length: 12 }, (_, i) => `<path d="M0-22.6V-26.8" transform="rotate(${15 + 30 * i})"/>`).join("")}</g>
<g transform="translate(-104 -10.5)"><path d="M0-23.2C10.4-10.9 13.1-5.9 13.1 .5A13.1 13.1 0 0 1-13.1 .5C-13.1-5.9-10.4-10.9 0-23.2Z"/><path d="M0-5.6C4.3 .8 5.4 3.2 5.4 5.5A5.4 5.4 0 0 1-5.4 5.5C-5.4 3.2-4.3 .8 0-5.6Z"/></g>
<g transform="translate(-67.5 -80)"><path d="M-3.9 24V5.5H3.9V24"/><path d="M-18.4 24.8C-13.8 18.4 13.8 18.4 18.4 24.8Z"/><path d="M-12 8.3A9.7 9.7 0 0 1-17.9-9.2A11.5 11.5 0 0 1-3.7-21.6A12 12 0 0 1 13.8-15.6A10.1 10.1 0 0 1 18.4-1.4A9.2 9.2 0 0 1 12 8.3Z"/><circle cx="-10.1" cy="-4.6" r="2.8"/><circle cx="2.8" cy="-12" r="2.8"/><circle cx="10.1" cy="-.9" r="2.8"/><circle cx="-.9" cy="1.8" r="2.8"/></g>
</g>
<g class="names">${PARTS.map(named).join("")}<text class="jesus" y="7">Jesus</text></g>
<g class="colors">${PARTS.flatMap(p => p.colors).map(([color, x, y]) => `<text x="${x}" y="${y}">${color}</text>`).join("")}</g>
<g class="arrows">${NEXT.map(a => turned("next", a)).join("")}</g>
</g></defs></svg>`;

const CSS = `
@page{size:11in 8.5in;margin:0}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:#fff}
body{font-family:"Sheet Serif",serif;font-size:${TYPE}pt;line-height:14pt;color:#000;-webkit-print-color-adjust:exact;print-color-adjust:exact}
main{position:relative;display:flex;width:792pt;height:612pt}
.cut{position:absolute;left:50%;top:18pt;bottom:18pt;border-left:.75pt dashed #000}
.drawing{position:absolute;width:0;height:0}
.copy{flex:none;width:396pt;height:612pt;padding:27.75pt 28pt;overflow:hidden}
.colors,.note,.address,.free,.shared,.from{font-family:"Sheet Sans",sans-serif}
h1,h2{font-weight:600;color:#132a3a;white-space:nowrap}
h1{font-size:32.4pt;line-height:34pt}
a{color:inherit;text-decoration:none}
.lead{margin-top:3pt;font-size:12pt;line-height:16pt;white-space:nowrap}
/* The view box is 340 by 344, with the wheel's middle 178 from its top. */
.year{position:relative;height:328pt;margin-top:2.5pt}
.wheel{display:block;width:324.2pt;height:328pt;margin:0 auto}
.panes *,.line *{fill:#fff;stroke:#000;stroke-width:1.1;stroke-linejoin:round;stroke-linecap:round}
.panes *{stroke-width:1.65}
.line .open{fill:none}
.arrows *,.from-here{fill:none;stroke:#000;stroke-width:1.75;stroke-linejoin:round;stroke-linecap:round}
.from-here{stroke-width:1.2}
.names text,.colors text{text-anchor:middle}
.names{font-size:13.3px;font-weight:600}
.names .jesus{font-size:21.5px}
.colors{font-size:12.6px;font-weight:700}
.note{position:absolute;line-height:13pt;white-space:nowrap}
.tl,.bl{left:0}.tr,.br{right:0;text-align:right}
.tl,.tr{top:3pt}.bl,.br{bottom:1.5pt}
.scan{display:grid;grid-template-columns:108pt 1fr;column-gap:17pt;grid-template-rows:22pt 28.5pt 1fr 14pt;height:108pt;margin-top:18pt}
.code{grid-area:1/1/5/2}
.code img{display:block;width:108pt;height:108pt}
h2{margin-top:-3.5pt;font-size:20pt;line-height:22pt}
.address{margin-top:-2pt;font-size:16.4pt;line-height:22pt;font-weight:700;white-space:nowrap}
.free{margin-top:3.5pt}
.shared{display:flex;align-items:flex-end;gap:8pt;height:17pt;margin-top:12pt;line-height:13pt;font-weight:700}
.blank{flex:1;height:15pt;border-bottom:1pt solid #000}
.from{margin-top:5pt;line-height:13pt;white-space:nowrap}
`;

function buildHtml(songs) {
  const [first] = songs;
  const code = `<img alt="Scan code that opens ${ADDRESS}" src="data:image/svg+xml;base64,${Buffer.from(flyer.codeSvg()).toString("base64")}">`;
  // The field's size is 0, which has the app a name is typed in fit it to the rule. The second copy is inert, so a screen reader meets the sheet once.
  const copy = again => `<section class="copy"${again ? " inert" : ""}>
<h1>${TITLE}</h1>
<p class="lead">Color it all today, or begin with the season we are in now.</p>
<div class="year"><p class="note tl">The church year<br>starts here.</p>
<svg class="wheel" viewBox="-170 -178 340 344" role="img" aria-label="${ALT}"><path class="from-here" d="M-88.500-166.500C-70-173.500-48-174.500-28-169M-34.600-174.400L-28-169-36.200-166"/><use href="#wheel"/></svg>
<p class="note tr">For white, leave<br>the paper bare.</p>
<p class="note bl">Which season<br>is it? Scan to see.</p>
<p class="note br">No gold?<br>Yellow will do.</p></div>
<div class="scan"><a class="code" href="https://${ADDRESS}">${code}</a>
<h2>Scan for ${songs.length} free songs</h2>
<p class="address"><a href="https://${ADDRESS}">${ADDRESS}</a></p>
<p>Short sing-along videos for children.<br>The first one teaches these colors to the tune of <i>${esc(first.tune)}</i>.</p>
<p class="free">No sign-in, no ads and nothing collected.</p></div>
<p class="shared">${SHARED}<span class="blank" data-field="shared-by" data-kind="text" data-tip="${SHARED}: the name of your church or school" data-size="0"></span></p>
<p class="from">From Stand, a free Christian prayer companion on the web</p>
</section>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${TITLE}: a bulletin insert for the children’s songs</title><style>${sheets.FONTS}${CSS}</style></head>
<body><main>${WHEEL}
${copy()}
${copy(true)}
<span class="cut"></span></main></body></html>`;
}

/** What is wrong with the page as laid out, [] when nothing is: runs in the browser. */
function faultsOnPage() {
  const out = [];
  for (const [i, copy] of [...document.querySelectorAll(".copy")].entries()) {
    const say = (e, what) => out.push(`copy ${i + 1}, ${e.tagName.toLowerCase()} “${(e.textContent || "").trim().slice(0, 40)}” ${what}`);
    const box = copy.getBoundingClientRect(), edge = 0.38 * 96, svg = copy.querySelector(".wheel").getBoundingClientRect(), code = copy.querySelector(".code img").getBoundingClientRect();
    const px = svg.width / 340, middle = { x: svg.left + 170 * px, y: svg.top + 178 * px }, clear = code.width / 29 * 4;
    // Each line of type by itself, as wide as its words, and every box that is drawn.
    const parts = [...copy.querySelectorAll(".code img, .blank")].map(e => [e, e.getBoundingClientRect()]);
    const words = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
    while (words.nextNode()) {
      const range = document.createRange();
      range.selectNodeContents(words.currentNode);
      if (words.currentNode.textContent.trim()) for (const r of range.getClientRects()) parts.push([words.currentNode.parentElement, r]);
    }
    for (const [e, r] of parts) {
      if (r.left < box.left + edge || r.right > box.right - edge || r.top < box.top + edge - 9 || r.bottom > box.bottom - edge + 3) say(e, "runs past the margin");
      // The nearest point of the words to the middle of the wheel.
      const x = Math.max(r.left, Math.min(middle.x, r.right)) - middle.x, y = Math.max(r.top, Math.min(middle.y, r.bottom)) - middle.y;
      if (Math.hypot(x, y) < 169 * px) say(e, "runs into the wheel");
      if (e.tagName !== "IMG" && r.right > code.left - clear && r.left < code.right + clear && r.bottom - 3 > code.top - clear && r.top + 3 < code.bottom + clear) say(e, "stands too near the code");
    }
    if (copy.scrollHeight > copy.clientHeight + 1) out.push(`copy ${i + 1} is too full`);
  }
  return out;
}

/** Prints the insert in `page`, a Playwright page. Throws, saying what, if a copy does not hold it all. */
const print = (page, html) => flyer.printForm(page, html, INSERT_FILE, faultsOnPage);

module.exports = { TYPE, TITLE, PARTS, buildHtml, print };
