// The season we are in, under the title of /kids, and "Coming up": the songs
// for the next feasts (or today's), from the calendar the page carries as JSON,
// using the visitor's own date. The page works without it: the line stays empty
// and the section hidden.
(function () {
  "use strict";
  var data = document.getElementById("kids-calendar");
  var box = document.getElementById("this-week");
  if (!data || !box) return;
  var songs;
  try { songs = JSON.parse(data.textContent); } catch (e) { return; }

  var DAY = 864e5;
  function mid(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function add(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  var today = mid(new Date());

  function easter(y) {
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4,
      f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30,
      i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
      mo = Math.floor((h + l - 7 * m + 114) / 31), da = (h + l - 7 * m + 114) % 31 + 1;
    return new Date(y, mo - 1, da);
  }
  function advent1(y) { var x = new Date(y, 11, 25); return add(x, -((x.getDay() || 7) + 21)); }
  var MONTHS = ["JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE", "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"];
  var MOVABLE = { "46 DAYS BEFORE EASTER": -46, "SUNDAY BEFORE EASTER": -7, "THURSDAY BEFORE EASTER": -3, "FRIDAY BEFORE EASTER": -2,
    "EASTER VIGIL": -1, "EASTER": 0, "SUNDAY AFTER EASTER": 7, "40 DAYS AFTER EASTER": 39, "7 WEEKS AFTER EASTER": 49,
    "SUNDAY AFTER PENTECOST": 56, "THURSDAY AFTER TRINITY SUNDAY": 60 };
  function feastIn(date, y) {
    var s = String(date).toUpperCase(), m = /^([A-Z]+) (\d+)$/.exec(s);
    if (m && MONTHS.indexOf(m[1]) >= 0) return new Date(y, MONTHS.indexOf(m[1]), +m[2]);
    if (Object.prototype.hasOwnProperty.call(MOVABLE, s)) return add(easter(y), MOVABLE[s]);
    if (s === "SUNDAY AFTER CHRISTMAS") { var x = new Date(y, 11, 25); return x.getDay() === 0 ? new Date(y, 11, 30) : add(x, 7 - x.getDay()); }
    if (s === "SUNDAY AFTER EPIPHANY") { var ep = new Date(y, 0, 6); return add(ep, 7 - ep.getDay()); }
    if (s === "LAST SUNDAY BEFORE ADVENT") return add(advent1(y), -7);
    return null;
  }
  // Many parishes keep these three on a Sunday: where it comes after the day itself, within so many days, the song stays up until it is over.
  var TO_SUNDAY = { "epiphany": 2, "ascension": 3, "corpus-christi": 3 };
  function next(g) {
    var y = today.getFullYear();
    for (var k = 0; k < 2; k++) {
      var d = feastIn(g.date, y + k), palm = add(easter(y + k), -7);
      // St. Joseph moves off a Sunday of Lent to Monday, and out of Holy Week to the day before Palm Sunday, as on the flyer.
      if (g.slug === "st-joseph") d = d >= palm ? add(palm, -1) : d.getDay() ? d : add(d, 1);
      var wait = d && (7 - d.getDay()) % 7;
      if (d && d < today && wait <= (TO_SUNDAY[g.slug] || 0)) d = add(d, wait);
      // Epiphany's Sunday, from January 2 to 8, can also come before the day itself.
      if (g.slug === "epiphany" && today.getDay() === 0 && d > today && d <= add(today, 4)) d = today;
      if (d && d >= today) return d;
    }
    return null;
  }
  // The bulletin insert asks which season it is, so this answers with the names on its wheel (PARTS in scripts/build-kids-insert.js). Two parts of the wheel are Ordinary Time: the name says which, by the part before it.
  function season() {
    // A Sunday, and Christmas, begin the evening before: here at three, when families come for the first Mass. Not Easter: Holy Saturday stays in Holy Week.
    var tomorrow = add(today, 1), christmasEve = tomorrow.getMonth() === 11 && tomorrow.getDate() === 25;
    var saturday = tomorrow.getDay() === 0 && +tomorrow !== +easter(tomorrow.getFullYear());
    var day = new Date().getHours() >= 15 && (saturday || christmasEve) ? tomorrow : today, y = day.getFullYear(), xmas = new Date(y, 11, 25);
    if (day >= advent1(y) && day < xmas) return "Advent";
    if (day >= xmas) return "Christmas";
    var ep = new Date(y, 0, 6), bap = add(ep, 7 - ep.getDay());
    if (day <= bap) return "Christmas";
    var E = easter(y);
    if (day >= add(E, -46) && day < add(E, -7)) return "Lent";
    if (day >= add(E, -7) && day < E) return "Holy Week";
    if (day >= E && day < add(E, 49)) return "Easter";
    if (+day === +add(E, 49)) return "Pentecost";
    return "Ordinary Time, after " + (day < E ? "Christmas" : "Pentecost");
  }
  function when(d) {
    var n = Math.round((d - today) / DAY);
    if (n === 0) return "Today";
    if (n === 1) return "Tomorrow";
    if (n < 14) return "In " + n + " days";
    return d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
  }

  var upcoming = songs.map(function (g) { return { g: g, d: next(g) }; })
    .filter(function (x) { return x.d; })
    .sort(function (a, b) { return a.d - b.d; });
  if (!upcoming.length) return;
  var first = upcoming[0], now = season();

  var el = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  document.getElementById("season-now").textContent = "Now in the church year:\n" + now;
  var grid = box.querySelector(".kid-grid");
  upcoming.slice(0, 3).forEach(function (x, i) {
    var a = el("a", "kid-card" + (i === 0 ? " kid-card-next" : ""));
    a.href = "/kids/songs/" + x.g.slug;
    var img = el("img"); img.src = "/kids/posters/" + x.g.slug + ".jpg"; img.width = 640; img.height = 360; img.alt = ""; img.decoding = "async";
    var body = el("span", "kid-card-body");
    body.appendChild(el("span", "kid-card-meta", when(x.d)));
    body.appendChild(el("span", "kid-card-title", x.g.title));
    body.appendChild(el("span", "kid-card-text", x.g.lesson));
    a.appendChild(img); a.appendChild(body); grid.appendChild(a);
  });
  box.hidden = false;
})();
