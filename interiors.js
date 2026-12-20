/* ==========================================================================
   interiors.js — 7 аутентичных 16-битных сюжетных интерьеров Серёжи и Таи
   в стиле Stardew Valley / Terraria:
   1. zvezdny_camp   (960×520)  — ВДЦ «Орлёнок», корпус «Звёздный» (1 ноября 2024)
   2. distance_ny    (960×520)  — Йошкар-Ола ↔ Иркутск · Предновогодняя ночь 30.12.2025
   3. yoshkar_visit  (920×480)  — Йошкар-Ола · Уютная кофейня у Набережной Брюгге
   4. orlyonok_flag  (1000×540) — 20 апреля · Орлёнок и Знаменная группа
   5. irkutsk_baikal (1000×540) — 12 июня · Иркутск и скала Шаманка на Байкале
   6. moscow_trip    (960×520)  — Лето в Москве · Панорама Кремля, собора и Сити
   7. yoshkar_home   (920×480)  — Снова вместе в Йошкар-Оле · Стена поездок и ключи Lambo
   Инварианты: 0 fillText в канвасе комнат, 0 getImageData, 0 toDataURL, 0 эмодзи,
   единые SE-тени (drawRoomShadow), честная Y-сортировка мебели и живых NPC.
   ========================================================================== */
(function () {
  "use strict";

  function hash2d(x, y) {
    let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) ^ 1274126177;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  }

  function px(ctx, x, y, w, h, col) {
    if (w <= 0 || h <= 0) return;
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  // Ступенчатый пиксельный эллипс / диск без антиалиасинга
  function pixelDisc(ctx, cx, cy, rx, ry, col, step) {
    const st = step || 2;
    const ox = Math.round(cx);
    const oy = Math.round(cy);
    ctx.fillStyle = col;
    for (let dy = -ry; dy <= ry; dy += st) {
      const ny = dy / (ry + 0.35);
      const span = Math.round((rx * Math.sqrt(Math.max(0, 1 - ny * ny))) / st) * st;
      if (span > 0) {
        ctx.fillRect(ox - span, oy + dy, span * 2, st);
      }
    }
  }

  // Ступенчатое пиксельное кольцо
  function pixelRing(ctx, cx, cy, rx, ry, tx, ty, col, step) {
    const st = step || 2;
    const ox = Math.round(cx);
    const oy = Math.round(cy);
    const irx = Math.max(0, rx - tx);
    const iry = Math.max(0, ry - ty);
    ctx.fillStyle = col;
    for (let dy = -ry; dy <= ry; dy += st) {
      const nyOut = dy / (ry + 0.35);
      const spanOut = Math.round((rx * Math.sqrt(Math.max(0, 1 - nyOut * nyOut))) / st) * st;
      if (spanOut <= 0) continue;
      if (Math.abs(dy) >= iry || irx <= 0 || iry <= 0) {
        ctx.fillRect(ox - spanOut, oy + dy, spanOut * 2, st);
      } else {
        const nyIn = dy / (iry + 0.35);
        const spanIn = Math.round((irx * Math.sqrt(Math.max(0, 1 - nyIn * nyIn))) / st) * st;
        const segW = Math.max(st, spanOut - spanIn);
        ctx.fillRect(ox - spanOut, oy + dy, segW, st);
        ctx.fillRect(ox + spanIn, oy + dy, segW, st);
      }
    }
  }

  // Мягкое ступенчатое пиксельное световое пятно (Stardew / Terraria glow)
  function pixelLightPool(ctx, cx, cy, rx, ry, rgb, peakAlpha) {
    const layers = [
      [1.0, 0.24],
      [0.74, 0.34],
      [0.48, 0.42],
    ];
    const ox = Math.round(cx / 2) * 2;
    const oy = Math.round(cy / 2) * 2;
    for (let i = 0; i < layers.length; i++) {
      const k = layers[i][0];
      const w = layers[i][1];
      const a = peakAlpha * w;
      if (a <= 0.004) continue;
      pixelDisc(ctx, ox, oy, Math.round(rx * k), Math.round(ry * k), `rgba(${rgb}, ${a.toFixed(3)})`, 2);
    }
    const drx = rx + 6;
    const dry = ry + 4;
    const da = peakAlpha * 0.15;
    if (da > 0.004) {
      ctx.fillStyle = `rgba(${rgb}, ${da.toFixed(3)})`;
      for (let dy = -dry; dy <= dry; dy += 4) {
        const ny = dy / (dry + 0.5);
        const span = Math.round((drx * Math.sqrt(Math.max(0, 1 - ny * ny))) / 4) * 4;
        if (span > 4) {
          ctx.fillRect(ox - span, oy + dy, 2, 2);
          ctx.fillRect(ox + span - 2, oy + dy, 2, 2);
        }
      }
    }
  }

  // Чёткий пиксельный отрезок без сглаживания
  function pixelSeg(ctx, x1, y1, x2, y2, size, col) {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)) / 1.5));
    ctx.fillStyle = col;
    const hs = size / 2;
    const sz = Math.max(1, Math.round(size));
    for (let i = 0; i <= steps; i++) {
      const k = i / steps;
      ctx.fillRect(Math.round(x1 + (x2 - x1) * k - hs), Math.round(y1 + (y2 - y1) * k - hs), sz, sz);
    }
  }

  // Единая пиксельная SE-тень через PixelSprites.drawUnifiedShadowWorld (0 px зазора!)
  function drawRoomShadow(ctx, cx, yBase, rx, ry, castY) {
    const S = window.PixelSprites;
    if (S && S.drawUnifiedShadowWorld) {
      S.drawUnifiedShadowWorld(ctx, Math.round(cx), Math.round(yBase), 2, {
        kind: "oval",
        rx: Math.max(2, Math.round((rx || 16) / 2)),
        ry: Math.max(1, Math.round((ry || 5) / 2)),
        castY: castY != null ? castY : 3,
        yBase: 0,
      });
    } else {
      pixelDisc(ctx, cx + 2, yBase + 1, rx || 16, ry || 5, "rgba(18, 24, 42, 0.26)", 2);
    }
  }

  // Пышное растение в терракотовом кашпо Stardew
  function drawPottedPlant(ctx, x, y, sway, lush) {
    const sw = Math.round(sway || 0);
    drawRoomShadow(ctx, x, y + 20, 12, 4);
    px(ctx, x - 9, y + 2, 18, 18, "#4a2216");
    px(ctx, x - 10, y + 2, 20, 5, "#4a2216");
    px(ctx, x - 9, y + 3, 18, 3, "#df825b");
    px(ctx, x - 8, y + 3, 8, 2, "#f5a47f");
    px(ctx, x - 7, y + 7, 14, 12, "#b85a37");
    px(ctx, x - 6, y + 7, 5, 11, "#d4714c");
    px(ctx, x + 3, y + 7, 4, 11, "#8c3f24");
    px(ctx, x - 7, y + 9, 14, 2, "#9c472b");
    px(ctx, x - 7, y + 2, 14, 2, "#3b251a");

    const leaves = lush
      ? [
          [-16, -10, 10, 7, "#1b4226"],
          [7, -11, 10, 7, "#1b4226"],
          [-13, -18, 12, 9, "#1b4226"],
          [2, -19, 12, 9, "#1b4226"],
          [-7, -23, 14, 10, "#1b4226"],
          [-14, -9, 8, 5, "#2d703d"],
          [7, -10, 8, 5, "#2d703d"],
          [-11, -16, 10, 7, "#327a42"],
          [2, -17, 10, 7, "#2d703d"],
          [-6, -21, 12, 8, "#388748"],
          [-9, -15, 6, 4, "#5cb559"],
          [3, -16, 5, 4, "#5cb559"],
          [-4, -20, 7, 4, "#68c462"],
          [-3, -19, 4, 2, "#a3e87d"],
        ]
      : [
          [-13, -12, 26, 14, "#1b4226"],
          [-9, -18, 18, 8, "#1b4226"],
          [-11, -11, 22, 11, "#2e703e"],
          [-7, -16, 14, 7, "#357d44"],
          [-9, -11, 13, 6, "#56ad53"],
          [-5, -15, 9, 4, "#68c25f"],
        ];

    for (let i = 0; i < leaves.length; i++) {
      const lv = leaves[i];
      const k = lv[1] < -14 ? sw : Math.round(sw * 0.5);
      px(ctx, x + lv[0] + k, y + lv[1], lv[2], lv[3], lv[4]);
    }
    px(ctx, x - 3, y - 2, 2, 5, "#265c33");
    px(ctx, x + 1, y - 3, 2, 6, "#347842");
  }

  // Стройный южный кипарис Черноморского побережья «Орлёнка»
  function drawSouthernCypress(ctx, cx, baseY, h, darkMode) {
    const out = darkMode ? "#0e1c1f" : "#152e22";
    const mid = darkMode ? "#183536" : "#245938";
    const hi = darkMode ? "#264f4d" : "#3a7d4c";
    px(ctx, cx - 2, baseY - 8, 4, 8, "#3d2618");
    const layers = Math.max(4, Math.floor(h / 8));
    for (let i = 0; i < layers; i++) {
      const t = i / layers;
      const ly = baseY - 8 - i * 7;
      const hw = Math.max(2, Math.round((1 - Math.pow(t, 1.35)) * 9) + 1);
      px(ctx, cx - hw - 1, ly - 7, hw * 2 + 2, 8, out);
      px(ctx, cx - hw, ly - 6, hw * 2, 6, mid);
      px(ctx, cx - hw + 1, ly - 6, Math.max(2, hw - 1), 4, hi);
    }
    px(ctx, cx - 1, baseY - 8 - layers * 7 - 3, 2, 4, out);
  }

  // Сибирская сосна / священное дерево Байкала с ленточками или снегом
  function drawSiberianPine(ctx, cx, baseY, scale, opts, t) {
    const o = opts || {};
    const sc = scale || 1;
    drawRoomShadow(ctx, cx, baseY, Math.round(18 * sc), Math.round(6 * sc));
    const tw = Math.round(8 * sc);
    const th = Math.round(28 * sc);
    px(ctx, cx - tw / 2 - 1, baseY - th, tw + 2, th, "#2e1a10");
    px(ctx, cx - tw / 2, baseY - th, tw, th, "#6e4226");
    px(ctx, cx - tw / 2, baseY - th, Math.max(2, Math.round(3 * sc)), th, "#965e3a");

    const tiers = [
      [0, -th + 4, 24, 12],
      [-2, -th - 8, 20, 11],
      [1, -th - 19, 15, 10],
      [0, -th - 28, 9, 8],
    ];
    for (let i = 0; i < tiers.length; i++) {
      const tr = tiers[i];
      const ox = cx + Math.round(tr[0] * sc);
      const oy = baseY + Math.round(tr[1] * sc);
      const rx = Math.round(tr[2] * sc);
      const ry = Math.round(tr[3] * sc);
      pixelDisc(ctx, ox, oy, rx + 2, ry + 2, "#132b1c", 2);
      pixelDisc(ctx, ox, oy, rx, ry, "#255936", 2);
      pixelDisc(ctx, ox - 3, oy - 2, Math.round(rx * 0.72), Math.round(ry * 0.68), "#3c8049", 2);
      if (o.snowy) {
        pixelDisc(ctx, ox - 2, oy - 4, Math.round(rx * 0.64), Math.max(2, Math.round(ry * 0.36)), "#edf5ff", 2);
      }
    }

    // Байкальские цветные шелковые ленточки на ветвях
    if (o.ribbons) {
      const cols = ["#38bdf8", "#ffffff", "#ffd43b", "#ff6b8b", "#38d9a9"];
      const sw = Math.round(Math.sin((t || 0) * 3.4 + cx * 0.05) * 2);
      for (let r = 0; r < 5; r++) {
        const rx0 = cx - Math.round(16 * sc) + r * Math.round(8 * sc);
        const ry0 = baseY - th + (r % 2) * 5;
        px(ctx, rx0, ry0, 3, 7, "#1a1c26");
        px(ctx, rx0 + (r % 2 === 0 ? sw : -sw), ry0 + 5, 3, 7, cols[r % cols.length]);
        px(ctx, rx0, ry0 + 1, 2, 5, cols[r % cols.length]);
      }
    }
  }

  // Дружелюбный бариста / чайный мастер / мороженщик за стойкой
  function drawCuteShopkeeper(ctx, cx, cy, t, near, pal) {
    const p = pal || {};
    const bob = Math.sin((t || 0) * 3.1) > 0.35 ? 1 : 0;
    const y0 = cy - bob;
    if (p.capCol) {
      px(ctx, cx - 10, y0 - 5, 20, 7, "#241818");
      px(ctx, cx - 9, y0 - 4, 18, 5, p.capCol);
    }
    px(ctx, cx - 10, y0 - 1, 20, 16, "#261816");
    px(ctx, cx - 9, y0, 18, 10, p.hair || "#4a2e20");
    px(ctx, cx - 8, y0 + 5, 16, 12, "#f5cba8");
    px(ctx, cx - 5, y0 + 9, 2, 3, "#21181c");
    px(ctx, cx + 3, y0 + 9, 2, 3, "#21181c");
    px(ctx, cx - 5, y0 + 9, 1, 1, "#ffffff");
    px(ctx, cx + 3, y0 + 9, 1, 1, "#ffffff");
    px(ctx, cx - 2, y0 + 13, 4, 2, "#c9736d");
    px(ctx, cx - 12, y0 + 18, 24, 20, "#241718");
    px(ctx, cx - 10, y0 + 19, 20, 18, p.shirt || "#f5f1eb");
    px(ctx, cx - 8, y0 + 21, 16, 16, p.apron || "#2d6a4f");
    if (near) {
      const wy = Math.round(Math.sin((t || 0) * 9) * 2);
      px(ctx, cx + 11, y0 + 10 + wy, 6, 10, "#241718");
      px(ctx, cx + 12, y0 + 11 + wy, 4, 8, "#f5cba8");
    }
  }

  // Миниатюрная пиксельная карточка Polaroid с узнаваемым сюжетом поездки
  function drawPolaroidMini(ctx, x, y, theme) {
    px(ctx, x + 1, y + 2, 26, 30, "rgba(18, 14, 20, 0.30)");
    px(ctx, x, y, 26, 30, "#2b1f1c");
    px(ctx, x + 1, y + 1, 24, 28, "#faf6ee");
    px(ctx, x + 3, y + 3, 20, 18, "#22304a");

    if (theme === "zvezdny") {
      // Оранжевая ветровка Орлёнка и вечернее море
      px(ctx, x + 3, y + 3, 20, 9, "#1c3b6e");
      px(ctx, x + 3, y + 12, 20, 9, "#17688a");
      px(ctx, x + 6, y + 11, 7, 10, "#e85d1a");
      px(ctx, x + 13, y + 12, 6, 9, "#1e263d");
      px(ctx, x + 7, y + 7, 5, 4, "#f5cba8");
      px(ctx, x + 13, y + 8, 5, 4, "#f5cba8");
    } else if (theme === "ny") {
      // Новогодняя ночь 30 декабря и золотое сердце
      px(ctx, x + 3, y + 3, 20, 18, "#18203b");
      px(ctx, x + 6, y + 7, 5, 12, "#1f5e3b");
      px(ctx, x + 8, y + 5, 2, 2, "#ffe066");
      px(ctx, x + 13, y + 9, 6, 5, "#ff4d6d");
      px(ctx, x + 15, y + 14, 2, 2, "#ff4d6d");
    } else if (theme === "bruges") {
      // Пряничные фронтоны Набережной Брюгге
      px(ctx, x + 3, y + 3, 20, 10, "#9ad1f5");
      px(ctx, x + 4, y + 9, 6, 10, "#c95338");
      px(ctx, x + 10, y + 7, 6, 12, "#d99b38");
      px(ctx, x + 16, y + 10, 6, 9, "#3b7d5e");
      px(ctx, x + 3, y + 18, 20, 3, "#e8f2fc");
    } else if (theme === "flag") {
      // Алое знамя «Орлёнка» у весеннего моря
      px(ctx, x + 3, y + 3, 20, 11, "#7cc8ff");
      px(ctx, x + 3, y + 14, 20, 7, "#228be6");
      px(ctx, x + 8, y + 5, 2, 16, "#e6c675");
      px(ctx, x + 10, y + 5, 10, 7, "#d92b3f");
      px(ctx, x + 13, y + 7, 3, 3, "#ffe066");
    } else if (theme === "baikal") {
      // Скала Шаманка и бирюзовый Байкал
      px(ctx, x + 3, y + 3, 20, 8, "#8ecae6");
      px(ctx, x + 3, y + 11, 20, 10, "#22a6b3");
      px(ctx, x + 12, y + 8, 7, 8, "#8c7a6b");
      px(ctx, x + 15, y + 6, 3, 3, "#a89582");
      px(ctx, x + 3, y + 16, 10, 5, "#d9b88c");
    } else if (theme === "moscow") {
      // Спасская башня и небоскрёбы Сити
      px(ctx, x + 3, y + 3, 20, 18, "#2b2347");
      px(ctx, x + 5, y + 8, 5, 13, "#b8332a");
      px(ctx, x + 7, y + 6, 2, 2, "#ff4d6d");
      px(ctx, x + 14, y + 6, 4, 15, "#38bdf8");
      px(ctx, x + 18, y + 9, 3, 12, "#f59f00");
    }
    // Прищепка сверху
    px(ctx, x + 11, y - 3, 4, 5, "#4a2e1b");
    px(ctx, x + 12, y - 2, 2, 3, "#d9a76c");
  }

  // Обрамление стен в стиле Stardew (3D срез + южный дверной проём и коврик)
  function drawRoomPerimeter(ctx, room, opts) {
    const o = opts || {};
    const PK = window.PixelKit;
    const wallOut = o.wallOut || "#1b1e29";
    const wallCut = o.wallCut || "#292e3d";
    const wallTrim = o.wallTrim || "#4b536b";
    const midX = Math.round(room.w / 2);
    const doorL = midX - 58;
    const doorR = midX + 58;

    // Боковые и южные стены в 3D-срезе
    px(ctx, 0, 0, 32, room.h, wallOut);
    px(ctx, room.w - 32, 0, 32, room.h, wallOut);
    px(ctx, 0, room.h - 32, doorL, 32, wallOut);
    px(ctx, doorR, room.h - 32, room.w - doorR, 32, wallOut);

    px(ctx, 6, 6, 20, room.h - 12, wallCut);
    px(ctx, room.w - 26, 6, 20, room.h - 12, wallCut);
    px(ctx, 6, room.h - 26, doorL - 10, 20, wallCut);
    px(ctx, doorR + 4, room.h - 26, room.w - doorR - 10, 20, wallCut);

    px(ctx, 28, 0, 4, room.h - 32, wallTrim);
    px(ctx, room.w - 32, 0, 4, room.h - 32, wallTrim);
    px(ctx, 28, room.h - 32, doorL - 28, 4, wallTrim);
    px(ctx, doorR, room.h - 32, room.w - 28 - doorR, 4, wallTrim);

    // Светлый порог выхода строго по центру южной стены
    px(ctx, doorL, room.h - 32, 116, 32, wallOut);
    px(ctx, doorL + 6, room.h - 28, 50, 22, "#dfe7f2");
    px(ctx, doorL + 60, room.h - 28, 50, 22, "#dfe7f2");
    px(ctx, doorL + 10, room.h - 25, 42, 16, o.doorGlass || "#7ec4eb");
    px(ctx, doorL + 64, room.h - 25, 42, 16, o.doorGlass || "#7ec4eb");

    if (PK && PK.carpet) {
      PK.carpet(ctx, midX - 46, room.h - 66, 92, 30, o.matPal || {
        base: "#8c3b2b",
        border: "#f2dfb8",
        out: "#361812",
      }, 2);
    } else {
      px(ctx, midX - 46, room.h - 66, 92, 30, "#8c3b2b");
    }
  }

  /* ==========================================================================
     1. ВДЦ «ОРЛЁНОК» • КОРПУС «ЗВЁЗДНЫЙ» (1 НОЯБРЯ 2024) — 960×520
     ========================================================================== */
  let zvezdnyStaticCanvas = null;

  function buildZvezdnyStatic(room) {
    const PK = window.PixelKit;
    const c = document.createElement("canvas");
    c.width = room.w;
    c.height = room.h;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    // Тёплый медовый паркет холла «Звёздного»
    if (PK && PK.plankFloor) {
      PK.plankFloor(ctx, 32, 134, room.w - 64, room.h - 166, PK.PAL.wood.oak, 2);
    } else {
      px(ctx, 32, 134, room.w - 64, room.h - 166, "#c4945a");
    }

    // Приморская каменная террасная полоса вдоль панорамных окон на Чёрное море
    if (PK && PK.tileFloor) {
      PK.tileFloor(ctx, 32, 134, room.w - 64, 52, {
        tileSize: 16,
        c1: "#d6CFC2",
        c2: "#c7bfb0",
        grout: "#968e80",
        hi: "#ebe5d8",
      }, 2);
    }
    px(ctx, 32, 184, room.w - 64, 4, "#6e4e2e");
    px(ctx, 32, 185, room.w - 64, 2, "#cfa46e");

    // Центральный инкрустированный мозаичный медальон «Звезда Орлёнка» (место знакомства 1 ноября!)
    const mcx = 480;
    const mcy = 276;
    pixelDisc(ctx, mcx, mcy, 68, 42, "#3b2818", 2);
    pixelDisc(ctx, mcx, mcy, 64, 39, "#1c3359", 2);
    pixelRing(ctx, mcx, mcy, 62, 37, 4, 3, "#e6b84c", 2);
    pixelDisc(ctx, mcx, mcy, 44, 27, "#264778", 2);
    // 8-лучевая золотая роза ветров в центре зала
    pixelSeg(ctx, mcx - 38, mcy, mcx + 38, mcy, 4, "#ffd43b");
    pixelSeg(ctx, mcx, mcy - 23, mcx, mcy + 23, 4, "#ffd43b");
    pixelSeg(ctx, mcx - 24, mcy - 14, mcx + 24, mcy + 14, 3, "#f59f00");
    pixelSeg(ctx, mcx - 24, mcy + 14, mcx + 24, mcy - 14, 3, "#f59f00");
    pixelDisc(ctx, mcx, mcy, 12, 8, "#e8590c", 2);
    pixelDisc(ctx, mcx, mcy, 7, 5, "#fff3bf", 2);

    // Космический мозаичный фриз потолка корпуса «Звёздный» (y: 0..36)
    px(ctx, 32, 0, room.w - 64, 36, "#121a33");
    px(ctx, 32, 32, room.w - 64, 4, "#c99a3e");
    for (let sx = 46; sx < room.w - 46; sx += 26) {
      const sy = 8 + Math.floor(hash2d(sx, 17) * 18);
      px(ctx, sx, sy, 2, 2, sx % 52 === 0 ? "#ffe066" : "#a5d8ff");
    }
    // Созвездия и золотой Сатурн по центру потолочного свода
    pixelSeg(ctx, 210, 12, 248, 20, 1, "#5c7cfa");
    pixelSeg(ctx, 248, 20, 282, 11, 1, "#5c7cfa");
    pixelSeg(ctx, 676, 14, 712, 22, 1, "#5c7cfa");
    pixelSeg(ctx, 712, 22, 748, 12, 1, "#5c7cfa");
    pixelRing(ctx, 480, 17, 20, 6, 3, 2, "#ffd43b", 1);
    pixelDisc(ctx, 480, 17, 7, 7, "#f08c00", 1);
    pixelDisc(ctx, 478, 15, 3, 3, "#fff3bf", 1);

    // Северная стена холла «Звёздного» (y: 36..134)
    px(ctx, 32, 36, room.w - 64, 98, "#efe6d5");
    px(ctx, 32, 36, room.w - 64, 6, "#c9baa0");
    px(ctx, 32, 122, room.w - 64, 12, "#5c3d24");
    px(ctx, 32, 122, room.w - 64, 2, "#9c6d43");

    // Два огромных арочных панорамных окна с видом на вечернее Чёрное море и кипарисы
    const winRanges = [[82, 354], [606, 878]];
    for (let wi = 0; wi < winRanges.length; wi++) {
      const wx = winRanges[wi][0];
      const ww = winRanges[wi][1] - wx;
      px(ctx, wx - 4, 42, ww + 8, 78, "#3d281a");
      px(ctx, wx, 46, ww, 70, "#18294d");
      // Вечернее закатно-сумеречное небо над морем
      px(ctx, wx, 46, ww, 22, "#243b6b");
      px(ctx, wx, 68, ww, 12, "#4a4e7d");
      px(ctx, wx, 80, ww, 8, "#d97b54");
      // Чёрное море
      px(ctx, wx, 88, ww, 28, "#134063");
      px(ctx, wx, 88, ww, 5, "#1f628e");
      // Лунно-закатная дорожка и кипарисы за окном
      const moonX = wx + Math.round(ww * 0.52);
      pixelDisc(ctx, moonX, 62, 8, 8, "#ffe8a3", 2);
      for (let ry = 90; ry < 114; ry += 5) {
        const span = 18 - Math.floor((ry - 90) * 0.5);
        px(ctx, moonX - span, ry, span * 2, 2, "#ffd885");
      }
      drawSouthernCypress(ctx, wx + 26, 114, 42, true);
      drawSouthernCypress(ctx, wx + 50, 114, 34, true);
      drawSouthernCypress(ctx, wx + ww - 30, 114, 44, true);
      drawSouthernCypress(ctx, wx + ww - 54, 114, 32, true);
      // Переплёты окна
      for (let mx = wx + Math.round(ww / 3); mx < wx + ww - 20; mx += Math.round(ww / 3)) {
        px(ctx, mx, 46, 5, 70, "#e8dcc8");
        px(ctx, mx + 1, 46, 2, 70, "#5c3d24");
      }
      px(ctx, wx, 78, ww, 4, "#e8dcc8");
      px(ctx, wx - 6, 116, ww + 12, 6, "#6e472b");
    }

    // Центральное панно корпуса «Звёздный» с отрядными вымпелами «Орлёнка» (x: 374..586)
    px(ctx, 384, 44, 192, 72, "#3b2416");
    px(ctx, 388, 48, 184, 64, "#1b2c52");
    px(ctx, 392, 52, 176, 3, "#f59f00");
    // Три ярких оранжево-золотых вымпела отряда
    [408, 464, 520].forEach((bx, bi) => {
      const col = bi === 1 ? "#e8590c" : "#d9480f";
      px(ctx, bx, 58, 32, 34, col);
      px(ctx, bx + 4, 92, 24, 6, col);
      px(ctx, bx + 10, 98, 12, 5, col);
      px(ctx, bx + 2, 60, 28, 2, "#ffd43b");
      px(ctx, bx + 13, 68, 6, 6, "#ffe066");
      px(ctx, bx + 11, 71, 10, 2, "#fff9db");
    });

    // Уютный ковёр орлятского круга справа (под гитару и фонарь-костёр)
    pixelDisc(ctx, 774, 294, 84, 52, "#59231a", 2);
    pixelDisc(ctx, 774, 294, 78, 48, "#9c3828", 2);
    pixelRing(ctx, 774, 294, 72, 44, 4, 3, "#f2be5c", 2);
    pixelDisc(ctx, 774, 294, 52, 32, "#78291e", 2);

    // Ковровая дорожка от входа к звёздному медальону и уютный ковёр зоны отдыха слева
    if (PK && PK.carpet) {
      PK.carpet(ctx, 434, 344, 92, 74, { base: "#1f3a68", border: "#e6b84c", out: "#132240" }, 2);
      PK.carpet(ctx, 132, 316, 124, 68, { base: "#8c3b2b", border: "#f2be5c", out: "#3b1812" }, 2);
    }

    drawRoomPerimeter(ctx, room, {
      wallOut: "#1a1e2e",
      wallCut: "#2b324a",
      wallTrim: "#56638a",
      doorGlass: "#3b7db5",
      matPal: { base: "#d95b22", border: "#ffe082", out: "#3b1d10" },
    });

    // Мягкая тень от северной стены
    px(ctx, 32, 134, room.w - 64, 6, "rgba(18, 22, 38, 0.26)");
    px(ctx, 32, 140, room.w - 64, 5, "rgba(18, 22, 38, 0.12)");

    return c;
  }

  const ZVEZDNY_ROOM = {
    id: "zvezdny_camp",
    title: "ВДЦ «ОРЛЁНОК» • КОРПУС «ЗВЁЗДНЫЙ» (1 НОЯБРЯ 2024)",
    w: 960,
    h: 520,
    spawnX: 480,
    spawnY: 432,
    floorColor: "#c4945a",
    bgColor: "#111626",
    labels: [
      { x: 480, y: 46, text: "Д/Л «ЗВЁЗДНЫЙ» · 1 НОЯБРЯ 2024", color: "#ffe066", size: 12, outline: "#161d38" },
      { x: 188, y: 146, text: "ФОТОУГОЛОК СМЕНЫ", color: "#ffd8a8", size: 12, outline: "#2e1c12" },
      { x: 774, y: 200, text: "ОРЛЯТСКИЙ КРУГ", color: "#ffe8a3", size: 12, outline: "#381a12" },
      { x: 480, y: 478, text: "ВЫХОД К МОРЮ", color: "#fff5e0", size: 12, outline: "#1b2438" },
    ],
    colliders: [
      { x: 0, y: 0, w: 960, h: 134 },
      { x: 0, y: 0, w: 32, h: 520 },
      { x: 928, y: 0, w: 32, h: 520 },
      { x: 0, y: 488, w: 422, h: 32 },
      { x: 538, y: 488, w: 422, h: 32 },
      // Стенд с полароидами смены слева (оставляет точку 188, 232 полностью свободной!)
      { x: 128, y: 148, w: 120, h: 50 },
      // Северная деревянная лавочка и центральный фонарь-костёр орлятского круга справа
      { x: 708, y: 208, w: 132, h: 24 },
      { x: 752, y: 274, w: 44, h: 28 },
    ],
    interactables: [
      {
        id: "camp_meet_spot",
        kind: "story_spot",
        shortLabel: "1 НОЯБРЯ 2024",
        x: 480,
        y: 276,
        radius: 76,
        badge: "ВДЦ «ОРЛЁНОК» · «ЗВЁЗДНЫЙ»",
        title: "Познакомиться · 1 ноября 2024",
        actionText: "ПОЗНАКОМИТЬСЯ",
      },
      {
        id: "camp_polaroid",
        kind: "cafe_treat",
        treat: "polaroid",
        shortLabel: "ПЕРВОЕ ФОТО",
        x: 188,
        y: 232,
        radius: 68,
        badge: "ФОТОУГОЛОК ОТРЯДА",
        title: "Сделать первое фото в Орлёнке",
        actionText: "СФОТКАТЬСЯ",
        bubble: "Щёлк! Наш первый совместный полароид в оранжевой ветровке «Орлёнка»!",
      },
      {
        id: "camp_guitar",
        kind: "flavor",
        shortLabel: "ОРЛЯТСКИЙ КРУГ",
        x: 774,
        y: 332,
        radius: 70,
        badge: "ПЕСНЯ ПОД ГИТАРУ",
        title: "Песня у орлятского круга",
        actionText: "СПЕТЬ",
        bubble: "Тихо плещет Чёрное море за окном, а гитара поёт про нашу звёздную смену…",
      },
      {
        id: "exit",
        kind: "exit",
        x: 480,
        y: 462,
        radius: 56,
        badge: "ВЫХОД",
        title: "Выйти на черноморскую набережную «Орлёнка»",
        actionText: "ВЫЙТИ",
      },
    ],
    drawBackground(ctx, t) {
      if (!zvezdnyStaticCanvas) zvezdnyStaticCanvas = buildZvezdnyStatic(this);
      px(ctx, -260, -260, this.w + 520, this.h + 520, this.bgColor);
      ctx.drawImage(zvezdnyStaticCanvas, 0, 0);

      // Живое мерцание морских бликов за обоими окнами и звёзд на потолочной мозаике
      const shimmer = Math.round(Math.sin(t * 3.2) * 4);
      px(ctx, 212 + shimmer, 95, 22, 2, "#fff3bf");
      px(ctx, 738 - shimmer, 97, 24, 2, "#fff3bf");
      for (let i = 0; i < 7; i++) {
        if (Math.sin(t * 4.2 + i * 1.7) > 0.45) {
          px(ctx, 96 + i * 124, 12 + (i % 3) * 6, 3, 3, "#fff9db");
        }
      }
      // Тёплая гирлянда лампочек вдоль панно «Звёздного»
      for (let gx = 376; gx <= 584; gx += 26) {
        const glow = Math.sin(t * 3.6 + gx * 0.05) > 0 ? "#fff3bf" : "#ffd43b";
        px(ctx, gx, 40 + (gx % 4), 4, 4, glow);
      }
    },
    getDepthObjects(t) {
      const sway = Math.sin(t * 2.1);
      return [
        // Растения у колонн
        {
          y: 192,
          draw: (c) => {
            drawPottedPlant(c, 64, 172, sway, true);
            drawPottedPlant(c, 896, 172, -sway, true);
          },
        },
        // Фотостенд отряда и ретро-камера Polaroid на треноге (x: 128..248, base y: 198)
        {
          y: 198,
          draw: (c) => {
            drawRoomShadow(c, 188, 198, 56, 8);
            px(c, 132, 132, 112, 64, "#3b2416");
            px(c, 136, 136, 104, 44, "#b88454");
            drawPolaroidMini(c, 144, 142, "zvezdny");
            drawPolaroidMini(c, 176, 144, "flag");
            drawPolaroidMini(c, 208, 142, "zvezdny");
            px(c, 140, 180, 8, 18, "#4a2e1b");
            px(c, 228, 180, 8, 18, "#4a2e1b");
            // Тренога с фотоаппаратом Polaroid
            pixelSeg(c, 188, 180, 178, 200, 2, "#382419");
            pixelSeg(c, 188, 180, 198, 200, 2, "#382419");
            px(c, 187, 178, 3, 22, "#4a3222");
            px(c, 180, 166, 16, 13, "#2b2d38");
            px(c, 182, 168, 12, 9, "#f5f0e6");
            px(c, 186, 170, 5, 5, "#1f2430");
            px(c, 187, 171, 2, 2, "#74c0fc");
            px(c, 182, 175, 12, 2, "#e8590c");
          },
        },
        // Деревянная дуговая лавочка орлятского круга (y: 232)
        {
          y: 232,
          draw: (c) => {
            drawRoomShadow(c, 774, 232, 66, 8);
            px(c, 708, 204, 132, 26, "#3b2214");
            px(c, 712, 208, 124, 10, "#c2854c");
            px(c, 712, 208, 124, 3, "#e3ad74");
            px(c, 712, 218, 124, 8, "#8c5830");
            // Уютные оранжевые и синие подушки отряда
            px(c, 724, 210, 18, 10, "#e8590c");
            px(c, 766, 210, 18, 10, "#1c7ed6");
            px(c, 806, 210, 18, 10, "#f59f00");
          },
        },
        // Тёплый лагерный фонарь-костёр и акустическая гитара на стойке (y: 300)
        {
          y: 300,
          draw: (c) => {
            const fl = Math.sin(t * 9.5) > 0 ? 2 : 0;
            drawRoomShadow(c, 774, 298, 26, 7);
            // Каменный ободок и латунный фонарь «орлятский огонёк»
            pixelDisc(c, 774, 294, 22, 12, "#3a3238", 2);
            pixelDisc(c, 774, 292, 18, 9, "#5c4234", 2);
            px(c, 764, 272 - fl, 20, 18 + fl, "#e8590c");
            px(c, 768, 275 - fl, 12, 13 + fl, "#ffd43b");
            px(c, 771, 279 - fl, 6, 7, "#fff9db");
            // Акустическая гитара на подставке справа от огонька
            drawRoomShadow(c, 822, 304, 14, 5);
            pixelSeg(c, 822, 254, 816, 298, 4, "#3b2112");
            pixelDisc(c, 818, 290, 11, 9, "#3b2112", 2);
            pixelDisc(c, 818, 290, 9, 7, "#c97a3a", 2);
            pixelDisc(c, 820, 279, 8, 6, "#d98a46", 2);
            px(c, 817, 284, 4, 4, "#2b180e");
            pixelSeg(c, 823, 254, 819, 284, 2, "#ebd4b0");
            // Летающая пиксельная нотка
            const ny = Math.round((t * 14) % 18);
            px(c, 830, 264 - ny, 2, 7, "#ffe066");
            px(c, 830, 264 - ny, 5, 2, "#ffe066");
            px(c, 828, 269 - ny, 3, 3, "#ffe066");
          },
        },
        // Южные кашпо у выхода
        {
          y: 454,
          draw: (c) => {
            drawPottedPlant(c, 82, 434, -sway, true);
            drawPottedPlant(c, 878, 434, sway, true);
          },
        },
      ];
    },
    drawOverlay(ctx, t) {
      const p = 0.88 + 0.12 * Math.sin(t * 3.8);
      pixelLightPool(ctx, 480, 276, 98, 56, "255, 218, 128", 0.13 * p);
      pixelLightPool(ctx, 774, 292, 92, 54, "255, 158, 68", 0.18 * p);
    },
  };

  /* ==========================================================================
     2. ЙОШКАР-ОЛА ↔ ИРКУТСК • ПРЕДНОВОГОДНЯЯ НОЧЬ 30 ДЕКАБРЯ 2025 — 960×520
     ========================================================================== */
  let distanceNyStaticCanvas = null;

  function buildDistanceNyStatic(room) {
    const PK = window.PixelKit;
    const c = document.createElement("canvas");
    c.width = room.w;
    c.height = room.h;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    // Левая половина (x: 32..424): тёплая комната Серёжи в Йошкар-Оле (тёмный орех)
    if (PK && PK.plankFloor) {
      PK.plankFloor(ctx, 32, 134, 392, room.h - 166, PK.PAL.wood.warm, 2);
    } else {
      px(ctx, 32, 134, 392, room.h - 166, "#8c5836");
    }

    // Правая половина (x: 536..928): уютная светлая комната Таи в Иркутске (+5 часов, светлая берёза/дуб)
    if (PK && PK.plankFloor) {
      PK.plankFloor(ctx, 536, 134, 392, room.h - 166, PK.PAL.wood.oak, 2);
    } else {
      px(ctx, 536, 134, 392, room.h - 166, "#cfa16d");
    }

    // Центральный звёздно-золотой новогодний мост сквозь 4 000 км (x: 424..536)
    px(ctx, 424, 134, 112, room.h - 166, "#161f3d");
    for (let by = 140; by < room.h - 36; by += 16) {
      px(ctx, 424, by, 6, 12, "#e6b84c");
      px(ctx, 530, by, 6, 12, "#e6b84c");
      px(ctx, 434, by + 4, 92, 2, "rgba(255, 224, 125, 0.16)");
    }
    for (let sy = 146; sy < room.h - 42; sy += 22) {
      for (let sx = 438; sx < 524; sx += 20) {
        if (hash2d(sx, sy) > 0.45) {
          px(ctx, sx, sy, 2, 2, "#a5d8ff");
        }
      }
    }
    // Золотой пиксельный медальон-сердце в центре моста (x: 480, y: 278 — место признания 30 декабря!)
    pixelDisc(ctx, 480, 278, 46, 30, "#2b1e3d", 2);
    pixelRing(ctx, 480, 278, 44, 28, 4, 3, "#ffd43b", 2);
    pixelDisc(ctx, 480, 278, 34, 21, "#3b1f3b", 2);
    // Крупное пиксельное сердце в центре моста
    pixelDisc(ctx, 471, 273, 10, 8, "#ff4d6d", 2);
    pixelDisc(ctx, 489, 273, 10, 8, "#ff4d6d", 2);
    px(ctx, 465, 276, 30, 8, "#ff4d6d");
    px(ctx, 470, 284, 20, 5, "#ff4d6d");
    px(ctx, 476, 289, 8, 4, "#ff4d6d");
    px(ctx, 468, 270, 5, 3, "#ffb3c6");

    // Северная стена Серёжи (Йошкар-Ола: графитово-синяя стена + кирпичный акцент)
    px(ctx, 32, 0, 392, 34, "#151c2b");
    if (PK && PK.brickWall) {
      PK.brickWall(ctx, 32, 34, 392, 90, {
        out: "#1d2436",
        base: "#33415c",
        shade: "#28334a",
        hi: "#46587a",
        mortar: "#20293d",
      }, 2);
    } else {
      px(ctx, 32, 34, 392, 90, "#33415c");
    }
    px(ctx, 32, 122, 392, 12, "#241912");

    // Зимнее окно Серёжи в Йошкар-Оле (x: 84..212, y: 42..108)
    px(ctx, 80, 40, 136, 72, "#241812");
    px(ctx, 84, 44, 128, 64, "#16294a");
    px(ctx, 84, 86, 128, 22, "#2a3b59");
    // Снежные крыши Йошкар-Олы и тёплые окошки домов вдалеке
    px(ctx, 92, 74, 34, 30, "#23293d");
    px(ctx, 90, 72, 38, 4, "#e8f2ff");
    px(ctx, 138, 68, 42, 36, "#1f2536");
    px(ctx, 136, 66, 46, 4, "#e8f2ff");
    px(ctx, 100, 82, 6, 6, "#ffd43b");
    px(ctx, 150, 78, 6, 6, "#ffd43b");
    px(ctx, 162, 86, 6, 6, "#ffa94d");
    px(ctx, 146, 44, 4, 64, "#d9c8b4");
    px(ctx, 84, 76, 128, 3, "#d9c8b4");
    px(ctx, 76, 108, 144, 6, "#6e472b");

    // Часы Йошкар-Олы (20:00) и полароид из «Орлёнка» над столом Серёжи
    pixelDisc(ctx, 250, 62, 13, 13, "#241812", 2);
    pixelDisc(ctx, 250, 62, 10, 10, "#f8f4ea", 2);
    pixelSeg(ctx, 250, 62, 250, 55, 2, "#1f2430");
    pixelSeg(ctx, 250, 62, 244, 66, 2, "#d9480f");
    drawPolaroidMini(ctx, 372, 54, "zvezdny");

    // Северная стена Таи (Иркутск +5 часов: тёплые сливочно-персиковые панели и гирлянды)
    px(ctx, 536, 0, 392, 34, "#241829");
    px(ctx, 536, 34, 392, 90, "#ebd9c8");
    for (let wx = 556; wx < 920; wx += 36) {
      px(ctx, wx, 34, 2, 90, "#d6bfa9");
    }
    px(ctx, 536, 34, 392, 6, "#b89b82");
    px(ctx, 536, 122, 392, 12, "#6e4932");

    // Зимнее сибирское окно Таи в Иркутске с заснеженными соснами и звёздной ночью (x: 748..876)
    px(ctx, 744, 40, 136, 72, "#4a2e1e");
    px(ctx, 748, 44, 128, 64, "#0f1c38");
    pixelDisc(ctx, 844, 58, 7, 7, "#fff3bf", 2);
    // Заснеженные сибирские ели за окном Иркутска
    [772, 804, 836].forEach((tx, ti) => {
      px(ctx, tx - 14, 88 - ti * 3, 28, 16, "#1a4731");
      px(ctx, tx - 10, 76 - ti * 3, 20, 14, "#235c3f");
      px(ctx, tx - 8, 74 - ti * 3, 16, 4, "#eef6ff");
      px(ctx, tx - 12, 86 - ti * 3, 24, 4, "#eef6ff");
    });
    px(ctx, 748, 100, 128, 8, "#e8f2ff");
    px(ctx, 810, 44, 4, 64, "#f5ede2");
    px(ctx, 748, 76, 128, 3, "#f5ede2");
    px(ctx, 740, 108, 144, 6, "#8c5c3c");

    // Часы Иркутска (+5 часов -> 01:00 ночи!) и полароид у Таи
    pixelDisc(ctx, 710, 62, 13, 13, "#4a2e1e", 2);
    pixelDisc(ctx, 710, 62, 10, 10, "#fff9f0", 2);
    pixelSeg(ctx, 710, 62, 710, 55, 2, "#1f2430");
    pixelSeg(ctx, 710, 62, 715, 57, 2, "#e03131");
    drawPolaroidMini(ctx, 564, 54, "zvezdny");

    // Центральная новогодняя звёздная арка портала (x: 424..536, y: 18..134)
    px(ctx, 420, 22, 120, 112, "#1b1433");
    px(ctx, 426, 28, 108, 106, "#261c47");
    px(ctx, 426, 28, 108, 4, "#ffd43b");
    px(ctx, 426, 28, 4, 106, "#ffd43b");
    px(ctx, 530, 28, 4, 106, "#ffd43b");
    pixelRing(ctx, 480, 78, 34, 24, 4, 3, "#f59f00", 2);
    pixelDisc(ctx, 480, 78, 26, 18, "#151d3b", 2);
    // Стрелки новогодних курантов без минуты полночь 30 декабря!
    pixelSeg(ctx, 480, 78, 480, 65, 2, "#ffe066");
    pixelSeg(ctx, 480, 78, 474, 68, 2, "#ff6b8b");
    px(ctx, 479, 77, 3, 3, "#ffffff");

    // Уютные ковры у кровати Серёжи и кресла Таи
    if (PK && PK.carpet) {
      PK.carpet(ctx, 188, 304, 114, 62, { base: "#2b4c7e", border: "#d9a75c", out: "#182842" }, 2);
      PK.carpet(ctx, 660, 304, 118, 64, { base: "#a64452", border: "#f5dfb8", out: "#4a1c24" }, 2);
    }

    drawRoomPerimeter(ctx, room, {
      wallOut: "#151926",
      wallCut: "#252c40",
      wallTrim: "#4e5b7d",
      doorGlass: "#8ecae6",
      matPal: { base: "#7a2e3a", border: "#ffe066", out: "#2e1218" },
    });

    px(ctx, 32, 134, room.w - 64, 6, "rgba(16, 18, 32, 0.25)");
    return c;
  }

  const DISTANCE_NY_ROOM = {
    id: "distance_ny",
    title: "ЙОШКАР-ОЛА ↔ ИРКУТСК • ПРЕДНОВОГОДНЯЯ НОЧЬ 30 ДЕКАБРЯ 2025",
    w: 960,
    h: 520,
    spawnX: 480,
    spawnY: 432,
    floorColor: "#8c5836",
    bgColor: "#0e1322",
    labels: [
      { x: 184, y: 34, text: "ЙОШКАР-ОЛА · СЕРЁЖА", color: "#a5d8ff", size: 12, outline: "#141c2e" },
      { x: 480, y: 34, text: "4 000 КМ · 30.12.2025", color: "#ffe066", size: 12, outline: "#1f1436" },
      { x: 776, y: 34, text: "ИРКУТСК (+5 Ч) · ТАЯ", color: "#ffd8a8", size: 12, outline: "#2e1a14" },
      { x: 480, y: 478, text: "ВЫХОД НА ЗИМНЮЮ ДОРОГУ", color: "#fff5e0", size: 12, outline: "#161d2e" },
    ],
    colliders: [
      { x: 0, y: 0, w: 960, h: 134 },
      { x: 0, y: 0, w: 32, h: 520 },
      { x: 928, y: 0, w: 32, h: 520 },
      { x: 0, y: 488, w: 422, h: 32 },
      { x: 538, y: 488, w: 422, h: 32 },
      // Рабочий стол Серёжи с ноутбуком (точка ny_call_desk 302, 228 полностью свободна!)
      { x: 242, y: 146, w: 122, h: 56 },
      // Кровать Серёжи слева внизу
      { x: 56, y: 294, w: 118, h: 78 },
      // Праздничная новогодняя ёлка (точка ny_tree 636, 238 полностью свободна!)
      { x: 608, y: 152, w: 56, h: 60 },
      // Стол Таи с ноутбуком и чаем
      { x: 694, y: 146, w: 118, h: 56 },
      // Уютное кресло Таи справа внизу
      { x: 804, y: 298, w: 84, h: 74 },
    ],
    interactables: [
      {
        id: "ny_confess_spot",
        kind: "story_spot",
        shortLabel: "30 ДЕКАБРЯ 2025",
        x: 480,
        y: 278,
        radius: 76,
        badge: "30 ДЕКАБРЯ 2025 · МЫ ВМЕСТЕ!",
        title: "30 декабря 2025 · Начать встречаться!",
        actionText: "МЫ ВМЕСТЕ!",
      },
      {
        id: "ny_tree",
        kind: "cafe_treat",
        treat: "ny_tree",
        shortLabel: "ЗАЖЕЧЬ ЁЛКУ",
        x: 636,
        y: 238,
        radius: 68,
        badge: "НОВОГОДНЯЯ НОЧЬ",
        title: "Зажечь новогоднюю ёлку",
        actionText: "ЗАЖЕЧЬ",
        bubble: "Раз-два-три — ёлочка гори! Первый Новый год, который мы встречаем как пара!",
      },
      {
        id: "ny_call_desk",
        kind: "flavor",
        shortLabel: "НОЧНОЙ ЗВОНОК",
        x: 302,
        y: 228,
        radius: 68,
        badge: "ЙОШКАР-ОЛА ↔ ИРКУТСК (+5 Ч)",
        title: "Ночной звонок через часовые пояса",
        actionText: "ПОЗВОНИТЬ",
        bubble: "Целый год звонков и переписок каждый день — ни тысячи километров, ни +5 часов не помешали!",
      },
      {
        id: "exit",
        kind: "exit",
        x: 480,
        y: 462,
        radius: 56,
        badge: "ВЫХОД",
        title: "Выйти на зимний маршрут между городами",
        actionText: "ВЫЙТИ",
      },
    ],
    drawBackground(ctx, t) {
      if (!distanceNyStaticCanvas) distanceNyStaticCanvas = buildDistanceNyStatic(this);
      px(ctx, -260, -260, this.w + 520, this.h + 520, this.bgColor);
      ctx.drawImage(distanceNyStaticCanvas, 0, 0);

      // Падающие снежинки за окнами обоих городов
      for (let i = 0; i < 8; i++) {
        const sy1 = 48 + Math.floor((t * 16 + i * 11) % 54);
        const sx1 = 92 + ((i * 31) % 112);
        px(ctx, sx1, sy1, 2, 2, "#ffffff");
        const sy2 = 48 + Math.floor((t * 19 + i * 13) % 50);
        const sx2 = 756 + ((i * 29) % 112);
        px(ctx, sx2, sy2, 2, 2, "#ffffff");
      }

      // Светящаяся золотая дуга связи между экранами ноутбуков Серёжи и Таи через портал!
      for (let i = 0; i < 11; i++) {
        const ph = ((t * 0.55 + i / 11) % 1);
        const bx = Math.round(312 + (742 - 312) * ph);
        const by = Math.round(156 - Math.sin(ph * Math.PI) * 58);
        px(ctx, bx, by, 3, 3, i % 2 === 0 ? "#ffe066" : "#ff8787");
      }

      // Тёплые новогодние гирлянды вдоль стен обеих комнат
      for (let gx = 48; gx < 414; gx += 24) {
        const col = Math.sin(t * 4 + gx) > 0 ? "#ffd43b" : "#74c0fc";
        px(ctx, gx, 38 + (gx % 3) * 2, 4, 4, col);
      }
      for (let gx = 548; gx < 914; gx += 22) {
        const col = Math.sin(t * 4.4 + gx) > 0 ? "#ffe066" : "#ff6b8b";
        px(ctx, gx, 38 + (gx % 3) * 2, 4, 4, col);
      }
    },
    getDepthObjects(t) {
      return [
        // Стол Серёжи в Йошкар-Оле с горящим экраном видеозвонка и гитарой рядом (y: 202)
        {
          y: 202,
          draw: (c) => {
            drawRoomShadow(c, 302, 202, 62, 9);
            px(c, 242, 148, 122, 52, "#29180e");
            px(c, 246, 152, 114, 16, "#a66c43");
            px(c, 246, 152, 114, 3, "#cfa074");
            px(c, 246, 168, 114, 30, "#633d24");
            // Ноутбук со звонком
            px(c, 286, 134, 32, 22, "#1c2230");
            px(c, 288, 136, 28, 16, "#4dabf7");
            px(c, 298, 140, 8, 6, "#ff6b8b");
            px(c, 284, 156, 36, 5, "#868e96");
            // Настольная тёплая лампа и кружка
            px(c, 256, 138, 12, 8, "#f59f00");
            px(c, 260, 146, 4, 10, "#3b2818");
            px(c, 334, 148, 8, 9, "#e8590c");
            px(c, 336, 149, 4, 3, "#fff5f5");
            // Гитара у окна Серёжи
            drawRoomShadow(c, 74, 202, 13, 5);
            pixelDisc(c, 74, 190, 10, 8, "#3b2112", 2);
            pixelDisc(c, 74, 190, 8, 6, "#b86b35", 2);
            pixelSeg(c, 74, 158, 74, 186, 3, "#3b2112");
          },
        },
        // Стол Таи в Иркутске с ноутбуком, лампой и чашкой горячего сибирского чая (y: 202)
        {
          y: 202,
          draw: (c) => {
            drawRoomShadow(c, 752, 202, 60, 9);
            px(c, 694, 148, 118, 52, "#3d2618");
            px(c, 698, 152, 110, 16, "#e3bc8e");
            px(c, 698, 152, 110, 3, "#f7dfc2");
            px(c, 698, 168, 110, 30, "#a87c51");
            // Ноутбук Таи
            px(c, 732, 134, 32, 22, "#2b3040");
            px(c, 734, 136, 28, 16, "#74c0fc");
            px(c, 744, 140, 8, 6, "#ff4d6d");
            px(c, 730, 156, 36, 5, "#adb5bd");
            // Кружка ягодного чая с паром
            px(c, 708, 148, 9, 9, "#fff0f6");
            px(c, 710, 150, 5, 4, "#c2255c");
            const st = Math.round(Math.sin(t * 5) * 2);
            px(c, 711 + st, 140, 2, 5, "rgba(255,255,255,0.55)");
          },
        },
        // Нарядная новогодняя ёлка с сияющей звездой и шарами (cx: 636, base y: 212)
        {
          y: 212,
          draw: (c) => {
            drawRoomShadow(c, 636, 212, 30, 9);
            // Подарки под ёлкой
            px(c, 616, 198, 14, 12, "#c92a2a");
            px(c, 621, 198, 3, 12, "#ffd43b");
            px(c, 644, 200, 14, 11, "#1c7ed6");
            px(c, 649, 200, 3, 11, "#fff3bf");
            px(c, 632, 196, 8, 14, "#4a2c18");
            // Ярусы пушистой хвои
            const tiers = [
              [636, 188, 28, 13],
              [636, 172, 23, 12],
              [636, 156, 18, 11],
              [636, 142, 12, 9],
            ];
            for (let i = 0; i < tiers.length; i++) {
              const tr = tiers[i];
              pixelDisc(c, tr[0], tr[1], tr[2] + 2, tr[3] + 2, "#10291b", 2);
              pixelDisc(c, tr[0], tr[1], tr[2], tr[3], "#1f5e39", 2);
              pixelDisc(c, tr[0] - 3, tr[1] - 2, Math.round(tr[2] * 0.68), Math.round(tr[3] * 0.65), "#338552", 2);
            }
            // Мерцающие ёлочные игрушки
            const bulbs = [
              [622, 188, "#ff4d6d"], [648, 186, "#ffd43b"], [634, 176, "#38bdf8"],
              [626, 166, "#ffd43b"], [645, 168, "#ff6b8b"], [636, 154, "#fff3bf"],
            ];
            for (let b = 0; b < bulbs.length; b++) {
              const on = Math.sin(t * 5.2 + b * 1.4) > -0.2;
              px(c, bulbs[b][0], bulbs[b][1], 4, 4, on ? bulbs[b][2] : "#a68b3c");
            }
            // Золотая макушка-звезда
            px(c, 633, 126, 6, 10, "#ffd43b");
            px(c, 631, 129, 10, 4, "#ffd43b");
            px(c, 635, 129, 2, 4, "#ffffff");
          },
        },
        // Уютная кровать Серёжи слева (y: 372)
        {
          y: 372,
          draw: (c) => {
            drawRoomShadow(c, 115, 372, 62, 10);
            px(c, 56, 290, 118, 82, "#29180e");
            px(c, 60, 294, 18, 74, "#6e4327");
            px(c, 78, 298, 92, 68, "#264673");
            px(c, 78, 298, 92, 14, "#3b669e");
            // Подушка и клетчатый плед
            px(c, 80, 304, 24, 54, "#f5efe6");
            px(c, 116, 300, 46, 64, "#9c3628");
            px(c, 134, 300, 10, 64, "#d97b43");
          },
        },
        // Уютное кресло и торшер Таи справа (y: 372)
        {
          y: 372,
          draw: (c) => {
            drawRoomShadow(c, 846, 372, 44, 9);
            px(c, 804, 298, 84, 72, "#4a2c1d");
            px(c, 808, 302, 76, 22, "#f2dec4");
            px(c, 808, 324, 76, 40, "#e3c5a1");
            px(c, 824, 316, 24, 18, "#d95b72");
            // Тёплый торшер рядом с креслом
            px(c, 896, 268, 4, 98, "#5c3d24");
            px(c, 886, 252, 24, 18, "#ffe082");
            px(c, 890, 255, 16, 6, "#fff9db");
          },
        },
      ];
    },
    drawOverlay(ctx, t) {
      const p = 0.9 + 0.1 * Math.sin(t * 3.2);
      pixelLightPool(ctx, 480, 278, 88, 56, "255, 212, 118", 0.16 * p);
      pixelLightPool(ctx, 636, 188, 72, 46, "255, 224, 130", 0.14 * p);
      pixelLightPool(ctx, 302, 178, 66, 40, "130, 200, 255", 0.11 * p);
      pixelLightPool(ctx, 752, 178, 66, 40, "255, 214, 165", 0.12 * p);
    },
  };

  /* ==========================================================================
     3. ЙОШКАР-ОЛА • УЮТНАЯ КОФЕЙНЯ У НАБЕРЕЖНОЙ БРЮГГЕ — 920×480
     ========================================================================== */
  let yoshkarVisitStaticCanvas = null;

  function drawBrugesGablesWindow(ctx, wx, wy, ww, wh) {
    px(ctx, wx - 4, wy - 4, ww + 8, wh + 8, "#2e1c12");
    px(ctx, wx, wy, ww, wh, "#99cef2");
    px(ctx, wx, wy, ww, 18, "#cdeaff");
    // Река Малая Кокшага со снежно-весенним берегом внизу окна
    px(ctx, wx, wy + wh - 16, ww, 16, "#4682b4");
    px(ctx, wx, wy + wh - 18, ww, 3, "#eef6ff");

    // Ступенчатые фламандские кирпичные домики Набережной Брюгге!
    const houses = [
      { dx: 6, w: 34, col: "#c24e36", roof: "#7a2318", h: 38 },
      { dx: 40, w: 36, col: "#e0a23a", roof: "#8c5218", h: 44 },
      { dx: 76, w: 34, col: "#3d825e", roof: "#1f4d36", h: 36 },
      { dx: 110, w: 36, col: "#b53f52", roof: "#631d29", h: 42 },
      { dx: 146, w: 34, col: "#d97a38", roof: "#7d3b14", h: 38 },
    ];
    for (let i = 0; i < houses.length; i++) {
      const hs = houses[i];
      if (hs.dx >= ww - 10) break;
      const bw = Math.min(hs.w, ww - hs.dx - 4);
      if (bw < 14) continue;
      const base = wy + wh - 18;
      const top = base - hs.h;
      px(ctx, wx + hs.dx, top + 12, bw, hs.h - 12, hs.col);
      // Ступенчатый фронтон Брюгге с белой каменной окантовкой
      px(ctx, wx + hs.dx + 3, top + 8, bw - 6, 5, hs.col);
      px(ctx, wx + hs.dx + 7, top + 4, bw - 14, 5, hs.col);
      px(ctx, wx + hs.dx + 11, top, Math.max(4, bw - 22), 5, "#ffffff");
      px(ctx, wx + hs.dx + 3, top + 7, bw - 6, 2, "#ffffff");
      // Белые стрельчатые окошки домиков
      for (let ox = wx + hs.dx + 6; ox < wx + hs.dx + bw - 8; ox += 11) {
        px(ctx, ox, top + 17, 6, 9, "#ffffff");
        px(ctx, ox + 1, top + 18, 4, 7, "#364f6b");
      }
    }
    // Деревянный переплёт арочного окна кофейни
    px(ctx, wx + Math.round(ww / 2) - 2, wy, 4, wh, "#ede0cc");
    px(ctx, wx, wy + Math.round(wh * 0.52), ww, 3, "#ede0cc");
    px(ctx, wx - 6, wy + wh + 2, ww + 12, 6, "#73482a");
  }

  function buildYoshkarVisitStatic(room) {
    const PK = window.PixelKit;
    const c = document.createElement("canvas");
    c.width = room.w;
    c.height = room.h;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    if (PK && PK.plankFloor) {
      PK.plankFloor(ctx, 32, 134, room.w - 64, room.h - 166, PK.PAL.wood.warm, 2);
    } else {
      px(ctx, 32, 134, room.w - 64, room.h - 166, "#9c633b");
    }

    // Потолочные дубовые балки и тёплая кирпичная кладка кофейни
    px(ctx, 32, 0, room.w - 64, 32, "#241610");
    if (PK && PK.brickWall) {
      PK.brickWall(ctx, 32, 32, room.w - 64, 92, PK.PAL.wall.terraBrick, 2);
    } else {
      px(ctx, 32, 32, room.w - 64, 92, "#b55d43");
    }
    px(ctx, 32, 122, room.w - 64, 12, "#3d2315");
    px(ctx, 32, 122, room.w - 64, 2, "#8c5738");

    // Панорамные окна с видом на пряничную Набережную Брюгге!
    drawBrugesGablesWindow(ctx, 74, 42, 184, 68);
    drawBrugesGablesWindow(ctx, 646, 42, 196, 68);

    // Меловая доска меню по центру над стойкой бариста (x: 316..576, y: 38..96)
    px(ctx, 316, 38, 260, 58, "#331e12");
    px(ctx, 320, 42, 252, 50, "#1f3029");
    px(ctx, 324, 46, 244, 2, "#3c594d");
    [58, 68, 78].forEach((my, idx) => {
      px(ctx, 338, my, 112 - idx * 14, 2, "rgba(235, 247, 238, 0.48)");
      px(ctx, 482, my, 66, 2, "rgba(255, 224, 130, 0.56)");
    });

    // Уютный ковёр у столика с видом на Брюгге
    if (PK && PK.carpet) {
      PK.carpet(ctx, 648, 214, 156, 108, { base: "#6e2b32", border: "#ebd1a7", out: "#331317" }, 2);
    }

    drawRoomPerimeter(ctx, room, {
      wallOut: "#211512",
      wallCut: "#38241e",
      wallTrim: "#6e493a",
      doorGlass: "#8ecae6",
      matPal: { base: "#8c3b2b", border: "#f5e3c4", out: "#381710" },
    });

    px(ctx, 32, 134, room.w - 64, 6, "rgba(22, 14, 12, 0.25)");
    return c;
  }

  const YOSHKAR_VISIT_ROOM = {
    id: "yoshkar_visit",
    title: "ЙОШКАР-ОЛА • КОФЕЙНЯ У НАБЕРЕЖНОЙ БРЮГГЕ",
    w: 920,
    h: 480,
    spawnX: 460,
    spawnY: 396,
    floorColor: "#9c633b",
    bgColor: "#1a1110",
    labels: [
      { x: 166, y: 34, text: "ВИД НА НАБЕРЕЖНУЮ БРЮГГЕ", color: "#ffe8b3", size: 12, outline: "#2b1710" },
      { x: 446, y: 34, text: "КОФЕЙНЯ · ТАЯ В ЙОШКАР-ОЛЕ!", color: "#ffe066", size: 12, outline: "#261610" },
      { x: 726, y: 196, text: "СТОЛИК У ОКНА НА БРЮГГЕ", color: "#ffd8a8", size: 12, outline: "#2e1618" },
      { x: 460, y: 442, text: "ВЫХОД НА БРЮГГЕ", color: "#fff5e0", size: 12, outline: "#2b1712" },
    ],
    colliders: [
      { x: 0, y: 0, w: 920, h: 134 },
      { x: 0, y: 0, w: 32, h: 480 },
      { x: 888, y: 0, w: 32, h: 480 },
      { x: 0, y: 448, w: 402, h: 32 },
      { x: 518, y: 448, w: 402, h: 32 },
      // Книжный стеллаж слева
      { x: 58, y: 148, w: 84, h: 74 },
      // Барная стойка и витрина с десертами (точка yo_order 418, 232 свободна!)
      { x: 256, y: 144, w: 322, h: 60 },
      // Круглый гостевой столик слева внизу
      { x: 178, y: 318, w: 54, h: 34 },
      // Спинка диванчика и основание столика у окна (точка yo_table 726, 268 полностью проходима!)
      { x: 660, y: 206, w: 132, h: 20 },
      { x: 706, y: 288, w: 40, h: 16 },
    ],
    interactables: [
      {
        id: "yo_order",
        kind: "cafe_order",
        shop: "coffee",
        shortLabel: "РАФ И ДЕСЕРТ",
        x: 418,
        y: 232,
        radius: 70,
        badge: "БАРИСТА",
        title: "Взять горячий раф и десерт",
        actionText: "ЗАКАЗАТЬ",
      },
      {
        id: "yo_table",
        kind: "cafe_sit",
        seatKind: "bruges_table",
        shortLabel: "СТОЛИК НА БРЮГГЕ",
        x: 726,
        y: 268,
        seatY: 254,
        radius: 104,
        badge: "У ОКНА НА БРЮГГЕ",
        title: "Сесть за столик у окна на Брюгге",
        actionText: "ПРИСЕСТЬ",
      },
      {
        id: "exit",
        kind: "exit",
        x: 460,
        y: 426,
        radius: 54,
        badge: "ВЫХОД",
        title: "Выйти гулять на Набережную Брюгге",
        actionText: "ВЫЙТИ",
      },
    ],
    drawBackground(ctx, t, player) {
      if (!yoshkarVisitStaticCanvas) yoshkarVisitStaticCanvas = buildYoshkarVisitStatic(this);
      px(ctx, -260, -260, this.w + 520, this.h + 520, this.bgColor);
      ctx.drawImage(yoshkarVisitStaticCanvas, 0, 0);

      // Тёплая гирлянда лампочек под потолочными балками
      for (let lx = 58; lx < this.w - 58; lx += 32) {
        const on = Math.sin(t * 3.1 + lx * 0.04) > -0.3;
        px(ctx, lx, 28 + (lx % 3), 4, 5, on ? "#ffe082" : "#cfa253");
      }

      // Бариста за эспрессо-стойкой машет паре
      const near = player && Math.hypot(player.x - 418, player.y - 232) < 115;
      drawCuteShopkeeper(ctx, 474, 114, t, near, {
        hair: "#3d2518",
        apron: "#245c42",
        shirt: "#f5efe6",
      });
    },
    getDepthObjects(t) {
      const sway = Math.sin(t * 2.0);
      return [
        // Книжно-кофейный стеллаж слева (y: 222)
        {
          y: 222,
          draw: (c) => {
            drawRoomShadow(c, 100, 222, 44, 7);
            px(c, 58, 146, 84, 76, "#2e1a10");
            px(c, 62, 150, 76, 68, "#6e4326");
            [170, 192, 214].forEach((sy, r) => {
              px(c, 62, sy, 76, 4, "#3b2214");
              for (let bx = 68; bx < 128; bx += 14) {
                const col = ["#c94b4b", "#3d82b8", "#e6b83c", "#4b9e66"][(bx + r) % 4];
                px(c, bx, sy - 13, 9, 13, col);
                px(c, bx + 2, sy - 12, 3, 10, "#fff5e6");
              }
            });
          },
        },
        // Стеклянная витрина с десертами и дубовая стойка с медной кофемашиной (y: 204)
        {
          y: 204,
          draw: (c) => {
            drawRoomShadow(c, 418, 204, 162, 10);
            // Витрина с чизкейками и круассанами (256..386)
            px(c, 256, 144, 130, 60, "#2e1b10");
            px(c, 260, 148, 122, 30, "#c5ebf7");
            px(c, 262, 150, 118, 8, "#e6f8ff");
            px(c, 260, 163, 122, 3, "#8c5735");
            for (let dx = 268; dx < 370; dx += 24) {
              px(c, dx, 155, 15, 7, "#ff7aa2");
              px(c, dx + 2, 153, 11, 3, "#fff5f8");
              px(c, dx, 168, 15, 8, "#d9822b");
            }
            px(c, 260, 180, 122, 20, "#704528");
            // Дубовый бар и медная эспрессо-машина (386..578)
            px(c, 386, 144, 192, 60, "#2e1b10");
            px(c, 390, 148, 184, 14, "#d9a773");
            px(c, 390, 148, 184, 3, "#f5d2a9");
            px(c, 390, 162, 184, 38, "#734628");
            px(c, 404, 118, 52, 32, "#291f1e");
            px(c, 407, 121, 46, 26, "#c96e3a");
            px(c, 409, 123, 42, 4, "#f2a46d");
            // Ароматный пар над эспрессо-машиной
            const st = Math.round(Math.sin(t * 4.5) * 2);
            px(c, 428 + st, 108 - Math.floor((t * 10) % 7), 3, 5, "rgba(255,255,255,0.5)");
            // Стопка стаканчиков рафа
            [534, 548, 562].forEach((cx0, i) => {
              px(c, cx0, 132 - i * 2, 10, 16 + i * 2, "#f5efe6");
              px(c, cx0, 138 - i, 10, 5, "#c97a4b");
            });
          },
        },
        // Северный бархатный диванчик у окна на Брюгге (y: 230 — позади сидящей пары!)
        {
          y: 230,
          draw: (c) => {
            drawRoomShadow(c, 726, 232, 68, 7);
            px(c, 660, 204, 132, 26, "#3b1b1e");
            px(c, 664, 208, 124, 18, "#9e3340");
            px(c, 664, 208, 124, 4, "#c95360");
          },
        },
        // Столик со свечой и двумя чашками рафа у окна на Брюгге (y: 278 — перед коленями сидящей пары!)
        {
          y: 278,
          draw: (c) => {
            drawRoomShadow(c, 726, 298, 28, 7);
            px(c, 721, 274, 10, 24, "#3b2213");
            pixelDisc(c, 726, 272, 36, 18, "#3b2213", 2);
            pixelDisc(c, 726, 270, 32, 15, "#b87a48", 2);
            pixelDisc(c, 726, 268, 25, 11, "#d99d68", 2);
            // Две чашки рафа и живая свеча
            px(c, 706, 264, 8, 7, "#fff8f0");
            px(c, 708, 265, 4, 3, "#a66c43");
            px(c, 738, 264, 8, 7, "#fff8f0");
            px(c, 740, 265, 4, 3, "#a66c43");
            px(c, 724, 258, 5, 9, "#fff5e4");
            px(c, 725, 254 + (Math.sin(t * 9) > 0 ? -1 : 0), 3, 4, "#ffd43b");
          },
        },
        // Круглый гостевой столик слева внизу (y: 350) и кашпо
        {
          y: 350,
          draw: (c) => {
            drawRoomShadow(c, 205, 352, 26, 7);
            pixelDisc(c, 205, 336, 26, 15, "#3b2213", 2);
            pixelDisc(c, 205, 334, 22, 12, "#b87a48", 2);
            px(c, 195, 328, 7, 6, "#ffffff");
            px(c, 210, 330, 7, 6, "#ffffff");
            drawPottedPlant(c, 70, 392, sway, true);
            drawPottedPlant(c, 852, 392, -sway, true);
          },
        },
      ];
    },
    drawOverlay(ctx, t) {
      const p = 0.9 + 0.1 * Math.sin(t * 2.6);
      pixelLightPool(ctx, 418, 208, 122, 48, "255, 224, 168", 0.11 * p);
      pixelLightPool(ctx, 726, 266, 82, 48, "255, 212, 140", 0.15 * p);
    },
  };

  /* ==========================================================================
     4. 20 АПРЕЛЯ • ОРЛЁНОК И ЗНАМЕННАЯ ГРУППА — 1000×540
     ========================================================================== */
  let orlyonokFlagStaticCanvas = null;

  function buildOrlyonokFlagStatic(room) {
    const PK = window.PixelKit;
    const c = document.createElement("canvas");
    c.width = room.w;
    c.height = room.h;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    // Светлая солнечная травертиновая площадь Знаменной группы
    if (PK && PK.tileFloor) {
      PK.tileFloor(ctx, 32, 134, room.w - 64, room.h - 166, {
        tileSize: 20,
        c1: "#e6dfd1",
        c2: "#dbd2c1",
        grout: "#b8ae9c",
        hi: "#f5efe4",
      }, 2);
    } else {
      px(ctx, 32, 134, room.w - 64, room.h - 166, "#e3dccd");
    }

    // Торжественная ало-золотая ковровая дорожка Знаменной группы (x: 428..572, y: 202..474)
    px(ctx, 424, 202, 152, 274, "#4a1219");
    px(ctx, 428, 204, 144, 270, "#b82032");
    px(ctx, 434, 204, 6, 270, "#f2c249");
    px(ctx, 560, 204, 6, 270, "#f2c249");
    px(ctx, 444, 208, 112, 262, "#cf293d");
    for (let cy = 220; cy < 466; cy += 28) {
      px(ctx, 435, cy, 4, 10, "#fff3bf");
      px(ctx, 561, cy, 4, 10, "#fff3bf");
    }

    // Весенняя морская панорама «Орлёнка» на севере (y: 0..134)
    px(ctx, 32, 0, room.w - 64, 44, "#74c0fc");
    px(ctx, 32, 28, room.w - 64, 22, "#a5d8ff");
    // Пушистые весенние облака
    [[140, 22, 46, 11], [340, 18, 56, 12], [680, 20, 52, 11], [860, 24, 40, 10]].forEach((cl) => {
      pixelDisc(ctx, cl[0], cl[1], cl[2], cl[3], "#ffffff", 2);
      pixelDisc(ctx, cl[0] + 10, cl[1] + 3, Math.round(cl[2] * 0.7), Math.round(cl[3] * 0.7), "#e7f5ff", 2);
    });
    // Весеннее бирюзово-сапфировое Чёрное море
    px(ctx, 32, 50, room.w - 64, 58, "#1c7ed6");
    px(ctx, 32, 50, room.w - 64, 12, "#1864ab");
    px(ctx, 32, 82, room.w - 64, 26, "#22b8cf");

    // Южные кипарисы вдоль морской набережной
    [82, 118, 256, 744, 882, 918].forEach((cx0, idx) => {
      drawSouthernCypress(ctx, cx0, 112, idx % 2 === 0 ? 52 : 42, false);
    });

    // Беломраморная классическая балюстрада и колоннада «Орлёнка» (y: 102..134)
    px(ctx, 32, 102, room.w - 64, 8, "#868e96");
    px(ctx, 32, 104, room.w - 64, 5, "#f8f9fa");
    for (let bx = 44; bx < room.w - 44; bx += 18) {
      px(ctx, bx, 109, 8, 17, "#dee2e6");
      px(ctx, bx + 1, 109, 4, 17, "#ffffff");
      px(ctx, bx + 8, 111, 10, 13, "#22b8cf");
    }
    px(ctx, 32, 126, room.w - 64, 8, "#adb5bd");
    px(ctx, 32, 126, room.w - 64, 3, "#f1f3f5");

    // Весенние клумбы с алыми и золотыми тюльпанами по бокам площади
    [[74, 152, 136, 34], [790, 152, 136, 34], [74, 430, 136, 36], [790, 430, 136, 36]].forEach((bed) => {
      px(ctx, bed[0], bed[1], bed[2], bed[3], "#5c4d3c");
      px(ctx, bed[0] + 4, bed[1] + 4, bed[2] - 8, bed[3] - 8, "#2f7a3e");
      for (let tx = bed[0] + 12; tx < bed[0] + bed[2] - 12; tx += 16) {
        px(ctx, tx, bed[1] + 10, 5, 6, tx % 32 === 0 ? "#ff4d6d" : "#ffd43b");
        px(ctx, tx + 6, bed[1] + 18, 5, 6, tx % 32 === 0 ? "#ffd43b" : "#ff6b6b");
      }
    });

    // Парадная золотистая разметка строя на травертиновых плитах площади
    pixelRing(ctx, 500, 316, 138, 64, 4, 3, "#d4c39e", 2);

    drawRoomPerimeter(ctx, room, {
      wallOut: "#2b303a",
      wallCut: "#495057",
      wallTrim: "#adb5bd",
      doorGlass: "#74c0fc",
      matPal: { base: "#b82032", border: "#ffd43b", out: "#4a1219" },
    });

    px(ctx, 32, 134, room.w - 64, 5, "rgba(24, 34, 52, 0.18)");
    return c;
  }

  // Отрисовка парадной перевязи Знаменной группы поверх персонажа
  function drawCeremonialSashOverlay(ctx, cx, footY, liftBob) {
    const y0 = Math.round(footY - 26 - (liftBob || 0));
    pixelSeg(ctx, cx - 7, y0 - 6, cx + 7, y0 + 7, 3, "#ffffff");
    pixelSeg(ctx, cx - 7, y0 - 4, cx + 7, y0 + 9, 2, "#e03131");
    px(ctx, cx - 8, y0 - 6, 4, 4, "#ffd43b");
  }

  const ORLYONOK_FLAG_ROOM = {
    id: "orlyonok_flag",
    title: "20 АПРЕЛЯ • ОРЛЁНОК И ЗНАМЕННАЯ ГРУППА",
    w: 1000,
    h: 540,
    spawnX: 500,
    spawnY: 452,
    floorColor: "#e3dccd",
    bgColor: "#182438",
    labels: [
      { x: 500, y: 22, text: "20 АПРЕЛЯ · ПЛОЩАДЬ ЗНАМЕННОЙ ГРУППЫ «ОРЛЁНКА»", color: "#fff9db", size: 12, outline: "#183254" },
      { x: 214, y: 210, text: "ГОРН И БАРАБАН", color: "#ffe066", size: 12, outline: "#2b1d12" },
      { x: 748, y: 150, text: "МОРСКАЯ БАЛЮСТРАДА", color: "#d0ebff", size: 12, outline: "#183254" },
      { x: 500, y: 498, text: "ВЫХОД НА АЛЛЕЮ", color: "#fff5e0", size: 12, outline: "#262b36" },
    ],
    colliders: [
      { x: 0, y: 0, w: 1000, h: 134 },
      { x: 0, y: 0, w: 32, h: 540 },
      { x: 968, y: 0, w: 32, h: 540 },
      { x: 0, y: 508, w: 442, h: 32 },
      { x: 558, y: 508, w: 442, h: 32 },
      // Клумбы с тюльпанами
      { x: 74, y: 152, w: 136, h: 34 },
      { x: 790, y: 152, w: 136, h: 34 },
      { x: 74, y: 430, w: 136, h: 36 },
      { x: 790, y: 430, w: 136, h: 36 },
      // Центральный мраморный пьедестал главного флагштока (точка flag_ceremony 500, 292 полностью свободна!)
      { x: 462, y: 184, w: 76, h: 42 },
      // Парадная тумба с барабаном и горном слева
      { x: 184, y: 232, w: 60, h: 42 },
    ],
    interactables: [
      {
        id: "flag_ceremony",
        kind: "flag_minigame",
        gameId: "flag_ceremony",
        shortLabel: "ЗНАМЕННАЯ ГРУППА",
        x: 500,
        y: 292,
        radius: 78,
        badge: "20 АПРЕЛЯ · НАША МЕЧТА!",
        title: "Марш Знаменной группы · Наша мечта!",
        actionText: "МАРШ!",
      },
      {
        id: "flag_sea_view",
        kind: "flavor",
        shortLabel: "ЧЁРНОЕ МОРЕ",
        x: 748,
        y: 204,
        radius: 70,
        badge: "ВЕСЕННИЙ «ОРЛЁНОК»",
        title: "Смотреть на весеннее Чёрное море",
        actionText: "СМОТРЕТЬ",
        bubble: "20 апреля — ласковое весеннее море и мы вдвоём в парадной форме Знаменной группы!",
      },
      {
        id: "exit",
        kind: "exit",
        x: 500,
        y: 482,
        radius: 56,
        badge: "ВЫХОД",
        title: "Выйти на солнечную аллею «Орлёнка»",
        actionText: "ВЫЙТИ",
      },
    ],
    drawBackground(ctx, t) {
      if (!orlyonokFlagStaticCanvas) orlyonokFlagStaticCanvas = buildOrlyonokFlagStatic(this);
      px(ctx, -260, -260, this.w + 520, this.h + 520, this.bgColor);
      ctx.drawImage(orlyonokFlagStaticCanvas, 0, 0);

      // Солнечные блики на весенних волнах Чёрного моря
      for (let wx = 64; wx < 936; wx += 72) {
        const dx = Math.round(Math.sin(t * 2.8 + wx * 0.03) * 6);
        px(ctx, wx + dx, 64 + (wx % 18), 18, 2, "#a5d8ff");
        px(ctx, wx - dx + 14, 90 + (wx % 10), 22, 2, "#e3fafc");
      }
    },
    getDepthObjects(t, _player, opts) {
      const wave = Math.round(Math.sin(t * 4.2) * 3);
      const gymActive = opts && opts.gymLive && opts.gymLive.gameId === "flag_ceremony";
      const prog = window.__flagRaised
        ? 1
        : (gymActive && typeof window.__flagCeremonyProgress === "number" ? window.__flagCeremonyProgress : 0.35);

      return [
        // Боковые парадные флагштоки лагерей «Орлёнка» (x: 344 и x: 656, y: 204)
        {
          y: 204,
          draw: (c) => {
            [
              { x: 344, col: "#1c7ed6", trim: "#ffd43b" },
              { x: 656, col: "#e8590c", trim: "#fff3bf" },
            ].forEach((fp) => {
              drawRoomShadow(c, fp.x, 204, 18, 6);
              px(c, fp.x - 14, 192, 28, 12, "#868e96");
              px(c, fp.x - 12, 194, 24, 8, "#f1f3f5");
              px(c, fp.x - 2, 48, 4, 146, "#dee2e6");
              px(c, fp.x - 1, 48, 2, 146, "#ffffff");
              px(c, fp.x - 3, 44, 6, 6, "#ffd43b");
              // Развевающийся флаг лагеря
              px(c, fp.x + 2, 52, 22, 16, fp.col);
              px(c, fp.x + 24, 52 + Math.round(wave * 0.5), 14, 16, fp.col);
              px(c, fp.x + 8, 57, 6, 6, fp.trim);
            });
          },
        },
        // Главный мраморно-латунный пьедестал и поднимающееся знамя ВДЦ «Орлёнок» (cx: 500, y: 224)
        {
          y: 224,
          draw: (c) => {
            drawRoomShadow(c, 500, 224, 42, 10);
            px(c, 462, 194, 76, 30, "#495057");
            px(c, 466, 198, 68, 22, "#f1f3f5");
            px(c, 474, 186, 52, 14, "#adb5bd");
            px(c, 478, 188, 44, 10, "#ffffff");
            px(c, 486, 192, 28, 4, "#f59f00");
            // Высокий золочёный флагшток
            px(c, 497, 34, 6, 154, "#8c6d1f");
            px(c, 498, 34, 4, 154, "#ffd43b");
            px(c, 499, 34, 2, 154, "#fff9db");
            pixelDisc(c, 500, 30, 6, 6, "#ffd43b", 2);
            px(c, 499, 24, 2, 6, "#fff9db");

            // Ало-золотое Знамя «Орлёнка» поднимается вверх по мере синхронных тактов!
            const flagY = Math.round(142 - prog * 102);
            px(c, 503, flagY, 32, 24, "#961726");
            px(c, 505, flagY + 2, 28, 20, "#d92b3f");
            px(c, 535, flagY + 1 + wave, 22, 23, "#c92236");
            // Золотая кайма и солнечный орлятский герб на знамени
            px(c, 505, flagY + 2, 28, 2, "#ffd43b");
            px(c, 505, flagY + 20, 28, 2, "#ffd43b");
            px(c, 535, flagY + 1 + wave, 22, 2, "#ffd43b");
            px(c, 535, flagY + 22 + wave, 22, 2, "#ffd43b");
            pixelDisc(c, 521, flagY + 12, 6, 6, "#ffd43b", 2);
            px(c, 520, flagY + 11, 3, 3, "#fff9db");
          },
        },
        // Торжественная тумба с парадным барабаном и золотым горном слева (y: 272)
        {
          y: 272,
          draw: (c) => {
            drawRoomShadow(c, 214, 272, 34, 8);
            px(c, 184, 236, 60, 36, "#4a1c1c");
            px(c, 188, 240, 52, 28, "#a62634");
            px(c, 188, 240, 52, 4, "#ffd43b");
            // Пионерский/орлятский парадный барабан
            pixelDisc(c, 204, 230, 13, 8, "#d92b3f", 2);
            px(c, 192, 224, 24, 10, "#d92b3f");
            px(c, 194, 226, 5, 6, "#ffffff");
            px(c, 203, 226, 5, 6, "#ffffff");
            px(c, 211, 226, 4, 6, "#ffffff");
            pixelDisc(c, 204, 224, 12, 5, "#fff9db", 2);
            // Золотой горн с алым вымпелом
            pixelSeg(c, 222, 230, 236, 222, 3, "#ffd43b");
            px(c, 234, 219, 6, 8, "#fff3bf");
            px(c, 225, 229, 8, 7, "#e03131");
          },
        },
      ];
    },
    // Бесшовная анимация синхронного марша Знаменной группы Серёжи и Таи!
    drawExercise(ctx, _gameId, lift, t) {
      const S = window.PixelSprites;
      const stepBob = Math.round((lift || 0) * 4);
      const marchFrame = lift > 0.2 ? ((Math.floor(t * 8) % 2) === 0 ? 1 : 3) : 0;
      const tayaX = 482;
      const sergeyX = 518;
      const footY = 316;

      drawRoomShadow(ctx, tayaX, footY, 14, 5);
      drawRoomShadow(ctx, sergeyX, footY, 15, 5);

      if (S && S.drawCharacter) {
        S.drawCharacter(ctx, "taya", tayaX - 16, footY - 46 - stepBob, 2, marchFrame, "spring", false, "up", { ceremonial: true });
        S.drawCharacter(ctx, "sergey", sergeyX - 16, footY - 46 - stepBob, 2, marchFrame, "spring", false, "up", { ceremonial: true });
      }
      drawCeremonialSashOverlay(ctx, tayaX, footY, stepBob);
      drawCeremonialSashOverlay(ctx, sergeyX, footY, stepBob);

      // Парадный шнур флагштока в руках Знаменной группы
      pixelSeg(ctx, 500, 188, 500, footY - 22 - stepBob, 2, "#ffd43b");
    },
    drawOverlay(ctx, t) {
      const p = 0.92 + 0.08 * Math.sin(t * 2.5);
      pixelLightPool(ctx, 500, 254, 118, 64, "255, 236, 166", 0.12 * p);
    },
  };

  /* ==========================================================================
     5. 12 ИЮНЯ • ИРКУТСК И СКАЛА ШАМАНКА НА БАЙКАЛЕ — 1000×540
     (по мотивам реального фото Серёжи и Таи на золотистом утёсе над Шаманкой!)
     ========================================================================== */
  let baikalStaticCanvas = null;

  function buildBaikalStatic(room) {
    const c = document.createElement("canvas");
    c.width = room.w;
    c.height = room.h;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    // 1. Высокое летнее небо Ольхона с грядами фактурных облаков (y: 0..64)
    px(ctx, 0, 0, room.w, 66, "#4d88c4");
    px(ctx, 0, 28, room.w, 38, "#7cb0de");
    px(ctx, 0, 48, room.w, 18, "#b2d4f0");
    for (let cx0 = 60; cx0 < room.w - 40; cx0 += 84) {
      const cy0 = 14 + Math.floor(hash2d(cx0, 9) * 20);
      pixelDisc(ctx, cx0, cy0, 44, 11, "#eef5fc", 2);
      pixelDisc(ctx, cx0 + 14, cy0 + 4, 34, 8, "#cbd9e8", 2);
      pixelDisc(ctx, cx0 - 8, cy0 - 2, 26, 6, "#ffffff", 2);
    }

    // Далёкие голубые хребты Приморского / Баргузинского берега за Байкалом (y: 52..68)
    for (let mx = 0; mx < room.w; mx += 36) {
      const mh = 8 + Math.floor(hash2d(mx, 41) * 10);
      pixelDisc(ctx, mx + 18, 66, 32, mh, "#6489b0", 2);
      pixelDisc(ctx, mx + 24, 67, 24, Math.max(4, mh - 3), "#7b9ec2", 2);
    }

    // 2. Кристально-бирюзовая и серебристая гладь озера Байкал (y: 66..178)
    px(ctx, 0, 66, room.w, 114, "#2b8a9e");
    px(ctx, 0, 66, room.w, 22, "#24748a");
    px(ctx, 0, 88, room.w, 46, "#34a0b0");
    px(ctx, 0, 134, room.w, 46, "#45b8c4");

    // Серебристая солнечная дорожка на воде Байкала прямо под утёсом и левее Шаманки (как на фото!)
    for (let ry = 70; ry < 174; ry += 4) {
      const spread = 36 + Math.floor((ry - 70) * 0.45);
      const rcx = 532 - Math.floor((ry - 70) * 0.18);
      px(ctx, rcx - spread, ry, spread * 2, 2, ry % 8 === 0 ? "#e6f7fa" : "#9be3eb");
    }

    // 3. Культовая двуглавая скала Шаманка (мыс Бурхан) в водах Байкала (x: 548..792, y: 52..160)!
    // 2-проходный скульптурный рендер без вертикальных швов (единый силуэт -> грани скалы и расщелины)
    pixelDisc(ctx, 558, 148, 50, 9, "#a39887", 2);
    pixelDisc(ctx, 672, 152, 108, 13, "#263038", 2);
    const shamankaRidges = [
      [564, 120, 14], [572, 104, 18], [582, 95, 22], [592, 108, 18], [602, 120, 16],
      [614, 112, 20], [626, 96, 26], [638, 82, 30], [652, 68, 34], [666, 58, 36],
      [680, 52, 38], [692, 55, 36], [704, 66, 32], [718, 78, 28], [732, 92, 26],
      [746, 106, 22], [760, 120, 18], [772, 132, 14],
    ];
    // Проход 1: цельный тёмный каменный контур мыса Бурхан
    for (let i = 0; i < shamankaRidges.length; i++) {
      const r = shamankaRidges[i];
      px(ctx, r[0] - 2, r[1] - 2, r[2] + 4, 154 - r[1], "#292624");
    }
    // Проход 2: монолитная скальная порода с освещёнными северо-западными гранями и теневыми расщелинами
    for (let i = 0; i < shamankaRidges.length; i++) {
      const r = shamankaRidges[i];
      const hRock = 152 - r[1];
      px(ctx, r[0], r[1], r[2], hRock, "#5c554e");
      px(ctx, r[0], r[1], Math.round(r[2] * 0.56), hRock - 4, "#857b70");
      px(ctx, r[0] + 2, r[1] + 2, Math.max(4, Math.round(r[2] * 0.28)), Math.round(hRock * 0.58), "#afa394");
      if (i % 3 === 1) {
        px(ctx, r[0] + Math.round(r[2] * 0.62), r[1] + 10, 3, Math.round(hRock * 0.65), "#3d3834");
      }
    }
    // Каменная осыпь и прибойная пена вокруг мыса Бурхан
    for (let bx = 570; bx <= 780; bx += 12) {
      const by = 144 + Math.floor(hash2d(bx, 77) * 8);
      pixelDisc(ctx, bx, by, 7, 4, bx % 24 === 0 ? "#8c8275" : "#4f4944", 2);
      px(ctx, bx - 4, 155, 10, 2, "#dff9fc");
    }

    // 4. Проходимое плато золотисто-песчаникового утёса над Байкалом (y: 164..508)
    px(ctx, 32, 168, room.w - 64, room.h - 200, "#d4b483");
    // Выступающий скальный мыс для совместного фото (x: 432..568, y: 150..204)
    pixelDisc(ctx, 500, 178, 76, 30, "#4a3b28", 2);
    pixelDisc(ctx, 500, 176, 72, 27, "#dfc396", 2);
    pixelDisc(ctx, 496, 174, 54, 19, "#ebd4ad", 2);

    // Природная фактура тёплого байкальского известняка и степных трав
    for (let ty = 176; ty < room.h - 40; ty += 24) {
      for (let tx = 44; tx < room.w - 48; tx += 28) {
        const v = hash2d(tx, ty);
        if (v > 0.56) {
          pixelDisc(ctx, tx + 8, ty + 8, 12, 6, "#c4a270", 2);
          px(ctx, tx + 4, ty + 5, 10, 2, "#e8cfa4");
        } else if (v < 0.16 && (tx < 360 || tx > 640)) {
          px(ctx, tx + 6, ty + 6, 8, 4, "#6c8c46");
          px(ctx, tx + 8, ty + 4, 4, 3, "#8fb359");
        }
      }
    }

    // Деревянный настил смотровой площадки справа и у чайного домика слева
    const PK = window.PixelKit;
    if (PK && PK.plankFloor) {
      PK.plankFloor(ctx, 704, 214, 168, 104, PK.PAL.wood.oak, 2);
      PK.plankFloor(ctx, 118, 286, 176, 88, PK.PAL.wood.warm, 2);
    }

    // Деревянные перила вдоль обрыва утёса (с открытым выходом на скальный выступ по центру!)
    for (let fx = 44; fx < 424; fx += 24) {
      px(ctx, fx, 154, 4, 18, "#4a2e1b");
      px(ctx, fx + 1, 155, 2, 16, "#9c6b43");
    }
    px(ctx, 44, 158, 382, 4, "#785030");
    px(ctx, 44, 164, 382, 3, "#5c3c22");

    for (let fx = 576; fx < 948; fx += 24) {
      px(ctx, fx, 154, 4, 18, "#4a2e1b");
      px(ctx, fx + 1, 155, 2, 16, "#9c6b43");
    }
    px(ctx, 576, 158, 376, 4, "#785030");
    px(ctx, 576, 164, 376, 3, "#5c3c22");

    // Каменное обрамление утёса по бокам и деревянная лестница-выход на юге
    drawRoomPerimeter(ctx, room, {
      wallOut: "#362b20",
      wallCut: "#594736",
      wallTrim: "#8c7258",
      doorGlass: "#8ecae6",
      matPal: { base: "#8c5832", border: "#f2dab3", out: "#3b2312" },
    });

    return c;
  }

  const BAIKAL_ROOM = {
    id: "irkutsk_baikal",
    title: "12 ИЮНЯ • ИРКУТСК И СКАЛА ШАМАНКА НА БАЙКАЛЕ",
    w: 1000,
    h: 540,
    spawnX: 500,
    spawnY: 454,
    floorColor: "#d4b483",
    bgColor: "#1a2836",
    labels: [
      { x: 500, y: 20, text: "12 ИЮНЯ · ОЗЕРО БАЙКАЛ И СКАЛА ШАМАНКА", color: "#fff9db", size: 12, outline: "#16304a" },
      { x: 204, y: 222, text: "ТАЁЖНЫЙ ЧАЙ", color: "#ffe8a3", size: 12, outline: "#2e1c10" },
      { x: 778, y: 212, text: "СКАМЬЯ НАД БАЙКАЛОМ", color: "#e3fafc", size: 12, outline: "#1b3344" },
      { x: 500, y: 498, text: "СПУСК С УТЁСА", color: "#fff5e0", size: 12, outline: "#2e2218" },
    ],
    colliders: [
      { x: 0, y: 0, w: 1000, h: 156 },
      { x: 0, y: 0, w: 32, h: 540 },
      { x: 968, y: 0, w: 32, h: 540 },
      { x: 0, y: 508, w: 442, h: 32 },
      { x: 558, y: 508, w: 442, h: 32 },
      // Сибирский чайный киоск из кедра слева (точка baikal_tea 204, 332 полностью свободна!)
      { x: 136, y: 234, w: 136, h: 62 },
      // Священная сосна с ленточками слева
      { x: 64, y: 214, w: 44, h: 34 },
      // Спинка кедровой смотровой скамьи справа (точка baikal_bench 778, 266 полностью проходима!)
      { x: 726, y: 226, w: 104, h: 20 },
      // Крупные золотистые валуны на краях утёса (как на фото!)
      { x: 348, y: 174, w: 58, h: 36 },
      { x: 874, y: 382, w: 64, h: 46 },
    ],
    interactables: [
      {
        id: "baikal_cliff_photo",
        kind: "story_spot",
        shortLabel: "УТЁС У БАЙКАЛА",
        x: 500,
        y: 214,
        radius: 76,
        badge: "12 ИЮНЯ · МЫС БУРХАН",
        title: "На скале у Байкала · 12 июня",
        actionText: "НА СКАЛУ!",
      },
      {
        id: "baikal_bench",
        kind: "cafe_sit",
        seatKind: "baikal_bench",
        shortLabel: "ВИД НА ШАМАНКУ",
        x: 778,
        y: 266,
        seatY: 258,
        radius: 104,
        badge: "СМОТРОВАЯ НАД БАЙКАЛОМ",
        title: "Обняться у вида на Шаманку",
        actionText: "ОБНЯТЬСЯ",
      },
      {
        id: "baikal_tea",
        kind: "cafe_order",
        shop: "coffee",
        shortLabel: "ТАЁЖНЫЙ ЧАЙ",
        x: 204,
        y: 332,
        radius: 70,
        badge: "ЧАЙ С САГАН-ДАЙЛЯ",
        title: "Таёжный чай с травами",
        actionText: "ВЗЯТЬ ЧАЙ",
      },
      {
        id: "exit",
        kind: "exit",
        x: 500,
        y: 482,
        radius: 56,
        badge: "ВЫХОД",
        title: "Спуститься с утёса на сибирскую тропу",
        actionText: "ВЫЙТИ",
      },
    ],
    drawBackground(ctx, t, player) {
      if (!baikalStaticCanvas) baikalStaticCanvas = buildBaikalStatic(this);
      px(ctx, -260, -260, this.w + 520, this.h + 520, this.bgColor);
      ctx.drawImage(baikalStaticCanvas, 0, 0);

      // Живое искристое мерцание солнечной дорожки на бирюзовой воде Байкала!
      for (let i = 0; i < 16; i++) {
        const ry = 76 + i * 6;
        const shift = Math.round(Math.sin(t * 3.6 + i * 0.9) * 14);
        const cx0 = 526 - Math.floor(i * 1.4) + shift;
        px(ctx, cx0, ry, 8 + (i % 3) * 4, 2, "#ffffff");
      }

      // Чайный мастер у кедрового прилавка
      const near = player && Math.hypot(player.x - 204, player.y - 332) < 115;
      drawCuteShopkeeper(ctx, 214, 214, t, near, {
        hair: "#3b2416",
        apron: "#2b6e4c",
        shirt: "#f5ebd6",
      });
    },
    getDepthObjects(t) {
      return [
        // Золотистый известняковый валун слева от скального выступа (как на реальном фото!)
        {
          y: 210,
          draw: (c) => {
            drawRoomShadow(c, 376, 210, 32, 9);
            pixelDisc(c, 376, 194, 30, 18, "#4a3b28", 2);
            pixelDisc(c, 376, 192, 27, 15, "#bfa074", 2);
            pixelDisc(c, 372, 188, 19, 10, "#dfd4b8", 2);
          },
        },
        // Священные сибирские сосны с разноцветными байкальскими ленточками (y: 244)
        {
          y: 244,
          draw: (c) => {
            drawSiberianPine(c, 86, 244, 1.05, { ribbons: true }, t);
            drawSiberianPine(c, 916, 218, 0.95, { ribbons: true }, t);
          },
        },
        // Кедровая смотровая скамья с видом на скалу Шаманку (y: 248 — позади сидящей пары!)
        {
          y: 248,
          draw: (c) => {
            drawRoomShadow(c, 778, 250, 54, 8);
            px(c, 726, 224, 104, 26, "#3b2313");
            px(c, 730, 228, 96, 10, "#b87b46");
            px(c, 730, 228, 96, 3, "#deb07c");
            px(c, 730, 238, 96, 9, "#8c572e");
          },
        },
        // Уютный кедровый домик-киоск «Таёжный чай» с латунным самоваром и травами (y: 294)
        {
          y: 294,
          draw: (c) => {
            drawRoomShadow(c, 204, 294, 72, 11);
            // Бревенчатый прилавок и резной навес
            px(c, 136, 240, 136, 54, "#382011");
            px(c, 140, 244, 128, 14, "#cfa06e");
            px(c, 140, 244, 128, 3, "#ebd1ad");
            for (let ly = 260; ly < 290; ly += 8) {
              px(c, 140, ly, 128, 6, ly % 16 === 0 ? "#8c552e" : "#754523");
            }
            // Стойки и скатная деревянная крыша навеса
            px(c, 142, 198, 6, 46, "#4a2b17");
            px(c, 260, 198, 6, 46, "#4a2b17");
            px(c, 130, 186, 148, 18, "#382011");
            px(c, 134, 190, 140, 11, "#9c472b");
            px(c, 134, 190, 140, 3, "#c96644");
            // Пучки таёжных трав и золотой самовар с дымком
            px(c, 158, 204, 6, 12, "#3b7d44");
            px(c, 170, 204, 6, 12, "#68a848");
            px(c, 160, 228, 16, 18, "#d99b26");
            px(c, 163, 224, 10, 22, "#ffd43b");
            const st = Math.round(Math.sin(t * 4.8) * 2);
            px(c, 167 + st, 214 - Math.floor((t * 10) % 7), 3, 5, "rgba(255,255,255,0.55)");
            // Чашки с чаем на прилавке
            px(c, 232, 238, 8, 7, "#fff5e6");
            px(c, 244, 238, 8, 7, "#fff5e6");
          },
        },
        // Живописные скальные глыбы на правом краю утёса (y: 426)
        {
          y: 426,
          draw: (c) => {
            drawRoomShadow(c, 904, 426, 36, 9);
            pixelDisc(c, 904, 408, 32, 20, "#4a3b28", 2);
            pixelDisc(c, 904, 406, 28, 17, "#c4a374", 2);
            pixelDisc(c, 898, 402, 18, 10, "#e3c99e", 2);
          },
        },
      ];
    },
    drawOverlay(ctx, t) {
      const p = 0.92 + 0.08 * Math.sin(t * 2.2);
      pixelLightPool(ctx, 500, 204, 110, 52, "255, 243, 196", 0.11 * p);
    },
  };

  /* ==========================================================================
     6. ЛЕТО В МОСКВЕ • ПАНОРАМНАЯ НАБЕРЕЖНАЯ И СМОТРОВАЯ — 960×520
     ========================================================================== */
  let moscowStaticCanvas = null;

  function buildMoscowStatic(room) {
    const PK = window.PixelKit;
    const c = document.createElement("canvas");
    c.width = room.w;
    c.height = room.h;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    // 1. Тёплое летнее вечернее небо Москвы (золотисто-сиреневый закат -> сумерки, y: 0..108)
    px(ctx, 0, 0, room.w, 34, "#1e1b38");
    px(ctx, 0, 34, room.w, 26, "#362854");
    px(ctx, 0, 60, room.w, 24, "#6e3b63");
    px(ctx, 0, 84, room.w, 24, "#c96a5b");
    px(ctx, 0, 98, room.w, 12, "#f09c54");

    // 2. Панорама Кремля, Спасской башни и куполов храма Василия Блаженного слева (x: 68..438)
    // Краснокирпичная зубчатая Кремлёвская стена
    px(ctx, 64, 86, 224, 24, "#7a1f24");
    px(ctx, 64, 88, 224, 20, "#a62c2e");
    for (let mx = 68; mx < 284; mx += 10) {
      px(ctx, mx, 82, 6, 6, "#a62c2e");
    }
    // Спасская башня с курантами и рубиновой звездой (cx: 184)
    px(ctx, 168, 48, 32, 60, "#8f2226");
    px(ctx, 170, 50, 28, 56, "#b83234");
    px(ctx, 174, 34, 20, 16, "#f5efe6");
    px(ctx, 177, 22, 14, 13, "#2b6e44");
    px(ctx, 181, 14, 6, 9, "#388e56");
    // Рубиновая кремлёвская звезда и золотые куранты
    px(ctx, 181, 8, 6, 6, "#ff2a4b");
    px(ctx, 183, 10, 2, 2, "#fff0f3");
    pixelDisc(ctx, 184, 58, 7, 7, "#1a1a24", 1);
    pixelRing(ctx, 184, 58, 7, 7, 2, 2, "#ffd43b", 1);

    // Разноцветные луковичные купола собора Василия Блаженного (x: 304..414)
    px(ctx, 308, 74, 96, 34, "#a6362e");
    px(ctx, 344, 50, 24, 32, "#c24438");
    const domes = [
      { cx: 320, cy: 70, rx: 9, ry: 8, c1: "#22b8cf", c2: "#ffd43b" },
      { cx: 338, cy: 62, rx: 10, ry: 9, c1: "#ff4d6d", c2: "#ffffff" },
      { cx: 356, cy: 44, rx: 12, ry: 11, c1: "#ffd43b", c2: "#e8590c" },
      { cx: 376, cy: 60, rx: 10, ry: 9, c1: "#38d9a9", c2: "#ffd43b" },
      { cx: 394, cy: 70, rx: 9, ry: 8, c1: "#4dabf7", c2: "#ff6b6b" },
    ];
    for (let i = 0; i < domes.length; i++) {
      const dm = domes[i];
      pixelDisc(ctx, dm.cx, dm.cy, dm.rx + 1, dm.ry + 1, "#241822", 2);
      pixelDisc(ctx, dm.cx, dm.cy, dm.rx, dm.ry, dm.c1, 2);
      px(ctx, dm.cx - 2, dm.cy - dm.ry + 1, 4, dm.ry * 2 - 2, dm.c2);
      px(ctx, dm.cx - 1, dm.cy - dm.ry - 5, 2, 5, "#ffd43b");
    }

    // 3. Сияющие стеклянные небоскрёбы «Москва-Сити» справа (x: 584..892)!
    const towers = [
      { x: 594, y: 42, w: 34, h: 66, base: "#1c4f78", hi: "#4dabf7", win: "#a5d8ff" },
      { x: 636, y: 24, w: 38, h: 84, base: "#1864ab", hi: "#74c0fc", win: "#e7f5ff" },
      { x: 682, y: 30, w: 34, h: 78, base: "#9c5218", hi: "#f59f00", win: "#ffe066" }, // золотая башня Меркурий
      { x: 724, y: 14, w: 44, h: 94, base: "#19527a", hi: "#38bdf8", win: "#d0ebff" }, // Федерация
      { x: 776, y: 36, w: 30, h: 72, base: "#23496d", hi: "#66d9e8", win: "#fff3bf", spiral: true },
      { x: 814, y: 48, w: 36, h: 60, base: "#1f3c63", hi: "#5c7cfa", win: "#dbe4ff" },
    ];
    for (let i = 0; i < towers.length; i++) {
      const tw = towers[i];
      px(ctx, tw.x - 1, tw.y - 1, tw.w + 2, tw.h + 2, "#13172b");
      px(ctx, tw.x, tw.y, tw.w, tw.h, tw.base);
      px(ctx, tw.x + 2, tw.y + 2, 5, tw.h - 4, tw.hi);
      for (let wy = tw.y + 6; wy < tw.y + tw.h - 4; wy += 6) {
        const off = tw.spiral ? ((wy / 6) % 3) * 3 : 0;
        px(ctx, tw.x + 8 + off, wy, tw.w - 14, 2, tw.win);
      }
    }

    // 4. Вечерняя Москва-река с отражениями огней Кремля и Сити (y: 108..142)
    px(ctx, 32, 108, room.w - 64, 34, "#182645");
    px(ctx, 32, 108, room.w - 64, 4, "#2b3e66");
    for (let rx = 80; rx < 410; rx += 32) {
      px(ctx, rx, 116 + (rx % 10), 16, 2, "#ff8787");
      px(ctx, rx + 8, 126 + (rx % 8), 14, 2, "#ffd43b");
    }
    for (let rx = 596; rx < 860; rx += 28) {
      px(ctx, rx, 116 + (rx % 10), 18, 2, "#66d9e8");
      px(ctx, rx + 6, 128 + (rx % 8), 14, 2, "#ffe066");
    }

    // 5. Стильная гранитно-тиковая палуба смотровой набережной (y: 142..488)
    if (PK && PK.tileFloor) {
      PK.tileFloor(ctx, 32, 142, room.w - 64, room.h - 174, {
        tileSize: 20,
        c1: "#6c6a72",
        c2: "#605e66",
        grout: "#46444c",
        hi: "#827f8a",
      }, 2);
    } else {
      px(ctx, 32, 142, room.w - 64, room.h - 174, "#66646c");
    }
    // Тиковый деревянный помост под вечерней лаунж-зоной справа и прогулочная дорожка
    if (PK && PK.plankFloor) {
      PK.plankFloor(ctx, 666, 206, 168, 122, PK.PAL.wood.warm, 2);
    }
    pixelRing(ctx, 480, 204, 52, 26, 4, 3, "#d9b25f", 2);

    // Кованая набережная решётка со стеклянными экранами и тёплыми фонарями-шарами (y: 128..146)
    px(ctx, 32, 138, room.w - 64, 8, "#2a2c38");
    px(ctx, 32, 140, room.w - 64, 3, "#adb5bd");
    for (let px0 = 44; px0 < room.w - 44; px0 += 28) {
      px(ctx, px0, 124, 4, 18, "#232530");
      px(ctx, px0 + 4, 126, 24, 12, "rgba(165, 216, 255, 0.22)");
    }
    px(ctx, 32, 124, room.w - 64, 3, "#3b3f52");

    // Фонари-торшеры вдоль набережной
    [104, 344, 616, 856].forEach((lx) => {
      px(ctx, lx - 2, 92, 4, 48, "#232530");
      pixelDisc(ctx, lx, 88, 7, 7, "#fff3bf", 2);
      pixelDisc(ctx, lx, 88, 4, 4, "#ffffff", 2);
    });

    drawRoomPerimeter(ctx, room, {
      wallOut: "#1a1c28",
      wallCut: "#2e3245",
      wallTrim: "#5a6280",
      doorGlass: "#66d9e8",
      matPal: { base: "#364f78", border: "#ffd43b", out: "#182338" },
    });

    return c;
  }

  const MOSCOW_ROOM = {
    id: "moscow_trip",
    title: "ЛЕТО В МОСКВЕ • ПАНОРАМА СТОЛИЦЫ",
    w: 960,
    h: 520,
    spawnX: 480,
    spawnY: 432,
    floorColor: "#66646c",
    bgColor: "#121422",
    labels: [
      { x: 242, y: 20, text: "КРЕМЛЬ И КРАСНАЯ ПЛОЩАДЬ", color: "#ffc9c9", size: 12, outline: "#1a152e" },
      { x: 726, y: 20, text: "МОСКВА-СИТИ", color: "#a5d8ff", size: 12, outline: "#141d36" },
      { x: 204, y: 202, text: "МОРОЖЕНОЕ", color: "#ffd6e8", size: 12, outline: "#2e1626" },
      { x: 748, y: 202, text: "ВЕЧЕРНИЙ СТОЛИК", color: "#ffe082", size: 12, outline: "#241a18" },
      { x: 480, y: 478, text: "ВЫХОД НА БУЛЬВАР", color: "#fff5e0", size: 12, outline: "#1a1e2e" },
    ],
    colliders: [
      { x: 0, y: 0, w: 960, h: 144 },
      { x: 0, y: 0, w: 32, h: 520 },
      { x: 928, y: 0, w: 32, h: 520 },
      { x: 0, y: 488, w: 422, h: 32 },
      { x: 538, y: 488, w: 422, h: 32 },
      // Тележка с московским мороженым слева (точка moscow_gelato 204, 308 полностью свободна!)
      { x: 140, y: 222, w: 128, h: 54 },
      // Панорамный латунный телескоп (точка moscow_view 480, 204 полностью свободна!)
      { x: 464, y: 152, w: 32, h: 28 },
      // Спинка диванчика и стойка вечернего столика (точка moscow_table 748, 274 полностью проходима!)
      { x: 690, y: 214, w: 116, h: 18 },
      { x: 732, y: 294, w: 32, h: 14 },
    ],
    interactables: [
      {
        id: "moscow_view",
        kind: "story_spot",
        shortLabel: "СМОТРОВАЯ МОСКВЫ",
        x: 480,
        y: 204,
        radius: 74,
        badge: "ЛЕТО В МОСКВЕ",
        title: "Смотровая на Москву",
        actionText: "СМОТРЕТЬ",
      },
      {
        id: "moscow_gelato",
        kind: "cafe_treat",
        treat: "macaron",
        shortLabel: "МОРОЖЕНОЕ",
        x: 204,
        y: 308,
        radius: 68,
        badge: "МОСКОВСКИЙ ПЛОМБИР",
        title: "Взять мороженое на прогулке",
        actionText: "ВЗЯТЬ",
        bubble: "Сливочный пломбир в хрустящем рожке под вечерними огнями Москвы!",
      },
      {
        id: "moscow_table",
        kind: "cafe_sit",
        seatKind: "moscow_table",
        shortLabel: "ОГНИ МОСКВЫ",
        x: 748,
        y: 274,
        seatY: 260,
        radius: 104,
        badge: "ВЕЧЕРНЯЯ НАБЕРЕЖНАЯ",
        title: "Вечерние огни Москвы",
        actionText: "ПРИСЕСТЬ",
      },
      {
        id: "exit",
        kind: "exit",
        x: 480,
        y: 462,
        radius: 56,
        badge: "ВЫХОД",
        title: "Вернуться с московской смотровой на маршрут",
        actionText: "ВЫЙТИ",
      },
    ],
    drawBackground(ctx, t, player) {
      if (!moscowStaticCanvas) moscowStaticCanvas = buildMoscowStatic(this);
      px(ctx, -260, -260, this.w + 520, this.h + 520, this.bgColor);
      ctx.drawImage(moscowStaticCanvas, 0, 0);

      // Живое мерцание огней «Москва-Сити» и отражений на воде Москвы-реки
      for (let i = 0; i < 10; i++) {
        const shift = Math.round(Math.sin(t * 2.6 + i) * 5);
        px(ctx, 110 + i * 76 + shift, 120 + (i % 3) * 6, 12, 2, i < 5 ? "#ffd43b" : "#74c0fc");
      }
      if (Math.sin(t * 4.5) > 0) {
        px(ctx, 182, 9, 4, 4, "#ff8787"); // рубиновая звезда Спасской башни
        px(ctx, 744, 10, 4, 4, "#ff4d6d"); // маячок на шпиле Федерации
      }

      // Гирлянда тёплых лампочек над вечерней террасой справа
      for (let gx = 656; gx <= 848; gx += 24) {
        px(ctx, gx, 162 + Math.round(Math.sin((gx - 656) * 0.03) * 6), 4, 4, "#ffe082");
      }

      // Улыбчивый мороженщик у ретро-тележки
      const near = player && Math.hypot(player.x - 204, player.y - 308) < 115;
      drawCuteShopkeeper(ctx, 204, 202, t, near, {
        capCol: "#e64980",
        hair: "#5c3b24",
        apron: "#f783ac",
        shirt: "#ffffff",
      });
    },
    getDepthObjects(t) {
      const sway = Math.sin(t * 2.2);
      return [
        // Латунный смотровой телескоп у набережной (cx: 480, y: 178)
        {
          y: 178,
          draw: (c) => {
            drawRoomShadow(c, 480, 178, 18, 6);
            pixelSeg(c, 480, 156, 472, 176, 3, "#2b2d38");
            pixelSeg(c, 480, 156, 488, 176, 3, "#2b2d38");
            px(c, 479, 152, 3, 25, "#3b3f52");
            pixelSeg(c, 470, 152, 492, 144, 6, "#d99b26");
            pixelSeg(c, 471, 151, 491, 143, 3, "#ffe066");
          },
        },
        // Полосатая ретро-тележка с московским мороженым и зонтиком (y: 274)
        {
          y: 274,
          draw: (c) => {
            drawRoomShadow(c, 204, 276, 66, 10);
            px(c, 142, 226, 124, 46, "#362028");
            px(c, 146, 230, 116, 14, "#fff5f8");
            // Витрина с шариками фисташкового, клубничного и пломбирного джелато
            const tubs = ["#ff85a8", "#fff9db", "#8ce99a", "#74c0fc", "#ffd43b"];
            for (let ti = 0; ti < tubs.length; ti++) {
              pixelDisc(c, 160 + ti * 22, 236, 7, 5, tubs[ti], 2);
            }
            for (let sx = 146; sx < 260; sx += 16) {
              px(c, sx, 244, 8, 24, "#f06595");
              px(c, sx + 8, 244, 8, 24, "#ffffff");
            }
            // Колёса тележки и полосатый купол зонтика
            pixelDisc(c, 162, 272, 10, 10, "#2b211e", 2);
            pixelDisc(c, 162, 272, 6, 6, "#ffd43b", 2);
            pixelDisc(c, 246, 272, 10, 10, "#2b211e", 2);
            pixelDisc(c, 246, 272, 6, 6, "#ffd43b", 2);
            px(c, 202, 174, 4, 54, "#5c3d24");
            px(c, 136, 164, 136, 16, "#361824");
            for (let ux = 140; ux < 268; ux += 20) {
              px(c, ux, 167, 10, 11, "#f06595");
              px(c, ux + 10, 167, 10, 11, "#fff0f6");
            }
          },
        },
        // Диванчик вечернего бистро-столика (y: 234 — позади сидящей пары!)
        {
          y: 234,
          draw: (c) => {
            drawRoomShadow(c, 748, 236, 60, 7);
            px(c, 690, 212, 116, 24, "#1e2233");
            px(c, 694, 216, 108, 16, "#364f78");
            px(c, 694, 216, 108, 4, "#5c7cfa");
          },
        },
        // Вечерний столик со свечой и бокалами лимонада под огнями Москвы (y: 284 — перед парой!)
        {
          y: 284,
          draw: (c) => {
            drawRoomShadow(c, 748, 304, 24, 6);
            px(c, 744, 280, 8, 24, "#232530");
            pixelDisc(c, 748, 278, 32, 16, "#232530", 2);
            pixelDisc(c, 748, 276, 28, 13, "#e9ecef", 2);
            px(c, 730, 270, 6, 8, "#74c0fc");
            px(c, 760, 270, 6, 8, "#ffa8a8");
            px(c, 746, 265, 5, 9, "#fff5e4");
            px(c, 747, 261 + (Math.sin(t * 9) > 0 ? -1 : 0), 3, 4, "#ffd43b");
          },
        },
        // Кашпо на набережной
        {
          y: 446,
          draw: (c) => {
            drawPottedPlant(c, 76, 426, sway, true);
            drawPottedPlant(c, 884, 426, -sway, true);
          },
        },
      ];
    },
    drawOverlay(ctx, t) {
      const p = 0.9 + 0.1 * Math.sin(t * 2.8);
      pixelLightPool(ctx, 748, 272, 84, 48, "255, 214, 130", 0.16 * p);
      pixelLightPool(ctx, 204, 254, 76, 42, "255, 196, 218", 0.11 * p);
    },
  };

  /* ==========================================================================
     7. СНОВА ВМЕСТЕ В ЙОШКАР-ОЛЕ • СТЕНА ПОЕЗДОК И КЛЮЧИ LAMBORGHINI — 920×480
     ========================================================================== */
  let yoshkarHomeStaticCanvas = null;

  function buildYoshkarHomeStatic(room) {
    const PK = window.PixelKit;
    const c = document.createElement("canvas");
    c.width = room.w;
    c.height = room.h;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    // Тёплый золотистый дубовый паркет уютной гостиной в Йошкар-Оле
    if (PK && PK.plankFloor) {
      PK.plankFloor(ctx, 32, 134, room.w - 64, room.h - 166, PK.PAL.wood.oak, 2);
    } else {
      px(ctx, 32, 134, room.w - 64, room.h - 166, "#c9965b");
    }

    // Северная стена тёплого сливочно-терракотового оттенка золотого часа
    px(ctx, 32, 0, room.w - 64, 32, "#291a14");
    px(ctx, 32, 32, room.w - 64, 92, "#f2e2ce");
    px(ctx, 32, 32, room.w - 64, 6, "#d4b898");
    px(ctx, 32, 122, room.w - 64, 12, "#5c3b24");
    px(ctx, 32, 122, room.w - 64, 2, "#9c6c46");

    // Два панорамных окна с золотым предзакатным небом Йошкар-Олы!
    [[72, 244], [676, 848]].forEach((rng) => {
      const wx = rng[0];
      const ww = rng[1] - wx;
      px(ctx, wx - 4, 42, ww + 8, 70, "#4a2c1a");
      px(ctx, wx, 46, ww, 62, "#f08c4b");
      px(ctx, wx, 46, ww, 20, "#d95b43");
      px(ctx, wx, 66, ww, 22, "#f7b257");
      px(ctx, wx, 88, ww, 20, "#ffe082");
      pixelDisc(ctx, wx + Math.round(ww * 0.5), 82, 14, 14, "#fff3bf", 2);
      // Силуэты крыш и башенок Йошкар-Олы в закатном золоте
      px(ctx, wx + 8, 86, 34, 22, "#4a2525");
      px(ctx, wx + 50, 78, 38, 30, "#592b29");
      px(ctx, wx + 64, 68, 10, 12, "#592b29");
      px(ctx, wx + 98, 84, 44, 24, "#4a2525");
      px(ctx, wx + Math.round(ww / 2) - 2, 46, 4, 62, "#f5ead8");
      px(ctx, wx - 6, 110, ww + 12, 6, "#784c2e");
    });

    // Главная ФОТОСТЕНА ПУТЕШЕСТВИЙ Серёжи и Таи по центру (x: 292..628, y: 38..118)!
    px(ctx, 292, 38, 336, 80, "#4a2e1d");
    px(ctx, 296, 42, 328, 72, "#8c5c3c");
    // Две гирлянды-бечёвки с 6 полароидами всех глав их истории!
    pixelSeg(ctx, 304, 52, 616, 56, 2, "#382214");
    const trips = ["zvezdny", "ny", "bruges", "flag", "baikal", "moscow"];
    for (let i = 0; i < trips.length; i++) {
      drawPolaroidMini(ctx, 312 + i * 50, 56 + (i % 2) * 4, trips[i]);
    }

    // Большой уютный ковёр под диваном и журнальным столиком
    if (PK && PK.carpet) {
      PK.carpet(ctx, 222, 248, 188, 116, { base: "#9c3d32", border: "#f2d6a7", out: "#421814" }, 2);
      PK.carpet(ctx, 628, 226, 156, 88, { base: "#2b3b59", border: "#e6b84c", out: "#161f30" }, 2);
    }

    drawRoomPerimeter(ctx, room, {
      wallOut: "#211612",
      wallCut: "#3b2820",
      wallTrim: "#755240",
      doorGlass: "#f7b257",
      matPal: { base: "#8c3b2b", border: "#ffd43b", out: "#361610" },
    });

    px(ctx, 32, 134, room.w - 64, 6, "rgba(28, 16, 12, 0.22)");
    return c;
  }

  const YOSHKAR_HOME_ROOM = {
    id: "yoshkar_home",
    title: "СНОВА ВМЕСТЕ В ЙОШКАР-ОЛЕ • НАШ УЮТНЫЙ ВЕЧЕР",
    w: 920,
    h: 480,
    spawnX: 460,
    spawnY: 396,
    floorColor: "#c9965b",
    bgColor: "#1a1210",
    labels: [
      { x: 460, y: 32, text: "СТЕНА НАШИХ ПОЕЗДОК · ОРЛЁНОК · БАЙКАЛ · МОСКВА", color: "#ffe066", size: 12, outline: "#291810" },
      { x: 316, y: 226, text: "УЮТНЫЙ ДИВАН", color: "#ffd8a8", size: 12, outline: "#2e1912" },
      { x: 706, y: 210, text: "КЛЮЧИ ОТ LAMBORGHINI", color: "#ffe066", size: 12, outline: "#1a1d2e" },
      { x: 460, y: 442, text: "К LAMBORGHINI · В ЗАКАТ!", color: "#fff3bf", size: 12, outline: "#2b1610" },
    ],
    colliders: [
      { x: 0, y: 0, w: 920, h: 134 },
      { x: 0, y: 0, w: 32, h: 480 },
      { x: 888, y: 0, w: 32, h: 480 },
      { x: 0, y: 448, w: 402, h: 32 },
      { x: 518, y: 448, w: 402, h: 32 },
      // Тумба с виниловым проигрывателем слева
      { x: 86, y: 156, w: 118, h: 52 },
      // Спинка уютного дивана (точка home_sofa 316, 288 полностью проходима!)
      { x: 240, y: 240, w: 152, h: 24 },
      // Ореховый столик с ключами от Lamborghini справа (точка home_lambo_keys 706, 306 свободна!)
      { x: 644, y: 226, w: 124, h: 50 },
    ],
    interactables: [
      {
        id: "home_wall",
        kind: "flavor",
        shortLabel: "СТЕНА ПОЕЗДОК",
        x: 460,
        y: 176,
        radius: 72,
        badge: "НАША ИСТОРИЯ В КАДРАХ",
        title: "Стена наших поездок",
        actionText: "ВСПОМНИТЬ",
        bubble: "Звёздный, 30 декабря, Брюгге, Знаменная группа, Байкал и Москва — вся наша история перед глазами!",
      },
      {
        id: "home_sofa",
        kind: "cafe_sit",
        seatKind: "home_sofa",
        shortLabel: "ВЕЧЕР ВДВОЁМ",
        x: 316,
        y: 288,
        seatY: 278,
        radius: 104,
        badge: "СНОВА ДОМА ВМЕСТЕ",
        title: "Уютный вечер вдвоём",
        actionText: "ПРИСЕСТЬ",
      },
      {
        id: "home_lambo_keys",
        kind: "story_spot",
        shortLabel: "КЛЮЧИ ОТ LAMBO",
        x: 706,
        y: 306,
        radius: 76,
        badge: "LAMBORGHINI HURACAN",
        title: "Ключи от Lamborghini — пора в закат!",
        actionText: "В ЗАКАТ!",
      },
      {
        id: "exit",
        kind: "exit",
        x: 460,
        y: 426,
        radius: 56,
        badge: "ВЫХОД К LAMBORGHINI",
        title: "Выйти к нашей Lamborghini и умчаться в закат!",
        actionText: "ВЫЙТИ",
      },
    ],
    drawBackground(ctx, t) {
      if (!yoshkarHomeStaticCanvas) yoshkarHomeStaticCanvas = buildYoshkarHomeStatic(this);
      px(ctx, -260, -260, this.w + 520, this.h + 520, this.bgColor);
      ctx.drawImage(yoshkarHomeStaticCanvas, 0, 0);

      // Тёплые огоньки гирлянды вокруг стены путешествий
      for (let gx = 304; gx <= 616; gx += 26) {
        const on = Math.sin(t * 3.4 + gx * 0.05) > -0.25;
        px(ctx, gx, 48 + (gx % 3), 4, 4, on ? "#ffe066" : "#d99b38");
      }
    },
    getDepthObjects(t) {
      const sway = Math.sin(t * 1.9);
      return [
        // Ореховая тумба с крутящимся виниловым проигрывателем слева (y: 208)
        {
          y: 208,
          draw: (c) => {
            drawRoomShadow(c, 145, 208, 62, 9);
            px(c, 86, 156, 118, 52, "#2e1a10");
            px(c, 90, 160, 110, 14, "#a86e44");
            px(c, 90, 174, 110, 30, "#6e4326");
            // Виниловый проигрыватель
            px(c, 108, 142, 42, 22, "#3b2314");
            px(c, 110, 144, 38, 18, "#d9a773");
            pixelDisc(c, 126, 153, 11, 7, "#1a1c24", 2);
            pixelDisc(c, 126, 153, 4, 3, "#e8590c", 1);
            const rot = Math.round(Math.cos(t * 6) * 5);
            px(c, 126 + rot, 152, 2, 2, "#adb5bd");
            pixelSeg(c, 142, 147, 132, 154, 2, "#dee2e6");
            // Летающая нотка тёплого винила
            const ny = Math.round((t * 12) % 16);
            px(c, 154, 136 - ny, 2, 6, "#ffd43b");
            px(c, 154, 136 - ny, 5, 2, "#ffd43b");
            drawPottedPlant(c, 60, 196, sway, true);
          },
        },
        // Мягкий уютный диван для двоих (y: 272 — позади сидящей пары!)
        {
          y: 272,
          draw: (c) => {
            drawRoomShadow(c, 316, 286, 78, 10);
            px(c, 240, 238, 152, 46, "#3b2318");
            px(c, 244, 242, 144, 20, "#e8cbb1");
            px(c, 244, 242, 144, 4, "#f7e4d2");
            px(c, 244, 262, 144, 18, "#d9b493");
            // Подлокотники и уютные подушки
            px(c, 240, 250, 14, 32, "#c29874");
            px(c, 378, 250, 14, 32, "#c29874");
            px(c, 260, 248, 20, 14, "#d95b43");
            px(c, 352, 248, 20, 14, "#e6a23c");
          },
        },
        // Орехово-латунная консоль с ключами от Lamborghini Huracan и цветами! (y: 276)
        {
          y: 276,
          draw: (c) => {
            drawRoomShadow(c, 706, 276, 66, 9);
            px(c, 644, 226, 124, 50, "#241710");
            px(c, 648, 230, 116, 16, "#8c5735");
            px(c, 648, 230, 116, 3, "#c2855a");
            px(c, 648, 246, 116, 26, "#57331d");
            px(c, 696, 256, 20, 4, "#ffd43b");

            // Чёрно-золотой брелок-ключ от Lamborghini Huracan с живым солнечным бликом!
            px(c, 694, 233, 22, 11, "#12141c");
            px(c, 696, 234, 14, 9, "#242838");
            px(c, 698, 236, 10, 5, "#f59f00"); // золотой герб-щит Lambo
            px(c, 710, 237, 8, 3, "#ffd43b");
            if (Math.sin(t * 5.5) > 0) {
              px(c, 701, 229, 3, 7, "#fff9db");
              px(c, 699, 231, 7, 3, "#fff9db");
            }

            // Букет цветов в вазе справа на столе
            px(c, 738, 226, 12, 14, "#e7f5ff");
            pixelDisc(c, 744, 220, 11, 8, "#2b6e3f", 2);
            pixelDisc(c, 742, 218, 8, 6, "#ff6b8b", 2);
            px(c, 745, 216, 5, 4, "#ffd43b");

            drawPottedPlant(c, 854, 256, -sway, true);
          },
        },
      ];
    },
    drawOverlay(ctx, t) {
      const p = 0.92 + 0.08 * Math.sin(t * 2.4);
      // Тёплые лучи закатного солнца из окон на пол гостиной
      pixelLightPool(ctx, 162, 214, 92, 52, "255, 194, 112", 0.14 * p);
      pixelLightPool(ctx, 706, 252, 96, 54, "255, 204, 118", 0.16 * p);
      pixelLightPool(ctx, 460, 174, 110, 44, "255, 228, 156", 0.11 * p);
    },
  };

  /* ==========================================================================
     ЖИВЫЕ NPC ВНУТРИ СЮЖЕТНЫХ ЛОКАЦИЙ СЕРЁЖИ И ТАИ
     ========================================================================== */
  const INTERIOR_NPC_SPECS = {
    zvezdny_camp: [
      { id: "zv_1", preset: "denis", mode: "autumn", x: 312, y: 224, dir: "right", bubble: "chat", quote: "В «Звёздном» самые дружные отряды! Смена 1 ноября — просто космос!" },
      { id: "zv_2", preset: "alina", mode: "autumn", pts: [[614, 232], [614, 378]], speed: 28, quote: "Вечером все собираемся в орлятский круг петь под гитару!" },
      { id: "zv_3", preset: "max", mode: "autumn", x: 848, y: 344, dir: "left", quote: "Ребята, вы так здорово смотритесь вдвоём — сделайте фото на память!" },
    ],
    distance_ny: [],
    yoshkar_visit: [
      { id: "yv_1", preset: "sonya", mode: "winter", x: 152, y: 338, dir: "right", bubble: "heart", quote: "Вид из этого окна на Набережную Брюгге — самый романтичный в Йошкар-Оле!" },
      { id: "yv_2", preset: "sasha", mode: "winter", x: 256, y: 338, dir: "left", quote: "Горячий ванильный раф с дороги согревает мгновенно!" },
    ],
    orlyonok_flag: [
      { id: "of_1", preset: "school_m2", mode: "spring", x: 346, y: 316, fixed: true, dir: "right", quote: "Знаменная группа — мечта и гордость каждого орлёнка!" },
      { id: "of_2", preset: "school_f1", mode: "spring", x: 654, y: 316, fixed: true, dir: "left", bubble: "heart", quote: "20 апреля — ваш день! Вы несёте знамя просто безупречно!" },
      { id: "of_3", preset: "egor", mode: "spring", x: 214, y: 304, fixed: true, dir: "down", quote: "Дробь барабана задаёт темп — ловите золотой ритм шага!" },
    ],
    irkutsk_baikal: [
      { id: "bk_1", preset: "ilya", mode: "summer", pts: [[336, 304], [428, 304]], speed: 26, quote: "С этого утёса открывается лучший вид на скалу Шаманку и бирюзовый Байкал!" },
      { id: "bk_2", preset: "polina", mode: "summer", x: 652, y: 242, dir: "up", bubble: "heart", quote: "12 июня на Байкале солнце такое яркое, а вода чистейшая!" },
    ],
    moscow_trip: [
      { id: "ms_1", preset: "katya", mode: "summer", pts: [[340, 326], [560, 326]], speed: 30, quote: "Летний вечер в Москве — огни Кремля и Сити отражаются прямо в реке!" },
      { id: "ms_2", preset: "artem", mode: "summer", x: 626, y: 224, dir: "up", quote: "Со смотровой вся вечерняя столица как на ладони!" },
    ],
    yoshkar_home: [],
  };

  const interiorNpcState = {};

  function getInteriorNpcList(roomId) {
    if (interiorNpcState[roomId]) return interiorNpcState[roomId];
    const specs = INTERIOR_NPC_SPECS[roomId] || [];
    const list = specs.map((sp, i) => ({
      ...sp,
      cx: sp.pts ? sp.pts[0][0] : sp.x,
      cy: sp.pts ? sp.pts[0][1] : sp.y,
      wp: 1,
      pause: (i % 3) * 0.9,
      dir: sp.dir || "down",
      frame: 0,
      animT: i * 0.6,
    }));
    interiorNpcState[roomId] = list;
    return list;
  }

  function updateRoomNpcs(roomId, dt) {
    const list = getInteriorNpcList(roomId);
    for (let i = 0; i < list.length; i++) {
      const n = list[i];
      if (n.fixed || !n.pts || n.pts.length < 2) {
        n.frame = 0;
        continue;
      }
      if (n.pause > 0) {
        n.pause -= dt;
        n.frame = 0;
        continue;
      }
      const target = n.pts[n.wp % n.pts.length];
      const dx = target[0] - n.cx;
      const dy = target[1] - n.cy;
      const d = Math.hypot(dx, dy);
      if (d < 4) {
        n.wp = (n.wp + 1) % n.pts.length;
        n.pause = 1.6 + (i % 3) * 0.8;
        n.frame = 0;
      } else {
        const step = Math.min(d, (n.speed || 28) * dt);
        n.cx += (dx / d) * step;
        n.cy += (dy / d) * step;
        n.dir = Math.abs(dy) > Math.abs(dx) ? (dy > 0 ? "down" : "up") : (dx > 0 ? "right" : "left");
        n.animT += dt * 6;
        n.frame = (Math.floor(n.animT) % 2) + 1;
      }
    }
  }

  function getRoomNpcDepthObjects(roomId, t, hideNpcs) {
    if (hideNpcs) return [];
    const S = window.PixelSprites;
    if (!S || !S.drawNpcCharacter) return [];
    const list = getInteriorNpcList(roomId);
    return list.map((n) => ({
      y: Math.round(n.cy),
      draw: (c) => {
        S.drawNpcCharacter(c, n.preset, n.cx, n.cy, 2, n.frame, n.mode, n.dir);
        if (n.bubble && Math.sin(t * 1.1 + n.cx * 0.03) > 0.35 && S.drawNpcBubble) {
          S.drawNpcBubble(c, n.cx, n.cy - 54, n.bubble, t);
        }
      },
    }));
  }

  function findNearRoomNpc(roomId, px0, py0, hideNpcs) {
    if (hideNpcs) return null;
    const list = getInteriorNpcList(roomId);
    let best = null;
    let bestD = 54;
    for (let i = 0; i < list.length; i++) {
      const n = list[i];
      const d = Math.hypot(px0 - n.cx, py0 - n.cy);
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
    return best;
  }

  const INTERIORS = {
    zvezdny_camp: ZVEZDNY_ROOM,
    distance_ny: DISTANCE_NY_ROOM,
    yoshkar_visit: YOSHKAR_VISIT_ROOM,
    orlyonok_flag: ORLYONOK_FLAG_ROOM,
    irkutsk_baikal: BAIKAL_ROOM,
    moscow_trip: MOSCOW_ROOM,
    yoshkar_home: YOSHKAR_HOME_ROOM,
  };

  const API = {
    has(landmark) {
      return Boolean(landmark && INTERIORS[landmark]);
    },
    get(landmark) {
      return INTERIORS[landmark] || null;
    },
    list() {
      return Object.keys(INTERIORS);
    },
    updateRoomNpcs,
    getRoomNpcDepthObjects,
    findNearRoomNpc,
    getRoomNpcCount(roomId) {
      return (INTERIOR_NPC_SPECS[roomId] || []).length;
    },
  };

  window.PixelInteriors = API;
  window.Interiors = API;
})();
