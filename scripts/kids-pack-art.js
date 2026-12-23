// Line art for the Lent and Holy Week pack: one coloring picture per song,
// drawn here as SVG (black outlines, white shapes, wide areas for crayons),
// and the forty-step path. viewBox 700 × 760 for every picture.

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

const ART = {
  "ash-wednesday": { caption: "Draw yourself on the path.", svg: `
    <circle cx="350" cy="250" r="118"/>${rays(350, 250, 138, 190, 13, 180, 360)}
    <path d="M0 400C120 300 240 270 350 270S580 300 700 400V760H0Z"/>
    ${cross(350, 92, 190, 28, 58)}
    <path d="M336 282C300 340 470 380 440 450S190 540 170 760H470C470 640 560 540 552 450S372 340 364 282Z"/>
    ${at(110, 470, 1, 0, `<path d="M-8 0h16v120h-16z"/><path d="M-78 -62H52L82 -31L52 0H-78Z"/><text x="-8" y="-19">PRAY</text>`)}
    ${at(618, 560, 0.95, 0, `<path d="M-8 0h16v120h-16z"/><path d="M78 -62H-42L-72 -31L-42 0H78Z"/><text x="10" y="-19">FAST</text>`)}
    ${at(92, 660, 1, 0, `<path d="M-8 0h16v90h-16z"/><path d="M-78 -62H52L82 -31L52 0H-78Z"/><text x="-8" y="-19">GIVE</text>`)}
    ${flower(235, 385, 0.8)}${flower(535, 655, 0.8)}${flower(535, 350, 0.7)}` },

  "st-patrick": { caption: "One God: Father, Son and Holy Spirit.", svg: `
    <path d="M338 420C352 540 330 620 268 700L306 716C372 640 392 540 366 420Z"/>
    ${at(350, 440, 2.05, 0, HEART)}${at(350, 440, 2.05, -112, HEART)}${at(350, 440, 2.05, 112, HEART)}
    <text x="350" y="305">Father</text><text x="205" y="508">Son</text><text x="478" y="478">Holy</text><text x="478" y="518">Spirit</text>
    ${[[80, 150], [620, 150], [90, 690], [600, 690]].map(([x, y]) => `<path d="M${x} ${y}q4 30 -14 52"/>` + [0, -115, 115].map(r => at(x, y, 0.42, r, HEART)).join("")).join("")}` },

  "st-joseph": { caption: "What is Joseph building? Draw it on the bench.", svg: `
    <path d="M60 60H640V420H60Z"/><path d="M60 100H640" />
    ${at(140, 150, 1, 8, `<path d="M-13 30H13L17 230H-17Z"/><path d="M-70 -20C-50 -34 -30 -34 -14 -34H62V30H-14C-30 30 -40 20 -70 -20Z"/>`)}<circle cx="140" cy="100" r="7"/>
    ${at(350, 190, 0.75, 0, `<path d="M-90 0L170 28L170 52L${Array.from({ length: 26 }, (_, i) => `${170 - (i + 1) * 10} ${i % 2 ? 56 + i * 1.3 : 70 + i * 1.3}`).join("L")}Z"/><path d="M-86 -14C-130 -26 -168 -4 -164 40C-160 84 -120 104 -84 92Z"/><path d="M-100 14C-124 10 -142 20 -140 42C-138 62 -118 70 -100 66Z"/>`)}
    <path d="M380 100V201"/>
    ${at(560, 400, 1, 0, `<path d="M-32 -70H32L24 20H-24Z"/><path d="M0 -70C-6 -120 4 -150 0 -178" /><path d="M0 -178C-40 -186 -44 -222 -30 -240C-16 -232 -6 -222 0 -206C6 -222 16 -232 30 -240C44 -222 40 -186 0 -178Z"/><path d="M0 -112C-28 -116 -40 -134 -42 -150C-18 -150 -4 -136 0 -112ZM0 -96C28 -100 40 -118 42 -134C18 -134 4 -120 0 -96Z"/>`)}
    <path d="M20 420H680V480H20Z"/><path d="M70 480H130V740H70ZM570 480H630V740H570Z"/><path d="M130 590H570V640H130Z"/>
    <path d="M200 590V535H320V590ZM340 590V505H400V590Z"/><path d="M200 562H320"/>
    <path d="M420 740c-8 -34 30 -52 48 -30c20 20 -6 40 -20 26c-10 -12 6 -22 12 -14M250 740c-8 -34 30 -52 48 -30c20 20 -6 40 -20 26c-10 -12 6 -22 12 -14"/>` },

  "palm-sunday": { caption: "Draw Jesus on the donkey, coming down the road.", svg: `
    <path d="M0 330H700V760H0Z"/>
    <path d="M150 330V110H190V80H235V110H280V80H325V110H375V80H420V110H465V80H510V110H550V330Z"/>
    <path d="M260 330V230C260 130 440 130 440 230V330Z"/>
    <path d="M150 165H255M445 165H550M185 165V215M150 215H240M515 165V215M460 215H550M215 215V270M150 270H250M485 215V270M450 270H550"/>
    <path d="M0 330V215H60V185H105V215H150V330ZM700 330V215H640V185H595V215H550V330Z"/>
    <path d="M260 330C240 460 170 600 110 760H590C530 600 460 460 440 330Z"/>
    ${at(330, 685, 0.95, -8, `<path d="M-90 -30L-46 -46C-30 -30 -10 -30 6 -46L50 -30L86 10L62 28L40 12V52H-80V12L-104 28L-126 10Z"/>`)}
    ${at(385, 540, 0.7, 10, `<path d="M-90 -30L-46 -46C-30 -30 -10 -30 6 -46L50 -30L86 10L62 28L40 12V52H-80V12L-104 28L-126 10Z"/>`)}
    ${at(100, 756, 0.92, 4, palm())}${at(600, 756, 0.92, -4, palm())}` },

  "holy-thursday": { caption: "How will you serve someone today?", svg: `
    ${rays(350, 190, 118, 170, 11, 195, 345)}
    <path d="M285 130H415C415 215 390 245 362 252V300C392 304 408 316 410 334H290C292 316 308 304 338 300V252C310 245 285 215 285 130Z"/><ellipse cx="350" cy="130" rx="65" ry="15"/>
    <path d="M428 300C432 250 480 232 530 240C584 248 604 290 596 334H440C430 326 427 314 428 300Z"/><path d="M470 262L484 290M508 254L520 284M546 260L554 288"/>
    <path d="M196 334C168 334 150 318 146 296H252C250 318 232 334 206 334Z"/>${[[172, 280], [200, 280], [228, 280], [186, 256], [214, 256], [200, 232]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="15"/>`).join("")}
    <path d="M50 334H650V376H50Z"/>
    <path d="M110 450C90 450 92 470 112 480C136 520 100 560 100 620C100 680 128 706 176 706S252 680 252 620C252 560 216 520 236 480L238 450Z"/><path d="M236 484C300 470 320 540 246 590M238 510C276 506 284 540 244 562"/><path d="M103 590C150 610 200 610 250 590"/>
    <path d="M310 590H650C644 670 596 714 552 714H408C364 714 316 670 310 590Z"/><ellipse cx="480" cy="590" rx="170" ry="34"/><path d="M370 590c20 -12 36 -12 54 0s36 12 54 0s36 -12 54 0s36 12 54 0" stroke-width="3"/>
    <path d="M500 712V560C500 540 610 540 610 560V740H500Z"/><path d="M500 690H610M500 712H610"/><path d="M516 740v14M536 740v14M556 740v14M576 740v14M594 740v14"/>` },

  "good-friday": { caption: "Jesus loves us so.", svg: `
    ${rays(350, 215, 215, 290, 6, 165, 220)}${rays(350, 215, 215, 290, 6, 320, 375)}
    <path d="M0 640C150 540 250 520 350 520S560 540 700 640V760H0Z"/>
    ${cross(350, 40, 500, 74, 170)}
    <path d="M300 170C280 250 262 300 274 356C296 330 312 300 322 236M400 170C420 250 438 300 426 356C404 330 388 300 378 236"/>
    <path d="M196 158C250 210 300 214 350 200C400 214 450 210 504 158L504 178C450 236 400 240 350 226C300 240 250 236 196 178Z"/>
    ${at(350, 455, 0.52, 0, HEART)}
    ${flower(90, 640, 1.15)}${flower(190, 600, 1)}${flower(510, 600, 1)}${flower(610, 640, 1.15)}${flower(350, 650, 1.1)}` },

  "holy-saturday": { caption: "Wait, wait, wait and see.", svg: `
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
    ${flower(60, 670, 0.9)}${flower(380, 670, 0.9)}` }
};

// The forty-step path: a road that winds down the page, eight steps to a row.
function pathSvg() {
  const pts = [];
  for (let i = 0; i < 40; i++) {
    const row = Math.floor(i / 8), k = i % 8;
    pts.push([row % 2 ? 640 - k * 82.9 : 60 + k * 82.9, 60 + row * 108]);
  }
  let d = `M${pts[0]}`;
  for (let i = 1; i < 40; i++) {
    const [x, y] = pts[i], [px, py] = pts[i - 1];
    d += y === py ? `L${n(x)} ${y}` : `C${n(px + (px > 350 ? 70 : -70))} ${py} ${n(x + (x > 350 ? 70 : -70))} ${y} ${n(x)} ${y}`;
  }
  const end = pts[39];
  d += `C${n(end[0] + 70)} ${end[1]} ${n(end[0] + 70)} ${end[1] + 112} 560 ${end[1] + 112}H400`;
  return `<svg viewBox="-45 0 790 700" aria-hidden="true" class="line"><path d="${d}" fill="none" stroke="#e3ddd0" stroke-width="66" stroke-linecap="round" stroke-linejoin="round"/>
${pts.map(([x, y], i) => `<circle cx="${n(x)}" cy="${y}" r="27"/><text x="${n(x)}" y="${y + 8}" class="num">${i + 1}</text>`).join("")}
${star(350, 612, 80, 0.62)}<text x="350" y="620" class="num">Easter!</text></svg>`;
}

const picture = slug => `<svg viewBox="-4 -4 708 768" class="line" aria-hidden="true">${ART[slug].svg}</svg>`;

module.exports = { ART, picture, pathSvg };
