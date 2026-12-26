/* ==========================================================================
   trail.js — Открытый 2D-мир истории Серёжи и Таи (16-bit Stardew Valley 3/4)
   7 связанных регионов путешествия:
   1) ВДЦ «Орлёнок» · д/л «Звёздный» (1 ноября 2024, Чёрное море и костёр)
   2) Йошкар-Ола — Иркутск · Год на расстоянии и 30 декабря 2025
   3) Встреча в Йошкар-Оле · Набережная Брюгге и уютная кофейня
   4) 20 апреля · Снова в «Орлёнке» и площадь Знаменной группы
   5) 12 июня · Иркутск, озеро Байкал и скала Шаманка
   6) Лето в Москве · Красная площадь и Москва-Сити
   7) Возвращение в Йошкар-Олу · Закатный бульвар, Lamborghini и Финал
   ========================================================================== */
(function () {
  "use strict";

  const W = 3840;
  const H = 2560;
  const CHUNK_SIZE = 640; // 6x4 = 24 чанка (320x320 арт-px, кратно 16 без единого шва)
  const CHUNKS_X = Math.ceil(W / CHUNK_SIZE);
  const CHUNKS_Y = Math.ceil(H / CHUNK_SIZE);

  // Совместимые константы для модулей
  const INTRO = 320;
  const CH = 280;
  const HALF_X = W / 2; // 1920
  const HALF_Y = H / 2; // 1280
  const TRANSITION_BAND = 240;
  const SUN_SLANT_X = 1.32;

  // Золотой закатный бульвар Йошкар-Олы (Регион 7 -> Закатная площадь и Финал)
  const BLVD_X0 = 2420;
  const BLVD_X1 = 3460;

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function blvdY(wx) {
    const u = clamp((wx - BLVD_X0) / (BLVD_X1 - BLVD_X0), 0, 1);
    return 2014 - Math.round(40 * Math.sin(u * Math.PI));
  }

  // Старт на тёплой черноморской набережной ВДЦ «Орлёнок» у корпуса «Звёздный»
  const START_POS = { x: 580, y: 2006 };
  const DIARY_POS = { x: 654, y: 2024 };
  // Припаркованная Lamborghini Huracan на золотом закатном бульваре у финальной арки
  const CAR_START = { x: 3130, y: blvdY(3130) + 10 };

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hash2(x, y) {
    let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
    n = (n ^ (n >>> 13)) | 0;
    n = Math.imul(n, 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  function smoothNoise(x, y) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const u = fx * fx * (3 - 2 * fx);
    const v = fy * fy * (3 - 2 * fy);
    const a = hash2(ix, iy);
    const b = hash2(ix + 1, iy);
    const c = hash2(ix, iy + 1);
    const d = hash2(ix + 1, iy + 1);
    return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
  }

  /* -------------------- 4 органичных сезонных пояса для 7 регионов -------------------- */
  // Запад-Юг (x < 1460, y >= 1310): autumn (1 ноября 2024 · Орлёнок «Звёздный»)
  // Запад-Север (x < 1460, y < 1310): winter (Йошкар-Ола — Иркутск · 30 декабря 2025)
  // Центр (1460 <= x < 2460): spring (Север: Набережная Брюгге; Юг: 20 апреля · Знаменная группа)
  // Восток (x >= 2460): summer (СВ: Иркутск и Байкал; Центр-В: Москва; ЮВ: Йошкар-Ола и Lamborghini в закат)
  const BORDER_X1 = 1460;
  const BORDER_X2 = 2460;
  const BORDER_Y = 1310;

  function seasonAtRaw(wx, wy) {
    if (wx < BORDER_X1) {
      return wy < BORDER_Y ? "winter" : "autumn";
    }
    if (wx < BORDER_X2) {
      return "spring";
    }
    return "summer";
  }

  function seasonAt(wx, wy) {
    const x = typeof wx === "number" ? wx : START_POS.x;
    const y = typeof wy === "number" ? wy : START_POS.y;
    const waveX = Math.sin(y / 350) * 68 + (smoothNoise(x / 128, y / 128) - 0.5) * 150 + (smoothNoise(x / 46, y / 46) - 0.5) * 36;
    const waveY = Math.sin(x / 410) * 64 + (smoothNoise(x / 128 + 31, y / 128 + 17) - 0.5) * 150 + (smoothNoise(x / 46 + 13, y / 46 + 9) - 0.5) * 36;
    const sx = x + clamp(waveX, -135, 135);
    const sy = y + clamp(waveY, -125, 125);
    return seasonAtRaw(sx, sy);
  }

  function districtAt(wx, wy) {
    const x = typeof wx === "number" ? wx : START_POS.x;
    const y = typeof wy === "number" ? wy : START_POS.y;
    if (x < BORDER_X1) {
      if (y >= BORDER_Y) {
        return { id: "orlyonok_zvezdny", name: "ВДЦ «Орлёнок» · д/л «Звёздный»", season: "autumn" };
      }
      return { id: "distance_ny", name: "Йошкар-Ола — Иркутск · 30 декабря", season: "winter" };
    }
    if (x < BORDER_X2) {
      if (y < BORDER_Y) {
        return { id: "yoshkar_brugge", name: "Йошкар-Ола · Набережная Брюгге", season: "spring" };
      }
      return { id: "orlyonok_flag", name: "«Орлёнок» · Знаменная группа", season: "spring" };
    }
    if (y < 1160) {
      return { id: "irkutsk_baikal", name: "Иркутск и Байкал · Скала Шаманка", season: "summer" };
    }
    if (y < 1810) {
      return { id: "moscow_trip", name: "Москва · Красная площадь и Сити", season: "summer" };
    }
    return { id: "yoshkar_sunset", name: "Йошкар-Ола · Закатный бульвар", season: "summer" };
  }

  /* -------------------- Морское побережье, канал Брюгге, озеро Байкал и дороги -------------------- */
  function smin(a, b, k) {
    const h = Math.max(k - Math.abs(a - b), 0) / k;
    return Math.min(a, b) - h * h * k * 0.25;
  }

  // 1. Чёрное море вдоль южного берега «Орлёнка» (Регионы 1 и 4: x <= 2380)
  function blackSeaShoreY(wx) {
    if (wx > 2405) return H + 140;
    const endCurve = wx > 2170 ? Math.pow((wx - 2170) / 220, 2) * 440 : 0;
    return 2180 + 20 * Math.sin(wx / 175) - 11 * Math.cos(wx / 92) + endCurve;
  }

  // 2. Канал Малой Кокшаги вдоль Набережной Брюгге (Регион 3: x in [1585..2365], y ~ 382)
  const BRUGGE_CANAL = { x0: 1585, x1: 2365, halfH: 30 };
  function bruggeCanalY(wx) {
    return 382 + 5 * Math.sin((wx - 1600) / 185);
  }
  const BRUGGE_BRIDGE = {
    x: 1855,
    y: Math.round(bruggeCanalY(1855)),
    halfW: 48,
    halfH: 40,
  };

  // 3. Кристально-бирюзовое озеро Байкал у скалы Шаманка (Регион 5: СВ утёс)
  function baikalShoreX(wy) {
    if (wy > 980 || wy < 90) return W + 140;
    const southBend = wy > 785 ? Math.pow((wy - 785) / 185, 2) * 490 : 0;
    const northBend = wy < 210 ? Math.pow((210 - wy) / 110, 2) * 180 : 0;
    return 3388 + 30 * Math.sin((wy - 220) / 132) - 14 * Math.cos(wy / 72) + southBend + northBend;
  }

  function brookX(wy) {
    return baikalShoreX(wy);
  }

  function bridgeAt(wx, wy) {
    if (Math.abs(wx - BRUGGE_BRIDGE.x) <= BRUGGE_BRIDGE.halfW && Math.abs(wy - BRUGGE_BRIDGE.y) <= BRUGGE_BRIDGE.halfH) {
      return "brugge";
    }
    return null;
  }

  // Возвращает { kind: "sea" | "canal" | "baikal", depth: 0..1 } или null
  function waterInfoAt(wx, wy) {
    if (bridgeAt(wx, wy)) return null;

    // Чёрное море (юг Регионов 1 и 4)
    if (wx <= 2400 && wy >= 2110) {
      const sy = blackSeaShoreY(wx);
      if (wy > sy) {
        return { kind: "sea", depth: clamp((wy - sy) / 96, 0.05, 1) };
      }
    }

    // Канал Набережной Брюгге (Регион 3)
    if (wx >= BRUGGE_CANAL.x0 && wx <= BRUGGE_CANAL.x1 && wy >= 330 && wy <= 435) {
      const cy = bruggeCanalY(wx);
      const dy = Math.abs(wy - cy);
      const endFade = Math.min(wx - BRUGGE_CANAL.x0, BRUGGE_CANAL.x1 - wx);
      const effHalf = endFade < 18 ? BRUGGE_CANAL.halfH * Math.sqrt(Math.max(0, endFade / 18)) : BRUGGE_CANAL.halfH;
      if (dy < effHalf) {
        return { kind: "canal", depth: clamp(1 - dy / Math.max(1, effHalf), 0.12, 1) };
      }
    }

    // Озеро Байкал (СВ, Регион 5)
    if (wx >= 3320 && wy >= 100 && wy <= 975) {
      const bx = baikalShoreX(wy);
      if (wx > bx) {
        return { kind: "baikal", depth: clamp((wx - bx) / 110, 0.06, 1) };
      }
    }

    return null;
  }

  function waterDepthAt(wx, wy) {
    const info = waterInfoAt(wx, wy);
    return info ? info.depth : 0;
  }

  function isWaterAt(wx, wy, pad) {
    const p = pad || 0;
    if (waterDepthAt(wx, wy) > 0) return true;
    if (p <= 0) return false;
    return waterDepthAt(wx + p, wy) > 0
      || waterDepthAt(wx - p, wy) > 0
      || waterDepthAt(wx, wy + p) > 0
      || waterDepthAt(wx, wy - p) > 0;
  }

  // Геометрия дорожной сети по всем 7 регионам
  function northRoadY(wx) {
    return 660 + 16 * Math.sin((wx - 880) / 340) - 10 * Math.cos((wx - 1900) / 290);
  }

  function midRoadY(wx) {
    return 1260 + 20 * Math.sin((wx - 1510) / 360);
  }

  function moscowRoadY(wx) {
    return 1575 + 14 * Math.sin((wx - 2920) / 280);
  }

  function southRoadY(wx) {
    return 2008 + 14 * Math.sin((wx - 760) / 320);
  }

  function westRoadX(wy) {
    return 612 + 22 * Math.sin((wy - 1300) / 340);
  }

  function midRoadX(wy) {
    return 1510 - 20 * Math.sin((wy - 1260) / 330);
  }

  function midEastRoadX(wy) {
    return 2450 + 18 * Math.sin((wy - 1320) / 340);
  }

  function eastRoadX(wy) {
    return 2910 + 16 * Math.sin((wy - 1320) / 320);
  }

  const ROUNDABOUT_CENTER = { x: 1510, y: 1260, r: 94 };
  const FLAG_PLAZA = { x: 1960, y: 1996, r: 108 };
  const FINALE_PLAZA = { x: 3460, y: 2014, r: 132 };

  function distToSegment(px, py, ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy || 1;
    const t = clamp(((px - ax) * dx + (py - ay) * dy) / len2, 0, 1);
    return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
  }

  function distToPolyline(px, py, pts) {
    let best = Infinity;
    for (let i = 0; i < pts.length - 1; i++) {
      const d = distToSegment(px, py, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
      if (d < best) best = d;
    }
    return best;
  }

  const PARK_FOOTPATHS = [
    // Регион 1: подход к корпусу «Звёздный» и тропинка к орлятскому костру
    { hw: 26, pts: [[860, 1900], [860, 1955], [864, southRoadY(864)]] },
    { hw: 18, pts: [[445, 1924], [472, 1972], [516, southRoadY(516)]] },
    { hw: 17, pts: [[1140, 1928], [1144, 1968], [1150, southRoadY(1150)]] },

    // Регион 2: подход к домику 30 декабря 2025, телефонной будке и зимним сундукам
    { hw: 24, pts: [[890, 548], [890, 602], [892, northRoadY(892)]] },
    { hw: 17, pts: [[655, 582], [658, 618], [662, northRoadY(662)]] },
    { hw: 17, pts: [[455, 955], [520, 952], [westRoadX(950), 950]] },
    { hw: 17, pts: [[1170, 940], [1180, 820], [1186, northRoadY(1186)]] },

    // Регион 3: Набережная Брюгге — подъезд через каменный мост, северная набережная и вход в кофейню
    { hw: 22, pts: [[1855, northRoadY(1855)], [1855, 520], [BRUGGE_BRIDGE.x, BRUGGE_BRIDGE.y], [1855, 338]] },
    { hw: 16, pts: [[1610, 338], [1855, 338], [2235, 338]] },
    { hw: 24, pts: [[2155, 594], [2155, 632], [2158, northRoadY(2158)]] },
    { hw: 17, pts: [[1710, 865], [1620, 862], [midRoadX(860), 860]] },

    // Регион 4: парадная аллея к залу Знаменной группы «Орлёнка»
    { hw: 30, pts: [[1960, 1838], [1960, 1915], [1960, 1995]] },
    { hw: 17, pts: [[2235, 1922], [2238, 1966], [2242, southRoadY(2242)]] },

    // Регион 5: подход к павильону Байкала, смотровой скале Шаманка и лавочке над утёсом
    { hw: 24, pts: [[3155, 538], [3155, 600], [3162, northRoadY(3162)]] },
    { hw: 19, pts: [[3230, northRoadY(3230)], [3275, 705], [3275, 742]] },
    { hw: 18, pts: [[3235, northRoadY(3235)], [3305, 610], [3315, 515]] },
    { hw: 17, pts: [[3060, 835], [2985, 835], [eastRoadX(835), 835]] },

    // Регион 6: вход к Панораме Москвы, Москва-Сити и Кремлёвской башне
    { hw: 26, pts: [[3175, 1460], [3175, 1518], [3175, moscowRoadY(3175)]] },
    { hw: 20, pts: [[2695, 1465], [2695, 1520], [2695, moscowRoadY(2695)]] },
    { hw: 20, pts: [[3495, 1472], [3495, 1524], [3495, moscowRoadY(3495)]] },

    // Регион 7: вход в уютный дом Йошкар-Олы и прогулочная аллея закатного бульвара
    { hw: 24, pts: [[2695, 1872], [2695, 1930], [2695, blvdY(2695)]] },
    { hw: 18, pts: [[2610, blvdY(2610)], [2630, 2175], [2860, 2210], [3150, 2190], [3340, 2095], [3390, 2045]] },
  ];

  // Возвращает тип дорожного покрытия:
  // "bridge" | "plaza" | "blvd" | "blvd_curb" | "avenue" | "side" | null
  function roadTypeAt(wx, wy) {
    if (isWaterAt(wx, wy, 0)) return null;

    // 0. Каменный арочный мост на Набережной Брюгге
    if (bridgeAt(wx, wy)) return "bridge";

    // 1. Три знаковые площади (Закатный Финал, Площадь Знаменной группы, Центральное кольцо)
    const dFin = Math.hypot(wx - FINALE_PLAZA.x, wy - FINALE_PLAZA.y);
    if (dFin <= FINALE_PLAZA.r + 12) {
      return dFin > FINALE_PLAZA.r ? "blvd_curb" : "plaza";
    }

    const dFlag = Math.hypot(wx - FLAG_PLAZA.x, wy - FLAG_PLAZA.y);
    if (dFlag <= FLAG_PLAZA.r + 10) {
      return dFlag > FLAG_PLAZA.r ? "blvd_curb" : "plaza";
    }

    const dHub = Math.hypot(wx - ROUNDABOUT_CENTER.x, wy - ROUNDABOUT_CENTER.y);
    if (dHub <= ROUNDABOUT_CENTER.r + 10) {
      return dHub > ROUNDABOUT_CENTER.r ? "blvd_curb" : "plaza";
    }

    // 2. Золотой закатный бульвар Йошкар-Олы (Регион 7)
    if (wx >= BLVD_X0 - 36 && wx <= BLVD_X1 + 20) {
      const cx = clamp(wx, BLVD_X0 - 32, BLVD_X1);
      const by = blvdY(cx);
      const tIn = clamp((cx - (BLVD_X0 - 32)) / 56, 0, 1);
      const halfW = 36 + tIn * 14;
      const d = Math.hypot(wx - cx, wy - by);
      if (d <= halfW) return "blvd";
      if (d <= halfW + 10) return "blvd_curb";
    }

    // 3. Связанная сеть главных проспектов со скруглёнными перекрёстками (smooth-min)
    const wob = (smoothNoise(wx / 58, wy / 58) - 0.5) * 5;
    let dRoad = 1e6;

    // Северный маршрут путешествия (Йошкар-Ола — Иркутск -> Набережная Брюгге -> Утёс Байкала)
    {
      const cx = clamp(wx, 420, 3235);
      const d = Math.hypot(wx - cx, wy - northRoadY(cx)) - 35;
      dRoad = Math.min(dRoad, d);
    }
    // Центральная поперечная авеню
    {
      const cx = clamp(wx, 612, 2912);
      const d = Math.hypot(wx - cx, wy - midRoadY(cx)) - 34;
      dRoad = smin(dRoad, d, 40);
    }
    // Летний Московский проспект (Москва-Сити — Красная площадь)
    {
      const cx = clamp(wx, 2450, 3525);
      const d = Math.hypot(wx - cx, wy - moscowRoadY(cx)) - 35;
      dRoad = smin(dRoad, d, 40);
    }
    // Черноморская приморская набережная (Орлёнок «Звёздный» -> Площадь Знаменной группы -> Закатный бульвар)
    {
      const cx = clamp(wx, 420, BLVD_X0 + 16);
      const d = Math.hypot(wx - cx, wy - southRoadY(cx)) - 35;
      dRoad = smin(dRoad, d, 40);
    }
    // Западный проспект (от берега «Орлёнка» на север в зиму расстояний)
    {
      const cy = clamp(wy, 655, 2008);
      const d = Math.hypot(wx - westRoadX(cy), wy - cy) - 33;
      dRoad = smin(dRoad, d, 42);
    }
    // Центральный меридиан (между зимне-осенним западом и весенним центром)
    {
      const cy = clamp(wy, 658, 2008);
      const d = Math.hypot(wx - midRoadX(cy), wy - cy) - 34;
      dRoad = smin(dRoad, d, 42);
    }
    // Восточно-центральный меридиан (связывает Брюгге, Москву и Закатный бульвар)
    {
      const cy = clamp(wy, 658, 2012);
      const d = Math.hypot(wx - midEastRoadX(cy), wy - cy) - 33;
      dRoad = smin(dRoad, d, 42);
    }
    // Восточный проспект (Иркутск/Байкал -> Москва -> Закатный бульвар Йошкар-Олы)
    {
      const cy = clamp(wy, 660, blvdY(2910));
      const d = Math.hypot(wx - eastRoadX(cy), wy - cy) - 34;
      dRoad = smin(dRoad, d, 42);
    }

    // Разворотные видовые площадки без резких обрывов дороги
    const loops = [
      [420, northRoadY(420), 42],
      [3235, northRoadY(3235), 50],
      [3525, moscowRoadY(3525), 46],
      [420, southRoadY(420), 44],
    ];
    for (let i = 0; i < loops.length; i++) {
      dRoad = smin(dRoad, Math.hypot(wx - loops[i][0], wy - loops[i][1]) - loops[i][2], 22);
    }

    if (dRoad + wob <= 0) return "avenue";

    // 4. Парковые и входные дорожки
    for (let i = 0; i < PARK_FOOTPATHS.length; i++) {
      const fp = PARK_FOOTPATHS[i];
      if (distToPolyline(wx, wy, fp.pts) <= fp.hw + wob * 0.45) return "side";
    }
    return null;
  }

  function isRoadAt(wx, wy, pad) {
    const p = pad || 0;
    if (roadTypeAt(wx, wy)) return true;
    if (p <= 0) return false;
    return Boolean(
      roadTypeAt(wx + p, wy)
      || roadTypeAt(wx - p, wy)
      || roadTypeAt(wx, wy + p)
      || roadTypeAt(wx, wy - p)
    );
  }

  /* -------------------- Единая NW->SE система теней и 3D-архитектуры -------------------- */
  function makePx(ctx, ox, oy, s) {
    const PK = window.PixelKit;
    if (PK && PK.makePx) return PK.makePx(ctx, ox, oy, s);
    const step = s || 1;
    const bx = Math.round(ox);
    const by = Math.round(oy);
    return (dx, dy, w, h, col) => {
      ctx.fillStyle = col;
      ctx.fillRect(
        Math.round(bx + dx * step),
        Math.round(by + dy * step),
        Math.max(1, Math.round(w * step)),
        Math.max(1, Math.round(h * step))
      );
    };
  }

  function drawUnifiedBuildingShadow(ctx, x, y, s, xLeft, xRight, sideDepth, height) {
    const S = window.PixelSprites;
    if (S && S.drawUnifiedShadowWorld) {
      S.drawUnifiedShadowWorld(ctx, x, y, s, {
        kind: "building",
        xLeft,
        xRight,
        sideDepth,
        height,
      });
      return;
    }
    const px = makePx(ctx, x, y, s);
    const castY = Math.max(3, Math.min(12, Math.round((height || 36) * 0.12)));
    for (let r = 0; r <= castY; r++) {
      const dx = Math.round(r * SUN_SLANT_X);
      px(xLeft + dx, r, xRight - xLeft + sideDepth, 1, "rgba(18, 24, 42, 0.26)");
    }
  }

  function drawUnifiedPropShadow(ctx, x, y, s, spec) {
    const S = window.PixelSprites;
    if (S && S.drawUnifiedShadowWorld) {
      S.drawUnifiedShadowWorld(ctx, x, y, s, spec);
      return;
    }
    const px = makePx(ctx, x, y, s);
    const xL = spec.xLeft != null ? spec.xLeft : -(spec.rx || 6);
    const xR = spec.xRight != null ? spec.xRight : (spec.rx || 6);
    const castY = Math.max(2, Math.round((spec.height || 12) * 0.22));
    for (let r = 0; r < castY; r++) {
      const dx = Math.round(r * SUN_SLANT_X);
      px(xL + dx, r, Math.max(2, xR - xL), 1, "rgba(18, 24, 42, 0.26)");
    }
  }

  // Правая объёмная 3D-стена, уходящая на северо-восток под углом 3/4 (sy = -floor(d * 0.5))
  function draw3DSideWall(px, xRight, yTop, yBottom, depth, pal, opts) {
    const o = opts || {};
    const plinthH = o.plinthH != null ? o.plinthH : 5;
    for (let d = 1; d <= depth; d++) {
      const sy = -Math.floor(d * 0.5);
      const top = yTop + sy;
      const bot = yBottom + sy;
      const h = bot - top;
      const isEdge = d === depth;
      px(xRight + d, top, 1, h, isEdge ? pal.out : (d % 3 === 0 ? pal.wallDark : pal.wall));
      if (!isEdge && plinthH > 0) {
        px(xRight + d, bot - plinthH, 1, plinthH - 1, pal.plinth || pal.wallDark);
      }
      if (!isEdge) {
        px(xRight + d, top, 1, 1, pal.out);
        px(xRight + d, bot - 1, 1, 1, pal.out);
      }
    }
    if (o.floors && depth >= 8) {
      for (let f = 0; f < o.floors; f++) {
        const wy = yTop + 8 + f * 17;
        if (wy + 9 < yBottom - plinthH) {
          px(xRight + 4, wy - 2, 4, 8, pal.out);
          px(xRight + 5, wy - 1, 2, 6, o.winCol || "#3f6587");
        }
      }
    }
  }

  // Объёмная плоская 3D-крыша с парапетом, уходящая на северо-восток
  function draw3DFlatRoof(px, xLeft, xRight, yTop, depth, pal, opts) {
    const o = opts || {};
    const paraH = o.paraH != null ? o.paraH : 3;
    const w = xRight - xLeft;
    for (let d = depth; d >= 1; d--) {
      const sy = -Math.floor(d * 0.5);
      const col = d === depth ? pal.out : (o.winter ? "#e6f0fc" : pal.deck);
      px(xLeft + d, yTop - paraH + sy, w + 1, paraH + 1, col);
      if (d < depth) {
        px(xLeft + d, yTop - paraH + sy, 1, 1, pal.out);
        px(xLeft + w + d, yTop - paraH + sy, 1, paraH, pal.out);
      }
    }
    px(xLeft, yTop - paraH, w + 1, paraH, pal.out);
    px(xLeft + 1, yTop - paraH + 1, w - 1, Math.max(1, paraH - 1), o.winter ? "#f4f9ff" : pal.parapet);
  }

  // Объёмная скатная 3D-крыша (конёк и правый скат уходят на северо-восток)
  function draw3DPitchedRoof(px, xLeft, xRight, yEave, ridgeH, depth, pal, opts) {
    const o = opts || {};
    const w = xRight - xLeft;
    const half = Math.floor(w / 2);
    // Правый и задний 3D-скат крыши
    for (let d = depth; d >= 1; d--) {
      const sy = -Math.floor(d * 0.5);
      for (let r = 0; r <= ridgeH; r++) {
        const inset = Math.floor((r / Math.max(1, ridgeH)) * half);
        const rx0 = xLeft + inset + d;
        const rx1 = xRight - inset + d;
        const spanW = Math.max(1, rx1 - rx0 + 1);
        const col = (d === depth || r === ridgeH)
          ? pal.out
          : (o.winter ? (r > ridgeH - 3 ? "#ffffff" : "#dce9f8") : (d % 2 === 0 ? pal.dark : pal.mid));
        px(rx0, yEave - r + sy, spanW, 1, col);
      }
    }
    // Передний фронтон/скат
    for (let r = 0; r <= ridgeH; r++) {
      const inset = Math.floor((r / Math.max(1, ridgeH)) * half);
      const sx = xLeft + inset;
      const sw = Math.max(2, w - inset * 2 + 1);
      px(sx, yEave - r, sw, 1, pal.out);
      if (sw > 2 && r < ridgeH) {
        const fill = o.winter
          ? (r % 4 === 0 ? "#cfe0f5" : "#f2f8ff")
          : (r % 3 === 0 ? pal.dark : (r > ridgeH * 0.6 ? pal.hi : pal.light));
        px(sx + 1, yEave - r, sw - 2, 1, fill);
      }
    }
  }

  /* -------------------- 7 Авторских 3D Зданий Истории Серёжи и Таи -------------------- */
  function drawStoryLandmark(ctx, type, x, y, s, t, seasonOverride) {
    const step = s || 3;
    const px = makePx(ctx, x, y, step);
    const time = t || 0;

    switch (type) {
      case "zvezdny_camp": {
        // 1. ВДЦ «Орлёнок» · корпус «Звёздный» (1 ноября 2024)
        // Светлый черноморский модернизм с панорамным морским остеклением и звёздным фризом
        const O = "#2b3547";
        drawUnifiedBuildingShadow(ctx, x, y, step, -50, 50, 13, 62);
        px(-52, -1, 104, 2, "#c8b99e");

        draw3DSideWall(px, 50, -56, 0, 13, {
          out: O, wall: "#cfc5b0", wallDark: "#b5aa93", plinth: "#505a6b",
        }, { plinthH: 6, floors: 2, winCol: "#2b6e9e" });
        draw3DFlatRoof(px, -50, 50, -56, 13, {
          out: O, parapet: "#f5efe2", deck: "#5b718c",
        }, { paraH: 4 });

        // Главный фасад
        px(-50, -56, 101, 56, O);
        px(-49, -55, 99, 54, "#efe8d8");
        px(-49, -55, 99, 2, "#ffffff");
        px(-49, -6, 99, 5, "#596375");

        // Космический сине-золотой фриз «Звёздного» наверху (чистый пиксель-арт без текста)
        px(-46, -52, 93, 9, "#162d54");
        px(-45, -51, 91, 7, "#1e3f73");
        // Созвездия и центральная восьмилучевая золотая звезда «Звёздного»
        px(-2, -50, 5, 5, "#ffe066");
        px(0, -52, 1, 9, "#fff5b8");
        px(-4, -48, 9, 1, "#fff5b8");
        [[-34, -49], [-24, -47], [-14, -50], [14, -50], [24, -47], [34, -49]].forEach(([sx, sy], idx) => {
          const tw = Math.sin(time * 3.5 + idx) > 0 ? "#fff6c2" : "#ffd25a";
          px(sx, sy, 2, 2, tw);
        });
        // Орбитальная дуга на мозаике
        px(-28, -46, 18, 1, "#57b8e0");
        px(11, -46, 18, 1, "#57b8e0");

        // Панорамные морские ленточные окна 2-го этажа с белыми солнцезащитными рёбрами
        px(-45, -40, 91, 14, O);
        px(-44, -39, 89, 12, "#286694");
        for (let wx = -42; wx <= 38; wx += 10) {
          const warm = ((wx / 10) & 1) === 0;
          px(wx, -38, 7, 10, warm ? "#ffd97d" : "#4ea3cf");
          px(wx, -38, 3, 4, warm ? "#fff4c4" : "#9be0ff");
          px(wx + 8, -40, 2, 14, "#f7f3e8");
        }
        // Балконная терраса с видом на Чёрное море
        px(-47, -25, 95, 3, "#d9cfba");
        px(-47, -25, 95, 1, "#ffffff");

        // Первый этаж: боковые витражные окна + центральный вход с парящим козырьком
        [-42, -30, 18, 30].forEach((wx, idx) => {
          px(wx, -19, 10, 12, O);
          px(wx + 1, -18, 8, 10, idx % 2 === 0 ? "#ffe08a" : "#428cb8");
          px(wx + 1, -18, 3, 4, "#fff6cf");
          px(wx + 4, -18, 1, 10, "#efe8d8");
        });

        // Козырёк и стеклянные двустворчатые двери входа (dx=-9, dy=-18, dw=18, dh=17)
        px(-16, -23, 33, 4, O);
        px(-15, -22, 31, 2, "#3587b8");
        px(-15, -23, 31, 1, "#9be0ff");
        [-13, 12].forEach((cx) => px(cx, -19, 2, 18, "#d8cfbc"));
        px(-9, -18, 18, 17, O);
        px(-8, -17, 7, 15, "#ffe494");
        px(1, -17, 7, 15, "#ffe494");
        px(-7, -16, 3, 6, "#fff9d9");
        px(2, -16, 3, 6, "#fff9d9");
        px(-13, -1, 27, 2, "#b5ab96");
        break;
      }

      case "distance_ny": {
        // 2. Домик предновогодней ночи 30 декабря 2025 (Йошкар-Ола — Иркутск · Мы вместе!)
        const O = "#2e1f1c";
        drawUnifiedBuildingShadow(ctx, x, y, step, -46, 46, 12, 60);
        px(-48, -1, 96, 2, "#dce8f8");

        draw3DSideWall(px, 46, -38, 0, 12, {
          out: O, wall: "#7a4630", wallDark: "#5e3422", plinth: "#3d424f",
        }, { plinthH: 5, floors: 1, winCol: "#ffd470" });
        draw3DPitchedRoof(px, -48, 48, -38, 18, 12, {
          out: O, dark: "#5c2630", mid: "#7d3340", light: "#9e4252", hi: "#bd5b6c",
        }, { winter: true });

        // Печная труба с тёплым новогодним дымком
        px(24, -58, 8, 12, O);
        px(25, -57, 6, 10, "#9e4739");
        px(24, -59, 8, 2, "#f4f9ff");
        const puff = Math.round(Math.sin(time * 2.2) * 2);
        px(27 + puff, -64, 4, 3, "rgba(240, 247, 255, 0.72)");
        px(30 + puff, -69, 5, 3, "rgba(240, 247, 255, 0.48)");

        // Две тёплые половинки фасада (левая — Йошкар-Ола, правая — Иркутск), соединённые аркой 30 декабря
        px(-46, -38, 93, 38, O);
        px(-45, -37, 44, 36, "#9e5a3c");
        px(1, -37, 44, 36, "#874b36");
        for (let ly = -33; ly <= -9; ly += 4) {
          px(-45, ly, 44, 1, "#784129");
          px(1, ly, 44, 1, "#693726");
        }
        px(-45, -5, 90, 4, "#464d5c");

        // Центральный фронтон с новогодними часами и золотым сердцем связи городов
        px(-15, -48, 31, 47, O);
        px(-14, -47, 29, 45, "#dfd5c5");
        px(-16, -49, 33, 3, "#f4f9ff");
        // Часы почти в полночь 30 декабря + пиксельное сердце над дверью
        px(-5, -44, 11, 11, O);
        px(-4, -43, 9, 9, "#fff7d6");
        px(0, -42, 1, 4, "#2e1f1c");
        px(0, -39, 3, 1, "#c9344c");
        px(-3, -29, 2, 2, "#ff4d6d");
        px(1, -29, 2, 2, "#ff4d6d");
        px(-4, -28, 9, 2, "#ff4d6d");
        px(-2, -26, 5, 1, "#ff4d6d");
        px(0, -25, 1, 1, "#ff4d6d");

        // Сияющие уютные окна в обеих половинках дома со снегом на подоконниках
        [-38, -26, 17, 29].forEach((wx, idx) => {
          px(wx, -27, 10, 14, O);
          px(wx + 1, -26, 8, 12, idx < 2 ? "#ffd875" : "#ffbe66");
          px(wx + 1, -26, 3, 5, "#fff7cc");
          px(wx + 4, -26, 1, 12, "#593425");
          px(wx + 1, -20, 8, 1, "#593425");
          px(wx - 1, -13, 12, 2, "#f4f9ff");
        });

        // Праздничная новогодняя гирлянда вдоль карниза
        const gCols = ["#ffe066", "#ff4d6d", "#72efdd", "#ff9ebb"];
        for (let gx = -42; gx <= 42; gx += 6) {
          const on = Math.sin(time * 4.2 + gx * 0.3) > -0.3;
          px(gx, -36, 2, 2, on ? gCols[Math.abs(gx) % gCols.length] : "#3a3542");
        }

        // Тёплая дубовая дверь (dx=-7, dy=-18, dw=14, dh=17) с еловым венком
        px(-7, -18, 14, 17, O);
        px(-6, -17, 12, 15, "#6e3f28");
        px(-4, -15, 8, 6, "#ffe494");
        px(-2, -14, 4, 3, "#256338");
        px(-1, -15, 2, 1, "#e0314b");
        px(-10, -1, 20, 2, "#eef5ff");
        break;
      }

      case "yoshkar_visit": {
        // 3. Встреча в Йошкар-Оле · Уютная кофейня на Набережной Брюгге
        // Аутентичный фламандский кирпичный фасад со ступенчатым щипцом и тёплыми витринами
        const O = "#2e1a18";
        drawUnifiedBuildingShadow(ctx, x, y, step, -44, 44, 12, 64);
        px(-46, -1, 92, 2, "#b5a698");

        draw3DSideWall(px, 44, -42, 0, 12, {
          out: O, wall: "#8f3428", wallDark: "#70261c", plinth: "#3e3a42",
        }, { plinthH: 5, floors: 2, winCol: "#ffd884" });
        draw3DPitchedRoof(px, -44, 44, -42, 18, 12, {
          out: O, dark: "#5c211c", mid: "#7d2e27", light: "#a13d34", hi: "#bf5247",
        }, {});

        // Кирпичный корпус с белокаменными рустами Брюгге
        px(-44, -42, 89, 42, O);
        px(-43, -41, 87, 40, "#b54434");
        px(-43, -5, 87, 4, "#453f47");
        for (let wy = -39; wy <= -9; wy += 6) {
          px(-43, wy, 3, 3, "#f2ead8");
          px(41, wy, 3, 3, "#f2ead8");
        }

        // Высокий фламандский ступенчатый щипец (5 ступеней с белокаменными навершиями и шпилем)
        const steps = [
          [-34, 69, -46],
          [-26, 53, -51],
          [-18, 37, -56],
          [-11, 23, -61],
          [-5, 11, -65],
        ];
        steps.forEach(([sx, sw, sy]) => {
          px(sx, sy, sw, 6, O);
          px(sx + 1, sy + 1, sw - 2, 5, "#b54434");
          px(sx - 1, sy, sw + 2, 2, "#f5efe0");
        });
        px(-1, -70, 3, 5, "#f5efe0");
        px(0, -73, 1, 3, "#ffe066");

        // Круглое слуховое окно и арочные окна 2-го этажа
        px(-4, -57, 9, 9, "#f5efe0");
        px(-3, -56, 7, 7, "#2c4f73");
        px(-2, -55, 4, 4, "#ffd980");
        [-33, -19, 10, 24].forEach((wx) => {
          px(wx - 1, -37, 11, 13, "#f2ead8");
          px(wx, -36, 9, 12, O);
          px(wx + 1, -35, 7, 10, "#ffd87d");
          px(wx + 4, -35, 1, 10, "#f2ead8");
        });

        // Полосатые маркизы кофейни и тёплые витрины 1-го этажа
        [-37, 13].forEach((ax) => {
          px(ax, -21, 24, 5, O);
          for (let k = 0; k < 22; k += 4) {
            px(ax + 1 + k, -20, 2, 3, "#c9384a");
            px(ax + 3 + k, -20, 2, 3, "#fff5e4");
          }
          px(ax + 2, -16, 20, 11, O);
          px(ax + 3, -15, 18, 9, "#ffe291");
          px(ax + 5, -14, 5, 4, "#fff9db");
        });

        // Центральный вход в кофейню (dx=-7, dy=-18, dw=14, dh=17)
        px(-9, -21, 19, 20, "#f2ead8");
        px(-7, -18, 14, 17, O);
        px(-6, -17, 12, 15, "#5c3422");
        px(-4, -15, 8, 9, "#ffe699");
        px(-10, -1, 20, 2, "#cfc5b4");
        break;
      }

      case "orlyonok_flag": {
        // 4. 20 апреля · ВДЦ «Орлёнок» · Площадь и зал Знаменной группы
        // Торжественный белокаменный колонный павильон с ало-золотым фризом и знамёнами
        const O = "#2c3242";
        drawUnifiedBuildingShadow(ctx, x, y, step, -54, 54, 13, 60);
        px(-56, -1, 112, 2, "#d8cfb8");

        draw3DSideWall(px, 54, -52, 0, 13, {
          out: O, wall: "#d4cbb6", wallDark: "#bab09a", plinth: "#555d6e",
        }, { plinthH: 6, floors: 2, winCol: "#3d7ea6" });
        draw3DFlatRoof(px, -54, 54, -52, 13, {
          out: O, parapet: "#f7f2e6", deck: "#66768c",
        }, { paraH: 4 });

        // Главный корпус с торжественной колоннадой
        px(-54, -52, 109, 52, O);
        px(-53, -51, 107, 50, "#f2ece0");
        px(-53, -6, 107, 5, "#687082");

        // Парадный ало-золотой фриз и центральный фронтон Знаменной группы
        px(-52, -49, 105, 7, "#a82434");
        px(-52, -49, 105, 1, "#ffe066");
        px(-52, -43, 105, 1, "#ffe066");
        px(-22, -60, 45, 12, O);
        px(-21, -59, 43, 10, "#f7f2e6");
        px(-19, -57, 39, 6, "#b82838");
        // Золотой герб-факел/звезда Знаменной группы в центре тимпана
        px(-2, -57, 5, 5, "#ffe066");
        px(0, -58, 1, 7, "#fff7c2");
        px(-6, -55, 3, 2, "#f2c94c");
        px(4, -55, 3, 2, "#f2c94c");

        // Три развевающихся знамени на крыше
        const wave = Math.round(Math.sin(time * 4.6));
        [[-26, "#2874b8"], [0, "#d62839"], [26, "#f2a93b"]].forEach(([fx, col]) => {
          px(fx, -72, 1, 13, "#e6ecf5");
          px(fx + 1, -72, 9, 5, col);
          px(fx + 5, -71 + wave, 5, 4, col);
          px(fx + 2, -70, 2, 2, "#ffe066");
        });

        // Белоснежные колонны с золотыми капителями и высокие морские окна между ними
        [-48, -32, -16, 14, 30, 46].forEach((cx) => {
          px(cx, -41, 4, 36, "#ffffff");
          px(cx + 3, -41, 1, 36, "#cfc7b4");
          px(cx - 1, -41, 6, 2, "#ebd078");
          px(cx - 1, -7, 6, 2, "#d8cfb8");
        });
        [-42, -26, 20, 36].forEach((wx, idx) => {
          px(wx, -36, 8, 26, O);
          px(wx + 1, -35, 6, 24, idx % 2 === 0 ? "#4d9bc4" : "#ffd97d");
          px(wx + 1, -35, 2, 9, "#b8ecff");
          px(wx + 1, -23, 6, 2, "#f2ece0");
        });

        // Парадная красная ковровая дорожка с золотой каймой и высокие двери (dx=-10, dy=-19, dw=20, dh=18)
        px(-10, -19, 20, 18, O);
        px(-9, -18, 8, 16, "#7a202c");
        px(1, -18, 8, 16, "#7a202c");
        px(-7, -16, 4, 10, "#ffe494");
        px(3, -16, 4, 10, "#ffe494");
        px(-12, -3, 24, 4, "#b82838");
        px(-12, -3, 2, 4, "#ffe066");
        px(10, -3, 2, 4, "#ffe066");
        break;
      }

      case "irkutsk_baikal": {
        // 5. 12 июня · Иркутск и скала Шаманка на Байкале
        // Сибирский кедровый терем-смотровая с резными бирюзово-белыми наличниками на скальном цоколе
        const O = "#2b1d14";
        drawUnifiedBuildingShadow(ctx, x, y, step, -46, 46, 12, 58);
        px(-48, -1, 96, 2, "#d4c098");

        draw3DSideWall(px, 46, -38, 0, 12, {
          out: O, wall: "#82502b", wallDark: "#663c1e", plinth: "#8c7f65",
        }, { plinthH: 7, floors: 1, winCol: "#5ec4de" });
        draw3DPitchedRoof(px, -48, 48, -38, 19, 12, {
          out: O, dark: "#3d2719", mid: "#593924", light: "#754d32", hi: "#916242",
        }, {});

        // Байкальский известняковый цоколь и бревенчатый сруб из сибирской лиственницы
        px(-46, -38, 93, 38, O);
        px(-45, -37, 91, 30, "#a66a3c");
        for (let ly = -34; ly <= -10; ly += 4) {
          px(-45, ly, 91, 1, "#7d4c27");
          px(-45, ly + 1, 91, 1, "#bf8150");
        }
        // Выступающие торцы брёвен сруба по краям
        for (let ly = -36; ly <= -10; ly += 4) {
          px(-47, ly, 3, 3, "#cfa06e");
          px(45, ly, 3, 3, "#cfa06e");
        }
        px(-45, -7, 91, 6, "#aca084");
        px(-45, -7, 91, 1, "#dfd3b6");

        // Резной сибирский конёк и бирюзово-белый кружевной подзор крыши
        px(-2, -61, 5, 5, "#f5f0e2");
        px(-44, -38, 89, 2, "#f5f0e2");
        for (let kx = -42; kx <= 40; kx += 4) {
          px(kx, -36, 2, 2, "#35a7c4");
        }

        // Иркутские резные окна с бирюзовыми ставнями и белыми кружевными наличниками
        [-36, -21, 13, 28].forEach((wx, idx) => {
          px(wx - 2, -28, 3, 13, "#2b8ca8");
          px(wx + 9, -28, 3, 13, "#2b8ca8");
          px(wx, -30, 10, 2, "#f7f4ea");
          px(wx, -28, 10, 14, O);
          px(wx + 1, -27, 8, 12, idx % 2 === 0 ? "#ffe085" : "#5cc8e6");
          px(wx + 4, -27, 2, 12, "#f7f4ea");
          px(wx + 1, -21, 8, 1, "#f7f4ea");
        });

        // Резное крыльцо-арка выхода на утёс Байкала (dx=-8, dy=-18, dw=16, dh=17) с лентами сэргэ
        px(-12, -24, 25, 4, "#f7f4ea");
        px(-11, -23, 23, 2, "#2b8ca8");
        px(-8, -18, 16, 17, O);
        px(-7, -17, 14, 15, "#6e4223");
        px(-5, -15, 10, 8, "#82e3fa");
        // Цветные байкальские ленточки на столбиках крыльца
        const ribShift = Math.round(Math.sin(time * 4.0));
        px(-11 + ribShift, -17, 2, 5, "#38b6ff");
        px(10 + ribShift, -17, 2, 5, "#ffe066");
        px(10, -12, 2, 4, "#ff5c77");
        break;
      }

      case "moscow_trip": {
        // 6. Лето в Москве · Павильон Красной площади и огней ГУМа / Исторического музея
        const O = "#2b1416";
        drawUnifiedBuildingShadow(ctx, x, y, step, -52, 52, 13, 64);
        px(-54, -1, 108, 2, "#9e968e");

        draw3DSideWall(px, 52, -48, 0, 13, {
          out: O, wall: "#822024", wallDark: "#63161a", plinth: "#3d383b",
        }, { plinthH: 6, floors: 2, winCol: "#ffe08a" });
        draw3DFlatRoof(px, -52, 52, -48, 13, {
          out: O, parapet: "#f5eee0", deck: "#365e4d",
        }, { paraH: 3 });

        // Краснокирпичный московский фасад с белокаменными узорами и вечерней иллюминацией
        px(-52, -48, 105, 48, O);
        px(-51, -47, 103, 46, "#a6292e");
        px(-51, -6, 103, 5, "#474044");

        // Два изумрудных шатра-башенки по краям и центральный кокошник
        [-42, 32].forEach((tx) => {
          for (let r = 0; r < 14; r++) {
            const inX = Math.floor(r * 0.35);
            px(tx + inX, -48 - r, Math.max(2, 11 - inX * 2), 1, r % 2 === 0 ? "#246b52" : "#358f6e");
          }
          px(tx + 5, -65, 1, 4, "#ffe066");
        });
        for (let r = 0; r < 10; r++) {
          px(-16 + r, -48 - r, 33 - r * 2, 1, r < 2 ? "#f5eee0" : "#a6292e");
        }
        px(-1, -61, 3, 4, "#ffe066");

        // Белокаменные арочные галереи 2-го и 1-го этажей (в стиле ГУМа в огнях)
        [-44, -30, -16, 6, 20, 34].forEach((wx, idx) => {
          px(wx - 1, -41, 12, 14, "#f5eee0");
          px(wx, -40, 10, 12, O);
          px(wx + 1, -39, 8, 10, "#ffe085");
          px(wx + 4, -39, 2, 10, "#a6292e");
          if (idx < 2 || idx > 3) {
            px(wx - 1, -22, 12, 15, "#f5eee0");
            px(wx, -21, 10, 13, O);
            px(wx + 1, -20, 8, 11, "#ffe89e");
          }
        });

        // Вечерняя золотая иллюминация ГУМа вдоль карниза и арок
        for (let lx = -48; lx <= 48; lx += 4) {
          const glow = Math.sin(time * 3.6 + lx * 0.2) > -0.4;
          px(lx, -45, 2, 1, glow ? "#fff3ad" : "#8f6b32");
          px(lx, -25, 2, 1, glow ? "#ffe078" : "#8f6b32");
        }

        // Высокая парадная белокаменная арка входа (dx=-9, dy=-19, dw=18, dh=18)
        px(-12, -23, 25, 22, "#f5eee0");
        px(-9, -19, 18, 18, O);
        px(-8, -18, 7, 16, "#ffe494");
        px(1, -18, 7, 16, "#ffe494");
        px(-6, -16, 3, 7, "#ffffff");
        px(3, -16, 3, 7, "#ffffff");
        break;
      }

      case "yoshkar_home":
      default: {
        // 7. Снова в Йошкар-Оле · Тёплый закатный дом-терраса перед поездкой в закат
        const O = "#2e1d1a";
        drawUnifiedBuildingShadow(ctx, x, y, step, -46, 46, 12, 58);
        px(-48, -1, 96, 2, "#c99675");

        draw3DSideWall(px, 46, -42, 0, 12, {
          out: O, wall: "#b87a58", wallDark: "#965f42", plinth: "#4f3f3d",
        }, { plinthH: 5, floors: 2, winCol: "#ffe08a" });
        draw3DPitchedRoof(px, -48, 48, -42, 15, 12, {
          out: O, dark: "#5e1e2b", mid: "#822a3b", light: "#a63a4e", hi: "#c7566a",
        }, {});

        // Тёплый абрикосово-терракотовый фасад в лучах заката
        px(-46, -42, 93, 42, O);
        px(-45, -41, 91, 40, "#edd5b4");
        px(-45, -22, 91, 16, "#d99b78");
        px(-45, -6, 91, 5, "#594846");
        px(-45, -23, 91, 2, "#fff3de");

        // Кованый балкончик 2-го этажа с цветами и закатными гирляндами
        [-36, -18, 8, 26].forEach((wx) => {
          px(wx, -38, 11, 12, O);
          px(wx + 1, -37, 9, 10, "#ffd97d");
          px(wx + 2, -36, 3, 4, "#fff8d6");
          px(wx + 5, -37, 1, 10, "#fff3de");
        });
        px(-22, -27, 45, 4, "#36282b");
        for (let bx = -20; bx <= 20; bx += 4) {
          px(bx, -26, 2, 2, bx % 8 === 0 ? "#ff6b8b" : "#5ec269");
        }

        // Панорамные окна уютной гостиной на 1-м этаже
        [-38, 16].forEach((wx) => {
          px(wx, -19, 22, 12, O);
          px(wx + 1, -18, 20, 10, "#ffe18c");
          px(wx + 3, -17, 6, 5, "#fff8d6");
          px(wx + 10, -18, 2, 10, "#6e4333");
        });

        // Уютный вход-портик (dx=-7, dy=-18, dw=14, dh=17)
        px(-10, -22, 21, 3, "#822a3b");
        px(-7, -18, 14, 17, O);
        px(-6, -17, 12, 15, "#6b3d2b");
        px(-4, -15, 8, 8, "#ffe79e");
        px(-10, -1, 20, 2, "#e0c3a2");
        break;
      }
    }
  }

  function drawStoryOpenDoor(ctx, landmark, x, y, s, openProgress) {
    const k = clamp(openProgress || 0, 0, 1);
    if (k <= 0.02) return;
    const S = window.PixelSprites;
    if (landmark === "coffee_shop" || landmark === "bakery_shop" || landmark === "flower_shop") {
      if (S && S.drawBuildingOpenDoor) S.drawBuildingOpenDoor(ctx, landmark, x, y, s, k);
      return;
    }
    const step = Math.max(1, Math.round(s || 3));
    const px = makePx(ctx, x, y, step);
    let dx = -7;
    let dy = -18;
    let dw = 14;
    let dh = 17;
    let doubleDoor = true;
    if (landmark === "zvezdny_camp") { dx = -9; dy = -18; dw = 18; dh = 17; }
    else if (landmark === "orlyonok_flag") { dx = -10; dy = -19; dw = 20; dh = 18; }
    else if (landmark === "irkutsk_baikal") { dx = -8; dy = -18; dw = 16; dh = 17; }
    else if (landmark === "moscow_trip") { dx = -9; dy = -19; dw = 18; dh = 18; }
    else { doubleDoor = false; }

    px(dx, dy, dw, dh, "#3b2314");
    px(dx + 1, dy + 1, dw - 2, dh - 1, "#ffdf85");
    px(dx + 2, dy + 2, Math.max(2, dw - 4), Math.max(3, dh - 4), "#fff5cc");
    px(dx - 1, 0, dw + 2, 2, "rgba(255, 228, 138, 0.44)");

    if (doubleDoor) {
      const leafW = Math.max(1, Math.round((dw * 0.5) * (1 - k * 0.85)));
      px(dx, dy, leafW, dh, "#2c3442");
      px(dx + dw - leafW, dy, leafW, dh, "#2c3442");
    } else {
      const swingW = Math.max(2, Math.round(3 + k * 4));
      px(dx - swingW + 1, dy + 1, swingW, dh, "#261c18");
      px(dx - swingW + 2, dy + 2, Math.max(1, swingW - 2), dh - 2, "#6e432b");
    }
  }

  /* -------------------- Региональная архитектура и сюжетные пропы -------------------- */
  // Южный кипарис «Орлёнка» (Регионы 1 и 4) с плавным ветром WorldWind (0 джиттера)
  function drawSouthernCypress(ctx, x, y, s, t, calm) {
    const step = s || 2.6;
    const bx = Math.round(x);
    const by = Math.round(y);
    const px = makePx(ctx, bx, by, step);
    const lean = treeLean({ x: bx, y: by }, t || 0, Boolean(calm)) * 0.85;
    drawUnifiedPropShadow(ctx, bx, by, step, { kind: "tree", rootR: 3, rx: 6, ry: 3, trunkH: 14 });
    // Неподвижный ствол у земли
    px(-2, -6, 4, 6, "#3b2618");
    px(-1, -6, 2, 6, "#69452c");
    // Плавный наклон хвойной кроны вокруг вершины ствола (без рваного Math.round джиттера!)
    const layers = [
      [-6, 12, -11], [-7, 14, -17], [-6, 12, -23],
      [-5, 10, -29], [-4, 8, -34], [-3, 6, -38], [-1, 3, -41],
    ];
    ctx.save();
    if (Math.abs(lean) >= 0.0005) {
      const pivotY = Math.round(by - 6 * step);
      ctx.translate(bx, pivotY);
      ctx.transform(1, 0, -lean, 1, 0, 0);
      ctx.translate(-bx, -pivotY);
    }
    const cpx = makePx(ctx, bx, by, step);
    layers.forEach(([lx, lw, ly], idx) => {
      cpx(lx - 1, ly, lw + 2, 6, "#132e1d");
      cpx(lx, ly + 1, lw, 5, idx % 2 === 0 ? "#1f5934" : "#286e40");
      cpx(lx + 1, ly + 1, Math.max(2, Math.floor(lw * 0.45)), 4, "#469656");
    });
    ctx.restore();
  }

  // Орлятский вечерний костёр с брёвнами для посиделок у моря (Регион 1)
  function drawOrlyonokCampfire(ctx, x, y, s, t) {
    const step = s || 2.4;
    const px = makePx(ctx, x, y, step);
    const time = t || 0;
    const pulse = 0.24 + 0.08 * Math.sin(time * 7.2);
    // Тёплый ореол костра на песке/земле
    px(-16, -8, 32, 16, `rgba(255, 166, 64, ${pulse.toFixed(2)})`);
    // Брёвнышки по кругу («Орлятский круг»)
    px(-18, -11, 10, 4, "#3b2416"); px(-17, -10, 8, 2, "#8c5835");
    px(8, -11, 10, 4, "#3b2416");  px(9, -10, 8, 2, "#8c5835");
    px(-17, 5, 10, 4, "#3b2416");   px(-16, 6, 8, 2, "#7a4b2c");
    px(7, 5, 10, 4, "#3b2416");    px(8, 6, 8, 2, "#7a4b2c");
    // Каменное кольцо и скрещённые поленья
    px(-7, -3, 14, 6, "#45413e");
    px(-6, -2, 12, 4, "#7a736c");
    px(-5, -2, 10, 2, "#59331d");
    px(-4, -1, 8, 2, "#ff5c26");
    // Живое пиксельное пламя
    const f1 = Math.round(Math.sin(time * 9.5) * 1.3);
    const f2 = Math.round(Math.cos(time * 11.0) * 1.2);
    px(-4, -7, 8, 6, "#e8451e");
    px(-3 + f1, -11, 6, 6, "#ff8c24");
    px(-2 - f2, -13, 4, 4, "#ffd24d");
    px(-1 + f1, -9, 3, 4, "#fff7b8");
    // Искры к звёздному небу
    const spY = Math.round((time * 14) % 9);
    px(-2 + f2, -15 - spY, 1, 1, "#ffe066");
    px(2 - f1, -13 - ((spY + 4) % 9), 1, 1, "#ff944d");
  }

  // Зимний дорожный указатель города с тёплым фонарём (Регион 2: Йошкар-Ола / Иркутск · 4 000 км)
  function drawCityDistanceSign(ctx, x, y, s, t) {
    const step = s || 2.3;
    const px = makePx(ctx, x, y, step);
    drawUnifiedPropShadow(ctx, x, y, step, { kind: "box", xLeft: -8, xRight: 8, height: 22 });
    px(-5, -2, 10, 2, "#dce8f8");
    px(-2, -24, 4, 24, "#362318");
    px(-1, -23, 2, 22, "#754c32");
    // Широкая табличка со снежной шапкой
    px(-17, -23, 34, 9, "#2b1c14");
    px(-16, -22, 32, 7, "#593824");
    px(-15, -21, 30, 5, "#825438");
    px(-17, -25, 34, 2, "#f2f8ff");
    // Тёплый фонарик сверху столба
    const glow = 0.75 + 0.25 * Math.sin((t || 0) * 4.2 + x);
    px(-3, -29, 6, 4, "#242834");
    px(-2, -28, 4, 3, glow > 0.8 ? "#fff4b8" : "#ffd466");
  }

  // Уютная светящаяся зимняя телефонная будка и почтовый ящик (Регион 2)
  function drawWinterPhoneBooth(ctx, x, y, s, t) {
    const step = s || 2.4;
    const px = makePx(ctx, x, y, step);
    drawUnifiedPropShadow(ctx, x, y, step, { kind: "building", xLeft: -10, xRight: 14, sideDepth: 4, height: 28 });
    // Тёплый свет на снегу перед будкой
    px(-11, 0, 18, 3, "rgba(255, 214, 112, 0.36)");
    // 3D боковая стенка будки
    draw3DSideWall(px, 6, -26, 0, 4, {
      out: "#2e161a", wall: "#8f2430", wallDark: "#6e1a24", plinth: "#363b47",
    }, { plinthH: 3 });
    // Корпус будки со снежной шапкой
    px(-10, -26, 17, 26, "#2e161a");
    px(-9, -25, 15, 24, "#bf303f");
    px(-11, -29, 19, 3, "#f2f8ff");
    // Светящиеся окошки будки (внутри горит тёплый свет ночного разговора)
    const warm = Math.sin((t || 0) * 3.5) > -0.6 ? "#ffe285" : "#ffd066";
    px(-7, -22, 5, 15, warm);
    px(-1, -22, 5, 15, warm);
    px(-6, -21, 2, 6, "#fff9d6");
    // Синий зимний почтовый ящик рядом с будкой
    px(10, -14, 7, 14, "#1e2738");
    px(11, -13, 5, 12, "#2f5da8");
    px(12, -11, 3, 1, "#ffe066");
    px(10, -15, 7, 2, "#f2f8ff");
  }

  // Телеграфный столб зимней трассы расстояний (Регион 2)
  function drawTelegraphPole(ctx, x, y, s) {
    const step = s || 2.3;
    const px = makePx(ctx, x, y, step);
    drawUnifiedPropShadow(ctx, x, y, step, { kind: "box", xLeft: -2, xRight: 2, height: 30 });
    px(-2, -32, 3, 32, "#382519");
    px(-1, -31, 1, 30, "#754f36");
    px(-9, -29, 17, 2, "#382519");
    px(-9, -24, 17, 2, "#382519");
    [-8, -4, 3, 7].forEach((ix) => {
      px(ix, -31, 2, 2, "#dff2ff");
      px(ix, -26, 2, 2, "#dff2ff");
    });
  }

  // Светящееся письмо-конверт на снежной дороге расстояний (3 письма Региона 2)
  function drawGlowingLetter(ctx, x, y, s, t, colorIdx) {
    const step = s || 2.3;
    const bob = Math.round(Math.sin((t || 0) * 4.6 + (colorIdx || 0) * 1.7) * 2);
    const px = makePx(ctx, x, y + bob, step);
    // Мягкий золотой ореол на снегу
    const basePx = makePx(ctx, x, y, step);
    basePx(-7, -2, 14, 4, "rgba(255, 220, 115, 0.38)");
    // Конвертик с сургучной печатью-сердечком
    px(-7, -10, 14, 9, "#362228");
    px(-6, -9, 12, 7, "#fff7e6");
    px(-6, -9, 12, 2, "#f0dfc2");
    px(-4, -7, 8, 2, "#e3cfa8");
    const sealCols = ["#ff4d6d", "#ff758f", "#f2a93b"];
    px(-2, -6, 4, 3, sealCols[(colorIdx || 0) % sealCols.length]);
    px(-1, -9, 2, 1, "#ffe066");
  }

  // Фламандский пряничный дом Набережной Брюгге с 3D ступенчатой крышей (Регион 3)
  function drawBruggeGableHouse(ctx, x, y, s, variant) {
    const step = s || 2.8;
    const px = makePx(ctx, x, y, step);
    const palettes = [
      { wall: "#c24b3a", dark: "#8f3224", trim: "#f5efe2", roof: "#6e251e" },
      { wall: "#d69e49", dark: "#a3732c", trim: "#fff7e8", roof: "#8c3b2b" },
      { wall: "#4d7ea8", dark: "#375c7d", trim: "#f5f7fa", roof: "#473547" },
      { wall: "#d9c5a0", dark: "#ab9774", trim: "#ffffff", roof: "#9c3d32" },
      { wall: "#9e3b4b", dark: "#732734", trim: "#f7efe4", roof: "#52242e" },
    ];
    const pal = palettes[(variant || 0) % palettes.length];
    const O = "#291c1c";
    drawUnifiedBuildingShadow(ctx, x, y, step, -18, 18, 8, 48);

    draw3DSideWall(px, 18, -32, 0, 8, {
      out: O, wall: pal.dark, wallDark: O, plinth: "#45424a",
    }, { plinthH: 4 });
    draw3DPitchedRoof(px, -18, 18, -32, 14, 8, {
      out: O, dark: pal.roof, mid: pal.dark, light: pal.wall, hi: pal.trim,
    }, {});

    px(-18, -32, 37, 32, O);
    px(-17, -31, 35, 30, pal.wall);
    px(-17, -4, 35, 3, "#4a464f");

    // Ступенчатый щипец Брюгге
    [[-14, 29, -36], [-10, 21, -40], [-6, 13, -44], [-3, 7, -48]].forEach(([sx, sw, sy]) => {
      px(sx, sy, sw, 5, O);
      px(sx + 1, sy + 1, sw - 2, 4, pal.wall);
      px(sx - 1, sy, sw + 2, 1, pal.trim);
    });
    px(0, -51, 1, 3, "#ffe066");

    // Высокие арочные окна Брюгге
    [-12, -2, 8].forEach((wx) => {
      [-26, -14].forEach((wy, row) => {
        if (row === 1 && wx === -2) return;
        px(wx - 1, wy - 1, 6, 9, pal.trim);
        px(wx, wy, 4, 7, "#ffd97d");
      });
    });
    px(-3, -12, 7, 11, O);
    px(-2, -11, 5, 10, "#5e3624");
  }

  // Высокий парадный флагшток площади «Орлёнка» (Регион 4)
  function drawCeremonialFlagpole(ctx, x, y, s, t, variant) {
    const step = s || 2.5;
    const px = makePx(ctx, x, y, step);
    const wave = Math.round(Math.sin((t || 0) * 4.5 + (variant || 0) * 1.4));
    drawUnifiedPropShadow(ctx, x, y, step, { kind: "box", xLeft: -3, xRight: 3, height: 34 });
    px(-4, -3, 8, 3, "#8f887d");
    px(-3, -4, 6, 2, "#dfd8ca");
    px(-1, -40, 2, 37, "#eef3fa");
    px(0, -42, 2, 2, "#ffe066");

    const colors = [
      ["#1f78b8", "#3da5e0", "#ffe066"],
      ["#c92839", "#e64556", "#ffe066"],
      ["#ffffff", "#2457b8", "#d92b2b"],
    ][Math.abs(variant || 0) % 3];

    if ((variant || 0) % 3 === 2) {
      px(1, -39, 13, 2, colors[0]);
      px(1, -37 + Math.min(0, wave), 13, 2, colors[1]);
      px(1, -35 + Math.max(0, wave), 13, 2, colors[2]);
    } else {
      px(1, -39, 8, 6, colors[0]);
      px(9, -38 + wave, 6, 5, colors[1]);
      px(3, -37, 3, 2, colors[2]);
    }
  }

  // Иркутский деревянный дом с резными ставнями (Регион 5)
  function drawSiberianWoodenHouse(ctx, x, y, s, variant) {
    const step = s || 2.8;
    const px = makePx(ctx, x, y, step);
    const O = "#261911";
    const shutterCol = (variant || 0) % 2 === 0 ? "#2e96b5" : "#3a8c5e";
    drawUnifiedBuildingShadow(ctx, x, y, step, -24, 24, 9, 40);

    draw3DSideWall(px, 24, -25, 0, 9, {
      out: O, wall: "#6e4324", wallDark: "#523018", plinth: "#666158",
    }, { plinthH: 4 });
    draw3DPitchedRoof(px, -25, 25, -25, 13, 9, {
      out: O, dark: "#3b2618", mid: "#573824", light: "#734b31", hi: "#8f6143",
    }, {});

    px(-24, -25, 49, 25, O);
    px(-23, -24, 47, 23, "#965e36");
    for (let ly = -21; ly <= -6; ly += 4) {
      px(-23, ly, 47, 1, "#6e4222");
    }
    px(-23, -4, 47, 3, "#736c62");
    [-16, -2, 11].forEach((wx, idx) => {
      if (idx === 1) {
        px(-3, -15, 7, 14, O);
        px(-2, -14, 5, 13, "#5c361e");
        return;
      }
      px(wx - 2, -18, 2, 10, shutterCol);
      px(wx + 6, -18, 2, 10, shutterCol);
      px(wx - 1, -20, 8, 2, "#f7f3e8");
      px(wx, -18, 6, 10, "#ffd97d");
    });
  }

  // Скала Шаманка (мыс Бурхан) в бирюзовых водах Байкала (Регион 5, по реальному фото 12 июня!)
  function drawShamankaRock(ctx, x, y, s, t) {
    const step = s || 3;
    const px = makePx(ctx, x, y, step);
    const surf = Math.round(Math.sin((t || 0) * 2.5) * 1.5);

    // Бирюзово-белый прибой вокруг подножия скалы Шаманка
    px(-40 - surf, 2, 82 + surf * 2, 4, "rgba(186, 248, 255, 0.72)");
    px(-36, 0, 74, 4, "#67d5eb");

    // Двуглавая мраморно-известняковая скала Шаманка (левый меньший пик + правый высокий гребень)
    const O = "#3a352f";
    // Правый главный пик
    for (let r = 0; r < 34; r++) {
      const halfW = Math.max(3, Math.round(24 - r * 0.62 + (r % 4 === 0 ? 1 : 0)));
      const cx = 6 - Math.floor(r * 0.12);
      px(cx - halfW, -r, halfW * 2, 1, O);
      if (halfW > 2) {
        px(cx - halfW + 1, -r, halfW * 2 - 2, 1, r > 22 ? "#dfd3ba" : "#b8aa90");
        px(cx - halfW + 2, -r, Math.max(2, halfW - 2), 1, "#f2e7cf");
        px(cx + 2, -r, Math.max(2, halfW - 4), 1, "#7d7362");
      }
    }
    // Левый скальный зубец и перешеек с россыпью валунов
    for (let r = 0; r < 21; r++) {
      const halfW = Math.max(2, Math.round(15 - r * 0.6));
      const cx = -21 + Math.floor(r * 0.1);
      px(cx - halfW, -r + 2, halfW * 2, 1, O);
      if (halfW > 2) {
        px(cx - halfW + 1, -r + 2, halfW * 2 - 2, 1, "#c7b99e");
        px(cx - halfW + 1, -r + 2, Math.max(1, halfW - 2), 1, "#efe4cc");
      }
    }
    // Тёмный вход в шаманскую пещеру и редкая зелень на уступе
    px(1, -9, 5, 7, "#2e2924");
    px(-10, -5, 6, 2, "#4c853e");
  }

  // Байкальский столб сэргэ с цветными лентами на утёсе (Регион 5)
  function drawBaikalSergePost(ctx, x, y, s, t) {
    const step = s || 2.4;
    const px = makePx(ctx, x, y, step);
    const w = Math.round(Math.sin((t || 0) * 3.8));
    drawUnifiedPropShadow(ctx, x, y, step, { kind: "box", xLeft: -3, xRight: 3, height: 24 });
    px(-2, -25, 4, 25, "#3b2516");
    px(-1, -24, 2, 23, "#8f5c38");
    px(-3, -22, 6, 1, "#cfa06e");
    px(-3, -18, 6, 1, "#cfa06e");
    px(2, -22, 6 + w, 2, "#38b6ff");
    px(2, -19, 5 - w, 2, "#ffffff");
    px(-7 + w, -20, 5, 2, "#ffe066");
    px(2, -15, 5 + w, 2, "#ff5c77");
  }

  // Сияющие синие стеклянные небоскрёбы «Москва-Сити» (Регион 6)
  function drawMoscowCityTowers(ctx, x, y, s, t) {
    const step = s || 3;
    const px = makePx(ctx, x, y, step);
    const O = "#18283d";
    drawUnifiedBuildingShadow(ctx, x, y, step, -32, 30, 12, 82);
    px(-34, -1, 70, 2, "#8c96a6");

    // Правая высокая ступенчатая стеклянная башня («Меркурий / Федерация» в голубом стекле)
    draw3DSideWall(px, 30, -76, 0, 11, {
      out: O, wall: "#1e5682", wallDark: "#163f61", plinth: "#2b3647",
    }, { plinthH: 5 });
    draw3DFlatRoof(px, 2, 30, -76, 11, {
      out: O, parapet: "#9be8ff", deck: "#27699c",
    }, { paraH: 3 });

    px(2, -76, 29, 76, O);
    px(3, -75, 27, 74, "#2b82b8");
    for (let fy = -72; fy <= -8; fy += 5) {
      px(3, fy, 27, 1, "#1c5882");
      px(5, fy + 1, 9, 3, "#6fd6ff");
    }
    // Диагональные солнечные блики на стеклянном фасаде
    for (let k = 0; k < 5; k++) {
      px(6 + k * 4, -68 + k * 11, 4, 8, "#b8f3ff");
    }

    // Левая изумрудно-голубая башня Сити со спиральным акцентом
    draw3DFlatRoof(px, -30, 2, -62, 8, {
      out: O, parapet: "#85e3ff", deck: "#21618f",
    }, { paraH: 3 });
    px(-30, -62, 33, 62, O);
    px(-29, -61, 31, 60, "#236fa3");
    for (let fy = -58; fy <= -8; fy += 5) {
      px(-29, fy, 31, 1, "#174b70");
      const shift = ((Math.abs(fy) / 5) % 4) * 5;
      px(-26 + shift, fy + 1, 8, 3, "#7ce2ff");
    }
    // Маячки на шпилях небоскрёбов
    const blink = Math.sin((t || 0) * 4.2) > 0 ? "#ff5c77" : "#ffd166";
    px(16, -83, 2, 7, "#bfefff");
    px(16, -84, 2, 2, blink);
    px(-14, -68, 2, 6, "#bfefff");
  }

  // Спасская башня Московского Кремля с рубиновой звездой и зубцами стены (Регион 6)
  function drawKremlinTower(ctx, x, y, s, t) {
    const step = s || 3;
    const px = makePx(ctx, x, y, step);
    const O = "#2b1214";
    drawUnifiedBuildingShadow(ctx, x, y, step, -32, 32, 10, 80);

    // Кремлёвская стена с зубцами «ласточкин хвост» по бокам башни
    px(-34, -24, 69, 24, O);
    px(-33, -23, 67, 22, "#9e2629");
    for (let mx = -33; mx <= 27; mx += 8) {
      px(mx, -29, 3, 6, "#9e2629");
      px(mx + 4, -29, 3, 6, "#9e2629");
      px(mx + 1, -27, 5, 4, "#9e2629");
    }

    // Главный четверик Спасской башни с 3D боковой стеной
    draw3DSideWall(px, 16, -46, 0, 10, {
      out: O, wall: "#7a1b1e", wallDark: "#5c1316", plinth: "#3d282a",
    }, { plinthH: 5 });
    px(-16, -46, 33, 46, O);
    px(-15, -45, 31, 44, "#ab292d");
    // Белокаменный готический декор и проездные ворота
    px(-15, -45, 31, 3, "#f5efe2");
    [-13, -5, 3, 11].forEach((tx) => px(tx, -49, 3, 4, "#f5efe2"));
    px(-6, -17, 13, 17, O);
    px(-5, -16, 11, 15, "#4f2c22");

    // Ярус Кремлёвских курантов (чёрный циферблат с золотым ободом и стрелками)
    px(-12, -60, 25, 14, O);
    px(-11, -59, 23, 12, "#9e2629");
    px(-6, -57, 13, 10, "#ffe066");
    px(-5, -56, 11, 8, "#171a24");
    px(0, -55, 1, 4, "#ffe066");
    px(0, -52, 3, 1, "#ffe066");

    // Изумрудный шатёр и сияющая рубиновая звезда Кремля
    for (let r = 0; r < 16; r++) {
      const hw = Math.max(1, Math.round(9 - r * 0.52));
      px(-hw, -60 - r, hw * 2 + 1, 1, r % 2 === 0 ? "#1f6b4e" : "#2f8f6a");
    }
    const starGlow = Math.sin((t || 0) * 5.0) > -0.2 ? "#ff3b5c" : "#ff758f";
    px(-3, -79, 7, 3, starGlow);
    px(-1, -81, 3, 7, starGlow);
    px(0, -78, 1, 1, "#fff5b8");
  }

  /* -------------------- Ленивая выпечка 2D чанков 640x640 (0 fillText!) -------------------- */
  const chunkCache = new Array(CHUNKS_X * CHUNKS_Y).fill(null);
  let minimapBaseCanvas = null;

  function bakeChunk(cx, cy) {
    const PK = window.PixelKit;
    const S = window.PixelSprites;
    const x0 = cx * CHUNK_SIZE;
    const y0 = cy * CHUNK_SIZE;
    const cw = Math.min(CHUNK_SIZE, W - x0);
    const ch = Math.min(CHUNK_SIZE, H - y0);
    const aw = Math.ceil(cw / 2); // 320 арт-px
    const ah = Math.ceil(ch / 2); // 320 арт-px

    const c = document.createElement("canvas");
    c.width = aw;
    c.height = ah;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    const T = 16;
    const SUB = 4;

    const makeSeasonBuf = (sName, fn, seed) => {
      const b = document.createElement("canvas");
      b.width = T;
      b.height = T;
      const bctx = b.getContext("2d");
      bctx.imageSmoothingEnabled = false;
      if (PK) PK[fn](bctx, 0, 0, sName, seed, 1);
      return b;
    };
    const grassTileMap = {
      winter: makeSeasonBuf("winter", "grassTile", 13),
      spring: makeSeasonBuf("spring", "grassTile", 13),
      summer: makeSeasonBuf("summer", "grassTile", 13),
      autumn: makeSeasonBuf("autumn", "grassTile", 13),
    };
    const stoneTileMap = {
      winter: makeSeasonBuf("winter", "stonePathTile", 19),
      spring: makeSeasonBuf("spring", "stonePathTile", 23),
      summer: makeSeasonBuf("summer", "stonePathTile", 23),
      autumn: makeSeasonBuf("autumn", "stonePathTile", 23),
    };
    const dirtTileMap = {
      winter: makeSeasonBuf("winter", "stonePathTile", 17),
      spring: makeSeasonBuf("spring", "dirtPathTile", 17),
      summer: makeSeasonBuf("summer", "dirtPathTile", 17),
      autumn: makeSeasonBuf("autumn", "dirtPathTile", 17),
    };

    const nearBorderX1 = x0 + cw > BORDER_X1 - TRANSITION_BAND && x0 < BORDER_X1 + TRANSITION_BAND;
    const nearBorderX2 = x0 + cw > BORDER_X2 - TRANSITION_BAND && x0 < BORDER_X2 + TRANSITION_BAND;
    const nearBorderY = y0 + ch > BORDER_Y - TRANSITION_BAND && y0 < BORDER_Y + TRANSITION_BAND;
    const hasSeasonTransition = nearBorderX1 || nearBorderX2 || nearBorderY;

    // 1. Базовая трава / снег 4 сезонов с плавными переходами 4x4
    for (let ty = 0; ty * T < ah; ty++) {
      for (let tx = 0; tx * T < aw; tx++) {
        const ax = tx * T;
        const ay = ty * T;
        const wxMid = x0 + (ax + T / 2) * 2;
        const wyMid = y0 + (ay + T / 2) * 2;
        if (!hasSeasonTransition) {
          const sName = seasonAtRaw(wxMid, wyMid);
          if (PK) PK.grassTile(ctx, ax, ay, sName, 13 + ((cx + cy) & 3), 1);
          else {
            ctx.fillStyle = sName === "winter" ? "#dbe6f5" : "#6ca644";
            ctx.fillRect(ax, ay, T, T);
          }
        } else {
          const baseSeason = seasonAt(wxMid, wyMid);
          ctx.drawImage(grassTileMap[baseSeason], ax, ay);
          for (let sy = 0; sy < T; sy += SUB) {
            for (let sx = 0; sx < T; sx += SUB) {
              const swx = x0 + (ax + sx + SUB / 2) * 2;
              const swy = y0 + (ay + sy + SUB / 2) * 2;
              const sSub = seasonAt(swx, swy);
              if (sSub !== baseSeason) {
                ctx.drawImage(grassTileMap[sSub], sx, sy, SUB, SUB, ax + sx, ay + sy, SUB, SUB);
              }
              if (sSub === "winter") {
                if (seasonAt(swx + SUB * 2, swy) !== "winter") {
                  ctx.fillStyle = "#eff5fc";
                  ctx.fillRect(ax + sx + SUB - 1, ay + sy, 1, SUB);
                }
                if (seasonAt(swx, swy + SUB * 2) !== "winter") {
                  ctx.fillStyle = "#eff5fc";
                  ctx.fillRect(ax + sx, ay + sy + SUB - 1, SUB, 1);
                }
              }
            }
          }
        }
      }
    }

    // 1б. Природные цветочные полянки, осенние листья, сугробы и скальный известняковый утёс Байкала!
    for (let ay = 0; ay < ah; ay += 2) {
      const wy = y0 + ay * 2 + 2;
      for (let ax = 0; ax < aw; ax += 2) {
        const wx = x0 + ax * 2 + 2;

        // Песчано-галечный пляж Чёрного моря в «Орлёнке» (Регионы 1 и 4)
        if (wx <= 2400 && wy >= 2090) {
          const sy = blackSeaShoreY(wx);
          const distShore = sy - wy;
          if (distShore > 0 && distShore <= 62) {
            const peb = smoothNoise(wx / 18, wy / 18);
            if (distShore > 54) {
              // Каменный парапет приморской набережной
              ctx.fillStyle = ((wx >> 3) & 1) ? "#dfd8c8" : "#c7beab";
            } else if (distShore < 10) {
              // Влажный песок у самой кромки черноморского прибоя
              ctx.fillStyle = peb > 0.55 ? "#b89662" : "#ab8854";
            } else {
              ctx.fillStyle = peb > 0.66 ? "#ebd2a4" : (peb < 0.3 ? "#cfa974" : "#dfc18d");
            }
            ctx.fillRect(ax, ay, 2, 2);
            continue;
          }
        }

        // Солнечный золотисто-известняковый скальный утёс Байкала (Регион 5, по фото 12 июня!)
        if (wx >= 3120 && wy >= 230 && wy <= 880) {
          const bx = baikalShoreX(wy);
          const cliffDist = bx - wx;
          const cliffWidth = 96 + 26 * Math.sin(wy / 64);
          if (cliffDist > 0 && cliffDist <= cliffWidth) {
            const rk = smoothNoise(wx / 22, wy / 22);
            if (cliffDist < 10) {
              ctx.fillStyle = rk > 0.5 ? "#8c7f68" : "#706552";
            } else {
              ctx.fillStyle = rk > 0.64 ? "#e6d6b5" : (rk < 0.34 ? "#bda986" : "#d4c29e");
            }
            ctx.fillRect(ax, ay, 2, 2);
            continue;
          }
        }

        if ((ax & 2) === 0 && (ay & 2) === 0) {
          const patch = smoothNoise(wx / 145 + 7.1, wy / 145 - 4.3);
          const fine = smoothNoise(wx / 42 - 3.2, wy / 42 + 8.5);
          const sName = seasonAt(wx, wy);
          if (patch > 0.65 && fine > 0.44) {
            if (sName === "spring") {
              ctx.fillStyle = fine > 0.68 ? "rgba(218, 248, 134, 0.34)" : "rgba(182, 232, 108, 0.28)";
              ctx.fillRect(ax, ay, 4, 4);
            } else if (sName === "summer") {
              // Тёплое закатное золочение травы в Регионе 7 (юго-восток)
              const isSunset = wx > 2450 && wy > 1820;
              ctx.fillStyle = isSunset
                ? "rgba(245, 194, 92, 0.22)"
                : (fine > 0.68 ? "rgba(116, 194, 78, 0.30)" : "rgba(50, 128, 38, 0.22)");
              ctx.fillRect(ax, ay, 4, 4);
            } else if (sName === "autumn") {
              ctx.fillStyle = fine > 0.66 ? "rgba(232, 132, 42, 0.28)" : "rgba(186, 86, 30, 0.20)";
              ctx.fillRect(ax, ay, 4, 4);
            } else {
              ctx.fillStyle = fine > 0.66 ? "rgba(248, 252, 255, 0.44)" : "rgba(186, 208, 236, 0.24)";
              ctx.fillRect(ax, ay, 4, 4);
            }
          }
        }
      }
    }

    // 1в. Водоёмы: Чёрное море, канал Набережной Брюгге и кристальный Байкал
    for (let ay = 0; ay < ah; ay += 2) {
      const wy = y0 + ay * 2 + 2;
      for (let ax = 0; ax < aw; ax += 2) {
        const wx = x0 + ax * 2 + 2;
        if (bridgeAt(wx, wy)) continue;
        const wi = waterInfoAt(wx, wy);
        if (wi) {
          const d = wi.depth;
          if (wi.kind === "sea") {
            if (d < 0.10) ctx.fillStyle = "#d9f7ff";
            else if (d < 0.26) ctx.fillStyle = "#48bdd4";
            else if (d < 0.52) ctx.fillStyle = "#258eb0";
            else if (d < 0.78) ctx.fillStyle = "#19698f";
            else ctx.fillStyle = "#124c6e";
          } else if (wi.kind === "baikal") {
            if (d < 0.10) ctx.fillStyle = "#c7f8ff";
            else if (d < 0.28) ctx.fillStyle = "#52cce0";
            else if (d < 0.58) ctx.fillStyle = "#2b9ec2";
            else ctx.fillStyle = "#1b749c";
          } else {
            // Канал Набережной Брюгге с отражениями кирпичных фасадов
            if (d < 0.18) ctx.fillStyle = "#4e8ca6";
            else if (d < 0.55) ctx.fillStyle = "#377391";
            else ctx.fillStyle = "#285b78";
          }
          ctx.fillRect(ax, ay, 2, 2);
          if (d > 0.32 && ((wx + wy) % 38) < 3 && smoothNoise(wx / 24, wy / 24) > 0.54) {
            ctx.fillStyle = "#a8f0ff";
            ctx.fillRect(ax, ay, 2, 1);
          }
        } else if (wx >= BRUGGE_CANAL.x0 - 6 && wx <= BRUGGE_CANAL.x1 + 6 && wy >= 338 && wy <= 426) {
          // Каменная гранитная набережная вдоль канала Брюгге
          const cy = bruggeCanalY(wx);
          const dy = Math.abs(wy - cy);
          if (dy >= BRUGGE_CANAL.halfH && dy <= BRUGGE_CANAL.halfH + 7) {
            ctx.fillStyle = ((wx >> 3) & 1) ? "#d8d0c5" : "#b8afa2";
            ctx.fillRect(ax, ay, 2, 2);
          }
        }
      }
    }

    // 2. Уличная сеть, площади, Золотой закатный бульвар и каменный мост Брюгге
    const curbTones = ["#c47458", "#d18264", "#b5674c", "#c97a5c"];
    for (let ay = 0; ay < ah; ay += 2) {
      const wy = y0 + ay * 2 + 2;
      for (let ax = 0; ax < aw; ax += 2) {
        const wx = x0 + ax * 2 + 2;
        const rt = roadTypeAt(wx, wy);
        if (!rt) continue;
        const sName = seasonAt(wx, wy);
        const sx = ax % T;
        const sy = ay % T;

        if (rt === "bridge") {
          const relX = wx - BRUGGE_BRIDGE.x;
          const relY = wy - BRUGGE_BRIDGE.y;
          const dxEdge = BRUGGE_BRIDGE.halfW - Math.abs(relX);
          if (dxEdge <= 7) {
            // Кирпично-белокаменные парапеты моста Брюгге
            const post = Math.abs(relY) >= BRUGGE_BRIDGE.halfH - 8 || Math.abs(relY) < 5;
            ctx.fillStyle = post ? "#f2ead8" : (dxEdge <= 2 ? "#4a231d" : "#b54838");
            ctx.fillRect(ax, ay, 2, 2);
          } else {
            // Брусчатая мостовая моста
            const cob = ((Math.floor(wx / 8) + Math.floor(wy / 8)) & 1) === 0;
            ctx.fillStyle = cob ? "#bfb6a8" : "#a89f91";
            ctx.fillRect(ax, ay, 2, 2);
          }
        } else if (rt === "plaza" || rt === "blvd") {
          ctx.drawImage(stoneTileMap[rt === "plaza" ? "summer" : sName], sx, sy, 2, 2, ax, ay, 2, 2);
          if (rt === "plaza") {
            const dFin = Math.hypot(wx - FINALE_PLAZA.x, wy - FINALE_PLAZA.y);
            const dFlag = Math.hypot(wx - FLAG_PLAZA.x, wy - FLAG_PLAZA.y);
            const dHub = Math.hypot(wx - ROUNDABOUT_CENTER.x, wy - ROUNDABOUT_CENTER.y);
            if (Math.abs(dFin - 86) < 5 || Math.abs(dFin - 38) < 4
              || Math.abs(dFlag - 72) < 5 || Math.abs(dFlag - 30) < 4
              || Math.abs(dHub - 58) < 4) {
              ctx.fillStyle = "#d47d5c";
              ctx.fillRect(ax, ay, 2, 2);
            }
          }
        } else if (rt === "blvd_curb") {
          const blk = Math.floor((wx + wy) / 16);
          const seam = ((wx + wy) % 16) < 3;
          ctx.fillStyle = seam ? "#663729" : curbTones[Math.abs(blk) % curbTones.length];
          ctx.fillRect(ax, ay, 2, 2);
        } else {
          const useStone = sName === "winter" || (wx >= 2450 && wy >= 1200 && wy <= 1760) || (wx >= 1520 && wx <= 2420 && wy <= 740);
          const srcBuf = useStone ? stoneTileMap[sName === "winter" ? "winter" : "summer"] : dirtTileMap[sName];
          ctx.drawImage(srcBuf, sx, sy, 2, 2, ax, ay, 2, 2);
          const edge = !roadTypeAt(wx - 4, wy) || !roadTypeAt(wx + 4, wy) || !roadTypeAt(wx, wy - 4) || !roadTypeAt(wx, wy + 4);
          if (edge && smoothNoise(wx / 16, wy / 16) > 0.36) {
            ctx.fillStyle = sName === "winter" ? "#8ea5c4" : (sName === "autumn" ? "#7d522d" : "#786244");
            ctx.fillRect(ax, ay, 2, 2);
          }
        }
      }
    }

    return c;
  }

  function getChunk(cx, cy) {
    if (cx < 0 || cx >= CHUNKS_X || cy < 0 || cy >= CHUNKS_Y) return null;
    const idx = cy * CHUNKS_X + cx;
    if (!chunkCache[idx]) chunkCache[idx] = bakeChunk(cx, cy);
    return chunkCache[idx];
  }

  /* -------------------- Живая лесная опушка, плавный ветер WorldWind и окклюзия (0 getImageData!) -------------------- */
  const quietWeather = (typeof window !== "undefined" && window.matchMedia)
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : null;

  const forestSprites = new Map();
  const treeItems = new WeakMap();
  const isTree = (it) => it && (it.kind === "pine" || it.kind === "birch" || it.kind === "round_tree");

  // 6 авторских форм лиственных крон и 6 профилей елей/сосен из v151
  const BOUGHS = [
    [[0,0,-2,7,-1,13,3,18,4,26,2,31,4,36],[-1,12,-5,18,-11,20,-14,25,-14,29],[3,18,8,21,12,22,15,28],[4,25,-1,28,-6,32,-5,36],[2,31,7,33,10,37]],
    [[0,0,2,6,1,13,-2,18,-6,23,-7,30,-5,38],[1,11,6,16,8,23,12,27,12,33],[-5,22,-11,25,-15,25,-17,30],[-7,29,-11,32,-12,37],[8,23,5,28,5,33]],
    [[0,0,3,6,3,12,-1,17,-6,21,-10,28,-9,34],[-1,17,4,18,9,23,12,23,14,26],[-6,21,-11,22,-16,26,-18,31],[-9,27,-4,30,-3,36],[9,23,8,28,11,32]],
    [[0,0,-1,9,1,16,0,23,3,28,2,34,4,40],[1,15,-5,19,-9,25,-10,30],[0,22,5,23,10,29,9,34],[2,28,-3,31,-4,36],[2,34,7,36,8,39]],
    [[0,0,-3,5,-3,10,1,15,3,20,1,25,4,31],[-3,9,-7,14,-13,15,-16,19,-17,25],[1,15,8,16,13,20,16,25],[3,20,-4,23,-8,28,-7,32],[13,20,10,25,11,29]],
    [[0,0,2,6,0,12,0,17,-3,22,-3,28,-7,35],[0,12,-6,16,-10,17,-13,23,-12,28],[0,17,4,21,7,27,6,35],[-3,27,1,30,2,34],[4,21,10,22,14,26,15,32]],
  ];
  const LEAF_INKS = {
    spring: [
      ["#354e40","#52734b","#80a55c","#b2c877","#e1dc9c","#f6f1c8"],
      ["#694655","#946474","#b97c87","#dca3a6","#f1c3ba","#fff0d6"],
    ],
    summer: [
      ["#253f37","#365c44","#4e8052","#79a25f","#aac375","#d8d694"],
      ["#25443a","#326448","#468653","#6ba35c","#97bf6d","#cad78c"],
    ],
    autumn: [
      ["#68454a","#9b5541","#c37745","#de9d52","#efbe6b","#f9d99a"],
      ["#62404a","#853e46","#a84b47","#c96b50","#e89465","#f6bb85"],
      ["#665035","#937439","#b99845","#d8b454","#efd273","#f9e4a0"],
    ],
  };
  const NEEDLE_INKS = {
    winter: ["#304b51","#385d58","#46756a","#698f7e","#9db9a4"],
    spring: ["#2b463d","#3c6550","#578463","#79a573","#abc589"],
    summer: ["#263e3a","#335945","#477457","#66916a","#91ab75"],
    autumn: ["#394b40","#485e46","#637950","#86945e","#b0aa72"],
  };
  const FIRS = [
    [37,7,14,1,[1,0.86,0.68,0.49,0.30],[0.91,1,0.62,0.56,0.27]],
    [40,12,11,-2,[0.81,1,0.85,0.58,0.28],[1,0.77,0.71,0.47,0.31]],
    [33,6,16,3,[1,0.78,0.62,0.47],[0.70,0.96,0.59,0.35]],
    [36,13,14,-3,[0.73,0.98,0.62,0.37],[1,0.64,0.76,0.32]],
    [32,6,12,0,[0.90,1,0.67,0.40],[1,0.78,0.68,0.34]],
    [39,9,13,2,[0.82,1,0.76,0.60,0.34],[1,0.79,0.84,0.48,0.25]],
  ];

  // Лесная опушка по внешним сухопутным границам карты (не перекрывает Чёрное море и Байкал!)
  function buildForestEdge() {
    const trees = [];
    for (let cy = 0; cy < CHUNKS_Y; cy++) {
      for (let cx = 0; cx < CHUNKS_X; cx++) {
        if (cx !== 0 && cy !== 0 && cx !== CHUNKS_X - 1 && cy !== CHUNKS_Y - 1) continue;
        const x0 = cx * CHUNK_SIZE;
        const y0 = cy * CHUNK_SIZE;
        const cw = Math.min(CHUNK_SIZE, W - x0);
        const ch = Math.min(CHUNK_SIZE, H - y0);
        const aw = Math.ceil(cw / 2);
        const ah = Math.ceil(ch / 2);
        const rng = mulberry32((cx * 733 + cy * 9917 + 42) >>> 0);
        const addTree = (ax, ay) => {
          const wx = x0 + ax * 2;
          const wy = y0 + ay * 2;
          if (isRoadAt(wx, wy, 50) || isWaterAt(wx, wy, 36)) return;
          if (wx <= 2400 && wy > blackSeaShoreY(wx) - 68) return;
          if (wx > baikalShoreX(wy) - 108 && wy >= 140 && wy <= 920) return;
          const season = seasonAt(wx, wy);
          const pick = rng();
          const kind = season === "winter"
            ? (pick < 0.62 ? "pine" : pick < 0.85 ? "birch" : "round_tree")
            : (pick < 0.44 ? "round_tree" : pick < 0.76 ? "pine" : "birch");
          trees.push({ x: Math.round(wx / 4) * 4, y: Math.round(wy / 4) * 4, s: 3, season, kind });
        };
        if (cy === 0) {
          for (let ax = 10; ax < aw; ax += 22) {
            const wx = x0 + ax * 2;
            const depth = 22 + Math.round(smoothNoise(wx / 220, 1.3) * 28);
            addTree(ax + Math.round((rng() - 0.5) * 12), 18 + Math.round(rng() * 14));
            addTree(ax + Math.round((rng() - 0.5) * 14), depth + Math.round(rng() * 16));
          }
        }
        if (cy === CHUNKS_Y - 1) {
          for (let ax = 10; ax < aw; ax += 22) {
            const wx = x0 + ax * 2;
            if (wx < 2420) continue; // Юг запада и центра открыт к Чёрному морю!
            const depth = 22 + Math.round(smoothNoise(wx / 220, 9.1) * 28);
            addTree(ax + Math.round((rng() - 0.5) * 12), ah - 12 - Math.round(rng() * 14));
            addTree(ax + Math.round((rng() - 0.5) * 14), ah - depth - Math.round(rng() * 16));
          }
        }
        if (cx === 0) {
          for (let ay = 20; ay < ah; ay += 22) {
            const wy = y0 + ay * 2;
            const depth = 22 + Math.round(smoothNoise(2.4, wy / 210) * 30);
            addTree(18 + Math.round(rng() * 14), ay + Math.round((rng() - 0.5) * 12));
            addTree(depth + Math.round(rng() * 18), ay + Math.round((rng() - 0.5) * 12));
          }
        }
        if (cx === CHUNKS_X - 1) {
          for (let ay = 20; ay < ah; ay += 22) {
            const wy = y0 + ay * 2;
            if (wy >= 110 && wy <= 960) continue; // Восток СВ открыт к озеру Байкал и Шаманке!
            const depth = 22 + Math.round(smoothNoise(8.6, wy / 210) * 28);
            addTree(aw - 18 - Math.round(rng() * 14), ay + Math.round((rng() - 0.5) * 12));
            addTree(aw - depth - Math.round(rng() * 18), ay + Math.round((rng() - 0.5) * 12));
          }
        }
      }
    }
    return trees;
  }

  function bakeTree(kind, season, v, flip) {
    const canvas = document.createElement("canvas");
    const ox = 25;
    const oy = 46;
    canvas.width = 60;
    canvas.height = 60;
    const g = canvas.getContext("2d");
    g.imageSmoothingEnabled = false;
    const pine = kind === "pine";
    const birch = kind === "birch";
    const winter = season === "winter";
    drawUnifiedPropShadow(g, ox, oy, 1, {
      kind: "tree",
      rootR: 4,
      rx: winter && !pine ? 8 : (pine ? 10 : 11),
      ry: 3,
      trunkH: pine ? 16 : 19,
    });
    const px = (x, h, w, d, col) => {
      g.fillStyle = col;
      g.fillRect(ox + Math.round(x), oy - Math.round(h), w, d);
    };
    const rng = mulberry32(1709 + v * 113 + (pine ? 41 : birch ? 919 : 0));
    const bark = birch
      ? ["#414553","#737982","#b5b4aa","#e9dfc9","#5b5860"]
      : (winter
        ? ["#493f4a","#725954","#9b7562","#c59a79","#695660"]
        : ["#483c3b","#6c5143","#997556","#bd9369","#67554e"]);

    function stick(a, width, taper, snow) {
      const dots = [];
      for (let j = 2; j < a.length; j += 2) {
        const x0 = a[j - 2];
        const h0 = a[j - 1];
        const dx = a[j] - x0;
        const dh = a[j + 1] - h0;
        const n = Math.max(Math.abs(dx), Math.abs(dh), 1);
        for (let i = 0; i < n || (i === n && j === a.length - 2); i++) {
          const u = i / n;
          const life = (j / 2 - 1 + u) / (a.length / 2 - 1);
          dots.push([
            Math.round(x0 + dx * u),
            Math.round(h0 + dh * u),
            Math.max(1, Math.round(width + (taper - width) * life)),
            Math.abs(dx) > 0.7 * Math.abs(dh),
          ]);
        }
      }
      for (let i = 0; i < dots.length; i++) {
        const [x, h, w] = dots[i];
        px(x - (w >> 1), h + (w >> 1), w, w, w === 1 ? bark[4] : bark[0]);
      }
      for (let i = 0; i < dots.length; i++) {
        const [x, h, w, ledge] = dots[i];
        const l = x - (w >> 1);
        const top = h + (w >> 1);
        if (w >= 3) px(l + 1, top - 1, w - 2, w - 2, bark[birch ? 3 : 1]);
        if (w >= 4) px(l + 1, top - 1, 1, Math.max(1, w - 3), bark[2]);
        if (w >= 4 && i % 10 < 4) px(l + 1, h, 1, 1, bark[3]);
        if (birch && w >= 3 && i % 8 === 3) px(l + (i % 3 ? w - 2 : 0), h, 2, 1, bark[0]);
        if (snow && ledge && h > 10 && i % 12 > 2) {
          px(l, top + 1, Math.max(1, w - 1), 1, "#b6cadd");
          if (i % 12 > 4) px(l, top + 2, Math.max(1, w - 2), 1, "#f2eddb");
        }
      }
    }

    const rootWidth = birch ? 5 : 7;
    if (winter) {
      px(-8, 0, 15, 2, "#a4bacd");
      px(-6, 2, 11, 2, "#c6d9e3");
      px(-5, 3, 7, 2, "#edf0e7");
    }
    stick([-rootWidth, 0, -3, 1, 0, 5], 2, 4, false);
    stick([rootWidth, 0, 3, 2, 0, 5], 2, 4, false);

    if (pine) {
      const [Ht, foot, span, leanF, L, R] = FIRS[v];
      const p = NEEDLE_INKS[season] || NEEDLE_INKS.summer;
      stick([0, 0, 0, 7, flip * leanF, Math.round(Ht * 0.56), flip * leanF, Ht - 1], 5, 1, false);
      for (let k = 0; k < L.length; k++) {
        const y = foot + Math.round(k * (Ht - foot - 6) / (L.length - 1));
        const cx = Math.round(leanF * flip * (y / Ht));
        const left = Math.round(span * (flip < 0 ? R[k] : L[k]));
        const right = Math.round(span * (flip < 0 ? L[k] : R[k]));
        const rise = k === L.length - 1 ? Ht - y : Math.round((Ht - foot) / L.length) + 5;
        for (let x = -left; x <= right; x++) {
          const u = Math.abs(x) / Math.max(1, x < 0 ? left : right);
          const teeth = (Math.abs(x * 3 + k * 5) % 9 < 3) ? 1 : 0;
          const ridge = Math.round(rise * (1 - Math.pow(u, 0.74)));
          const hem = Math.round(2 * (1 - u)) + teeth - (u > 0.76 ? 2 : 0);
          const top = y + ridge;
          const bot = y - 1 + hem;
          px(cx + x, top, 1, Math.max(1, top - bot + 1), p[0]);
          if (top - bot > 1) px(cx + x, top - 1, 1, top - bot - 1, p[1]);
          if (top - bot > 3) px(cx + x, top, 1, Math.max(1, Math.floor((top - bot) * 0.58)), p[x < 0 ? 3 : 2]);
          if (x < 0 && (x + k * 2) % 6 === 0) px(cx + x, top, 2, 1, p[4]);
          if (winter && u < 0.9 && ((x + left + k * 3) % 11 > 1 || u < 0.2)) {
            px(cx + x, top + 1, 1, Math.min(3, top - bot + 1), "#afc7d4");
            if (x < 2 || u < 0.55) px(cx + x, top + 1, 1, 1, "#edf0e6");
          }
        }
      }
    } else {
      const limbs = BOUGHS[v].map((a) => a.map((n, i) => Math.round(
        i % 2
          ? n * (winter ? (birch ? 1.03 : 1) : (birch ? 0.88 : 0.81))
          : n * flip * (birch ? 0.76 : 1)
      )));
      for (let k = limbs.length - 1; k >= 0; k--) {
        const a = limbs[k];
        const j = a.length - 4;
        const x = a[j];
        const h = a[j + 1];
        const out = Math.sign(a[j + 2] - x) || ((k % 2 ? 1 : -1) * flip);
        if (winter) {
          const q = k === 0 ? 4 : 3;
          stick([x, h, x - out * q, h + 2, x - out * (q + 1), h + 5 + (k + v) % 2], 2, 1, false);
          if (k % 2 === 0) stick([a[2], a[3], a[2] + out * 3, a[3] + 3, a[2] + out * 3, a[3] + 6], 1, 1, false);
        }
        stick(a, k === 0 ? (birch ? 5 : 6) : 3, 1, winter);
      }
      if (winter) {
        for (let m = 1; m < limbs.length; m++) {
          const a = limbs[m];
          let best = 2;
          let score = 0;
          for (let j = 2; j < a.length; j += 2) {
            const q = Math.abs(a[j] - a[j - 2]) / (1 + Math.abs(a[j + 1] - a[j - 1]));
            if (q > score) { best = j; score = q; }
          }
          if (score < 0.8) continue;
          const dx = a[best] - a[best - 2];
          const dh = a[best + 1] - a[best - 1];
          const len = Math.abs(dx);
          for (let i = 1; i < len; i++) {
            const x = a[best - 2] + Math.sign(dx) * i;
            const h = Math.round(a[best - 1] + dh * i / len) + 2;
            px(x, h, 1, 2, "#b7cbdc");
            px(x, h + 1, 1, 1, i % 5 === 0 ? "#dce4e8" : "#fbf2df");
          }
        }
      } else {
        const paletteList = LEAF_INKS[season] || LEAF_INKS.summer;
        const swatch = season === "autumn"
          ? (birch ? 2 : v % 3)
          : (season === "spring" ? (birch || v % 3 !== 1 ? 0 : 1) : v % 2);
        const p = paletteList[swatch % paletteList.length];
        function tuft(cx, cy, rx, ry, front) {
          for (let row = -ry; row <= ry; row++) {
            const wide = Math.sqrt(Math.max(0, 1 - Math.pow(row / (ry + 0.35), 2)));
            const a = Math.round(rx * wide) + (row % 3 === 0 ? 1 : 0);
            const b = Math.round(rx * wide) + (row % 4 === 0 ? 1 : 0);
            const h = cy - row;
            px(cx - a, h, a + b + 1, 1, p[0]);
            if (a + b > 2) px(cx - a + 1, h, a + b - 1, 1, row > ry * 0.57 ? p[1] : p[2]);
            if (row < ry * 0.3 && a > 1) {
              px(cx - a + 1, h, Math.max(1, Math.round((a + b) * (0.44 - (row / ry) * 0.18))), 1, p[3]);
            }
          }
          for (let n = 0; n < rx + 1; n++) {
            const x = cx + Math.round((rng() - 0.5) * rx * 1.35);
            const h = cy + Math.round((rng() - 0.27) * ry);
            px(x, h, 2, 1, p[n % 4 ? 3 : 4]);
            if (n % 3 === 0) px(x - 1, h - 1, 2, 1, p[4]);
            if (season === "spring" && (n + v) % 4 === 0) {
              px(x, h, 2, 2, birch ? "#dbdd95" : "#e7b5b3");
              px(x, h + 1, 1, 1, birch ? p[5] : "#fff0d8");
            }
          }
          for (let n = 0; n < 3; n++) {
            const x = cx - rx + 2 + Math.floor(rng() * Math.max(1, 2 * rx - 3));
            const h = cy - ry + 1;
            px(x, h, 2, birch ? 3 + (n % 2) : 2, p[n % 2 ? 1 : 2]);
          }
          if (front) px(cx - Math.floor(rx / 2), cy + ry - 2, 2, 1, p[4]);
        }
        const tips = limbs.map((a) => [a[a.length - 2], a[a.length - 1]]);
        for (let j = tips.length - 1; j >= 0; j--) {
          const [x, h] = tips[j];
          tuft(x, h - 2, birch ? 3 + (j + v) % 2 : 4 + (j + v) % 2, birch ? 5 + (j % 2) : 4 + (j % 2), false);
        }
        const joint = limbs[0];
        tuft(joint[6], joint[7] + 5, birch ? 6 : 8, birch ? 7 : 6, true);
        const side = limbs[1];
        tuft(side[4], side[5] + 2, birch ? 4 : 6, 5, true);
      }
    }
    if (winter) {
      px(-10, 0, 8, 2, "#b4cbd7");
      px(-9, 1, 6, 1, "#f5f2e7");
      px(-6, 2, 3, 1, "#e2e8e4");
      px(3, 0, 6, 2, "#c6d9df");
      px(4, 1, 4, 1, "#f5f2e7");
      px(9, 0, 2, 1, "#e7ebdf");
    } else {
      px(-5, 1, 2, 2, "#617956");
      px(-6, 2, 1, 2, "#93a264");
      px(4, 1, 3, 1, "#747b51");
    }
    return { canvas, ox, oy };
  }

  function getTreeArt(item) {
    let art = treeItems.get(item);
    if (art) return art;
    const season = item.season || seasonAt(item.x, item.y) || "summer";
    const v = Math.floor(hash2(item.x, item.y) * 6);
    const flip = hash2(item.y + 53, item.x - 19) < 0.5 ? -1 : 1;
    const key = `${item.kind}:${season}:${v}:${flip}`;
    art = forestSprites.get(key);
    if (!art) {
      art = bakeTree(item.kind, season, v, flip);
      forestSprites.set(key, art);
    }
    treeItems.set(item, art);
    return art;
  }

  const forkHeight = 13;
  let sceneWindTime = 0;
  let sceneWindCalm = false;

  function treeLean(it, t, calm) {
    if (calm) return 0;
    const WW = window.WorldWind;
    if (WW && typeof WW.getSway === "function") {
      return (WW.getSway(it.x, it.y, t) || 0) * 0.040;
    }
    return 0;
  }

  function drawForestTree(ctx, item, t, calm) {
    const art = getTreeArt(item);
    if (!art) return;
    const sc = Math.max(1, Math.round(item.s || 3));
    const img = art.canvas;
    const w = img.width;
    const h = img.height;
    const x = Math.round(item.x / sc) * sc - art.ox * sc;
    const y = Math.round(item.y / sc) * sc - art.oy * sc;
    const lean = treeLean(item, t || 0, Boolean(calm));
    const fork = art.oy - forkHeight;

    // Неподвижный ствол и тень у корней
    ctx.drawImage(img, 0, fork, w, h - fork, x, y + fork * sc, w * sc, (h - fork) * sc);

    // Плавный сдвиг кроны от бегущего фронта ветра WorldWind (0 джиттера, 0 getImageData!)
    if (Math.abs(lean) < 0.0005) {
      ctx.drawImage(img, 0, 0, w, fork, x, y, w * sc, fork * sc);
    } else {
      const pivotX = x + art.ox * sc;
      const pivotY = y + fork * sc;
      ctx.save();
      ctx.translate(pivotX, pivotY);
      ctx.transform(1, 0, -lean, 1, 0, 0);
      ctx.drawImage(img, 0, 0, w, fork, -art.ox * sc, -fork * sc, w * sc, fork * sc);
      ctx.restore();
    }

    // Опадающие осенние листья с крон лиственных деревьев
    if (item.kind !== "pine" && window.WorldWind && typeof window.WorldWind.fallingLeaves === "function") {
      window.WorldWind.fallingLeaves(ctx, item, t || 0, seasonAt, Boolean(calm));
    }
  }

  /* -------------------- Единый слой 16-bit nano/ пропов (0 getImageData!) -------------------- */
  const NANO_FILE_MAP = {
    bench_unified: "media/sprites/nano/bench_unified.png",
    bench: "media/sprites/nano/bench_unified.png",
    flower_bed_unified: "media/sprites/nano/flower_bed_unified.png",
    bed: "media/sprites/nano/flower_bed_unified.png",
    lamp_unified: "media/sprites/nano/lamp_unified.png",
    lamp: "media/sprites/nano/lamp_unified.png",
    photo_stand_unified: "media/sprites/nano/photo_stand_unified.png",
    easel: "media/sprites/nano/photo_stand_unified.png",
    chest_normal_closed: "media/sprites/nano/chest_normal_closed.png",
    normal_closed: "media/sprites/nano/chest_normal_closed.png",
    chest_normal_open: "media/sprites/nano/chest_normal_open.png",
    normal_open: "media/sprites/nano/chest_normal_open.png",
  };
  const localNanoImgs = new Map();
  const localNanoShadows = new Map();

  function getLocalNanoImage(key) {
    const path = NANO_FILE_MAP[key];
    if (!path) return null;
    let rec = localNanoImgs.get(path);
    if (!rec) {
      const img = new Image();
      rec = { img, ready: false, failed: false };
      img.decoding = "async";
      img.onload = () => { rec.ready = img.naturalWidth > 0; };
      img.onerror = () => { rec.failed = true; };
      img.src = path;
      localNanoImgs.set(path, rec);
    }
    return (rec.ready || (rec.img.complete && rec.img.naturalWidth > 0)) ? rec.img : null;
  }

  function getLocalNanoShadow(kind, w, h) {
    const id = `${kind}:${w}x${h}`;
    if (localNanoShadows.has(id)) return localNanoShadows.get(id);
    const stamp = document.createElement("canvas");
    stamp.width = w + 16;
    stamp.height = h + 12;
    const g = stamp.getContext("2d");
    g.imageSmoothingEnabled = false;
    const box = (xLeft, xRight, yBase, height, scale) => ({ kind: "box", xLeft, xRight, yBase, height, scale });
    let spec = box(4, w - 5, h - 1, 20, 0.24);
    if (kind === "bench") spec = box(3, 32, 19, 19, 0.23);
    else if (kind === "easel") spec = box(2, 25, 35, 28, 0.25);
    else if (kind === "lamp") spec = { kind: "oval", xOff: 8, yBase: 35, rx: 3, ry: 1, castY: 7, topRx: 5, topRy: 2 };
    else if (kind === "bed") spec = box(3, 28, 20, 12, 0.45);
    else if (kind === "chest") spec = box(4, 27, 27, 18, 0.30);

    const S = window.PixelSprites;
    if (S && typeof S.drawUnifiedShadow === "function") {
      S.drawUnifiedShadow((rx, ry, rw, rh, col) => {
        g.fillStyle = col;
        g.fillRect(rx, ry, rw, rh);
      }, spec);
    } else {
      g.fillStyle = "rgba(18, 24, 42, 0.26)";
      g.fillRect(4, h - 2, Math.max(4, w - 4), 5);
    }
    localNanoShadows.set(id, stamp);
    return stamp;
  }

  function drawLocalNanoCanvas(ctx, kind, img, x, y, under, over) {
    if (!img || !img.naturalWidth) return false;
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const ox = w / 2;
    const oy = kind === "bed" ? 17 : h;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(2 * Math.round(x / 2), 2 * Math.round(y / 2));
    ctx.scale(2, 2);
    ctx.drawImage(getLocalNanoShadow(kind, w, h), -ox, -oy);
    ctx.translate(-ox, -oy);
    if (under) under(ctx, img);
    ctx.drawImage(img, 0, 0);
    if (over) over(ctx, img);
    ctx.restore();
    return true;
  }

  function tryPixelSpritesNanoSprite(ctx, unifiedKey, shortKey, kind, x, y, under, over) {
    const S = window.PixelSprites;
    if (S && S.nanoWorld && typeof S.nanoWorld.draw === "function") {
      if (S.nanoWorld.draw(ctx, shortKey, x, y, under || null, over || null)) return true;
    }
    if (S && typeof S.nanoSprite === "function") {
      if (S.nanoSprite.length >= 4) {
        if (S.nanoSprite(ctx, unifiedKey, x, y, under || null, over || null)) return true;
        if (S.nanoSprite(ctx, shortKey, x, y, under || null, over || null)) return true;
      } else {
        const img = S.nanoSprite(unifiedKey) || S.nanoSprite(shortKey);
        if (img && img.complete && img.naturalWidth > 0) {
          return drawLocalNanoCanvas(ctx, kind, img, x, y, under, over);
        }
      }
    }
    const localImg = getLocalNanoImage(unifiedKey);
    if (localImg) {
      return drawLocalNanoCanvas(ctx, kind, localImg, x, y, under, over);
    }
    return false;
  }

  function carvedBenchHeart(c) {
    c.fillStyle = "#c17d65";
    c.fillRect(25, 3, 1, 1);
    c.fillRect(27, 3, 1, 1);
    c.fillRect(25, 4, 3, 1);
    c.fillRect(26, 5, 1, 1);
  }

  const PHOTO_WINDOW = { x: 6, y: 17, w: 16, h: 10 };
  function insetPhoto(c, img) {
    const { x, y, w, h } = PHOTO_WINDOW;
    c.fillStyle = "#46382e";
    c.fillRect(x, y, w, h);
    if (img && img.complete && img.naturalWidth > 0) {
      const k = Math.min(w / img.naturalWidth, h / img.naturalHeight);
      const dw = Math.max(1, Math.round(img.naturalWidth * k));
      const dh = Math.max(1, Math.round(img.naturalHeight * k));
      c.drawImage(img, x + Math.floor((w - dw) / 2), y + Math.floor((h - dh) / 2), dw, dh);
    } else {
      c.fillStyle = "#81989a";
      c.fillRect(x, y, w, h);
      c.fillStyle = "#596d60";
      c.fillRect(x, y + 6, w, 4);
      c.fillStyle = "#edc98e";
      c.fillRect(x + 3, y + 2, 2, 2);
    }
  }

  function drawStreetLightPool(ctx, it) {
    if (it.variant === "l_lamp") return;
    const short = it.variant === "bollard";
    const wide = it.variant === "double";
    const step = Math.max(1, Math.round(it.s || 2));
    const x = Math.round(it.x / step) * step;
    const y = Math.round(it.y / step) * step;
    const rx = short ? 6 : (wide ? 15 : 10);
    const ry = short ? 2 : 4;
    ctx.fillStyle = "rgba(255, 209, 127, 0.12)";
    for (let j = -ry; j <= ry; j++) {
      const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (j * j) / ((ry + 0.3) * (ry + 0.3)))));
      ctx.fillRect(x - w * step, y + (j + 1) * step, w * 2 * step, step);
    }
  }

  function drawStreetLightAir(ctx, it, t, calm) {
    const S = window.PixelSprites;
    const hasNative = Boolean(
      (S && S.nanoWorld && S.nanoWorld.image && S.nanoWorld.image("lamp"))
      || getLocalNanoImage("lamp_unified")
    );
    if (!hasNative && it.variant === "l_lamp") return;
    const step = hasNative ? 2 : Math.max(1, Math.round(it.s || 2));
    const x = Math.round(it.x / step) * step;
    const y = Math.round(it.y / step) * step;
    const short = !hasNative && it.variant === "bollard";
    const h = hasNative ? 28 : (short ? 7 : 22);
    const count = short ? 3 : 6;
    const row = short ? 2 : 4;
    ctx.save();
    const baseAlpha = ctx.globalAlpha;
    ctx.fillStyle = "#ffcf74";
    for (let j = 0; j < count; j++) {
      const half = (!hasNative && it.variant === "double" ? 7 : short ? 2 : 3) + j;
      ctx.globalAlpha = baseAlpha * (0.095 - j * 0.011);
      ctx.fillRect(x - half * step, y + (row * j - h) * step, 2 * half * step, row * step);
    }
    if (!calm && !short) {
      ctx.fillStyle = "#fff2ae";
      for (let j = 0; j < 3; j++) {
        const a = t * (0.38 + j * 0.04) + j * 2.4 + it.x;
        ctx.globalAlpha = baseAlpha * (0.30 + Math.sin(a * 2) * 0.24);
        ctx.fillRect(
          x + Math.round(5 * Math.sin(a)) * step,
          y - Math.round(12 + 6 * Math.cos(a)) * step,
          step,
          step
        );
      }
    }
    ctx.restore();
  }

  function drawNanoChest(ctx, sp, isOpen, ready, t, calm) {
    const S = window.PixelSprites;
    if (S && typeof S.nanoChest === "function") {
      if (S.nanoChest(ctx, sp.x, sp.y, null, isOpen, ready, t, calm)) return;
    }
    if (S && S.nanoWorld && typeof S.nanoWorld.chest === "function") {
      if (S.nanoWorld.chest(ctx, sp.x, sp.y, null, isOpen, ready, t, calm)) return;
    }
    const key = isOpen ? "chest_normal_open" : "chest_normal_closed";
    const localImg = getLocalNanoImage(key);
    if (localImg) {
      const phase = calm ? 0.5 : (0.5 + 0.5 * Math.sin((t || 0) * 2.7 + sp.x * 0.012));
      drawLocalNanoCanvas(ctx, "chest", localImg, sp.x, sp.y, null, (c) => {
        if (!ready || phase <= 0.58) return;
        const yy = isOpen ? 3 : 7;
        c.fillStyle = "#fff0b5";
        c.fillRect(8, yy, 1, 1);
        if (phase > 0.9) {
          c.fillStyle = "#e6c678";
          c.fillRect(7, yy, 1, 1);
          c.fillRect(8, yy - 1, 1, 1);
        }
      });
      return;
    }
    if (S && S.drawChest) {
      S.drawChest(ctx, sp.x, sp.y, 3, { open: isOpen, glow: ready, locked: false, t });
    }
  }

  function drawNanoBench(ctx, it, t) {
    const heartOver = it.withHeart ? carvedBenchHeart : null;
    if (tryPixelSpritesNanoSprite(ctx, "bench_unified", "bench", "bench", it.x, it.y, null, heartOver)) return;
    const S = window.PixelSprites;
    if (!S) return;
    if (S.drawBenchVariant) S.drawBenchVariant(ctx, it.x, it.y, it.s, it.variant || "classic", it.withHeart, t);
    else if (S.drawBench) S.drawBench(ctx, it.x, it.y, it.s, it.withHeart, t);
  }

  function drawNanoLamp(ctx, it, lit, t, calm) {
    if (lit) drawStreetLightAir(ctx, it, t, calm);
    const S = window.PixelSprites;
    if (S && typeof S.nanoLamp === "function") {
      if (S.nanoLamp(ctx, it.x, it.y, lit)) return;
    }
    if (S && S.nanoWorld && typeof S.nanoWorld.lamp === "function") {
      if (S.nanoWorld.lamp(ctx, it.x, it.y, lit)) return;
    }
    const dimOver = lit ? null : (c) => {
      c.fillStyle = "#615c59"; c.fillRect(5, 6, 1, 1); c.fillRect(7, 6, 2, 1);
      c.fillStyle = "#74767a"; c.fillRect(6, 7, 3, 2);
      c.fillStyle = "#888d8b"; c.fillRect(7, 7, 2, 1);
      c.fillStyle = "#514f52"; c.fillRect(9, 8, 1, 1);
    };
    if (tryPixelSpritesNanoSprite(ctx, "lamp_unified", "lamp", "lamp", it.x, it.y, null, dimOver)) return;
    if (!S) return;
    const fl = lit ? (calm ? 0.65 : (Math.sin(t * 2.2 + it.x * 0.05) * 0.25 + 0.65)) : false;
    if (S.drawLampVariant) S.drawLampVariant(ctx, it.x, it.y, it.s, it.variant || "vintage", fl);
    else if (S.drawStreetlamp) S.drawStreetlamp(ctx, it.x, it.y, it.s, fl);
  }

  function drawNanoFlowerBed(ctx, it) {
    if (tryPixelSpritesNanoSprite(ctx, "flower_bed_unified", "bed", "bed", it.x, it.y, null, null)) return;
    const S = window.PixelSprites;
    if (S && S.drawFlowerBed) S.drawFlowerBed(ctx, it.x, it.y, it.s, it.season);
  }

  function drawNanoPhotoEasel(ctx, sp, img) {
    const under = (c) => insetPhoto(c, img);
    if (tryPixelSpritesNanoSprite(ctx, "photo_stand_unified", "easel", "easel", sp.x, sp.y, under, null)) return;
    const S = window.PixelSprites;
    if (S && S.drawPhotoSign) S.drawPhotoSign(ctx, sp.x, sp.y, 2, img);
  }

  /* -------------------- Точная проверка окклюзии подписей и имён (0 getImageData!) -------------------- */
  const STORY_STRUCTURE_ENVELOPES = {
    zvezdny_camp: { l: -150, r: 189, t: -190, b: 0 },
    distance_ny: { l: -144, r: 174, t: -186, b: 0 },
    yoshkar_visit: { l: -132, r: 168, t: -206, b: 0 },
    orlyonok_flag: { l: -162, r: 201, t: -188, b: 0 },
    irkutsk_baikal: { l: -144, r: 174, t: -180, b: 0 },
    moscow_trip: { l: -156, r: 195, t: -192, b: 0 },
    yoshkar_home: { l: -144, r: 174, t: -182, b: 0 },
  };
  const SOLID_DECOR_ENVELOPES = {
    brugge_house: [-18, 26, -48],
    siberian_house: [-24, 33, -40],
    moscow_city_tower: [-30, 41, -78],
    kremlin_tower: [-34, 35, -78],
    phone_booth: [-10, 16, -28],
    kiosk: [-22, 32, -38],
    townhouse2: [-25, 36, -66],
    house: [-22, 32, -46],
    gazebo: [-21, 21, -42],
    pergola: [-24, 24, -30],
  };

  function opaqueStructureAt(item, worldX, labelY, actorDepthY, landmark) {
    if (!item || item.y <= actorDepthY) return false;
    const key = landmark || item.landmark || item.kind;
    let l;
    let r;
    let t;
    let b = 0;
    if (STORY_STRUCTURE_ENVELOPES[key]) {
      const env = STORY_STRUCTURE_ENVELOPES[key];
      l = env.l;
      r = env.r;
      t = env.t;
      b = env.b;
    } else if (SOLID_DECOR_ENVELOPES[key]) {
      const s = item.s || 3;
      const env = SOLID_DECOR_ENVELOPES[key];
      l = env[0] * s;
      r = env[1] * s;
      t = env[2] * s;
    } else {
      return false;
    }
    const dx = worldX - item.x;
    if (dx < l || dx > r) return false;
    const dyTop = labelY - item.y;
    const dyBot = (labelY + 14) - item.y;
    return (dyTop >= t && dyTop <= b) || (dyBot >= t && dyBot <= b);
  }

  function treeCoversPoint(it, worldX, worldY, t, calm) {
    const sc = Math.max(1, Math.round(it.s || 3));
    const lean = treeLean(it, t, calm);
    if (it.kind === "cypress") {
      const h = (it.y - worldY) / sc;
      if (h < 2 || h > 41) return false;
      const dx = (worldX - it.x) / sc - Math.max(0, h - 6) * lean * 0.85;
      const halfW = h < 8 ? 2.5 : Math.max(2, 7.2 * (1 - Math.max(0, h - 14) / 30));
      return Math.abs(dx) <= halfW;
    }
    const h = (it.y - worldY) / sc;
    if (h < 2 || h > 42) return false;
    const dx = (worldX - it.x) / sc - Math.max(0, h - forkHeight) * lean;
    if (h < 10) return Math.abs(dx) <= 3.5;
    if (it.kind === "pine") {
      const halfW = Math.max(2, 14 * (1 - (h - 7) / 34));
      return Math.abs(dx) <= halfW;
    }
    // Лиственная крона (round_tree / birch) — овал над стволом
    const rx = it.kind === "birch" ? 13 : 16;
    const ry = 15;
    const cy = 26;
    const ex = dx / rx;
    const ey = (h - cy) / ry;
    return (ex * ex + ey * ey) <= 1;
  }

  // Проверяет, перекрыта ли точка надписи (worldX, labelY) непрозрачным зданием, стендом или кроной впереди героя
  function isNameOccluded(worldX, labelY, actorDepthY) {
    if (!initialized) buildSpotsAndDecor(window.LOVE_DATA);
    const depthY = Number.isFinite(actorDepthY) ? actorDepthY : (labelY + 56);
    for (let i = 0; i < spots.length; i++) {
      const sp = spots[i];
      if (sp.kind === "building" && !sp.isPavilion) {
        if (opaqueStructureAt(sp, worldX, labelY, depthY, sp.landmark)) return true;
      } else if (sp.kind === "memory") {
        if (sp.y > depthY && Math.abs(worldX - sp.x) <= 26
            && ((labelY >= sp.y - 72 && labelY <= sp.y) || (labelY + 14 >= sp.y - 72 && labelY + 14 <= sp.y))) {
          return true;
        }
      }
    }
    for (let i = 0; i < decorItems.length; i++) {
      const it = decorItems[i];
      if (SOLID_DECOR_ENVELOPES[it.kind] && opaqueStructureAt(it, worldX, labelY, depthY)) return true;
      if ((isTree(it) || it.kind === "cypress") && it.y + 1 > depthY
          && Math.abs(it.x - worldX) < 92 && labelY > it.y - 160 && labelY < it.y + 2) {
        if (treeCoversPoint(it, worldX, labelY, sceneWindTime, sceneWindCalm)
            || treeCoversPoint(it, worldX, labelY + 14, sceneWindTime, sceneWindCalm)) {
          return true;
        }
      }
    }
    for (let i = 0; i < forestEdge.length; i++) {
      const tr = forestEdge[i];
      if (tr.y + 1 <= depthY || Math.abs(tr.x - worldX) >= 92 || labelY <= tr.y - 160 || labelY >= tr.y + 2) continue;
      if (treeCoversPoint(tr, worldX, labelY, sceneWindTime, sceneWindCalm)
          || treeCoversPoint(tr, worldX, labelY + 14, sceneWindTime, sceneWindCalm)) {
        return true;
      }
    }
    return false;
  }

  /* -------------------- Споты, 7 зданий истории, сундуки глав, декор и коллайдеры -------------------- */
  const thumbImages = new Map();
  let spots = [];
  let decorItems = [];
  let forestEdge = [];
  let obstacles = [];
  let storyPoints = {
    diary: null,
    letters: [],
    flowers: [],
    baikalBench: null,
    campfire: null,
    octLamps: [],
    julyBench: null,
  };
  let initialized = false;

  // 8 основных сундуков глав (0..7 по DATA.months) + 4 резервных слота при 12 месяцах
  const CHEST_COORDS = [
    { x: 1140, y: 1920 }, // 0: 1 ноября 2024 · ВДЦ «Орлёнок» «Звёздный»
    { x: 455,  y: 950  }, // 1: 2024–2025 · Год на расстоянии (Йошкар-Ола — Иркутск)
    { x: 1170, y: 935  }, // 2: 30 декабря 2025 · Предновогодняя ночь · Мы вместе
    { x: 1710, y: 865  }, // 3: Зима–Весна 2026 · Тая приехала в Йошкар-Олу
    { x: 2235, y: 1918 }, // 4: 20 апреля 2026 · Орлёнок · Знаменная группа
    { x: 3060, y: 830  }, // 5: 12 июня 2026 · Иркутск и озеро Байкал
    { x: 3340, y: 1680 }, // 6: Лето 2026 · Поездка в Москву
    { x: 3155, y: 2185 }, // 7: Финал · Возвращение в Йошкар-Олу · В закат
    { x: 1280, y: 1580 }, // 8 (резерв)
    { x: 1740, y: 1560 }, // 9 (резерв)
    { x: 2680, y: 920  }, // 10 (резерв)
    { x: 2660, y: 2200 }, // 11 (резерв)
  ];

  function sanitizeText(str) {
    return String(str || "")
      .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2190}-\u{21FF}\uFE0F]/gu, "—")
      .replace(/\s*—\s*—\s*/g, " — ")
      .trim();
  }

  function formatChapterTitle(raw, idx) {
    const clean = sanitizeText(raw);
    if (!clean) return `Глава ${idx + 1}`;
    const lower = clean.toLowerCase();
    if (/^\d/.test(lower)) return lower;
    return lower.replace(/[а-яёa-z]/, (ch) => ch.toUpperCase());
  }

  function getThumbImage(src) {
    if (!src) return null;
    if (thumbImages.has(src)) return thumbImages.get(src);
    const img = new Image();
    img.src = src;
    thumbImages.set(src, img);
    return img;
  }

  function getMemThumbPath(mem) {
    if (!mem) return "";
    if (mem.thumb) return mem.thumb;
    if (mem.src && /^media\/(photos|videos)\//i.test(mem.src)) {
      const base = mem.src.split("/").pop().replace(/\.[^.]+$/, "");
      return `media/thumbs/${base}.jpg`;
    }
    return mem.src || "";
  }

  function buildSpotsAndDecor(data) {
    spots = [];
    decorItems = [];
    forestEdge = buildForestEdge();
    obstacles = [];
    const distanceLetters = [];
    storyPoints = {
      diary: { x: DIARY_POS.x, y: DIARY_POS.y },
      letters: distanceLetters,
      flowers: distanceLetters,
      baikalBench: null,
      campfire: null,
      octLamps: [],
      julyBench: null,
    };

    const months = (data && Array.isArray(data.months) && data.months.length > 0) ? data.months : [];
    const chestCount = months.length > 0 ? Math.min(months.length, CHEST_COORDS.length) : 8;

    const reservedZones = [
      { x: START_POS.x, y: START_POS.y, r: 96 },
      { x: DIARY_POS.x, y: DIARY_POS.y, r: 64 },
      { x: CAR_START.x, y: CAR_START.y, r: 105 },
      { x: ROUNDABOUT_CENTER.x, y: ROUNDABOUT_CENTER.y, r: 135 },
      { x: FLAG_PLAZA.x, y: FLAG_PLAZA.y, r: 145 },
      { x: FINALE_PLAZA.x, y: FINALE_PLAZA.y, r: 165 },
      { x: BRUGGE_BRIDGE.x, y: BRUGGE_BRIDGE.y, r: 85 },
    ];

    // 0. Сияющий «Дневник нашей истории» прямо у старта на черноморской тропе «Орлёнка»
    spots.push({
      id: "story-diary",
      kind: "story",
      storyId: "diary",
      monthIdx: 0,
      label: "Дневник нашей истории",
      place: "1 ноября 2024 — всё началось в «Звёздном»",
      x: DIARY_POS.x,
      y: DIARY_POS.y,
      doorX: DIARY_POS.x,
      doorY: DIARY_POS.y + 8,
      s: 0,
      actionText: "Поднять",
      radius: 56,
    });

    // 1. Сундуки глав истории (динамически по DATA.months.length = 8!)
    for (let i = 0; i < chestCount; i++) {
      const m = months[i] || { name: `Глава ${i + 1}`, memories: [] };
      const cc = CHEST_COORDS[i];
      spots.push({
        id: `chest-${i}`,
        kind: "chest",
        monthIdx: i,
        label: formatChapterTitle(m.name, i),
        place: sanitizeText(m.subtitle || m.place || "Воспоминания нашей главы"),
        x: cc.x,
        y: cc.y,
        doorX: cc.x,
        doorY: cc.y + 26,
        s: i * 1000,
        actionText: "Открыть",
        radius: 56,
      });
      reservedZones.push({ x: cc.x, y: cc.y, r: 74 });
    }

    // 2. Семь главных сюжетных зданий-локаций Серёжи и Таи
    const buildings = [
      {
        id: "b-zvezdny",
        landmark: "zvezdny_camp",
        monthIdx: 0,
        label: "1 ноября 2024",
        place: "ВДЦ «Орлёнок» · д/л «Звёздный»",
        actionText: "Войти",
        x: 860,
        y: 1894,
        doorX: 860,
        doorY: 1946,
      },
      {
        id: "b-distance",
        landmark: "distance_ny",
        monthIdx: Math.min(2, chestCount - 1),
        label: "30 декабря 2025",
        place: "Предновогодняя ночь · Мы вместе!",
        actionText: "Войти",
        x: 890,
        y: 544,
        doorX: 890,
        doorY: 596,
      },
      {
        id: "b-yoshkar1",
        landmark: "yoshkar_visit",
        monthIdx: Math.min(3, chestCount - 1),
        label: "Встреча в Йошкар-Оле",
        place: "Набережная Брюгге · Тая приехала!",
        actionText: "Зайти",
        x: 2155,
        y: 592,
        doorX: 2155,
        doorY: 642,
      },
      {
        id: "b-flag",
        landmark: "orlyonok_flag",
        monthIdx: Math.min(4, chestCount - 1),
        label: "20 апреля",
        place: "Орлёнок · Знаменная группа",
        actionText: "К знамени",
        x: 1960,
        y: 1834,
        doorX: 1960,
        doorY: 1888,
      },
      {
        id: "b-baikal",
        landmark: "irkutsk_baikal",
        monthIdx: Math.min(5, chestCount - 1),
        label: "12 июня",
        place: "Иркутск и скала Шаманка · Байкал",
        actionText: "На утёс",
        x: 3155,
        y: 534,
        doorX: 3155,
        doorY: 586,
      },
      {
        id: "b-moscow",
        landmark: "moscow_trip",
        monthIdx: Math.min(6, chestCount - 1),
        label: "Лето в Москве",
        place: "Москва · Красная площадь и Сити",
        actionText: "Гулять",
        x: 3175,
        y: 1456,
        doorX: 3175,
        doorY: 1510,
      },
      {
        id: "b-yoshkar2",
        landmark: "yoshkar_home",
        monthIdx: Math.min(7, chestCount - 1),
        label: "Снова в Йошкар-Оле",
        place: "Наш уютный вечер в Йошкар-Оле",
        actionText: "Зайти",
        x: 2695,
        y: 1868,
        doorX: 2695,
        doorY: 1920,
      },
    ];

    buildings.forEach((b) => {
      spots.push({
        id: b.id,
        kind: "building",
        landmark: b.landmark,
        monthIdx: b.monthIdx,
        label: b.label,
        place: b.place,
        x: b.x,
        y: b.y,
        doorX: b.doorX,
        doorY: b.doorY,
        s: b.monthIdx * 1000,
        actionText: b.actionText,
        radius: 78,
      });
      reservedZones.push({ x: b.x, y: b.y - 36, r: 198 });
      reservedZones.push({ x: b.doorX, y: b.doorY + 18, r: 92 });
    });

    // 3. Сюжетные точки регионов:
    // 3а. Регион 1: Орлятский костёр и южные кипарисы вдоль набережной Чёрного моря
    const campX = 445;
    const campY = 1912;
    decorItems.push({ kind: "campfire", x: campX, y: campY, s: 2.5 });
    storyPoints.campfire = { x: campX, y: campY };
    reservedZones.push({ x: campX, y: campY, r: 88 });

    [370, 520, 725, 1020, 1245, 1380].forEach((cx, idx) => {
      const cy = idx % 2 === 0 ? 2088 : 1875;
      if (!isRoadAt(cx, cy, 24)) {
        decorItems.push({ kind: "cypress", x: cx, y: cy, s: 2.6 });
        reservedZones.push({ x: cx, y: cy, r: 44 });
      }
    });

    // 3б. Регион 2: Год на расстоянии (Йошкар-Ола — Иркутск · 4 000 км), телефонная будка и 3 тёплых письма
    decorItems.push({ kind: "city_sign", x: 465, y: 584, s: 2.3, text: "Йошкар-Ола" });
    decorItems.push({ kind: "city_sign", x: 1235, y: 584, s: 2.3, text: "Иркутск · 4 000 км" });
    decorItems.push({ kind: "phone_booth", x: 655, y: 576, s: 2.4 });
    reservedZones.push({ x: 465, y: 584, r: 62 });
    reservedZones.push({ x: 1235, y: 584, r: 68 });
    reservedZones.push({ x: 655, y: 576, r: 68 });

    [555, 755, 1060, 1335].forEach((px0) => {
      const py0 = Math.round(northRoadY(px0) - 66);
      decorItems.push({ kind: "telegraph_pole", x: px0, y: py0, s: 2.3 });
      reservedZones.push({ x: px0, y: py0, r: 36 });
    });

    [
      { id: "fl-1", letterId: "letter-1", x: 545,  y: 722, label: "Письмо сквозь километры" },
      { id: "fl-2", letterId: "letter-2", x: 890,  y: 730, label: "Ночной звонок (+5 часов)" },
      { id: "fl-3", letterId: "letter-3", x: 1195, y: 718, label: "30 декабря · Мы вместе!" },
    ].forEach((lt, idx) => {
      distanceLetters.push({
        id: lt.id,
        letterId: lt.letterId,
        x: lt.x,
        y: lt.y,
        colorIdx: idx,
        label: lt.label,
      });
      reservedZones.push({ x: lt.x, y: lt.y, r: 42 });
    });

    // 3в. Регион 3: Набережная Брюгге (5 цветных фламандских домов вдоль канала)
    [1625, 1735, 1980, 2095, 2210].forEach((bx, idx) => {
      decorItems.push({ kind: "brugge_house", x: bx, y: 326, s: 2.8, variant: idx });
      reservedZones.push({ x: bx, y: 310, r: 95 });
    });
    [1650, 1775, 1955].forEach((bx, idx) => {
      const by = Math.round(northRoadY(bx) - 66);
      decorItems.push({ kind: "bench", variant: idx % 2 === 0 ? "iron" : "classic", x: bx, y: by, s: 2.0, withHeart: true });
      reservedZones.push({ x: bx, y: by, r: 44 });
    });

    // 3г. Регион 4: 20 апреля · Площадь Знаменной группы «Орлёнка» (парадные флагштоки и сосново-кипарисовая аллея)
    [1765, 1825, 2095, 2155].forEach((fx, idx) => {
      decorItems.push({ kind: "flagpole", x: fx, y: 1868, s: 2.5, variant: idx });
      reservedZones.push({ x: fx, y: 1868, r: 46 });
    });
    [1660, 1740, 2180, 2295].forEach((cx) => {
      decorItems.push({ kind: "cypress", x: cx, y: 2092, s: 2.6 });
      reservedZones.push({ x: cx, y: 2092, r: 42 });
    });

    // 3д. Регион 5: 12 июня · Иркутское деревянное зодчество, скала Шаманка, сэргэ и лавочка над Байкалом
    decorItems.push({ kind: "siberian_house", x: 2680, y: 530, s: 2.8, variant: 0 });
    decorItems.push({ kind: "siberian_house", x: 2690, y: 905, s: 2.8, variant: 1 });
    reservedZones.push({ x: 2680, y: 515, r: 125 });
    reservedZones.push({ x: 2690, y: 890, r: 125 });

    decorItems.push({ kind: "shamanka_rock", x: 3600, y: 535, s: 3 });
    decorItems.push({ kind: "serge_post", x: 3315, y: 492, s: 2.4 });
    reservedZones.push({ x: 3315, y: 492, r: 54 });

    const bBenchX = 3275;
    const bBenchY = 742;
    decorItems.push({ kind: "bench", variant: "classic", x: bBenchX, y: bBenchY, s: 2.2, withHeart: true, isBaikalBench: true });
    storyPoints.baikalBench = { x: bBenchX, y: bBenchY, doorX: bBenchX, doorY: bBenchY - 24 };
    storyPoints.julyBench = storyPoints.baikalBench;
    reservedZones.push({ x: bBenchX, y: bBenchY, r: 72 });

    // 3е. Регион 6: Лето в Москве · Небоскрёбы Москва-Сити, Спасская башня Кремля и вечерние фонари
    decorItems.push({ kind: "moscow_city_tower", x: 2695, y: 1456, s: 3 });
    decorItems.push({ kind: "kremlin_tower", x: 3495, y: 1464, s: 3 });
    reservedZones.push({ x: 2695, y: 1420, r: 168 });
    reservedZones.push({ x: 3495, y: 1425, r: 165 });

    [2580, 2810, 3045, 3305, 3435].forEach((lx, li) => {
      const ly = Math.round(moscowRoadY(lx) + (li % 2 === 0 ? 64 : -64));
      if (!isRoadAt(lx, ly, 14)) {
        decorItems.push({ kind: "lamp", variant: "double", x: lx, y: ly, s: 2.1 });
        reservedZones.push({ x: lx, y: ly, r: 38 });
      }
    });

    // 3ж. Регион 7: Возвращение в Йошкар-Олу · Закатный бульвар, перголы, фонтан и Финал — В закат на Lamborghini!
    decorItems.push({ kind: "park_fountain", x: 2860, y: 2205, s: 2.1 });
    decorItems.push({ kind: "pergola", x: 2630, y: 2175, s: 2.1 });
    decorItems.push({ kind: "kiosk", x: 2565, y: 1875, s: 3, kioskKind: "bakery" });
    reservedZones.push({ x: 2860, y: 2205, r: 112 });
    reservedZones.push({ x: 2630, y: 2175, r: 95 });
    reservedZones.push({ x: 2565, y: 1860, r: 120 });

    [2540, 2790, 3025, 3250].forEach((lx, li) => {
      const ly = blvdY(lx) + (li % 2 === 0 ? -74 : 76);
      if (!isRoadAt(lx, ly, 14)) {
        decorItems.push({ kind: "lamp", variant: "l_lamp", x: lx, y: ly, s: 2.1 });
        reservedZones.push({ x: lx, y: ly, r: 38 });
      }
    });
    [2820, 3015, 3255].forEach((bx, bi) => {
      const by = blvdY(bx) + (bi % 2 === 0 ? 82 : -78);
      if (!isRoadAt(bx, by, 16)) {
        decorItems.push({ kind: "bench", variant: "boulevard", x: bx, y: by, s: 2.1, withHeart: true });
        reservedZones.push({ x: bx, y: by, r: 48 });
      }
    });

    // Финальные ворота-сердце «Финал — В закат на Lamborghini!» на Закатной площади
    spots.push({
      id: "finale-gate",
      kind: "finale",
      monthIdx: Math.max(0, chestCount - 1),
      label: "Финал — В закат на Lamborghini!",
      place: "Сердце наших воспоминаний, письмо и поездка в закат",
      x: FINALE_PLAZA.x,
      y: FINALE_PLAZA.y - 46,
      doorX: FINALE_PLAZA.x,
      doorY: FINALE_PLAZA.y + 12,
      s: 12000,
      actionText: "В закат!",
      radius: 82,
    });

    [[-108, -96], [108, -96], [-108, 96], [108, 96]].forEach(([dx, dy]) => {
      decorItems.push({ kind: "planter", x: FINALE_PLAZA.x + dx, y: FINALE_PLAZA.y + dy, s: 2.2, season: "summer" });
    });
    decorItems.push({ kind: "lamp", variant: "double", x: FINALE_PLAZA.x - 118, y: FINALE_PLAZA.y - 34, s: 2.2 });
    decorItems.push({ kind: "lamp", variant: "double", x: FINALE_PLAZA.x + 118, y: FINALE_PLAZA.y - 34, s: 2.2 });

    // 4. Дополнительные уютные городские и курортные павильоны, беседки и фонари
    const extraAccents = [
      { kind: "gazebo", x: 1225, y: 1585, s: 2.6, winter: false },
      { kind: "gazebo", x: 430, y: 460, s: 2.6, winter: true },
      { kind: "kiosk", x: 1645, y: 590, s: 3, kioskKind: "flowers" },
      { kind: "kiosk", x: 1120, y: 1140, s: 3, kioskKind: "coffee" },
      { kind: "townhouse2", x: 350, y: 1120, s: 3, style: "sage", winter: true },
      { kind: "house", x: 350, y: 1620, s: 3, roof: "orange", winter: false },
      { kind: "townhouse2", x: 2040, y: 1120, s: 3, style: "ochre", winter: false },
      { kind: "notice_board", x: 735, y: 1945, s: 2.2, winter: false },
      { kind: "notice_board", x: 1925, y: 602, s: 2.2, winter: false },
      { kind: "lamp", variant: "vintage", x: 520, y: 1948, s: 2.1 },
      { kind: "lamp", variant: "vintage", x: 1010, y: 1948, s: 2.1 },
      { kind: "lamp", variant: "vintage", x: BRUGGE_BRIDGE.x - 58, y: BRUGGE_BRIDGE.y + 52, s: 2.0 },
      { kind: "lamp", variant: "vintage", x: BRUGGE_BRIDGE.x + 58, y: BRUGGE_BRIDGE.y + 52, s: 2.0 },
      { kind: "bench", variant: "classic", x: 965, y: 2075, s: 2.0, withHeart: true },
      { kind: "bench", variant: "stone", x: ROUNDABOUT_CENTER.x - 74, y: ROUNDABOUT_CENTER.y + 84, s: 2.0, withHeart: true },
    ];
    extraAccents.forEach((ea) => {
      if (!isRoadAt(ea.x, ea.y, 18) && !isWaterAt(ea.x, ea.y, 18)) {
        decorItems.push(ea);
        const r = (ea.kind === "townhouse2" || ea.kind === "kiosk" || ea.kind === "house") ? 122 : 56;
        reservedZones.push({ x: ea.x, y: ea.y, r });
      }
    });

    // 5. Таблички-полароиды с реальными фотографиями Серёжи и Таи рядом с сундуками глав
    for (let i = 0; i < chestCount; i++) {
      const m = months[i];
      if (!m || !Array.isArray(m.memories) || !m.memories.length) continue;
      const picks = m.memories.slice(0, 2);
      const base = CHEST_COORDS[i];
      const offsets = [[-86, 14], [88, -10], [-74, -64], [78, 58], [0, -78]];
      picks.forEach((mem, pi) => {
        let px = base.x + (pi === 0 ? -86 : 88);
        let py = base.y + (pi === 0 ? 14 : -10);
        for (let oi = 0; oi < offsets.length; oi++) {
          const candX = clamp(base.x + offsets[(oi + pi * 2) % offsets.length][0], 210, W - 210);
          const candY = clamp(base.y + offsets[(oi + pi * 2) % offsets.length][1], 210, H - 220);
          const bad = isRoadAt(candX, candY, 24)
            || isWaterAt(candX, candY, 24)
            || (candX <= 2400 && candY > blackSeaShoreY(candX) - 24)
            || reservedZones.some((rz) => Math.hypot(candX - rz.x, candY - rz.y) < Math.min(rz.r, 86))
            || spots.some((sp) => Math.hypot(candX - sp.x, candY - sp.y) < 58);
          if (!bad) {
            px = candX;
            py = candY;
            break;
          }
        }
        const thumbSrc = getMemThumbPath(mem);
        getThumbImage(thumbSrc);
        const cleanDate = sanitizeText(mem.dateLabel || `${mem.day} ${(m.shortName || m.name || "").toLowerCase()}`);
        spots.push({
          id: `sign-${mem.id}`,
          kind: "memory",
          monthIdx: i,
          mem,
          thumbSrc,
          label: cleanDate,
          place: sanitizeText(mem.badge || "Наше фото") || "Наше фото",
          x: px,
          y: py,
          doorX: px,
          doorY: py + 14,
          s: i * 1000 + pi * 100,
          actionText: "Смотреть",
          radius: 48,
        });
        reservedZones.push({ x: px, y: py, r: 46 });
      });
    }

    // 6. Живая рассадка рощиц, сосен, берёз, цветов и сугробов по 4 зонам
    const zones = [
      { x0: 190, x1: BORDER_X1 - 40, y0: 190, y1: BORDER_Y - 40, seed: 107 },
      { x0: 190, x1: BORDER_X1 - 40, y0: BORDER_Y + 40, y1: 2080, seed: 419 },
      { x0: BORDER_X1 + 40, x1: BORDER_X2 - 40, y0: 210, y1: 2080, seed: 211 },
      { x0: BORDER_X2 + 40, x1: W - 210, y0: 200, y1: H - 200, seed: 313 },
    ];
    zones.forEach((z) => {
      const rng = mulberry32(z.seed);
      const placed = [];
      const canPlace = (dx, dy, minSpacing) => {
        if (dx < 185 || dx > W - 185 || dy < 185 || dy > H - 190) return false;
        if (isRoadAt(dx, dy, 44) || isWaterAt(dx, dy, 32)) return false;
        if (dx <= 2400 && dy > blackSeaShoreY(dx) - 66) return false;
        if (dx > baikalShoreX(dy) - 105 && dy >= 130 && dy <= 950) return false;
        if (dx >= 1550 && dx <= 2390 && dy >= 240 && dy <= 445) return false; // видовой коридор Брюгге
        for (let k = 0; k < reservedZones.length; k++) {
          if (Math.hypot(reservedZones[k].x - dx, reservedZones[k].y - dy) < reservedZones[k].r) return false;
        }
        for (let k = 0; k < placed.length; k++) {
          if (Math.hypot(placed[k].x - dx, placed[k].y - dy) < minSpacing) return false;
        }
        return true;
      };

      const pickNature = (dx, dy, s, r) => {
        if (s === "winter") {
          if (r < 0.42) return { kind: "pine", x: dx, y: dy, s: 3, season: "winter" };
          if (r < 0.62) return { kind: "birch", x: dx, y: dy, s: 3, season: "winter" };
          if (r < 0.75) return { kind: "snow_mound", x: dx, y: dy, s: 2 };
          if (r < 0.86) return { kind: "snowman", x: dx, y: dy, s: 2.1 };
          return { kind: "rock", x: dx, y: dy, s: 2, winter: true };
        }
        if (s === "autumn") {
          if (r < 0.28) return { kind: "cypress", x: dx, y: dy, s: 2.5 };
          if (r < 0.54) return { kind: "pine", x: dx, y: dy, s: 3, season: "autumn" };
          if (r < 0.70) return { kind: "round_tree", x: dx, y: dy, s: 3, season: "autumn" };
          if (r < 0.86) return { kind: "bush", x: dx, y: dy, s: 2, season: "autumn" };
          return { kind: "flowers", x: dx, y: dy, s: 2, season: "autumn" };
        }
        if (s === "spring") {
          if (dy > 1500 && r < 0.26) return { kind: "cypress", x: dx, y: dy, s: 2.5 };
          if (r < 0.44) return { kind: "round_tree", x: dx, y: dy, s: 3, season: "spring" };
          if (r < 0.62) return { kind: "pine", x: dx, y: dy, s: 3, season: "spring" };
          if (r < 0.78) return { kind: "bush", x: dx, y: dy, s: 2, season: "spring" };
          if (r < 0.92) return { kind: "flowers", x: dx, y: dy, s: 2, season: "spring" };
          return { kind: "flower_bed", x: dx, y: dy, s: 2, season: "spring" };
        }
        if (dy < 1120 && r < 0.44) return { kind: "pine", x: dx, y: dy, s: 3, season: "summer" };
        if (r < 0.36) return { kind: "round_tree", x: dx, y: dy, s: 3, season: "summer" };
        if (r < 0.56) return { kind: "birch", x: dx, y: dy, s: 3, season: "summer" };
        if (r < 0.74) return { kind: "bush", x: dx, y: dy, s: 2, season: "summer" };
        if (r < 0.90) return { kind: "flowers", x: dx, y: dy, s: 2, season: "summer" };
        return { kind: "log", x: dx, y: dy, s: 2, winter: false };
      };

      let attempts = 0;
      const target = 56;
      while (placed.length < target && attempts < 520) {
        attempts++;
        const dx = Math.round(z.x0 + rng() * (z.x1 - z.x0));
        const dy = Math.round(z.y0 + rng() * (z.y1 - z.y0));
        if (!canPlace(dx, dy, 60)) continue;
        const item = pickNature(dx, dy, seasonAt(dx, dy), rng());
        placed.push(item);
        decorItems.push(item);
      }
    });

    // 7. Честные твёрдые AABB-коллайдеры для ВСЕХ зданий (включая 3D-стену), пропов и береговых линий!
    const addObs = (x0, y0, x1, y1, kind) => {
      if (x1 - x0 < 6 || y1 - y0 < 5) return;
      obstacles.push({
        x0: Math.round(x0),
        y0: Math.round(y0),
        x1: Math.round(x1),
        y1: Math.round(y1),
        kind,
      });
    };

    spots.forEach((sp) => {
      if (sp.kind === "building" && !sp.isPavilion) {
        let wLeft = 140;
        let wRight = 176;
        let hBase = 84;
        if (sp.landmark === "zvezdny_camp") { wLeft = 150; wRight = 189; hBase = 84; }
        else if (sp.landmark === "distance_ny") { wLeft = 138; wRight = 174; hBase = 80; }
        else if (sp.landmark === "yoshkar_visit") { wLeft = 132; wRight = 168; hBase = 82; }
        else if (sp.landmark === "orlyonok_flag") { wLeft = 162; wRight = 198; hBase = 84; }
        else if (sp.landmark === "irkutsk_baikal") { wLeft = 138; wRight = 174; hBase = 80; }
        else if (sp.landmark === "moscow_trip") { wLeft = 156; wRight = 195; hBase = 84; }
        else if (sp.landmark === "yoshkar_home") { wLeft = 138; wRight = 174; hBase = 82; }
        addObs(sp.x - wLeft, sp.y - hBase, sp.x + wRight, sp.y, "building");
      } else if (sp.kind === "chest") {
        addObs(sp.x - 26, sp.y - 22, sp.x + 26, sp.y, "chest");
      } else if (sp.kind === "memory") {
        addObs(sp.x - 9, sp.y - 8, sp.x + 9, sp.y + 1, "photo_sign");
      } else if (sp.kind === "finale") {
        addObs(sp.x - 61, sp.y - 12, sp.x - 44, sp.y + 3, "gate_pillar");
        addObs(sp.x + 47, sp.y - 12, sp.x + 64, sp.y + 3, "gate_pillar");
      }
    });

    decorItems.forEach((it) => {
      const s = it.s || 2;
      const sc = Math.max(1, Math.round(s));
      if (it.kind === "brugge_house") {
        addObs(it.x - 18 * s, it.y - 18 * s, it.x + 26 * s, it.y, "brugge_house");
      } else if (it.kind === "siberian_house") {
        addObs(it.x - 24 * s, it.y - 18 * s, it.x + 33 * s, it.y, "siberian_house");
      } else if (it.kind === "moscow_city_tower") {
        addObs(it.x - 32 * sc, it.y - 28 * sc, it.x + 41 * sc, it.y, "moscow_city");
      } else if (it.kind === "kremlin_tower") {
        addObs(it.x - 34 * sc, it.y - 26 * sc, it.x + 35 * sc, it.y, "kremlin_tower");
      } else if (it.kind === "campfire") {
        addObs(it.x - 20, it.y - 14, it.x + 20, it.y + 10, "campfire");
      } else if (it.kind === "phone_booth") {
        addObs(it.x - 24, it.y - 22, it.x + 40, it.y, "phone_booth");
      } else if (it.kind === "city_sign") {
        addObs(it.x - 14, it.y - 8, it.x + 14, it.y + 1, "sign");
      } else if (it.kind === "telegraph_pole" || it.kind === "flagpole" || it.kind === "serge_post") {
        addObs(it.x - 8, it.y - 8, it.x + 8, it.y + 1, "pole");
      } else if (it.kind === "cypress") {
        addObs(it.x - 10, it.y - 10, it.x + 10, it.y + 1, "tree_trunk");
      } else if (it.kind === "house") {
        addObs(it.x - 22 * sc, it.y - 19 * sc, it.x + 32 * sc, it.y, "house");
      } else if (it.kind === "townhouse2") {
        addObs(it.x - 25 * sc, it.y - 23 * sc, it.x + 36 * sc, it.y, "townhouse2");
      } else if (it.kind === "kiosk") {
        addObs(it.x - 22 * sc, it.y - 20 * sc, it.x + 32 * sc, it.y, "kiosk");
      } else if (it.kind === "gazebo") {
        addObs(it.x - 19 * s, it.y - 14 * s, it.x + 19 * s, it.y, "gazebo");
      } else if (it.kind === "park_fountain") {
        addObs(it.x - 24 * s, it.y - 7 * s, it.x + 24 * s, it.y + 7 * s, "fountain");
      } else if (it.kind === "pergola") {
        addObs(it.x - 24 * s, it.y - 11 * s, it.x + 24 * s, it.y, "pergola");
      } else if (it.kind === "bench") {
        const bHalf = it.variant === "boulevard" ? 14 : 11;
        addObs(it.x - bHalf * s, it.y - 5 * s, it.x + bHalf * s, it.y, "bench");
      } else if (it.kind === "birch" || it.kind === "pine" || it.kind === "round_tree") {
        addObs(it.x - 11, it.y - 10, it.x + 11, it.y + 1, "tree_trunk");
      } else if (it.kind === "bush") {
        addObs(it.x - 13, it.y - 8, it.x + 13, it.y + 1, "bush");
      } else if (it.kind === "lamp") {
        addObs(it.x - 6, it.y - 6, it.x + 6, it.y + 1, "lamp");
      } else if (it.kind === "notice_board") {
        addObs(it.x - 17, it.y - 7, it.x + 17, it.y + 1, "sign");
      } else if (it.kind === "flower_bed") {
        addObs(it.x - 23, it.y - 10, it.x + 23, it.y + 1, "flower_bed");
      } else if (it.kind === "planter") {
        addObs(it.x - 5 * s, it.y - 5 * s, it.x + 5 * s, it.y + 1, "planter");
      } else if (it.kind === "snowman") {
        addObs(it.x - 13, it.y - 9, it.x + 13, it.y + 1, "snowman");
      } else if (it.kind === "rock") {
        addObs(it.x - 13, it.y - 7, it.x + 13, it.y + 1, "rock");
      } else if (it.kind === "log") {
        addObs(it.x - 21, it.y - 8, it.x + 21, it.y + 1, "log");
      }
    });

    // 7б. Сплошные береговые коллайдеры Чёрного моря, канала Брюгге и утёса Байкала
    for (let wx = 0; wx < 2380; wx += 48) {
      const sy = Math.round(blackSeaShoreY(wx + 24) - 4);
      if (sy < H) addObs(wx, sy, wx + 50, H, "sea");
    }
    for (let wx = BRUGGE_CANAL.x0; wx < BRUGGE_BRIDGE.x - BRUGGE_BRIDGE.halfW; wx += 36) {
      const x1 = Math.min(BRUGGE_BRIDGE.x - BRUGGE_BRIDGE.halfW, wx + 38);
      const cy = bruggeCanalY((wx + x1) * 0.5);
      addObs(wx, cy - BRUGGE_CANAL.halfH - 2, x1, cy + BRUGGE_CANAL.halfH + 2, "canal");
    }
    for (let wx = BRUGGE_BRIDGE.x + BRUGGE_BRIDGE.halfW; wx < BRUGGE_CANAL.x1; wx += 36) {
      const x1 = Math.min(BRUGGE_CANAL.x1, wx + 38);
      const cy = bruggeCanalY((wx + x1) * 0.5);
      addObs(wx, cy - BRUGGE_CANAL.halfH - 2, x1, cy + BRUGGE_CANAL.halfH + 2, "canal");
    }
    for (let wy = 110; wy < 960; wy += 36) {
      const bx = Math.round(baikalShoreX(wy + 18) - 6);
      if (bx < W) addObs(bx, wy, W, wy + 38, "baikal");
    }

    // 8. Живые интерактивные объекты мира (лавочки, костёр, телефонная будка, кофейни, беседки, фонтан)
    let wiSeq = 0;
    decorItems.forEach((it) => {
      wiSeq++;
      if (it.kind === "kiosk") {
        const kType = it.kioskKind || "coffee";
        const lm = kType === "bakery" ? "bakery_shop" : (kType === "flowers" ? "flower_shop" : "coffee_shop");
        const lbl = kType === "bakery" ? "Тёплая пекарня" : (kType === "flowers" ? "Цветочная лавка" : "Кофе с собой");
        const plc = kType === "bakery"
          ? "Свежие круассаны и чай вдвоём"
          : (kType === "flowers" ? "Букет нежных цветов для Таи" : "Горячий раф и какао в дорогу");
        spots.push({
          id: `b-pavilion-${wiSeq}`,
          kind: "building",
          isPavilion: true,
          landmark: lm,
          monthIdx: monthAt(it.x, it.y),
          label: lbl,
          place: plc,
          x: it.x,
          y: it.y,
          doorX: it.x - 42,
          doorY: it.y + 24,
          s: 0,
          actionText: "Зайти",
          radius: 74,
        });
      } else if (it.kind === "campfire") {
        spots.push({
          id: "wi-orlyonok-campfire",
          kind: "world_interact",
          interactKind: "gazebo",
          label: "Орлятский костёр",
          place: "Обняться у тёплого огня под шум Чёрного моря",
          x: it.x,
          y: it.y,
          doorX: it.x,
          doorY: it.y + 28,
          seatX: it.x,
          seatY: it.y + 20,
          actionText: "У костра",
          radius: 68,
        });
      } else if (it.kind === "phone_booth") {
        spots.push({
          id: "wi-winter-phone",
          kind: "world_interact",
          interactKind: "notice_board",
          label: "Звонок через 4 000 км",
          place: "Йошкар-Ола — Иркутск · Каждый день на связи",
          x: it.x,
          y: it.y,
          doorX: it.x,
          doorY: it.y + 22,
          seatX: it.x,
          seatY: it.y + 16,
          actionText: "Позвонить",
          radius: 62,
        });
      } else if (it.kind === "bench") {
        const isBaikal = Boolean(it.isBaikalBench);
        spots.push({
          id: isBaikal ? "story-baikal-bench" : `wi-bench-${wiSeq}`,
          kind: "world_interact",
          interactKind: "bench",
          label: isBaikal ? "Лавочка над Байкалом" : "Уютная лавочка",
          place: isBaikal ? "Обняться с видом на скалу Шаманка" : "Присесть вдвоём в обнимку",
          x: it.x,
          y: it.y,
          doorX: it.x,
          doorY: isBaikal ? (it.y - 24) : (it.y + 18),
          seatX: it.x,
          seatY: it.y + 2,
          actionText: "Присесть",
          radius: 62,
        });
      } else if (it.kind === "gazebo") {
        spots.push({
          id: `wi-gazebo-${wiSeq}`,
          kind: "world_interact",
          interactKind: "gazebo",
          label: "Уютная беседка",
          place: "Обняться под тёплым фонариком",
          x: it.x,
          y: it.y,
          doorX: it.x,
          doorY: it.y + 24,
          seatX: it.x,
          seatY: it.y - 2,
          actionText: "В беседку",
          radius: 68,
        });
      } else if (it.kind === "pergola") {
        spots.push({
          id: `wi-pergola-${wiSeq}`,
          kind: "world_interact",
          interactKind: "pergola",
          label: "Закатные качели",
          place: "Покачаться вдвоём на вечернем бульваре",
          x: it.x,
          y: it.y,
          doorX: it.x,
          doorY: it.y + 22,
          seatX: it.x,
          seatY: it.y + 1,
          actionText: "Покачаться",
          radius: 68,
        });
      } else if (it.kind === "park_fountain") {
        spots.push({
          id: `wi-fountain-${wiSeq}`,
          kind: "world_interact",
          interactKind: "fountain",
          label: "Фонтан на бульваре",
          place: "Загадать желание о наших новых путешествиях",
          x: it.x,
          y: it.y,
          doorX: it.x,
          doorY: it.y + 44,
          seatX: it.x,
          seatY: it.y + 38,
          actionText: "Желание",
          radius: 82,
        });
      } else if (it.kind === "snowman") {
        spots.push({
          id: `wi-snowman-${wiSeq}`,
          kind: "world_interact",
          interactKind: "snowman",
          label: "Зимний снеговик",
          place: "Поправить шарфик и поиграть в снежки",
          x: it.x,
          y: it.y,
          doorX: it.x,
          doorY: it.y + 18,
          seatX: it.x,
          seatY: it.y + 12,
          actionText: "Снежки",
          radius: 56,
        });
      } else if (it.kind === "notice_board") {
        spots.push({
          id: `wi-board-${wiSeq}`,
          kind: "world_interact",
          interactKind: "notice_board",
          label: "Путевая доска",
          place: "Памятные заметки нашего маршрута",
          x: it.x,
          y: it.y,
          doorX: it.x,
          doorY: it.y + 18,
          seatX: it.x,
          seatY: it.y + 14,
          actionText: "Читать",
          radius: 56,
        });
      }
    });

    initialized = true;
  }

  /* -------------------- Сезонные частицы (3 слоя параллакса) -------------------- */
  const WEATHER = Array.from({ length: 78 }, (_, i) => {
    const layer = i % 3;
    return {
      x: ((i * 173.3 + layer * 41.7) % 1000) / 1000,
      y: ((i * 97.7 + layer * 63.1) % 1000) / 1000,
      layer,
      variant: i % 4,
      speed: (0.028 + (i % 5) * 0.008) * (0.72 + layer * 0.34),
      drift: (i % 2 === 0 ? 1 : -1) * (0.010 + (i % 5) * 0.004) * (0.75 + layer * 0.3),
      spin: 2.2 + (i % 4) * 0.85,
      phase: i * 1.17,
    };
  });

  /* -------------------- Отрисовка всех объектов декора -------------------- */
  function drawDecorItem(pctx, it, t, story, calm) {
    const S = window.PixelSprites;
    switch (it.kind) {
      case "cypress": drawSouthernCypress(pctx, it.x, it.y, it.s, t, calm); return;
      case "campfire": drawOrlyonokCampfire(pctx, it.x, it.y, it.s, t); return;
      case "city_sign": drawCityDistanceSign(pctx, it.x, it.y, it.s, t); return;
      case "phone_booth": drawWinterPhoneBooth(pctx, it.x, it.y, it.s, t); return;
      case "telegraph_pole": drawTelegraphPole(pctx, it.x, it.y, it.s); return;
      case "brugge_house": drawBruggeGableHouse(pctx, it.x, it.y, it.s, it.variant); return;
      case "flagpole": drawCeremonialFlagpole(pctx, it.x, it.y, it.s, t, it.variant); return;
      case "siberian_house": drawSiberianWoodenHouse(pctx, it.x, it.y, it.s, it.variant); return;
      case "shamanka_rock": drawShamankaRock(pctx, it.x, it.y, it.s, t); return;
      case "serge_post": drawBaikalSergePost(pctx, it.x, it.y, it.s, t); return;
      case "moscow_city_tower": drawMoscowCityTowers(pctx, it.x, it.y, it.s, t); return;
      case "kremlin_tower": drawKremlinTower(pctx, it.x, it.y, it.s, t); return;
      case "pine":
      case "birch":
      case "round_tree":
        drawForestTree(pctx, it, t, calm);
        return;
      case "flower_bed":
        drawNanoFlowerBed(pctx, it);
        return;
      case "bench":
      case "boulevard_bench":
        drawNanoBench(pctx, it, t);
        return;
      case "lamp":
      case "l_lamp":
        drawNanoLamp(pctx, it, true, t, calm);
        return;
      default: break;
    }
    if (!S) return;
    switch (it.kind) {
      case "bush": S.drawBush(pctx, it.x, it.y, it.s, it.season); break;
      case "rock": S.drawRock(pctx, it.x, it.y, it.s, it.winter); break;
      case "snow_mound": S.drawSnowMound(pctx, it.x, it.y, it.s); break;
      case "flowers":
        drawUnifiedPropShadow(pctx, it.x, it.y, it.s, { kind: "oval", rx: 5, ry: 1, castY: 1, yBase: 0 });
        S.drawFlowers(pctx, it.x, it.y, it.s, it.season);
        break;
      case "log": S.drawLog(pctx, it.x, it.y, it.s, it.winter); break;
      case "park_fountain": S.drawParkFountain(pctx, it.x, it.y, it.s, t); break;
      case "pergola": S.drawPergola(pctx, it.x, it.y, it.s, t); break;
      case "snowman": S.drawSnowman(pctx, it.x, it.y, it.s); break;
      case "house": S.drawHouseSmall(pctx, it.x, it.y, it.s, it.roof, it.winter); break;
      case "townhouse2": if (S.drawTownhouse2F) S.drawTownhouse2F(pctx, it.x, it.y, it.s, it.style, it.winter); break;
      case "kiosk": if (S.drawKiosk) S.drawKiosk(pctx, it.x, it.y, it.s, it.kioskKind, t); break;
      case "gazebo": if (S.drawGazebo) S.drawGazebo(pctx, it.x, it.y, it.s, it.winter); break;
      case "planter": if (S.drawPlanterUrn) S.drawPlanterUrn(pctx, it.x, it.y, it.s, it.season); break;
      case "notice_board": if (S.drawNoticeBoard) S.drawNoticeBoard(pctx, it.x, it.y, it.s, it.winter); break;
      default: break;
    }
  }

  /* -------------------- Основной рендер открытого 2D-мира -------------------- */
  function draw(pctx, camX, camY, vw, vh, t, opts) {
    if (!initialized) buildSpotsAndDecor(window.LOVE_DATA);
    const o = opts || {};
    const S = window.PixelSprites;
    const WW = window.WorldWind;
    const snapCamX = Math.floor(camX / 2) * 2;
    const snapCamY = Math.floor(camY / 2) * 2;
    const isCalm = Boolean(o.calm || (quietWeather && quietWeather.matches));
    const rainLevel = typeof o.rainLevel === "number" ? o.rainLevel : 0;
    const weatherQuality = typeof o.quality === "number"
      ? o.quality
      : (typeof o.weatherStep === "number" ? o.weatherStep : 1);
    sceneWindTime = t || 0;
    sceneWindCalm = isCalm;

    pctx.save();
    const sx = (typeof o.scaleX === "number" && o.scaleX > 0) ? o.scaleX : 0.5;
    const sy = (typeof o.scaleY === "number" && o.scaleY > 0) ? o.scaleY : sx;
    pctx.setTransform(sx, 0, 0, sy, 0, 0);
    pctx.imageSmoothingEnabled = false;
    pctx.fillStyle = "#3c6b30";
    pctx.fillRect(0, 0, vw + 4, vh + 4);
    pctx.translate(-snapCamX, -snapCamY);

    // 1. Видимые 2D-чанки (640x640) без швов
    const cx0 = Math.max(0, Math.floor((snapCamX - 32) / CHUNK_SIZE));
    const cx1 = Math.min(CHUNKS_X - 1, Math.floor((snapCamX + vw + 32) / CHUNK_SIZE));
    const cy0 = Math.max(0, Math.floor((snapCamY - 32) / CHUNK_SIZE));
    const cy1 = Math.min(CHUNKS_Y - 1, Math.floor((snapCamY + vh + 32) / CHUNK_SIZE));
    pctx.save();
    pctx.setTransform(1, 0, 0, 1, 0, 0);
    pctx.imageSmoothingEnabled = false;
    for (let cy = cy0; cy <= cy1; cy++) {
      const dy0 = Math.round((cy * CHUNK_SIZE - snapCamY) * sy);
      const dy1 = Math.round(((cy + 1) * CHUNK_SIZE - snapCamY) * sy);
      for (let cx = cx0; cx <= cx1; cx++) {
        const chCanvas = getChunk(cx, cy);
        if (!chCanvas) continue;
        const dx0 = Math.round((cx * CHUNK_SIZE - snapCamX) * sx);
        const dx1 = Math.round(((cx + 1) * CHUNK_SIZE - snapCamX) * sx);
        const dw = cx === CHUNKS_X - 1 ? Math.round(chCanvas.width * 2 * sx) : (dx1 - dx0);
        const dh = cy === CHUNKS_Y - 1 ? Math.round(chCanvas.height * 2 * sy) : (dy1 - dy0);
        pctx.drawImage(chCanvas, dx0, dy0, Math.max(1, dw), Math.max(1, dh));
      }
    }
    pctx.restore();

    const padX = 280;
    const padY = 420;
    const minX = snapCamX - padX;
    const maxX = snapCamX + vw + padX;
    const minY = snapCamY - 180;
    const maxY = snapCamY + vh + padY;
    const renderList = [];
    const story = o.story || null;

    // 1а. Осенние лужи с кругами от дождя (слой земли до всех объектов!)
    if (WW && typeof WW.puddles === "function") {
      WW.puddles(pctx, snapCamX, snapCamY, vw, vh, t, rainLevel, seasonAt, isWaterAt, isCalm);
    }

    // 1б. Анимированные морские волны Чёрного моря («Орлёнок»), блики канала Брюгге и искры Байкала
    if (maxY > 2130 && minX < 2380) {
      const wxStart = Math.max(24, Math.floor(minX / 36) * 36);
      const wxEnd = Math.min(2350, maxX);
      for (let wx = wxStart; wx <= wxEnd; wx += 36) {
        const shore = blackSeaShoreY(wx);
        const surfOff = Math.round(Math.sin(t * 2.4 + wx * 0.025) * 5) * 2;
        pctx.fillStyle = "rgba(235, 252, 255, 0.85)";
        pctx.fillRect(wx - 10, Math.round((shore + 6 + surfOff * 0.5) / 2) * 2, 22, 2);
        const crestY = Math.round((shore + 38 + Math.sin(t * 1.9 + wx * 0.04) * 8) / 2) * 2;
        if (crestY < H - 8) {
          pctx.fillStyle = "rgba(162, 238, 255, 0.72)";
          pctx.fillRect(wx - 6, crestY, 16, 2);
        }
        const deepY = Math.round((shore + 86 + Math.cos(t * 1.6 + wx * 0.03) * 10) / 2) * 2;
        if (deepY < H - 8) {
          pctx.fillStyle = "rgba(118, 214, 245, 0.55)";
          pctx.fillRect(wx, deepY, 14, 2);
        }
      }
    }

    if (maxX > BRUGGE_CANAL.x0 && minX < BRUGGE_CANAL.x1 && minY < 450 && maxY > 330) {
      for (let wx = BRUGGE_CANAL.x0 + 24; wx < BRUGGE_CANAL.x1 - 24; wx += 44) {
        if (Math.abs(wx - BRUGGE_BRIDGE.x) < BRUGGE_BRIDGE.halfW + 8) continue;
        const cy = bruggeCanalY(wx);
        const drift = Math.round(Math.sin(t * 2.0 + wx * 0.05) * 4) * 2;
        pctx.fillStyle = "rgba(196, 242, 255, 0.74)";
        pctx.fillRect(wx + drift, Math.round((cy - 8) / 2) * 2, 12, 2);
        pctx.fillStyle = "rgba(242, 186, 142, 0.42)";
        pctx.fillRect(wx - drift, Math.round((cy + 10) / 2) * 2, 10, 2);
      }
    }

    if (maxX > 3360 && minY < 960) {
      for (let wy = 180; wy <= 880; wy += 42) {
        if (wy < minY || wy > maxY) continue;
        const bx = baikalShoreX(wy);
        const waveX = Math.round((bx + 24 + Math.sin(t * 2.3 + wy * 0.04) * 8) / 2) * 2;
        pctx.fillStyle = "rgba(220, 252, 255, 0.84)";
        pctx.fillRect(waveX, wy, 12, 2);
        if (bx + 120 < W - 24) {
          pctx.fillStyle = "rgba(170, 244, 255, 0.68)";
          pctx.fillRect(waveX + 96, wy + 14, 16, 2);
        }
      }
    }

    // 1в. Живая лесная опушка по сухопутным границам карты (качается от WorldWind и честно Y-сортируется)
    for (let i = 0; i < forestEdge.length; i++) {
      const tree = forestEdge[i];
      if (tree.x < snapCamX - 100 || tree.x > snapCamX + vw + 100
          || tree.y < snapCamY - 38 || tree.y > snapCamY + vh + 186) continue;
      renderList.push({
        x: tree.x,
        y: tree.y + 1,
        draw: (c) => drawForestTree(c, tree, t, isCalm),
      });
    }

    // 2. Объёмные пропы и региональная архитектура с честной Y-сортировкой
    for (let i = 0; i < decorItems.length; i++) {
      const it = decorItems[i];
      if (it.x < minX || it.x > maxX || it.y < minY || it.y > maxY) continue;
      if (it.kind === "lamp") {
        drawStreetLightPool(pctx, it);
      }
      let sortY = it.y;
      if (it.kind === "park_fountain") sortY = it.y + Math.round(7 * (it.s || 2.1));
      else if (it.kind === "birch" || it.kind === "pine" || it.kind === "round_tree" || it.kind === "cypress") sortY = it.y + 1;
      renderList.push({ x: it.x, y: sortY, draw: (c) => drawDecorItem(c, it, t, story, isCalm) });
    }

    // 3 светящихся зимних письма на дороге расстояний (пока не собраны)
    if (storyPoints.letters.length) {
      const pickedFlowers = (story && Array.isArray(story.flowers)) ? story.flowers : [];
      const pickedLetters = (story && Array.isArray(story.letters)) ? story.letters : [];
      storyPoints.letters.forEach((lt) => {
        if (lt.x < minX || lt.x > maxX || lt.y < minY || lt.y > maxY) return;
        if (pickedFlowers.includes(lt.id) || pickedLetters.includes(lt.id) || pickedLetters.includes(lt.letterId)) return;
        renderList.push({
          x: lt.x,
          y: lt.y,
          draw: (c) => drawGlowingLetter(c, lt.x, lt.y, 2.3, t, lt.colorIdx),
        });
      });
    }

    // 3. Золотой маячок выбранной цели на карте
    if (o.waypoint && typeof o.waypoint.x === "number" && typeof o.waypoint.y === "number") {
      const wp = o.waypoint;
      const pulse = 1 + Math.round(Math.sin(t * 6) * 2);
      pctx.fillStyle = "rgba(255, 224, 102, 0.35)";
      pctx.fillRect(Math.round(wp.x / 2) * 2 - 14 - pulse, Math.round(wp.y / 2) * 2 - 8, 28 + pulse * 2, 16);
      pctx.fillStyle = "#ffe066";
      pctx.fillRect(Math.round(wp.x / 2) * 2 - 8, Math.round(wp.y / 2) * 2 - 4, 16, 8);
    }

    // 4. Споты (сундуки глав, 7 сюжетных зданий, полароиды, дневник, финальные ворота)
    const opened = o.openedChests || new Set();
    const customLandmarks = new Set([
      "zvezdny_camp", "distance_ny", "yoshkar_visit",
      "orlyonok_flag", "irkutsk_baikal", "moscow_trip", "yoshkar_home",
    ]);

    for (let i = 0; i < spots.length; i++) {
      const sp = spots[i];
      if (sp.x < minX || sp.x > maxX || sp.y < minY || sp.y > maxY) continue;
      if (sp.kind === "chest") {
        const isOpen = opened.has(sp.monthIdx);
        const isNext = o.nearSpotId === sp.id;
        renderList.push({
          x: sp.x,
          y: sp.y,
          draw: (c) => drawNanoChest(c, sp, isOpen, isNext || !isOpen, t, isCalm || weatherQuality >= 4),
        });
      } else if (sp.kind === "building") {
        const bSeason = seasonAt(sp.x, sp.y);
        const doorAnim = (o.openDoor && o.openDoor.id === sp.id) ? o.openDoor.progress : 0;
        if (sp.isPavilion) {
          if (doorAnim > 0.02) {
            renderList.push({
              x: sp.x,
              y: sp.y + 0.1,
              draw: (c) => drawStoryOpenDoor(c, sp.landmark, sp.x, sp.y, 3, doorAnim),
            });
          }
        } else {
          renderList.push({
            x: sp.x,
            y: sp.y,
            draw: (c) => {
              if (customLandmarks.has(sp.landmark)) {
                drawStoryLandmark(c, sp.landmark, sp.x, sp.y, 3, t, bSeason);
              } else if (S && S.drawLandmark) {
                S.drawLandmark(c, sp.landmark, sp.x, sp.y, 3, t, bSeason);
              }
              if (doorAnim > 0.02) {
                drawStoryOpenDoor(c, sp.landmark, sp.x, sp.y, 3, doorAnim);
              }
            },
          });
        }
      } else if (sp.kind === "memory") {
        const img = getThumbImage(sp.thumbSrc);
        renderList.push({
          x: sp.x,
          y: sp.y,
          draw: (c) => drawNanoPhotoEasel(c, sp, img),
        });
      } else if (sp.kind === "story" && sp.storyId === "diary" && !(story && story.diaryFound)) {
        renderList.push({
          x: sp.x,
          y: sp.y,
          draw: (c) => {
            if (S && S.drawDiaryPickup) {
              S.drawDiaryPickup(c, sp.x, sp.y, 2.4, t);
            } else {
              const bob = Math.round(Math.sin(t * 5) * 3);
              c.fillStyle = "#3d1c24";
              c.fillRect(sp.x - 10, sp.y - 16 + bob, 20, 16);
              c.fillStyle = "#c94a63";
              c.fillRect(sp.x - 8, sp.y - 14 + bob, 16, 12);
              c.fillStyle = "#ffe066";
              c.fillRect(sp.x - 2, sp.y - 10 + bob, 4, 4);
            }
          },
        });
      } else if (sp.kind === "finale") {
        renderList.push({
          x: sp.x,
          y: sp.y,
          draw: (c) => S && S.drawHeartGate && S.drawHeartGate(c, sp.x, sp.y, 3, t),
        });
      }
    }

    if (Array.isArray(o.actors)) {
      o.actors.forEach((act) => renderList.push(act));
    }

    // 5. Живые прохожие и друзья в 7 регионах путешествия (0 жёстких коллайдеров)
    if (!o.hideNpcs && S && S.drawNpcCharacter && worldNpcs.length) {
      const nMinX = snapCamX - 72;
      const nMaxX = snapCamX + vw + 72;
      const nMinY = snapCamY - 72;
      const nMaxY = snapCamY + vh + 96;
      for (let i = 0; i < worldNpcs.length; i++) {
        const n = worldNpcs[i];
        const nx = n.cx + n.dodgeX;
        const ny = n.cy + n.dodgeY;
        if (nx < nMinX || nx > nMaxX || ny < nMinY || ny > nMaxY) continue;
        const mode = n.mode || n.homeSeason || seasonAt(nx, ny);
        const drawDir = n.facingOverride || n.dir || "down";
        const bx = 2 * Math.round(nx / 2);
        const by = 2 * Math.round(ny / 2);
        renderList.push({
          x: nx,
          y: Math.round(ny),
          draw: (c) => {
            S.drawNpcCharacter(c, n.preset, bx, by, 2, n.frame, mode, drawDir);
            if (n.bubble && Math.sin(t * 1.05 + i * 1.7) > 0.38 && S.drawNpcBubble) {
              S.drawNpcBubble(c, bx, by - 54, n.bubble, t + i * 0.4);
            }
          },
        });
      }
    }

    renderList.sort((a, b) => a.y - b.y);
    for (let i = 0; i < renderList.length; i++) {
      renderList[i].draw(pctx);
    }

    // 6. Порывы ветра, весенне-летние птицы и капли осеннего дождя в мировых координатах (WorldWind)
    if (WW) {
      if (typeof WW.draw === "function") {
        WW.draw(pctx, snapCamX, snapCamY, vw, vh, t, seasonAt, isCalm || weatherQuality >= 4);
      }
      if (typeof WW.birds === "function") {
        WW.birds(pctx, snapCamX, snapCamY, vw, vh, t, seasonAt, isCalm);
      }
      if (typeof WW.drops === "function") {
        WW.drops(pctx, snapCamX, snapCamY, vw, vh, t, rainLevel, seasonAt, weatherQuality, isCalm);
      }
    }

    pctx.restore();
  }

  /* -------------------- Подписи 1:1 (CrispText), 8-направленный компас и погода -------------------- */
  const COMPASS_CARD_E = [
    "......OO.....",
    "......OGO....",
    "......OGGO...",
    ".OOOOOOGGGO..",
    ".OGGGGGGGGGO.",
    ".OGGGGGGGGGGO",
    ".OGGGGGGGGGO.",
    ".OOOOOOGGGO..",
    "......OGGO...",
    "......OGO....",
    "......OO.....",
  ];
  const COMPASS_DIAG_SE = [
    ".OOO........",
    "OOGO........",
    "OGGGO.......",
    "OOGGGO..OOOO",
    ".OOGGGOOGGGO",
    "..OOGGGOGGGO",
    "...OOGGGGGGO",
    "....OOGGGGGO",
    "...OGGGGGGGO",
    "...OGGGGGGGO",
    "...OGGGGGGGO",
    "...OOOOOOOOO",
  ];
  const TARGET_ARROW_DOWN = [
    "...OOOOOO...",
    "...OHHHGO...",
    "...OHGGGO...",
    ".OOOHGGGOOO.",
    "OHHHGGGGGHGO",
    ".OGGGGGGGGO.",
    "..OGGGGGGO..",
    "...OGGGGO...",
    "....OGGO....",
    ".....OO.....",
  ];
  const COMPASS_DIR8_VEC = [
    [1, 0], [1, 1], [0, 1], [-1, 1],
    [-1, 0], [-1, -1], [0, -1], [1, -1],
  ];

  function drawCompassArrow8(ctx, cx, cy, dir8) {
    const u = 2;
    const d = ((dir8 % 8) + 8) % 8;
    const isDiag = (d & 1) === 1;
    let gh = 0;
    let gw = 0;
    let sample = null;
    if (!isDiag) {
      const bh = COMPASS_CARD_E.length;
      const bw = COMPASS_CARD_E[0].length;
      if (d === 0) {
        gw = bw; gh = bh;
        sample = (x, y) => COMPASS_CARD_E[y][x];
      } else if (d === 4) {
        gw = bw; gh = bh;
        sample = (x, y) => COMPASS_CARD_E[y][bw - 1 - x];
      } else if (d === 2) {
        gw = bh; gh = bw;
        sample = (x, y) => COMPASS_CARD_E[bh - 1 - x][y];
      } else {
        gw = bh; gh = bw;
        sample = (x, y) => COMPASS_CARD_E[x][bw - 1 - y];
      }
    } else {
      const bs = COMPASS_DIAG_SE.length;
      gw = bs; gh = bs;
      if (d === 1) sample = (x, y) => COMPASS_DIAG_SE[y][x];
      else if (d === 3) sample = (x, y) => COMPASS_DIAG_SE[y][bs - 1 - x];
      else if (d === 5) sample = (x, y) => COMPASS_DIAG_SE[bs - 1 - y][bs - 1 - x];
      else sample = (x, y) => COMPASS_DIAG_SE[bs - 1 - y][x];
    }
    const ox = Math.round((cx - (gw * u) * 0.5) / u) * u;
    const oy = Math.round((cy - (gh * u) * 0.5) / u) * u;
    for (let y = 0; y < gh; y++) {
      for (let x = 0; x < gw; x++) {
        const ch = sample(x, y);
        if (ch === ".") continue;
        if (ch === "O") {
          ctx.fillStyle = "#261a14";
        } else {
          const topCh = y > 0 ? sample(x, y - 1) : ".";
          const leftCh = x > 0 ? sample(x - 1, y) : ".";
          ctx.fillStyle = (topCh === "O" || leftCh === "O") ? "#fff7c2" : "#ffe066";
        }
        ctx.fillRect(ox + x * u, oy + y * u, u, u);
      }
    }
  }

  function drawTargetDownArrow(ctx, cx, bottomY) {
    const u = 2;
    const gh = TARGET_ARROW_DOWN.length;
    const gw = TARGET_ARROW_DOWN[0].length;
    const ox = Math.round((cx - (gw * u) * 0.5) / u) * u;
    const oy = Math.round((bottomY - gh * u) / u) * u;
    for (let y = 0; y < gh; y++) {
      const row = TARGET_ARROW_DOWN[y];
      for (let x = 0; x < gw; x++) {
        const ch = row[x];
        if (ch === ".") continue;
        ctx.fillStyle = ch === "O" ? "#261a14" : (ch === "H" ? "#fff7c2" : "#ffe066");
        ctx.fillRect(ox + x * u, oy + y * u, u, u);
      }
    }
  }

  function drawOverlay(ctx, camX, camY, vw, vh, t, opts) {
    if (!initialized) buildSpotsAndDecor(window.LOVE_DATA);
    const o = opts || {};
    const CT = (!o.skipCrispText && window.CrispText) ? window.CrispText : null;
    const story = o.story || null;
    const snapCamX = Math.floor(camX / 2) * 2;
    const snapCamY = Math.floor(camY / 2) * 2;
    const isCalm = Boolean(o.calm || (quietWeather && quietWeather.matches));
    const weatherStep = Math.max(1, typeof o.quality === "number" ? o.quality : ((o && o.weatherStep) || 1));
    const minX = snapCamX - 220;
    const maxX = snapCamX + vw + 220;
    const minY = snapCamY - 140;
    const maxY = snapCamY + vh + 420;

    // Чистая одиночная подпись строго внутри видимого экрана (без обрезки у краёв и без перекрытия передним зданием!)
    const putLabel = (wx, wy, text, color, size, ownerDepthY) => {
      if (!CT || !text) return;
      const marginX = Math.max(48, Math.min(126, text.length * 4 + 16));
      if (wx < snapCamX + marginX || wx > snapCamX + vw - marginX
          || wy < snapCamY + 26 || wy > snapCamY + vh - 34) {
        return;
      }
      if (typeof ownerDepthY === "number" && isNameOccluded(wx, wy, ownerDepthY)) {
        return;
      }
      CT.label(wx, wy, text, { color: color || "#ffffff", size: size || 12, outline: "#261a14" });
    };

    for (let i = 0; i < decorItems.length; i++) {
      const it = decorItems[i];
      if (it.x < minX || it.x > maxX || it.y < minY || it.y > maxY) continue;
      if (it.kind === "city_sign") {
        putLabel(it.x, it.y - 66, it.text, "#ffe89e", 12, it.y);
      } else if (it.kind === "campfire") {
        putLabel(it.x, it.y + 28, "Орлятский круг", "#ffd89b", 12, it.y + 12);
      } else if (it.kind === "phone_booth") {
        putLabel(it.x + 4, it.y - 74, "Связь сквозь города", "#dff2ff", 12, it.y);
      } else if (it.kind === "brugge_house" && it.variant === 2) {
        putLabel(it.x, it.y - 148, "Набережная Брюгге", "#fff0cf", 12, it.y);
      } else if (it.kind === "shamanka_rock") {
        putLabel(it.x, it.y - 112, "Скала Шаманка · Байкал", "#c7f8ff", 12, it.y);
      } else if (it.kind === "moscow_city_tower") {
        putLabel(it.x, it.y - 252, "Москва-Сити", "#bfefff", 12, it.y);
      } else if (it.kind === "kremlin_tower") {
        putLabel(it.x, it.y - 252, "Красная площадь", "#ffd7a8", 12, it.y);
      } else if (it.kind === "park_fountain") {
        putLabel(it.x, it.y + 42, "Закатный бульвар Йошкар-Олы", "#fff0c7", 12, it.y + 16);
      } else if (it.kind === "kiosk") {
        const kLbl = it.kioskKind === "flowers" ? "Цветы" : (it.kioskKind === "bakery" ? "Пекарня" : "Кофе с собой");
        putLabel(it.x, it.y - 126, kLbl, "#fff1c7", 12, it.y);
      }
    }

    for (let i = 0; i < spots.length; i++) {
      const sp = spots[i];
      if (sp.x < minX || sp.x > maxX || sp.y < minY || sp.y > maxY) continue;
      const isNear = o.nearSpotId === sp.id;
      if (isNear && (sp.kind === "chest" || sp.kind === "story" || sp.kind === "finale")) continue;
      if (sp.kind === "chest") {
        putLabel(sp.x, sp.y + 22, sp.label, isNear ? "#ffe066" : "#f5f4f0", 12, sp.y + 4);
      } else if (sp.kind === "building" && !sp.isPavilion) {
        let topOff = 212;
        if (sp.landmark === "yoshkar_visit") topOff = 230;
        else if (sp.landmark === "orlyonok_flag") topOff = 228;
        else if (sp.landmark === "distance_ny") topOff = 216;
        else if (sp.landmark === "irkutsk_baikal") topOff = 198;
        else if (sp.landmark === "moscow_trip") topOff = 210;
        else if (sp.landmark === "yoshkar_home") topOff = 204;
        const by = Math.round(sp.y - topOff);
        // Никаких тяжёлых прямоугольников CT.box и липких обрезанных краёв!
        putLabel(sp.x, by, sp.label, isNear ? "#ffe066" : "#fff5db", 12, sp.y);
      } else if (sp.kind === "story" && sp.storyId === "diary" && !(story && story.diaryFound)) {
        putLabel(sp.x, sp.y - 34, sp.label, "#ffe066", 12, sp.y);
      } else if (sp.kind === "finale") {
        putLabel(sp.x, sp.y + 28, sp.label, "#ffe066", 12, sp.y + 6);
      }
    }

    // 8-направленный пиксельный компас к текущей цели маршрута
    if (o.waypoint && typeof o.waypoint.x === "number" && typeof o.waypoint.y === "number") {
      const wx = o.waypoint.x;
      const wy = o.waypoint.y;
      const sx = wx - snapCamX;
      const sy = wy - snapCamY;
      if (sx < 36 || sx > vw - 36 || sy < 48 || sy > vh - 56) {
        const ang = Math.atan2(sy - vh / 2, sx - vw / 2);
        const rx = vw / 2 - 64;
        const ry = vh / 2 - 86;
        const scale = Math.min(rx / Math.max(0.001, Math.abs(Math.cos(ang))), ry / Math.max(0.001, Math.abs(Math.sin(ang))));
        const ax = Math.round((vw / 2 + Math.cos(ang) * scale) / 2) * 2;
        const ay = Math.round((vh / 2 + Math.sin(ang) * scale) / 2) * 2;
        const dir8 = ((Math.round(ang / (Math.PI / 4)) % 8) + 8) % 8;
        const bob = Math.round(Math.sin(t * 6.2)) * 2;
        const bx = ax + COMPASS_DIR8_VEC[dir8][0] * bob;
        const by = ay + COMPASS_DIR8_VEC[dir8][1] * bob;
        drawCompassArrow8(ctx, bx, by, dir8);
        if (CT && o.waypoint.label) {
          const distM = Math.round(Math.hypot(wx - (snapCamX + vw / 2), wy - (snapCamY + vh / 2)) / 10);
          CT.label(snapCamX + ax, snapCamY + ay + 22, `${o.waypoint.label} (${distM}м)`, { color: "#ffe066", size: 12, outline: "#261a14" });
        }
      } else {
        const tx = Math.round(sx / 2) * 2;
        const bobY = Math.round(Math.sin(t * 6.4) * 2) * 2;
        const ty = Math.round((wy - 36 - snapCamY) / 2) * 2 + bobY;
        drawTargetDownArrow(ctx, tx, ty);
      }
    }

    // Атмосферные сезонные частицы по текущему региону камеры (в осени листья падают с крон через WorldWind!)
    if (isCalm) return;
    const curSeason = seasonAt(snapCamX + vw / 2, snapCamY + vh / 2);
    if (curSeason === "autumn") return;
    const camPar = 0.00024;
    WEATHER.forEach((p, wIdx) => {
      if (weatherStep > 1 && (wIdx % weatherStep !== 0)) return;
      const closeSnow = curSeason === "winter" && p.layer === 2;
      if (closeSnow && Math.floor(wIdx / 3) % 4 !== 0) return;
      const fall = closeSnow ? p.speed * 0.58 : p.speed;
      const parScale = 0.45 + p.layer * 0.35;
      const swayAmp = curSeason === "spring" ? 0.022 : 0.015;
      const camShiftX = -(snapCamX * camPar * parScale);
      const camShiftY = -(snapCamY * camPar * parScale);
      const fx = ((((p.x + camShiftX + t * p.drift + Math.sin(t * (1.15 + p.layer * 0.25) + p.phase) * swayAmp) % 1) + 1) % 1);
      const fy = curSeason === "summer"
        ? ((((p.y + camShiftY - t * p.speed * 0.36 + Math.cos(t * 1.35 + p.phase) * 0.024) % 1) + 1) % 1)
        : ((((p.y + camShiftY + t * fall) % 1) + 1) % 1);
      const sx = Math.round((fx * vw) / 2) * 2;
      const sy = Math.round((fy * vh) / 2) * 2;
      const spinFrame = Math.floor(t * p.spin + p.phase) & 3;

      if (curSeason === "winter") {
        if (p.layer === 0) {
          ctx.fillStyle = "rgba(216, 232, 252, 0.54)";
          ctx.fillRect(sx, sy, 2, 2);
        } else if (p.layer === 1) {
          ctx.fillStyle = "rgba(235, 245, 255, 0.80)";
          ctx.fillRect(sx, sy, 3, 2);
          ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
          ctx.fillRect(sx, sy, 2, 2);
        } else {
          ctx.fillStyle = "rgba(206, 228, 255, 0.78)";
          ctx.fillRect(sx - 2, sy, 6, 2);
          ctx.fillRect(sx, sy - 2, 2, 6);
          ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
          ctx.fillRect(sx, sy, 2, 2);
        }
      } else if (curSeason === "spring") {
        ctx.fillStyle = p.variant % 2 === 0 ? "rgba(255, 168, 198, 0.88)" : "rgba(255, 196, 216, 0.86)";
        ctx.fillRect(sx, sy, spinFrame % 2 ? 4 : 3, 2);
        ctx.fillStyle = "rgba(255, 246, 250, 0.92)";
        ctx.fillRect(sx + 1, sy - 1, 2, 1);
      } else if (curSeason === "summer") {
        if (p.variant < 2) {
          const pulse = 0.5 + 0.5 * Math.sin(t * 2.9 + p.phase);
          const glow = pulse * pulse;
          if (glow > 0.14) {
            ctx.fillStyle = `rgba(255, 232, 110, ${(glow * 0.34).toFixed(2)})`;
            ctx.fillRect(sx - 2, sy, 6, 2);
            ctx.fillRect(sx, sy - 2, 2, 6);
            ctx.fillStyle = `rgba(255, 244, 156, ${(0.35 + glow * 0.6).toFixed(2)})`;
            ctx.fillRect(sx, sy, 2, 2);
          }
        } else {
          const moteA = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(t * 1.9 + p.phase));
          ctx.fillStyle = `rgba(255, 246, 196, ${moteA.toFixed(2)})`;
          ctx.fillRect(sx, sy, 2, 2);
        }
      }
    });
  }

  /* -------------------- Пиксельная мини-карта всех 7 регионов -------------------- */
  function buildMinimapBase(mw, mh) {
    const c = document.createElement("canvas");
    c.width = mw;
    c.height = mh;
    const mctx = c.getContext("2d");
    mctx.imageSmoothingEnabled = false;
    const seasonCol = {
      winter: "#dce8f7",
      spring: "#a6db63",
      summer: "#468f33",
      autumn: "#d99b43",
    };
    const step = 2;
    for (let y = 0; y < mh; y += step) {
      const wy = ((y + 1) / mh) * H;
      for (let x = 0; x < mw; x += step) {
        const wx = ((x + 1) / mw) * W;
        const rt = roadTypeAt(wx, wy);
        const wi = waterInfoAt(wx, wy);
        if (rt === "bridge") {
          mctx.fillStyle = "#c97b5f";
        } else if (rt === "plaza") {
          mctx.fillStyle = "#f2c94c";
        } else if (rt === "blvd" || rt === "blvd_curb") {
          mctx.fillStyle = "#e08d63";
        } else if (rt === "avenue") {
          mctx.fillStyle = "rgba(245, 238, 220, 0.92)";
        } else if (rt === "side") {
          mctx.fillStyle = "rgba(232, 220, 194, 0.72)";
        } else if (wi) {
          mctx.fillStyle = wi.kind === "baikal" ? "#3cc2de" : "#2b8ab3";
        } else if (wx <= 2400 && wy > blackSeaShoreY(wx) - 56) {
          mctx.fillStyle = "#ebd09c";
        } else if (wx > baikalShoreX(wy) - 92 && wy >= 220 && wy <= 880) {
          mctx.fillStyle = "#d9c6a0";
        } else {
          mctx.fillStyle = seasonCol[seasonAt(wx, wy)] || "#468f33";
        }
        mctx.fillRect(x, y, step, step);
      }
    }
    return c;
  }

  function drawMinimap(ctx, mw, mh, info) {
    if (!initialized) buildSpotsAndDecor(window.LOVE_DATA);
    const sx = mw / W;
    const sy = mh / H;
    ctx.imageSmoothingEnabled = false;
    if (!minimapBaseCanvas || minimapBaseCanvas.width !== mw || minimapBaseCanvas.height !== mh) {
      minimapBaseCanvas = buildMinimapBase(mw, mh);
    }
    ctx.drawImage(minimapBaseCanvas, 0, 0);

    const opened = (info && info.opened) || new Set();
    spots.forEach((sp) => {
      const mx = Math.round(sp.x * sx);
      const my = Math.round(sp.y * sy);
      if (sp.kind === "building" && !sp.isPavilion) {
        ctx.fillStyle = "#261a14";
        ctx.fillRect(mx - 4, my - 4, 8, 8);
        ctx.fillStyle = "#ff9b42";
        ctx.fillRect(mx - 3, my - 3, 6, 6);
      } else if (sp.kind === "chest") {
        ctx.fillStyle = opened.has(sp.monthIdx) ? "#63d471" : "#ffe066";
        ctx.fillRect(mx - 2, my - 2, 4, 4);
      } else if (sp.kind === "finale") {
        ctx.fillStyle = "#261a14";
        ctx.fillRect(mx - 4, my - 4, 8, 8);
        ctx.fillStyle = "#ff4d6d";
        ctx.fillRect(mx - 3, my - 3, 6, 6);
      } else if (sp.kind === "story" && sp.storyId === "diary" && info && info.diaryPending) {
        ctx.fillStyle = "#261a14";
        ctx.fillRect(mx - 4, my - 4, 8, 8);
        ctx.fillStyle = "#ffe066";
        ctx.fillRect(mx - 3, my - 3, 6, 6);
      }
    });

    // Припаркованная Lamborghini
    if (info && info.carPos && !info.driving) {
      const cx = Math.round(info.carPos.x * sx);
      const cy = Math.round(info.carPos.y * sy);
      ctx.fillStyle = "#1a1420";
      ctx.fillRect(cx - 3, cy - 3, 6, 6);
      ctx.fillStyle = "#f2b838";
      ctx.fillRect(cx - 2, cy - 2, 4, 4);
    }

    if (info && info.waypoint) {
      const gx = Math.round(info.waypoint.x * sx);
      const gy = Math.round(info.waypoint.y * sy);
      ctx.fillStyle = "#261a14";
      ctx.fillRect(gx - 4, gy - 4, 8, 8);
      ctx.fillStyle = "#ffe066";
      ctx.fillRect(gx - 3, gy - 3, 6, 6);
    }

    if (info && typeof info.px === "number") {
      const px = Math.round(info.px * sx);
      const py = Math.round(info.py * sy);
      ctx.fillStyle = "#1a1420";
      ctx.fillRect(px - 4, py - 4, 8, 8);
      ctx.fillStyle = "#ff4d6d";
      ctx.fillRect(px - 3, py - 3, 6, 6);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(px - 1, py - 1, 2, 2);
    }
  }

  /* -------------------- Живые жители и друзья 7 регионов (19 уникальных NPC) -------------------- */
  let worldNpcs = [];
  const NPC_WALK_CYCLE = [1, 0, 2, 0];

  function buildWorldNpcs() {
    const specs = [
      // Регион 1: ВДЦ «Орлёнок» · лагерь «Звёздный» (1 ноября 2024, 3 NPC)
      {
        id: "or1", name: "Алина", preset: "alina", mode: "autumn",
        pts: [[720, southRoadY(720) + 52], [1040, southRoadY(1040) + 52]], speed: 28,
        quotes: [
          "Первого ноября в «Звёздном» такой тёплый морской вечер — самые судьбоносные встречи начинаются именно здесь!",
          "Чёрное море в «Орлёнке» шумит так мягко, что хочется запомнить эту смену навсегда.",
          "Когда ветер с моря качает кипарисы, кажется, будто сам «Орлёнок» улыбается вам.",
        ],
      },
      {
        id: "or2", name: "Саша", preset: "sasha", mode: "autumn",
        x: 505, y: 1938, dir: "left", bubble: "music",
        quotes: [
          "В орлятском кругу у костра песни под гитару слышно до самого прибоя!",
          "Присаживайтесь погреться к огню — искры сегодня летят прямо к созвездиям.",
          "Лучшие воспоминания из «Звёздного» всегда пахнут морем и дымком вечернего костра.",
        ],
      },
      {
        id: "or3", name: "Оля", preset: "olya", mode: "autumn",
        x: 965, y: 1956, dir: "left", bubble: "chat",
        quotes: [
          "Какая вы светлая пара! Пусть ваша орлятская искра горит через любые города.",
          "У корпуса «Звёздный» вечерами так уютно светятся панорамные окна.",
          "Если пойдёте по западной дороге на север, окажетесь на снежной трассе расстояний!",
        ],
      },

      // Регион 2: Йошкар-Ола ↔ Иркутск · Год на расстоянии и 30 декабря 2025 (3 NPC)
      {
        id: "ds1", name: "Бабушка Галина", preset: "babushka", mode: "winter",
        pts: [[510, northRoadY(510) - 48], [760, northRoadY(760) - 48]], speed: 24,
        quotes: [
          "Четыре тысячи километров от Йошкар-Олы до Иркутска — не преграда, когда два сердца на связи!",
          "Снежок сегодня пушистый, но ваши тёплые письма согревают всю эту зимнюю дорогу.",
          "Берегите друг друга, родные — такую верность через всю страну редко встретишь.",
        ],
      },
      {
        id: "ds2", name: "Егор", preset: "egor", mode: "winter",
        pts: [[980, northRoadY(980) + 48], [1260, northRoadY(1260) + 48]], speed: 32,
        quotes: [
          "Пять часов разницы между Йошкар-Олой и Иркутском, а вы всё равно засыпали с сообщениями друг другу!",
          "Вон там у дороги стоит тёплая телефонная будка — оттуда будто слышен ваш ночной смех.",
          "Целый год расстояния сделал вашу встречу ещё драгоценнее.",
        ],
      },
      {
        id: "ds3", name: "Соня", preset: "sonya", mode: "winter",
        x: 805, y: 598, dir: "right", bubble: "heart",
        quotes: [
          "В предновогоднюю ночь тридцатого декабря сбываются самые заветные признания!",
          "Гирлянды на этом домике горят специально ради того самого момента «Мы вместе!».",
          "Загляните вдоль трассы — на снегу светятся три тёплых конверта сквозь километры.",
        ],
      },

      // Регион 3: Встреча в Йошкар-Оле · Набережная Брюгге (3 NPC)
      {
        id: "yo1", name: "Катя", preset: "katya", mode: "spring",
        pts: [[1640, 336], [2080, 336]], speed: 30,
        quotes: [
          "Набережная Брюгге сегодня как из сказки — добро пожаловать в Йошкар-Олу!",
          "Разноцветные пряничные домики так красиво отражаются в воде канала Малой Кокшаги.",
          "Весной прогулка по каменному мостику Брюгге вдвоём — настоящее маленькое чудо.",
        ],
      },
      {
        id: "yo2", name: "Илья", preset: "ilya", mode: "spring",
        x: 2075, y: 636, dir: "right", bubble: "chat",
        quotes: [
          "Из кофейни на Набережной Брюгге пахнет свежим рафом и тёплой выпечкой!",
          "Самое уютное место в Йошкар-Оле, чтобы согреться после долгой дороги из Сибири.",
          "Берите два горячих какао и присаживайтесь на лавочку у канала!",
        ],
      },
      {
        id: "yo3", name: "Вика", preset: "vika", mode: "spring",
        pts: [[1680, northRoadY(1680) + 48], [2020, northRoadY(2020) + 48]], speed: 34,
        quotes: [
          "Как же радостно видеть встречу после долгого ожидания — вы прямо светитесь!",
          "Весна в Йошкар-Оле в этом году особенная — цветут все аллеи вокруг Брюгге.",
          "Отсюда на юг ведёт дорога прямо к весеннему «Орлёнку» и площади флагов!",
        ],
      },

      // Регион 4: 20 апреля · «Орлёнок» и Знаменная группа (3 NPC)
      {
        id: "fl1", name: "Артём", preset: "artem", mode: "spring",
        x: 1850, y: 1922, dir: "right", bubble: "chat",
        quotes: [
          "Двадцатое апреля! Встать вместе в Знаменную группу «Орлёнка» — настоящая гордость!",
          "Сколько репетиций и стараний было вложено, и вот вы стоите плечом к плечу под знамёнами!",
          "На этой парадной площади весенний морской ветер поднимает флаги выше всех.",
        ],
      },
      {
        id: "fl2", name: "Полина", preset: "polina", mode: "spring",
        x: 2070, y: 1922, dir: "left",
        quotes: [
          "Флаги над весенним морем развеваются в такт вашему парадному шагу!",
          "Вернуться в «Орлёнок» уже вдвоём — это как открыть вторую главу любимой книги.",
          "Аллея кипарисов у берега сегодня особенно зелёная и торжественная.",
        ],
      },
      {
        id: "fl3", name: "Денис", preset: "denis", mode: "spring",
        pts: [[1620, southRoadY(1620) - 48], [1830, southRoadY(1830) - 48]], speed: 34,
        quotes: [
          "Исполнить общую мечту в «Орлёнке» двадцатого апреля — это по-настоящему легендарно!",
          "Послушайте, как чайки и весенний прибой приветствуют Знаменную группу.",
          "На востоке отсюда уже ждёт золотой закатный бульвар Йошкар-Олы!",
        ],
      },

      // Регион 5: 12 июня · Иркутск и скала Шаманка на Байкале (3 NPC)
      {
        id: "bk1", name: "Дедушка Николай", preset: "ded", mode: "summer",
        x: 3255, y: 584, dir: "right", bubble: "chat",
        quotes: [
          "Посмотрите на мыс Бурхан и скалу Шаманка — Байкал сегодня прозрачный, как бирюза!",
          "На сибирском столбе сэргэ цветные ленточки хранят самые добрые пожелания путникам.",
          "Присядьте на лавочку над утёсом — такого вида на Байкал вы не забудете никогда.",
        ],
      },
      {
        id: "bk2", name: "Тётя Вера", preset: "mama", mode: "summer",
        pts: [[2680, northRoadY(2680) - 48], [2980, northRoadY(2980) - 48]], speed: 28,
        quotes: [
          "Добро пожаловать в Иркутск! Двенадцатого июня на Байкале особенное солнце.",
          "У нас в Иркутске резные бирюзовые наличники берегут тепло каждого дома.",
          "Сибирь встречает вас открытым небом и свежим байкальским ветром!",
        ],
      },
      {
        id: "bk3", name: "Никита", preset: "school_m1", mode: "summer",
        pts: [[eastRoadX(760) - 46, 760], [eastRoadX(1020) - 46, 1020]], speed: 34,
        quotes: [
          "С высокого золотого утёса над Байкалом получаются самые счастливые снимки вдвоём!",
          "Вода у скалы Шаманка блестит на солнце так ярко, что глаз не оторвать.",
          "Если пойдёте на юг по восточному проспекту, попадёте прямо в летнюю Москву!",
        ],
      },

      // Регион 6: Лето в Москве · Красная площадь и Москва-Сити (2 NPC)
      {
        id: "ms1", name: "Максим", preset: "max", mode: "summer",
        pts: [[2740, moscowRoadY(2740) + 48], [3080, moscowRoadY(3080) + 48]], speed: 34,
        quotes: [
          "Летняя Москва сияет: слева стеклянные башни Москва-Сити, впереди огни Красной площади!",
          "В лучах вечернего солнца небоскрёбы Сити переливаются всеми оттенками голубого.",
          "Московские бульвары летом созданы для долгих прогулок за руку.",
        ],
      },
      {
        id: "ms2", name: "Варя", preset: "school_f1", mode: "summer",
        x: 3320, y: 1528, dir: "left", bubble: "heart",
        quotes: [
          "Вечерние гирлянды Красной площади и бой курантов Спасской башни — чистая магия!",
          "Летние поездки в Москву вдвоём запоминаются на всю жизнь.",
          "От московских огней рукой подать на юг — к родному закатному бульвару Йошкар-Олы!",
        ],
      },

      // Регион 7: Возвращение в Йошкар-Олу · Закатный бульвар и Финал (2 NPC)
      {
        id: "fn1", name: "Паша", preset: "school_m2", mode: "summer",
        x: 3040, y: blvdY(3040) - 54, dir: "right", bubble: "chat",
        quotes: [
          "Вот это Lamborghini Huracan на закатном бульваре! Готова мчать вас прямо в закат!",
          "После всех городов — от «Орлёнка» и Байкала до Москвы — такой тёплый финал в Йошкар-Оле!",
          "Загляните на закатные качели и к фонтану — загадайте желание на новые маршруты.",
        ],
      },
      {
        id: "fn2", name: "Ксюша", preset: "school_f2", mode: "summer",
        pts: [[2580, blvdY(2580) + 54], [2880, blvdY(2880) + 54]], speed: 30,
        quotes: [
          "После шумной Москвы так уютно вернуться вдвоём в золотой летний вечер Йошкар-Олы!",
          "У финальной арки-сердца весь бульвар светится тёплым закатным светом.",
          "От «Звёздного» и Байкала — к закатной трассе! Счастливой дороги вам, Серёжа и Тая!",
        ],
      },
    ];

    worldNpcs = specs.map((sp, i) => {
      const startX = sp.pts ? sp.pts[0][0] : sp.x;
      const startY = sp.pts ? sp.pts[0][1] : sp.y;
      return {
        ...sp,
        homeSeason: seasonAt(startX, startY),
        quote: (sp.quotes && sp.quotes[0]) || "",
        quoteIdx: 0,
        cx: startX,
        cy: startY,
        wp: 1,
        pause: (i % 4) * 0.7,
        dir: sp.dir || "down",
        frame: 0,
        walkDistance: (i * 11) % 44,
        animT: 0,
        dodgeX: 0,
        dodgeY: 0,
        talkLock: 0,
        facingOverride: null,
      };
    });
  }

  function updateNpcs(dt, player, car) {
    if (!initialized) buildSpotsAndDecor(window.LOVE_DATA);
    if (!worldNpcs.length) buildWorldNpcs();
    const stepDt = Math.min(0.1, Math.max(0, dt || 0));
    const carActive = Boolean(car && car.driving);
    for (let i = 0; i < worldNpcs.length; i++) {
      const n = worldNpcs[i];
      const wasLocked = n.talkLock > 0;
      if (wasLocked) {
        n.talkLock = Math.max(0, n.talkLock - stepDt);
        if (n.talkLock <= 0) {
          n.facingOverride = null;
        }
      }
      const halted = n.talkLock > 0 || Boolean(n.facingOverride);

      if (halted) {
        n.frame = 0;
        if (n.facingOverride) {
          n.dir = n.facingOverride;
        } else if (player && typeof player.x === "number" && typeof player.y === "number") {
          const pdx = player.x - (n.cx + n.dodgeX);
          const pdy = player.y - (n.cy + n.dodgeY);
          n.dir = Math.abs(pdy) > Math.abs(pdx)
            ? (pdy > 0 ? "down" : "up")
            : (pdx > 0 ? "right" : "left");
        }
      } else if (n.pts && n.pts.length >= 2) {
        if (n.pause > 0) {
          n.pause -= stepDt;
          n.frame = 0;
        } else {
          const target = n.pts[n.wp % n.pts.length];
          const dx = target[0] - n.cx;
          const dy = target[1] - n.cy;
          const d = Math.hypot(dx, dy);
          if (d < 4) {
            n.wp = (n.wp + 1) % n.pts.length;
            n.pause = 1.6 + (i % 3) * 0.9;
            n.frame = 0;
          } else {
            const mv = Math.min(d, (n.speed || 32) * stepDt);
            n.cx += (dx / d) * mv;
            n.cy += (dy / d) * mv;
            const prev = n.pts[(n.wp + n.pts.length - 1) % n.pts.length];
            const sx = target[0] - prev[0];
            const sy = target[1] - prev[1];
            n.dir = Math.abs(sy) > Math.abs(sx) ? (sy > 0 ? "down" : "up") : (sx > 0 ? "right" : "left");
            n.walkDistance = ((n.walkDistance || 0) + mv) % 44;
            const stride = Math.floor(n.walkDistance / 11);
            n.frame = NPC_WALK_CYCLE[stride & 3];
          }
        }
      } else {
        n.frame = 0;
      }

      // Вежливый шаг в сторону от приближающейся Lamborghini
      let tgtDx = 0;
      let tgtDy = 0;
      if (carActive) {
        const vx = (n.cx + n.dodgeX) - car.x;
        const vy = (n.cy + n.dodgeY) - car.y;
        const dist = Math.hypot(vx, vy);
        if (dist < 135 && dist > 1) {
          const ang = car.angle || 0;
          const perpX = -Math.sin(ang);
          const perpY = Math.cos(ang);
          const side = (vx * perpX + vy * perpY) >= 0 ? 1 : -1;
          const push = (1 - dist / 135) * 40;
          tgtDx = perpX * side * push;
          tgtDy = perpY * side * push;
        }
      }
      const ease = Math.min(1, stepDt * 6.5);
      n.dodgeX += (tgtDx - n.dodgeX) * ease;
      n.dodgeY += (tgtDy - n.dodgeY) * ease;
    }
  }

  function getWorldNpcs() {
    if (!initialized) buildSpotsAndDecor(window.LOVE_DATA);
    if (!worldNpcs.length) buildWorldNpcs();
    return worldNpcs;
  }

  function findNearNpc(wx, wy) {
    if (!worldNpcs.length) return null;
    let best = null;
    let bestD = 50;
    for (let i = 0; i < worldNpcs.length; i++) {
      const n = worldNpcs[i];
      const d = Math.hypot(wx - (n.cx + n.dodgeX), wy - (n.cy + n.dodgeY));
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
    return best;
  }

  function getNpcCount() {
    if (!worldNpcs.length) buildWorldNpcs();
    return worldNpcs.length;
  }

  /* -------------------- Поиск спотов и совместимые методы API -------------------- */
  function findSpotAt(wx, wy) {
    if (!initialized) buildSpotsAndDecor(window.LOVE_DATA);
    for (let i = 0; i < spots.length; i++) {
      const sp = spots[i];
      if (sp.kind === "building") {
        const hitBody = Math.abs(wx - sp.x) < 132 && wy < sp.y + 42 && wy > sp.y - 210;
        const hitDoor = Math.hypot(wx - sp.doorX, wy - sp.doorY) < 58;
        if (hitBody || hitDoor) return sp;
      } else if (sp.kind === "chest") {
        if (Math.hypot(wx - sp.x, wy - sp.y) < 54) return sp;
      } else if (sp.kind === "memory") {
        if (Math.abs(wx - sp.x) < 36 && wy < sp.y + 20 && wy > sp.y - 68) return sp;
      } else if (sp.kind === "story") {
        if (Math.hypot(wx - sp.x, wy - sp.y) < 62) return sp;
      } else if (sp.kind === "finale") {
        if (Math.hypot(wx - sp.x, wy - (sp.y - 24)) < 92) return sp;
      } else if (sp.kind === "world_interact") {
        if (Math.hypot(wx - sp.x, wy - (sp.y - 10)) < 50 || Math.hypot(wx - sp.doorX, wy - sp.doorY) < 46) return sp;
      }
    }
    return null;
  }

  function getChestSpot(monthIdx) {
    if (!initialized) buildSpotsAndDecor(window.LOVE_DATA);
    const chests = spots.filter((sp) => sp.kind === "chest");
    if (!chests.length) return spots[0] || null;
    const exact = chests.find((sp) => sp.monthIdx === monthIdx);
    if (exact) return exact;
    return chests[clamp(monthIdx | 0, 0, chests.length - 1)] || chests[chests.length - 1];
  }

  function monthAt(wx, wy) {
    const x = typeof wx === "number" ? wx : START_POS.x;
    const y = typeof wy === "number" ? wy : START_POS.y;
    const chests = spots.filter((sp) => sp.kind === "chest");
    const list = chests.length ? chests : CHEST_COORDS.slice(0, 8);
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < list.length; i++) {
      const d = Math.hypot(list[i].x - x, list[i].y - y);
      if (d < bestD) {
        bestD = d;
        best = typeof list[i].monthIdx === "number" ? list[i].monthIdx : i;
      }
    }
    return best;
  }

  function yAtX(x) { return clamp(x, 0, W) >= BLVD_X0 ? blvdY(x) : southRoadY(x); }
  function pointAt() { return { x: START_POS.x, y: START_POS.y, angle: 0 }; }
  function sAtX(x) { return clamp(x || 0, 0, W); }
  function nearestS(wx) { return clamp(wx || 0, 0, W); }

  window.TrailWorld = {
    openWorld: true,
    INTRO,
    CH,
    W,
    H,
    BLVD_X0,
    BLVD_X1,
    START_POS,
    CAR_START,
    DIARY_POS,
    get length() { return W; },
    get spots() {
      if (!initialized) buildSpotsAndDecor(window.LOVE_DATA);
      return spots;
    },
    get storyPoints() {
      if (!initialized) buildSpotsAndDecor(window.LOVE_DATA);
      return storyPoints;
    },
    getObstacles() {
      if (!initialized) buildSpotsAndDecor(window.LOVE_DATA);
      return obstacles;
    },
    getDecorItems() {
      if (!initialized) buildSpotsAndDecor(window.LOVE_DATA);
      return decorItems;
    },
    init(data) {
      for (let i = 0; i < chunkCache.length; i++) chunkCache[i] = null;
      minimapBaseCanvas = null;
      if (window.PixelSprites && window.PixelSprites.nanoWorld && typeof window.PixelSprites.nanoWorld.preload === "function") {
        window.PixelSprites.nanoWorld.preload();
      }
      buildSpotsAndDecor(data || window.LOVE_DATA);
      buildWorldNpcs();
    },
    yAtX,
    blvdY,
    northRoadY,
    midRoadY,
    moscowRoadY,
    southRoadY,
    westRoadX,
    midRoadX,
    midEastRoadX,
    eastRoadX,
    brookX,
    blackSeaShoreY,
    baikalShoreX,
    isWaterAt,
    bridgeAt,
    pointAt,
    sAtX,
    nearestS,
    monthAt,
    seasonAt,
    districtAt,
    roadTypeAt,
    isRoadAt,
    getChestSpot,
    findSpotAt,
    drawLandmark: drawStoryLandmark,
    drawBuildingOpenDoor: drawStoryOpenDoor,
    draw,
    drawOverlay,
    drawMinimap,
    isNameOccluded,
    opaqueStructureAt,
    updateNpcs,
    getWorldNpcs,
    findNearNpc,
    getNpcCount,
  };
})();
