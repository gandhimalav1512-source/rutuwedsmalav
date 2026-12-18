/* Flora: a small botanical illustration engine. Every flower on the sample site is drawn here,
   in code, as SVG, so it is sharp on any screen and never needs an image file.
   Palettes come from the reference pictures: iris & lupine garden, wildflower meadow, rose dome, mixed bouquet. */
(function () {
  var TAU = Math.PI * 2, RAD = Math.PI / 180;

  /* ---------- palettes: [deep, mid, light] ---------- */
  var PAL = {
    iris:     ["#43206e", "#6a3aa6", "#9a78d4"],   // purple iris
    lavender: ["#6d5fb8", "#9a8ce0", "#cbc3f5"],   // pale iris / aster
    peri:     ["#4a5fc0", "#7d92e4", "#b7c3f6"],   // periwinkle / delphinium
    pink:     ["#c0306a", "#e3699a", "#f8adc8"],   // fireweed / lupine pink
    rose:     ["#d96a8a", "#f0a2b8", "#fbd3dd"],   // blush roses
    red:      ["#8c1025", "#c21a38", "#e5566c"],   // red roses
    white:    ["#d9d0c0", "#f6efe3", "#ffffff"],   // white roses / yarrow
    yellow:   ["#d99a10", "#f4c430", "#ffe680"],   // daisies / lupine
    plum:     ["#5a1432", "#8c2556", "#bd5486"],   // burgundy chrysanthemum
    leaf:     ["#2a5a38", "#4c7a49", "#86a96c"]    // foliage
  };

  /* ---------- tiny helpers ---------- */
  function mulberry(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0; var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  var R = mulberry(1);
  var rr = function (a, b) { return a + R() * (b - a); };
  var pick = function (a) { return a[Math.floor(R() * a.length)]; };
  var f1 = function (n) { return Math.round(n * 10) / 10; };

  function hex2rgb(h) { var n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  function shade(h, k) {                       // k<0 darker, k>0 lighter
    var c = hex2rgb(h), o = c.map(function (v) { v = k > 0 ? v + (255 - v) * k : v * (1 + k); return Math.max(0, Math.min(255, Math.round(v))); });
    return "#" + o.map(function (v) { return ("0" + v.toString(16)).slice(-2); }).join("");
  }
  function jit(h, a) { return shade(h, rr(-a, a)); }
  function grp(tf, inner) { return '<g transform="' + tf + '">' + inner + "</g>"; }
  function at(x, y, rot, s, inner) { return grp("translate(" + f1(x) + " " + f1(y) + ") rotate(" + f1(rot || 0) + ") scale(" + (s || 1) + ")", inner); }

  /* ---------- flowers (origin = centre or base, nominal size ~ 100 units) ---------- */
  function rose(cols, rot) {
    var d = cols[0], m = cols[1], l = cols[2], g = "";
    function petal(sc, a, fill) {
      return '<path transform="rotate(' + f1(a) + ") scale(" + sc + ')" d="M0 0C-27-5-38-33-13-46C-4-51 4-51 13-46C38-33 27-5 0 0Z" fill="' + fill + '" stroke="' + shade(fill, -0.38) + '" stroke-width="1" stroke-opacity=".45"/>';
    }
    var a0 = rr(0, 72), i;
    for (i = 0; i < 6; i++) g += petal(1, a0 + i * 60 + rr(-6, 6), jit(l, 0.04));
    for (i = 0; i < 5; i++) g += petal(0.78, a0 + 30 + i * 72 + rr(-8, 8), jit(m, 0.05));
    for (i = 0; i < 5; i++) g += petal(0.55, a0 + i * 72 + rr(-8, 8), jit(shade(m, -0.1), 0.04));
    for (i = 0; i < 4; i++) g += petal(0.32, a0 + 20 + i * 90, shade(d, 0.05));
    g += '<path d="M-5 1A6 6 0 1 1 6 -1A4 4 0 1 1 -2 3A2 2 0 1 1 2 0" fill="none" stroke="' + shade(d, -0.3) + '" stroke-width="1.3" stroke-linecap="round"/>';
    g += '<ellipse cx="-14" cy="-26" rx="9" ry="4" transform="rotate(-35 -14 -26)" fill="#fff" opacity=".22"/>';
    return '<g transform="rotate(' + f1(rot || 0) + ')">' + g + "</g>";
  }

  function iris(cols, rot) {
    var d = cols[0], m = cols[1], l = cols[2], g = "", a;
    [-22, 0, 22].forEach(function (an) {          // standards: stand upright
      g += '<path transform="rotate(' + an + ')" d="M0 0C-16-6-22-38-5-64C-2-68 2-68 5-64C22-38 16-6 0 0Z" fill="' + l + '" stroke="' + shade(l, -0.3) + '" stroke-width="1" stroke-opacity=".5"/>' +
           '<path transform="rotate(' + an + ')" d="M0 -6L0 -52M-5 -10L-9 -44M5 -10L9 -44" stroke="' + m + '" stroke-width="1.1" opacity=".45" fill="none"/>';
    });
    [-46, 46, 0].forEach(function (an) {          // falls: long, narrow, drooping, ruffled edge
      g += '<g transform="rotate(' + an + ')">' +
        '<path d="M0 2C-20 8-32 38-25 66C-23 76-14 78-12 86C-8 92 8 92 12 86C14 78 23 76 25 66C32 38 20 8 0 2Z" fill="' + m + '" stroke="' + shade(m, -0.4) + '" stroke-width="1" stroke-opacity=".55"/>' +
        '<path d="M0 8L0 84M-7 12L-15 72M7 12L15 72M-13 18L-24 62M13 18L24 62" stroke="' + d + '" stroke-width="1.2" opacity=".55" fill="none"/>' +
        '<path d="M-4 4L-3.5 36Q0 41 3.5 36L4 4Z" fill="#f4c430" opacity=".95"/>' +
        '<path d="M-2.4 8L-2.4 32M0 6L0 36M2.4 8L2.4 32" stroke="#b97a08" stroke-width=".9" opacity=".7"/>' +
        "</g>";
    });
    g += '<circle r="4" fill="' + shade(d, -0.2) + '"/>';
    return '<g transform="rotate(' + f1(rot || 0) + ')">' + g + "</g>";
  }

  function daisy(o) {                              // yellow daisy / pink gerbera / lavender aster
    o = o || {}; var n = o.n || 13, len = o.len || 30, wid = o.wid || 6, g = "", i;
    var pc = o.petal || PAL.yellow, cc = o.centre || "#b8661a";
    var a0 = rr(0, 360);
    for (i = 0; i < n; i++) {
      var a = a0 + i * (360 / n), L = len * rr(0.92, 1.06);
      g += '<path transform="rotate(' + f1(a) + ')" d="M0 -7C' + (-wid) + " -12 " + (-wid * 0.9) + " " + (-L + 6) + " 0 " + (-L) + "C" + (wid * 0.9) + " " + (-L + 6) + " " + wid + " -12 0 -7Z" +
           '" fill="' + jit(pc[1], 0.05) + '" stroke="' + pc[0] + '" stroke-width=".8" stroke-opacity=".5"/>';
    }
    g += '<circle r="' + (o.cr || 8) + '" fill="' + cc + '"/><circle r="' + ((o.cr || 8) * 0.55) + '" fill="' + shade(cc, -0.3) + '"/>';
    for (i = 0; i < 9; i++) { var q = i * 40 + a0; g += '<circle cx="' + f1(Math.cos(q * RAD) * (o.cr || 8) * 0.75) + '" cy="' + f1(Math.sin(q * RAD) * (o.cr || 8) * 0.75) + '" r="1.2" fill="' + shade(cc, 0.35) + '"/>'; }
    return g;
  }

  function yarrow(rot) {                           // flat cluster of tiny white florets
    var g = "", i;
    for (i = 0; i < 22; i++) {
      var a = rr(0, TAU), d = Math.sqrt(R()) * 24;
      g += '<circle cx="' + f1(Math.cos(a) * d) + '" cy="' + f1(Math.sin(a) * d * 0.7) + '" r="' + f1(rr(3.6, 5.6)) + '" fill="' + pick(["#fff", "#fbf7ee", "#f3ecdc"]) + '" stroke="#d8cfbe" stroke-width=".6"/>' +
           '<circle cx="' + f1(Math.cos(a) * d) + '" cy="' + f1(Math.sin(a) * d * 0.7) + '" r="1.3" fill="#e8d98a"/>';
    }
    return '<g transform="rotate(' + f1(rot || 0) + ')">' + g + "</g>";
  }

  function blossom5(cols, r) {                     // tiny five-petal flower (wreaths, borders)
    var g = "", i;
    for (i = 0; i < 5; i++) g += '<ellipse cx="0" cy="' + -r * 0.62 + '" rx="' + r * 0.46 + '" ry="' + r * 0.62 + '" transform="rotate(' + i * 72 + ')" fill="' + cols[1] + '" stroke="' + cols[0] + '" stroke-width=".6" stroke-opacity=".6"/>';
    return g + '<circle r="' + r * 0.22 + '" fill="#f4c430"/>';
  }

  function leaf(len, col, rot) {
    col = col || pick(PAL.leaf);
    return '<g transform="rotate(' + f1(rot || 0) + ')"><path d="M0 0C' + f1(-len * 0.34) + " " + f1(-len * 0.22) + " " + f1(-len * 0.3) + " " + f1(-len * 0.72) + " 0 " + -len + "C" + f1(len * 0.3) + " " + f1(-len * 0.72) + " " + f1(len * 0.34) + " " + f1(-len * 0.22) + ' 0 0Z" fill="' + col + '" stroke="' + shade(col, -0.35) + '" stroke-width=".8" stroke-opacity=".5"/><path d="M0 -2L0 ' + f1(-len * 0.9) + '" stroke="' + shade(col, 0.3) + '" stroke-width="1" opacity=".6"/></g>';
  }

  function fern(len, bend, col) {                  // curved frond with paired leaflets
    col = col || pick(PAL.leaf);
    var cx = bend * len, cy = -len * 0.55, ex = bend * len * 0.5, ey = -len;
    var g = '<path d="M0 0Q' + f1(cx) + " " + f1(cy) + " " + f1(ex) + " " + f1(ey) + '" stroke="' + shade(col, -0.2) + '" stroke-width="1.6" fill="none"/>', i, n = 17;
    for (i = 2; i <= n; i++) {
      var t = i / (n + 1), mt = 1 - t;
      var x = mt * mt * 0 + 2 * mt * t * cx + t * t * ex, y = 2 * mt * t * cy + t * t * ey;
      var tx = 2 * mt * cx + 2 * t * (ex - cx), ty = 2 * mt * cy + 2 * t * (ey - cy);
      var ang = Math.atan2(ty, tx) * 180 / Math.PI, L = len * (0.2 - 0.15 * t);
      [-1, 1].forEach(function (sd) {
        g += '<ellipse cx="' + f1(L * 0.5) + '" cy="0" rx="' + f1(L * 0.5) + '" ry="' + f1(L * 0.17) + '" transform="translate(' + f1(x) + " " + f1(y) + ") rotate(" + f1(ang + sd * 62) + ')" fill="' + jit(col, 0.12) + '" opacity=".95"/>';
      });
    }
    return g;
  }

  function sprig(len, depth, o) {                  // baby's breath
    o = o || {}; var segs = [], dots = [];
    (function br(x, y, a, l, d) {
      var x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l;
      segs.push("M" + f1(x) + " " + f1(y) + "L" + f1(x2) + " " + f1(y2));
      if (d <= 0) {
        for (var k = 0; k < 3; k++) dots.push('<circle cx="' + f1(x2 + rr(-3, 3)) + '" cy="' + f1(y2 + rr(-3, 3)) + '" r="' + f1(rr(1.5, 2.7)) + '" fill="#fff" stroke="#e7dfd0" stroke-width=".4"/>');
        return;
      }
      var kids = R() < 0.5 ? 2 : 3;
      for (var k2 = 0; k2 < kids; k2++) br(x2, y2, a + rr(-0.75, 0.75), l * 0.64, d - 1);
    })(0, 0, -Math.PI / 2 + rr(-0.2, 0.2), len * 0.4, depth || 3);
    return '<path d="' + segs.join("") + '" stroke="#7d9a6a" stroke-width=".9" fill="none" opacity=".85"/>' + dots.join("");
  }

  function spike(h, cols, o) {                     // lupine / delphinium / fireweed spike, base at origin, grows up
    o = o || {};
    var n = o.n || Math.max(10, Math.round(h / 8)), t0 = o.start == null ? 0.26 : o.start, sz = o.sz || 1, g = "", i, k;
    var sx = rr(-6, 6);
    g += '<path d="M0 0Q' + f1(sx) + " " + f1(-h * 0.5) + " " + f1(sx * 0.4) + " " + f1(-h) + '" stroke="#4a7446" stroke-width="2.4" fill="none"/>';
    for (i = 0; i < n; i++) {
      var t = t0 + (1 - t0) * (i / (n - 1)), y = -h * t, w = 1 - 0.68 * ((t - t0) / (1 - t0));
      var x = sx * t * 0.8;
      for (k = 0; k < 3; k++) {
        var px = x + rr(-5, 5) * w * sz, py = y + rr(-3, 3), a = rr(-80, 80), s = (o.big ? 1.25 : 1) * w * sz * rr(0.8, 1.15);
        var c = pick(cols);
        g += '<path transform="translate(' + f1(px) + " " + f1(py) + ") rotate(" + f1(a) + ") scale(" + f1(s) + ')" d="M0 0C-5-3-7-11 0-14C7-11 5-3 0 0Z" fill="' + jit(c, 0.1) + '" stroke="' + shade(c, -0.3) + '" stroke-width=".7" stroke-opacity=".5"/>';
      }
    }
    // tip buds
    for (k = 0; k < 4; k++) g += '<ellipse cx="' + f1(sx * 0.4 + rr(-1.5, 1.5)) + '" cy="' + f1(-h + k * 5) + '" rx="' + f1(2.6 - k * 0.4) + '" ry="' + f1(3.4 - k * 0.5) + '" fill="' + shade(cols[1], 0.25) + '"/>';
    // basal leaves (palmate)
    if (!o.noLeaves) for (k = -2; k <= 2; k++) g += leaf(26 * sz, null, k * 24 + rr(-6, 6)).replace("<g ", '<g transform-origin="0 0" ');
    return g;
  }

  /* ---------- compositions ---------- */
  var FLOWER_SETS = [PAL.rose, PAL.rose, PAL.red, PAL.white, PAL.pink, PAL.rose, PAL.white];

  // a floral arch, as a self-contained SVG string
  function arch(seed, W, H, o) {
    o = o || {}; R = mulberry(seed || 7); W = W || 600; H = H || 780;
    var Rr = W / 2, Lh = H - Rr, L = 2 * Lh + Math.PI * Rr, body = "", T = W * 0.15;
    function pt(u) {
      var s = u * L, th;
      if (s < Lh) return { x: 0, y: H - s, nx: -1, ny: 0 };
      if (s < Lh + Math.PI * Rr) { th = (s - Lh) / Rr; return { x: Rr - Rr * Math.cos(th), y: Rr - Rr * Math.sin(th), nx: -Math.cos(th), ny: -Math.sin(th) }; }
      return { x: W, y: Rr + (s - Lh - Math.PI * Rr), nx: 1, ny: 0 };
    }
    var out = function (p) { return Math.atan2(p.nx, -p.ny) / RAD; };
    var layer = { foliage: "", spikes: "", gyp: "", big: "", mid: "", small: "" }, i, u, p, off;

    for (i = 0; i < 52; i++) {                               // foliage
      u = (i + R() * 0.8) / 52; p = pt(u); off = rr(-0.5, 0.45) * T;
      var ang = out(p) + rr(-55, 55);
      layer.foliage += at(p.x + p.nx * off, p.y + p.ny * off, ang, 1, R() < 0.55 ? fern(rr(80, 130), rr(-0.3, 0.3)) : leaf(rr(46, 74)));
    }
    var sp = [PAL.pink, PAL.iris, PAL.yellow, PAL.red, PAL.peri, PAL.pink];
    for (i = 0; i < 14; i++) {                               // spikes standing beside the legs, tallest near the arch
      var side = i % 2 ? 1 : -1, bx = (side < 0 ? -1 : 1) * rr(0, 1) * T * 1.6 + (side < 0 ? 0 : W), c = sp[i % sp.length];
      var hgt = rr(150, 300) * (o.tall || 1);
      layer.spikes += at(bx + (side < 0 ? rr(-10, 34) : rr(-34, 10)), H + 6, rr(-5, 5) + (side < 0 ? -3 : 3), rr(0.9, 1.15), spike(hgt, c, { sz: 1.3, big: true }));
    }
    for (i = 0; i < 38; i++) {                               // baby's breath
      u = R(); p = pt(u); off = rr(-0.55, 0.65) * T;
      layer.gyp += at(p.x + p.nx * off, p.y + p.ny * off, out(p) + rr(-70, 70), 1, sprig(rr(54, 96), 3));
    }
    var bigSlots = [0.07, 0.17, 0.33, 0.5, 0.67, 0.83, 0.93, 0.42, 0.58];                // irises at the corners & crown
    bigSlots.forEach(function (uu, k) {
      p = pt(uu); off = rr(-0.25, 0.3) * T;
      var cols = [PAL.iris, PAL.lavender, PAL.peri, PAL.iris, PAL.lavender][k % 5];
      layer.big += at(p.x + p.nx * off, p.y + p.ny * off, out(p) + rr(-18, 18), rr(0.62, 0.82), iris(cols, 0));
    });
    for (i = 0; i < 40; i++) {                               // roses
      u = (i + R() * 0.9) / 40; p = pt(u); off = rr(-0.6, 0.6) * T * (0.7 + 0.5 * Math.sin(u * Math.PI));
      layer.mid += at(p.x + p.nx * off, p.y + p.ny * off, rr(0, 360), rr(0.3, 0.52), rose(pick(FLOWER_SETS)));
    }
    for (i = 0; i < 16; i++) {                               // daisies, yarrow & asters
      u = R(); p = pt(u); off = rr(-0.7, 0.7) * T;
      var kind = R();
      layer.small += at(p.x + p.nx * off, p.y + p.ny * off, rr(0, 360), rr(0.5, 0.78),
        kind < 0.5 ? daisy({ n: 13, petal: PAL.yellow }) : kind < 0.75 ? yarrow(0) : daisy({ n: 22, len: 24, wid: 3, petal: PAL.lavender, centre: "#e0b838", cr: 5 }));
    }
    body = layer.foliage + layer.spikes + layer.gyp + layer.big + layer.mid + layer.small;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + (o.vb || ("-95 -45 " + (W + 190) + " " + (H + 70))) + '" width="' + (o.w || (W + 190)) + '" height="' + (o.h || (H + 70)) + '" preserveAspectRatio="xMidYMax meet">' + body + "</svg>";
  }

  // a domed bouquet of mixed blooms in a box (inspired by the rose dome and the hat-box bouquet)
  function bouquet(seed, kind, W, H) {
    R = mulberry(seed || 3); W = W || 400; H = H || 300; kind = kind || "mix";
    var cx = W / 2, cy = H * 0.5, rx = W * 0.4, ry = H * 0.42, items = [], i, g = "", sc = W / 400;
    var set = {
      rose:  [[PAL.rose, 5], [PAL.red, 3], [PAL.white, 4], [PAL.pink, 3]],
      mix:   [[PAL.pink, 5], [PAL.rose, 4], [PAL.plum, 2], [PAL.lavender, 3], [PAL.red, 2]],
      wild:  [[PAL.pink, 3], [PAL.yellow, 4], [PAL.white, 3], [PAL.peri, 3]],
      iris:  [[PAL.iris, 5], [PAL.lavender, 4], [PAL.peri, 3]]
    }[kind] || [];
    var bag = []; set.forEach(function (s) { for (var k = 0; k < s[1]; k++) bag.push(s[0]); });
    // the vessel: a rose-gold box for roses, a blush hat-box for the mixed bouquet
    var vy = cy + ry * 0.5, vw = rx * 0.74, vh = H * 0.2;
    if (kind === "rose") g += '<defs><linearGradient id="cu' + seed + '" x1="0" x2="1"><stop offset="0" stop-color="#b87a5f"/><stop offset=".45" stop-color="#e3a98c"/><stop offset="1" stop-color="#b57558"/></linearGradient></defs><rect x="' + f1(cx - vw) + '" y="' + f1(vy) + '" width="' + f1(vw * 2) + '" height="' + f1(vh) + '" rx="4" fill="url(#cu' + seed + ')"/>';
    else if (kind === "mix") g += '<ellipse cx="' + cx + '" cy="' + f1(vy + vh) + '" rx="' + f1(vw) + '" ry="' + f1(vh * 0.28) + '" fill="#e9b7bf"/><rect x="' + f1(cx - vw) + '" y="' + f1(vy) + '" width="' + f1(vw * 2) + '" height="' + f1(vh) + '" fill="#f4cdd3"/><ellipse cx="' + cx + '" cy="' + f1(vy) + '" rx="' + f1(vw) + '" ry="' + f1(vh * 0.28) + '" fill="#fbdfe3"/>';
    for (i = 0; i < 7; i++) g += at(cx + rr(-rx, rx) * 0.95, cy + ry * 0.45, rr(-115, 115), 1, fern(rr(70, 120), rr(-0.35, 0.35)));
    for (i = 0; i < 22; i++) g += at(cx + rr(-rx, rx) * 0.95, cy + rr(-ry * 0.9, ry * 0.3), rr(-90, 90), 1, sprig(rr(40, 70), 3));
    var n = kind === "rose" ? 96 : 78;
    for (i = 0; i < n; i++) {
      var a = rr(Math.PI, TAU), d = Math.pow(R(), 0.55);
      var x = cx + Math.cos(a) * rx * d * 1.02, y = cy + Math.sin(a) * ry * d * 1.05 + ry * 0.22 * (1 - d) * R();
      items.push({ x: x, y: y, s: rr(0.3, 0.5) * sc, c: pick(bag) });
    }
    items.sort(function (a, b) { return a.y - b.y; });
    items.forEach(function (it) {
      var r = R();
      if (kind === "wild") g += at(it.x, it.y, rr(0, 360), it.s * 1.5, r < 0.4 ? daisy({ n: 13, petal: PAL.yellow }) : r < 0.7 ? yarrow(0) : blossom5(it.c, 20));
      else if (kind === "iris" && r < 0.45) g += at(it.x, it.y, rr(-25, 25), it.s * 1.1, iris(it.c, 0));
      else if (kind === "mix" && r < 0.16) g += at(it.x, it.y, 0, it.s * 1.35, daisy({ n: 24, len: 26, wid: 3.4, petal: PAL.lavender, centre: "#e8b73a", cr: 5 }));
      else if (kind === "mix" && r < 0.28) g += at(it.x, it.y, 0, it.s * 1.5, daisy({ n: 16, len: 32, wid: 7, petal: PAL.pink, centre: "#3b1230", cr: 8 }));
      else g += at(it.x, it.y, rr(0, 360), it.s * 1.12, rose(it.c));
    });
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="xMidYMid meet">' + g + "</svg>";
  }

  // a meadow strip in depth rows. Returns { far, mid, near, near2 } as SVG fragments (viewBox 1600 x 700)
  function meadow(seed) {
    R = mulberry(seed || 11); var out = { far: "", mid: "", near: "", near2: "" }, i, x;
    function plant(x, y, rot, s, inner) { return '<g transform="translate(' + f1(x) + " " + f1(y) + ") rotate(" + f1(rot) + ") scale(" + f1(s) + ')">' + inner + "</g>"; }
    // far row: small cool lupines in blues & lilac
    for (i = 0; i < 60; i++) {
      x = rr(-20, 1620);
      out.far += plant(x, 700, rr(-5, 5), rr(0.5, 0.75), spike(rr(120, 200), pick([PAL.peri, PAL.lavender, PAL.iris, PAL.pink]), { sz: 0.9, noLeaves: true }));
    }
    // mid row: fireweed pink, yellow daisies, yarrow, ferns
    for (i = 0; i < 46; i++) {
      x = rr(-20, 1620); var r = R();
      if (r < 0.5) out.mid += plant(x, 710, rr(-6, 6), rr(0.8, 1.1), spike(rr(150, 270), pick([PAL.pink, PAL.pink, PAL.yellow, PAL.red]), { sz: 1.15, big: true }));
      else out.mid += plant(x, 710, rr(-8, 8), 1, '<path d="M0 0Q' + f1(rr(-8, 8)) + " -50 0 " + -rr(70, 130) + '" stroke="#4a7446" stroke-width="2.2" fill="none"/>' +
        at(0, -rr(70, 130), 0, rr(0.7, 1.1), r < 0.8 ? daisy({ n: 13, petal: PAL.yellow }) : yarrow(0)));
    }
    for (i = 0; i < 16; i++) out.mid += plant(rr(0, 1600), 720, rr(-20, 20), 1, fern(rr(90, 150), rr(-0.4, 0.4)));
    // near row: big irises & roses on stems, tall lupines, broad leaves (alternate plants go to the second layer)
    for (i = 0; i < 18; i++) {
      x = rr(-10, 1610); var rj = R(), stem = rr(90, 190), t = i % 2 ? "near2" : "near";
      var head = rj < 0.55 ? iris(pick([PAL.iris, PAL.iris, PAL.lavender, PAL.peri]), 0) : rose(pick(FLOWER_SETS));
      out[t] += plant(x, 740, rr(-5, 5), rr(0.9, 1.3), '<path d="M0 0Q' + f1(rr(-10, 10)) + ' -80 0 ' + -stem + '" stroke="#3d6a3f" stroke-width="3.4" fill="none"/>' + leaf(rr(70, 110), null, -30) + at(0, -stem, rr(-10, 10), rr(0.8, 1.15), head));
    }
    for (i = 0; i < 10; i++) out[i % 2 ? "near2" : "near"] += plant(rr(0, 1600), 760, rr(-4, 4), rr(1.0, 1.4), spike(rr(200, 330), pick([PAL.iris, PAL.pink, PAL.peri, PAL.yellow]), { sz: 1.4, big: true }));
    for (i = 0; i < 24; i++) out[i % 2 ? "near2" : "near"] += plant(rr(0, 1600), 770, rr(-40, 40), 1.1, leaf(rr(90, 150)));
    return out;
  }

  // a ring of little blossoms (for the countdown wreaths)
  function wreath(r, n, seed) {
    R = mulberry(seed || 5); var g = "", i;
    var sets = [PAL.pink, PAL.lavender, PAL.white, PAL.rose, PAL.yellow];
    for (i = 0; i < n; i++) {
      var a = i / n * TAU - Math.PI / 2;
      g += at(Math.cos(a) * r, Math.sin(a) * r, 0, 1, leaf(11, pick(PAL.leaf), a / RAD + 90 + rr(-20, 20)));
    }
    for (i = 0; i < n; i++) {
      var b = (i + 0.5) / n * TAU - Math.PI / 2;
      g += at(Math.cos(b) * r, Math.sin(b) * r, rr(0, 72), 1, blossom5(pick(sets), rr(5.5, 8)));
    }
    return g;
  }

  // a lush row of mixed flowers along a gentle wave, used as a section divider
  function divider(seed, W) {
    R = mulberry(seed || 9); W = W || 800; var g = "", n = Math.round(W / 30), i;
    for (i = 0; i < n; i++) {
      var x = (i + R()) / n * W, y = 38 + Math.sin(i * 0.7) * 6;
      g += at(x, y, rr(-35, 35), 1, leaf(rr(20, 34), null, rr(-80, 80)));
    }
    for (i = 0; i < Math.round(n / 2); i++) g += at((i + R()) / (n / 2) * W, 36 + Math.sin(i * 1.4) * 6, rr(-60, 60), 1, sprig(rr(22, 36), 2));
    for (i = 0; i < n; i++) {
      var x2 = (i + R() * 0.8) / n * W, y2 = 38 + Math.sin(i * 0.7) * 6, r = R();
      g += at(x2, y2 + rr(-4, 4), rr(0, 360), rr(0.26, 0.4), r < 0.55 ? rose(pick(FLOWER_SETS)) : r < 0.8 ? daisy({ n: 13, petal: pick([PAL.yellow, PAL.lavender, PAL.pink]) }) : iris(pick([PAL.iris, PAL.peri, PAL.lavender]), 0));
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' 76" preserveAspectRatio="xMidYMid meet" style="overflow:visible">' + g + "</svg>";
  }

  window.Flora = {
    PAL: PAL, rose: rose, iris: iris, daisy: daisy, yarrow: yarrow, spike: spike, sprig: sprig, fern: fern, leaf: leaf,
    blossom5: blossom5, arch: arch, bouquet: bouquet, meadow: meadow, wreath: wreath, divider: divider, at: at, mulberry: mulberry
  };
})();
