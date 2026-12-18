/* Rutu & Malav · The Garden (design sample) — behaviour.
   Everything personal (dates, venue, story, events) lives in the CONFIG block below, so the real content
   can be dropped in without touching the rest. */
(function () {
  "use strict";
  var F = window.Flora, body = document.body;
  document.documentElement.classList.add("js");
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var rand = function (a, b) { return a + Math.random() * (b - a); };

  /* ===================== CONFIG ===================== */
  var WEDDING = "2027-02-18T00:00:00+05:30";            // the day we count down to (India time)
  var ARCH = { w: 440, h: 720, seed: 7 };
  var CHAPTERS = [
    { no: "01", eye: "The hello", title: "Seeds are small.", text: "Every garden starts with something tiny. Ours started with a conversation that refused to end.", kind: "iris", seed: 2, bg: "linear-gradient(160deg,#e6defa,#f9e3ee)" },
    { no: "02", eye: "The colours", title: "She paints. He photographs.", text: "She mixes the colours; he waits for the light. Turns out they had been chasing the same sunsets all along.", kind: "wild", seed: 8, bg: "linear-gradient(160deg,#fff1d6,#f9e0ea)" },
    { no: "03", eye: "The adventures", title: "Europe is on the list.", text: "Rutu has a soft spot for Europe, and Switzerland sits right at the top. Malav will carry the camera. Obviously.", kind: "mix", seed: 4, bg: "linear-gradient(160deg,#dfe7fb,#efe3fa)" },
    { no: "04", eye: "The question", title: "Some answers take one word.", text: "Some questions take years to ask. The answer took a second. (How it really happened goes here.)", kind: "rose", seed: 6, bg: "linear-gradient(160deg,#fde4ea,#fff0dc)" },
    { no: "05", eye: "Forever, in full bloom", title: "Now, the garden.", text: "18 February 2027. Come and see what happens when two people give each other room to grow.", kind: "mix", seed: 12, bg: "linear-gradient(160deg,#ece4fa,#fbe7ee)" }
  ];
  var EVENTS = [
    { no: "01", name: "The Welcome", kind: "iris", seed: 21, bg: "linear-gradient(160deg,#e6defa,#f3e4f4)" },
    { no: "02", name: "The Celebration", kind: "mix", seed: 22, bg: "linear-gradient(160deg,#fde4ea,#f4e6fa)" },
    { no: "03", name: "The Wedding", kind: "rose", seed: 23, bg: "linear-gradient(160deg,#fff0dc,#fde4ea)", date: WEDDING, calendar: true }
  ];
  var WALL = [
    { s: "img/fuji.jpg", f: "../assets/art/fuji.jpg", by: "Painted by Rutu" },
    { s: "img/cloister.jpg", f: "../assets/photo/cloister.jpg", by: "Photographed by Malav" },
    { s: "img/sunflower.jpg", f: "../assets/art/sunflower.jpg", by: "Painted by Rutu" },
    { s: "img/lakeside.jpg", f: "../assets/photo/lakeside.jpg", by: "Photographed by Malav" },
    { s: "img/boat.jpg", f: "../assets/art/boat.jpg", by: "Painted by Rutu" },
    { s: "img/autumn.jpg", f: "../assets/photo/autumn.jpg", by: "Photographed by Malav" },
    { s: "img/purple.jpg", f: "../assets/art/purple.jpg", by: "Painted by Rutu" },
    { s: "img/bridge.jpg", f: "../assets/photo/bridge.jpg", by: "Photographed by Malav" }
  ];
  var REPLIES = {
    rutu: "Excellent taste. She will ask if you have seen her paintings.",
    malav: "Noted. Prepare to be shown at least one photograph.",
    both: "Overachiever. You may skip to the good seats."
  };

  /* ===================== ART =====================
     Each illustration is drawn once as SVG, then shown as an image: the browser keeps one bitmap
     instead of tens of thousands of live elements, which keeps phones smooth. Art below the fold
     is only drawn when you scroll near it. */
  var NS = ' xmlns="http://www.w3.org/2000/svg"';
  function put(el, svg) { var i = new Image(); i.alt = ""; i.decoding = "async"; i.draggable = false; i.src = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" })); el.innerHTML = ""; el.appendChild(i); }
  var lazyIO = "IntersectionObserver" in window ? new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { lazyIO.unobserve(e.target); e.target._build(); } }); }, { rootMargin: "1400px 0px" }) : null;
  function lazy(el, fn) { el._build = fn; if (lazyIO) lazyIO.observe(el); else fn(); }
  var mview = function (inner) { return "<svg" + NS + ' viewBox="0 0 1600 700" preserveAspectRatio="xMidYMax slice">' + inner + "</svg>"; };

  put($("#archSvg"), F.arch(ARCH.seed, ARCH.w, ARCH.h, { vb: "-95 -90 630 835", w: 630, h: 835 }));   // extra headroom so the crown flowers are never clipped
  var m1 = F.meadow(11);
  put($("#mFar"), mview(m1.far)); put($("#mMid"), mview(m1.mid)); put($("#mNear"), mview(m1.near)); put($("#mNear2"), mview(m1.near2));
  lazy($("#cMeadow"), function () { var m = F.meadow(31); put($("#cMeadow"), mview(m.mid + m.near + m.near2)); });
  (function ripples() {
    var g = "", i; for (i = 0; i < 46; i++) { var y = 318 + Math.pow(Math.random(), 1.4) * 270, x = rand(0, 1600), l = rand(50, 220) * (0.5 + (y - 300) / 300);
      g += '<path d="M' + x.toFixed(0) + " " + y.toFixed(0) + "h" + l.toFixed(0) + '" stroke-width="' + (1 + (y - 300) / 150).toFixed(1) + '"/>'; }
    $("#ripples").innerHTML = g;
  })();
  $$("[data-div]").forEach(function (d) { lazy(d, function () { put(d, F.divider(+d.dataset.div, 800)); }); });
  $$("[data-bq]").forEach(function (d) { lazy(d, function () { put(d, F.bouquet(+d.dataset.seed, d.dataset.bq, 420, 340)); }); });

  /* ===================== COUNTDOWN ===================== */
  var target = new Date(WEDDING).getTime(), rings = {};
  $$(".ring").forEach(function (r, i) {
    var u = r.dataset.u;
    $("svg", r).innerHTML = "<g>" + F.wreath(97, 18, 40 + i * 7) + '</g><circle r="72" fill="none" stroke="#e4d9f3" stroke-width="5"/>' +
      '<circle class="pr" r="72" fill="none" stroke="url(#gRing)" stroke-width="5" stroke-linecap="round" transform="rotate(-90)" stroke-dasharray="452.4" stroke-dashoffset="452.4" style="transition:stroke-dashoffset ' + (u === "s" ? "0" : "1s") + ' linear"/>';
    rings[u] = { b: $("b", r), p: $(".pr", r), last: null };
  });
  var pad = function (n, l) { n = String(n); while (n.length < l) n = "0" + n; return n; };
  function tick() {
    var ms = Math.max(0, target - Date.now()), d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, mi = Math.floor(ms / 6e4) % 60, s = Math.floor(ms / 1e3) % 60;
    var vals = { d: [pad(d, 3), Math.min(1, d / 365)], h: [pad(h, 2), h / 24], m: [pad(mi, 2), mi / 60], s: [pad(s, 2), s / 60] };
    Object.keys(vals).forEach(function (k) {
      var r = rings[k]; if (r.last !== vals[k][0]) { r.last = vals[k][0]; r.b.textContent = vals[k][0]; }
      r.p.style.strokeDashoffset = (452.4 * (1 - vals[k][1])).toFixed(1);
    });
  }
  tick(); setInterval(tick, 500);

  /* ===================== STORY ===================== */
  var track = $("#track"), dots = $("#dots");
  CHAPTERS.forEach(function (c) {
    var el = document.createElement("article"); el.className = "chap";
    el.innerHTML = '<div class="pic" style="background:' + c.bg + '"></div><div class="body"><div class="no">' + c.no + '</div><p class="eyebrow">' + c.eye + "</p><h3>" + c.title + "</h3><p>" + c.text + "</p></div>";
    track.appendChild(el); dots.appendChild(document.createElement("i"));
    lazy($(".pic", el), function () { put($(".pic", el), F.bouquet(c.seed, c.kind, 360, 232)); });
  });
  var chaps = $$(".chap", track), dotEls = $$("i", dots);
  function cur() { var mid = track.scrollLeft + track.clientWidth / 2, best = 0, bd = 1e9; chaps.forEach(function (c, i) { var d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid); if (d < bd) { bd = d; best = i; } }); return best; }
  function paintDots() { var c = cur(); dotEls.forEach(function (d, i) { d.classList.toggle("on", i === c); }); }
  function go(i) { i = Math.max(0, Math.min(chaps.length - 1, i)); track.scrollTo({ left: chaps[i].offsetLeft - (track.clientWidth - chaps[i].offsetWidth) / 2, behavior: "smooth" }); }
  track.addEventListener("scroll", paintDots, { passive: true }); paintDots();
  $("#prev").onclick = function () { go(cur() - 1); }; $("#next").onclick = function () { go(cur() + 1); };
  (function drag() {                                      // click-and-drag on desktop (touch scrolls natively)
    var down = false, sx = 0, sl = 0, moved = 0;
    track.addEventListener("pointerdown", function (e) { if (e.pointerType !== "mouse") return; down = true; sx = e.clientX; sl = track.scrollLeft; moved = 0; });
    addEventListener("pointermove", function (e) { if (!down) return; var dx = e.clientX - sx; moved = Math.max(moved, Math.abs(dx)); if (moved > 4) { track.classList.add("drag"); track.scrollLeft = sl - dx; } });
    addEventListener("pointerup", function () { if (!down) return; down = false; if (track.classList.contains("drag")) { track.classList.remove("drag"); go(cur()); } });
  })();

  /* ===================== EVENTS & CALENDAR ===================== */
  function ics() {
    var now = new Date(), st = now.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
    var lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Rutu and Malav//Wedding//EN", "CALSCALE:GREGORIAN", "BEGIN:VEVENT", "UID:rutu-malav-wedding-2027@rutuwedsmalav.com", "DTSTAMP:" + st,
      "DTSTART;VALUE=DATE:20270218", "DTEND;VALUE=DATE:20270219", "SUMMARY:Rutu & Malav's Wedding", "DESCRIPTION:Come and see the garden bloom. Details to follow.", "END:VEVENT", "END:VCALENDAR"];
    return lines.join("\r\n");
  }
  function download(blob, name) { var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
  var addCal = function () { download(new Blob([ics()], { type: "text/calendar;charset=utf-8" }), "Rutu-and-Malav-wedding.ics"); };
  $("#calSave").onclick = addCal; $("#calInv").onclick = addCal;

  var cards = $("#cards");
  EVENTS.forEach(function (e) {
    var when = e.date ? new Date(e.date).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" }) : "To be announced";
    var el = document.createElement("article"); el.className = "card";
    el.innerHTML = '<div class="pic" style="background:' + e.bg + '"></div><div class="body"><div class="no">' + e.no + "</div><h3>" + e.name + "</h3>" +
      "<dl><dt>Day</dt><dd>" + when + "</dd><dt>Time</dt><dd>To be announced</dd><dt>Where</dt><dd>To be announced</dd></dl>" +
      (e.calendar ? '<button class="btn" type="button">Add to calendar +</button>' : '<a class="btn ghost" aria-disabled="true">Details soon</a>') + "</div>";
    if (e.calendar) $(".btn", el).onclick = addCal;
    cards.appendChild(el);
    lazy($(".pic", el), function () { put($(".pic", el), F.bouquet(e.seed, e.kind, 380, 190)); });
  });

  /* ===================== VENUE MAP (illustration) ===================== */
  lazy($("#map"), function () { put($("#map"), mapSvg()); });
  function mapSvg() {
    var A = F.at, P = F.PAL, g = '<svg viewBox="0 0 460 360"' + NS + '>' +
      '<rect width="460" height="360" fill="#eaeefc"/>' +
      '<path d="M-10 250C60 210 120 260 200 235C290 205 330 150 470 170V370H-10Z" fill="#bfcaf4"/>' +
      '<path d="M-10 270C70 240 130 285 210 262C300 236 345 190 470 205V370H-10Z" fill="#a9b8ee" opacity=".6"/>' +
      '<path d="M30 40C90 20 140 70 130 120C122 160 60 175 28 140C0 108 -4 60 30 40Z" fill="#cfe3cf"/>' +
      '<path d="M300 30C360 18 430 40 440 90C448 130 392 150 340 138C290 126 262 48 300 30Z" fill="#dbe9d3"/>' +
      '<path d="M-10 190C80 170 150 200 240 150C300 118 360 120 470 90" stroke="#fff" stroke-width="14" fill="none" stroke-linecap="round"/>' +
      '<path d="M150 -10C170 70 130 140 200 200C250 244 240 300 270 370" stroke="#fff" stroke-width="10" fill="none" stroke-linecap="round"/>' +
      '<path d="M96 216C140 190 170 196 210 170C240 150 262 120 290 110" stroke="#6a3aa6" stroke-width="3.5" fill="none" stroke-dasharray="2 9" stroke-linecap="round"/>' +
      '<g transform="translate(290 104)"><path d="M0 0C-26-30-22-62 0-62C22-62 26-30 0 0Z" fill="#6a3aa6" transform="translate(0 -6)"/><path d="M0 -26C-7 -34-18 -28-10 -20L0 -10L10 -20C18 -28 7 -34 0 -26Z" fill="#fff" transform="translate(0 -6)"/></g>' +
      '<ellipse cx="290" cy="108" rx="14" ry="4" fill="#43206e" opacity=".25"/>';
    g += A(52, 318, 0, .5, F.iris(P.iris)) + A(96, 330, 0, .42, F.rose(P.rose)) + A(404, 316, 0, .5, F.iris(P.lavender)) + A(366, 332, 0, .38, F.rose(P.red)) + A(430, 40, 0, .34, F.rose(P.rose)) + A(26, 36, 0, .34, F.daisy({ n: 13 })) +
         A(70, 340, 0, 1, F.fern(80, .3)) + A(390, 345, 0, 1, F.fern(80, -.3));
    return g + "</svg>";
  }

  /* ===================== MADE BY US ===================== */
  var wall = $("#wall"), lb = $("#lb");
  WALL.forEach(function (w) {
    var f = document.createElement("figure"); f.innerHTML = '<img src="' + w.s + '" alt="' + w.by + '" loading="lazy"><figcaption>' + w.by + "</figcaption>";
    f.onclick = function () {
      var li = $("#lbImg"); li.src = w.s; $("#lbCap").textContent = w.by; lb.hidden = false;
      var big = new Image(); big.onload = function () { if (!lb.hidden) li.src = w.f; }; big.src = w.f;      // thumbnail first, full size when it arrives
    };
    wall.appendChild(f);
  });
  $("#lbX").onclick = function () { lb.hidden = true; }; lb.onclick = function (e) { if (e.target === lb) lb.hidden = true; };

  /* ===================== GUEST + GATE ===================== */
  var guest = null;
  try { guest = JSON.parse(sessionStorage.getItem("rm_guest") || "null"); } catch (e) {}
  var nameIn = $("#nameIn");
  function personalise() {
    var n = (guest && guest.name) || "friend";
    $("#hello").textContent = "Welcome, " + n; $("#seeYou").textContent = "See you in the garden, " + n + "."; $("#thereYou").textContent = "There you are, " + n + ".";
  }
  function step(n) { $$(".gate-card .step").forEach(function (s) { s.classList.toggle("on", s.dataset.step == n); }); }
  function openGate(instant) {
    if (instant) body.classList.add("noanim");
    body.classList.remove("gated"); personalise(); window.scrollTo(0, 0); if (!instant) burst();
    if (instant) requestAnimationFrame(function () { body.classList.remove("noanim"); });
    petalsOn = true;
  }
  function closeGate() {
    body.classList.add("gated"); step(1); nameIn.value = ""; $$(".opts button").forEach(function (b) { b.classList.remove("pick"); }); $(".opts").classList.remove("done"); $("#reply").innerHTML = "&nbsp;";
    try { sessionStorage.removeItem("rm_guest"); } catch (e) {} guest = null; window.scrollTo(0, 0); startFlies(); petalsOn = false; setTimeout(function () { nameIn.focus({ preventScroll: true }); }, 400);
  }
  $("#nameForm").addEventListener("submit", function (e) {
    e.preventDefault(); var n = nameIn.value.trim().replace(/\s+/g, " ");
    if (!n) { nameIn.placeholder = "Please tell us your name"; nameIn.focus(); return; }
    if (n === n.toLowerCase()) n = n.replace(/\b\w/g, function (c) { return c.toUpperCase(); });
    guest = { name: n }; personalise(); step(2);
  });
  $$(".opts button").forEach(function (b) {
    b.addEventListener("click", function () {
      var box = $(".opts"); if (box.classList.contains("done")) return; box.classList.add("done"); b.classList.add("pick");
      $("#reply").textContent = REPLIES[b.dataset.k]; guest.rel = b.dataset.k;
      try { sessionStorage.setItem("rm_guest", JSON.stringify(guest)); } catch (e) {}
      setTimeout(function () { step(3); }, 2100); setTimeout(function () { openGate(false); }, 4000);
    });
  });
  $("#swap").onclick = closeGate; $("#swap2").onclick = closeGate;

  /* ===================== FIREFLIES (gate) ===================== */
  var fl = $("#flies"), fx = fl.getContext("2d"), flies = [], FW, FH, fdpr, flyRaf = 0, flyStop = 0;
  function fsize() { fdpr = Math.min(devicePixelRatio || 1, 2); FW = fl.width = Math.round(innerWidth * fdpr); FH = fl.height = Math.round(innerHeight * fdpr); }
  fsize(); addEventListener("resize", function () { fsize(); sizePetals(); });
  for (var fi = 0; fi < 46; fi++) flies.push({ x: Math.random(), y: Math.random(), r: rand(1.2, 3.2), vx: rand(-.0004, .0004), vy: rand(-.0006, .0002), ph: rand(0, 6.3), sp: rand(.6, 1.6) });
  function flyLoop(t) {
    fx.clearRect(0, 0, FW, FH); fx.globalCompositeOperation = "lighter";
    flies.forEach(function (f) {
      f.x += f.vx + Math.sin(t / 1800 + f.ph) * .0002; f.y += f.vy; if (f.y < -.05) f.y = 1.05; if (f.x < -.05) f.x = 1.05; if (f.x > 1.05) f.x = -.05;
      var a = .35 + .65 * Math.max(0, Math.sin(t / 700 * f.sp + f.ph)), r = f.r * fdpr * 5;
      var g = fx.createRadialGradient(f.x * FW, f.y * FH, 0, f.x * FW, f.y * FH, r); g.addColorStop(0, "rgba(255,236,170," + a + ")"); g.addColorStop(.25, "rgba(255,214,150," + a * .45 + ")"); g.addColorStop(1, "rgba(255,200,140,0)");
      fx.fillStyle = g; fx.beginPath(); fx.arc(f.x * FW, f.y * FH, r, 0, 6.283); fx.fill();
    });
    fx.globalCompositeOperation = "source-over";
    if (!body.classList.contains("gated") && !flyStop) flyStop = t + 3800;
    if (flyStop && t > flyStop) { flyRaf = 0; flyStop = 0; fx.clearRect(0, 0, FW, FH); return; }
    flyRaf = requestAnimationFrame(flyLoop);
  }
  function startFlies() { flyStop = 0; if (!flyRaf && !reduce) flyRaf = requestAnimationFrame(flyLoop); }
  if (!(guest && guest.name)) startFlies();

  /* ===================== PETALS ===================== */
  var pc = $("#petals"), px = pc.getContext("2d"), PW, PH, pdpr, parts = [], petalsOn = false, want = 16;
  var petal = new Path2D("M0 -9C7 -9 9 0 0 11C-9 0 -7 -9 0 -9Z"), PCOL = ["#f8adc8", "#fbd3dd", "#ffffff", "#cbc3f5", "#e3699a", "#f6e3a0"];
  function sizePetals() { pdpr = Math.min(devicePixelRatio || 1, 2); PW = pc.width = Math.round(innerWidth * pdpr); PH = pc.height = Math.round(innerHeight * pdpr); want = innerWidth < 600 ? 11 : 20; }
  sizePetals();
  function mk(burst) {
    var s = rand(.7, 1.5) * pdpr * (innerWidth < 600 ? .9 : 1.1);
    return { x: burst ? PW * rand(.3, .7) : rand(-.1, 1.1) * PW, y: burst ? PH * rand(.4, .7) : -20 * pdpr, s: s, vx: burst ? rand(-3, 3) * pdpr : rand(-.2, .6) * pdpr, vy: burst ? rand(-6, -2) * pdpr : rand(.5, 1.1) * pdpr,
      b: !!burst, r: rand(0, 6.3), vr: rand(-.02, .02), fl: rand(0, 6.3), vf: rand(.02, .05), sw: rand(0, 6.3), c: PCOL[(Math.random() * PCOL.length) | 0], a: rand(.65, .95) };
  }
  function burst() { for (var i = 0; i < 46; i++) parts.push(mk(true)); }
  function petalLoop() {
    px.clearRect(0, 0, PW, PH); var live = 0;
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i]; p.sw += .015; p.fl += p.vf; p.r += p.vr;
      if (p.b) { p.vy += .09 * pdpr; p.vx *= .985; if (p.vy > pdpr * 1.1) { p.b = false; p.vy = rand(.5, 1.1) * pdpr; p.vx = rand(-.2, .6) * pdpr; } }
      p.x += p.vx + Math.sin(p.sw) * .4 * pdpr; p.y += p.vy;
      if (p.y > PH + 30 || p.x > PW + 50 || p.x < -50) { parts.splice(i, 1); continue; }
      if (!p.b) live++;
      px.save(); px.globalAlpha = p.a; px.translate(p.x, p.y); px.rotate(p.r); px.scale(p.s * Math.cos(p.fl), p.s); px.fillStyle = p.c; px.fill(petal); px.restore();
    }
    if (petalsOn && live < want && Math.random() < .25) parts.push(mk(false));
    requestAnimationFrame(petalLoop);
  }
  if (!reduce) requestAnimationFrame(petalLoop);

  /* ===================== SCROLL: parallax, dock, reveal ===================== */
  var par = $$("[data-p]"), ticking = false;
  function onScroll() { if (ticking) return; ticking = true; requestAnimationFrame(function () { var y = scrollY; if (y < innerHeight * 1.3) par.forEach(function (el) { el.style.transform = "translate3d(0," + (y * el.dataset.p).toFixed(1) + "px,0)"; }); ticking = false; }); }
  if (!reduce) addEventListener("scroll", onScroll, { passive: true });
  var dockLinks = $$(".dock a");
  if ("IntersectionObserver" in window) {
    var so = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) dockLinks.forEach(function (a) { a.classList.toggle("on", a.dataset.s === e.target.id); }); }); }, { rootMargin: "-40% 0px -50% 0px" });
    ["home", "story", "events", "venue"].forEach(function (id) { so.observe(document.getElementById(id)); });
    var ro = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); ro.unobserve(e.target); } }); }, { rootMargin: "0px 0px -8% 0px" });
    $$("main .eyebrow, main h2, .sub, .chap, .card, .ring, .bigdate, .save .art, .map, .wall figure, .vname, main .para, main .fine, .sig, .ps, main .where").forEach(function (el, i) {
      el.classList.add("rv"); el.style.transitionDelay = (i % 4) * 70 + "ms"; ro.observe(el);
    });
  }

  /* ===================== INVITE (drawn on a canvas, saved as an image) ===================== */
  var modal = $("#invite"), icv = $("#inviteCv"), drawnFor = null;
  function img(src) { return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = no; i.src = src; }); }
  function spaced(c, t, x, y, sp) {
    var w = 0, i; for (i = 0; i < t.length; i++) w += c.measureText(t[i]).width + sp; w -= sp;
    var cx = x - w / 2; c.textAlign = "left"; for (i = 0; i < t.length; i++) { c.fillText(t[i], cx, y); cx += c.measureText(t[i]).width + sp; } c.textAlign = "center";
  }
  function fit(c, t, font, max) { var s = +font.match(/(\d+)px/)[1]; do { c.font = font.replace(/\d+px/, s + "px"); s -= 2; } while (c.measureText(t).width > max && s > 16); }
  async function drawInvite() {
    var name = (guest && guest.name) || "friend"; if (drawnFor === name) return; drawnFor = name;
    var c = icv.getContext("2d"), W = 1080, H = 1440;
    try { await Promise.all(['150px "Pinyon Script"', '60px "Italiana"', '600 40px "Cormorant Garamond"', 'italic 500 40px "Cormorant Garamond"'].map(function (f) { return document.fonts.load(f); })); } catch (e) {}
    var bg = c.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#a9b0ec"); bg.addColorStop(.34, "#d8c6f0"); bg.addColorStop(.68, "#f7d6e2"); bg.addColorStop(1, "#fde8d6"); c.fillStyle = bg; c.fillRect(0, 0, W, H);
    var sun = c.createRadialGradient(W / 2, 400, 0, W / 2, 400, 560); sun.addColorStop(0, "rgba(255,246,214,.95)"); sun.addColorStop(.45, "rgba(255,230,196,.45)"); sun.addColorStop(1, "rgba(255,230,196,0)"); c.fillStyle = sun; c.fillRect(0, 0, W, H);
    var ah = 1390, aw = ah * 700 / 880;                    // the arch gets extra margin so no flower is clipped
    var svg = F.arch(ARCH.seed, ARCH.w, ARCH.h, { vb: "-130 -110 700 880", w: aw, h: ah });
    var im = await img(URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" })));
    c.drawImage(im, (W - aw) / 2, H - ah + 20, aw, ah);
    c.textBaseline = "alphabetic"; c.textAlign = "center";
    c.fillStyle = "#6b4a82"; fit(c, "Dear " + name + ",", "italic 500 52px 'Cormorant Garamond'", 380); c.fillText("Dear " + name + ",", W / 2, 478);
    c.fillStyle = "#6a3aa6"; c.font = "600 25px 'Cormorant Garamond'";
    spaced(c, "YOU ARE INVITED TO", W / 2, 540, 6); spaced(c, "THE WEDDING OF", W / 2, 578, 6);
    c.fillStyle = "#43206e"; c.font = "400 180px 'Pinyon Script'"; c.fillText("Rutu", W / 2, 744);
    c.fillStyle = "#e3699a"; c.font = "400 90px 'Pinyon Script'"; c.fillText("&", W / 2, 822);
    c.fillStyle = "#43206e"; c.font = "400 180px 'Pinyon Script'"; c.fillText("Malav", W / 2, 972);
    c.fillStyle = "#3a1a4e"; c.font = "400 48px 'Italiana'"; spaced(c, "18 FEBRUARY 2027", W / 2, 1060, 6);
    c.fillStyle = "#6b4a82"; c.font = "600 22px 'Cormorant Garamond'"; spaced(c, "VENUE · CITY — TO BE ANNOUNCED", W / 2, 1108, 5);
    c.fillStyle = "#8a6aa8"; c.font = "italic 500 28px 'Cormorant Garamond'"; c.fillText("rutuwedsmalav.com", W / 2, 1340);
  }
  function openInvite() { modal.hidden = false; body.style.overflow = "hidden"; drawInvite(); }
  function closeInvite() { modal.hidden = true; body.style.overflow = ""; }
  $("#inviteBtn").onclick = openInvite; $("#inviteX").onclick = closeInvite; modal.onclick = function (e) { if (e.target === modal) closeInvite(); };
  $("#saveInv").onclick = async function () { await drawInvite(); icv.toBlob(function (b) { download(b, "Rutu-and-Malav-invite-" + (((guest && guest.name) || "guest").replace(/\W+/g, "-").toLowerCase()) + ".jpg"); }, "image/jpeg", .92); };
  addEventListener("keydown", function (e) { if (e.key === "Escape") { closeInvite(); lb.hidden = true; } });

  /* boot: a returning guest in this tab skips the gate */
  if (guest && guest.name) openGate(true); else setTimeout(function () { nameIn.focus({ preventScroll: true }); }, 900);
  personalise();

  /* the little note */
  $("#chip").onclick = function () { this.classList.add("gone"); };
})();
