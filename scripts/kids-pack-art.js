// Line art for the season packs (scripts/kids-packs.js): one coloring picture
// per song, drawn here as SVG (black outlines, white shapes, wide areas for
// crayons), and the path of steps to color. viewBox 700 × 760 for every picture.
//
// `caption` is printed under a picture. `alt` is not printed: it says what the
// picture shows, and a screen reader reads it from the PDF. Change it with the
// drawing.

const n = v => Math.round(v * 10) / 10;
const rays = (cx, cy, r1, r2, count, from = 0, to = 360) => Array.from({ length: count }, (_, i) => {
  const a = (from + (to - from) * i / (to - from === 360 ? count : count - 1)) * Math.PI / 180;
  return `<path d="M${n(cx + r1 * Math.cos(a))} ${n(cy + r1 * Math.sin(a))}L${n(cx + r2 * Math.cos(a))} ${n(cy + r2 * Math.sin(a))}"/>`;
}).join("");
const star = (cx, cy, r, inner = 0.45) => `<path d="M${Array.from({ length: 10 }, (_, i) => {
  const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * inner : r;
  return `${n(cx + q * Math.cos(a))} ${n(cy + q * Math.sin(a))}`;
}).join("L")}Z"/>`;
const at = (x, y, s, rot, inner) => // keeps lines 5 wide at any scale
  `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})" stroke-width="${n(5 / s)}">${inner}</g>`;
const HEART = `<path d="M0 0C-16 -30 -62 -52 -62 -92C-62 -126 -18 -136 0 -102C18 -136 62 -126 62 -92C62 -52 16 -30 0 0Z"/>`;
const cross = (cx, top, h, w, arm) => { // Latin cross: center x, top y, height, beam width, half-arm
  const y = top + h * 0.24;
  return `<path d="M${cx - w / 2} ${top}h${w}V${n(y)}H${cx + arm}v${w}H${cx + w / 2}V${top + h}H${cx - w / 2}V${n(y + w)}H${cx - arm}V${n(y)}H${cx - w / 2}Z"/>`;
};
const flower = (x, y, s) => at(x, y, s, 0, `<path d="M0 0V70" /><path d="M0 48C18 24 36 30 40 36C30 52 14 54 0 48Z"/>${[0, 72, 144, 216, 288].map(a => `<ellipse cx="0" cy="-19" rx="11" ry="15" transform="rotate(${a})"/>`).join("")}<circle r="9"/>`);
// A palm branch, stem up from the origin, with paired leaves.
const palm = (leaves = 8) => {
  let out = "";
  for (let i = 0; i < leaves; i++) {
    const y = -50 - i * 30, len = 98 - i * 8;
    for (const s of [-1, 1]) out += `<path d="M0 ${y}C${s * len * 0.35} ${y - 34} ${s * len * 0.8} ${y - 34} ${s * len} ${y - 14}C${s * len * 0.7} ${y - 4} ${s * len * 0.3} ${y + 4} 0 ${y + 14}Z"/>`;
  }
  const tip = -50 - leaves * 30;
  return `${out}<path d="M0 ${tip + 30}C-16 ${tip} -10 ${tip - 24} 0 ${tip - 44}C10 ${tip - 24} 16 ${tip} 0 ${tip + 30}Z"/><path d="M-4 10L-3 ${tip + 30}H3L4 10Z"/>`;
};

// A beam of light to color (draw it before the shape it shines from, which then hides its start): a wedge along the ray at `deg` from (cx, cy), from r1 to r2, half as wide as w1 and w2 at its ends.
const beam = (cx, cy, deg, r1, r2, w1, w2) => {
  const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  const p = (r, w) => `${n(cx + r * c - w * s)} ${n(cy + r * s + w * c)}`;
  return `<path d="M${p(r1, w1)}L${p(r2, w2)}L${p(r2, -w2)}L${p(r1, -w1)}Z"/>`;
};
// A cloud about 460 wide, centered on the origin, flat along the bottom.
const CLOUD = `<path d="M-175 80C-225 80 -235 20 -185 5C-195 -50 -125 -80 -85 -50C-65 -100 25 -110 55 -60C105 -90 175 -60 165 -5C225 0 235 80 175 80Z"/>`;
// A flame with a smaller flame inside, its round base centered on the origin.
const FLAME = `<path d="M0 -86C35 -42 45 -24 45 0A45 45 0 0 1 -45 0C-45 -24 -35 -42 0 -86Z"/><path d="M0 -24C15 -2 19 6 19 14A19 19 0 0 1 -19 14C-19 6 -15 -2 0 -24Z"/>`;
// An open hand, palm toward us and fingers up, its wrist at the origin and its cuff 90 below; the thumb is on the left.
const HAND = `<rect x="-42" y="-10" width="84" height="100"/>${[[-42, -200, 80], [-14, -216, 96], [14, -210, 90], [42, -186, 66]].map(([x, y, h]) => `<rect x="${x - 14}" y="${y}" width="28" height="${h + 30}" rx="14"/>`).join("")}<rect x="-15" y="-74" width="30" height="88" rx="15" transform="translate(-54 -44) rotate(-30)"/><rect x="-60" y="-126" width="120" height="122" rx="34"/><path d="M-42 24H42"/>`;
// A dove flying down toward us, wings lifted, centered on the origin.
const DOVE = `<path d="M-30 -66C-70 -110 -70 -150 -44 -160C-30 -166 -18 -150 -14 -136C-12 -160 12 -160 14 -136C18 -150 30 -166 44 -160C70 -150 70 -110 30 -66Z"/>${[-1, 1].map(s => `<path d="M${s * 20} -50C${s * 60} -150 ${s * 150} -220 ${s * 250} -230C${s * 262} -190 ${s * 240} -160 ${s * 215} -150C${s * 228} -118 ${s * 205} -90 ${s * 178} -84C${s * 186} -54 ${s * 160} -30 ${s * 132} -28C${s * 100} 0 ${s * 60} 30 ${s * 30} 40Z"/>`).join("")}<path d="M0 112C-52 72 -56 -20 -40 -70C-20 -90 20 -90 40 -70C56 -20 52 72 0 112Z"/><circle cx="0" cy="96" r="36"/><path d="M-11 126L0 152L11 126Z"/><circle cx="-13" cy="92" r="2.5"/><circle cx="13" cy="92" r="2.5"/>`;

// A small round loaf, flat side down, centered on the origin.
const LOAF = `<path d="M-58 22C-64 -22 -32 -44 0 -44C32 -44 64 -22 58 22Z"/><path d="M-26 -27L-17 -4M-2 -33L5 -9M24 -27L29 -5"/>`;
// A simple figure, standing on the origin: a robe like a bell, `h` tall and `w` wide at the hem, under a round head of
// radius `r` with a ring of light behind it. `veil` drapes the head and shoulders, `beard` rounds the chin and `belt`
// ties the robe.
const person = (h, w, r, { veil = false, beard = false, belt = false } = {}) => {
  const cy = -h - r + 12;
  const p = (x, y) => `${n(x * r)} ${n(cy + y * r)}`, q = (x, y) => `${n(x * w)} ${n(y * h)}`;
  return `<circle cx="0" cy="${cy}" r="${r + 17}"/>${veil ? `<path d="M${p(-1.6, 2.35)}C${p(-1.78, -0.24)} ${p(-0.6, -1.32)} ${p(0, -1.32)}C${p(0.6, -1.32)} ${p(1.78, -0.24)} ${p(1.6, 2.35)}Z"/>` : ""}
<path d="M${q(-0.5, 0)}C${q(-0.5, -0.62)} ${q(-0.27, -1)} ${q(0, -1)}C${q(0.27, -1)} ${q(0.5, -0.62)} ${q(0.5, 0)}Z"/>${belt ? `<path d="M${q(-0.43, -0.5)}Q${q(0, -0.43)} ${q(0.43, -0.5)}" fill="none"/>` : ""}${veil ? `<path d="M${q(-0.1, -0.88)}C${q(-0.16, -0.6)} ${q(-0.25, -0.25)} ${q(-0.29, 0)}M${q(0.1, -0.88)}C${q(0.16, -0.6)} ${q(0.25, -0.25)} ${q(0.29, 0)}" fill="none"/>` : ""}
<circle cx="0" cy="${cy}" r="${r}"/>${beard ? `<path d="M${p(-1, 0.05)}C${p(-1, 1)} ${p(-0.5, 1.42)} ${p(0, 1.42)}C${p(0.5, 1.42)} ${p(1, 1)} ${p(1, 0.05)}C${p(0.9, 0.6)} ${p(0.45, 0.84)} ${p(0, 0.84)}C${p(-0.45, 0.84)} ${p(-0.9, 0.6)} ${p(-1, 0.05)}Z"/>` : ""}
<circle cx="${n(-r * 0.36)}" cy="${n(cy - r * 0.1)}" r="2.5"/><circle cx="${n(r * 0.36)}" cy="${n(cy - r * 0.1)}" r="2.5"/><path d="M${p(-0.3, 0.26)}Q${p(0, 0.56)} ${p(0.3, 0.26)}" fill="none"/>`;
};

const ART = {
  // ---- The Christmas season pack.
  "christmas": { caption: "Who came to see baby Jesus? Draw them by the manger.",
    alt: "Baby Jesus lies in a manger under a simple roof. A big star shines above the roof, with four small stars around it.", svg: `
    ${star(350, 112, 72)}${rays(350, 112, 90, 106, 9, 180, 360)}
    ${[[96, 96, 22], [604, 84, 24], [524, 204, 15], [176, 208, 15]].map(s => star(...s)).join("")}
    <path d="M96 330H128V640H96ZM572 330H604V640H572Z"/>
    <path d="M40 352L350 190L660 352V388L350 228L40 388Z"/>
    <path d="M296 566H322L424 640H398ZM404 566H378L276 640H302Z"/>
    <circle cx="292" cy="484" r="44"/>
    <ellipse cx="374" cy="500" rx="80" ry="30" transform="rotate(-3 374 500)"/>
    <path d="M338 474C350 488 350 512 338 526M392 470C404 486 404 512 392 528" fill="none"/>
    <circle cx="292" cy="484" r="28"/><circle cx="283" cy="480" r="2.5"/><circle cx="301" cy="480" r="2.5"/><path d="M284 493Q292 501 300 493" fill="none"/>
    <path d="M232 520H468L444 590H256Z"/><path d="M246 556H454" fill="none"/>
    <path d="M244 520L252 546L262 522L274 550L284 522L296 544L304 520ZM398 520L408 546L418 522L430 548L440 522L450 542L456 520Z"/>
    <path d="M0 640H700V760H0Z"/>` },

  "st-stephen": { caption: "What can you share today?",
    alt: "A basket full of bread, with the words “Brave and kind” above it. Below are two open hands with a small loaf between them.", svg: `
    ${at(350, 66, 1.4, 0, `<text x="0" y="0">BRAVE AND KIND</text>`)}
    <path d="M178 252C178 48 522 48 522 252H492C492 88 208 88 208 252Z"/>
    ${at(256, 244, 1, -8, LOAF)}${at(444, 244, 1, 8, LOAF)}${at(350, 224, 1.15, 0, LOAF)}
    <rect x="150" y="248" width="400" height="36" rx="18"/>
    <path d="M176 284H524L488 422C484 436 474 444 460 444H240C226 444 216 436 212 422Z"/>
    <path d="M188 330C290 342 410 342 512 330M200 380C300 392 400 392 500 380M250 284L262 444M300 284L306 444M350 284V444M400 284L394 444M450 284L438 444" fill="none"/>
    ${at(186, 668, 0.9, -8, HAND)}${at(514, 668, 0.9, 8, `<g transform="scale(-1 1)">${HAND}</g>`)}
    ${at(350, 640, 1.3, 0, LOAF)}` },

  "holy-family": { caption: "Jesus grew up in Nazareth with Mary and Joseph.",
    alt: "Joseph, the child Jesus and Mary stand side by side next to their house. A water jar and a broom are by the door, and the sun is shining.", svg: `
    <circle cx="590" cy="118" r="58"/>${rays(590, 118, 76, 102, 12)}
    <path d="M30 240H300V640H30Z"/><path d="M14 212H316V242H14Z"/>
    <path d="M44 640V470C44 412 126 412 126 470V640Z"/>
    <path d="M196 300H258V372H196Z"/><path d="M227 300V372M196 336H258" fill="none"/>
    <path d="M138 604C138 574 152 562 154 544V532H178V544C180 562 194 574 194 604C194 630 184 640 166 640S138 630 138 604Z"/><rect x="146" y="520" width="40" height="13" rx="6"/>
    ${at(228, 640, 1, -7, `<rect x="-5" y="-190" width="10" height="140" rx="5"/><path d="M-12 -46H12L24 0H-24Z"/><rect x="-14" y="-58" width="28" height="14" rx="5"/><path d="M-7 -44L-12 0M0 -44V0M7 -44L12 0" fill="none"/>`)}
    <path d="M0 640H700V760H0Z"/>
    ${at(334, 640, 1, 0, person(262, 140, 36, { beard: true, belt: true }))}
    ${at(574, 640, 1, 0, person(236, 132, 34, { veil: true }))}
    ${at(454, 640, 1, 0, person(132, 88, 27, { belt: true }))}` },

  "holy-innocents": { caption: "Jesus, keep all children safe.",
    alt: "Mary rides a donkey and holds baby Jesus. Joseph walks in front with a staff and leads the donkey by a rope. It is night, with a moon and stars.", svg: `
    ${[[90, 90, 26], [230, 150, 16], [340, 70, 20], [478, 150, 16], [130, 262, 15], [640, 262, 15]].map(s => star(...s)).join("")}
    <path d="M603.3 54.5A58 58 0 1 0 642.7 146.4A50 50 0 0 1 603.3 54.5Z"/>
    <g transform="translate(-46 0)">
    <path d="M192 468C152 466 136 516 142 560L160 560C156 524 168 494 192 488Z"/><path d="M151 552C136 578 140 604 152 614C164 604 168 578 151 552Z"/>
    <path d="M200 540H232L228 640H204ZM244 540H276L272 640H248ZM372 540H404L400 640H376ZM414 540H446L442 640H418Z"/>
    <path d="M452 344C436 300 440 268 456 250C470 272 474 306 470 340ZM470 338C468 296 480 268 498 256C506 282 500 314 488 340Z"/>
    <path d="M186 500C182 460 204 440 240 440H370C400 440 420 400 440 356C448 338 470 330 488 340L540 384C552 394 550 412 536 418L490 416C474 440 462 470 456 500C452 540 430 560 400 562H230C200 562 188 540 186 500Z"/>
    <path d="M380 438L386 416L398 424L406 400L418 408L426 382L436 392L444 366" fill="none"/>
    <circle cx="492" cy="366" r="2.5"/><circle cx="536" cy="402" r="2"/><path d="M512 372L500 414" fill="none"/>
    ${at(305, 520, 1, 0, person(170, 120, 30, { veil: true }))}
    <circle cx="290" cy="414" r="24"/><ellipse cx="322" cy="424" rx="36" ry="20" transform="rotate(-18 322 424)"/><circle cx="290" cy="414" r="15"/>
    </g>
    <rect x="677" y="330" width="12" height="310" rx="6"/>
    <path d="M486 418C492 470 520 500 560 506" fill="none"/>
    <path d="M0 640H700V760H0Z"/>
    ${at(604, 640, 1, 0, person(238, 124, 33, { beard: true, belt: true }))}
    <circle cx="558" cy="506" r="9"/>` },

  "mary-mother-of-god": { caption: "Mary, Mother of God, pray for us.",
    alt: "Mary, smiling with her eyes closed, holds baby Jesus in her arms. There are four stars around them.", svg: `
    <circle cx="350" cy="250" r="204"/>
    ${[[70, 84, 24], [630, 84, 24], [84, 420, 16], [616, 420, 16]].map(s => star(...s)).join("")}
    <path d="M350 92C262 92 212 150 206 236C200 330 150 420 96 560C76 612 60 690 56 760H644C640 690 624 612 604 560C550 420 500 330 494 236C488 150 438 92 350 92Z"/>
    <path d="M288 312C268 370 238 440 200 500M412 312C432 370 462 440 500 500M300 600C290 656 280 710 276 760M400 600C410 656 420 710 424 760" fill="none"/>
    <circle cx="350" cy="250" r="86"/>
    <path d="M306 250Q320 262 334 250M366 250Q380 262 394 250M326 292Q350 310 374 292" fill="none"/>
    <circle cx="262" cy="470" r="64"/>
    <g transform="rotate(12 358 516)"><ellipse cx="358" cy="516" rx="106" ry="52"/><path d="M338 466C352 490 352 542 338 566M398 468C410 492 410 540 398 564" fill="none"/></g>
    <circle cx="262" cy="470" r="46"/><circle cx="248" cy="464" r="2.5"/><circle cx="276" cy="464" r="2.5"/><path d="M250 482Q262 494 274 482" fill="none"/>
    <path d="M170 424C178 520 250 606 356 606V566C262 560 212 500 208 414Z"/><path d="M530 424C522 520 450 606 344 606V566C438 560 488 500 492 414Z"/>
    <circle cx="328" cy="586" r="21"/><circle cx="372" cy="586" r="21"/>` },

  "epiphany": { caption: "What gift would you bring to Jesus? Draw it under the star.",
    alt: "A big star, with four small stars around it, shines over three gifts, each with its name under it: a chest of gold, a bowl of frankincense with smoke rising from it, and a bottle of myrrh.", svg: `
    ${star(350, 185, 112, 0.42)}${rays(350, 185, 130, 160, 11, 180, 360)}
    ${[[80, 90, 22], [620, 100, 24], [110, 300, 14], [600, 320, 16]].map(s => star(...s)).join("")}
    ${at(140, 640, 1.3, 0, `<path d="M-64 -62V-110C-64 -130 -50 -140 -30 -140H30C50 -140 64 -130 64 -110V-62Z"/>${[[-40, -70], [-13, -78], [14, -76], [40, -68]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="16"/>`).join("")}<path d="M-70 -62H70V0H-70Z"/><circle cx="0" cy="-32" r="7"/>`)}
    ${at(350, 640, 1.3, 0, `<path d="M0 -128C-18 -144 20 -154 2 -172C-10 -184 12 -192 6 -204" fill="none"/><path d="M-44 -80C-44 -112 44 -112 44 -80Z"/><circle cx="0" cy="-112" r="8"/><path d="M-50 -80H50C50 -40 30 -20 0 -20S-50 -40 -50 -80Z"/><path d="M-20 -20H20L34 0H-34Z"/>`)}
    ${at(560, 640, 1.3, 0, `<rect x="-18" y="-162" width="36" height="22" rx="6"/><path d="M-40 -40C-40 -80 -20 -92 -14 -120V-140H14V-120C20 -92 40 -80 40 -40C40 -10 24 0 0 0S-40 -10 -40 -40Z"/><path d="M-36 -50H36" fill="none"/>`)}
    <path d="M0 640H700V760H0Z"/>
    <text x="140" y="708" class="num">gold</text><text x="350" y="708" class="num">frankincense</text><text x="560" y="708" class="num">myrrh</text>` },

  "baptism-of-the-lord": { caption: "Jesus was baptized in the Jordan River.",
    alt: "A dove flies down between two clouds toward a river. Beside the dove a shell pours three drops of water, and reeds grow at the edge of the river.", svg: `
    ${at(140, 60, 0.5, 0, CLOUD)}${at(560, 60, 0.5, 0, CLOUD)}
    ${rays(350, 300, 150, 196, 5, 60, 120)}
    ${at(350, 300, 0.75, 0, DOVE)}
    <path d="M64 610L64 450"/><path d="M108 610L108 492"/><path d="M150 610L150 470"/>
    <ellipse cx="64" cy="418" rx="11" ry="34"/><ellipse cx="108" cy="462" rx="11" ry="30"/><ellipse cx="150" cy="440" rx="11" ry="30"/>
    <path d="M84 610C82 560 70 520 44 490C74 510 96 550 100 610Z"/><path d="M128 610C132 570 150 540 176 524C160 548 148 580 146 610Z"/>
    ${at(650, 330, 1, -120, `<path d="M0 0C-22 -6 -74 -40 -80 -86C-84 -120 -50 -142 0 -142C50 -142 84 -120 80 -86C74 -40 22 -6 0 0Z"/><path d="M0 0L-56 -112M0 0L-28 -134M0 0V-142M0 0L28 -134M0 0L56 -112" fill="none"/><path d="M-16 0H16L22 16H-22Z"/>`)}
    ${[[560, 508], [540, 552], [578, 556]].map(([x, y]) => `<path d="M${x} ${y - 26}C${x + 11} ${y - 12} ${x + 14} ${y - 4} ${x + 14} ${y + 4}A14 14 0 0 1 ${x - 14} ${y + 4}C${x - 14} ${y - 4} ${x - 11} ${y - 12} ${x} ${y - 26}Z"/>`).join("")}
    <path d="M0 604q35 -28 70 0t70 0t70 0t70 0t70 0t70 0t70 0t70 0t70 0t70 0V760H0Z"/>
    <path d="M0 662q35 -28 70 0t70 0t70 0t70 0t70 0t70 0t70 0t70 0t70 0t70 0M0 720q35 -28 70 0t70 0t70 0t70 0t70 0t70 0t70 0t70 0t70 0t70 0" fill="none"/>` },

  // ---- The Lent and Holy Week pack.
  "ash-wednesday": { caption: "Draw yourself on the path.",
    alt: "A path winds up a hill to a cross, with the sun rising behind it. Three signs beside the path say “Pray,” “Fast” and “Give.” Three flowers grow on the hill.", svg: `
    <circle cx="350" cy="250" r="118"/>${rays(350, 250, 138, 190, 13, 180, 360)}
    <path d="M0 400C120 300 240 270 350 270S580 300 700 400V760H0Z"/>
    ${cross(350, 92, 190, 28, 58)}
    <path d="M336 282C300 340 470 380 440 450S190 540 170 760H470C470 640 560 540 552 450S372 340 364 282Z"/>
    ${at(110, 470, 1, 0, `<path d="M-8 0h16v120h-16z"/><path d="M-78 -62H52L82 -31L52 0H-78Z"/><text x="-8" y="-19">PRAY</text>`)}
    ${at(618, 560, 0.95, 0, `<path d="M-8 0h16v120h-16z"/><path d="M78 -62H-42L-72 -31L-42 0H78Z"/><text x="10" y="-19">FAST</text>`)}
    ${at(92, 660, 1, 0, `<path d="M-8 0h16v90h-16z"/><path d="M-78 -62H52L82 -31L52 0H-78Z"/><text x="-8" y="-19">GIVE</text>`)}
    ${flower(235, 385, 0.8)}${flower(535, 655, 0.8)}${flower(535, 350, 0.7)}` },

  "st-patrick": { caption: "One God: Father, Son and Holy Spirit.",
    alt: "A big shamrock with a name on each leaf: Father, Son and Holy Spirit. There is a small shamrock in each corner.", svg: `
    <path d="M338 420C352 540 330 620 268 700L306 716C372 640 392 540 366 420Z"/>
    ${at(350, 440, 2.05, 0, HEART)}${at(350, 440, 2.05, -112, HEART)}${at(350, 440, 2.05, 112, HEART)}
    <text x="350" y="305">Father</text><text x="205" y="508">Son</text><text x="478" y="478">Holy</text><text x="478" y="518">Spirit</text>
    ${[[80, 150], [620, 150], [90, 690], [600, 690]].map(([x, y]) => `<path d="M${x} ${y}q4 30 -14 52"/>` + [0, -115, 115].map(r => at(x, y, 0.42, r, HEART)).join("")).join("")}` },

  "st-joseph": { caption: "What is Joseph building? Draw it on the bench.",
    alt: "Joseph’s workbench. A hammer and a saw hang above it, a flower in a pot stands on it, and there are blocks of wood on the shelf below and curls of wood on the floor.", svg: `
    <path d="M60 60H640V420H60Z"/><path d="M60 100H640" />
    ${at(140, 150, 1, 8, `<path d="M-13 30H13L17 230H-17Z"/><path d="M-70 -20C-50 -34 -30 -34 -14 -34H62V30H-14C-30 30 -40 20 -70 -20Z"/>`)}<circle cx="140" cy="100" r="7"/>
    ${at(350, 190, 0.75, 0, `<path d="M-90 0L170 28L170 52L${Array.from({ length: 26 }, (_, i) => `${170 - (i + 1) * 10} ${i % 2 ? 56 + i * 1.3 : 70 + i * 1.3}`).join("L")}Z"/><path d="M-86 -14C-130 -26 -168 -4 -164 40C-160 84 -120 104 -84 92Z"/><path d="M-100 14C-124 10 -142 20 -140 42C-138 62 -118 70 -100 66Z"/>`)}
    <path d="M380 100V201"/>
    ${at(560, 400, 1, 0, `<path d="M-32 -70H32L24 20H-24Z"/><path d="M0 -70C-6 -120 4 -150 0 -178" /><path d="M0 -178C-40 -186 -44 -222 -30 -240C-16 -232 -6 -222 0 -206C6 -222 16 -232 30 -240C44 -222 40 -186 0 -178Z"/><path d="M0 -112C-28 -116 -40 -134 -42 -150C-18 -150 -4 -136 0 -112ZM0 -96C28 -100 40 -118 42 -134C18 -134 4 -120 0 -96Z"/>`)}
    <path d="M20 420H680V480H20Z"/><path d="M70 480H130V740H70ZM570 480H630V740H570Z"/><path d="M130 590H570V640H130Z"/>
    <path d="M200 590V535H320V590ZM340 590V505H400V590Z"/><path d="M200 562H320"/>
    <path d="M420 740c-8 -34 30 -52 48 -30c20 20 -6 40 -20 26c-10 -12 6 -22 12 -14M250 740c-8 -34 30 -52 48 -30c20 20 -6 40 -20 26c-10 -12 6 -22 12 -14"/>` },

  "palm-sunday": { caption: "Draw Jesus on the donkey, coming down the road.",
    alt: "A road comes down from the gate of the city. Two coats lie on the road, and a tall palm branch stands on each side of it.", svg: `
    <path d="M0 330H700V760H0Z"/>
    <path d="M150 330V110H190V80H235V110H280V80H325V110H375V80H420V110H465V80H510V110H550V330Z"/>
    <path d="M260 330V230C260 130 440 130 440 230V330Z"/>
    <path d="M150 165H255M445 165H550M185 165V215M150 215H240M515 165V215M460 215H550M215 215V270M150 270H250M485 215V270M450 270H550"/>
    <path d="M0 330V215H60V185H105V215H150V330ZM700 330V215H640V185H595V215H550V330Z"/>
    <path d="M260 330C240 460 170 600 110 760H590C530 600 460 460 440 330Z"/>
    ${at(330, 685, 0.95, -8, `<path d="M-90 -30L-46 -46C-30 -30 -10 -30 6 -46L50 -30L86 10L62 28L40 12V52H-80V12L-104 28L-126 10Z"/>`)}
    ${at(385, 540, 0.7, 10, `<path d="M-90 -30L-46 -46C-30 -30 -10 -30 6 -46L50 -30L86 10L62 28L40 12V52H-80V12L-104 28L-126 10Z"/>`)}
    ${at(100, 756, 0.92, 4, palm())}${at(600, 756, 0.92, -4, palm())}` },

  "holy-thursday": { caption: "How will you serve someone today?",
    alt: "A table with a bowl of grapes, a cup with light shining around it and a loaf of bread. Below it are a jug, a bowl of water and a towel.", svg: `
    ${rays(350, 190, 118, 170, 11, 195, 345)}
    <path d="M285 130H415C415 215 390 245 362 252V300C392 304 408 316 410 334H290C292 316 308 304 338 300V252C310 245 285 215 285 130Z"/><ellipse cx="350" cy="130" rx="65" ry="15"/>
    <path d="M428 300C432 250 480 232 530 240C584 248 604 290 596 334H440C430 326 427 314 428 300Z"/><path d="M470 262L484 290M508 254L520 284M546 260L554 288"/>
    <path d="M196 334C168 334 150 318 146 296H252C250 318 232 334 206 334Z"/>${[[172, 280], [200, 280], [228, 280], [186, 256], [214, 256], [200, 232]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="15"/>`).join("")}
    <path d="M50 334H650V376H50Z"/>
    <path d="M110 450C90 450 92 470 112 480C136 520 100 560 100 620C100 680 128 706 176 706S252 680 252 620C252 560 216 520 236 480L238 450Z"/><path d="M236 484C300 470 320 540 246 590M238 510C276 506 284 540 244 562"/><path d="M103 590C150 610 200 610 250 590"/>
    <path d="M310 590H650C644 670 596 714 552 714H408C364 714 316 670 310 590Z"/><ellipse cx="480" cy="590" rx="170" ry="34"/><path d="M370 590c20 -12 36 -12 54 0s36 12 54 0s36 -12 54 0s36 12 54 0" stroke-width="3"/>
    <path d="M500 712V560C500 540 610 540 610 560V740H500Z"/><path d="M500 690H610M500 712H610"/><path d="M516 740v14M536 740v14M556 740v14M576 740v14M594 740v14"/>` },

  "good-friday": { caption: "Jesus loves us so.",
    alt: "A cross on a hill, with a cloth draped over its arms and a heart on it. Light shines on both sides of the cross, and five flowers grow on the hill.", svg: `
    ${rays(350, 215, 215, 290, 6, 165, 220)}${rays(350, 215, 215, 290, 6, 320, 375)}
    <path d="M0 640C150 540 250 520 350 520S560 540 700 640V760H0Z"/>
    ${cross(350, 40, 500, 74, 170)}
    <path d="M300 170C280 250 262 300 274 356C296 330 312 300 322 236M400 170C420 250 438 300 426 356C404 330 388 300 378 236"/>
    <path d="M196 158C250 210 300 214 350 200C400 214 450 210 504 158L504 178C450 236 400 240 350 226C300 240 250 236 196 178Z"/>
    ${at(350, 455, 0.52, 0, HEART)}
    ${flower(90, 640, 1.15)}${flower(190, 600, 1)}${flower(510, 600, 1)}${flower(610, 640, 1.15)}${flower(350, 650, 1.1)}` },

  "holy-saturday": { caption: "Wait, wait, wait and see.",
    alt: "A tomb under the night stars, with a round stone in front of its doorway. Beside it burns a tall candle with a cross on it. Two flowers grow in front.", svg: `
    ${[[80, 90, 26], [180, 190, 18], [250, 70, 20], [610, 80, 26], [430, 170, 18], [420, 60, 16], [60, 290, 18]].map(s => star(...s)).join("")}
    <path d="M0 470C70 330 170 300 260 310C380 320 440 400 470 500V760H0Z"/>
    <path d="M110 640V520C110 420 270 420 270 520V640Z"/>
    <circle cx="268" cy="566" r="92"/><path d="M216 530C236 504 270 496 296 506M232 610C262 630 300 622 318 598"/>
    <path d="M0 640H700V760H0Z"/>
    ${rays(565, 270, 78, 118, 11, 160, 380)}
    <path d="M565 200C600 244 610 262 610 286A45 45 0 0 1 520 286C520 262 530 244 565 200Z"/><path d="M565 262C580 284 584 292 584 300A19 19 0 0 1 546 300C546 292 550 284 565 262Z"/>
    <path d="M505 350H625V690H505Z"/><path d="M565 332V350"/><path d="M505 350C520 380 536 340 552 372C566 400 580 346 596 368C608 384 618 366 625 350Z"/>
    ${cross(565, 420, 170, 26, 40)}
    <path d="M470 690H660C660 722 636 736 610 736H520C494 736 470 722 470 690Z"/>
    ${flower(60, 670, 0.9)}${flower(380, 670, 0.9)}` },

  // ---- The Easter season pack.
  "easter-sunday": { caption: "He is risen! Alleluia!",
    alt: "The empty tomb, with its round stone rolled to one side and the sun rising behind it. The word “Alleluia!” is above it, and flowers grow in front.", svg: `
    <circle cx="545" cy="270" r="112"/>${rays(545, 270, 134, 154, 13, 172, 368)}
    <path d="M0 520C40 330 170 240 320 250C480 260 600 380 640 560V760H0Z"/>
    <path d="M150 640V470C150 350 350 350 350 470V640Z"/>
    <circle cx="472" cy="548" r="92"/><path d="M420 512C440 486 474 478 500 488M436 592C466 612 504 604 522 580"/>
    <path d="M0 640H700V760H0Z"/>
    ${at(215, 132, 1.7, -4, `<text x="0" y="0">ALLELUIA!</text>`)}
    ${flower(60, 672, 0.9)}${flower(250, 676, 0.9)}${flower(610, 672, 0.9)}` },

  "divine-mercy-sunday": { caption: "Jesus, I trust in you.",
    alt: "A shining heart with a cross on it. Two rays of light reach down from the heart toward two open hands.", svg: `
    ${rays(350, 245, 165, 225, 13, 150, 390)}${beam(350, 245, 68, 70, 230, 9, 26)}${beam(350, 245, 112, 70, 230, 9, 26)}
    ${at(350, 370, 1.9, 0, HEART)}${cross(350, 178, 120, 20, 38)}
    ${at(272, 668, 0.9, -8, HAND)}${at(428, 668, 0.9, 8, `<g transform="scale(-1 1)">${HAND}</g>`)}` },

  "ascension": { caption: "Where will you go and tell? Draw it on the hill.",
    alt: "A big cloud in front of the shining sun, high above a hill with flowers. Two smaller clouds and two birds are in the sky.", svg: `
    <circle cx="350" cy="300" r="150"/>${rays(350, 300, 176, 262, 15, 184, 356)}
    ${at(350, 330, 1, 0, CLOUD)}
    ${at(122, 500, 0.5, 0, CLOUD)}${at(566, 470, 0.56, 0, CLOUD)}
    <path d="M78 150q22 -24 44 0q22 -24 44 0M560 120q20 -22 40 0q20 -22 40 0"/>
    <path d="M0 640C150 560 250 540 350 540S560 560 700 640V760H0Z"/>
    ${flower(60, 668, 0.95)}${flower(640, 668, 0.95)}${flower(140, 640, 0.8)}${flower(565, 640, 0.8)}` },

  "pentecost": { caption: "Come, Holy Spirit, fill us up!",
    alt: "A dove flies down with its wings spread wide and light shining from it. Below the dove are five flames.", svg: `
    ${rays(350, 290, 196, 250, 9, 20, 160)}
    ${at(350, 290, 1, 0, DOVE)}
    ${[[90, 610], [220, 660], [350, 682], [480, 660], [610, 610]].map(([x, y]) => at(x, y, 1.2, 0, FLAME)).join("")}` }
};

// The path to color: a road that winds down the page, a step a day. The Lent
// pack's has forty steps, eight to a row; `marks` are steps drawn with a
// second ring, and `end` is the word in the star the road leads to.
//
// A short path is drawn larger, to fill the same page: `rowGap` is the
// distance from one row to the next, `road` the road's width and `size` the
// height of the numbers. `labels` are words to print under the numbers, one a
// step: the Christmas pack's twelve steps each carry their date. Left out,
// these draw the path exactly as before.
function pathSvg({ steps = 40, perRow = 8, gap = 82.9, r = 27, end = "Easter!", starR = 80, starInner = 0.62, marks = [], rowGap = 108, road = 66, size = 0, labels = [] } = {}) {
  const pts = [];
  for (let i = 0; i < steps; i++) {
    const row = Math.floor(i / perRow), k = i % perRow;
    pts.push([row % 2 ? 640 - k * gap : 60 + k * gap, 60 + row * rowGap]);
  }
  let d = `M${pts[0]}`;
  for (let i = 1; i < steps; i++) {
    const [x, y] = pts[i], [px, py] = pts[i - 1];
    d += y === py ? `L${n(x)} ${y}` : `C${n(px + (px > 350 ? 70 : -70))} ${py} ${n(x + (x > 350 ? 70 : -70))} ${y} ${n(x)} ${y}`;
  }
  // The road turns once more below the last row and ends under the star.
  const last = pts[steps - 1], foot = last[1] + rowGap;
  d += `C${n(last[0] + 70)} ${last[1]} ${n(last[0] + 70)} ${foot + 4} 560 ${foot + 4}H400`;
  // The numbers are 22 high (.line text.num) unless the pack asks for more. A
  // label is half as high as its number, which then sits higher in the circle.
  const high = size || 22, big = size ? ` style="font-size:${size}px"` : "";
  const step = ([x, y], i) => `${marks.includes(i + 1) ? `<circle cx="${n(x)}" cy="${y}" r="${r + 7}"/>` : ""}<circle cx="${n(x)}" cy="${y}" r="${r}"/>` +
    (labels[i]
      ? `<text x="${n(x)}" y="${n(y + high * 0.1)}" class="num"${big}>${i + 1}</text><text x="${n(x)}" y="${n(y + high * 0.75)}" class="num" style="font-size:${n(high / 2)}px">${labels[i]}</text>`
      : `<text x="${n(x)}" y="${y + 8}" class="num"${big}>${i + 1}</text>`);
  const alt = `A winding road of ${steps} numbered steps${labels.length ? `, each with its date, from ${labels[0]} to ${labels[steps - 1]}` : ""}. It ends at a star with the word “${end}” in it.`;
  return `<svg viewBox="-45 0 790 700" role="img" aria-label="${alt}" class="line"><path d="${d}" fill="none" stroke="#e3ddd0" stroke-width="${road}" stroke-linecap="round" stroke-linejoin="round"/>
${pts.map(step).join("")}
${star(350, foot + 12, starR, starInner)}<text x="350" y="${foot + 20}" class="num">${end}</text></svg>`;
}

const picture = slug => `<svg viewBox="-4 -4 708 768" role="img" aria-label="${ART[slug].alt}" class="line">${ART[slug].svg}</svg>`;

module.exports = { ART, picture, pathSvg };
