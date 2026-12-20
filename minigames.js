/* ==========================================================================
   minigames.js — Бесшовный ритм-виджет «Знаменная группа · ВДЦ Орлёнок»
   Плавная 3-проходная золотая Stardew-дуга синхронного марша Серёжи и Таи:
   5 чётких тактов, подъём знамени «Орлёнка» и золотые праздничные искры.
   Все текстовые подписи рендерятся снаружи через window.CrispText (0 fillText).
   ========================================================================== */
(function () {
  "use strict";

  const BEAT_CALLOUTS = [
    "ЧЁТКИЙ ШАГ!",
    "В УНИСОН!",
    "РАВНЕНИЕ НА ЗНАМЯ!",
    "ЗНАМЯ ВЫШЕ!",
    "НАША МЕЧТА СБЫЛАСЬ!",
  ];

  function px(ctx, x, y, w, h, col) {
    if (w <= 0 || h <= 0) return;
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
  }

  const WIDGET_ANCHORS = {
    flag_ceremony: { wx: 500, wy: 322, tagDy: -120 },
    camp_guitar:   { wx: 774, wy: 320, tagDy: -108 },
  };

  function create(spot) {
    const id = (spot && spot.gameId) || "flag_ceremony";
    const anch = WIDGET_ANCHORS[id] || null;
    const g = {
      gameId: id,
      x: spot ? spot.x : 500,
      y: spot ? spot.y : 292,
      wx: anch ? anch.wx : (spot ? spot.x : 500),
      wy: anch ? anch.wy : (spot ? spot.y : 274),
      tagDy: anch ? anch.tagDy : -114,
      title: (spot && spot.shortLabel) || "ЗНАМЕННАЯ ГРУППА",
      reps: 0,
      goal: 5,
      cursor: 0.18,
      dir: 1,
      speed: 1.12,
      lift: 0,
      bannerProgress: 0,
      flash: 0,
      lastFeedback: "",
      feedbackTimer: 0,
      flyers: [],
      t: 0,
    };
    if (id === "flag_ceremony") {
      g.title = "ЗНАМЕННАЯ ГРУППА";
      window.__flagCeremonyProgress = 0;
    } else if (id === "camp_guitar") {
      g.title = "ОРЛЯТСКИЙ КРУГ";
    }
    return g;
  }

  function update(g, dt) {
    if (!g) return;
    g.t += dt;
    g.flash = g.flash > 0 ? Math.max(0, g.flash - dt * 3.0) : Math.min(0, g.flash + dt * 3.0);
    if (g.feedbackTimer > 0) {
      g.feedbackTimer = Math.max(0, g.feedbackTimer - dt);
      if (g.feedbackTimer <= 0) g.lastFeedback = "";
    }

    g.cursor += g.dir * g.speed * dt;
    if (g.cursor >= 1) {
      g.cursor = 1;
      g.dir = -1;
    }
    if (g.cursor <= 0) {
      g.cursor = 0;
      g.dir = 1;
    }
    g.lift = Math.max(0, g.lift - dt * 2.2);

    const targetProg = Math.min(1, g.reps / Math.max(1, g.goal));
    g.bannerProgress += (targetProg - g.bannerProgress) * Math.min(1, dt * 8.5);
    if (g.gameId === "flag_ceremony") {
      window.__flagCeremonyProgress = g.bannerProgress;
      if (g.reps >= g.goal) window.__flagRaised = true;
    }

    for (let i = g.flyers.length - 1; i >= 0; i--) {
      const fl = g.flyers[i];
      fl.p += dt * 2.4;
      if (fl.p >= 1) g.flyers.splice(i, 1);
    }
  }

  function hit(g) {
    if (!g) return { ok: false, done: false };

    const inZone = g.cursor >= 0.20 && g.cursor <= 0.80;
    const isPerfect = g.cursor >= 0.38 && g.cursor <= 0.62;

    if (inZone) {
      const stepIdx = Math.min(BEAT_CALLOUTS.length - 1, g.reps);
      g.reps += 1;
      g.lift = 1;
      g.flash = 1;
      g.speed = 1.12 + g.reps * 0.09;
      g.lastFeedback = isPerfect
        ? `${BEAT_CALLOUTS[stepIdx]} · ИДЕАЛЬНО!`
        : BEAT_CALLOUTS[stepIdx];
      g.feedbackTimer = 0.85;

      for (let k = 0; k < 3; k++) {
        g.flyers.push({
          dx: (k - 1) * 16,
          col: k === 1 ? "#ffe066" : "#e03131",
          hi: "#fff9db",
          p: 0,
        });
      }

      if (g.gameId === "flag_ceremony") {
        window.__flagCeremonyProgress = Math.min(1, g.reps / Math.max(1, g.goal));
        if (g.reps >= g.goal) {
          window.__flagRaised = true;
        }
      }

      return {
        ok: true,
        perfect: isPerfect,
        done: g.reps >= g.goal,
        tone: (isPerfect ? 540 : 460) + g.reps * 55,
        colors: isPerfect
          ? ["#ffe066", "#ff4d6d", "#fff9db"]
          : ["#ff8787", "#ffd43b", "#ffffff"],
      };
    }

    g.lift = 0.25;
    g.flash = -1;
    g.lastFeedback = "ЛОВИ ЗОЛОТОЙ РИТМ МАРША";
    g.feedbackTimer = 0.7;
    return {
      ok: false,
      perfect: false,
      done: false,
      tone: 185,
      colors: ["#ff6b6b"],
    };
  }

  function drawStarPipRow(ctx, cx, y, doneCount, total) {
    const gap = 12;
    const totalW = (total - 1) * gap + 8;
    const x0 = Math.round(cx - totalW / 2);
    for (let i = 0; i < total; i++) {
      const px0 = x0 + i * gap;
      const active = i < doneCount;
      px(ctx, px0 - 1, y - 1, 10, 10, "#141622");
      px(ctx, px0, y, 8, 8, active ? "#d92b3f" : "#283044");
      if (active) {
        px(ctx, px0 + 1, y + 1, 6, 6, "#f5c236");
        px(ctx, px0 + 2, y + 2, 4, 4, "#fff3a1");
        px(ctx, px0 + 3, y + 1, 2, 6, "#ffffff");
        px(ctx, px0 + 1, y + 3, 6, 2, "#ffffff");
      } else {
        px(ctx, px0 + 2, y + 2, 4, 4, "#3b4661");
      }
    }
  }

  // Гладкая 3-проходная пиксельная Stardew-дуга (0 швов, чёткие контуры и живая искра)
  function drawStardewArc(ctx, opts) {
    const cx = opts.cx;
    const ay = opts.ay;
    const rx = opts.rx || 44;
    const ry = opts.ry || 15;
    const outCol = "#161926";

    // Проход 1: тёмный силуэт-основание дуги со скруглёнными торцами
    px(ctx, cx - rx - 2, ay - 2, 1, 5, outCol);
    px(ctx, cx - rx - 1, ay - 3, 1, 7, outCol);
    px(ctx, cx + rx + 1, ay - 3, 1, 7, outCol);
    px(ctx, cx + rx + 2, ay - 2, 1, 5, outCol);
    for (let dx = -rx; dx <= rx; dx++) {
      const nx = dx / rx;
      const dy = -Math.round(Math.sqrt(Math.max(0, 1 - nx * nx)) * ry);
      px(ctx, cx + dx, ay + dy - 4, 1, 9, outCol);
    }

    // Проход 2: непрерывная пиксельная цветная полоса зон с бликом и засечками
    const zoneFn = opts.zoneColor;
    for (let dx = -rx; dx <= rx; dx++) {
      const nx = dx / rx;
      const dy = -Math.round(Math.sqrt(Math.max(0, 1 - nx * nx)) * ry);
      const py = ay + dy;
      const u = Math.acos(Math.max(-1, Math.min(1, -nx))) / Math.PI;
      const pal = zoneFn(u);
      px(ctx, cx + dx, py - 2, 1, 1, pal[0]);
      px(ctx, cx + dx, py - 1, 1, 3, pal[1]);
      px(ctx, cx + dx, py + 2, 1, 1, pal[2]);
    }
    const ticks = opts.ticks || [];
    for (let ti = 0; ti < ticks.length; ti++) {
      const tk = ticks[ti];
      const tNx = -Math.cos(tk.u * Math.PI);
      const tx = cx + Math.round(tNx * rx);
      const ty = ay - Math.round(Math.sqrt(Math.max(0, 1 - tNx * tNx)) * ry);
      px(ctx, tx, ty - 2, 1, 5, "#1b2030");
      px(ctx, tx, ty - 3, 1, 1, tk.col || "#ffe875");
    }

    // Проход 3: выразительный золотой курсор-вымпел с контуром и искрой
    const cur = Math.max(0, Math.min(1, opts.cursor || 0));
    const cNx = -Math.cos(cur * Math.PI);
    const mx = cx + Math.round(cNx * rx);
    const my = ay - Math.round(Math.sqrt(Math.max(0, 1 - cNx * cNx)) * ry);
    const cs = opts.cursorStyle || { fill: "#ffd43b", inner: "#fff3a1", spark: "#fff7b8" };
    px(ctx, mx - 3, my - 4, 7, 9, outCol);
    px(ctx, mx - 2, my - 5, 5, 11, outCol);
    px(ctx, mx - 2, my - 3, 5, 7, cs.fill);
    px(ctx, mx - 1, my - 4, 3, 9, cs.inner);
    px(ctx, mx - 1, my - 2, 2, 3, "#ffffff");
    if (cs.spark) {
      const spY = my - 7 - (Math.floor((opts.t || 0) * 10) % 2);
      px(ctx, mx - 1, spY, 2, 2, cs.spark);
    }
  }

  function drawWidget(ctx, g, t) {
    if (!g) return;
    const cx = Math.round(g.wx != null ? g.wx : g.x);
    const cy = Math.round(g.wy != null ? g.wy : g.y);
    const ay = Math.round(cy - 80);

    // Праздничные взлетающие золотые и алые звёздочки при каждом чётком шаге
    for (let i = 0; i < g.flyers.length; i++) {
      const fl = g.flyers[i];
      const p = Math.min(1, fl.p);
      const fx = Math.round(cx + fl.dx * (0.5 + p * 0.7));
      const fy = Math.round(ay - 8 - Math.sin(p * Math.PI) * 22 - p * 12);
      px(ctx, fx - 3, fy - 3, 6, 6, "#161926");
      px(ctx, fx - 2, fy - 2, 4, 4, fl.col);
      px(ctx, fx - 1, fy - 1, 2, 2, fl.hi);
    }

    const missFlash = g.flash < -0.15;
    const inZone = g.cursor >= 0.20 && g.cursor <= 0.80;
    const isCore = g.cursor >= 0.38 && g.cursor <= 0.62;

    // Торжественная ало-золотая дуга Знаменной группы «Орлёнка»
    drawStardewArc(ctx, {
      cx,
      ay,
      rx: 44,
      ry: 15,
      cursor: g.cursor,
      t,
      ticks: [
        { u: 0.20, col: "#ff8787" },
        { u: 0.38, col: "#ffe875" },
        { u: 0.62, col: "#ffe875" },
        { u: 0.80, col: "#ff8787" },
      ],
      zoneColor(u) {
        if (u >= 0.38 && u <= 0.62) return ["#fff9c4", "#f5c236", "#c48818"];
        if (u >= 0.20 && u <= 0.80) return ["#ff9aa6", "#d92b3f", "#8f1626"];
        if (missFlash) return ["#b84b5a", "#7a2837", "#4d1722"];
        return ["#4c5875", "#323b52", "#222838"];
      },
      cursorStyle: isCore
        ? { fill: "#ffd43b", inner: "#fff6b3", spark: "#ffffff" }
        : (inZone
          ? { fill: "#f03e52", inner: "#ffc9d0", spark: "#ffe066" }
          : { fill: "#c7d2eb", inner: "#eef3ff", spark: null }),
    });

    // 5 золотых звёздных пипсов синхронного марша под сводом дуги
    drawStarPipRow(ctx, cx, ay + 5, g.reps, g.goal);
  }

  function getTagText(g) {
    if (!g) return "";
    if (g.feedbackTimer > 0.12 && g.lastFeedback) {
      return `${g.title} · ${g.lastFeedback}`;
    }
    return `${g.title} · ТАКТ ${g.reps}/${g.goal}`;
  }

  function getTagPos(g) {
    if (!g) return { x: 0, y: 0 };
    const cx = Math.round(g.wx != null ? g.wx : g.x);
    const cy = Math.round(g.wy != null ? g.wy : g.y);
    return { x: cx, y: cy + (g.tagDy || -116) };
  }

  function getPromptInfo(g, isTouch) {
    if (!g) return null;
    return {
      badge: `ЗНАМЕННАЯ ГРУППА · ${g.reps}/${g.goal}`,
      title: isTouch
        ? "Жми кнопку в золотом центре дуги — чеканим шаг и поднимаем знамя!"
        : "Жми Пробел в золотом центре дуги — чеканим шаг и поднимаем знамя!",
      actionText: `МАРШ ${g.reps}/${g.goal}`,
    };
  }

  const API = {
    create,
    update,
    hit,
    drawWidget,
    getTagPos,
    getTagText,
    getPromptInfo,
  };

  window.GymCanvasGames = API;
  window.Minigames = API;

  window.GymMiniGames = {
    open() {},
    close() {},
    isOpen() { return false; },
  };
})();
