/* ==========================================================================
   epilogue.js (v151) - «ЭПИЛОГ · СЕРЁЖА И ТАЯ» (4-сценный 16-битный пиксель-арт монтаж)
   Сцена 1: На Lamborghini в закат · Серёжа и Тая (низкий клиновидный суперкар Lamborghini)
   Сцена 2: Вечер у океана · Пальмовый бульвар (за ручку, объятие и поцелуй под огнями)
   Сцена 3: Путешествия по миру · Серёжа и Тая (Средиземноморье на закате -> Тропический остров · 2-bone IK пробежка за ручку)
   Сцена 4: На яхте в открытом море · Разбег, прыжок со всплеском и плавание вдвоём -> «Через 60 лет · Наша дача»

   Инварианты:
     - Чистый Vanilla JS + HTML5 Canvas 2D (0 зависимостей, 0 эмодзи, 0 музыки/осцилляторов)
     - 0 вызовов чтения буфера канваса в JS (100% совместимость с LibreWolf RFP=true)
     - Целочисленный масштаб пиксельного буфера, imageSmoothingEnabled = false
     - Текст строго 1:1 в device pixels шрифтом MinecraftPixel (сетка кратна 8px)
     - API: window.Epilogue.start(onExit, opts), .stop(), .isOpen()
   ========================================================================== */
(function () {
  "use strict";

  var S = null; // runtime state while overlay is open

  var SCENES = [
    {
      id: "bridge",
      title: "На Lamborghini в закат · Серёжа и Тая",
      sub: "От «Звёздного» и Байкала — на Lamborghini в закат",
      dur: 10.4
    },
    {
      id: "boardwalk",
      title: "Вечер у океана · Пальмовый бульвар",
      sub: "Тысячи километров позади — весь мир впереди",
      dur: 10.6
    },
    {
      id: "resorts",
      title: "Путешествия по миру · Серёжа и Тая",
      subA: "Средиземноморский закат на террасе",
      subB: "Тропический остров · тёплый прибой вдвоём",
      dur: 11.2
    },
    {
      id: "yacht",
      title: "На яхте в открытом море · Прыжок и плавание",
      sub: "Бирюзовый океан, солнце и свобода",
      dur: 11.4
    }
  ];

  /* ------------------------------------------------------------------ *
   * Helpers, Math, Deterministic PRNG & Pixel Primitives
   * ------------------------------------------------------------------ */
  function fontFamily() {
    var f = "";
    try {
      f = getComputedStyle(document.documentElement).getPropertyValue("--font-pixel").trim();
    } catch (e) { f = ""; }
    return f || '"MinecraftPixel", monospace';
  }

  function mulberry32(a) {
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smoothstep(a, b, x) {
    var t = clamp((x - a) / Math.max(1e-6, b - a), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function snap8(px) { return Math.max(8, Math.round(px / 8) * 8); }

  function playFoley(name, vol) {
    try {
      if (typeof window.__playFoley === "function") {
        window.__playFoley(name, vol);
      }
    } catch (e) { /* ignore */ }
  }

  function playUiCue(cue, fallbackFoley, fallbackVol) {
    try {
      if (typeof window.__playUiCue === "function") {
        window.__playUiCue(cue);
        return;
      }
      if (typeof window.__playFoley === "function") {
        window.__playFoley(fallbackFoley || "type_click", fallbackVol == null ? 0.08 : fallbackVol);
      }
    } catch (e) { /* ignore */ }
  }

  function drawContactShadow(g, cx, footY, rx, ry, alpha) {
    var x0 = Math.round(cx), y0 = Math.round(footY);
    g.fillStyle = "rgba(18, 22, 40, " + (alpha || 0.30) + ")";
    g.fillRect(x0 - rx, y0 - 1, rx * 2, ry);
    if (rx > 6) {
      g.fillStyle = "rgba(18, 22, 40, " + ((alpha || 0.30) * 0.55).toFixed(2) + ")";
      g.fillRect(x0 - rx + 3, y0 - 2, (rx - 3) * 2, ry + 2);
    }
  }

  function hexToRgb(h) {
    h = h.replace("#", "");
    return [
      parseInt(h.substr(0, 2), 16),
      parseInt(h.substr(2, 2), 16),
      parseInt(h.substr(4, 2), 16)
    ];
  }

  function prepStops(hexStops) {
    var out = [];
    for (var i = 0; i < hexStops.length; i++) {
      out.push([hexStops[i][0], hexToRgb(hexStops[i][1])]);
    }
    return out;
  }

  function mixRgb(stops, t) {
    t = clamp(t, 0, 1);
    for (var i = 1; i < stops.length; i++) {
      if (t <= stops[i][0]) {
        var a = stops[i - 1], b = stops[i];
        var k = (t - a[0]) / Math.max(1e-6, b[0] - a[0]);
        return [
          Math.round(lerp(a[1][0], b[1][0], k)),
          Math.round(lerp(a[1][1], b[1][1], k)),
          Math.round(lerp(a[1][2], b[1][2], k))
        ];
      }
    }
    return stops[stops.length - 1][1];
  }

  var BAYER4 = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5]
  ];

  function interp(P, x) {
    if (x <= P[0][0]) return P[0][1];
    for (var i = 1; i < P.length; i++) {
      if (x <= P[i][0]) {
        var a = P[i - 1], b = P[i], d = b[0] - a[0];
        if (d <= 0) return b[1];
        return a[1] + (b[1] - a[1]) * (x - a[0]) / d;
      }
    }
    return P[P.length - 1][1];
  }

  function makeCanvas(w, h) {
    var c = document.createElement("canvas");
    c.width = Math.max(1, w | 0);
    c.height = Math.max(1, h | 0);
    var g = c.getContext("2d");
    g.imageSmoothingEnabled = false;
    return c;
  }

  function fillDitherBand(imgData, W, y0, y1, stops, levels) {
    var d = imgData.data;
    var span = Math.max(1, y1 - y0 - 1);
    for (var y = y0; y < y1; y++) {
      var t = (y - y0) / span;
      var v = t * levels;
      var q = Math.floor(v);
      var frac = v - q;
      var row = BAYER4[y & 3];
      for (var x = 0; x < W; x++) {
        var b = row[x & 3] / 16;
        var lv = (q + (frac > b ? 1 : 0)) / levels;
        var rgb = mixRgb(stops, lv);
        var idx = (y * W + x) * 4;
        d[idx] = rgb[0];
        d[idx + 1] = rgb[1];
        d[idx + 2] = rgb[2];
        d[idx + 3] = 255;
      }
    }
  }

  function disk(g, cx, cy, r, col) {
    g.fillStyle = col;
    for (var dy = -r; dy <= r; dy++) {
      var w = Math.floor(Math.sqrt((r + 0.45) * (r + 0.45) - dy * dy));
      g.fillRect(cx - w, cy + dy, w * 2 + 1, 1);
    }
  }

  function drawSunDisc(g, SX, SY, R, clipY, stops, glowRgb) {
    g.save();
    g.beginPath();
    g.rect(0, 0, g.canvas.width, clipY);
    g.clip();
    var halo = g.createRadialGradient(SX, SY, R * 0.4, SX, SY, R * 3.6);
    halo.addColorStop(0, "rgba(" + glowRgb + ",0.58)");
    halo.addColorStop(0.32, "rgba(" + glowRgb + ",0.28)");
    halo.addColorStop(1, "rgba(" + glowRgb + ",0)");
    g.fillStyle = halo;
    g.fillRect(0, 0, g.canvas.width, clipY);

    var yMin = Math.max(0, Math.floor(SY - R));
    var yMax = Math.min(clipY, Math.ceil(SY + R));
    for (var y = yMin; y < yMax; y++) {
      var dy = y - SY + 0.5;
      var hw = Math.sqrt(Math.max(0, R * R - dy * dy));
      if (hw < 0.5) continue;
      var x0 = Math.round(SX - hw), x1 = Math.round(SX + hw);
      for (var x = x0; x <= x1; x++) {
        if (x < 0 || x >= g.canvas.width) continue;
        var dist = Math.sqrt((x - SX) * (x - SX) + dy * dy) / Math.max(1, R);
        var sv = clamp(dist, 0, 1) * 6;
        var sq = Math.floor(sv);
        var sf = sv - sq;
        var sb = BAYER4[y & 3][x & 3] / 16;
        var cRgb = mixRgb(stops, (sq + (sf > sb ? 1 : 0)) / 6);
        g.fillStyle = "rgb(" + cRgb[0] + "," + cRgb[1] + "," + cRgb[2] + ")";
        g.fillRect(x, y, 1, 1);
      }
    }
    g.restore();
  }

  var HEART_BMP = [".XX.XX.", "XHXXXXX", "XXXXXXX", ".XXXXX.", "..XXX..", "...X..."];
  function pixelHeart(g, x, y, u, fill, hi, shade) {
    for (var r = 0; r < HEART_BMP.length; r++) {
      for (var c = 0; c < 7; c++) {
        var ch = HEART_BMP[r][c];
        if (ch === ".") continue;
        var col = fill;
        if (ch === "H" && hi) col = hi;
        else if (shade && ((r >= 3 && c >= 4) || (r === 2 && c === 6))) col = shade;
        g.fillStyle = col;
        g.fillRect(x + c * u, y + r * u, u, u);
      }
    }
  }

  function drawSparkleStar(g, x, y, r, col, coreCol) {
    g.fillStyle = col;
    g.fillRect(x - r, y, r * 2 + 1, 1);
    g.fillRect(x, y - r, 1, r * 2 + 1);
    if (r >= 3) {
      g.fillRect(x - 1, y - 1, 3, 3);
    }
    g.fillStyle = coreCol || "#ffffff";
    g.fillRect(x, y, 1, 1);
  }

  function glowSprite(size, rgb, a) {
    var c = makeCanvas(size, size), g = c.getContext("2d");
    var gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gr.addColorStop(0, "rgba(" + rgb + "," + a + ")");
    gr.addColorStop(0.38, "rgba(" + rgb + "," + (a * 0.42) + ")");
    gr.addColorStop(1, "rgba(" + rgb + ",0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, size, size);
    return c;
  }

  /* Compact 3x5 bitmap pixel font for tiny diegetic road & cafe signage (zero fillText!) */
  var MINI_FONT = {
    A: ["010", "101", "111", "101", "101"],
    B: ["110", "101", "110", "101", "110"],
    C: ["011", "100", "100", "100", "011"],
    D: ["110", "101", "101", "101", "110"],
    E: ["111", "100", "110", "100", "111"],
    F: ["111", "100", "110", "100", "100"],
    G: ["011", "100", "101", "101", "011"],
    H: ["101", "101", "111", "101", "101"],
    I: ["111", "010", "010", "010", "111"],
    J: ["001", "001", "001", "101", "010"],
    K: ["101", "101", "110", "101", "101"],
    L: ["100", "100", "100", "100", "111"],
    M: ["10001", "11011", "10101", "10001", "10001"],
    N: ["1001", "1101", "1011", "1001", "1001"],
    O: ["010", "101", "101", "101", "010"],
    P: ["110", "101", "110", "100", "100"],
    Q: ["010", "101", "101", "011", "001"],
    R: ["110", "101", "110", "101", "101"],
    S: ["011", "100", "010", "001", "110"],
    T: ["111", "010", "010", "010", "010"],
    U: ["101", "101", "101", "101", "010"],
    V: ["101", "101", "101", "101", "010"],
    W: ["10001", "10001", "10101", "11011", "10001"],
    X: ["101", "101", "010", "101", "101"],
    Y: ["101", "101", "010", "010", "010"],
    Z: ["111", "001", "010", "100", "111"],
    "0": ["010", "101", "101", "101", "010"],
    "1": ["010", "110", "010", "010", "111"],
    "2": ["110", "001", "010", "100", "111"],
    "+": ["000", "010", "111", "010", "000"],
    "-": ["000", "000", "111", "000", "000"],
    " ": ["000", "000", "000", "000", "000"]
  };

  function measureMiniText(str) {
    var w = 0;
    for (var i = 0; i < str.length; i++) {
      var gl = MINI_FONT[str[i]];
      w += (gl ? gl[0].length : 3) + (i + 1 < str.length ? 1 : 0);
    }
    return w;
  }

  function drawMiniText(g, str, x, y, col) {
    g.fillStyle = col;
    var cx = x;
    for (var i = 0; i < str.length; i++) {
      var gl = MINI_FONT[str[i]];
      var gw = gl ? gl[0].length : 3;
      if (gl) {
        for (var r = 0; r < 5; r++) {
          for (var c = 0; c < gw; c++) {
            if (gl[r][c] === "1") g.fillRect(cx + c, y + r, 1, 1);
          }
        }
      }
      cx += gw + 1;
    }
  }

  function drawCumulusBank(g, cx, cy, w, h, topCol, midCol, warmCol, rimCol, rnd) {
    var puffs = 4 + Math.floor(w / 14);
    var circles = [];
    for (var i = 0; i < puffs; i++) {
      var u = puffs > 1 ? i / (puffs - 1) : 0.5;
      var px = cx + (u - 0.5) * w;
      var arch = Math.sin(u * Math.PI);
      var pr = Math.max(4, Math.round(h * (0.42 + arch * 0.58) * (0.82 + rnd() * 0.32)));
      var py = cy - Math.round(arch * h * 0.42 + rnd() * 2);
      circles.push([Math.round(px), Math.round(py), pr]);
    }
    var minX = Math.floor(cx - w * 0.7 - h), maxX = Math.ceil(cx + w * 0.7 + h);
    var minY = Math.floor(cy - h * 1.5), maxY = Math.ceil(cy + 3);
    for (var y = minY; y <= maxY; y++) {
      if (y > cy + 1) continue;
      for (var x = minX; x <= maxX; x++) {
        var inside = false;
        for (var j = 0; j < circles.length; j++) {
          var dx = x - circles[j][0], dy = y - circles[j][1], rr = circles[j][2];
          if (dx * dx + dy * dy <= rr * rr) { inside = true; break; }
        }
        if (!inside) continue;
        var relY = (y - (cy - h * 1.05)) / Math.max(1, h * 1.15);
        var b = BAYER4[y & 3][x & 3] / 16;
        var col;
        if (y >= cy - 1) col = rimCol;
        else if (relY + (b - 0.5) * 0.16 > 0.74) col = warmCol;
        else if (relY + (b - 0.5) * 0.16 > 0.42) col = midCol;
        else col = topCol;
        g.fillStyle = col;
        g.fillRect(x, y, 1, 1);
      }
    }
  }

  function buildCloudLayer(H, seed, W, bandTop, bandBot, scale, pal) {
    var c = makeCanvas(W, Math.max(40, H)), g = c.getContext("2d");
    var rnd = mulberry32(seed);
    var x = 20;
    while (x < W - 34) {
      var cw = Math.round((32 + rnd() * 54) * scale);
      var ch = Math.round((9 + rnd() * 13) * scale);
      var cy = Math.round(bandTop + rnd() * Math.max(6, bandBot - bandTop));
      drawCumulusBank(g, x + cw * 0.5, cy, cw, ch, pal[0], pal[1], pal[2], pal[3], rnd);
      if (x + cw > W - 12) {
        drawCumulusBank(g, x + cw * 0.5 - W, cy, cw, ch, pal[0], pal[1], pal[2], pal[3], rnd);
      }
      x += cw + Math.round((24 + rnd() * 52) * scale);
    }
    return c;
  }

  function drawSwayingPalm(g, bx, by, h, lean, sway, frondLen, trunkCol, frondCol, hiCol, trunkHi) {
    var topX = bx, topY = by - h;
    for (var k = 0; k < h; k++) {
      var frac = k / Math.max(1, h);
      var curve = lean * k + Math.sin(frac * 2.1) * 2.0 * (lean >= 0 ? 1 : -1) + sway * frac * frac;
      var tx = Math.round(bx + curve);
      var tw = k < h * 0.25 ? 3 : (k < h * 0.65 ? 2 : 1);
      g.fillStyle = trunkCol;
      g.fillRect(tx, by - k, tw, 1);
      if (trunkHi && (k % 3 === 0)) {
        g.fillStyle = trunkHi;
        g.fillRect(tx, by - k, 1, 1);
      }
      if (k === h - 1) topX = tx;
    }
    // Coconuts
    g.fillStyle = "#4d2f24";
    g.fillRect(topX - 1, topY + 1, 2, 2);
    g.fillRect(topX + 1, topY + 1, 2, 2);

    var dirs = [
      [-1.0, -0.35], [1.0, -0.35],
      [-0.95, 0.16], [0.95, 0.16],
      [-0.60, 0.52], [0.60, 0.52],
      [-0.25, -0.78], [0.28, -0.74]
    ];
    for (var f = 0; f < dirs.length; f++) {
      var dx = dirs[f][0], dy = dirs[f][1];
      for (var j = 1; j <= frondLen; j++) {
        var fj = j / frondLen;
        var fx = Math.round(topX + dx * j + sway * fj * 0.55);
        var fy = Math.round(topY + dy * j + j * j * 0.082);
        g.fillStyle = (hiCol && dy < 0.05 && j <= Math.ceil(frondLen * 0.6)) ? hiCol : frondCol;
        g.fillRect(fx, fy, 1, 1);
        if (j < frondLen - 1) {
          g.fillStyle = frondCol;
          g.fillRect(fx, fy + 1, 1, 1);
          if (j > 2 && j % 2 === 0 && frondLen >= 10) {
            g.fillRect(fx, fy + 2, 1, 1);
          }
        }
      }
    }
    g.fillStyle = frondCol;
    g.fillRect(topX - 2, topY - 1, 5, 2);
  }

  function drawSeagull(g, gx, gy, t, ph, dir) {
    var x = Math.round(gx);
    var y = Math.round(gy + Math.sin(t * 2.7 + ph) * 2.0);
    var f = Math.floor(t * 6.4 + ph * 2.1) & 3;
    g.fillStyle = "#fff9f2";
    g.fillRect(x, y, 3, 1);
    g.fillStyle = "#c8d4e6";
    if (f === 0) {
      g.fillRect(x - 2, y - 2, 2, 1);
      g.fillRect(x + 3, y - 2, 2, 1);
      g.fillStyle = "#fff9f2";
      g.fillRect(x - 1, y - 1, 1, 1);
      g.fillRect(x + 3, y - 1, 1, 1);
    } else if (f === 1) {
      g.fillRect(x - 2, y - 1, 2, 1);
      g.fillRect(x + 3, y - 1, 2, 1);
    } else if (f === 2) {
      g.fillRect(x - 2, y, 2, 1);
      g.fillRect(x + 3, y, 2, 1);
    } else {
      g.fillRect(x - 2, y + 1, 2, 1);
      g.fillRect(x + 3, y + 1, 2, 1);
    }
    if (dir > 0) {
      g.fillStyle = "#ffba66";
      g.fillRect(x + 3, y, 1, 1);
    }
  }

  /* ------------------------------------------------------------------ *
   * Canonical 16-bit Pixel Seryozha & Taya Character Renderers
   * Origin (cx, footY): center-bottom of feet (height ~25..28 art px)
   * ------------------------------------------------------------------ */
  var PAL_SERYOZHA = {
    hairOut: "#3b2416",
    hairMid: "#66432b",
    hairHi: "#996b47",
    hairGold: "#ba8960",
    skin: "#f6c8a2",
    skinSh: "#d99d78",
    skinHi: "#ffe2c6",
    eye: "#4e7ca3",
    eyeDark: "#243b52",
    polo: "#151720",
    poloHi: "#282c3b",
    poloSh: "#0c0d13",
    buckle: "#d2daea",
    pants: "#171923",
    pantsHi: "#2b3042",
    pantsSh: "#0e1017",
    swim: "#171924",
    swimTrim: "#f2be4b",
    shoe: "#eef2f8",
    shoeSh: "#929ab0"
  };

  var PAL_TAYA = {
    hairOut: "#664b31",
    hairMid: "#8f6e4a",
    hairHi: "#b8956c",
    hairGold: "#d6b58a",
    skin: "#fbd4b6",
    skinSh: "#dfa584",
    skinHi: "#ffead8",
    eye: "#6e4e32",
    lash: "#211619",
    sweater: "#1d243b",
    sweaterHi: "#303d61",
    sweaterSh: "#121728",
    teeHem: "#f2f5fa",
    pendant: "#f2c957",
    jeans: "#8cb0d6",
    jeansHi: "#b2d0f0",
    jeansSh: "#6386ad",
    boot: "#9c7248",
    bootHi: "#ba8d5e",
    bootSh: "#6e4e2e",
    swim: "#1f355e",
    swimHi: "#3a5f9e",
    swimTrim: "#ffd266"
  };

  function drawSeryozhaCurlsSide(g, x, y, dir, p, sunsetRim) {
    // Voluminous fluffy curly medium-brown hair overhanging forehead (no mullet nape tail!)
    g.fillStyle = p.hairOut;
    g.fillRect(x - 4, y - 27, 9, 3);
    g.fillRect(x - 3, y - 28, 2, 1);
    g.fillRect(x + 1, y - 28, 2, 1);
    g.fillStyle = p.hairMid;
    g.fillRect(x - 5, y - 26, 10, 3);
    // Back-of-head curly clusters (cleanly tapered at neck!)
    var backX = dir > 0 ? x - 5 : x + 2;
    g.fillStyle = p.hairOut;
    g.fillRect(backX, y - 24, 3, 4);
    g.fillStyle = p.hairMid;
    g.fillRect(backX + (dir > 0 ? 1 : 0), y - 24, 2, 3);
    // Fluffy curly bangs overhanging forehead
    var frontX = dir > 0 ? x + 1 : x - 4;
    g.fillStyle = p.hairOut;
    g.fillRect(frontX, y - 25, 4, 2);
    g.fillStyle = p.hairMid;
    g.fillRect(frontX + (dir > 0 ? 1 : 0), y - 24, 3, 2);
    // Individual ringlet curl highlights for unmistakable curly texture
    g.fillStyle = p.hairHi;
    g.fillRect(x - 3, y - 27, 2, 1);
    g.fillRect(x + 1, y - 27, 2, 1);
    g.fillRect(x - 1, y - 25, 2, 1);
    g.fillRect(backX + 1, y - 23, 1, 2);
    g.fillRect(frontX + 1, y - 24, 2, 1);
    g.fillStyle = p.hairGold;
    g.fillRect(x - 2, y - 27, 1, 1);
    g.fillRect(x + 2, y - 26, 1, 1);
    if (sunsetRim) {
      g.fillStyle = sunsetRim;
      g.fillRect(x + (dir > 0 ? 4 : -4), y - 26, 1, 2);
    }
  }

  function drawTayaHairSide(g, x, y, dir, p, hairSway, sunsetRim) {
    // Shoulder-length straight/softly-wavy light-brown / dirty-blonde hair (reaches shoulders y-16!)
    g.fillStyle = p.hairOut;
    g.fillRect(x - 4, y - 26, 8, 2);
    g.fillStyle = p.hairMid;
    g.fillRect(x - 4, y - 25, 8, 2);
    // Soft shoulder-length back & side bob curtain (stops cleanly at shoulder y-16)
    var backX = dir > 0 ? x - 5 : x + 1;
    g.fillStyle = p.hairOut;
    g.fillRect(backX, y - 24, 4, 8);
    g.fillStyle = p.hairMid;
    g.fillRect(backX + (dir > 0 ? 1 : 0), y - 24, 3, 7);
    // Gentle shoulder-tip wave
    var tipX = backX + (hairSway > 0 ? (dir > 0 ? -1 : 1) : 0);
    g.fillStyle = p.hairMid;
    g.fillRect(tipX, y - 18, 4, 2);
    g.fillStyle = p.hairHi;
    g.fillRect(backX + 1, y - 24, 2, 6);
    g.fillRect(tipX + 1, y - 17, 2, 1);
    g.fillRect(x - 2, y - 26, 4, 1);
    g.fillStyle = p.hairGold;
    g.fillRect(x - 1, y - 25, 3, 1);
    g.fillRect(backX + 2, y - 22, 1, 4);
    // Soft face-framing dirty-blonde side strand to collarbone
    var strandX = dir > 0 ? x : x - 1;
    g.fillStyle = p.hairMid;
    g.fillRect(strandX, y - 23, 1, 6);
    g.fillStyle = p.hairHi;
    g.fillRect(strandX, y - 22, 1, 3);
    if (sunsetRim) {
      g.fillStyle = sunsetRim;
      g.fillRect(x + (dir > 0 ? 3 : -4), y - 25, 1, 2);
    }
  }

  function drawSeryozhaSide(g, cx, fy, dir, phase, opts) {
    opts = opts || {};
    var p = PAL_SERYOZHA;
    var swim = !!opts.swimwear;
    var barefoot = !!opts.barefoot || swim;
    var moving = !!opts.moving;
    var running = !!opts.running;
    var bob = moving ? (Math.abs(Math.sin(phase)) > 0.55 ? -1 : 0) : 0;
    var stride = moving ? Math.round(Math.sin(phase) * (running ? 3.2 : 2.3)) : 0;
    var armSwing = opts.holdHand ? 0 : (moving ? Math.round(Math.sin(phase + Math.PI) * (running ? 2.6 : 1.8)) : 0);
    var x = Math.round(cx), y = Math.round(fy) + bob;

    // Ground contact shadow (0px gap)
    if (!opts.noShadow) {
      g.fillStyle = "rgba(18,22,40,0.28)";
      g.fillRect(x - 5, Math.round(fy) - 1, 11, 2);
    }

    // Back leg (sleek black pleated trousers or black swim shorts)
    var blX = x - dir * Math.round(stride * 0.7) - 1;
    var shortLen = swim ? 4 : 8;
    g.fillStyle = swim ? p.swim : p.pantsSh;
    g.fillRect(blX, y - 9, 3, shortLen);
    if (swim) {
      g.fillStyle = p.skinSh;
      g.fillRect(blX, y - 5, 2, 4);
    }
    if (!barefoot) {
      g.fillStyle = p.shoeSh;
      g.fillRect(blX - (dir < 0 ? 1 : 0), y - 2, 4, 2);
    } else {
      g.fillStyle = p.skinSh;
      g.fillRect(blX, y - 1, 3, 1);
    }

    // Front leg
    var flX = x + dir * Math.round(stride * 0.85) - 1;
    g.fillStyle = swim ? p.swim : p.pants;
    g.fillRect(flX, y - 9, 3, shortLen);
    g.fillStyle = swim ? p.swimTrim : p.pantsHi;
    if (swim) {
      g.fillRect(flX, y - 6, 3, 1);
      g.fillStyle = p.skin;
      g.fillRect(flX, y - 5, 2, 4);
    } else {
      g.fillRect(flX + (dir > 0 ? 2 : 0), y - 9, 1, shortLen - 1);
    }
    if (!barefoot) {
      g.fillStyle = p.shoe;
      g.fillRect(flX + (dir > 0 ? 0 : -1), y - 2, 4, 2);
    } else {
      g.fillStyle = p.skin;
      g.fillRect(flX + (dir > 0 ? 0 : -1), y - 1, 3, 1);
    }

    // Torso (all-black polo tucked in with silver belt buckle, or sporty swim torso)
    if (swim) {
      g.fillStyle = p.skin;
      g.fillRect(x - 4, y - 17, 8, 8);
      g.fillStyle = p.skinSh;
      g.fillRect(x - 4 + (dir > 0 ? 0 : 6), y - 16, 2, 7);
      g.fillStyle = p.skinHi;
      g.fillRect(x + (dir > 0 ? 2 : -3), y - 16, 2, 5);
      g.fillStyle = p.swim;
      g.fillRect(x - 4, y - 10, 8, 2);
      g.fillStyle = p.swimTrim;
      g.fillRect(x - 4, y - 10, 8, 1);
    } else {
      g.fillStyle = p.polo;
      g.fillRect(x - 4, y - 17, 8, 8);
      g.fillStyle = p.poloHi;
      g.fillRect(x + (dir > 0 ? 2 : -4), y - 17, 2, 6);
      g.fillRect(x - 2, y - 18, 4, 1); // crisp black polo collar
      g.fillStyle = p.poloSh;
      g.fillRect(x - 4 + (dir > 0 ? 0 : 6), y - 16, 2, 7);
      // Black belt + 1px silver belt buckle
      g.fillStyle = "#0b0c12";
      g.fillRect(x - 4, y - 9, 8, 1);
      g.fillStyle = p.buckle;
      g.fillRect(x + (dir > 0 ? 2 : -3), y - 9, 2, 1);
    }

    // Back arm (or holding drink / holding hand)
    if (opts.drinkCol) {
      g.fillStyle = p.skin;
      g.fillRect(x + dir * 3, y - 14, 3, 2);
      var dx = x + dir * 6;
      g.fillStyle = opts.drinkCol;
      g.fillRect(dx, y - 16, 3, 4);
      g.fillStyle = "#fff5d6";
      g.fillRect(dx + 1, y - 18, 1, 2);
      g.fillStyle = "#ff5c8a";
      g.fillRect(dx, y - 19, 3, 1);
    } else if (opts.holdHand) {
      g.fillStyle = p.skin;
      g.fillRect(x + dir * (opts.holdHand > 0 ? 3 : -5), y - 13, 3, 2);
    }

    // Front swinging arm (short-sleeve black polo cuff + forearm)
    var aX = x + (dir > 0 ? -2 : 0) + armSwing;
    if (!swim) {
      g.fillStyle = p.polo;
      g.fillRect(aX, y - 16, 3, 3);
    }
    g.fillStyle = p.skin;
    g.fillRect(aX, y - 13, 2, 5);
    g.fillStyle = p.skinSh;
    g.fillRect(aX, y - 11, 1, 3);

    // Neck & Head
    g.fillStyle = p.skinSh;
    g.fillRect(x - 1, y - 19, 3, 2);
    g.fillStyle = p.skin;
    g.fillRect(x - 3, y - 25, 7, 7);
    g.fillStyle = p.skinHi;
    g.fillRect(x + (dir > 0 ? 2 : -3), y - 24, 2, 5);
    // Blue-grey eye + brow + gentle smile
    var ex = x + (dir > 0 ? 2 : -2);
    g.fillStyle = p.eyeDark;
    g.fillRect(ex, y - 22, 1, 1);
    g.fillStyle = p.eye;
    g.fillRect(ex, y - 21, 1, 1);
    g.fillStyle = "#c97c68";
    g.fillRect(ex, y - 19, 1, 1);

    drawSeryozhaCurlsSide(g, x, y, dir, p, opts.sunsetRim);
  }

  function drawTayaSide(g, cx, fy, dir, phase, opts) {
    opts = opts || {};
    var p = PAL_TAYA;
    var swim = !!opts.swimwear;
    var barefoot = !!opts.barefoot || swim;
    var moving = !!opts.moving;
    var running = !!opts.running;
    var bob = moving ? (Math.abs(Math.sin(phase + 0.35)) > 0.55 ? -1 : 0) : 0;
    var stride = moving ? Math.round(Math.sin(phase) * (running ? 3.0 : 2.1)) : 0;
    var hairSway = Math.round(Math.sin((opts.t || 0) * 3.5 + phase * 0.5) * 1.0);
    var x = Math.round(cx), y = Math.round(fy) + bob;

    // Ground contact shadow (0px gap)
    if (!opts.noShadow) {
      g.fillStyle = "rgba(18,22,40,0.26)";
      g.fillRect(x - 4, Math.round(fy) - 1, 9, 2);
    }

    // Back leg (light-blue wide-leg jeans + tan suede boots, or swimwear)
    var blX = x - dir * Math.round(stride * 0.65) - 1;
    if (swim) {
      g.fillStyle = p.swim;
      g.fillRect(blX, y - 8, 2, 2);
      g.fillStyle = p.skinSh;
      g.fillRect(blX, y - 6, 2, 6);
    } else {
      var jLenB = barefoot ? 6 : 7;
      g.fillStyle = p.jeansSh;
      g.fillRect(blX, y - 9, 3, jLenB);
      if (barefoot) {
        g.fillStyle = p.skinSh;
        g.fillRect(blX, y - 2, 3, 2);
      } else {
        g.fillStyle = p.bootSh;
        g.fillRect(blX, y - 2, 3, 2);
      }
    }

    // Front leg (wide-leg baggy light-blue jeans silhouette!)
    var flX = x + dir * Math.round(stride * 0.8) - 1;
    if (swim) {
      g.fillStyle = p.swim;
      g.fillRect(flX, y - 8, 3, 2);
      g.fillStyle = p.skin;
      g.fillRect(flX, y - 6, 2, 6);
    } else {
      var jLenF = barefoot ? 6 : 7;
      g.fillStyle = p.jeans;
      g.fillRect(flX, y - 9, 4, jLenF);
      g.fillStyle = p.jeansHi;
      g.fillRect(flX + (dir > 0 ? 2 : 0), y - 9, 1, jLenF);
      if (barefoot) {
        g.fillStyle = p.jeansHi;
        g.fillRect(flX, y - 3, 4, 1);
        g.fillStyle = p.skin;
        g.fillRect(flX + (dir > 0 ? 1 : 0), y - 2, 3, 2);
      } else {
        g.fillStyle = p.boot;
        g.fillRect(flX + (dir > 0 ? 0 : -1), y - 2, 4, 2);
        g.fillStyle = p.bootHi;
        g.fillRect(flX + (dir > 0 ? 2 : 0), y - 2, 2, 1);
      }
    }

    // Torso (signature dark-navy oversized knit sweater + 1px white tee hem + gold pendant, or cute swimwear)
    if (swim) {
      g.fillStyle = p.swim;
      g.fillRect(x - 3, y - 16, 6, 4);
      g.fillStyle = p.swimHi;
      g.fillRect(x + (dir > 0 ? 1 : -3), y - 16, 2, 3);
      g.fillStyle = p.swimTrim;
      g.fillRect(x + (dir > 0 ? 1 : -2), y - 14, 1, 1);
      g.fillStyle = p.skin;
      g.fillRect(x - 2, y - 12, 5, 3);
      g.fillStyle = p.swim;
      g.fillRect(x - 3, y - 9, 6, 2);
      g.fillStyle = p.swimTrim;
      g.fillRect(x - 3, y - 9, 6, 1);
    } else {
      g.fillStyle = p.sweater;
      g.fillRect(x - 4, y - 16, 8, 6);
      g.fillStyle = p.sweaterHi;
      g.fillRect(x + (dir > 0 ? 1 : -3), y - 16, 3, 5);
      g.fillStyle = p.sweaterSh;
      g.fillRect(x + (dir > 0 ? -4 : 2), y - 15, 2, 5);
      // Delicate 1px gold pendant necklace glint
      g.fillStyle = p.pendant;
      g.fillRect(x + (dir > 0 ? 2 : -3), y - 14, 1, 1);
      // Tiny 1px white tee hem peeking out between navy sweater & light-blue jeans!
      g.fillStyle = p.teeHem;
      g.fillRect(x - 3, y - 10, 7, 1);
      g.fillStyle = p.jeansSh;
      g.fillRect(x - 2, y - 9, 5, 1);
      g.fillStyle = p.jeans;
      g.fillRect(x - 1, y - 9, 4, 1);
    }

    // Drink or linked arm
    if (opts.drinkCol) {
      if (!swim) {
        g.fillStyle = p.sweater;
        g.fillRect(x + dir * 2, y - 14, 2, 2);
      }
      g.fillStyle = p.skin;
      g.fillRect(x + dir * 4, y - 14, 2, 2);
      var dx = x + dir * 5;
      g.fillStyle = opts.drinkCol;
      g.fillRect(dx, y - 16, 3, 4);
      g.fillStyle = "#fff8dc";
      g.fillRect(dx + 1, y - 18, 1, 2);
      g.fillStyle = "#ffca4f";
      g.fillRect(dx, y - 19, 3, 1);
    } else if (opts.holdHand) {
      if (!swim) {
        g.fillStyle = p.sweater;
        g.fillRect(x + dir * (opts.holdHand > 0 ? 1 : -3), y - 13, 2, 2);
      }
      g.fillStyle = p.skin;
      g.fillRect(x + dir * (opts.holdHand > 0 ? 2 : -4), y - 13, 3, 2);
    }

    // Front arm (cozy oversized dark-navy knit sleeve + hand, or bare arm in swimwear)
    var aSwing = opts.holdHand ? 0 : (moving ? Math.round(Math.sin(phase + Math.PI) * 1.6) : 0);
    var armX = x + (dir > 0 ? -1 : 0) + aSwing;
    if (swim) {
      g.fillStyle = p.skin;
      g.fillRect(armX, y - 15, 2, 6);
    } else {
      g.fillStyle = p.sweater;
      g.fillRect(armX - 1, y - 15, 3, 5);
      g.fillStyle = p.sweaterHi;
      g.fillRect(armX, y - 15, 1, 4);
      g.fillStyle = p.skin;
      g.fillRect(armX, y - 10, 2, 2);
    }

    // Neck & Head (slightly shorter/slimmer than Seryozha)
    g.fillStyle = p.skinSh;
    g.fillRect(x - 1, y - 18, 2, 2);
    g.fillStyle = p.skin;
    g.fillRect(x - 3, y - 24, 6, 6);
    g.fillStyle = p.skinHi;
    g.fillRect(x + (dir > 0 ? 1 : -3), y - 23, 2, 4);
    // Expressive dark lash + warm hazel eye + sweet smile
    g.fillStyle = p.lash;
    g.fillRect(x + (dir > 0 ? 1 : -2), y - 22, 2, 1);
    g.fillStyle = p.eye;
    g.fillRect(x + (dir > 0 ? 1 : -2), y - 21, 1, 1);
    g.fillStyle = "#e08488";
    g.fillRect(x + (dir > 0 ? 1 : -2), y - 19, 1, 1);

    drawTayaHairSide(g, x, y, dir, p, hairSway, opts.sunsetRim);
  }

  /* Tender romantic hug & kiss pose for Scene 2 under boardwalk string lights */
  function drawCoupleHugKiss(g, cx, fy, kissAmt, t) {
    var x = Math.round(cx), y = Math.round(fy);
    var ps = PAL_SERYOZHA, pt = PAL_TAYA;
    var lean = Math.round(kissAmt * 2);

    // Unified contact shadow under both
    g.fillStyle = "rgba(18,22,40,0.32)";
    g.fillRect(x - 11, y - 1, 23, 2);

    // Seryozha (left, facing right, leaning warmly toward Taya)
    var stepIn = Math.round(lean * 0.5);
    var sx = x - 6 + stepIn;
    g.fillStyle = ps.pants;
    g.fillRect(sx - 2, y - 9, 5, 7);
    g.fillStyle = ps.pantsSh;
    g.fillRect(sx - 2, y - 9, 2, 7);
    g.fillStyle = ps.pantsHi;
    g.fillRect(sx + 2, y - 9, 1, 6);
    g.fillStyle = ps.shoe;
    g.fillRect(sx - 2, y - 2, 6, 2);
    g.fillStyle = ps.polo;
    g.fillRect(sx - 3, y - 17, 7, 8);
    g.fillStyle = ps.poloHi;
    g.fillRect(sx + 2, y - 17, 2, 6);
    g.fillStyle = "#0b0c12";
    g.fillRect(sx - 3, y - 9, 7, 1);
    g.fillStyle = ps.buckle;
    g.fillRect(sx + 2, y - 9, 2, 1);
    // Seryozha head leaning in cleanly (no hair or brow collision!)
    var shx = sx + stepIn;
    g.fillStyle = ps.skin;
    g.fillRect(shx - 2, y - 25, 6, 7);
    g.fillStyle = ps.eyeDark;
    g.fillRect(shx + 1, y - 22, 2, 1); // happy closed eye line!
    g.fillStyle = "#f28c96";
    g.fillRect(shx + 1, y - 20, 1, 1); // warm blush
    drawSeryozhaCurlsSide(g, shx, y, 1, ps, "#ffd08a");

    // Taya (right, facing left, leaning into Seryozha's arms)
    var tx = x + 6 - stepIn;
    g.fillStyle = pt.jeans;
    g.fillRect(tx - 2, y - 9, 5, 7);
    g.fillStyle = pt.jeansHi;
    g.fillRect(tx - 2, y - 9, 2, 7);
    g.fillStyle = pt.jeansSh;
    g.fillRect(tx + 1, y - 9, 2, 7);
    g.fillStyle = pt.boot;
    g.fillRect(tx - 3, y - 2, 6, 2);
    g.fillStyle = pt.bootHi;
    g.fillRect(tx - 3, y - 2, 2, 1);
    g.fillStyle = pt.sweater;
    g.fillRect(tx - 3, y - 16, 7, 6);
    g.fillStyle = pt.sweaterHi;
    g.fillRect(tx - 3, y - 16, 2, 5);
    g.fillStyle = pt.pendant;
    g.fillRect(tx - 3, y - 14, 1, 1);
    g.fillStyle = pt.teeHem;
    g.fillRect(tx - 3, y - 10, 6, 1);
    // Taya head leaning in cleanly
    var thx = tx - stepIn;
    g.fillStyle = pt.skin;
    g.fillRect(thx - 3, y - 24, 6, 6);
    if (kissAmt > 0.6) {
      // Gentle kiss contact bridge right at x
      g.fillStyle = ps.skin;
      g.fillRect(x, y - 20, 1, 2);
      g.fillStyle = "#e3828a";
      g.fillRect(x, y - 19, 1, 1);
    }
    g.fillStyle = pt.lash;
    g.fillRect(thx - 1, y - 21, 2, 1); // happy closed eye line!
    g.fillStyle = "#f58ea0";
    g.fillRect(thx - 1, y - 20, 1, 1); // blush
    var sway = Math.round(Math.sin(t * 2.6) * 0.8);
    drawTayaHairSide(g, thx, y, -1, pt, sway, "#ffd08a");

    // Seryozha's arm wrapped gently around Taya's waist/back
    g.fillStyle = ps.polo;
    g.fillRect(sx + 2, y - 15, 3, 2);
    g.fillStyle = ps.skin;
    g.fillRect(sx + 4, y - 14, 7 - Math.floor(lean * 0.5), 2);
    // Taya's cozy navy sleeve & hand resting warmly on Seryozha's shoulder
    g.fillStyle = pt.sweaterHi;
    g.fillRect(sx + 7, y - 16, 3, 2);
    g.fillStyle = pt.skin;
    g.fillRect(sx + 3, y - 17, 4, 2);
  }

  /* ------------------------------------------------------------------ *
   * SCENE 1: Low-Slung Wedge 16-bit Pixel Lamborghini Huracan / Aventador
   * Metallic Obsidian-Black & Sunset-Gold with Golden Lamborghini Accents
   * Origin (0,0) = rear edge at asphalt ground level, facing right.
   * ------------------------------------------------------------------ */
  var LAMBO_W = 144;
  var LAMBO_WHEEL_X = [31, 113];
  var LAMBO_WHEEL_Y = -9;
  var LAMBO_WHEEL_R = 9;

  // Iconic ultra-low single-line Gandini wedge supercar silhouette (29px roof height!)
  var LAMBO_TOP = [
    [0, -18], [4, -19], [16, -21], [31, -25],
    [48, -29], [74, -29], [87, -25], [100, -20],
    [115, -20], [125, -17], [135, -13], [142, -9], [144, -6]
  ];
  var LAMBO_BOT = [
    [0, -8], [10, -5], [17, -4], [134, -4], [144, -4]
  ];

  function buildLamborghiniSprite() {
    var OX = 10, OY = 40;
    var c = makeCanvas(LAMBO_W + 20, 46), g = c.getContext("2d");
    function px(x, y, col) { g.fillStyle = col; g.fillRect(OX + x, OY + y, 1, 1); }
    function hl(x0, x1, y, col) { g.fillStyle = col; g.fillRect(OX + x0, OY + y, x1 - x0 + 1, 1); }

    var tops = [], bots = [];
    var x, r;

    // 1. Sculpted metallic obsidian-black & sunset-gold wedge bodywork
    for (x = 0; x < LAMBO_W; x++) {
      var xm = x + 0.5;
      var top = Math.round(interp(LAMBO_TOP, xm));
      var origBot = Math.round(interp(LAMBO_BOT, xm));
      var bot = origBot;
      var inArch = false;
      for (var w = 0; w < LAMBO_WHEEL_X.length; w++) {
        var dx = xm - LAMBO_WHEEL_X[w];
        var ar = LAMBO_WHEEL_R + 1.8;
        if (Math.abs(dx) < ar) {
          var at = Math.round(LAMBO_WHEEL_Y - Math.sqrt(ar * ar - dx * dx)) + 1;
          if (at < bot) { bot = at; inArch = true; }
        }
      }
      tops[x] = top;
      bots[x] = bot;

      // Aggressive forward Lamborghini wedge beltline (-19 rear -> -13 front shark nose)
      var wedgeY = Math.round(lerp(-19, -13, x / LAMBO_W));
      for (r = top; r < bot; r++) {
        var col;
        if (r <= top + 1) col = "#3b2e26";
        else if (r < wedgeY) col = "#262938";
        else if (r < wedgeY + 3) col = "#343040";
        else if (r < -11) col = "#1e212e";
        else if (r < -7) col = "#151722";
        else col = "#0e1018";
        px(x, r, col);
      }

      // Blazing metallic sunset-gold specular crown along roof, louvers & razor wedge nose
      var rimCol = x >= 100 ? "#ffe382" : (x >= 48 && x <= 78 ? "#ffea9c" : "#f5b85b");
      var subRim = x >= 100 ? "#9c6d2c" : (x >= 48 && x <= 78 ? "#7a582b" : "#6b472a");
      px(x, top, rimCol);
      if (top + 1 < bot) px(x, top + 1, subRim);

      // Flared hexagonal supercar wheel arch lip + deep tire recess
      if (inArch) {
        if (bot - 2 >= top) px(x, bot - 2, "#c99642");
        px(x, bot - 1, "#08090e");
        g.fillStyle = "#06070b";
        g.fillRect(OX + x, OY + bot, 1, Math.max(0, Math.min(origBot, LAMBO_WHEEL_Y + 2) - bot));
      }
    }

    // 2. Angular Elevated Lamborghini SVJ / STO Rear Wing + Golden Endplate
    for (r = -25; r <= -20; r++) {
      var pyX = 9 + Math.round((-20 - r) * 0.4);
      px(pyX, r, "#141722");
      px(pyX + 1, r, "#2d3245");
    }
    hl(1, 13, -27, "#ffe285");
    hl(1, 14, -26, "#1b1e2b");
    hl(2, 7, -26, "#f5b841");
    hl(1, 6, -25, "#ffd466");
    hl(2, 5, -24, "#b87c24");
    px(1, -26, "#fff2b2");

    // 3. Stepped Mid-Engine V12 Rear Carbon Louvers (x = 22..45)
    var louverXs = [22, 28, 34, 40];
    for (var lv = 0; lv < louverXs.length; lv++) {
      var lx0 = louverXs[lv];
      var ly = tops[lx0 + 2] + 2;
      hl(lx0, lx0 + 4, ly, "#07080d");
      hl(lx0 + 1, lx0 + 5, ly + 1, "#2a2f42");
      hl(lx0 + 1, lx0 + 3, ly - 1, "#e8aa4c");
      px(lx0 + 2, ly, "#7d3528");
    }

    // 4. Razor-Sharp Gandini Golden Wedge Crease + Hexagonal Side Air Intake Scoop!
    for (x = 6; x <= 130; x++) {
      var sy = Math.round(lerp(-18, -13, x / LAMBO_W));
      if (sy + 1 < bots[x] && sy > tops[x] + 1) {
        px(x, sy, "#f2b84b");
        px(x, sy + 1, "#0b0d14");
      }
    }

    // Huge angular hexagonal / boomerang mid-engine side air intake scoop (x = 44..58, y = -16..-7)
    for (r = -16; r <= -7; r++) {
      var boomX = 57 - Math.abs(r + 11);
      for (x = 44; x < boomX; x++) {
        if (r < bots[x] && r > tops[x] + 2) {
          var inCol = (r === -11) ? "#32384d" : (((x + r) & 3) === 0 ? "#121520" : "#07080d");
          px(x, r, inCol);
        }
      }
      if (r < bots[boomX]) {
        px(boomX, r, "#ffd466");
        px(boomX + 1, r, "#9e6b20");
      }
    }

    // Carbon-fiber lower aero side skirt with golden Lamborghini pinstripe & vertical shark-fin
    for (x = 43; x <= 99; x++) {
      px(x, -5, "#f0b23e");
      px(x, -4, "#090a10");
    }
    px(44, -8, "#ffd466");
    hl(43, 45, -7, "#e6a635");
    hl(43, 46, -6, "#232736");

    // Iconic tiny 2x2 golden Lamborghini bull shield badge on front fender!
    px(99, -14, "#ffe47a"); px(100, -14, "#f0ad32");
    px(99, -13, "#d99226"); px(100, -13, "#ffd45c");

    // 5. Exotic Hexagonal Scissor-Door Cockpit Glass (Seryozha driving & Taya smiling beside him!)
    function winBotAt(cx) {
      if (cx < 55) return -17 - Math.round((55 - cx) * 0.55);
      if (cx > 86) return -17 - Math.round((cx - 86) * 0.32);
      return -17;
    }
    function inWin(cx, ry) {
      if (cx < 46 || cx > 96) return false;
      var bCenter = 54.5 - (ry + 25) * 0.32;
      if (Math.abs(cx - bCenter) <= 1.05) return false;
      return ry >= tops[cx] + 2 && ry <= winBotAt(cx);
    }

    for (x = 46; x <= 96; x++) {
      var wb = winBotAt(x);
      if (tops[x] + 1 <= wb) px(x, tops[x] + 1, "#0b0d14");
      for (r = tops[x] + 2; r <= wb; r++) {
        if (!inWin(x, r)) continue;
        var isQuarter = x < 54;
        var gCol;
        if (isQuarter) {
          gCol = r <= tops[x] + 3 ? "#3b304d" : "#1c1829";
        } else {
          gCol = r <= tops[x] + 3 ? "#4d3a5c" : (r <= tops[x] + 6 ? "#2f243d" : "#1d1729");
        }
        px(x, r, gCol);
      }
      if (wb + 1 < bots[x]) px(x, wb + 1, "#0c0e16");
    }

    // Diagonal windshield sheen ONLY ahead of Seryozha & on rear quarter glass (faces 100% clear!)
    for (x = 47; x <= 95; x++) {
      if (x >= 57 && x <= 82) continue;
      for (r = -28; r <= -17; r++) {
        if (inWin(x, r) && ((x + r) & 5) === 0) px(x, r, "#7c5e85");
      }
    }

    function stampWin(map, x0, y0, pal) {
      for (var yy = 0; yy < map.length; yy++) {
        for (var xx = 0; xx < map[yy].length; xx++) {
          var ch = map[yy][xx];
          if (ch === "." || !pal[ch]) continue;
          if (inWin(x0 + xx, y0 + yy)) px(x0 + xx, y0 + yy, pal[ch]);
        }
      }
    }

    // Tan/gold-stitched Lamborghini bucket seat headrests
    stampWin(["dd", "gd", "dd", "dd"], 57, -24, { d: "#161320", g: "#d9a23b" });

    // TAYA — passenger beside Seryozha (shoulder-length light-brown / dirty-blonde hair, dark-navy sweater + gold pendant!)
    stampWin([
      ".hLGLh..",
      "hGLgLGL.",
      "hLLSSSS.",
      "gLLSKZSS",
      "hLLSSSSs",
      "gLh.NNm.",
      "hLlvVVv.",
      ".hLVVGY.",
      "..VVVVV."
    ], 58, -26, {
      h: "#694d32",
      L: "#94724e",
      G: "#bfa074",
      g: "#dcc096",
      l: "#ad8a62",
      S: "#fbd4b6",
      s: "#dfa584",
      K: "#211619",
      Z: "#6e4e32",
      N: "#dfa584",
      m: "#e3868c",
      V: "#1d243b",
      v: "#324066",
      Y: "#f2c957"
    });

    // SERYOZHA — driver at the wheel (fluffy curly medium-brown hair, blue-grey eyes, all-black polo!)
    stampWin([
      ".cCbBc..",
      "cBCbCBc.",
      "CBcBSSS.",
      "cBBSDESS",
      ".cBSSSSs",
      "..BSSmS.",
      "..pNNp..",
      ".pPPPPp.",
      ".PPPPPSs",
      ".PPPPPP."
    ], 67, -27, {
      c: "#3b2416",
      B: "#69452c",
      C: "#9c6d49",
      b: "#c29268",
      S: "#f6c8a2",
      s: "#d69c76",
      D: "#243b52",
      E: "#5789b0",
      m: "#c97a66",
      N: "#d8a07c",
      p: "#2a2e3d",
      P: "#151722"
    });

    // Flat-bottom Lamborghini Alcantara steering wheel + Seryozha's hands
    stampWin([
      ".WW.",
      "WSS.",
      "WW..",
      ".GW."
    ], 76, -22, { W: "#4d5368", G: "#f0b643", S: "#f6c8a2" });

    // Scissor-door shut lines, flush aero door handle & angular wing mirror
    for (r = -16; r <= -6; r++) {
      px(57, r, "#0a0b12");
      if (r <= -7) px(92, r, "#0a0b12");
    }
    hl(62, 66, -14, "#f0b643");
    hl(87, 93, -20, "#ffe082");
    hl(86, 92, -19, "#222636");
    hl(88, 91, -18, "#0e1018");

    // 6. Front Razor Wedge Nose: jutting golden-edged splitter, aero canards & glowing Y-shaped LED headlights!
    hl(127, 144, -5, "#090a10");
    hl(129, 144, -4, "#f5b841");
    px(143, -4, "#fff2a8");
    px(144, -4, "#fff2a8");
    for (r = -9; r <= -6; r++) {
      for (x = 135; x <= 142; x++) {
        if (r >= tops[x] + 1) px(x, r, ((x + r) & 1) ? "#07080d" : "#1c202e");
      }
    }
    px(132, -8, "#ffd466"); px(133, -7, "#f0ad35"); px(134, -6, "#c98824");

    // Iconic Lamborghini Glowing Sideways 'Y' LED Headlight Signature!
    for (x = 123; x <= 136; x++) {
      for (r = -15; r <= -11; r++) {
        if (r >= tops[x] + 1) px(x, r, "#0b0d16");
      }
    }
    px(123, -15, "#ffe89c"); px(124, -15, "#ffffff");
    px(125, -14, "#ffffff"); px(126, -14, "#fff6cc");
    px(124, -11, "#ffe89c"); px(125, -11, "#ffffff");
    px(126, -12, "#ffffff"); px(127, -12, "#fff6cc");
    hl(127, 136, -13, "#ffffff");
    hl(129, 135, -12, "#9ee8ff");
    px(136, -13, "#fff6b8");

    // 7. Rear Fascia: Sleek Y-Shaped Red-Orange LED Taillights, Multi-Fin Golden Diffuser & High Twin Exhausts!
    hl(0, 12, -18, "#ff2242");
    hl(1, 5, -18, "#ffe2c8");
    px(6, -17, "#ff5c38"); px(7, -17, "#ff8547"); px(8, -16, "#ff334b");
    px(10, -17, "#ff5c38"); px(11, -16, "#ff2242");
    hl(0, 4, -17, "#ff6842");

    // High-mounted hexagonal titanium twin exhaust ports (y = -11..-9)
    hl(0, 4, -11, "#7b849c");
    hl(0, 4, -10, "#dce4f5");
    hl(0, 3, -9, "#484e63");
    px(0, -10, "#ff9438");
    px(1, -10, "#ffd878");

    // Multi-fin carbon & sunset-gold rear diffuser (x = 0..14, y = -7..-5)
    for (x = 0; x <= 14; x++) {
      for (r = -7; r <= -5; r++) {
        if (r < bots[x] + 3) px(x, r, "#08090e");
      }
    }
    var fins = [3, 7, 11];
    for (var fi = 0; fi < fins.length; fi++) {
      px(fins[fi], -7, "#f5b841");
      px(fins[fi], -6, "#ffd66b");
      px(fins[fi], -5, "#b87c24");
    }

    return { canvas: c, ox: OX, oy: OY, tops: tops, bots: bots };
  }

  function drawLamboWheel(g, cx, cy, rot, isFront, kmh) {
    disk(g, cx, cy, LAMBO_WHEEL_R, "#090a0f");
    disk(g, cx, cy, LAMBO_WHEEL_R - 1, "#161822");
    disk(g, cx, cy, LAMBO_WHEEL_R - 2, "#202433");
    disk(g, cx, cy, LAMBO_WHEEL_R - 3, "#434a5e");
    disk(g, cx, cy, LAMBO_WHEEL_R - 4, "#282c3b");

    // Blazing sunset-gold / red-gold Lamborghini carbon-ceramic brake caliper!
    var calX = isFront ? cx - 5 : cx + 3;
    g.fillStyle = "#f5a623";
    g.fillRect(calX, cy - 3, 3, 5);
    g.fillStyle = "#fff09e";
    g.fillRect(calX, cy - 2, 1, 3);
    g.fillStyle = "#e0342d";
    g.fillRect(calX + 1, cy - 1, 1, 2);

    if (kmh > 130) {
      g.fillStyle = "rgba(255,212,118,0.26)";
      for (var m = 0; m < 10; m++) {
        var ma = rot + m * Math.PI / 5 + 0.16;
        g.fillRect(Math.round(cx + Math.cos(ma) * 6), Math.round(cy + Math.sin(ma) * 6), 1, 1);
      }
    }

    // Crisp spinning 5-Y-spoke forged gold & titanium Lamborghini wheel
    for (var i = 0; i < 5; i++) {
      var baseA = rot + i * (Math.PI * 2 / 5);
      for (var tw = -1; tw <= 1; tw += 2) {
        var a = baseA + tw * 0.17;
        g.fillStyle = tw < 0 ? "#f2cb6d" : "#a89258";
        for (var r = 2; r <= 6; r++) {
          g.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), 1, 1);
        }
      }
    }
    g.fillStyle = "#181a24";
    g.fillRect(cx - 1, cy - 1, 3, 3);
    g.fillStyle = "#ffd85c";
    g.fillRect(cx, cy, 1, 1);
  }

  /* ------------------------------------------------------------------ *
   * SCENE 1 ASSETS & RENDERER: Sunset Ocean Highway Bridge
   * ------------------------------------------------------------------ */
  var S1_SKY_STOPS = prepStops([
    [0.00, "#315f9e"],
    [0.24, "#6667a4"],
    [0.44, "#a168a6"],
    [0.66, "#f26a8d"],
    [0.84, "#ff9e5a"],
    [0.95, "#ffd06b"],
    [1.00, "#ffe480"]
  ]);
  var S1_SEA_STOPS = prepStops([
    [0.00, "#f2a47a"],
    [0.07, "#b58b92"],
    [0.18, "#22a5a8"],
    [0.48, "#198c99"],
    [0.80, "#14798c"],
    [1.00, "#0e5a70"]
  ]);
  var SUN_WARM_STOPS = prepStops([
    [0.0, "#fffef0"],
    [0.42, "#fff1a0"],
    [0.75, "#ffd066"],
    [1.0, "#ffa45b"]
  ]);

  function buildScene1Assets(L) {
    var BW = L.BW, BH = L.BH;
    var HZ = Math.round(BH * 0.45);
    var roadTop = Math.round(BH * 0.64);
    var roadBot = Math.round(BH * 0.82);
    var medianY = Math.round(roadTop + (roadBot - roadTop) * 0.30);
    var SUN_R = Math.max(19, Math.round(BH * 0.13));
    var SUN_X = Math.round(BW * 0.57);
    var SUN_Y = HZ - Math.round(SUN_R * 0.28);

    // Sky + Ocean dithered backdrop
    var sky = makeCanvas(BW, BH), g = sky.getContext("2d");
    var img = g.createImageData(BW, BH);
    fillDitherBand(img, BW, 0, HZ, S1_SKY_STOPS, 24);
    fillDitherBand(img, BW, HZ, BH, S1_SEA_STOPS, 20);
    g.putImageData(img, 0, 0);

    var rnd = mulberry32(2026);
    var starCount = Math.round(BW * 0.08);
    for (var i = 0; i < starCount; i++) {
      var sx = Math.floor(rnd() * BW);
      var sy = Math.floor(rnd() * rnd() * HZ * 0.34);
      g.fillStyle = "rgba(255,248,232," + (0.28 + rnd() * 0.45).toFixed(2) + ")";
      g.fillRect(sx, sy, 1, 1);
    }
    drawSunDisc(g, SUN_X, SUN_Y, SUN_R, HZ, SUN_WARM_STOPS, "255,196,118");
    g.fillStyle = "rgba(255,235,165,0.75)";
    g.fillRect(0, HZ - 1, BW, 1);
    g.fillStyle = "rgba(255,248,205,0.9)";
    g.fillRect(Math.max(0, Math.round(SUN_X - SUN_R * 1.8)), HZ - 1, Math.round(SUN_R * 3.6), 1);

    // Distant evening sunset metropolis skyline
    var skW = 680, skH = Math.max(42, Math.round(BH * 0.20));
    var sk = makeCanvas(skW, skH), sg = sk.getContext("2d");
    var sr = mulberry32(305);
    function drawCluster(startX, count, maxScale) {
      var cx = startX;
      for (var k = 0; k < count && cx < skW - 14; k++) {
        var bw = 8 + Math.floor(sr() * 13);
        var centerBias = 1 - Math.abs((k / Math.max(1, count - 1)) - 0.5) * 1.1;
        var bh = Math.round(skH * clamp((0.32 + centerBias * 0.45 + sr() * 0.24) * maxScale, 0.22, 0.94));
        var topY = skH - bh;
        sg.fillStyle = sr() < 0.5 ? "#5a4173" : "#6a4c80";
        sg.fillRect(cx, topY, bw, bh);
        sg.fillStyle = "#45315c";
        var shW = Math.max(2, Math.floor(bw * 0.28));
        sg.fillRect(cx + bw - shW, topY, shW, bh);
        sg.fillStyle = "#f2a68d";
        sg.fillRect(cx, topY, 1, bh);
        if (bw >= 10 && sr() < 0.72) {
          var stepW = Math.max(4, bw - 4), stepH = 3 + Math.floor(sr() * 4);
          var stepX = cx + Math.floor((bw - stepW) / 2);
          sg.fillStyle = "#6a4c80";
          sg.fillRect(stepX, topY - stepH, stepW, stepH);
          sg.fillStyle = "#ffbe8c";
          sg.fillRect(stepX, topY - stepH, 1, stepH);
          if (sr() < 0.5) {
            sg.fillStyle = "#8a689e";
            sg.fillRect(cx + (bw >> 1), topY - stepH - 5, 1, 5);
          }
        }
        if (sr() < 0.62) {
          sg.fillStyle = sr() < 0.52 ? "#ff6da6" : "#3ce8e0";
          sg.fillRect(cx + 1, topY + 1, Math.max(2, bw - 2), 1);
        }
        for (var wy = topY + 4; wy < skH - 2; wy += 2) {
          for (var wx = cx + 2; wx < cx + bw - 2; wx += 2) {
            if (sr() < 0.30) {
              var wc = sr();
              sg.fillStyle = wc < 0.56 ? "#ffe38c" : wc < 0.8 ? "#ff9ec4" : "#7cf2f0";
              sg.fillRect(wx, wy, 1, 1);
            }
          }
        }
        cx += bw + (sr() < 0.35 ? 1 : 0);
      }
    }
    drawCluster(55, 8, 0.65);
    drawCluster(295, 14, 1.0);
    drawCluster(512, 9, 0.72);

    // Keys palm islets
    var ir = mulberry32(1986), islW = 640, islands = [], ix = 26;
    while (ix < islW - 40) {
      var iw = 42 + Math.floor(ir() * 64), ih = 4 + Math.floor(ir() * 4), palms = [];
      var pCount = 2 + Math.floor(iw / 18);
      for (var p = 0; p < pCount; p++) {
        palms.push({
          x: Math.round(ix + 8 + (p / Math.max(1, pCount - 1)) * (iw - 16) + (ir() - 0.5) * 6),
          h: 11 + Math.floor(ir() * 9),
          lean: (ir() - 0.5) * 0.55,
          ph: ir() * Math.PI * 2,
          len: 5 + Math.floor(ir() * 3)
        });
      }
      islands.push({ x: ix, w: iw, h: ih, palms: palms });
      ix += iw + 52 + Math.floor(ir() * 72);
    }

    return {
      HZ: HZ,
      SUN_X: SUN_X,
      SUN_Y: SUN_Y,
      SUN_R: SUN_R,
      roadTop: roadTop,
      medianY: medianY,
      roadBot: roadBot,
      ground: roadBot - 4,
      deckBot: roadBot + 10,
      islandY: HZ + Math.max(12, Math.round((roadTop - HZ) * 0.30)),
      sky: sky,
      cloudsFar: buildCloudLayer(HZ, 101, 560, Math.round(HZ * 0.24), Math.round(HZ * 0.60), 0.92, ["#846ea8", "#c27da8", "#f79782", "#ffe394"]),
      cloudsNear: buildCloudLayer(HZ, 202, 640, Math.round(HZ * 0.38), Math.round(HZ * 0.76), 1.12, ["#9b72ac", "#e47a96", "#ffad72", "#fff2a8"]),
      skyline: sk,
      islands: { W: islW, list: islands }
    };
  }

  function renderScene1(g, L, st, t) {
    var A = S.s1;
    var BW = L.BW, BH = L.BH, HZ = A.HZ;
    var world = st.world;
    var i, x;

    g.drawImage(A.sky, 0, 0);

    // Clouds
    var cf = A.cloudsFar, cfo = ((Math.floor(t * 2.2 + world * 0.004) % cf.width) + cf.width) % cf.width;
    for (x = -cfo; x < BW; x += cf.width) g.drawImage(cf, x, 0);
    var cn = A.cloudsNear, cno = ((Math.floor(t * 4.4 + world * 0.010) % cn.width) + cn.width) % cn.width;
    for (x = -cno; x < BW; x += cn.width) g.drawImage(cn, x, 0);

    // Distant pink flamingos & seagulls
    for (i = 0; i < 4; i++) {
      var fx = ((st.birdBase + i * 13 + t * 10) % (BW + 60)) - 30;
      var fy = Math.round(HZ * 0.35 + (i & 1 ? -4 : 4) + Math.sin(t * 2.5 + i) * 1.4);
      var ff = Math.floor(t * 7 + i * 1.3) & 3;
      g.fillStyle = "#ff7aa6";
      g.fillRect(Math.round(fx), fy, 4, 1);
      g.fillStyle = "#ffc2d6";
      g.fillRect(Math.round(fx) + 4, fy, 1, 1);
      g.fillStyle = "#c93b72";
      g.fillRect(Math.round(fx) + 1, fy + (ff === 0 ? -2 : ff === 1 ? -1 : ff === 3 ? 1 : 0), 2, 1);
    }

    // Evening sunset metropolis skyline
    var sk = A.skyline, sko = ((Math.floor(world * 0.012) % sk.width) + sk.width) % sk.width;
    for (x = -sko; x < BW; x += sk.width) g.drawImage(sk, x, HZ - sk.height + 1);

    // Shimmering sunset ocean waves (above & below bridge)
    function drawWaves(y0, y1, nearScale) {
      var y;
      for (y = y0; y < y1; y += 2) {
        var d = clamp((y - HZ) / Math.max(1, BH - HZ), 0, 1);
        var pathW = A.SUN_R * (0.72 + d * 1.15);
        for (var sg = 0; sg < 4; sg++) {
          var phase = t * (2.2 + d * 1.5) + y * 0.85 + sg * 1.9;
          var sw = Math.round(pathW * (0.14 + 0.14 * Math.sin(phase)));
          if (sw <= 0) continue;
          var sx = Math.round(A.SUN_X - pathW + (sg + 0.5) * (2 * pathW / 4) - sw / 2 + Math.sin(t * 1.6 + y * 0.55 + sg) * (3 + d * 4));
          g.fillStyle = d < 0.22 ? "rgba(255,243,172,0.72)" : d < 0.52 ? "rgba(255,204,112,0.50)" : "rgba(255,148,128,0.36)";
          g.fillRect(sx, y, sw, 1);
        }
      }
      var stepY = nearScale ? 3 : 4;
      for (y = y0 + 1; y < y1; y += stepY) {
        var depth = clamp((y - HZ) / Math.max(1, BH - HZ), 0, 1);
        var speed = 0.04 + depth * depth * (nearScale ? 0.55 : 0.22);
        var span = Math.round(28 + depth * 34);
        var off = Math.floor((world * speed + y * 19 + t * (8 + depth * 14)) % span);
        var wLen = Math.round(4 + depth * 9);
        for (var wx = -off; wx < BW; wx += span) {
          var nearSun = Math.abs(wx - A.SUN_X) < A.SUN_R * (1.2 + depth);
          g.fillStyle = nearSun ? "rgba(255,224,158,0.44)" : "rgba(104,232,226,0.30)";
          g.fillRect(wx, y, wLen, 1);
        }
      }
    }
    drawWaves(HZ + 2, A.roadTop - 4, false);

    // Mid-distance Keys palm islets
    var isl = A.islands, iOff = ((Math.floor(world * 0.065) % isl.W) + isl.W) % isl.W;
    for (var rep = -1; rep <= Math.ceil(BW / isl.W) + 1; rep++) {
      var ox = rep * isl.W - iOff;
      for (i = 0; i < isl.list.length; i++) {
        var it = isl.list[i], ix = ox + it.x;
        if (ix + it.w < -20 || ix > BW + 20) continue;
        g.fillStyle = "rgba(78,224,212,0.32)";
        g.fillRect(ix - 5, A.islandY + 1, it.w + 10, 2);
        g.fillStyle = "#f2c679";
        g.fillRect(ix, A.islandY, it.w, 2);
        for (var dx = 2; dx < it.w - 2; dx++) {
          var mh = Math.max(1, Math.round(Math.sin(((dx - 2) / Math.max(1, it.w - 5)) * Math.PI) * it.h));
          g.fillStyle = "#215a4d";
          g.fillRect(ix + dx, A.islandY - mh, 1, mh);
          g.fillStyle = "#4f8c5c";
          g.fillRect(ix + dx, A.islandY - mh, 1, 1);
        }
        for (var p = 0; p < it.palms.length; p++) {
          var pm = it.palms[p];
          drawSwayingPalm(g, ox + pm.x, A.islandY - 1, pm.h, pm.lean, Math.sin(t * 1.85 + pm.ph) * 1.6, pm.len, "#2a3a3e", "#1b4a42", "#7da656");
        }
      }
    }

    // Ocean & bridge concrete piers below deck
    drawWaves(A.deckBot + 1, BH, true);
    var PIER_SPAN = 112, PIER_W = 12;
    g.fillStyle = "rgba(10,48,68,0.42)";
    g.fillRect(0, A.deckBot, BW, 5);
    var p0 = Math.floor((world - PIER_SPAN) / PIER_SPAN), p1 = Math.floor((world + BW + PIER_SPAN) / PIER_SPAN);
    for (var pi = p0; pi <= p1; pi++) {
      var px = Math.round(pi * PIER_SPAN - world);
      var spanStart = px + PIER_W, spanEnd = px + PIER_SPAN;
      var midX = (spanStart + spanEnd) * 0.5, halfSpan = (spanEnd - spanStart) * 0.5;
      var archDrop = Math.min(12, Math.max(6, Math.round((BH - A.deckBot) * 0.40)));
      for (x = Math.max(0, Math.floor(spanStart)); x <= Math.min(BW - 1, Math.ceil(spanEnd)); x++) {
        var archH = Math.round(archDrop * Math.pow(Math.abs((x - midX) / Math.max(1, halfSpan)), 2.35));
        if (archH > 0) {
          g.fillStyle = "#8a7d8a";
          g.fillRect(x, A.deckBot, 1, archH);
          g.fillStyle = "#5e566d";
          g.fillRect(x, A.deckBot + archH - 1, 1, 1);
        }
      }
      if (px + PIER_W >= -4 && px <= BW + 4) {
        var waterLine = BH - 5, pierH = Math.max(6, waterLine - A.deckBot);
        g.fillStyle = "#b5a19c"; g.fillRect(px, A.deckBot, PIER_W, pierH);
        g.fillStyle = "#6c657d"; g.fillRect(px, A.deckBot, 3, pierH);
        g.fillStyle = "#f2cfa8"; g.fillRect(px + PIER_W - 2, A.deckBot, 2, pierH);
        g.fillStyle = "#d9bca4"; g.fillRect(px - 2, A.deckBot, PIER_W + 4, 3);
        g.fillStyle = "rgba(232,252,255,0.72)";
        g.fillRect(px - 2 + Math.round(Math.sin(t * 3.5 + pi)), waterLine, PIER_W + 4, 1);
      }
    }

    // Passing roadside palm silhouettes & green highway sign gantries
    var rt = A.roadTop;
    var GANTRY_SPAN = 920;
    var GANTRY_LABELS = ["SUNSET", "HORIZON", "COAST 1"];
    var PALM_SPAN = 340;
    var cp0 = Math.floor((world - 60) / PALM_SPAN), cp1 = Math.floor((world + BW + 60) / PALM_SPAN);
    for (var ci = cp0; ci <= cp1; ci++) {
      var cpx = Math.round(ci * PALM_SPAN + 160 - world);
      if (cpx < -32 || cpx > BW + 32) continue;
      if (Math.abs(((ci * PALM_SPAN + 160) % GANTRY_SPAN + GANTRY_SPAN) % GANTRY_SPAN - 360) < 88) continue;
      g.fillStyle = "#2b6b52";
      g.fillRect(cpx - 7, rt - 7, 16, 2);
      drawSwayingPalm(g, cpx - 2, rt - 6, 32, -0.20, Math.sin(t * 2.1 + ci * 1.7) * 2.1, 11, "#3d2f3c", "#1b443b", "#de9f6a");
      drawSwayingPalm(g, cpx + 6, rt - 6, 24, 0.26, Math.sin(t * 1.9 + ci * 2.1) * 1.7, 9, "#3d2f3c", "#235244", "#ebb072");
    }
    var g0 = Math.floor((world - 110) / GANTRY_SPAN), g1 = Math.floor((world + BW + 110) / GANTRY_SPAN);
    for (var gi = g0; gi <= g1; gi++) {
      var gx = Math.round(gi * GANTRY_SPAN + 360 - world);
      if (gx < -90 || gx > BW + 90) continue;
      var lbl = GANTRY_LABELS[((gi % GANTRY_LABELS.length) + GANTRY_LABELS.length) % GANTRY_LABELS.length];
      var sW = measureMiniText(lbl) + 10, sH = 14, armTop = rt - 50;
      var sX = gx - Math.round(sW * 0.35), sY = armTop - 2;
      g.fillStyle = "#6c7285"; g.fillRect(gx, armTop, 3, rt - armTop - 4);
      g.fillStyle = "#f2cfa8"; g.fillRect(gx + 2, armTop, 1, rt - armTop - 4);
      g.fillStyle = "#7a8094"; g.fillRect(sX - 3, armTop + 2, sW + 8, 1); g.fillRect(sX - 3, armTop + 5, sW + 8, 1);
      g.fillStyle = "#0a3d2c"; g.fillRect(sX - 1, sY - 1, sW + 2, sH + 2);
      g.fillStyle = "#116b4c"; g.fillRect(sX, sY, sW, sH);
      g.fillStyle = "#f2f7f2";
      g.fillRect(sX + 1, sY + 1, sW - 2, 1); g.fillRect(sX + 1, sY + sH - 2, sW - 2, 1);
      g.fillRect(sX + 1, sY + 1, 1, sH - 2); g.fillRect(sX + sW - 2, sY + 1, 1, sH - 2);
      drawMiniText(g, lbl, sX + 5, sY + 4, "#f7faf7");
    }

    // Far parapet
    g.fillStyle = "#e8c8a7"; g.fillRect(0, rt - 6, BW, 1);
    g.fillStyle = "#bfa8a0"; g.fillRect(0, rt - 5, BW, 2);
    g.fillStyle = "#7a7085"; g.fillRect(0, rt - 3, BW, 3);
    var postOff = Math.floor(world) % 10;
    g.fillStyle = "#564f66";
    for (x = -postOff; x < BW; x += 10) g.fillRect(x, rt - 5, 2, 5);

    // Passing streetlights + warm golden cones
    var LAMP_SPAN = 180;
    var l0 = Math.floor((world - 40) / LAMP_SPAN) - 1, l1 = Math.floor((world + BW + 40) / LAMP_SPAN) + 1;
    var poleTop = rt - 46;
    for (var li = l0; li <= l1; li++) {
      var lx = Math.round(li * LAMP_SPAN + 90 - world);
      if (lx < -45 || lx > BW + 45) continue;
      var headX = lx + 8, headY = poleTop + 1;
      var coneH = A.roadBot - headY;
      var grad = g.createLinearGradient(0, headY, 0, A.roadBot);
      grad.addColorStop(0, "rgba(255,222,135,0.20)");
      grad.addColorStop(0.55, "rgba(255,196,105,0.07)");
      grad.addColorStop(1, "rgba(255,175,90,0)");
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(headX - 2, headY + 1);
      g.lineTo(headX + 4, headY + 1);
      g.lineTo(headX + 26, headY + coneH);
      g.lineTo(headX - 24, headY + coneH);
      g.closePath();
      g.fill();

      g.fillStyle = "#5f6278"; g.fillRect(lx, poleTop + 3, 2, rt - poleTop - 5);
      g.fillStyle = "#f2c896"; g.fillRect(lx + 1, poleTop + 3, 1, rt - poleTop - 5);
      g.fillStyle = "#6c7088";
      g.fillRect(lx + 1, poleTop + 2, 2, 1);
      g.fillRect(lx + 2, poleTop + 1, 3, 1);
      g.fillRect(lx + 4, poleTop, 6, 1);
      g.fillStyle = "#fff8d6"; g.fillRect(lx + 7, poleTop + 1, 3, 1);
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.68;
      g.drawImage(S.glowGold, headX - 11, headY - 11, 24, 24);
      g.globalAlpha = 1;
      g.globalCompositeOperation = "source-over";
    }

    // Highway asphalt deck
    var rg = g.createLinearGradient(0, rt, 0, A.roadBot);
    rg.addColorStop(0, "#4a4154");
    rg.addColorStop(0.4, "#3d3647");
    rg.addColorStop(1, "#312c3b");
    g.fillStyle = rg;
    g.fillRect(0, rt, BW, A.roadBot - rt);

    // Asphalt grain + lane markings + concrete median
    var dashOff = Math.floor(world) % 34;
    g.fillStyle = "#f0e5da"; g.fillRect(0, rt + 1, BW, 1);
    g.fillStyle = "#f2c657";
    for (x = -dashOff; x < BW; x += 34) g.fillRect(x, Math.round((rt + A.medianY) * 0.5) - 1, 15, 1);

    var my = A.medianY;
    g.fillStyle = "#f0d4b8"; g.fillRect(0, my - 3, BW, 1);
    g.fillStyle = "#baa59e"; g.fillRect(0, my - 2, BW, 2);
    g.fillStyle = "#7b7082"; g.fillRect(0, my, BW, 2);
    g.fillStyle = "#3f384a"; g.fillRect(0, my + 2, BW, 1);
    var refOff = Math.floor(world) % 32;
    g.fillStyle = "#ffc857";
    for (x = -refOff; x < BW; x += 32) g.fillRect(x, my - 2, 2, 1);

    g.fillStyle = "#f5c44e"; g.fillRect(0, my + 3, BW, 1);
    var nearDashY = Math.round(my + 3 + (A.roadBot - (my + 3)) * 0.45);
    g.fillStyle = "#f7efe6";
    for (x = -dashOff; x < BW; x += 34) g.fillRect(x, nearDashY, 16, 1);
    g.fillStyle = "#efe6dc"; g.fillRect(0, A.roadBot - 2, BW, 1);

    // Hero Low-Slung Wedge 16-bit Pixel Lamborghini Huracan / Aventador!
    var baseX = Math.round(clamp(BW * 0.34 - LAMBO_W * 0.46, 20, BW * 0.44 - LAMBO_W * 0.45));
    var carX = Math.round(baseX + st.boostAmt * 20);
    var gy = A.ground;
    var bob = (Math.sin(t * 14) > 0.74 ? -1 : 0);

    // Asphalt ground contact shadow (0px gap under supercar tires)
    g.fillStyle = "rgba(12,10,22,0.62)";
    g.fillRect(carX + 3, gy, LAMBO_W - 4, 2);
    g.fillStyle = "rgba(12,10,22,0.30)";
    g.fillRect(carX + 10, gy + 2, LAMBO_W - 20, 1);

    // Sleek Y-taillight crimson-orange motion streak behind Lamborghini
    var tailLen = Math.round(36 + st.boostAmt * 42);
    var tgr = g.createLinearGradient(carX - tailLen, 0, carX + 2, 0);
    tgr.addColorStop(0, "rgba(255,46,56,0)");
    tgr.addColorStop(0.58, "rgba(255,62,48,0.26)");
    tgr.addColorStop(1, "rgba(255,54,72,0.68)");
    g.fillStyle = tgr;
    g.fillRect(carX - tailLen, gy - 18 + bob, tailLen + 2, 3);
    g.fillStyle = "rgba(255,112,48,0.34)";
    g.fillRect(carX - Math.round(tailLen * 0.65), gy - 1, Math.round(tailLen * 0.65), 2);

    // Fiery V12 Afterburner Exhaust Flame & Plasma Glow!
    var flick = Math.sin(t * 44) * 0.5 + Math.cos(t * 29) * 0.5;
    var flameLen = Math.max(5, Math.round(7 + st.boostAmt * 13 + flick * 2.4));
    var exY = gy - 10 + bob;
    g.fillStyle = "#ff3b2e";
    g.fillRect(carX - flameLen, exY, flameLen + 1, 2);
    g.fillRect(carX - Math.round(flameLen * 0.72), exY - 1, Math.round(flameLen * 0.72), 4);
    var midFl = Math.max(3, Math.round(flameLen * 0.64));
    g.fillStyle = "#ffb838";
    g.fillRect(carX - midFl, exY, midFl + 1, 2);
    g.fillStyle = "#ffe875";
    g.fillRect(carX - Math.max(2, Math.round(flameLen * 0.42)), exY, Math.max(2, Math.round(flameLen * 0.42)), 1);
    var coreFl = Math.max(2, Math.round(2 + st.boostAmt * 4));
    g.fillStyle = "#8ce4ff";
    g.fillRect(carX - coreFl, exY, coreFl + 1, 1);
    g.fillStyle = "#ffffff";
    g.fillRect(carX - 1, exY, 2, 1);
    for (var sp = 0; sp < 3; sp++) {
      var spOff = Math.round(((t * 38 + sp * 7.3) % 11) + flameLen * 0.6);
      var spY = exY + ((sp === 0) ? -1 : (sp === 1 ? 1 : 0));
      g.fillStyle = (sp === 1) ? "#ffd45c" : "#ff6a2e";
      g.fillRect(carX - spOff, spY, 1, 1);
    }

    // Warm-gold & ice-white Y-LED headlight beam ahead
    var headLen = Math.round(66 + st.boostAmt * 34);
    var hgr = g.createLinearGradient(carX + LAMBO_W - 4, 0, carX + LAMBO_W + headLen, 0);
    hgr.addColorStop(0, "rgba(255,248,215,0.50)");
    hgr.addColorStop(0.45, "rgba(255,222,148,0.20)");
    hgr.addColorStop(1, "rgba(255,210,130,0)");
    g.fillStyle = hgr;
    g.beginPath();
    g.moveTo(carX + LAMBO_W - 6, gy - 14 + bob);
    g.lineTo(carX + LAMBO_W + headLen, gy - 19 + bob);
    g.lineTo(carX + LAMBO_W + headLen, gy + 1);
    g.lineTo(carX + LAMBO_W - 2, gy - 5 + bob);
    g.closePath();
    g.fill();

    // Metallic Obsidian-Black & Sunset-Gold Lamborghini sprite
    var car = S.lambo;
    g.drawImage(car.canvas, carX - car.ox, gy - car.oy + bob);

    // Delicate 1px animated breeze shimmer on Taya's light-brown / dirty-blonde hair strictly INSIDE cockpit!
    for (var sIdx = 0; sIdx < 3; sIdx++) {
      for (var k = 0; k < 3; k++) {
        var hx = carX + 60 - k;
        var hy = gy + bob - 25 + sIdx + Math.round(Math.sin(t * 13 - k * 0.7 + sIdx * 1.4) * 0.6);
        if (hx >= carX + 58) {
          g.fillStyle = (sIdx === 0 && (k & 1) === 0) ? "#dcc096" : "#94724e";
          g.fillRect(hx, hy, 1, 1);
        }
      }
    }

    // Dynamic warm streetlight specular highlight sweeping across wedge hood, roof & golden Gandini crease
    var lCenter = Math.round((world + carX + LAMBO_W * 0.5 - 90) / LAMP_SPAN);
    for (li = lCenter - 1; li <= lCenter + 1; li++) {
      var lhx = li * LAMP_SPAN + 90 - world + 8;
      var rel = lhx - carX;
      if (rel < -20 || rel > LAMBO_W + 20) continue;
      var strength = clamp(1 - Math.abs(rel - LAMBO_W * 0.5) / (LAMBO_W * 0.65), 0, 1);
      if (strength <= 0.05) continue;
      var sx0 = Math.max(2, Math.floor(rel - 16)), sx1 = Math.min(LAMBO_W - 3, Math.ceil(rel + 16));
      for (var sx = sx0; sx <= sx1; sx++) {
        var a = (1 - Math.abs(sx - rel) / 16) * strength;
        if (a < 0.08) continue;
        var topY = car.tops[sx];
        g.fillStyle = "rgba(255,246,198," + (a * 0.90).toFixed(2) + ")";
        g.fillRect(carX + sx, gy + bob + topY, 1, 1);
        var sy = Math.round(lerp(-18, -13, sx / LAMBO_W));
        if (sx >= 6 && sx <= 130 && sy < car.bots[sx]) {
          g.fillStyle = "rgba(255,224,132," + (a * 0.55).toFixed(2) + ")";
          g.fillRect(carX + sx, gy + bob + sy, 1, 1);
        }
      }
    }

    // Spinning forged Y-spoke Lamborghini wheels + golden ceramic brake calipers
    drawLamboWheel(g, carX + LAMBO_WHEEL_X[0], gy + LAMBO_WHEEL_Y, st.wheelRot, false, st.kmh);
    drawLamboWheel(g, carX + LAMBO_WHEEL_X[1], gy + LAMBO_WHEEL_Y, st.wheelRot + 0.55, true, st.kmh);

    // Crisp Y-headlight, Y-taillight & fiery afterburner additive halos
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = 0.72;
    g.drawImage(S.glowRed, carX - 10, gy - 28 + bob, 22, 22);
    g.globalAlpha = clamp(0.62 + st.boostAmt * 0.32, 0, 1);
    g.drawImage(S.glowGold, carX - 14 - Math.round(st.boostAmt * 6), gy - 20 + bob, 22 + Math.round(st.boostAmt * 8), 18);
    g.globalAlpha = 0.82;
    g.drawImage(S.glowWhite, carX + LAMBO_W - 16, gy - 22 + bob, 24, 18);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";

    // Floating pixel pink hearts drifting back gently from cabin breeze
    for (i = 0; i < st.hearts.length; i++) {
      var h = st.hearts[i];
      var ha = h.life < 0.25 ? h.life / 0.25 : Math.max(0, 1 - (h.life - h.max * 0.6) / (h.max * 0.4));
      g.globalAlpha = clamp(ha, 0, 1);
      pixelHeart(g, Math.round(h.x), Math.round(h.y + Math.sin(h.life * 4 + h.ph) * 1.5), 1, "#ff4f86", "#ffd4e3", "#c9265c");
    }
    g.globalAlpha = 1;

    // Foreground concrete bridge girder fascia & fast-scrolling rail posts
    var rb = A.roadBot;
    g.fillStyle = "#e8c8a7"; g.fillRect(0, rb, BW, 1);
    g.fillStyle = "#bfa8a0"; g.fillRect(0, rb + 1, BW, 3);
    g.fillStyle = "#8a7c87"; g.fillRect(0, rb + 4, BW, 4);
    g.fillStyle = "#5c5368"; g.fillRect(0, rb + 8, BW, 3);
    var fgOff = Math.floor(world * 1.12) % 18;
    for (x = -fgOff; x < BW; x += 18) {
      g.fillStyle = "#6c6278"; g.fillRect(x, rb - 3, 3, 4);
      g.fillStyle = "#f5d7b8"; g.fillRect(x + 2, rb - 3, 1, 3);
    }
    g.fillStyle = "#d9bca2"; g.fillRect(0, rb - 3, BW, 1);

    // Subtle crisp aerodynamic speed lines
    for (i = 0; i < st.lines.length; i++) {
      var ln = st.lines[i];
      g.fillStyle = ln.c === 0 ? "rgba(255,244,225,0.34)" : ln.c === 1 ? "rgba(255,204,118,0.34)" : "rgba(104,236,230,0.28)";
      g.fillRect(Math.round(ln.x), ln.y, Math.round(ln.len), 1);
    }
  }

  /* ------------------------------------------------------------------ *
   * SCENE 2 ASSETS & RENDERER: Sunset Palm Boulevard Boardwalk
   * ------------------------------------------------------------------ */
  var S2_SKY_STOPS = prepStops([
    [0.00, "#384c88"],
    [0.26, "#755d9c"],
    [0.52, "#d86b92"],
    [0.78, "#ff9b6b"],
    [0.94, "#ffcf7c"],
    [1.00, "#ffe494"]
  ]);
  var S2_SEA_STOPS = prepStops([
    [0.00, "#f2aa82"],
    [0.14, "#35b8ba"],
    [0.55, "#1f99a8"],
    [1.00, "#17768c"]
  ]);

  function buildScene2Assets(L) {
    var BW = L.BW, BH = L.BH;
    var HZ = Math.round(BH * 0.41);
    var wallY = Math.round(BH * 0.55);
    var walkTop = Math.round(BH * 0.60);
    var walkBot = Math.round(BH * 0.86);
    var SUN_R = Math.max(16, Math.round(BH * 0.11));
    var SUN_X = Math.round(BW * 0.24);
    var SUN_Y = HZ - Math.round(SUN_R * 0.22);

    var bg = makeCanvas(BW, BH), g = bg.getContext("2d");
    var img = g.createImageData(BW, BH);
    fillDitherBand(img, BW, 0, HZ, S2_SKY_STOPS, 22);
    fillDitherBand(img, BW, HZ, wallY + 4, S2_SEA_STOPS, 16);
    g.putImageData(img, 0, 0);

    drawSunDisc(g, SUN_X, SUN_Y, SUN_R, HZ, SUN_WARM_STOPS, "255,190,120");
    g.fillStyle = "rgba(255,240,188,0.8)";
    g.fillRect(0, HZ - 1, BW, 1);

    // Sandy beach strip peeking between ocean and sea wall
    g.fillStyle = "#ecc482";
    g.fillRect(0, wallY - 3, BW, 4);
    g.fillStyle = "#fff1c7";
    g.fillRect(0, wallY - 3, BW, 1);

    // Warm sunlit low seaside promenade balustrade / sea wall
    g.fillStyle = "#f7dfc0"; g.fillRect(0, wallY, BW, 2);
    g.fillStyle = "#d9b79c"; g.fillRect(0, wallY + 2, BW, 4);
    g.fillStyle = "#9e7f78"; g.fillRect(0, wallY + 6, BW, 3);
    for (var bx = 4; bx < BW; bx += 12) {
      g.fillStyle = "#7d6366";
      g.fillRect(bx, wallY + 2, 4, 4);
      g.fillStyle = "#f2cfa8";
      g.fillRect(bx + 1, wallY + 2, 1, 4);
    }

    // Charming pastel seaside cafés flanking left & right edges (keeping center ocean view open!)
    function drawCafe(x, w, h, wallCol, wallSh, awnA, awnB, signTxt, neonCol) {
      var topY = walkTop - h;
      // Facade + 3D side shade
      g.fillStyle = wallCol;
      g.fillRect(x, topY, w, h);
      g.fillStyle = wallSh;
      g.fillRect(x + w - 7, topY, 7, h);
      // Roof cornice trim
      g.fillStyle = "#fff2dc";
      g.fillRect(x - 2, topY - 3, w + 4, 3);
      g.fillStyle = "#c99a86";
      g.fillRect(x - 1, topY, w + 2, 1);
      // Glowing pastel neon café sign
      var sw = measureMiniText(signTxt) + 6;
      var sx = x + Math.floor((w - 7 - sw) * 0.5);
      g.fillStyle = "#241933";
      g.fillRect(sx, topY + 4, sw, 9);
      g.fillStyle = neonCol;
      g.fillRect(sx, topY + 4, sw, 1);
      g.fillRect(sx, topY + 12, sw, 1);
      drawMiniText(g, signTxt, sx + 3, topY + 6, neonCol);
      // Striped fabric awning
      var awnY = topY + 16;
      for (var ax = x - 2; ax < x + w - 5; ax += 4) {
        var idx = Math.floor((ax - x) / 4);
        g.fillStyle = (idx & 1) ? awnA : awnB;
        g.fillRect(ax, awnY, 4, 6);
        g.fillStyle = "#4d3240";
        g.fillRect(ax, awnY + 6, 4, 1);
      }
      // Warm glowing café windows & doorway
      var winY = awnY + 8;
      var winH = Math.max(8, walkTop - winY - 4);
      for (var wx = x + 4; wx < x + w - 16; wx += 18) {
        g.fillStyle = "#3a2538";
        g.fillRect(wx - 1, winY - 1, 14, winH + 2);
        g.fillStyle = "#ffdf8c";
        g.fillRect(wx, winY, 12, winH);
        g.fillStyle = "#fff6cc";
        g.fillRect(wx + 1, winY + 1, 4, winH - 2);
        g.fillStyle = "#e09f5a";
        g.fillRect(wx, winY + Math.floor(winH * 0.5), 12, 1);
      }
      // Little sidewalk cafe table with glowing lamp
      var tx = x + Math.floor(w * 0.35);
      g.fillStyle = "#4a3338";
      g.fillRect(tx, walkTop - 5, 8, 1);
      g.fillRect(tx + 3, walkTop - 4, 2, 4);
      g.fillStyle = "#ffe89e";
      g.fillRect(tx + 3, walkTop - 7, 2, 2);
    }

    var cx = Math.round(BW * 0.5);
    drawCafe(Math.max(6, cx - 186), 72, 46, "#ffd1b8", "#d69c8a", "#ff668c", "#fff5e4", "PALM", "#ff6ca6");
    drawCafe(Math.min(BW - 84, cx + 112), 76, 48, "#b8ede6", "#7eb8b5", "#32c4bc", "#fff5e4", "CAFE", "#5ef5ea");
    if (BW > 540) {
      drawCafe(Math.max(4, cx - 275), 68, 42, "#ffe2a8", "#d4ae76", "#ff8e5c", "#fff5e4", "SUN", "#ffd866");
      drawCafe(Math.min(BW - 74, cx + 206), 68, 42, "#f5c2d4", "#c48a9e", "#ff6ca6", "#fff5e4", "BAR", "#ff94be");
    }

    // Warm tiled golden-hour boardwalk promenade pavers
    var pg = g.createLinearGradient(0, walkTop, 0, BH);
    pg.addColorStop(0, "#e8c298");
    pg.addColorStop(0.55, "#d4a67d");
    pg.addColorStop(1, "#a87b60");
    g.fillStyle = pg;
    g.fillRect(0, walkTop, BW, BH - walkTop);

    // Crisp herringbone / checkered pixel stone tiles
    for (var ty = walkTop; ty < BH; ty += 6) {
      var rowI = Math.floor((ty - walkTop) / 6);
      var tw = 12 + rowI * 2;
      g.fillStyle = "rgba(105,68,52,0.22)";
      g.fillRect(0, ty, BW, 1);
      for (var tx = (rowI & 1) ? Math.floor(tw / 2) : 0; tx < BW; tx += tw) {
        g.fillStyle = "rgba(105,68,52,0.20)";
        g.fillRect(tx, ty, 1, 6);
        if (((tx + rowI) & 1) === 0) {
          g.fillStyle = "rgba(255,236,204,0.14)";
          g.fillRect(tx + 1, ty + 1, tw - 2, 4);
        }
      }
    }

    // String-light poles along boardwalk
    var poles = [];
    var poleStep = Math.max(76, Math.round(BW / 6));
    for (var px = 28; px < BW - 20; px += poleStep) {
      poles.push({ x: px, topY: walkTop - 42 });
    }

    // Palms positioned rhythmically along the coastal promenade
    var palms = [];
    var pSeed = mulberry32(2026);
    var pOffsets = [-215, -104, -56, 62, 108, 220];
    for (var k = 0; k < pOffsets.length; k++) {
      var pmx = cx + pOffsets[k];
      if (pmx < 14 || pmx > BW - 14) continue;
      palms.push({
        x: pmx,
        y: walkTop + 1,
        h: 48 + Math.floor(pSeed() * 16),
        lean: pOffsets[k] < 0 ? -0.14 - pSeed() * 0.14 : 0.14 + pSeed() * 0.14,
        ph: pSeed() * Math.PI * 2,
        len: 13 + Math.floor(pSeed() * 4)
      });
    }

    return {
      HZ: HZ,
      SUN_X: SUN_X,
      SUN_R: SUN_R,
      wallY: wallY,
      walkTop: walkTop,
      walkY: Math.round(walkTop + (walkBot - walkTop) * 0.62),
      bg: bg,
      clouds: buildCloudLayer(HZ, 404, 580, Math.round(HZ * 0.25), Math.round(HZ * 0.72), 1.0, ["#996da8", "#e67c98", "#ffad78", "#fff0a8"]),
      poles: poles,
      palms: palms
    };
  }

  function renderScene2(g, L, st, t) {
    var A = S.s2;
    var BW = L.BW, BH = L.BH, cx = Math.round(BW * 0.5);
    var i;

    g.drawImage(A.bg, 0, 0);

    // Drifting sunlit pink clouds
    var cl = A.clouds, co = ((Math.floor(t * 3.2) % cl.width) + cl.width) % cl.width;
    for (var x = -co; x < BW; x += cl.width) g.drawImage(cl, x, 0);

    // Shimmering sunset waves on ocean behind sea wall
    for (var y = A.HZ + 2; y < A.wallY - 4; y += 2) {
      var d = (y - A.HZ) / Math.max(1, A.wallY - A.HZ);
      var sx = Math.round(A.SUN_X + Math.sin(t * 2.1 + y * 0.7) * (6 + d * 8) - (10 + d * 14));
      g.fillStyle = d < 0.35 ? "rgba(255,240,170,0.68)" : "rgba(255,190,120,0.44)";
      g.fillRect(sx, y, Math.round(14 + d * 18), 1);
      var wx = Math.floor((t * (5 + d * 10) + y * 17) % 44);
      g.fillStyle = "rgba(140,242,238,0.34)";
      for (var xx = -wx; xx < BW; xx += 44) g.fillRect(xx, y + 1, 7, 1);
    }

    // Seagulls gliding peacefully over the sunset bay
    drawSeagull(g, (BW * 0.42 + t * 7) % (BW + 30) - 15, A.HZ * 0.48, t, 0.3, 1);
    drawSeagull(g, (BW * 0.68 - t * 9 + BW * 4) % (BW + 30) - 15, A.HZ * 0.60, t, 2.1, -1);

    // Swaying coastal palms
    for (i = 0; i < A.palms.length; i++) {
      var pm = A.palms[i];
      var sway = Math.sin(t * 1.55 + pm.ph) * 2.2;
      drawSwayingPalm(g, pm.x, pm.y, pm.h, pm.lean, sway, pm.len, "#4d3538", "#1e5244", "#ebb170", "#75524e");
    }

    // Festoon string-light posts + gracefully sagging garlands with twinkling golden bulbs!
    for (i = 0; i < A.poles.length; i++) {
      var pl = A.poles[i];
      g.fillStyle = "#3a2b3d";
      g.fillRect(pl.x, pl.topY, 2, A.walkTop - pl.topY + 4);
      g.fillStyle = "#e8b384";
      g.fillRect(pl.x, pl.topY, 1, A.walkTop - pl.topY + 4);
      // Warm lantern top
      g.fillStyle = "#fff4bd";
      g.fillRect(pl.x - 1, pl.topY - 2, 4, 2);
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.55;
      g.drawImage(S.glowGold, pl.x - 10, pl.topY - 12, 22, 22);
      g.globalAlpha = 1;
      g.globalCompositeOperation = "source-over";
    }

    // Catenary string lights sagging between poles
    for (i = 0; i < A.poles.length - 1; i++) {
      var pA = A.poles[i], pB = A.poles[i + 1];
      var span = pB.x - pA.x;
      for (var sx = 0; sx <= span; sx++) {
        var u = sx / Math.max(1, span);
        var sag = Math.sin(u * Math.PI) * 12;
        var ly = Math.round(pA.topY + 2 + sag);
        g.fillStyle = "#3b2c40";
        g.fillRect(pA.x + sx, ly, 1, 1);
        if (sx > 4 && sx < span - 4 && (sx % 11 === 0)) {
          var tw = 0.72 + 0.28 * Math.sin(t * 3.8 + i * 2.1 + sx * 0.4);
          var bulbCol = ((sx / 11) & 1) ? "#fff4ba" : "#ffd1a6";
          g.fillStyle = bulbCol;
          g.fillRect(pA.x + sx, ly + 1, 2, 2);
          g.globalCompositeOperation = "lighter";
          g.globalAlpha = 0.42 * tw;
          g.drawImage(S.glowGold, pA.x + sx - 7, ly - 6, 16, 16);
          g.globalAlpha = 1;
          g.globalCompositeOperation = "source-over";
        }
      }
    }

    // Warm golden lamplight pools on boardwalk tiles
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = 0.16;
    g.drawImage(S.glowGold, cx - 56, A.walkY - 26, 112, 46);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";

    // Hero Couple Choreography (Walk hand-in-hand -> Pause -> Romantic Hug & Kiss!)
    var walkY = A.walkY;
    var walkEnd = 4.4;
    if (t < walkEnd) {
      var wp = smoothstep(0, walkEnd, t);
      var pairX = lerp(cx - 72, cx, wp);
      var stridePh = t * 6.4;
      // Seryozha slightly left, Taya slightly right, holding hands in center!
      drawSeryozhaSide(g, pairX - 6, walkY, 1, stridePh, { moving: true, holdHand: 1, sunsetRim: "#ffd08a" });
      drawTayaSide(g, pairX + 6, walkY + 1, 1, stridePh + 0.35, { moving: true, holdHand: -1, t: t, sunsetRim: "#ffd08a" });
      // Linked hands warm pixel clasp
      g.fillStyle = "#f7cda8";
      g.fillRect(Math.round(pairX) - 1, walkY - 12, 3, 2);
    } else if (t < 5.1) {
      // Turning to face each other warmly under the golden string lights
      drawSeryozhaSide(g, cx - 6, walkY, 1, 0, { moving: false, holdHand: 1, sunsetRim: "#ffd08a" });
      drawTayaSide(g, cx + 6, walkY + 1, -1, 0, { moving: false, holdHand: -1, t: t, sunsetRim: "#ffd08a" });
      g.fillStyle = "#f7cda8";
      g.fillRect(cx - 1, walkY - 12, 3, 2);
    } else {
      // Sweet hug & kiss under glowing warm bulbs!
      var kissIn = smoothstep(5.1, 5.85, t);
      var kissOut = t > 9.1 ? smoothstep(9.1, 10.1, t) * 0.45 : 0;
      var kissAmt = clamp(kissIn - kissOut, 0, 1);
      // Soft romantic golden-rose glow behind them
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.30 * kissAmt;
      g.drawImage(S.glowRose, cx - 26, walkY - 38, 52, 52);
      g.globalAlpha = 1;
      g.globalCompositeOperation = "source-over";
      drawCoupleHugKiss(g, cx, walkY + 1, kissAmt, t);
    }

    // Rising pixel hearts floating gently into the warm string lights
    for (i = 0; i < st.hearts.length; i++) {
      var h = st.hearts[i];
      var ha = h.life < 0.25 ? h.life / 0.25 : Math.max(0, 1 - (h.life - h.max * 0.55) / (h.max * 0.45));
      g.globalAlpha = clamp(ha, 0, 1);
      pixelHeart(
        g,
        Math.round(h.x + Math.sin(h.life * 3.4 + h.ph) * 2.5),
        Math.round(h.y),
        1,
        h.gold ? "#ffd35c" : "#ff528a",
        h.gold ? "#fff6c2" : "#ffd6e6",
        h.gold ? "#cc8c2b" : "#bf245b"
      );
    }
    g.globalAlpha = 1;

    // Subtle foreground stone planter rail edge along bottom
    g.fillStyle = "#4d363e";
    g.fillRect(0, BH - 7, BW, 7);
    g.fillStyle = "#7a585c";
    g.fillRect(0, BH - 7, BW, 2);
  }

  /* ------------------------------------------------------------------ *
   * SCENE 3 ASSETS & RENDERER: Dream Resort Travel Montage (3A + 3B)
   * ------------------------------------------------------------------ */
  var S3A_SKY = prepStops([
    [0.00, "#243573"],
    [0.28, "#5c4d94"],
    [0.54, "#cf6488"],
    [0.78, "#ff9968"],
    [0.95, "#ffd278"],
    [1.00, "#ffe899"]
  ]);
  var S3A_SEA = prepStops([
    [0.00, "#d4858c"],
    [0.18, "#255e99"],
    [0.58, "#18477d"],
    [1.00, "#10305c"]
  ]);
  var S3B_SKY = prepStops([
    [0.00, "#24548f"],
    [0.32, "#467ead"],
    [0.62, "#d8848e"],
    [0.86, "#ffb874"],
    [1.00, "#ffe094"]
  ]);
  var S3B_SEA = prepStops([
    [0.00, "#50c4cc"],
    [0.35, "#23b8be"],
    [0.72, "#2ad9d4"],
    [1.00, "#6cf0e4"]
  ]);

  function buildScene3Assets(L) {
    var BW = L.BW, BH = L.BH;
    var cx = Math.round(BW * 0.5);

    /* --- Part 3A: Mediterranean Santorini Sunset Terrace --- */
    var hzA = Math.round(BH * 0.44);
    var railY = Math.round(BH * 0.67);
    var sunAX = Math.round(BW * 0.52), sunAR = Math.max(16, Math.round(BH * 0.11));
    var bgA = makeCanvas(BW, BH), ga = bgA.getContext("2d");
    var imgA = ga.createImageData(BW, BH);
    fillDitherBand(imgA, BW, 0, hzA, S3A_SKY, 22);
    fillDitherBand(imgA, BW, hzA, railY + 12, S3A_SEA, 16);
    ga.putImageData(imgA, 0, 0);

    // Early twilight stars
    var rA = mulberry32(3031);
    for (var s = 0; s < Math.round(BW * 0.08); s++) {
      ga.fillStyle = "rgba(255,248,228," + (0.3 + rA() * 0.5).toFixed(2) + ")";
      ga.fillRect(Math.floor(rA() * BW), Math.floor(rA() * hzA * 0.36), 1, 1);
    }
    drawSunDisc(ga, sunAX, hzA - Math.round(sunAR * 0.2), sunAR, hzA, SUN_WARM_STOPS, "255,186,120");
    ga.fillStyle = "rgba(255,235,175,0.78)";
    ga.fillRect(0, hzA - 1, BW, 1);

    // Distant volcanic caldera island silhouette on horizon
    ga.fillStyle = "#3f4673";
    for (var ix = 0; ix < BW; ix++) {
      var u1 = Math.sin((ix - cx + 40) * 0.015) * 8 + Math.sin(ix * 0.042) * 3;
      if (ix > cx - 140 && ix < cx + 120) {
        var env = Math.sin(((ix - (cx - 140)) / 260) * Math.PI);
        var mh = Math.max(0, Math.round((7 + u1 * 0.5) * env));
        if (mh > 0) ga.fillRect(ix, hzA - mh, 1, mh);
      }
    }

    // Iconic whitewashed Santorini cliffside terraces & cobalt-blue domes flanking left & right!
    function drawSantoriniCluster(baseX, baseY, flip) {
      // Terraced cliff rock base
      ga.fillStyle = "#6e5a75";
      ga.fillRect(flip ? baseX - 110 : baseX, baseY - 22, 110, 56);
      ga.fillStyle = "#4d3e59";
      ga.fillRect(flip ? baseX - 96 : baseX + 12, baseY - 12, 84, 46);

      // Whitewashed stepped cubes (3 tiers)
      var blocks = [
        { dx: 6, dy: -42, w: 34, h: 32, dome: true, domeR: 12 },
        { dx: 36, dy: -30, w: 32, h: 26, dome: false },
        { dx: 62, dy: -22, w: 30, h: 24, dome: true, domeR: 9 },
        { dx: 18, dy: -16, w: 40, h: 24, dome: false }
      ];
      for (var b = 0; b < blocks.length; b++) {
        var bl = blocks[b];
        var bx = flip ? (baseX - bl.dx - bl.w) : (baseX + bl.dx);
        var by = baseY + bl.dy;
        // White stucco facade + cool periwinkle shadow side + warm sunset rim
        ga.fillStyle = "#f2eef7";
        ga.fillRect(bx, by, bl.w, bl.h);
        ga.fillStyle = "#b8c0dc";
        ga.fillRect(flip ? bx : bx + bl.w - 6, by, 6, bl.h);
        ga.fillStyle = "#ffe6cc";
        ga.fillRect(flip ? bx + bl.w - 2 : bx, by, 2, bl.h);
        // Cobalt blue roof trim
        ga.fillStyle = "#2368cc";
        ga.fillRect(bx, by, bl.w, 2);
        // Cobalt blue dome!
        if (bl.dome) {
          var dcx = bx + Math.floor(bl.w * 0.5);
          var dr = bl.domeR;
          for (var ry = -dr; ry <= 0; ry++) {
            var rw = Math.floor(Math.sqrt(dr * dr - ry * ry));
            ga.fillStyle = "#1d5ec2";
            ga.fillRect(dcx - rw, by + ry, rw * 2 + 1, 1);
            ga.fillStyle = "#3584eb";
            ga.fillRect(dcx - rw + 1, by + ry, Math.max(1, rw), 1);
            ga.fillStyle = "#80c2ff";
            ga.fillRect(dcx - Math.floor(rw * 0.7), by + ry, Math.max(1, Math.floor(rw * 0.35)), 1);
          }
          // Little white finial
          ga.fillStyle = "#ffffff";
          ga.fillRect(dcx, by - dr - 3, 1, 3);
          ga.fillRect(dcx - 1, by - dr - 2, 3, 1);
        }
        // Arched warm glowing windows & cobalt shutters
        for (var wx = bx + 5; wx < bx + bl.w - 11; wx += 11) {
          ga.fillStyle = "#2265c7";
          ga.fillRect(wx - 1, by + 6, 7, 8);
          ga.fillStyle = "#ffe08c";
          ga.fillRect(wx, by + 7, 5, 7);
          ga.fillStyle = "#fff7cc";
          ga.fillRect(wx + 1, by + 8, 2, 5);
        }
      }

      // Cascading magenta bougainvillea blossoms along white cliff wall
      var bRnd = mulberry32(flip ? 77 : 55);
      for (var f = 0; f < 34; f++) {
        var fx = flip ? (baseX - 10 - Math.floor(bRnd() * 88)) : (baseX + 10 + Math.floor(bRnd() * 88));
        var fy = baseY - 22 + Math.floor(bRnd() * 24);
        ga.fillStyle = bRnd() < 0.35 ? "#266e46" : (bRnd() < 0.72 ? "#eb3682" : "#ff7db6");
        ga.fillRect(fx, fy, 3, 2);
      }
    }

    drawSantoriniCluster(0, railY + 2, false);
    drawSantoriniCluster(BW, railY + 2, true);

    // Foreground sunlit whitewashed stone balcony & Mediterranean tiled floor
    ga.fillStyle = "#fff1de"; ga.fillRect(0, railY, BW, 2);
    ga.fillStyle = "#e6dfeb"; ga.fillRect(0, railY + 2, BW, 6);
    ga.fillStyle = "#b3b8d4"; ga.fillRect(0, railY + 8, BW, 4);
    // Cobalt tile mosaic accent strip along balcony parapet
    for (var mx = 0; mx < BW; mx += 8) {
      ga.fillStyle = "#246ad1";
      ga.fillRect(mx + 2, railY + 4, 4, 2);
    }
    // Warm limestone terrace floor
    var fgA = ga.createLinearGradient(0, railY + 12, 0, BH);
    fgA.addColorStop(0, "#d9c8c4");
    fgA.addColorStop(1, "#a692a1");
    ga.fillStyle = fgA;
    ga.fillRect(0, railY + 12, BW, BH - railY - 12);
    for (var ty = railY + 16; ty < BH; ty += 8) {
      ga.fillStyle = "rgba(84,68,94,0.18)";
      ga.fillRect(0, ty, BW, 1);
      for (var tx = (ty & 8) ? 8 : 0; tx < BW; tx += 18) {
        ga.fillRect(tx, ty, 1, 8);
      }
    }
    // Wrought-iron terrace lanterns on stone pedestals
    var lanternXs = [cx - 78, cx + 74];
    for (var li = 0; li < lanternXs.length; li++) {
      var lx = lanternXs[li];
      ga.fillStyle = "#f2ebf5"; ga.fillRect(lx - 4, railY - 3, 9, 5);
      ga.fillStyle = "#2b283b"; ga.fillRect(lx - 2, railY - 11, 5, 8);
      ga.fillStyle = "#ffdf82"; ga.fillRect(lx - 1, railY - 10, 3, 6);
      ga.fillStyle = "#fff8d6"; ga.fillRect(lx, railY - 9, 1, 4);
      ga.fillStyle = "#2b283b"; ga.fillRect(lx - 3, railY - 12, 7, 1);
      ga.fillRect(lx - 1, railY - 14, 3, 2);
    }

    /* --- Part 3B: Tropical Island Cove & Lantern Cabana --- */
    var hzB = Math.round(BH * 0.43);
    var shoreY = Math.round(BH * 0.69);
    var bgB = makeCanvas(BW, BH), gb = bgB.getContext("2d");
    var imgB = gb.createImageData(BW, BH);
    fillDitherBand(imgB, BW, 0, hzB, S3B_SKY, 20);
    fillDitherBand(imgB, BW, hzB, shoreY + 4, S3B_SEA, 16);
    gb.putImageData(imgB, 0, 0);

    // Crescent moon & stars in upper twilight sky
    var rB = mulberry32(3032);
    for (s = 0; s < Math.round(BW * 0.08); s++) {
      gb.fillStyle = "rgba(255,250,235," + (0.3 + rB() * 0.55).toFixed(2) + ")";
      gb.fillRect(Math.floor(rB() * BW), Math.floor(rB() * hzB * 0.42), 1, 1);
    }
    var mX = Math.round(BW * 0.22), mY = Math.round(hzB * 0.28);
    disk(gb, mX, mY, 7, "#fff4c7");
    disk(gb, mX + 3, mY - 1, 6, "#2c5d94");

    // Lush distant volcanic island silhouette
    gb.fillStyle = "#20595c";
    for (ix = 0; ix < BW; ix++) {
      var distL = Math.abs(ix - BW * 0.32);
      if (distL < 85) {
        var ih = Math.round(Math.cos((distL / 85) * Math.PI * 0.5) * 18);
        gb.fillRect(ix, hzB - ih, 1, ih + 1);
      }
      var distR = Math.abs(ix - BW * 0.72);
      if (distR < 65) {
        var ih2 = Math.round(Math.cos((distR / 65) * Math.PI * 0.5) * 13);
        gb.fillRect(ix, hzB - ih2, 1, ih2 + 1);
      }
    }

    // Golden curving sandy cove beach
    var sandGrad = gb.createLinearGradient(0, shoreY, 0, BH);
    sandGrad.addColorStop(0, "#c99b63"); // wet glistening surf sand
    sandGrad.addColorStop(0.22, "#f0c87f");
    sandGrad.addColorStop(0.65, "#e6b86e");
    sandGrad.addColorStop(1, "#c49456");
    gb.fillStyle = sandGrad;
    gb.fillRect(0, shoreY, BW, BH - shoreY);
    // Warm sand pixel grain
    for (s = 0; s < Math.round(BW * 1.4); s++) {
      var gx = Math.floor(rB() * BW), gy = shoreY + 4 + Math.floor(rB() * Math.max(1, BH - shoreY - 5));
      gb.fillStyle = rB() < 0.5 ? "rgba(255,240,196,0.34)" : "rgba(148,100,54,0.22)";
      gb.fillRect(gx, gy, 2, 1);
    }

    // Cozy lantern-lit thatched tropical beach cabana on right
    var cabX = Math.min(BW - 84, cx + 82), cabY = shoreY + 12;
    // Wooden raised deck
    gb.fillStyle = "#7a4e32"; gb.fillRect(cabX - 4, cabY - 4, 68, 5);
    gb.fillStyle = "#a67048"; gb.fillRect(cabX - 4, cabY - 5, 68, 2);
    // Bamboo corner posts
    gb.fillStyle = "#8a5a36";
    gb.fillRect(cabX + 2, cabY - 34, 3, 30);
    gb.fillRect(cabX + 55, cabY - 34, 3, 30);
    gb.fillRect(cabX + 28, cabY - 32, 2, 27);
    // Soft flowing sheer white curtains
    gb.fillStyle = "#f2ebdf";
    gb.fillRect(cabX + 5, cabY - 32, 6, 26);
    gb.fillRect(cabX + 49, cabY - 32, 6, 26);
    gb.fillStyle = "#d9cdb8";
    gb.fillRect(cabX + 9, cabY - 32, 2, 25);
    // Cozy beach day-bed pillows inside cabana
    gb.fillStyle = "#fff5e6"; gb.fillRect(cabX + 14, cabY - 10, 32, 5);
    gb.fillStyle = "#ff789c"; gb.fillRect(cabX + 16, cabY - 13, 8, 4);
    gb.fillStyle = "#42ded4"; gb.fillRect(cabX + 36, cabY - 13, 8, 4);
    // Thatched palm-frond pitched roof
    for (var ry = 0; ry < 16; ry++) {
      var pad = Math.round((15 - ry) * 1.6);
      gb.fillStyle = (ry & 1) ? "#b88446" : "#9c6b36";
      gb.fillRect(cabX - 8 + pad, cabY - 34 - ry, 76 - pad * 2, 1);
      gb.fillStyle = "#e0b16a";
      gb.fillRect(cabX - 8 + pad, cabY - 34 - ry, Math.max(2, Math.floor((76 - pad * 2) * 0.35)), 1);
    }
    // Hanging glowing rattan lanterns under cabana eaves
    gb.fillStyle = "#ffdf82";
    gb.fillRect(cabX + 18, cabY - 30, 4, 5);
    gb.fillRect(cabX + 38, cabY - 30, 4, 5);
    gb.fillStyle = "#fff9d6";
    gb.fillRect(cabX + 19, cabY - 29, 2, 3);
    gb.fillRect(cabX + 39, cabY - 29, 2, 3);

    var palmsB = [
      { x: Math.max(18, cx - 155), y: shoreY + 10, h: 52, lean: 0.22, ph: 0.4, len: 14 },
      { x: Math.max(38, cx - 122), y: shoreY + 6, h: 38, lean: -0.18, ph: 2.0, len: 11 },
      { x: Math.min(BW - 18, cabX + 66), y: shoreY + 14, h: 56, lean: -0.24, ph: 1.3, len: 15 }
    ];

    var fireflies = [];
    for (s = 0; s < 16; s++) {
      fireflies.push({
        x: Math.round(rB() * BW),
        y: Math.round(hzB + rB() * (BH - hzB - 14)),
        ph: rB() * Math.PI * 2,
        sp: 0.7 + rB() * 1.1
      });
    }

    return {
      hzA: hzA,
      railY: railY,
      sunAX: sunAX,
      sunAR: sunAR,
      lanternXs: lanternXs,
      bgA: bgA,
      hzB: hzB,
      shoreY: shoreY,
      cabX: cabX,
      cabY: cabY,
      bgB: bgB,
      palmsB: palmsB,
      fireflies: fireflies
    };
  }

  function renderScene3A(g, L, t) {
    var A = S.s3, BW = L.BW, cx = Math.round(BW * 0.5);
    g.drawImage(A.bgA, 0, 0);

    // Sparkling Mediterranean twilight sea waves
    for (var y = A.hzA + 2; y < A.railY - 1; y += 2) {
      var d = (y - A.hzA) / Math.max(1, A.railY - A.hzA);
      var sw = Math.round(A.sunAR * (0.6 + d * 1.0) * (0.45 + 0.35 * Math.sin(t * 2.5 + y * 0.7)));
      var sx = Math.round(A.sunAX - sw * 0.5 + Math.sin(t * 1.6 + y * 0.4) * 5);
      g.fillStyle = d < 0.35 ? "rgba(255,235,168,0.68)" : "rgba(255,176,120,0.40)";
      g.fillRect(sx, y, sw, 1);
      // Twinkling azure sparkles
      var off = Math.floor((t * 6 + y * 23) % 48);
      g.fillStyle = "rgba(130,196,255,0.28)";
      for (var wx = -off; wx < BW; wx += 48) g.fillRect(wx, y + 1, 5, 1);
    }

    // Glowing terrace lantern halos
    g.globalCompositeOperation = "lighter";
    for (var li = 0; li < A.lanternXs.length; li++) {
      var flk = 0.62 + 0.16 * Math.sin(t * 5.2 + li * 2.1);
      g.globalAlpha = flk;
      g.drawImage(S.glowGold, A.lanternXs[li] - 14, A.railY - 21, 28, 28);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";

    // Seryozha & Taya leaning happily together on the Santorini balcony rail overlooking the sunset!
    var fy = A.railY + 23;
    // Cozy wrought-iron Mediterranean bistro table with twilight glasses to the right
    var tbX = cx + 30;
    g.fillStyle = "#2b283b";
    g.fillRect(tbX, fy - 11, 12, 2);
    g.fillRect(tbX + 5, fy - 9, 2, 9);
    g.fillRect(tbX + 2, fy - 1, 8, 1);
    g.fillStyle = "#ffe8b2";
    g.fillRect(tbX + 2, fy - 14, 2, 3);
    g.fillRect(tbX + 8, fy - 14, 2, 3);
    g.fillStyle = "#ff688c";
    g.fillRect(tbX + 2, fy - 13, 2, 1);
    g.fillRect(tbX + 8, fy - 13, 2, 1);

    // Seryozha (left, arm warmly around Taya)
    drawSeryozhaSide(g, cx - 7, fy, 1, 0, { moving: false, sunsetRim: "#ffd494" });
    // Taya (right, leaning happily close to Seryozha)
    drawTayaSide(g, cx + 5, fy + 1, -1, 0, { moving: false, t: t, sunsetRim: "#ffd494" });

    // Seryozha raises compact pixel camera for a sunset photo at t = 2.1..3.8s!
    if (t >= 2.0 && t <= 4.1) {
      var camX = cx - 1, camY = fy - 19;
      g.fillStyle = PAL_SERYOZHA.skin;
      g.fillRect(cx - 4, fy - 17, 4, 2);
      g.fillStyle = "#262a38";
      g.fillRect(camX, camY, 5, 4);
      g.fillStyle = "#b2e6ff";
      g.fillRect(camX + 2, camY + 1, 2, 2);
      g.fillStyle = "#e8edf7";
      g.fillRect(camX + 1, camY - 1, 2, 1);
    }

    // Crisp sparkling camera flash around t = 2.85..3.45s!
    if (t >= 2.82 && t <= 3.55) {
      var ft = (t - 2.82) / 0.73;
      var flash = ft < 0.16 ? ft / 0.16 : Math.pow(1 - (ft - 0.16) / 0.84, 2.2);
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = clamp(flash * 0.92, 0, 1);
      g.drawImage(S.glowWhite, cx - 34, fy - 52, 72, 72);
      g.fillStyle = "rgba(255,252,240," + (flash * 0.42).toFixed(2) + ")";
      g.fillRect(0, 0, BW, L.BH);
      g.globalAlpha = 1;
      g.globalCompositeOperation = "source-over";
      if (flash > 0.2) {
        drawSparkleStar(g, cx + 2, fy - 18, Math.round(2 + flash * 6), "#fff7cc", "#ffffff");
        drawSparkleStar(g, cx - 10, fy - 27, Math.round(1 + flash * 3), "#ffd4ec", "#ffffff");
        drawSparkleStar(g, cx + 14, fy - 24, Math.round(1 + flash * 3), "#c7f2ff", "#ffffff");
      }
    }

    // Cute floating hearts above couple
    var hY = fy - 30 - ((t * 7) % 18);
    var hA = clamp(1 - ((t * 7) % 18) / 18, 0, 1);
    g.globalAlpha = hA * 0.9;
    pixelHeart(g, Math.round(cx - 3 + Math.sin(t * 3) * 2), Math.round(hY), 1, "#ff5c93", "#ffd9e8", "#c2245b");
    g.globalAlpha = 1;
  }

  /* ------------------------------------------------------------------ *
   * Analytic 2-Bone IK Zero-Slide Hand-in-Hand Beach Run (v147)
   * Authentic 16-bit Seryozha & Taya upper bodies + 1px-outlined
   * constant-length 2-bone IK limbs, exact zero-slide foot trajectory,
   * and synchronized toe-off sand spray (0 getImageData).
   * ------------------------------------------------------------------ */
  var BEACH_START = 5.0, BEACH_SPEED = 32;
  var STRIDE = 24, BEACH_STANCE = 0.44, BEACH_HALF_SPAN = 0.5 * BEACH_STANCE * STRIDE;
  var RUN_W = 86, RUN_H = 60, RUN_CX = 43, RUN_FOOT = 53;
  var LEG_L1 = 5.8, LEG_L2 = 5.7, ARM_L1 = 4.6, ARM_L2 = 4.3;
  var CLASP_L1 = 5.6, CLASP_L2 = 5.4;
  var runners = [
    {
      // Seryozha (left): curly medium-brown hair, blue-grey eyes, all-black polo & cuffed black trousers
      x: -10.5, y: -1, phase: 0, hx: 17, hy: 35, shOffY: -9.6,
      hi: "#ffe2c6", skin: "#f6c8a2", shade: "#d99d78", edge: "#542a22",
      farSkin: "#dfb08b", farShade: "#be8362", farEdge: "#44211b",
      legHi: "#353b52", legMid: "#1b1e2b", legSh: "#11131c", legEdge: "#08090e",
      farLegMid: "#141722", farLegSh: "#0c0e15", farLegEdge: "#07080c",
      sleeveHi: "#32384c", sleeveMid: "#181b26", sleeveSh: "#0f1119", sleeveEdge: "#08090e",
      farSleeveMid: "#12151f", farSleeveSh: "#0b0d14", farSleeveEdge: "#07080c",
      legCuffT: 0.44, sleeveT: 0.56, sleeveForeT: 0
    },
    {
      // Taya (right): shoulder-length light-brown hair, hazel eyes, dark-navy sweater & cuffed light-blue jeans
      x: 11.0, y: 1, phase: 3, hx: 17, hy: 35, shOffY: -9.1,
      hi: "#ffead8", skin: "#fbd4b6", shade: "#dfa584", edge: "#592b2c",
      farSkin: "#e6b89c", farShade: "#c78b72", farEdge: "#472224",
      legHi: "#b8d6f5", legMid: "#8cb0d6", legSh: "#6386ad", legEdge: "#2d3f59",
      farLegMid: "#7396bc", farLegSh: "#4f6f94", farLegEdge: "#23334a",
      sleeveHi: "#35456e", sleeveMid: "#1f2842", sleeveSh: "#13192b", sleeveEdge: "#0b0e1a",
      farSleeveMid: "#182036", farSleeveSh: "#0f1424", farSleeveEdge: "#090c17",
      legCuffT: 0.46, sleeveT: 1.0, sleeveForeT: 0.62
    }
  ];
  var beachFrames = [];
  var limbMask = new Uint8Array(RUN_W * RUN_H);

  function beachUpper(d) {
    var a = runners[d];
    if (a.upper) return a.upper;
    var c = makeCanvas(34, 48), g = c.getContext("2d");
    var ps = PAL_SERYOZHA, pt = PAL_TAYA;
    if (d === 0) {
      // Seryozha upper body (origin hip hx=17, hy=35; facing right, 1px crisp dark outlines)
      // Trousers hip socket cap (hides IK leg joins cleanly)
      g.fillStyle = "#08090e";
      g.fillRect(12, 33, 10, 4);
      g.fillStyle = "#1b1e2b";
      g.fillRect(13, 34, 8, 2);
      g.fillStyle = "#353b52";
      g.fillRect(19, 34, 2, 2);
      // Black belt + silver buckle
      g.fillStyle = "#0a0b10";
      g.fillRect(13, 33, 8, 1);
      g.fillStyle = ps.buckle;
      g.fillRect(18, 33, 2, 1);
      // All-black polo torso with crisp 1px outline & sunlit chest shading
      g.fillStyle = "#08090e";
      g.fillRect(12, 23, 10, 10);
      g.fillStyle = ps.polo;
      g.fillRect(13, 24, 8, 9);
      g.fillStyle = ps.poloSh;
      g.fillRect(13, 25, 2, 8);
      g.fillStyle = ps.poloHi;
      g.fillRect(18, 24, 3, 7);
      // Crisp polo collar & subtle placket
      g.fillStyle = "#32384c";
      g.fillRect(15, 23, 5, 2);
      g.fillStyle = "#0c0e14";
      g.fillRect(19, 25, 1, 2);
      // Neck
      g.fillStyle = a.edge;
      g.fillRect(15, 21, 5, 2);
      g.fillStyle = ps.skinSh;
      g.fillRect(16, 22, 3, 2);
      // Head (3/4 joyful running profile, facing right)
      g.fillStyle = a.edge;
      g.fillRect(13, 15, 9, 7);
      g.fillRect(14, 14, 7, 9);
      g.fillStyle = ps.skin;
      g.fillRect(14, 15, 7, 7);
      g.fillStyle = ps.skinHi;
      g.fillRect(18, 16, 3, 4);
      g.fillStyle = ps.skinSh;
      g.fillRect(14, 20, 4, 2);
      // Expressive brow, blue-grey eye, warm blush & joyful smile
      g.fillStyle = ps.hairOut;
      g.fillRect(18, 16, 3, 1);
      g.fillStyle = ps.eyeDark;
      g.fillRect(19, 17, 1, 1);
      g.fillStyle = ps.eye;
      g.fillRect(19, 18, 1, 1);
      g.fillStyle = "#eb9c86";
      g.fillRect(18, 19, 1, 1);
      g.fillStyle = "#c46e5d";
      g.fillRect(19, 20, 2, 1);
      // Fluffy curly medium-brown hair (voluminous crown, cleanly tapered at nape, sunset rim)
      g.fillStyle = ps.hairOut;
      g.fillRect(12, 11, 10, 4);
      g.fillRect(13, 10, 3, 1);
      g.fillRect(17, 10, 3, 1);
      g.fillRect(11, 13, 4, 6);
      g.fillRect(18, 13, 5, 3);
      g.fillStyle = ps.hairMid;
      g.fillRect(12, 12, 9, 3);
      g.fillRect(12, 14, 3, 4);
      g.fillRect(18, 14, 4, 2);
      // Individual curl ringlet highlights + golden sunset rim
      g.fillStyle = ps.hairHi;
      g.fillRect(13, 11, 2, 1);
      g.fillRect(17, 11, 2, 1);
      g.fillRect(15, 13, 2, 1);
      g.fillRect(12, 15, 2, 2);
      g.fillRect(19, 14, 2, 1);
      g.fillStyle = ps.hairGold;
      g.fillRect(14, 11, 1, 1);
      g.fillRect(18, 11, 1, 1);
      g.fillRect(20, 14, 1, 1);
      g.fillStyle = "#ffe0a3";
      g.fillRect(21, 13, 1, 2);
    } else {
      // Taya upper body (origin hip hx=17, hy=35; facing right, 1px crisp dark outlines)
      // Light-blue jeans waistband cap (hides IK denim leg joins cleanly)
      g.fillStyle = a.legEdge;
      g.fillRect(13, 33, 9, 4);
      g.fillStyle = pt.jeans;
      g.fillRect(14, 34, 7, 2);
      g.fillStyle = pt.jeansHi;
      g.fillRect(18, 34, 3, 2);
      g.fillStyle = pt.jeansSh;
      g.fillRect(14, 34, 2, 2);
      // Signature 1px white tee hem peeking out between navy sweater and light-blue jeans!
      g.fillStyle = pt.teeHem;
      g.fillRect(14, 33, 7, 1);
      g.fillStyle = "#c8d2e3";
      g.fillRect(14, 33, 2, 1);
      // Cozy dark-navy oversized knit sweater with 1px outline & sunlit highlight
      g.fillStyle = a.sleeveEdge;
      g.fillRect(12, 24, 10, 9);
      g.fillStyle = pt.sweater;
      g.fillRect(13, 25, 8, 8);
      g.fillStyle = pt.sweaterSh;
      g.fillRect(13, 26, 2, 7);
      g.fillStyle = pt.sweaterHi;
      g.fillRect(18, 25, 3, 6);
      // Delicate gold pendant necklace glint
      g.fillStyle = "#c99834";
      g.fillRect(18, 26, 1, 1);
      g.fillStyle = pt.pendant;
      g.fillRect(19, 27, 1, 1);
      // Neck
      g.fillStyle = a.edge;
      g.fillRect(15, 22, 4, 3);
      g.fillStyle = pt.skinSh;
      g.fillRect(16, 23, 2, 2);
      // Head (slightly slimmer & shorter than Seryozha, joyful running smile)
      g.fillStyle = a.edge;
      g.fillRect(13, 16, 8, 7);
      g.fillRect(14, 15, 6, 8);
      g.fillStyle = pt.skin;
      g.fillRect(14, 16, 6, 7);
      g.fillStyle = pt.skinHi;
      g.fillRect(17, 17, 3, 4);
      g.fillStyle = pt.skinSh;
      g.fillRect(14, 21, 3, 2);
      // Expressive dark lash, warm hazel eye, rosy cheek & happy smile
      g.fillStyle = pt.lash;
      g.fillRect(18, 18, 2, 1);
      g.fillStyle = pt.eye;
      g.fillRect(19, 19, 1, 1);
      g.fillStyle = "#f29ca6";
      g.fillRect(18, 20, 1, 1);
      g.fillStyle = "#db7984";
      g.fillRect(19, 21, 1, 1);
      // Flowing shoulder-length light-brown / dirty-blonde hair swept gently back by sea breeze!
      g.fillStyle = pt.hairOut;
      g.fillRect(13, 12, 8, 4);
      g.fillRect(11, 14, 5, 11);
      g.fillRect(9, 20, 5, 7);
      g.fillRect(8, 24, 5, 3);
      g.fillStyle = pt.hairMid;
      g.fillRect(13, 13, 7, 3);
      g.fillRect(12, 15, 4, 9);
      g.fillRect(10, 20, 4, 6);
      g.fillRect(9, 24, 4, 2);
      // Silky sunlit blonde-brown strands & golden sunset rim
      g.fillStyle = pt.hairHi;
      g.fillRect(14, 13, 4, 1);
      g.fillRect(13, 16, 2, 7);
      g.fillRect(11, 21, 2, 4);
      g.fillStyle = pt.hairGold;
      g.fillRect(15, 14, 3, 1);
      g.fillRect(13, 17, 1, 4);
      g.fillRect(10, 24, 2, 1);
      // Soft face-framing dirty-blonde side strand to collarbone
      g.fillStyle = pt.hairMid;
      g.fillRect(15, 17, 1, 7);
      g.fillStyle = pt.hairHi;
      g.fillRect(15, 18, 1, 4);
      g.fillStyle = "#ffe4a8";
      g.fillRect(20, 14, 1, 2);
    }
    return a.upper = c;
  }

  function runnerBob(u) {
    // Lowest (+0.6px down) at mid-stance absorption (u=0.22, 0.72);
    // Highest (-0.9px up) during light flight after push-off (u=0.47, 0.97).
    return -0.15 + 0.75 * Math.cos(4 * Math.PI * (u - 0.22));
  }

  function hermite(p0, m0, p1, m1, t) {
    var t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * p0 + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * p1 + (t3 - t2) * m1;
  }

  // Exact zero-slide barefoot jog trajectory for a single leg at cycle u in [0, 1).
  function beachFootPose(u) {
    var ankleX, ankleY, toeX, toeY, planted = false;
    if (u < BEACH_STANCE) {
      planted = true;
      var ballX = BEACH_HALF_SPAN - u * STRIDE; // recedes 1px per 1px world travel -> zero sliding
      var roll = smoothstep(0.28, BEACH_STANCE, u);
      ankleX = ballX - 0.7 - 0.2 * roll;
      ankleY = 1.2 + 1.8 * roll;
      toeX = ballX + 2.0;
      toeY = 0.4;
    } else {
      var w = (u - BEACH_STANCE) / (1 - BEACH_STANCE);
      ankleX = hermite(-BEACH_HALF_SPAN - 0.9, -3.0, BEACH_HALF_SPAN - 0.7, -3.0, w);
      ankleY = lerp(3.0, 1.2, w) + 2.1 * Math.sin(Math.PI * w) * (1.12 - 0.30 * w);
      var lift = smoothstep(0, 0.72, w);
      toeX = ankleX + lerp(1.9, 2.5, lift);
      toeY = Math.max(0.4, ankleY - lerp(2.1, 0.8, lift));
    }
    return { ax: ankleX, ay: ankleY, tx: toeX, ty: toeY, planted: planted };
  }

  // Analytic 2-bone IK in screen coords (+x right, +y down). bendDir: +1 forward (knee), -1 back/down (elbow).
  function solve2BoneIK(x0, y0, x1, y1, L1, L2, bendDir) {
    var dx = x1 - x0, dy = y1 - y0;
    var d = Math.hypot(dx, dy);
    var minD = Math.abs(L1 - L2) + 0.4;
    var maxD = (L1 + L2) * 0.992;
    if (d < 1e-4) { dx = 0; dy = 1; d = 1; }
    var ux = dx / d, uy = dy / d;
    var cd = clamp(d, minD, maxD);
    var a = (L1 * L1 - L2 * L2 + cd * cd) / (2 * cd);
    var h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    var jx = x0 + ux * a + bendDir * uy * h;
    var jy = y0 + uy * a - bendDir * ux * h;
    var ex = d > maxD ? x0 + ux * maxD : x1;
    var ey = d > maxD ? y0 + uy * maxD : y1;
    return [jx, jy, ex, ey];
  }

  // Stamp tapered limb capsules into limbMask (1=skin, 2=pants/jeans, 3=polo/sweater sleeve)
  // and flush crisp 1px-outlined shaded pixels onto g.
  function renderPixelLimb(g, segs, a, near, clampY, skipTopY) {
    var minX = RUN_W, maxX = -1, minY = RUN_H, maxY = -1;
    var i, x, y;
    for (i = 0; i < segs.length; i++) {
      var s = segs[i];
      var pad = Math.ceil(Math.max(s.r0, s.r1) + 2);
      var bx0 = Math.max(1, Math.floor(Math.min(s.x0, s.x1) - pad));
      var bx1 = Math.min(RUN_W - 2, Math.ceil(Math.max(s.x0, s.x1) + pad));
      var by0 = Math.max(1, Math.floor(Math.min(s.y0, s.y1) - pad));
      var by1 = Math.min(RUN_H - 2, Math.ceil(Math.max(s.y0, s.y1) + pad));
      if (clampY != null && by1 > clampY) by1 = clampY;
      if (bx0 < minX) minX = bx0;
      if (bx1 > maxX) maxX = bx1;
      if (by0 < minY) minY = by0;
      if (by1 > maxY) maxY = by1;
      var vx = s.x1 - s.x0, vy = s.y1 - s.y0;
      var len2 = vx * vx + vy * vy || 1e-6;
      var cVal = s.clothVal || 0;
      var cT = s.clothT || 0;
      for (y = by0; y <= by1; y++) {
        for (x = bx0; x <= bx1; x++) {
          var t = clamp(((x - s.x0) * vx + (y - s.y0) * vy) / len2, 0, 1);
          var px = s.x0 + vx * t, py = s.y0 + vy * t;
          var dist = Math.hypot(x - px, y - py);
          var r = lerp(s.r0, s.r1, t);
          if (cVal && cT > 0 && t <= cT && dist <= r + 0.30) {
            limbMask[y * RUN_W + x] = cVal;
          } else if (dist <= r && limbMask[y * RUN_W + x] < 2) {
            limbMask[y * RUN_W + x] = 1;
          }
        }
      }
    }
    if (maxX < minX || maxY < minY) return;

    var ox0 = Math.max(0, minX - 1), ox1 = Math.min(RUN_W - 1, maxX + 1);
    var oy0 = Math.max(0, minY - 1), oy1 = Math.min(RUN_H - 1, maxY + 1);
    var skinEdge = near ? a.edge : a.farEdge;
    var skinMid = near ? a.skin : a.farSkin;
    var skinHi = near ? a.hi : a.farSkin;
    var skinSh = near ? a.shade : a.farShade;
    var legEdge = near ? a.legEdge : a.farLegEdge;
    var legMid = near ? a.legMid : a.farLegMid;
    var legHi = near ? a.legHi : a.farLegMid;
    var legSh = near ? a.legSh : a.farLegSh;
    var slEdge = near ? a.sleeveEdge : a.farSleeveEdge;
    var slMid = near ? a.sleeveMid : a.farSleeveMid;
    var slHi = near ? a.sleeveHi : a.farSleeveMid;
    var slSh = near ? a.sleeveSh : a.farSleeveSh;

    for (y = oy0; y <= oy1; y++) {
      var rowOff = y * RUN_W;
      for (x = ox0; x <= ox1; x++) {
        var v = limbMask[rowOff + x];
        if (v === 0) {
          if (skipTopY != null && y <= skipTopY) continue;
          var nU = y > 0 ? limbMask[rowOff - RUN_W + x] : 0;
          var nD = y < RUN_H - 1 ? limbMask[rowOff + RUN_W + x] : 0;
          var nL = x > 0 ? limbMask[rowOff + x - 1] : 0;
          var nR = x < RUN_W - 1 ? limbMask[rowOff + x + 1] : 0;
          var adj = Math.max(nU, nD, nL, nR);
          if (adj > 0) {
            g.fillStyle = adj === 3 ? slEdge : adj === 2 ? legEdge : skinEdge;
            g.fillRect(x, y, 1, 1);
          }
        } else {
          var up0 = y > 0 ? limbMask[rowOff - RUN_W + x] === 0 : true;
          var dn0 = y < RUN_H - 1 ? limbMask[rowOff + RUN_W + x] === 0 : true;
          var lt0 = x > 0 ? limbMask[rowOff + x - 1] === 0 : true;
          var rt0 = x < RUN_W - 1 ? limbMask[rowOff + x + 1] === 0 : true;
          if (v === 3) {
            g.fillStyle = (up0 || rt0) && !dn0 ? slHi : (lt0 || dn0) ? slSh : slMid;
          } else if (v === 2) {
            g.fillStyle = (up0 || rt0) && !dn0 ? legHi : (lt0 || dn0) ? legSh : legMid;
          } else {
            g.fillStyle = (up0 || rt0) && !dn0 ? skinHi : (lt0 || dn0) ? skinSh : skinMid;
          }
          g.fillRect(x, y, 1, 1);
        }
      }
    }
    for (y = minY; y <= maxY; y++) {
      var rOff = y * RUN_W;
      for (x = minX; x <= maxX; x++) limbMask[rOff + x] = 0;
    }
  }

  function beachPairFrame(phase) {
    if (beachFrames[phase]) return beachFrames[phase];
    if (!beachUpper(0) || !beachUpper(1)) return null;
    var c = makeCanvas(RUN_W, RUN_H), g = c.getContext("2d");

    var u0 = ((phase + runners[0].phase) % STRIDE) / STRIDE;
    var u1 = ((phase + runners[1].phase) % STRIDE) / STRIDE;
    var bob0 = runnerBob(u0), bob1 = runnerBob(u1);
    var ground0 = RUN_FOOT + runners[0].y, ground1 = RUN_FOOT + runners[1].y;
    var hip0 = ground0 - 11.9 + bob0, hip1 = ground1 - 11.9 + bob1;
    var sh0Y = hip0 + runners[0].shOffY, sh1Y = hip1 + runners[1].shOffY;

    // Smoothly synchronized clasped hands hanging naturally at waist height between them.
    var uMid = ((phase + 1.5) % STRIDE) / STRIDE;
    var claspX = RUN_CX + 0.4 + Math.sin(2 * Math.PI * uMid) * 1.2;
    var claspY = 0.5 * (sh0Y + sh1Y) + 5.2 + Math.cos(4 * Math.PI * uMid) * 0.4;

    function drawRunnerLeg(d, near) {
      var a = runners[d];
      var u = d === 0 ? u0 : u1;
      var q = (u + (near ? 0 : 0.5)) % 1;
      var x = RUN_CX + a.x + (d === 0 ? (near ? -0.6 : 1.0) : (near ? 0.2 : 1.5));
      var ground = d === 0 ? ground0 : ground1;
      var hipY = (d === 0 ? hip0 : hip1) - 0.8;
      var fp = beachFootPose(q);
      var ik = solve2BoneIK(x, hipY, x + fp.ax, ground - fp.ay, LEG_L1, LEG_L2, 1);
      var tx = ik[2] + (fp.tx - fp.ax), ty = ik[3] + (fp.ay - fp.ty);
      var segs = [
        { x0: x, y0: hipY, x1: ik[0], y1: ik[1], r0: 1.72, r1: 1.24, clothVal: 2, clothT: 1.0 },
        { x0: ik[0], y0: ik[1], x1: ik[2], y1: ik[3], r0: 1.22, r1: 0.92, clothVal: 2, clothT: a.legCuffT },
        { x0: ik[2], y0: ik[3], x1: tx, y1: ty, r0: 0.92, r1: 0.78 }
      ];
      renderPixelLimb(g, segs, a, near, ground - 1, null);
    }

    // True 3/4 RPG shoulder orientation (facing right):
    //   Screen-LEFT shoulder = NEAR side (drawn IN FRONT of torso)
    //   Screen-RIGHT shoulder = FAR side (drawn BEHIND torso)
    //   Seryozha (left):  screen-left (NEAR) = free swinging arm;  screen-right (FAR) = clasped arm
    //   Taya (right):     screen-left (NEAR) = clasped arm;        screen-right (FAR) = free swinging arm
    function drawFreeArm(d) {
      var a = runners[d];
      var near = d === 0;
      var u = d === 0 ? u0 : u1;
      var legQ = (u + (near ? 0 : 0.5)) % 1;
      var swing = Math.sin(2 * Math.PI * (legQ - 0.22));
      var s01 = (swing + 1) * 0.5;
      var sx = RUN_CX + a.x + (near ? -3.4 : 3.0);
      var sy = (d === 0 ? sh0Y : sh1Y);
      var th1 = near ? lerp(-0.62, 0.18, s01) : lerp(-0.50, 0.44, s01);
      var bend = near ? lerp(0.42, 0.98, s01) : lerp(0.75, 1.38, s01);
      var th2 = th1 + bend;
      var ex = sx + Math.sin(th1) * ARM_L1, ey = sy + Math.cos(th1) * ARM_L1;
      var hx = ex + Math.sin(th2) * ARM_L2, hy = ey + Math.cos(th2) * ARM_L2;
      var segs = [
        { x0: sx, y0: sy, x1: ex, y1: ey, r0: 0.96, r1: 0.84, clothVal: 3, clothT: a.sleeveT },
        { x0: ex, y0: ey, x1: hx, y1: hy, r0: 0.82, r1: 0.90, clothVal: a.sleeveForeT > 0 ? 3 : 0, clothT: a.sleeveForeT }
      ];
      renderPixelLimb(g, segs, a, near, null, near ? Math.floor(sy) : null);
    }

    function drawClaspedArm(d) {
      var a = runners[d];
      var near = d === 1;
      var sx = RUN_CX + a.x + (d === 0 ? 3.0 : -2.6);
      var sy = (d === 0 ? sh0Y : sh1Y);
      var ik = solve2BoneIK(sx, sy, claspX, claspY, CLASP_L1, CLASP_L2, d === 0 ? -1 : 1);
      var segs = [
        { x0: sx, y0: sy, x1: ik[0], y1: ik[1], r0: 0.94, r1: 0.82, clothVal: 3, clothT: a.sleeveT },
        { x0: ik[0], y0: ik[1], x1: ik[2], y1: ik[3], r0: 0.80, r1: 0.86, clothVal: a.sleeveForeT > 0 ? 3 : 0, clothT: a.sleeveForeT }
      ];
      renderPixelLimb(g, segs, a, near, null, near ? Math.floor(sy) : null);
    }

    // Painter's order: Seryozha (far -> upper -> near), then Taya (far -> upper -> near).
    drawRunnerLeg(0, false);
    drawClaspedArm(0);
    drawRunnerLeg(0, true);
    g.drawImage(runners[0].upper, Math.round(RUN_CX + runners[0].x - runners[0].hx), Math.round(hip0 - runners[0].hy));
    drawFreeArm(0);

    drawRunnerLeg(1, false);
    drawFreeArm(1);
    drawRunnerLeg(1, true);
    g.drawImage(runners[1].upper, Math.round(RUN_CX + runners[1].x - runners[1].hx), Math.round(hip1 - runners[1].hy));
    drawClaspedArm(1);

    // Warm interlocked-hands highlight right at the clasp.
    g.fillStyle = "#ffe0cc";
    g.fillRect(Math.round(claspX), Math.round(claspY), 1, 1);

    return beachFrames[phase] = c;
  }

  function beachSand(g, distance, originX, baseY) {
    g.save();
    var pushPhase = Math.round(BEACH_STANCE * STRIDE);
    for (var d = 0; d < runners.length; d++) {
      var a = runners[d], last = Math.floor((distance + a.phase - pushPhase) / (STRIDE / 2));
      for (var k = last; k >= Math.max(0, last - 4); k--) {
        var push = k * (STRIDE / 2) + pushPhase - a.phase; // exact toe-off instant
        if (push < 0) continue;
        var age = (distance - push) / BEACH_SPEED;
        var x = Math.round(originX + push + a.x - BEACH_HALF_SPAN + (k & 1 ? -1 : 1));
        var y = baseY + a.y;
        g.globalAlpha = Math.max(0, 0.30 - age * 0.16);
        g.fillStyle = "#94643c";
        g.fillRect(x - 1, y, 3, 1);
        if (age >= 0 && age < 0.34) {
          var p = age / 0.34;
          g.globalAlpha = (1 - p) * 0.85;
          for (var grain = 0; grain < 3; grain++) {
            g.fillStyle = grain === 1 ? "#c79a63" : "#ffe3a6";
            g.fillRect(
              Math.round(x - 1 - p * (4 + grain * 2)),
              Math.round(y - 1 - 4 * p * (1 - p) * (2.2 + grain * 0.9)),
              grain === 0 ? 2 : 1,
              1
            );
          }
        }
      }
    }
    g.restore();
  }

  function drawBeachRun(g, t, originX, baseY) {
    var distance = Math.floor(Math.max(0, Math.min(t, SCENES[2].dur) - BEACH_START) * BEACH_SPEED);
    var x = originX + distance, pair = beachPairFrame(distance % STRIDE);
    if (pair) {
      beachSand(g, distance, originX, baseY);
      for (var d = 0; d < runners.length; d++) {
        var a = runners[d];
        var u = ((distance + a.phase) % STRIDE) / STRIDE;
        var air = Math.max(0, -runnerBob(u));
        drawContactShadow(g, x + a.x, baseY + a.y, Math.round(7 - air), 2, 0.24 - air * 0.04);
      }
      g.drawImage(pair, x - RUN_CX, baseY - RUN_FOOT);
    }
    return x;
  }

  function renderScene3B(g, L, t) {
    var A = S.s3, BW = L.BW, cx = Math.round(BW * 0.5);
    var i;
    g.drawImage(A.bgB, 0, 0);

    // Shimmering turquoise lagoon waves & rolling white sea-foam surf washing onto golden sand!
    for (var y = A.hzB + 2; y < A.shoreY - 2; y += 3) {
      var d = (y - A.hzB) / Math.max(1, A.shoreY - A.hzB);
      var off = Math.floor((t * (7 + d * 10) + y * 15) % 40);
      g.fillStyle = "rgba(218,255,252," + (0.24 + d * 0.25).toFixed(2) + ")";
      for (var wx = -off; wx < BW; wx += 40) g.fillRect(wx, y, Math.round(6 + d * 8), 1);
    }

    // Rhythmic rolling surf foam edge on beach
    var wavePush = Math.sin(t * 1.9) * 4.2;
    for (var x = 0; x < BW; x += 2) {
      var curve = Math.sin(x * 0.045 + t * 1.2) * 2.2 + wavePush;
      var sy = Math.round(A.shoreY + curve);
      g.fillStyle = "rgba(86,232,226,0.45)";
      g.fillRect(x, sy - 2, 2, 3);
      g.fillStyle = "rgba(245,254,255,0.88)";
      g.fillRect(x, sy, 2, 1);
      g.fillStyle = "rgba(180,248,244,0.45)";
      g.fillRect(x, sy + 1, 2, 1);
    }

    // Swaying tropical palms
    for (i = 0; i < A.palmsB.length; i++) {
      var pm = A.palmsB[i];
      drawSwayingPalm(g, pm.x, pm.y, pm.h, pm.lean, Math.sin(t * 1.6 + pm.ph) * 2.2, pm.len, "#4d352e", "#1c5746", "#8fd474", "#7a5846");
    }

    // Glowing cabana rattan lanterns
    g.globalCompositeOperation = "lighter";
    var flk = 0.65 + 0.15 * Math.sin(t * 4.3);
    g.globalAlpha = flk;
    g.drawImage(S.glowGold, A.cabX + 4, A.cabY - 42, 32, 32);
    g.drawImage(S.glowGold, A.cabX + 24, A.cabY - 42, 32, 32);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";

    // Seryozha & Taya running hand-in-hand barefoot along the glistening surf (2-bone IK, zero foot slide!)
    var originX = Math.max(36, Math.round(cx - 118));
    var surfY = A.shoreY + 15;
    var pairX = drawBeachRun(g, t, originX, surfY);

    // Floating hearts above barefoot beach run
    for (var hi = 0; hi < 2; hi++) {
      var hCycle = ((t * 0.45 + hi * 0.5) % 1);
      var hx = Math.round(pairX + (hi ? 6 : -6) + Math.sin(t * 3 + hi * 2) * 3);
      var hy = Math.round(surfY - 42 - hCycle * 18);
      g.globalAlpha = clamp(Math.sin(hCycle * Math.PI) * 0.95, 0, 1);
      pixelHeart(g, hx, hy, 1, hi ? "#ffd15c" : "#ff5c93", "#fff0f6", "#bf245b");
    }
    g.globalAlpha = 1;

    // Twinkling golden-emerald tropical fireflies
    for (i = 0; i < A.fireflies.length; i++) {
      var ff = A.fireflies[i];
      var fx = Math.round(ff.x + Math.sin(t * ff.sp + ff.ph) * 8);
      var fy = Math.round(ff.y + Math.cos(t * ff.sp * 0.8 + ff.ph) * 5);
      var pulse = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.8 + ff.ph * 2), 2);
      if (pulse > 0.32) {
        g.fillStyle = "rgba(255,248,160," + pulse.toFixed(2) + ")";
        g.fillRect(fx, fy, 1, 1);
        if (pulse > 0.72) {
          g.fillStyle = "rgba(180,255,190,0.45)";
          g.fillRect(fx - 1, fy, 3, 1);
          g.fillRect(fx, fy - 1, 1, 3);
        }
      }
    }
  }

  function renderScene3(g, L, st, t) {
    // Seamless crossfade between 3A (0..5.5s) and 3B (5.5..11.2s)
    if (t < 5.0) {
      renderScene3A(g, L, t);
    } else if (t > 6.0) {
      renderScene3B(g, L, t);
    } else {
      var mix = smoothstep(5.0, 6.0, t);
      renderScene3A(g, L, t);
      var sg = S.subBuf.getContext("2d");
      sg.clearRect(0, 0, L.BW, L.BH);
      renderScene3B(sg, L, t);
      g.save();
      g.globalAlpha = mix;
      g.drawImage(S.subBuf, 0, 0);
      g.restore();
    }
  }

  /* ------------------------------------------------------------------ *
   * SCENE 4 ASSETS & RENDERER: Luxury Yacht · Leap, Splash & Swim
   * ------------------------------------------------------------------ */
  var S4_SKY = prepStops([
    [0.00, "#247bd1"],
    [0.34, "#4aa8e6"],
    [0.68, "#88d4f5"],
    [0.90, "#d6f2fc"],
    [1.00, "#fff2c6"]
  ]);
  var S4_SEA = prepStops([
    [0.00, "#38ded8"],
    [0.16, "#1ec4c9"],
    [0.48, "#139eb5"],
    [0.82, "#0d7f9e"],
    [1.00, "#0a6382"]
  ]);
  var SUN_DAY_STOPS = prepStops([
    [0.0, "#ffffff"],
    [0.48, "#fffad1"],
    [0.82, "#ffe688"],
    [1.0, "#ffd266"]
  ]);

  /* Sleek White Luxury Pixel Yacht (~148x54 art px, bow facing right) */
  function buildYachtSprite() {
    var W = 156, H = 62;
    var c = makeCanvas(W, H), g = c.getContext("2d");
    // Waterline at y = 52; teak deck at y = 39
    var wl = 52, deckY = 39;

    // 1. Sculpted sleek white fiberglass hull (angled sharp luxury bow on right!)
    for (var row = 0; row <= 13; row++) {
      var y = deckY + row;
      var xL = 10 + Math.floor(row * 0.45);
      var xR = 148 - Math.floor(row * 1.45);
      var col = row < 3 ? "#ffffff" : (row < 8 ? "#e8f0f8" : (row < 11 ? "#c6d5e6" : "#96adc4"));
      g.fillStyle = col;
      g.fillRect(xL, y, Math.max(1, xR - xL), 1);
      // Warm sunlit bow rim
      g.fillStyle = "#fff9e6";
      g.fillRect(xR - 2, y, 2, 1);
    }
    // Navy-blue & gold luxury hull racing stripes
    g.fillStyle = "#183b6b";
    g.fillRect(14, wl - 3, 120, 2);
    g.fillStyle = "#f2c65a";
    g.fillRect(13, wl - 5, 124, 1);
    // Oval tinted hull portholes
    for (var px = 34; px <= 92; px += 18) {
      g.fillStyle = "#1c3352";
      g.fillRect(px, deckY + 5, 8, 3);
      g.fillStyle = "#62b5de";
      g.fillRect(px + 1, deckY + 5, 3, 1);
    }
    // Swim platform at stern (left)
    g.fillStyle = "#c98c52";
    g.fillRect(6, wl - 4, 9, 2);
    g.fillStyle = "#dce6f2";
    g.fillRect(6, wl - 2, 9, 2);

    // 2. Honey-teak wooden deck surface (visible along top of hull!)
    g.fillStyle = "#d99e62";
    g.fillRect(12, deckY - 2, 134, 2);
    g.fillStyle = "#b57a42";
    for (var tx = 14; tx < 142; tx += 8) g.fillRect(tx, deckY - 1, 5, 1);

    // 3. Sleek lower cabin superstructure + wraparound tinted ocean glass
    for (var cr = 0; cr < 12; cr++) {
      var cy = deckY - 2 - cr;
      var cxL = 24 + Math.floor(cr * 0.35);
      var cxR = 96 - Math.floor(cr * 1.1);
      g.fillStyle = cr > 9 ? "#ffffff" : "#edf3fa";
      g.fillRect(cxL, cy, cxR - cxL, 1);
    }
    // Wraparound dark tinted cabin windows with crisp sky reflections
    for (var wr = 2; wr < 9; wr++) {
      var wy = deckY - 2 - wr;
      var wxL = 32 + Math.floor(wr * 0.3);
      var wxR = 91 - Math.floor(wr * 1.1);
      g.fillStyle = "#182d4a";
      g.fillRect(wxL, wy, wxR - wxL, 1);
      g.fillStyle = "#4886b8";
      g.fillRect(wxL + 4, wy, 10, 1);
      g.fillRect(wxR - 14, wy, 8, 1);
      if (wr === 7) {
        g.fillStyle = "#a8ecff";
        g.fillRect(wxL + 5, wy, 6, 1);
      }
    }

    // 4. Upper flybridge deck, sleek swept radar arch & sunlit sun-lounger cushions
    g.fillStyle = "#ffffff";
    g.fillRect(28, deckY - 15, 56, 2);
    // Tinted flybridge wind deflector
    g.fillStyle = "#224670";
    g.fillRect(72, deckY - 19, 10, 4);
    g.fillStyle = "#8ce0ff";
    g.fillRect(74, deckY - 19, 4, 1);
    // Swept white radar arch + chrome antenna
    g.fillStyle = "#eef4fc";
    g.fillRect(46, deckY - 26, 10, 2);
    g.fillRect(48, deckY - 24, 5, 9);
    g.fillStyle = "#c2d4e8";
    g.fillRect(48, deckY - 24, 2, 9);
    g.fillStyle = "#d8e4f0";
    g.fillRect(51, deckY - 35, 1, 9); // mast pole for animated fluttering flag!

    // Plush cream-and-turquoise sun lounger on foredeck (x = 96..118)
    g.fillStyle = "#fffaf0";
    g.fillRect(98, deckY - 5, 18, 3);
    g.fillStyle = "#36d9d0";
    g.fillRect(98, deckY - 6, 7, 2);

    // Sleek chrome bow guard rails
    g.fillStyle = "#dce8f5";
    g.fillRect(118, deckY - 6, 26, 1);
    g.fillRect(120, deckY - 5, 1, 3);
    g.fillRect(132, deckY - 5, 1, 3);
    g.fillRect(143, deckY - 5, 1, 3);

    return { canvas: c, w: W, h: H, wl: wl, deckY: deckY, mastX: 52, mastY: deckY - 35 };
  }

  function buildScene4Assets(L) {
    var BW = L.BW, BH = L.BH;
    var HZ = Math.round(BH * 0.41);
    var waterY = Math.round(BH * 0.72);
    var SUN_R = Math.max(15, Math.round(BH * 0.105));
    var SUN_X = Math.round(BW * 0.78);
    var SUN_Y = Math.round(HZ * 0.36);

    var bg = makeCanvas(BW, BH), g = bg.getContext("2d");
    var img = g.createImageData(BW, BH);
    fillDitherBand(img, BW, 0, HZ, S4_SKY, 20);
    fillDitherBand(img, BW, HZ, BH, S4_SEA, 18);
    g.putImageData(img, 0, 0);

    drawSunDisc(g, SUN_X, SUN_Y, SUN_R, HZ, SUN_DAY_STOPS, "255,244,175");
    g.fillStyle = "rgba(218,252,255,0.85)";
    g.fillRect(0, HZ - 1, BW, 1);

    // Distant lush tropical islands along the sunlit horizon
    var islands = [
      { cx: Math.round(BW * 0.18), w: 56, h: 12 },
      { cx: Math.round(BW * 0.84), w: 68, h: 15 }
    ];
    for (var k = 0; k < islands.length; k++) {
      var isl = islands[k];
      g.fillStyle = "#f2d68a";
      g.fillRect(isl.cx - Math.floor(isl.w * 0.5), HZ - 1, isl.w, 2);
      for (var dx = -Math.floor(isl.w * 0.45); dx <= Math.floor(isl.w * 0.45); dx++) {
        var u = dx / Math.max(1, isl.w * 0.45);
        var mh = Math.max(1, Math.round(Math.cos(u * Math.PI * 0.5) * isl.h));
        g.fillStyle = "#267a62";
        g.fillRect(isl.cx + dx, HZ - 1 - mh, 1, mh);
        g.fillStyle = "#52a876";
        g.fillRect(isl.cx + dx, HZ - 1 - mh, 1, Math.max(1, Math.floor(mh * 0.35)));
      }
      drawSwayingPalm(g, isl.cx - 8, HZ - isl.h + 3, 9, -0.2, 0.3, 4, "#355248", "#236954", "#70ba78");
      drawSwayingPalm(g, isl.cx + 10, HZ - isl.h + 5, 8, 0.25, -0.2, 4, "#355248", "#236954", "#70ba78");
    }

    return {
      HZ: HZ,
      SUN_X: SUN_X,
      SUN_R: SUN_R,
      waterY: waterY,
      bg: bg,
      clouds: buildCloudLayer(HZ, 808, 600, Math.round(HZ * 0.22), Math.round(HZ * 0.68), 0.95, ["#ccebff", "#e6f6ff", "#fffdf5", "#ffffff"]),
      yacht: buildYachtSprite()
    };
  }

  /* Animated Seryozha & Taya leaping gracefully off the yacht deck in a cheerful parabolic arc */
  function drawCoupleLeap(g, sx, sy, tx, ty, vy, t) {
    var ps = PAL_SERYOZHA, pt = PAL_TAYA;
    var arch = vy < 0 ? -1 : 1; // arms raised high going up, diving joyfully downward!

    // Seryozha mid-air (fluffy curly brown hair, blue-grey eye, black & gold swim shorts)
    var x = Math.round(sx), y = Math.round(sy);
    g.fillStyle = ps.skin;
    g.fillRect(x - 3, y - 14, 7, 7); // torso
    g.fillStyle = ps.swim;
    g.fillRect(x - 4, y - 8, 6, 4);  // swim trunks
    g.fillStyle = ps.swimTrim;
    g.fillRect(x - 4, y - 8, 6, 1);
    // Trailing legs
    g.fillStyle = ps.skin;
    g.fillRect(x - 6, y - 5, 3, 4);
    g.fillRect(x - 3, y - 4, 3, 4);
    // Joyful raised arms
    g.fillRect(x + 3, y - 16 + arch, 4, 2);
    g.fillRect(x + 1, y - 18 + arch, 3, 2);
    // Head + blue-grey eye + fluffy curly medium-brown hair
    g.fillRect(x, y - 20, 6, 6);
    g.fillStyle = ps.eye; g.fillRect(x + 4, y - 18, 1, 1);
    g.fillStyle = ps.hairOut;
    g.fillRect(x - 2, y - 22, 8, 3);
    g.fillRect(x - 1, y - 23, 2, 1);
    g.fillRect(x + 2, y - 23, 2, 1);
    g.fillStyle = ps.hairMid;
    g.fillRect(x - 3, y - 21, 8, 3);
    g.fillRect(x - 3, y - 19, 3, 3);
    g.fillStyle = ps.hairHi;
    g.fillRect(x - 1, y - 22, 2, 1);
    g.fillRect(x + 2, y - 21, 2, 1);
    g.fillStyle = ps.hairGold;
    g.fillRect(x, y - 22, 1, 1);

    // Taya mid-air right beside Seryozha (shoulder-length light-brown / dirty-blonde hair, navy-gold swimwear)
    var rx = Math.round(tx), ry = Math.round(ty);
    g.fillStyle = pt.swim;
    g.fillRect(rx - 2, ry - 13, 5, 4);
    g.fillStyle = pt.swimTrim;
    g.fillRect(rx + 1, ry - 11, 1, 1);
    g.fillStyle = pt.skin;
    g.fillRect(rx - 2, ry - 9, 4, 2);
    g.fillStyle = pt.swim;
    g.fillRect(rx - 3, ry - 7, 5, 3);
    g.fillStyle = pt.swimTrim;
    g.fillRect(rx - 3, ry - 7, 5, 1);
    // Slender legs arched playfully
    g.fillStyle = pt.skin;
    g.fillRect(rx - 5, ry - 4, 3, 4);
    g.fillRect(rx - 2, ry - 3, 3, 4);
    // Raised cheering arm
    g.fillRect(rx + 2, ry - 15 + arch, 4, 2);
    // Head + hazel eye + streaming shoulder-length light-brown / dirty-blonde hair!
    g.fillRect(rx, ry - 19, 5, 5);
    g.fillStyle = pt.lash; g.fillRect(rx + 3, ry - 18, 1, 1);
    g.fillStyle = pt.eye; g.fillRect(rx + 3, ry - 17, 1, 1);
    var flutter = Math.round(Math.sin(t * 16));
    g.fillStyle = pt.hairOut;
    g.fillRect(rx - 2, ry - 21, 7, 2);
    g.fillStyle = pt.hairMid;
    g.fillRect(rx - 5, ry - 20 + flutter, 6, 5);
    g.fillStyle = pt.hairHi;
    g.fillRect(rx - 4, ry - 20 + flutter, 4, 3);
    g.fillStyle = pt.hairGold;
    g.fillRect(rx - 1, ry - 21, 3, 1);
  }

  /* Animated Seryozha & Taya swimming happily side-by-side in crystal turquoise ocean */
  function drawSwimmer(g, cx, wy, isTaya, t, ph) {
    var x = Math.round(cx);
    var bob = Math.round(Math.sin(t * 3.4 + ph) * 1.1);
    var y = Math.round(wy) + bob;
    var stroke = Math.sin(t * 4.4 + ph);
    var kick = Math.floor(t * 9 + ph * 3) & 1;

    // Translucent submerged turquoise silhouette & kicking white foam trail behind swimmer
    g.fillStyle = "rgba(12,115,138,0.42)";
    g.fillRect(x - 16, y + 1, 18, 4);
    g.fillStyle = "#e8fdff";
    g.fillRect(x - 18 - kick * 2, y, 4, 1);
    g.fillRect(x - 14 + kick, y - 1, 3, 1);
    g.fillStyle = "rgba(166,248,248,0.72)";
    g.fillRect(x - 22, y + 1, 9, 1);

    // Reaching forward swimming arm stroke
    var skin = isTaya ? PAL_TAYA.skin : PAL_SERYOZHA.skin;
    var skinSh = isTaya ? PAL_TAYA.skinSh : PAL_SERYOZHA.skinSh;
    g.fillStyle = skin;
    if (stroke > 0.15) {
      g.fillRect(x + 4, y - 3, 5, 2);
      g.fillRect(x + 8, y - 1, 3, 2);
      g.fillStyle = "#ffffff";
      g.fillRect(x + 11, y - 2, 1, 1);
    } else {
      g.fillRect(x + 1, y - 1, 4, 2);
      g.fillStyle = "#d8fbff";
      g.fillRect(x + 5, y, 4, 1);
    }

    // Shoulders & neck at waterline
    g.fillStyle = skin;
    g.fillRect(x - 4, y - 2, 8, 3);
    g.fillStyle = skinSh;
    g.fillRect(x - 4, y, 3, 1);

    // Happy smiling head bobbing above water!
    g.fillStyle = skin;
    g.fillRect(x - 3, y - 8, 6, 6);
    if (isTaya) {
      // Taya: dark lash + warm hazel eye + shoulder-length light-brown / dirty-blonde hair at waterline!
      g.fillStyle = PAL_TAYA.lash; g.fillRect(x + 1, y - 6, 2, 1);
      g.fillStyle = PAL_TAYA.eye; g.fillRect(x + 1, y - 5, 1, 1);
      g.fillStyle = "#e67c8c"; g.fillRect(x + 1, y - 3, 2, 1);
      g.fillStyle = PAL_TAYA.hairOut;
      g.fillRect(x - 4, y - 10, 8, 2);
      g.fillStyle = PAL_TAYA.hairMid;
      g.fillRect(x - 6, y - 8, 4, 7);
      g.fillRect(x - 8, y - 2 + (kick ? 0 : -1), 4, 2); // shoulder-length blonde-brown tips on water
      g.fillStyle = PAL_TAYA.hairHi;
      g.fillRect(x - 5, y - 8, 2, 5);
      g.fillStyle = PAL_TAYA.hairGold;
      g.fillRect(x - 3, y - 9, 3, 1);
    } else {
      // Seryozha: blue-grey eyes + cheerful grin + tousled fluffy curly medium-brown hair!
      g.fillStyle = PAL_SERYOZHA.eyeDark; g.fillRect(x + 1, y - 6, 1, 1);
      g.fillStyle = PAL_SERYOZHA.eye; g.fillRect(x + 1, y - 5, 1, 1);
      g.fillStyle = "#c97462"; g.fillRect(x + 1, y - 3, 2, 1);
      g.fillStyle = PAL_SERYOZHA.hairOut;
      g.fillRect(x - 4, y - 10, 8, 2);
      g.fillRect(x - 3, y - 11, 2, 1);
      g.fillRect(x + 1, y - 11, 2, 1);
      g.fillStyle = PAL_SERYOZHA.hairMid;
      g.fillRect(x - 5, y - 9, 9, 3);
      g.fillRect(x - 5, y - 7, 3, 4);
      g.fillStyle = PAL_SERYOZHA.hairHi;
      g.fillRect(x - 3, y - 10, 2, 1);
      g.fillRect(x + 1, y - 9, 2, 1);
      g.fillStyle = PAL_SERYOZHA.hairGold;
      g.fillRect(x - 1, y - 10, 1, 1);
    }

    // Bright turquoise-white water collar rippling cleanly around chest
    g.fillStyle = "#e8fdff";
    g.fillRect(x - 7, y + 1, 16, 1);
    g.fillStyle = "rgba(120,242,240,0.68)";
    g.fillRect(x - 10, y + 2, 22, 1);
  }

  function renderScene4(g, L, st, t) {
    var A = S.s4;
    var BW = L.BW, BH = L.BH, HZ = A.HZ;
    var i, x, y;

    g.drawImage(A.bg, 0, 0);

    // Sunlit white cumulus clouds drifting gently
    var cl = A.clouds, co = ((Math.floor(t * 2.4) % cl.width) + cl.width) % cl.width;
    for (x = -co; x < BW; x += cl.width) g.drawImage(cl, x, 0);

    // Gliding coastal seagulls across sunny sky
    for (i = 0; i < 4; i++) {
      var gx = ((BW * (0.15 + i * 0.24) + t * (10 + i * 2.5)) % (BW + 32)) - 16;
      var gy = Math.round(HZ * (0.28 + (i % 3) * 0.16));
      drawSeagull(g, gx, gy, t, i * 1.6, 1);
    }

    // Sparkling crystal turquoise ocean surface + dancing sunlit diamond glints
    for (y = HZ + 2; y < BH; y += 3) {
      var d = (y - HZ) / Math.max(1, BH - HZ);
      var span = Math.round(26 + d * 32);
      var off = Math.floor((t * (7 + d * 12) + y * 19) % span);
      var len = Math.round(4 + d * 8);
      for (x = -off; x < BW; x += span) {
        var nearSun = Math.abs(x - A.SUN_X) < A.SUN_R * (1.8 + d * 2.2);
        g.fillStyle = nearSun ? "rgba(255,252,212,0.72)" : "rgba(148,248,244,0.34)";
        g.fillRect(x, y, len, 1);
      }
    }
    // Crisp twinkling sun sparkles on crystal water
    for (i = 0; i < 18; i++) {
      var spx = Math.round((i * 59 + 23) % BW);
      var spy = Math.round(HZ + 5 + ((i * 37) % Math.max(10, BH - HZ - 12)));
      if (Math.sin(t * 5.2 + i * 2.3) > 0.68) {
        g.fillStyle = "#ffffff";
        g.fillRect(spx, spy, 2, 1);
        g.fillRect(spx, spy - 1, 1, 3);
      }
    }

    // Sleek White Luxury Pixel Yacht (left-of-center, bobbing gently on waves!)
    var ych = A.yacht;
    var yachtX = Math.round(clamp(BW * 0.34 - ych.w * 0.56, 8, BW * 0.42 - ych.w * 0.5));
    var yachtBob = Math.round(Math.sin(t * 2.1) * 1.6);
    var yachtTop = A.waterY - ych.wl + yachtBob;
    var deckWorldY = yachtTop + ych.deckY - 1;

    // Gentle ocean reflection & bobbing white hull foam collar
    g.fillStyle = "rgba(8,82,106,0.36)";
    g.fillRect(yachtX + 12, A.waterY + 1, ych.w - 30, 5);
    g.drawImage(ych.canvas, yachtX, yachtTop);

    // Animated fluttering pennant flag at mast top!
    var fx0 = yachtX + ych.mastX + 1, fy0 = yachtTop + ych.mastY;
    for (var fi = 0; fi < 10; fi++) {
      var fw = Math.round(Math.sin(t * 9.5 - fi * 0.55) * 1.1);
      var fh = Math.max(1, 4 - Math.floor(fi / 3));
      g.fillStyle = fi < 5 ? "#ff5c8a" : "#ffd45c";
      g.fillRect(fx0 + fi, fy0 + fw, 1, fh);
    }

    // Animated white sea-foam lapping along yacht waterline
    var foamShift = Math.round(Math.sin(t * 3.8) * 2);
    g.fillStyle = "rgba(238,253,255,0.82)";
    g.fillRect(yachtX + 10 + foamShift, A.waterY, ych.w - 28, 1);
    g.fillStyle = "rgba(130,244,242,0.48)";
    g.fillRect(yachtX + 4 - foamShift, A.waterY + 2, ych.w - 16, 1);

    // =================================================================
    // 3-BEAT ANIMATED OCEAN CUTSCENE
    // =================================================================
    var bowLaunchX = yachtX + 132;
    var splashX = bowLaunchX + 42;
    var swimWaterY = A.waterY + 6;

    if (t < 2.8) {
      // BEAT 1 (0..2.8s): Seryozha & Taya run joyfully hand-in-hand along the yacht deck up to the bow!
      var runT = smoothstep(0.05, 2.55, t);
      var runX = lerp(yachtX + 74, bowLaunchX - 4, runT);
      var isRunning = t < 2.58;
      var crouch = t >= 2.58 ? Math.round(smoothstep(2.58, 2.8, t) * 2) : 0;
      var stride = t * 9.5;
      drawSeryozhaSide(g, runX - 6, deckWorldY + crouch, 1, stride, { moving: isRunning, running: true, swimwear: true, holdHand: 1, sunsetRim: "#fff4c2" });
      drawTayaSide(g, runX + 5, deckWorldY + 1 + crouch, 1, stride + 0.35, { moving: isRunning, running: true, swimwear: true, holdHand: -1, t: t, sunsetRim: "#fff4c2" });
      // Linked hands
      g.fillStyle = "#f7cda8";
      g.fillRect(Math.round(runX) - 1, deckWorldY - 12 + crouch, 3, 2);
    } else if (t < 3.68) {
      // BEAT 2A (2.8..3.68s): Joyful synchronized parabolic leap off the yacht bow!
      var lp = clamp((t - 2.8) / 0.88, 0, 1);
      var sx = lerp(bowLaunchX - 8, splashX - 8, lp);
      var tx = lerp(bowLaunchX + 2, splashX + 8, lp);
      var arcH = 4 * lp * (1 - lp) * 26; // crisp upward joyful jump!
      var baseY = lerp(deckWorldY, swimWaterY + 2, lp * lp);
      var vy = (lp - 0.38);
      drawCoupleLeap(g, sx, baseY - arcH, tx, baseY - arcH - 2, vy, t);
    } else if (t < 4.75) {
      // BEAT 2B (3.68..4.75s): Juicy sparkling white-cyan splash crown erupting at entry point!
      var spP = clamp((t - 3.68) / 1.07, 0, 1);
      var crownH = Math.round(Math.sin(spP * Math.PI) * 18);
      var crownW = Math.round(12 + spP * 14);
      if (crownH > 0) {
        g.fillStyle = "rgba(128,246,244,0.78)";
        g.fillRect(splashX - Math.floor(crownW * 0.5), swimWaterY - Math.floor(crownH * 0.55), crownW, Math.floor(crownH * 0.6) + 2);
        g.fillStyle = "#ffffff";
        g.fillRect(splashX - Math.floor(crownW * 0.42), swimWaterY - crownH, 3, crownH);
        g.fillRect(splashX - 2, swimWaterY - Math.round(crownH * 1.15), 4, Math.round(crownH * 1.15));
        g.fillRect(splashX + Math.floor(crownW * 0.42) - 3, swimWaterY - crownH, 3, crownH);
        g.fillStyle = "#e2fdff";
        g.fillRect(splashX - Math.floor(crownW * 0.6), swimWaterY, Math.round(crownW * 1.2), 2);
      }
    } else if (t >= 4.75) {
      // BEAT 3 (4.75..11.2s): Surface happily & swim side-by-side in crystal turquoise ocean!
      var surfIn = smoothstep(4.75, 5.25, t);
      var swimProg = clamp((t - 5.1) / 6.1, 0, 1);
      var maxSwim = Math.min(BW - 26, splashX + 84);
      var curX = lerp(splashX, maxSwim, swimProg);
      var riseOff = Math.round((1 - surfIn) * 8);
      // Seryozha slightly upper/back lane, Taya right beside him in foreground lane!
      drawSwimmer(g, curX - 11, swimWaterY - 2 + riseOff, false, t, 0.2);
      drawSwimmer(g, curX + 10, swimWaterY + 5 + riseOff, true, t, 1.4);

      // Floating pink & golden pixel hearts rising from happy swimmers!
      for (i = 0; i < st.hearts.length; i++) {
        var h = st.hearts[i];
        var ha = h.life < 0.25 ? h.life / 0.25 : Math.max(0, 1 - (h.life - h.max * 0.55) / (h.max * 0.45));
        g.globalAlpha = clamp(ha, 0, 1);
        pixelHeart(
          g,
          Math.round(h.x + Math.sin(h.life * 3.8 + h.ph) * 2.5),
          Math.round(h.y),
          1,
          h.gold ? "#ffd859" : "#ff528a",
          h.gold ? "#fff8c7" : "#ffd6e6",
          h.gold ? "#cc8c2b" : "#bf245b"
        );
      }
      g.globalAlpha = 1;
    }

    // BEAT 2B: Concentric animated splash rings + erupting sparkling water droplets!
    if (st.ripples.length > 0) {
      for (i = 0; i < st.ripples.length; i++) {
        var rp = st.ripples[i];
        var ra = clamp(1 - rp.age / rp.max, 0, 1);
        var rx = Math.round(rp.r);
        var ry = Math.max(2, Math.round(rp.r * 0.24));
        g.fillStyle = "rgba(235,254,255," + (ra * 0.85).toFixed(2) + ")";
        for (var a = 0; a < 28; a++) {
          var ang = (a / 28) * Math.PI * 2;
          g.fillRect(Math.round(rp.x + Math.cos(ang) * rx), Math.round(rp.y + Math.sin(ang) * ry), 2, 1);
        }
      }
    }
    if (st.drops.length > 0) {
      for (i = 0; i < st.drops.length; i++) {
        var dr = st.drops[i];
        var da = clamp(1 - dr.life / dr.max, 0, 1);
        g.globalAlpha = da;
        g.fillStyle = dr.col;
        g.fillRect(Math.round(dr.x), Math.round(dr.y), dr.sz, dr.sz);
      }
      g.globalAlpha = 1;
    }
  }

  /* ------------------------------------------------------------------ *
   * Per-Scene Simulation Updates
   * ------------------------------------------------------------------ */
  function resetSceneState(idx) {
    var L = S.L;
    S.scene = idx;
    S.sceneT = 0;
    S.st = {
      world: 0,
      kmh: 168,
      boostAmt: 0,
      wheelRot: 0,
      birdBase: 36,
      hearts: [],
      heartTimer: 0.45,
      lines: [],
      lineAcc: 0,
      stepTimer: 0.25,
      flashPlayed: false,
      jumpPlayed: false,
      splashed: false,
      drops: [],
      ripples: []
    };
    if (L && idx === 0) {
      // Pre-seed two crisp hearts & subtle speed lines so Scene 1 starts vibrant immediately
      var cx = Math.round(clamp(L.BW * 0.34 - LAMBO_W * 0.46, 20, L.BW * 0.44 - LAMBO_W * 0.45));
      var gy = S.s1 ? S.s1.ground : Math.round(L.BH * 0.82);
      S.st.hearts.push(
        { x: cx + 52, y: gy - 30, vx: -18, vy: -10, life: 0.4, max: 2.3, ph: 0.6 },
        { x: cx + 32, y: gy - 38, vx: -22, vy: -9, life: 1.1, max: 2.3, ph: 2.2 }
      );
    }
    updateSceneDots();
  }

  function updateCurrentScene(dt) {
    var st = S.st, L = S.L, t = S.sceneT, i;

    if (S.scene === 0) {
      var boosting = S.ptrBoost || S.keyBoost;
      st.boostAmt += ((boosting ? 1 : 0) - st.boostAmt) * Math.min(1, dt * 2.5);
      var targetKmh = boosting ? 286 : 176 + Math.sin(t * 0.6) * 3;
      st.kmh += (targetKmh - st.kmh) * Math.min(1, dt * 1.1);
      var v = st.kmh * 2.05;
      st.world += v * dt;
      st.wheelRot += (v / LAMBO_WHEEL_R) * dt;

      // Floating hearts from Lamborghini cockpit breeze
      st.heartTimer -= dt;
      if (st.heartTimer <= 0) {
        st.heartTimer = 1.05 + Math.random() * 1.1;
        var baseX = Math.round(clamp(L.BW * 0.34 - LAMBO_W * 0.46, 20, L.BW * 0.44 - LAMBO_W * 0.45)) + st.boostAmt * 20;
        st.hearts.push({
          x: baseX + 66,
          y: S.s1.ground - 28,
          vx: -18 - Math.random() * 14,
          vy: -11 - Math.random() * 7,
          life: 0,
          max: 2.4,
          ph: Math.random() * Math.PI * 2
        });
      }
      for (i = st.hearts.length - 1; i >= 0; i--) {
        var h = st.hearts[i];
        h.life += dt;
        h.x += (h.vx - st.boostAmt * 26) * dt;
        h.y += h.vy * dt;
        if (h.life > h.max) st.hearts.splice(i, 1);
      }

      // Subtle motion speed streaks
      st.lineAcc += (8 + st.boostAmt * 26) * dt;
      while (st.lineAcc >= 1) {
        st.lineAcc -= 1;
        st.lines.push({
          x: L.BW + 12,
          y: Math.floor(S.s1.roadTop - 16 + Math.random() * (L.BH - S.s1.roadTop + 10)),
          len: 12 + Math.random() * (18 + st.boostAmt * 28),
          sp: 1.45 + Math.random() * 0.9,
          c: Math.random() < 0.45 ? 0 : (Math.random() < 0.72 ? 1 : 2)
        });
      }
      for (i = st.lines.length - 1; i >= 0; i--) {
        var ln = st.lines[i];
        ln.x -= v * ln.sp * dt;
        if (ln.x + ln.len < -8) st.lines.splice(i, 1);
      }
      if (st.lines.length > 60) st.lines.splice(0, st.lines.length - 60);
    } else if (S.scene === 1) {
      // Soft boardwalk footsteps during walk phase
      if (t < 4.3) {
        st.stepTimer -= dt;
        if (st.stepTimer <= 0) {
          st.stepTimer = 0.42;
          playFoley("step_stone", 0.05);
        }
      }
      // Rising pixel hearts during hug & kiss
      if (t >= 5.2 && t <= 9.8) {
        st.heartTimer -= dt;
        if (st.heartTimer <= 0) {
          st.heartTimer = 0.42 + Math.random() * 0.35;
          st.hearts.push({
            x: Math.round(L.BW * 0.5) + (Math.random() - 0.5) * 18,
            y: S.s2.walkY - 26,
            vy: -13 - Math.random() * 7,
            life: 0,
            max: 2.3 + Math.random() * 0.6,
            ph: Math.random() * Math.PI * 2,
            gold: Math.random() < 0.35
          });
        }
      }
      for (i = st.hearts.length - 1; i >= 0; i--) {
        var h2 = st.hearts[i];
        h2.life += dt;
        h2.y += h2.vy * dt;
        if (h2.life > h2.max) st.hearts.splice(i, 1);
      }
    } else if (S.scene === 2) {
      if (t >= 2.84 && !st.flashPlayed) {
        st.flashPlayed = true;
        playFoley("clink", 0.08);
      }
      if (t >= BEACH_START + 0.3) {
        st.stepTimer -= dt;
        if (st.stepTimer <= 0) {
          st.stepTimer = 0.36;
          playFoley("step_dirt", 0.04);
        }
      }
    } else if (S.scene === 3) {
      var ych = S.s4.yacht;
      var yachtX = Math.round(clamp(L.BW * 0.34 - ych.w * 0.56, 8, L.BW * 0.42 - ych.w * 0.5));
      var splashX = yachtX + 174;
      var swimWaterY = S.s4.waterY + 6;

      // Subtle deck run footsteps (Beat 1)
      if (t < 2.55) {
        st.stepTimer -= dt;
        if (st.stepTimer <= 0) {
          st.stepTimer = 0.28;
          playFoley("step_wood", 0.06);
        }
      }
      // Takeoff whoosh (Beat 2)
      if (t >= 2.8 && !st.jumpPlayed) {
        st.jumpPlayed = true;
        playFoley("whoosh", 0.09);
      }
      // BIG animated pixel water splash on landing!
      if (t >= 3.66 && !st.splashed) {
        st.splashed = true;
        playFoley("whoosh", 0.12);
        var cols = ["#ffffff", "#e2fdff", "#8ef5f2", "#3cd9d6"];
        for (var k = 0; k < 36; k++) {
          var ang = -Math.PI * (0.14 + Math.random() * 0.72);
          var spd = 28 + Math.random() * 58;
          st.drops.push({
            x: splashX + (Math.random() - 0.5) * 20,
            y: swimWaterY,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            life: 0,
            max: 0.75 + Math.random() * 0.55,
            sz: Math.random() < 0.38 ? 2 : 1,
            col: cols[k % cols.length]
          });
        }
        st.ripples.push(
          { x: splashX, y: swimWaterY + 2, r: 4, vr: 28, age: 0, max: 1.5 },
          { x: splashX - 6, y: swimWaterY + 3, r: 2, vr: 22, age: -0.18, max: 1.4 },
          { x: splashX + 7, y: swimWaterY + 2, r: 2, vr: 24, age: -0.34, max: 1.3 }
        );
      }
      // Update splash droplets with ballistic gravity
      for (i = st.drops.length - 1; i >= 0; i--) {
        var dr = st.drops[i];
        dr.life += dt;
        dr.x += dr.vx * dt;
        dr.y += dr.vy * dt;
        dr.vy += 118 * dt;
        if (dr.life > dr.max || dr.y > swimWaterY + 10) st.drops.splice(i, 1);
      }
      // Update concentric splash ripples
      for (i = st.ripples.length - 1; i >= 0; i--) {
        var rp = st.ripples[i];
        rp.age += dt;
        if (rp.age > 0) rp.r += rp.vr * dt;
        if (rp.age > rp.max) st.ripples.splice(i, 1);
      }
      // Floating pink & golden hearts during Beat 3 swimming!
      if (t >= 5.1) {
        st.heartTimer -= dt;
        if (st.heartTimer <= 0) {
          st.heartTimer = 0.55 + Math.random() * 0.45;
          var swimProg = clamp((t - 5.1) / 6.1, 0, 1);
          var maxSwim = Math.min(L.BW - 26, splashX + 84);
          var curX = lerp(splashX, maxSwim, swimProg);
          st.hearts.push({
            x: curX + (Math.random() - 0.5) * 24,
            y: swimWaterY - 12,
            vy: -11 - Math.random() * 6,
            life: 0,
            max: 2.2 + Math.random() * 0.5,
            ph: Math.random() * Math.PI * 2,
            gold: Math.random() < 0.45
          });
        }
      }
      for (i = st.hearts.length - 1; i >= 0; i--) {
        var h4 = st.hearts[i];
        h4.life += dt;
        h4.y += h4.vy * dt;
        if (h4.life > h4.max) st.hearts.splice(i, 1);
      }
    }
  }

  function renderSceneByIndex(g, L, idx, st, t) {
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
    if (idx === 0) renderScene1(g, L, st, t);
    else if (idx === 1) renderScene2(g, L, st, t);
    else if (idx === 2) renderScene3(g, L, st, t);
    else renderScene4(g, L, st, t);
  }

  /* ------------------------------------------------------------------ *
   * Crisp 1:1 Device-Pixel HUD (MinecraftPixel, Strict 8px Grid, 0 Emoji)
   * ------------------------------------------------------------------ */
  function fitText8(ctx, str, size, maxW) {
    size = snap8(size);
    ctx.font = "400 " + size + "px " + S.font;
    var w = Math.round(ctx.measureText(str).width);
    while (w > maxW && size > 8) {
      size -= 8;
      ctx.font = "400 " + size + "px " + S.font;
      w = Math.round(ctx.measureText(str).width);
    }
    return { w: w, size: size };
  }

  function drawCrispText(ctx, str, x, y, size, o) {
    o = o || {};
    var maxW = o.maxW || S.W * 0.90;
    var fit = fitText8(ctx, str, size, maxW);
    size = fit.size;
    var w = fit.w;
    var u = Math.max(1, Math.round(size / 12));
    var x0 = o.align === "left" ? x : o.align === "right" ? x - w : x - w / 2;
    x0 = Math.round(x0);
    y = Math.round(y);

    ctx.save();
    ctx.globalAlpha = o.alpha == null ? 1 : o.alpha;
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    ctx.font = "400 " + size + "px " + S.font;

    var out = o.out || "#161124";
    if (o.shadow) {
      ctx.fillStyle = out;
      ctx.fillText(str, x0 + u * 2, y + u * 2);
      ctx.fillStyle = o.shadow;
      ctx.fillText(str, x0 + u, y + u * 2);
    }
    var dirs = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
    ctx.fillStyle = out;
    for (var i = 0; i < 8; i++) {
      ctx.fillText(str, x0 + dirs[i][0] * u, y + dirs[i][1] * u);
    }
    ctx.fillStyle = o.col || "#fff8ee";
    ctx.fillText(str, x0, y);
    ctx.restore();
    return { w: w, size: size, x0: x0, u: u };
  }

  function drawHud() {
    var ctx = S.ctx, W = S.W, H = S.H, dpr = S.dpr;
    var sa = S.safe;
    var compact = S.cssH <= 330;
    var sc = SCENES[S.scene];
    var t = S.sceneT;

    // Reserve symmetric horizontal room so top title NEVER clips or overlaps the top-right Закрыть button!
    var closeReserve = Math.round((compact ? 116 : 136) * dpr + Math.max(sa.r, sa.l) * dpr);
    var titleMaxW = Math.max(120 * dpr, W - closeReserve * 2);
    var topY = Math.round(Math.max(sa.t * dpr, 0) + (compact ? 10 : 18) * dpr);
    var cx = Math.round(W * 0.5);

    var fadeIn = smoothstep(0.05, 0.55, t);
    var fadeOut = S.autoAdvance ? (1 - smoothstep(sc.dur - 0.65, sc.dur, t)) : 1;
    var alpha = clamp(fadeIn * fadeOut, 0, 1);

    // Top scene title
    var tSize = compact ? snap8(clamp(H * 0.055, 16, 24)) : snap8(clamp(H * 0.036, 16, 32));
    var sSize = compact ? snap8(clamp(H * 0.036, 8, 16)) : snap8(clamp(H * 0.024, 16, 24));

    var res = drawCrispText(ctx, sc.title, cx, topY, tSize, {
      col: "#fff8ee",
      shadow: S.scene === 3 ? "#1e78a8" : "#ff5c93",
      out: "#161124",
      maxW: titleMaxW,
      alpha: alpha
    });

    // Subtitle (Scene 3 switches cleanly between Part 3A and Part 3B; Scene 4 yields cleanly to golden finale title)
    var subText = sc.sub;
    var subAlpha = alpha * 0.95;
    if (S.scene === 2) {
      subText = t < 5.5 ? sc.subA : sc.subB;
    } else if (S.scene === 3) {
      subAlpha *= (1 - smoothstep(5.1, 5.7, t));
    }
    if (subText && subAlpha > 0.02 && (!compact || H >= 260 * dpr)) {
      var subY = topY + res.size + Math.round((compact ? 4 : 8) * dpr);
      drawCrispText(ctx, subText, cx, subY, sSize, {
        col: S.scene === 3 ? "#ffe885" : "#ffd070",
        shadow: "#4d234a",
        out: "#161124",
        maxW: titleMaxW,
        alpha: subAlpha
      });
    }

    // Scene 4 Beat 3 Grand Finale Golden Pixel Title Overlay!
    if (S.scene === 3 && t >= 5.5) {
      var fA = smoothstep(5.5, 6.45, t);
      var finSize = compact ? snap8(clamp(H * 0.062, 16, 24)) : snap8(clamp(H * 0.044, 24, 40));
      var finY = Math.round(H * (compact ? 0.27 : 0.23));
      var finTxt = "Серёжа и Тая · Всегда вместе";
      var finRes = drawCrispText(ctx, finTxt, cx, finY, finSize, {
        col: "#ffe070",
        shadow: "#ff5c8a",
        out: "#14182e",
        maxW: W * 0.90,
        alpha: fA
      });
      // Crisp pixel hearts flanking the finale golden title
      var hu = Math.max(2, Math.round(finRes.size / 12));
      var heartPad = hu * 10;
      if (finRes.x0 - heartPad > 8 * dpr) {
        ctx.save();
        ctx.globalAlpha = fA;
        var hy = finY + Math.round((finRes.size - 6 * hu) * 0.5);
        pixelHeart(ctx, finRes.x0 - heartPad, hy, hu, "#ff528a", "#ffd8e8", "#bd2056");
        pixelHeart(ctx, finRes.x0 + finRes.w + hu * 3, hy, hu, "#ff528a", "#ffd8e8", "#bd2056");
        ctx.restore();
      }
      if (!compact && t >= 5.85) {
        var fSubA = smoothstep(5.85, 6.75, t);
        var finSubY = finY + finRes.size + Math.round(8 * dpr);
        drawCrispText(ctx, "От «Звёздного» и Байкала — весь мир впереди", cx, finSubY, sSize, {
          col: "#fff4d2",
          shadow: "#1e78a8",
          out: "#14182e",
          maxW: W * 0.88,
          alpha: fSubA
        });
      }
    }

    // Seamless twilight card transition into «Через 60 лет · Наша дача»
    if (S.farmFade) {
      var progress = clamp(S.farmFade.t / Math.max(0.01, S.farmFade.dur), 0, 1);
      ctx.save();
      ctx.globalAlpha = smoothstep(0, 0.62, progress);
      ctx.fillStyle = "#171322";
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
      var cardA = S.farmFade.card ? smoothstep(0.20, 0.56, progress) : 0;
      if (cardA > 0) {
        var cSize = snap8(clamp(H * 0.056, 24, 40)), cy = Math.round(H * 0.43);
        var cRes = drawCrispText(ctx, "Прошли годы...", cx, cy, cSize, {
          col: "#ffd866", shadow: "#6b381e", out: "#100c1e", maxW: W * 0.88, alpha: cardA
        });
        drawCrispText(ctx, "Через 60 лет · Наша дача", cx, cy + cRes.size + Math.round(10 * dpr), snap8(clamp(H * 0.032, 16, 24)), {
          col: "#fff4d8", shadow: "#3a2216", out: "#100c1e", maxW: W * 0.88, alpha: cardA
        });
      }
    }
  }

  /* ------------------------------------------------------------------ *
   * Layout, Resize & Responsive UI Dock
   * ------------------------------------------------------------------ */
  function readSafeArea() {
    var p = S.probe, cs;
    try { cs = getComputedStyle(p); } catch (e) { return { l: 0, r: 0, t: 0, b: 0 }; }
    return {
      l: parseFloat(cs.paddingLeft) || 0,
      r: parseFloat(cs.paddingRight) || 0,
      t: parseFloat(cs.paddingTop) || 0,
      b: parseFloat(cs.paddingBottom) || 0
    };
  }

  function hasDachaTarget() {
    return Boolean(
      (S && typeof S.onContinueToFarm === "function") ||
      (typeof window !== "undefined" && window.Seasons && typeof window.Seasons.openDacha === "function")
    );
  }

  function updateUiLayout() {
    if (!S || !S.closeBtn || !S.dock) return;
    var compact = S.cssH <= 330;
    var btnH = compact ? 34 : 44;
    var fSize = 16;
    var edgeV = compact ? 6 : 12;
    var edgeH = compact ? 8 : 14;

    S.closeBtn.style.top = "max(" + edgeV + "px, calc(env(safe-area-inset-top) + " + (edgeV - 2) + "px))";
    S.closeBtn.style.right = "max(" + edgeH + "px, calc(env(safe-area-inset-right) + " + (edgeH - 2) + "px))";
    S.closeBtn.style.minHeight = btnH + "px";
    S.closeBtn.style.padding = compact ? "0 10px" : "0 14px";
    S.closeBtn.style.fontSize = fSize + "px";

    S.dock.style.bottom = "max(" + edgeV + "px, calc(env(safe-area-inset-bottom) + " + (edgeV - 2) + "px))";
    S.dock.style.gap = compact || S.cssW <= 560 ? "6px" : "10px";
    S.prevBtn.style.minHeight = btnH + "px";
    S.prevBtn.style.minWidth = btnH + "px";
    S.nextBtn.style.minHeight = btnH + "px";
    S.nextBtn.style.minWidth = btnH + "px";
    if (S.dots) updateSceneDots();
  }

  function updateSceneDots() {
    if (!S || !S.dots) return;
    if (S.nextBtn) {
      var last = S.scene === SCENES.length - 1 && hasDachaTarget();
      var compactDacha = S.cssW <= 560 || S.cssH <= 330;
      S.nextBtn.title = last ? "Через 60 лет · Наша дача" : "Следующая сцена (ArrowRight / Space)";
      S.nextBtn.setAttribute("aria-label", last ? "Через 60 лет · Наша дача" : "Следующая сцена");
      S.nextBtn.style.borderColor = last ? "#ffd866" : "#ff5c93";
      S.nextBtn.style.color = last ? "#ffe896" : "#fff8ee";
      S.nextBtn.style.padding = last ? (compactDacha ? "0 10px" : "0 14px") : "0 10px";
      S.nextBtn.style.whiteSpace = "nowrap";
      if (last) {
        var lbl = document.createElement("span");
        lbl.textContent = compactDacha ? "На дачу" : "Через 60 лет · Наша дача";
        S.nextBtn.replaceChildren(lbl, makePixelIcon("media/sprites/ui/arrow_right.png", ">"));
      } else {
        S.nextBtn.replaceChildren(makePixelIcon("media/sprites/ui/arrow_right.png", ">"));
      }
    }
    for (var i = 0; i < S.dots.length; i++) {
      var d = S.dots[i];
      var active = i === S.scene;
      d.btn.setAttribute("aria-pressed", active ? "true" : "false");
      d.btn.style.width = active ? "28px" : "12px";
      d.btn.style.borderColor = active ? "#ffd866" : "rgba(255,244,230,0.48)";
      d.btn.style.background = active ? "rgba(22,16,38,0.88)" : "rgba(22,16,38,0.62)";
      d.fill.style.width = active ? "0%" : (i < S.scene ? "100%" : "0%");
      d.fill.style.background = active ? "#ff5c93" : "rgba(255,216,102,0.55)";
    }
  }

  function updateActiveDotProgress() {
    if (!S || !S.dots || !S.dots[S.scene]) return;
    var sc = SCENES[S.scene];
    var pct = clamp((S.sceneT / sc.dur) * 100, 0, 100);
    S.dots[S.scene].fill.style.width = pct.toFixed(1) + "%";
  }

  function resize() {
    if (!S) return;
    var cssW = S.root.clientWidth || window.innerWidth || 1;
    var cssH = S.root.clientHeight || window.innerHeight || 1;
    var dpr = clamp(window.devicePixelRatio || 1, 1, 2);
    var W = Math.max(1, Math.round(cssW * dpr));
    var H = Math.max(1, Math.round(cssH * dpr));
    if (S.W === W && S.H === H && S.dpr === dpr) return;
    S.cssW = cssW;
    S.cssH = cssH;
    S.W = W;
    S.H = H;
    S.dpr = dpr;
    S.canvas.width = W;
    S.canvas.height = H;
    S.ctx.imageSmoothingEnabled = false;

    // Fine integer pixel buffer (BH ~ 245..295 across desktop & iPhone landscape)
    var s = Math.max(1, Math.floor(H / 240));
    var M = 4;
    var BW = Math.ceil(W / s) + M * 2;
    var BH = Math.ceil(H / s) + M * 2;
    S.L = { s: s, M: M, BW: BW, BH: BH };

    S.buf = makeCanvas(BW, BH);
    S.g = S.buf.getContext("2d");
    S.subBuf = makeCanvas(BW, BH);
    S.transBuf = makeCanvas(BW, BH);
    S.s1 = buildScene1Assets(S.L);
    S.s2 = buildScene2Assets(S.L);
    S.s3 = buildScene3Assets(S.L);
    S.s4 = buildScene4Assets(S.L);
    S.safe = readSafeArea();
    updateUiLayout();
  }

  /* ------------------------------------------------------------------ *
   * Seamless Post-Epilogue Dacha Handoff & Scene Switching
   * ------------------------------------------------------------------ */
  var FARM_OUTRO = 1.55;
  function beginFarmExit(manual) {
    if (!S || S.farmFade) return;
    S.farmFade = { t: 0, dur: manual ? 0.36 : FARM_OUTRO, card: !manual };
    if (manual) playUiCue("browse", "paper", 0.09);
  }

  function goScene(nextIdx, dir, playSound) {
    if (!S || S.farmFade) return;
    if (nextIdx === SCENES.length && hasDachaTarget()) return beginFarmExit(playSound);
    var target = ((nextIdx % SCENES.length) + SCENES.length) % SCENES.length;
    if (S.buf && S.transBuf) {
      var tg = S.transBuf.getContext("2d");
      tg.clearRect(0, 0, S.transBuf.width, S.transBuf.height);
      tg.drawImage(S.buf, 0, 0);
      S.trans = { t: 0, dur: 0.72, dir: dir || 1 };
    }
    resetSceneState(target);
    if (playSound) playUiCue("browse", "paper", 0.08);
  }

  /* ------------------------------------------------------------------ *
   * Main Animation Frame Loop
   * ------------------------------------------------------------------ */
  function frame(now) {
    if (!S) return;
    S.raf = requestAnimationFrame(frame);
    if (S.portraitPause && S.portraitPause.matches) {
      S.last = now;
      return;
    }
    var dt = S.last ? (now - S.last) / 1000 : 0.016;
    S.last = now;
    if (!(dt > 0)) dt = 0.016;
    dt = Math.min(dt, 0.05);

    S.totalT += dt;
    S.sceneT += dt;

    var curSc = SCENES[S.scene];
    if (S.autoAdvance && !S.farmFade) {
      if (S.scene === SCENES.length - 1 && hasDachaTarget() && S.sceneT >= curSc.dur - FARM_OUTRO) {
        beginFarmExit(false);
      } else if (S.sceneT >= curSc.dur) {
        goScene(S.scene + 1, 1, false);
        curSc = SCENES[S.scene];
      }
    }
    if (S.farmFade) {
      S.farmFade.t += dt;
      if (S.farmFade.t >= S.farmFade.dur) { exit(true, null); return; }
    }

    updateCurrentScene(dt);
    updateActiveDotProgress();

    // Render active scene into low-res crisp pixel buffer
    var L = S.L, s = L.s;
    renderSceneByIndex(S.g, L, S.scene, S.st, S.sceneT);

    // Composite smooth cinematic transition wipe + crossfade if active
    if (S.trans) {
      S.trans.t += dt;
      var tp = clamp(S.trans.t / S.trans.dur, 0, 1);
      if (tp >= 1) {
        S.trans = null;
      } else {
        var fade = 1 - smoothstep(0, 1, tp);
        S.g.save();
        S.g.globalAlpha = fade;
        var slide = Math.round((1 - fade) * -10 * S.trans.dir);
        S.g.drawImage(S.transBuf, slide, 0);
        S.g.restore();
      }
    }

    // Crisp integer nearest-neighbor upscale blit to full device canvas
    var t = S.totalT;
    var wobX = Math.round(Math.sin(t * 0.68) * 1.1) * s;
    var wobY = Math.round(Math.sin(t * 1.15) * 0.85) * s;
    var ox = -L.M * s + wobX;
    var oy = -L.M * s + wobY;
    var dw = L.BW * s;
    var dh = L.BH * s;

    var ctx = S.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.drawImage(S.buf, ox, oy, dw, dh);

    drawHud();
  }

  /* ------------------------------------------------------------------ *
   * Input & Lifecycle Handlers
   * ------------------------------------------------------------------ */
  function onKeyDown(e) {
    if (!S) return;
    var k = e.key, c = e.code;
    if (k === "Escape" || k === "Esc") {
      e.preventDefault(); e.stopPropagation();
      exit(false);
      return;
    }
    if (k === "Tab") {
      var buttons = Array.prototype.slice.call(S.root.querySelectorAll("button"));
      if (buttons.length) {
        var first = buttons[0], last = buttons[buttons.length - 1];
        if (!S.root.contains(document.activeElement) || (e.shiftKey && document.activeElement === first) || (!e.shiftKey && document.activeElement === last)) {
          e.preventDefault(); e.stopPropagation();
          (e.shiftKey ? last : first).focus();
        }
      }
      return;
    }
    if ((k === " " || k === "Spacebar" || c === "Space") && e.target && e.target.closest && e.target.closest(".epilogue-overlay button")) {
      e.stopPropagation();
      return;
    }
    if (k === "ArrowRight" || c === "ArrowRight" || k === " " || k === "Spacebar" || c === "Space") {
      e.preventDefault(); e.stopPropagation();
      goScene(S.scene + 1, 1, true);
      return;
    }
    if (k === "ArrowLeft" || c === "ArrowLeft") {
      e.preventDefault(); e.stopPropagation();
      goScene(S.scene - 1, -1, true);
      return;
    }
    if (k === "ArrowUp" || c === "ArrowUp" || c === "KeyW") {
      e.preventDefault(); e.stopPropagation();
      if (!S.keyBoost && S.scene === 0) playUiCue("confirm", "whoosh", 0.05);
      S.keyBoost = true;
      return;
    }
    if (k === "1" || k === "2" || k === "3" || k === "4") {
      e.preventDefault(); e.stopPropagation();
      goScene(parseInt(k, 10) - 1, 1, true);
      return;
    }
    if (k !== "Tab") e.stopPropagation();
  }

  function onKeyUp(e) {
    if (!S) return;
    if (e.key === "ArrowUp" || e.code === "ArrowUp" || e.code === "KeyW") {
      S.keyBoost = false;
    }
    e.stopPropagation();
  }

  function onPointerDown(e) {
    if (!S) return;
    if (e.target && e.target.closest && e.target.closest("button")) return;
    S.ptrId = e.pointerId;
    S.ptrStartX = e.clientX;
    S.ptrStartY = e.clientY;
    if (!S.ptrBoost && S.scene === 0) playUiCue("confirm", "whoosh", 0.05);
    S.ptrBoost = true;
    if (e.cancelable) e.preventDefault();
  }

  function onPointerUp(e) {
    if (!S) return;
    if (S.ptrId != null && e.pointerId === S.ptrId) {
      var dx = e.clientX - S.ptrStartX;
      var dy = e.clientY - S.ptrStartY;
      S.ptrBoost = false;
      S.ptrId = null;
      // Horizontal swipe switches scenes smoothly on mobile & touchscreens!
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        goScene(S.scene + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1, true);
      }
    }
  }

  function onBlur() {
    if (S) { S.keyBoost = false; S.ptrBoost = false; S.ptrId = null; }
  }
  function onVis() {
    if (S) S.last = 0;
  }
  function onResize() { resize(); }
  function prevent(e) { if (e.cancelable) e.preventDefault(); }

  function exit(garden, cue) {
    if (!S) return;
    if (cue !== null) playUiCue(cue || "back", "type_click", 0.08);
    var cb = S.onExit;
    var farmCb = S.onContinueToFarm;
    var goFarm = garden === true;
    stop();
    if (goFarm) {
      if (typeof farmCb === "function") {
        try { farmCb({ fromEpilogue: true }); } catch (e) { if (window.console) console.error(e); }
        return;
      }
      if (window.Seasons && typeof window.Seasons.openDacha === "function") {
        if (typeof cb === "function" && cb.length > 0) {
          try { cb(true); } catch (e) { if (window.console) console.error(e); }
          return;
        }
        var storage = null;
        try { storage = window.localStorage; } catch (e) { storage = null; }
        window.Seasons.openDacha({
          storage: storage,
          fromEpilogue: true,
          onClose: function () {
            if (typeof cb === "function") {
              try { cb(false); } catch (e) { if (window.console) console.error(e); }
            }
          }
        });
        return;
      }
      if (typeof cb === "function") {
        try { cb(true); } catch (e) { if (window.console) console.error(e); }
      }
      return;
    }
    if (typeof cb === "function") {
      try { cb(false); } catch (e) { if (window.console) console.error(e); }
    }
  }

  /* ------------------------------------------------------------------ *
   * Pixel DOM Controls (0 Emojis! Uses media/sprites/ui/ pixel icons)
   * ------------------------------------------------------------------ */
  function makePixelIcon(src, alt) {
    var img = document.createElement("img");
    img.src = src;
    img.alt = alt;
    img.draggable = false;
    img.style.cssText =
      "width:16px;height:16px;display:block;flex:0 0 auto;" +
      "image-rendering:pixelated;image-rendering:crisp-edges;pointer-events:none;";
    return img;
  }

  function stylePixelBtn(b) {
    b.type = "button";
    b.style.cssText =
      "display:inline-flex;align-items:center;justify-content:center;gap:6px;" +
      "min-height:44px;min-width:44px;padding:0 12px;margin:0;box-sizing:border-box;" +
      "font-family:" + S.font + ";font-size:16px;font-weight:400;line-height:16px;letter-spacing:0;" +
      "color:#fff8ee;background:rgba(22,16,38,0.82);border:2px solid #ff5c93;border-radius:0;" +
      "box-shadow:2px 2px 0 #ffd070, 0 0 0 2px #161124;" +
      "text-shadow:2px 2px 0 #161124;cursor:pointer;-webkit-tap-highlight-color:transparent;" +
      "touch-action:manipulation;user-select:none;-webkit-user-select:none;outline:none;";
    b.addEventListener("pointerdown", function (e) { e.stopPropagation(); });
    b.addEventListener("touchstart", function (e) { e.stopPropagation(); }, { passive: true });
    return b;
  }

  function start(onExit, opts) {
    window.__mdEpilogueOpen = true;
    if (typeof window.__mdStopFinale === "function") {
      try { window.__mdStopFinale(); } catch (e) { /* ignore */ }
    }
    opts = opts || {};
    if (S) {
      if (typeof onExit === "function") S.onExit = onExit;
      if (typeof opts.onContinueToFarm === "function") S.onContinueToFarm = opts.onContinueToFarm;
      if (typeof opts.scene === "number") goScene(opts.scene, 1, false);
      return;
    }

    var startScene = typeof opts.scene === "number" ? clamp(opts.scene | 0, 0, SCENES.length - 1) : 0;
    var t0 = +opts.t0 || 0;

    S = {
      onExit: typeof onExit === "function" ? onExit : null,
      onContinueToFarm: typeof opts.onContinueToFarm === "function" ? opts.onContinueToFarm : null,
      farmFade: null,
      priorFocus: document.activeElement,
      portraitPause: window.matchMedia ? window.matchMedia("(orientation: portrait) and (max-width: 900px)") : null,
      font: fontFamily(),
      autoAdvance: opts.autoAdvance !== false,
      scene: startScene,
      sceneT: t0,
      totalT: t0,
      last: 0,
      raf: 0,
      trans: null,
      st: null,
      keyBoost: false,
      ptrBoost: false,
      ptrId: null,
      ptrStartX: 0,
      ptrStartY: 0,
      cssW: 0,
      cssH: 0,
      W: 0,
      H: 0,
      dpr: 1
    };

    try {
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    } catch (e) { /* ignore */ }

    var root = document.createElement("div");
    root.className = "epilogue-overlay";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-label", "Эпилог · Серёжа и Тая");
    var focusStyle = document.createElement("style");
    focusStyle.textContent = ".epilogue-overlay button:focus-visible{outline:2px solid #8febed!important;outline-offset:2px}";
    root.appendChild(focusStyle);
    root.style.cssText =
      "position:fixed;inset:0;left:0;top:0;right:0;bottom:0;z-index:80;background:#161124;overflow:hidden;" +
      "touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;";

    var canvas = document.createElement("canvas");
    canvas.style.cssText =
      "position:absolute;left:0;top:0;width:100%;height:100%;display:block;" +
      "image-rendering:pixelated;image-rendering:crisp-edges;";
    root.appendChild(canvas);

    var probe = document.createElement("div");
    probe.style.cssText =
      "position:absolute;visibility:hidden;pointer-events:none;left:0;top:0;width:0;height:0;" +
      "padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px);";
    root.appendChild(probe);

    S.root = root;
    S.canvas = canvas;
    S.probe = probe;
    S.ctx = canvas.getContext("2d");

    // Top-right «Закрыть» button
    var closeBtn = stylePixelBtn(document.createElement("button"));
    closeBtn.style.position = "absolute";
    closeBtn.style.zIndex = "3";
    closeBtn.setAttribute("aria-label", "Закрыть");
    closeBtn.appendChild(makePixelIcon("media/sprites/ui/close.png", "X"));
    var closeLabel = document.createElement("span");
    closeLabel.textContent = "Закрыть";
    closeBtn.appendChild(closeLabel);
    closeBtn.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); exit(false); });
    root.appendChild(closeBtn);

    // Bottom-center compact scene switcher dock: [Prev] [4 scene dots] [Next / Через 60 лет · Наша дача]
    var dock = document.createElement("div");
    dock.style.cssText =
      "position:absolute;left:50%;transform:translateX(-50%);bottom:12px;z-index:3;" +
      "display:inline-flex;align-items:center;gap:10px;max-width:calc(100vw - 16px);pointer-events:auto;";

    var prevBtn = stylePixelBtn(document.createElement("button"));
    prevBtn.style.padding = "0 10px";
    prevBtn.setAttribute("aria-label", "Предыдущая сцена");
    prevBtn.title = "Предыдущая сцена (ArrowLeft)";
    prevBtn.appendChild(makePixelIcon("media/sprites/ui/arrow_left.png", "<"));
    prevBtn.addEventListener("click", function (e) {
      e.preventDefault(); e.stopPropagation();
      goScene(S.scene - 1, -1, true);
    });
    dock.appendChild(prevBtn);

    var dotsWrap = document.createElement("div");
    dotsWrap.style.cssText =
      "display:inline-flex;align-items:center;gap:8px;padding:6px 10px;" +
      "background:rgba(22,16,38,0.78);border:2px solid rgba(255,208,112,0.72);" +
      "box-shadow:0 0 0 2px #161124;";
    var dots = [];
    for (var di = 0; di < SCENES.length; di++) {
      (function (idx) {
        var db = document.createElement("button");
        db.type = "button";
        db.setAttribute("aria-label", "Сцена " + (idx + 1) + ": " + SCENES[idx].title);
        db.title = SCENES[idx].title;
        db.style.cssText =
          "position:relative;height:12px;width:12px;padding:0;margin:0;border:2px solid rgba(255,244,230,0.48);" +
          "border-radius:0;background:rgba(22,16,38,0.62);cursor:pointer;overflow:hidden;" +
          "transition:width 0.2s ease;touch-action:manipulation;outline:none;";
        var fill = document.createElement("span");
        fill.style.cssText =
          "position:absolute;left:0;top:0;bottom:0;width:0%;background:#ff5c93;pointer-events:none;";
        db.appendChild(fill);
        db.addEventListener("pointerdown", function (e) { e.stopPropagation(); });
        db.addEventListener("touchstart", function (e) { e.stopPropagation(); }, { passive: true });
        db.addEventListener("click", function (e) {
          e.preventDefault(); e.stopPropagation();
          if (S.farmFade) return;
          if (idx !== S.scene) goScene(idx, idx > S.scene ? 1 : -1, true);
          else { playUiCue("browse", "paper", 0.08); S.sceneT = 0; resetSceneState(idx); }
        });
        dotsWrap.appendChild(db);
        dots.push({ btn: db, fill: fill });
      })(di);
    }
    dock.appendChild(dotsWrap);

    var nextBtn = stylePixelBtn(document.createElement("button"));
    nextBtn.style.padding = "0 10px";
    nextBtn.setAttribute("aria-label", "Следующая сцена");
    nextBtn.title = "Следующая сцена (ArrowRight / Space)";
    nextBtn.appendChild(makePixelIcon("media/sprites/ui/arrow_right.png", ">"));
    nextBtn.addEventListener("click", function (e) {
      e.preventDefault(); e.stopPropagation();
      goScene(S.scene + 1, 1, true);
    });
    dock.appendChild(nextBtn);

    root.appendChild(dock);

    S.closeBtn = closeBtn;
    S.dock = dock;
    S.prevBtn = prevBtn;
    S.nextBtn = nextBtn;
    S.dots = dots;

    (document.body || document.documentElement).appendChild(root);
    try { closeBtn.focus({ preventScroll: true }); } catch (e) { /* ignore */ }

    // Pre-build shared pixel sprites & soft additive glow maps
    S.lambo = buildLamborghiniSprite();
    S.glowRed = glowSprite(32, "255,44,72", 0.85);
    S.glowWhite = glowSprite(32, "232,248,255", 0.82);
    S.glowGold = glowSprite(32, "255,214,120", 0.74);
    S.glowRose = glowSprite(32, "255,112,166", 0.76);

    resize();
    resetSceneState(startScene);
    if (t0 > 0) S.sceneT = t0;

    S.listeners = [
      [window, "keydown", onKeyDown, true],
      [window, "keyup", onKeyUp, true],
      [window, "resize", onResize, false],
      [window, "orientationchange", onResize, false],
      [window, "blur", onBlur, false],
      [document, "visibilitychange", onVis, false],
      [window, "pointerup", onPointerUp, false],
      [window, "pointercancel", onPointerUp, false],
      [root, "pointerdown", onPointerDown, false],
      [root, "contextmenu", prevent, false],
      [root, "gesturestart", prevent, false]
    ];
    if (window.visualViewport) S.listeners.push([window.visualViewport, "resize", onResize, false]);
    for (var i = 0; i < S.listeners.length; i++) {
      var l = S.listeners[i];
      l[0].addEventListener(l[1], l[2], l[3]);
    }

    try { if (document.fonts && document.fonts.load) document.fonts.load("16px " + S.font); } catch (e) { /* ignore */ }
    S.raf = requestAnimationFrame(frame);
  }

  function stop() {
    if (!S) return;
    var st = S;
    S = null;
    window.__mdEpilogueOpen = false;
    try { cancelAnimationFrame(st.raf); } catch (e) { /* ignore */ }
    if (st.listeners) {
      for (var i = 0; i < st.listeners.length; i++) {
        var l = st.listeners[i];
        try { l[0].removeEventListener(l[1], l[2], l[3]); } catch (e) { /* ignore */ }
      }
    }
    if (st.root && st.root.parentNode) st.root.parentNode.removeChild(st.root);
    if (st.priorFocus && st.priorFocus.isConnected && typeof st.priorFocus.focus === "function") {
      try { st.priorFocus.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    }
  }

  function isOpen() { return !!S; }

  window.Epilogue = { start: start, stop: stop, isOpen: isOpen };
})();
