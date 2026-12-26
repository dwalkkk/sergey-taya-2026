/* ==========================================================================
   app.js - Игровой движок "СЕРЁЖА И ТАЯ — Наша история • От «Звёздного» в закат"
   ========================================================================== */
(function () {
  "use strict";
  if (window.__mdVersionBlocked) return;
  window.PixelSprites?.nanoWorld?.preload?.();

  const STORAGE_VIEWED = "st2026_viewed_v1";
  const STORAGE_MONTH = "st2026_month_v1";
  const STORAGE_DRAFT = "st2026_draft_v1";
  const STORAGE_ACH = "st2026_ach_v1";
  const STORAGE_TRAIL = "st2026_trail_v1";
  const STORAGE_STORY = "st2026_story_v1";

  function isIosInstallRequired() {
    return Boolean(document.body && document.body.classList.contains("ios-install-required"));
  }
  const CEREMONY_GAMES = ["flag_ceremony"];

  const DEFAULT_CHAPTERS_SHORT = [
    "1 ноя 24",
    "4 000 км",
    "30 дек 25",
    "Йошкар-Ола",
    "20 апр",
    "12 июн",
    "Москва",
    "В закат",
  ];

  const MONTHS_GEN = [
    "января", "февраля", "марта", "апреля", "мая", "июня",
    "июля", "августа", "сентября", "октября", "ноября", "декабря"
  ];
  const WEEKDAYS_RU = [
    "воскресенье", "понедельник", "вторник", "среда", "четверг", "пятница", "суббота"
  ];

  const WORLD = {
    w: 3840,
    h: 2560,
  };

  const BASE_DATA = JSON.parse(JSON.stringify(window.LOVE_DATA || { meta: {}, months: [] }));
  let DATA = loadDraftOrBase();
  const previewUrls = new Map();

  function getChapterCount() {
    return Math.max(1, (DATA && Array.isArray(DATA.months) && DATA.months.length) ? DATA.months.length : 8);
  }

  function getChapterShortLabel(idx) {
    const m = DATA && Array.isArray(DATA.months) ? DATA.months[idx] : null;
    if (m && m.shortName) return String(m.shortName);
    if (getChapterCount() === 8 && DEFAULT_CHAPTERS_SHORT[idx]) return DEFAULT_CHAPTERS_SHORT[idx];
    if (m && m.name) {
      const clean = String(m.name).trim();
      return clean.length > 11 ? clean.slice(0, 10) : clean;
    }
    return DEFAULT_CHAPTERS_SHORT[idx] || `Глава ${idx + 1}`;
  }

  function resolveCalendarMonthYear(month, monthIdx) {
    const cy = month && (Number.isInteger(month.calendarYear) ? month.calendarYear : (Number.isInteger(month.calYear) ? month.calYear : null));
    const cm = month && (Number.isInteger(month.calendarMonth) ? month.calendarMonth : (Number.isInteger(month.calMonth) ? month.calMonth : null));
    if (cy !== null && cm !== null) {
      return { year: cy, monthIndex0: Math.max(0, Math.min(11, cm)) };
    }
    const hay = `${(month && month.id) || ""} ${(month && month.name) || ""} ${(month && month.subtitle) || ""}`.toLowerCase();
    let year = (month && Number.isInteger(month.year)) ? month.year : ((DATA && DATA.meta && DATA.meta.year) || 2026);
    if (hay.includes("2024")) year = 2024;
    else if (hay.includes("2025")) year = 2025;
    else if (hay.includes("2026")) year = 2026;

    const monthMatchers = [
      ["январ", 0], ["феврал", 1], ["март", 2], ["апрел", 3],
      ["май", 4], ["мая", 4], ["июн", 5], ["июл", 6],
      ["август", 7], ["сентябр", 8], ["октябр", 9], ["ноябр", 10], ["декабр", 11],
    ];
    for (let i = 0; i < monthMatchers.length; i++) {
      if (hay.includes(monthMatchers[i][0])) {
        return { year, monthIndex0: monthMatchers[i][1] };
      }
    }
    const fallbackBySlot = [
      { year: 2024, monthIndex0: 10 }, // 0: 1 ноября 2024
      { year: 2025, monthIndex0: 0 },  // 1: 2024–2025 на расстоянии
      { year: 2025, monthIndex0: 11 }, // 2: 30 декабря 2025
      { year: 2026, monthIndex0: 1 },  // 3: зима–весна, Йошкар-Ола
      { year: 2026, monthIndex0: 3 },  // 4: 20 апреля
      { year: 2026, monthIndex0: 5 },  // 5: 12 июня, Байкал
      { year: 2026, monthIndex0: 6 },  // 6: лето, Москва
      { year: 2026, monthIndex0: 7 },  // 7: финал, Йошкар-Ола -> в закат
    ];
    return fallbackBySlot[monthIdx] || { year, monthIndex0: monthIdx % 12 };
  }

  function getInteriorsApi() {
    return window.PixelInteriors || window.Interiors || null;
  }

  function getMinigamesApi() {
    return window.GymCanvasGames || window.Minigames || null;
  }

  const state = {
    screen: "title",
    currentMonthIdx: loadLastMonth(),
    cursorDay: 1,
    viewedIds: loadViewedSet(),
    activeMemIndex: 0,
    activeMemList: [],
    voiceMonthIdx: -1,
    voicePlaying: false,
    coupleFrame: 0,
    confetti: [],
    titleAnimId: null,
    mapAnimId: null,
    finaleAnimId: null,

    // Игровое состояние на карте и в интерьерах
    player: {
      x: 396,
      y: 448,
      vx: 0,
      vy: 0,
      facingLeft: false,
      dir: "down", // "down" | "up" | "left" | "right"
      walkTimer: 0,
      frame: 0,
      target: null,
      path: [],
      pendingSpot: null,
    },
    camera: { x: 0, y: 0 },
    camZoom: { cur: 1, target: 1, focusX: null, focusY: null, speed: 5.5 },
    lastViewW: 0,
    lastViewH: 0,
    mapBaseVW: 0,
    mapBaseVH: 0,
    cinematic: null,
    input: { up: false, down: false, left: false, right: false, drift: false, sprint: false },
    debugCollisions: (() => { try { return new URLSearchParams(window.location.search).get("debug") === "1"; } catch { return false; } })(),
    nearSpot: null,
    footprints: [],
    tireTracks: [],
    interior: null,
    speechBubble: null,
    gymDone: new Set(),
    celebrateTimer: 0,
    mapSparks: [],
    achievements: loadAchievements(),
    achTimer: null,
    camShake: 0,
    hitstop: 0,
    damageVignette: 0,
    idleTime: 0,
    transitioning: false,
    dialogue: {
      active: false,
      who: "sergey",
      expr: "happy",
      fullText: "",
      shownLen: 0,
      timer: 0,
      typeTimer: 0,
    },
    story: loadStory(),
    dialogueSeq: null,
    storyCutscene: null,
    overlayActive: false,
    joyVec: null,
    emote: null,
    actionCutscene: null,
    worldPose: null,
    carryingTreat: null,
    noticeIdx: 0,
    gymLive: null,
    trailCar: {
      s: null, off: 72, driving: false, col: "#d4a238", facingLeft: false,
      dir8: 0, angle: 0, vx: 0, vy: 0, wheelPhase: 0, brake: false,
      drifting: false, driftAmount: 0, driftHold: 0, slipAngle: 0,
      lastRearL: null, lastRearR: null,
      hornPulse: 0, exhaustT: 0,
    },

    // Состояние открытого мира путешествия Серёжи и Таи
    trail: {
      s: 230,
      off: 0,
      x: null,
      y: null,
      targetX: null,
      targetY: null,
      route: [],
      targetS: null,
      targetOff: null,
      waypoint: null,
      panelTab: "quests",
      pendingSit: null,
      lastBannerCh: -1,
      walkSpeed: 280,
      pendingSpot: null,
      chapter: 0,
      opened: new Set(),
      bannerActive: false,
      bannerTimer: null,
      lastRenderedChapter: -1,
      lastRenderedOpenedSize: -1,
      lastRenderedQuestSig: "",
    },
  };

  const $ = (id) => document.getElementById(id);
  const screens = {
    title: $("screen-title"),
    map: $("screen-map"),
    calendar: $("screen-calendar"),
    finale: $("screen-finale"),
  };
  const voiceAudio = $("voice-audio");
  const memVideo = $("mem-video");

  /* ---------------------- Хранилище ---------------------- */
  function loadViewedSet() {
    try {
      const arr = JSON.parse(localStorage.getItem(STORAGE_VIEWED) || "[]");
      return new Set(Array.isArray(arr) ? arr : []);
    } catch {
      return new Set();
    }
  }
  function saveViewedSet() {
    try { localStorage.setItem(STORAGE_VIEWED, JSON.stringify([...state.viewedIds])); } catch {}
  }
  function loadAchievements() {
    try {
      const arr = JSON.parse(localStorage.getItem(STORAGE_ACH) || "[]");
      return new Set(Array.isArray(arr) ? arr : []);
    } catch {
      return new Set();
    }
  }
  function saveAchievements() {
    try { localStorage.setItem(STORAGE_ACH, JSON.stringify([...state.achievements])); } catch {}
  }
  function loadLastMonth() {
    try {
      const maxCh = Math.max(1, (BASE_DATA && Array.isArray(BASE_DATA.months) && BASE_DATA.months.length) ? BASE_DATA.months.length : 8);
      const n = Number(localStorage.getItem(STORAGE_MONTH));
      return Number.isInteger(n) && n >= 0 && n < maxCh ? n : 0;
    } catch { return 0; }
  }
  function saveLastMonth(idx) {
    try { localStorage.setItem(STORAGE_MONTH, String(idx)); } catch {}
  }
  function loadTrailState() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_TRAIL) || "null");
      if (raw && typeof raw === "object") {
        if (typeof raw.x === "number" && typeof raw.y === "number" && Number.isFinite(raw.x) && Number.isFinite(raw.y)) {
          const TW = window.TrailWorld;
          state.trail.x = Math.max(110, Math.min((TW ? TW.W : 3840) - 110, raw.x));
          state.trail.y = Math.max(120, Math.min((TW ? TW.H : 2560) - 110, raw.y));
        }
        if (Array.isArray(raw.opened)) {
          const maxCh = getChapterCount();
          state.trail.opened = new Set(raw.opened.filter((n) => Number.isInteger(n) && n >= 0 && n < maxCh));
        }
      }
    } catch {}
  }
  function saveTrailState() {
    try {
      localStorage.setItem(STORAGE_TRAIL, JSON.stringify({
        x: Math.round(state.trail.x ?? 420),
        y: Math.round(state.trail.y ?? 640),
        s: Math.round(state.trail.s || 0),
        opened: [...state.trail.opened],
      }));
    } catch {}
  }
  function defaultStory() {
    return {
      prologue: false,
      diaryFound: false,
      orlyonokMeet: false,
      letters: [],
      distanceNy: false,
      yoshkarVisit: false,
      orlyonokFlag: false,
      flagGroupDone: false,
      irkutskBaikal: false,
      moscowTrip: false,
      yoshkarHome: false,
      snowAngels: [],
      seenIntro: [],
    };
  }
  function loadStory() {
    const base = defaultStory();
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_STORY) || "null");
      if (raw && typeof raw === "object") {
        base.prologue = Boolean(raw.prologue);
        base.orlyonokMeet = Boolean(raw.orlyonokMeet);
        base.letters = Array.isArray(raw.letters) ? [...new Set(raw.letters.filter((x) => typeof x === "string" && x.length > 0))].slice(0, 6) : [];
        base.distanceNy = Boolean(raw.distanceNy);
        base.yoshkarVisit = Boolean(raw.yoshkarVisit);
        const flagDone = Boolean(raw.orlyonokFlag || raw.flagGroupDone);
        base.orlyonokFlag = flagDone;
        base.flagGroupDone = flagDone;
        base.irkutskBaikal = Boolean(raw.irkutskBaikal);
        base.moscowTrip = Boolean(raw.moscowTrip);
        base.yoshkarHome = Boolean(raw.yoshkarHome);
        if (Array.isArray(raw.completed)) {
          base.completed = raw.completed.filter((id) => CEREMONY_GAMES.includes(id));
          if (base.completed.includes("flag_ceremony")) {
            base.orlyonokFlag = true;
            base.flagGroupDone = true;
          }
        }
        if (Array.isArray(raw.snowAngels)) {
          base.snowAngels = raw.snowAngels
            .filter((a) => a && Number.isFinite(a.x) && Number.isFinite(a.y))
            .slice(-24)
            .map((a) => {
              const rx = Math.round(a.x);
              const ry = Math.round(a.y);
              const hash = Math.abs((rx * 73856093) ^ (ry * 19349663));
              const variant = Number.isInteger(a.variant) && a.variant >= 0 && a.variant < 5 ? a.variant : (hash % 5);
              const mirror = (a.mirror === 0 || a.mirror === 1) ? a.mirror : ((hash >> 3) & 1);
              return {
                x: rx,
                y: ry,
                progress: Math.max(0.2, Math.min(1, Number(a.progress) || 1)),
                variant,
                mirror,
              };
            });
        }
        if (Array.isArray(raw.seenIntro)) {
          base.seenIntro = [...new Set(raw.seenIntro.filter((x) => typeof x === "string"))];
        }
        const hasProgress = base.orlyonokMeet || base.letters.length > 0 || base.distanceNy || base.yoshkarVisit
          || base.orlyonokFlag || base.irkutskBaikal || base.moscowTrip || base.yoshkarHome;
        base.diaryFound = typeof raw.diaryFound === "boolean" ? raw.diaryFound : hasProgress;
      }
    } catch {}
    return base;
  }
  function saveStory() {
    try {
      localStorage.setItem(STORAGE_STORY, JSON.stringify({ ...state.story, completed: [...state.gymDone] }));
    } catch {}
  }
  function loadDraftOrBase() {
    try {
      const raw = localStorage.getItem(STORAGE_DRAFT);
      if (raw) {
        const parsed = JSON.parse(raw);
        const expectedLen = (BASE_DATA && Array.isArray(BASE_DATA.months) && BASE_DATA.months.length) ? BASE_DATA.months.length : 8;
        if (parsed && parsed.meta && Array.isArray(parsed.months) && parsed.months.length === expectedLen) {
          parsed.months.forEach((m, i) => {
            const b = BASE_DATA.months[i] || {};
            if (!m.place) m.place = b.place;
            if (!m.landmark) m.landmark = b.landmark;
            if (typeof m.mapX !== "number") m.mapX = b.mapX;
            if (typeof m.mapY !== "number") m.mapY = b.mapY;
          });
          if (!Array.isArray(parsed.extraPhotos)) {
            parsed.extraPhotos = JSON.parse(JSON.stringify(BASE_DATA.extraPhotos || []));
          }
          return parsed;
        }
      }
    } catch {}
    return JSON.parse(JSON.stringify(BASE_DATA));
  }
  function saveDraft() {
    try { localStorage.setItem(STORAGE_DRAFT, JSON.stringify(DATA)); } catch {}
  }

  /* --------------------------- Хелперы --------------------------- */
  function getAllMemories() {
    const list = [];
    DATA.months.forEach((m, mi) => {
      (m.memories || []).forEach((mem) => {
        list.push({ ...mem, monthIndex: mi, monthName: m.name });
      });
    });
    return list;
  }

  function getStats() {
    const all = getAllMemories();
    const viewed = all.filter((m) => state.viewedIds.has(m.id)).length;
    return { total: all.length, viewed };
  }

  function resolveMediaSrc(src) {
    if (!src) return "";
    return previewUrls.has(src) ? previewUrls.get(src) : src;
  }

  function getMemoryThumb(mem) {
    if (!mem) return "";
    if (mem.thumb) return resolveMediaSrc(mem.thumb);
    if (mem.src && previewUrls.has(mem.src)) return previewUrls.get(mem.src);
    if (mem.src && /^media\/(photos|videos)\//i.test(mem.src)) {
      const base = mem.src.split("/").pop().replace(/\.[^.]+$/, "");
      return `media/thumbs/${base}.jpg`;
    }
    return resolveMediaSrc(mem.src);
  }

  function formatTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return "0:00";
    const s = Math.floor(sec);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  }

  function formatRuDate(monthIndex, day) {
    const month = (DATA && Array.isArray(DATA.months) && DATA.months[monthIndex]) || null;
    const resolved = resolveCalendarMonthYear(month, Number.isInteger(monthIndex) ? monthIndex : 0);
    const d = new Date(resolved.year, resolved.monthIndex0, day);
    return `${day} ${MONTHS_GEN[resolved.monthIndex0]} ${resolved.year}, ${WEEKDAYS_RU[d.getDay()] || ""}`;
  }

  function pluralMemories(n) {
    const m10 = n % 10;
    const m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return "воспоминание";
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return "воспоминания";
    return "воспоминаний";
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function hasSavedProgress() {
    const st = state.story || {};
    return Boolean(
      st.prologue
      || st.diaryFound
      || st.orlyonokMeet
      || (Array.isArray(st.letters) && st.letters.length > 0)
      || st.distanceNy
      || st.yoshkarVisit
      || st.orlyonokFlag
      || st.irkutskBaikal
      || st.moscowTrip
      || st.yoshkarHome
      || (Array.isArray(st.snowAngels) && st.snowAngels.length > 0)
      || (state.trail && state.trail.opened && state.trail.opened.size > 0)
      || (state.viewedIds && state.viewedIds.size > 0)
      || (state.gymDone && state.gymDone.size > 0)
      || (state.achievements && state.achievements.size > 0)
    );
  }

  function resetAllProgress(silent) {
    try {
      localStorage.removeItem(STORAGE_STORY);
      localStorage.removeItem(STORAGE_TRAIL);
      localStorage.removeItem(STORAGE_ACH);
      localStorage.removeItem(STORAGE_VIEWED);
      localStorage.removeItem(STORAGE_MONTH);
    } catch {}
    state.story = defaultStory();
    state.trail.opened = new Set();
    state.trail.waypoint = null;
    state.trail.x = null;
    state.trail.y = null;
    state.trail.s = 230;
    state.trail.targetX = null;
    state.trail.targetY = null;
    state.trail.route = [];
    state.trail.pendingSpot = null;
    state.trail.pendingSit = null;
    state.viewedIds = new Set();
    state.achievements = new Set();
    state.gymDone = new Set();
    state.worldPose = null;
    state.carryingTreat = null;
    state.interior = null;
    state.cinematic = null;
    state.camZoom = { cur: 1, target: 1, focusX: null, focusY: null, speed: 5.5 };
    document.body.classList.remove("gym-live-open", "cinematic-open", "world-pose-open");
    state.dialogueSeq = null;
    hideDialogue();
    state.trailCar.driving = false;
    state.trailCar.x = null;
    state.trailCar.y = null;
    state.trailCar.vx = 0;
    state.trailCar.vy = 0;
    state.trailCar.drifting = false;
    state.trailCar.driftAmount = 0;
    state.tireTracks = [];
    state.trailPrints = [];
    state.mapSparks = [];
    $("app").classList.remove("is-driving");
    if ($("btn-car-drift")) $("btn-car-drift").classList.add("hidden");
    saveStory();
    syncPlayerToTrail();
    saveTrailState();
    renderTrailChaptersUI(true);
    updateTrailNextButton();
    updateQuestPill();
    applyMetaUI();
    if (!silent && $("title-progress")) {
      $("title-progress").textContent = "прогресс сброшен · найди «Дневник нашей истории» у берега «Орлёнка»";
    }
  }

  function applyMetaUI() {
    const leftName = DATA.meta.titleLeft || "СЕРЁЖА";
    const rightName = DATA.meta.titleRight || "ТАЯ";
    $("title-left").textContent = leftName;
    $("title-right").textContent = rightName;
    $("title-subtitle").textContent = DATA.meta.subtitle || "от «Звёздного» — в закат";
    document.title = "Серёжа и Тая — Наша история";
    $("letter-title").textContent = DATA.meta.finaleTitle || "Любимая Тая";
    $("letter-body").textContent = DATA.meta.finaleLetter || "";
    const chNames = document.querySelector(".trail-ch-names");
    if (chNames) chNames.textContent = "Наша история";

    const forceEdit = new URLSearchParams(window.location.search).get("edit") === "1";
    $("btn-open-editor").classList.toggle("hidden", !(DATA.meta.showEditorButton || forceEdit));

    const { total, viewed } = getStats();
    const hasProg = hasSavedProgress();
    const startLbl = $("btn-start-label");
    if (startLbl) startLbl.textContent = hasProg ? "Продолжить" : "Начать";
    if ($("btn-reset-progress")) {
      $("btn-reset-progress").classList.toggle("hidden", !hasProg);
    }
    if ($("reset-confirm-box")) {
      $("reset-confirm-box").classList.add("hidden");
    }
    const openedCh = (state.trail && state.trail.opened) ? state.trail.opened.size : 0;
    const chTotal = getChapterCount();
    $("title-progress").textContent = hasProg
      ? `открыто ${viewed} из ${total} ${pluralMemories(total)} · ${openedCh} из ${chTotal} глав`
      : "для Таи и Серёжи · наше путешествие через города";
    $("map-progress").textContent = `${viewed}/${total}`;
  }

  /* ---------------------- Переключение экранов и переходы ---------------------- */
  function runSceneTransition(cb) {
    const tr = $("scene-transition");
    if (!tr || state.transitioning) {
      if (cb) cb();
      return;
    }
    state.transitioning = true;
    tr.classList.add("is-active");
    setTimeout(() => {
      if (cb) cb();
      requestAnimationFrame(() => {
        tr.classList.remove("is-active");
        setTimeout(() => { state.transitioning = false; }, 220);
      });
    }, 180);
  }

  function showScreen(name) {
    if (name !== "calendar") {
      stopVoice();
      stopCalWalker();
    }
    if (name !== "map") {
      hideChapterBanner();
      state.dialogueSeq = null;
      hideDialogue();
      if (window.CrispText) window.CrispText.clear();
      state.emote = null;
      if (name !== "title") Sfx.updateNature("none", 0, 0, 0);
      Sfx.stopEngine();
    }
    closeSoundSettingsPanel();
    clearInputs();
    state.screen = name;
    $("app").classList.toggle("on-map", name === "map");
    $("app").classList.toggle("on-trail", name === "map" && !state.interior);

    Object.entries(screens).forEach(([key, el]) => {
      el.classList.toggle("active", key === name);
    });

    if (name === "title") {
      applyMetaUI();
      stopMapLoop();
      stopFinaleCanvas();
      startTitleCanvas();
    } else if (name === "map") {
      applyMetaUI();
      if (!state.interior) {
        syncPlayerToTrail();
        renderTrailChaptersUI(true);
        updateTrailNextButton();
      }
      updateQuestPill();
      stopTitleCanvas();
      stopFinaleCanvas();
      startMapLoop();
      if (!state.interior && !state.story.prologue && !state.dialogueSeq) {
        const dp = (window.TrailWorld && window.TrailWorld.DIARY_POS) || { x: state.player.x, y: state.player.y + 56 };
        const fx = Math.round((state.player.x + dp.x) * 0.5);
        const fy = Math.round((state.player.y + dp.y) * 0.5 - 6);
        playDialogueSeq([
          { who: "sergey", text: "Тая, смотри — прямо у берега «Орлёнка» лежит наш дневник! Здесь всё началось 1 ноября 2024 года", expr: "happy" },
          { who: "taya", text: "Тот самый вечер в «Звёздном» и шум Чёрного моря… неужели тут вся наша история?", expr: "happy" },
          { who: "sergey", text: "Каждая глава: от знакомства и года между Йошкар-Олой и Иркутском до Байкала, Москвы и нашего заката!", expr: "love" },
          { who: "taya", text: "Идём скорее поднимем его — хочу пройти весь наш путь с тобой за руку!", expr: "love" },
        ], () => {
          state.story.prologue = true;
          saveStory();
          if (!state.story.diaryFound && window.TrailWorld && window.TrailWorld.DIARY_POS) {
            const dPos = window.TrailWorld.DIARY_POS;
            pinWaypoint(dPos.x, dPos.y, "Дневник истории", "story-diary");
          }
          updateQuestPill();
        }, {
          focus: { x: fx, y: fy, z: 1.22, zTouch: 1.12 },
        });
      }
    } else if (name === "calendar") {
      stopTitleCanvas();
      stopMapLoop();
      stopFinaleCanvas();
      renderCalendar(state.currentMonthIdx);
    } else if (name === "finale") {
      stopTitleCanvas();
      stopMapLoop();
      renderFinale();
      startFinaleCanvas();
    }
  }

  const releaseHeldMapInputs = new Set();
  const narrowPortrait = window.matchMedia("(orientation: portrait) and (max-width: 900px)");
  let rotationPaused = false;
  let portraitFocusReturn = null;

  function isPortraitGameViewport() {
    return window.innerWidth <= 900 && window.innerHeight > window.innerWidth;
  }

  function syncRotationPause() {
    const next = isPortraitGameViewport() && !isIosInstallRequired();
    const rot = $("rotate-overlay");
    if (rot) rot.style.display = next ? "flex" : "none";
    if (next === rotationPaused) return;
    rotationPaused = next;
    clearInputs();
    const app = $("app");
    if (next) {
      portraitFocusReturn = document.activeElement;
      for (const mover of [state.player, state.trailCar, state.car]) {
        if (!mover) continue;
        mover.vx = 0;
        mover.vy = 0;
      }
      if (app) app.inert = true;
      if (typeof Sfx !== "undefined") {
        Sfx.stopEngine();
        if (Sfx.silenceSpeech) Sfx.silenceSpeech();
      }
      if (typeof pauseDialogueReveal === "function") pauseDialogueReveal();
    } else {
      if (app) app.inert = false;
      if (typeof resumeDialogueReveal === "function") resumeDialogueReveal();
      if (portraitFocusReturn && portraitFocusReturn.getClientRects && portraitFocusReturn.getClientRects().length) {
        portraitFocusReturn.focus({ preventScroll: true });
      }
      portraitFocusReturn = null;
    }
  }

  window.addEventListener("resize", syncRotationPause);
  if (window.visualViewport) window.visualViewport.addEventListener("resize", syncRotationPause);
  window.addEventListener("orientationchange", () => requestAnimationFrame(syncRotationPause));
  if (narrowPortrait.addEventListener) narrowPortrait.addEventListener("change", syncRotationPause);
  else if (narrowPortrait.addListener) narrowPortrait.addListener(syncRotationPause);

  const heldActionKeys = new Set();
  const heldShiftKeys = new Set();
  const heldMoveKeys = new Set();
  const movementNeedsUp = new Set();
  const calHeldDirs = [];

  function actionCode(e) {
    if (["KeyE", "Space", "Enter", "NumpadEnter"].includes(e.code)) return e.code;
    return ({ e: "KeyE", "у": "KeyE", " ": "Space", enter: "Enter" })[e.key && e.key.toLowerCase()] || "";
  }

  function movementCode(e) {
    return /^(Arrow(Up|Down|Left|Right)|Key[WASD])$/.test(e.code)
      ? e.code
      : ({ w: "KeyW", a: "KeyA", s: "KeyS", d: "KeyD", "ц": "KeyW", "ф": "KeyA", "ы": "KeyS", "в": "KeyD" })[e.key && e.key.toLowerCase()];
  }

  function resetPhysicalKeys() {
    heldShiftKeys.clear();
    heldMoveKeys.clear();
    movementNeedsUp.clear();
    calHeldDirs.length = 0;
    if (typeof calWalker !== "undefined") calWalker.queuedDir = null;
    if (heldActionKeys.size) needsActionRelease = true;
    clearInputs();
  }

  function clearInputs() {
    for (const release of releaseHeldMapInputs) release();
    state.input.up = false;
    state.input.down = false;
    state.input.left = false;
    state.input.right = false;
    state.input.drift = false;
    state.input.sprint = false;
    for (const code of heldMoveKeys) movementNeedsUp.add(code);
    const driftBtn = $("btn-car-drift");
    if (driftBtn) driftBtn.classList.remove("is-drifting");
    state.joyVec = null;
    state.player.target = null;
    state.player.path = [];
    state.player.pendingSpot = null;
    state.trail.targetS = null;
    state.trail.targetOff = null;
    state.trail.targetX = null;
    state.trail.targetY = null;
    state.trail.route = [];
    state.trail.pendingSit = null;
    state.trail.pendingSpot = null;
    const joyEl = $("touch-dpad");
    const mcKnob = $("mc-joy-knob");
    if (joyEl) joyEl.classList.remove("is-active");
    if (mcKnob) mcKnob.style.transform = "translate3d(0px, 0px, 0)";
  }

  function resumeActiveScreenLoop() {
    if (!window.__mdBootReady || isIosInstallRequired()) return;
    clearInputs();
    if (state.screen === "title") {
      if (window._titleResize) {
        try { window._titleResize(); } catch {}
      }
      if (!state.titleAnimId) startTitleCanvas();
    } else if (state.screen === "map") {
      if (window._mapResize) {
        try { window._mapResize(); } catch {}
      }
      if (!state.mapAnimId) startMapLoop();
    } else if (state.screen === "finale") {
      if (!state.finaleAnimId) startFinaleCanvas();
    }
  }

  window.addEventListener("blur", resetPhysicalKeys);
  window.addEventListener("pagehide", () => { if (state.screen === "finale") stopFinaleCanvas(); });
  window.addEventListener("pageshow", () => {
    resumeActiveScreenLoop();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      clearInputs();
      if (state.screen === "finale") stopFinaleCanvas();
    } else {
      resumeActiveScreenLoop();
    }
  });

  /* ==================== ЭКРАН 1: ЗИМНИЙ СТАРТ ==================== */
  const snowFlakes = Array.from({ length: 76 }, (_, i) => ({
    x: ((i * 137.5) % 1000) / 1000,
    y: ((i * 73.1) % 1000) / 1000,
    size: i % 5 === 0 ? 3 : 2,
    speed: 0.028 + (i % 7) * 0.008,
    drift: (i % 2 === 0 ? 1 : -1) * (0.005 + (i % 4) * 0.003),
  }));

  const stars = Array.from({ length: 64 }, (_, i) => ({
    x: ((i * 197.3) % 1000) / 1000,
    y: ((i * 89.7) % 420) / 1000,
    phase: i * 0.9,
    big: i % 9 === 0,
  }));

  const floatHearts = [];

  function pickArtPixelScale(clientH, maxArtH) {
    // Строго целочисленный масштаб: на ПК (clientH >= 540) целевая высота кадра ~270 арт-px,
    // на мобильном landscape (clientH < 540) ~182 арт-px (~1.6x крупнее открытый мир на iPhone, интерьеры остаются 1x).
    const isMobileH = clientH < 540;
    const dpr = window.devicePixelRatio || 1;
    const effDpr = isMobileH ? Math.max(dpr, 2) : dpr;
    const devH = Math.max(1, Math.round(Math.max(1, clientH) * effDpr));
    const cap = Math.max(120, maxArtH || 450);
    const targetArtH = isMobileH ? 182 : 270;
    let k = Math.max(isMobileH ? 4 : 3, Math.round(devH / targetArtH));
    while (Math.ceil(devH / k) > cap && k < 12) k++;
    return { k, effDpr };
  }

  function pickPixelScale(clientH, worldH) {
    const maxArtH = Math.floor(Math.max(240, worldH || 900) / 2);
    return pickArtPixelScale(clientH, maxArtH).k;
  }

  function startTitleCanvas() {
    if (state.titleAnimId) return;
    const canvas = $("title-canvas");
    const ctx = canvas.getContext("2d");
    const textCanvas = $("title-text-canvas");
    const textCtx = textCanvas ? textCanvas.getContext("2d") : null;
    let lastTs = performance.now();
    let elapsed = 0;

    let lastCW = 0;
    let lastCH = 0;
    let lastK = 0;
    let worldVW = 960;
    let worldVH = 540;

    function resize() {
      const cw = canvas.clientWidth || window.innerWidth;
      const ch = canvas.clientHeight || window.innerHeight;
      const worldH = window.TrailWorld ? window.TrailWorld.H : 900;
      const maxArtH = Math.floor(worldH / 2);
      const { k, effDpr } = pickArtPixelScale(ch, maxArtH);
      lastCW = cw;
      lastCH = ch;
      lastK = k;
      const artW = Math.max(180, Math.round((cw * effDpr) / k));
      const artH = Math.min(maxArtH, Math.max(120, Math.round((ch * effDpr) / k)));
      canvas.width = artW;
      canvas.height = artH;
      worldVW = artW * 2;
      worldVH = artH * 2;
      if (textCanvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 3);
        const nw = Math.max(1, Math.round(cw * dpr));
        const nh = Math.max(1, Math.round(ch * dpr));
        if (textCanvas.width !== nw || textCanvas.height !== nh) {
          textCanvas.width = nw;
          textCanvas.height = nh;
        }
      }
    }
    resize();
    window._titleResize = resize;
    window.addEventListener("resize", resize);

    function draw(ts) {
      if (state.screen !== "title") {
        state.titleAnimId = null;
        return;
      }
      const cw = canvas.clientWidth || window.innerWidth;
      const ch = canvas.clientHeight || window.innerHeight;
      const worldH = window.TrailWorld ? window.TrailWorld.H : 900;
      const curK = pickPixelScale(ch, worldH);
      if (cw !== lastCW || ch !== lastCH || curK !== lastK) resize();
      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;
      elapsed += dt;

      const vw = worldVW;
      const vh = worldVH;
      ctx.imageSmoothingEnabled = false;

      if (window.TrailWorld) {
        const TW = window.TrailWorld;
        const heroX = (TW.START_POS && TW.START_POS.x) || 1160;
        const heroY = (TW.START_POS && TW.START_POS.y) || 640;
        const drift = Math.sin(elapsed * 0.45) * 18;
        const baseCamX = Math.max(0, Math.min(TW.W - vw, heroX - vw * 0.25 + drift));
        const baseCamY = Math.max(0, Math.min(Math.max(0, TW.H - vh), heroY - vh * 0.56));
        const idleBob = Math.sin(elapsed * 2.8) > 0.35 ? 2 : 0;

        // Серёжа и Тая стоят у морской аллеи «Орлёнка» лицом друг к другу в пропорциональном масштабе sc=2
        const sc = 2;
        const sergeyX = Math.round((heroX - 15 * sc) / 2) * 2;
        const tayaX = Math.round((heroX - 1 * sc) / 2) * 2;
        const charY = Math.round((heroY - 23 * sc) / 2) * 2;

        if (Math.random() < dt * 0.95) {
          floatHearts.push({
            x: heroX + (Math.random() - 0.5) * 18,
            y: charY - 4,
            vy: 20 + Math.random() * 14,
            life: 1.5,
          });
        }
        for (let i = floatHearts.length - 1; i >= 0; i--) {
          const fh = floatHearts[i];
          fh.y -= fh.vy * dt;
          fh.life -= dt;
          if (fh.life <= 0) floatHearts.splice(i, 1);
        }

        const snapCamX = Math.floor(baseCamX / 2) * 2;
        const snapCamY = Math.floor(baseCamY / 2) * 2;
        const drawTitleCouple = (c) => {
          drawPixelPad(c, heroX, heroY + 4, Math.round(13 * sc), Math.round(3.5 * sc), "rgba(22, 28, 44, 0.28)", "rgba(22, 28, 44, 0.12)");
          window.PixelSprites.drawCharacter(c, "sergey", sergeyX, charY - idleBob, sc, 0, "summer", false, "right");
          window.PixelSprites.drawCharacter(c, "taya", tayaX, charY - (idleBob ? 0 : 2), sc, 0, "summer", false, "left");
          floatHearts.forEach((fh) => {
            c.save();
            c.globalAlpha = Math.max(0, Math.min(1, fh.life / 1.5));
            window.PixelSprites.drawPixelHeart(c, fh.x - 5, fh.y, 2, "#ff4d6d", "#ffd0d9");
            c.restore();
          });
        };

        const actors = [
          {
            x: heroX,
            y: heroY + 4,
            draw: drawTitleCouple,
          },
        ];

        // Прямой рендер мира и погоды в видимый #title-canvas без промежуточного off-DOM буфера!
        TW.draw(ctx, baseCamX, baseCamY, vw, vh, elapsed, {
          actors,
          openedChests: state.trail.opened,
          nextChest: 0,
          scaleX: 0.5,
          scaleY: 0.5,
        });

        ctx.save();
        ctx.setTransform(0.5, 0, 0, 0.5, 0, 0);
        ctx.imageSmoothingEnabled = false;
        TW.drawOverlay(ctx, baseCamX, baseCamY, vw, vh, elapsed, {
          nextChest: 0,
          skipVignette: true,
          skipCrispText: true,
        });
        ctx.fillStyle = "rgba(18, 22, 34, 0.34)";
        ctx.fillRect(0, 0, vw + 4, vh + 4);
        ctx.restore();
        ctx.setTransform(1, 0, 0, 1, 0, 0);

        // Имена над парой 1:1 в device pixels на #title-text-canvas (0 мыла и 0 fillText в арт-буфере!)
        if (textCanvas && textCtx) {
          textCtx.setTransform(1, 0, 0, 1, 0, 0);
          textCtx.imageSmoothingEnabled = false;
          textCtx.clearRect(0, 0, textCanvas.width, textCanvas.height);
          const kx = textCanvas.width / Math.max(1, vw);
          const ky = textCanvas.height / Math.max(1, vh);
          const fontPx = 8 * Math.max(1, Math.min(3, Math.round((8 * kx) / 8)));
          const boyText = DATA.meta.boyName || "Серёжа";
          const girlText = DATA.meta.girlName || "Тая";
          textCtx.font = `${fontPx}px "MinecraftPixel", monospace`;
          const wBoy = textCtx.measureText(boyText).width;
          const wGirl = textCtx.measureText(girlText).width;
          let bx = (sergeyX + 8 * sc - snapCamX - 4) * kx;
          let gx = (tayaX + 8 * sc - snapCamX + 4) * kx;
          const minCenterDist = (wBoy + wGirl) * 0.5 + Math.max(8, Math.round(fontPx * 0.65));
          if (gx - bx < minCenterDist) {
            const mid = (bx + gx) * 0.5;
            bx = mid - minCenterDist * 0.5;
            gx = mid + minCenterDist * 0.5;
          }
          const ny = (charY - snapCamY - 6) * ky;
          drawOutlinedNameTag(textCtx, boyText, bx, ny, fontPx);
          drawOutlinedNameTag(textCtx, girlText, gx, ny, fontPx);
        }
      }
      Sfx.updateNature("summer", 0.30, 0.25, 0.55);

      state.titleAnimId = requestAnimationFrame(draw);
    }

    state.titleAnimId = requestAnimationFrame(draw);
  }

  function stopTitleCanvas() {
    if (state.titleAnimId) {
      cancelAnimationFrame(state.titleAnimId);
      state.titleAnimId = null;
    }
    const tc = $("title-text-canvas");
    if (tc) {
      const tctx = tc.getContext("2d");
      if (tctx) tctx.clearRect(0, 0, tc.width, tc.height);
    }
    if (window._titleResize) {
      window.removeEventListener("resize", window._titleResize);
      window._titleResize = null;
    }
  }

  /* ==================== ЧЁТКИЙ ТЕКСТОВЫЙ СЛОЙ (CrispText, 1:1 device pixels) ==================== */
  const CrispText = (function createCrispText() {
    let canvas = null;
    let tctx = null;
    let camX = 0;
    let camY = 0;
    let kx = 1;
    let ky = 1;
    let k = 1;

    function ensure() {
      if (!canvas) {
        canvas = $("map-text-canvas");
        tctx = canvas ? canvas.getContext("2d") : null;
      }
      return Boolean(canvas && tctx);
    }

    function resizeText(cw, ch) {
      if (!ensure()) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const nw = Math.max(1, Math.round(cw * dpr));
      const nh = Math.max(1, Math.round(ch * dpr));
      if (canvas.width !== nw || canvas.height !== nh) {
        canvas.width = nw;
        canvas.height = nh;
      }
    }

    function clear() {
      if (!ensure()) return;
      tctx.clearRect(0, 0, canvas.width, canvas.height);
    }

    function begin(cx, cy, vw, vh) {
      if (!ensure()) return;
      camX = cx;
      camY = cy;
      kx = canvas.width / Math.max(1, vw);
      ky = canvas.height / Math.max(1, vh);
      k = (kx + ky) * 0.5;
      tctx.setTransform(1, 0, 0, 1, 0, 0);
      tctx.imageSmoothingEnabled = false;
      tctx.clearRect(0, 0, canvas.width, canvas.height);
    }

    function snapFontPx(size) {
      // minecraft.ttf: 1em = 8 пикселей шрифта -> идеальная резкость на кратных 8 device px (8, 16, 24, 32, 48)
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const ch = (canvas && canvas.clientHeight) || window.innerHeight || 720;
      const compact = ch <= 500;
      const target = (size || 12) * (compact ? dpr * 0.75 : Math.max(dpr, Math.min(k, 2.4) * 0.68));
      const minMult = (compact && dpr < 2) ? 1 : 2;
      return 8 * Math.max(minMult, Math.round(target / 8));
    }

    function drawPixelBorder(x, y, w, h, b, col) {
      tctx.fillStyle = col;
      tctx.fillRect(x, y, w, b);
      tctx.fillRect(x, y + h - b, w, b);
      tctx.fillRect(x, y, b, h);
      tctx.fillRect(x + w - b, y, b, h);
    }

    function label(wx, wy, text, opts) {
      if (!ensure() || !text) return;
      const o = opts || {};
      const fontPx = snapFontPx(o.size || 12);
      const sx = Math.round((wx - camX) * kx);
      const sy = Math.round((wy - camY) * ky);
      const op = Math.max(1, Math.round(fontPx / 8));
      tctx.save();
      if (typeof o.alpha === "number") tctx.globalAlpha = Math.max(0, Math.min(1, o.alpha));
      tctx.font = `${fontPx}px "MinecraftPixel", monospace`;
      tctx.textAlign = o.align || "center";
      tctx.textBaseline = "alphabetic";
      if (o.outline !== false) {
        tctx.fillStyle = o.outline || "#17141a";
        tctx.fillText(text, sx - op, sy - op);
        tctx.fillText(text, sx, sy - op);
        tctx.fillText(text, sx + op, sy - op);
        tctx.fillText(text, sx - op, sy);
        tctx.fillText(text, sx + op, sy);
        tctx.fillText(text, sx - op, sy + op);
        tctx.fillText(text, sx, sy + op);
        tctx.fillText(text, sx + op, sy + op);
      }
      tctx.fillStyle = o.color || "#ffffff";
      tctx.fillText(text, sx, sy);
      tctx.restore();
    }

    function tag(wx, wy, text, borderCol, textCol, bgCol) {
      if (!ensure() || !text) return;
      const fontPx = snapFontPx(12);
      const op = Math.max(1, Math.round(fontPx / 8));
      const ch = (canvas && canvas.clientHeight) || window.innerHeight || 720;
      const padK = ch <= 500 ? Math.min(k, op * 0.72) : k;
      const bdr = op * 2;
      const sx = Math.round((wx - camX) * kx);
      const sy = Math.round((wy - camY) * ky);
      tctx.save();
      tctx.font = `${fontPx}px "MinecraftPixel", monospace`;
      tctx.textAlign = "center";
      tctx.textBaseline = "alphabetic";
      const tw = Math.ceil(tctx.measureText(text).width);
      const padX = Math.max(6, Math.round(6 * padK));
      const padY = Math.max(3, Math.round(3 * padK));
      const bw = tw + padX * 2;
      const bh = fontPx + padY * 2;
      const bx = Math.round(sx - bw / 2);
      const by = Math.round(sy - bh / 2);
      tctx.fillStyle = bgCol || "rgba(14, 18, 30, 0.92)";
      tctx.fillRect(bx, by, bw, bh);
      drawPixelBorder(bx, by, bw, bh, bdr, borderCol || "#ffe07d");
      tctx.fillStyle = textCol || "#ffffff";
      tctx.fillText(text, sx, by + padY + Math.round(fontPx * 0.86));
      tctx.restore();
    }

    function box(wx, topWy, line1, line2, isNear) {
      if (!ensure()) return;
      const fontPx = snapFontPx(12);
      const op = Math.max(1, Math.round(fontPx / 8));
      const ch = (canvas && canvas.clientHeight) || window.innerHeight || 720;
      const padK = ch <= 500 ? Math.min(k, op * 0.72) : k;
      const bdr = op * 2;
      const sx = Math.round((wx - camX) * kx);
      const topSy = Math.round((topWy - camY) * ky);
      tctx.save();
      tctx.font = `${fontPx}px "MinecraftPixel", monospace`;
      tctx.textAlign = "center";
      tctx.textBaseline = "alphabetic";
      const w1 = line1 ? Math.ceil(tctx.measureText(line1).width) : 0;
      const w2 = line2 ? Math.ceil(tctx.measureText(line2).width) : 0;
      const padX = Math.max(8, Math.round(10 * padK));
      const padY = Math.max(4, Math.round(4 * padK));
      const gapY = Math.max(3, Math.round(3 * padK));
      const bw = Math.max(w1, w2) + padX * 2;
      const bh = (line2 ? fontPx * 2 + gapY : fontPx) + padY * 2;
      const bx = Math.round(sx - bw / 2);
      const by = Math.max(Math.round(6 * ky), topSy);
      tctx.fillStyle = isNear ? "#f5d33f" : "rgba(38, 28, 22, 0.92)";
      tctx.fillRect(bx, by, bw, bh);
      drawPixelBorder(bx, by, bw, bh, bdr, isNear ? "#2b1c14" : "#f5d33f");
      if (line1) {
        tctx.fillStyle = isNear ? "#1c1512" : "#ffe07d";
        tctx.fillText(line1, sx, by + padY + Math.round(fontPx * 0.86));
      }
      if (line2) {
        tctx.fillStyle = isNear ? "#2b2016" : "#f5f2ea";
        tctx.fillText(line2, sx, by + padY + fontPx + gapY + Math.round(fontPx * 0.86));
      }
      tctx.restore();
    }

    function focus(wx, wy, text) {
      if (!ensure() || !text) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const small = (canvas.clientHeight || 390) <= 500;
      const u = Math.max(1, Math.round(dpr * (small ? 1 : 1.55)));
      const font = Math.max(8, 8 * Math.round((small ? 12 : 16) * dpr / 8));
      const ax = Math.round((wx - camX) * kx);
      const ay = Math.round((wy - camY) * ky);
      if (ax < 0 || ax > canvas.width || ay > canvas.height + 6 * u) return;
      tctx.save();
      tctx.font = font + 'px "MinecraftPixel", monospace';
      const maxW = Math.max(40, canvas.width - 12 * u);
      const pad = 4 * u;
      const lines = [];
      for (const word of text.split(/\s+/)) {
        const last = lines.length - 1;
        const joined = last < 0 ? word : lines[last] + " " + word;
        if (last < 0 || tctx.measureText(joined).width > maxW - 2 * pad) lines.push(word);
        else lines[last] = joined;
      }
      const w = Math.min(maxW, Math.ceil(Math.max(...lines.map((s) => tctx.measureText(s).width))) + 2 * pad);
      const h = lines.length * font + 4 * u;
      const arrowH = 8 * u;
      const tip = Math.max(h + arrowH + 5 * u, ay - 2 * u);
      const top = tip - h - arrowH - u;
      const left = Math.round(Math.max(2 * u, Math.min(canvas.width - w - 2 * u, ax - w / 2)));
      tctx.fillStyle = "#302018";
      tctx.fillRect(left, top, w, h);
      drawPixelBorder(left, top, w, h, u, "#ffd36b");
      tctx.fillStyle = "#fff6d3";
      tctx.textAlign = "center";
      tctx.textBaseline = "middle";
      lines.forEach((s, i) => tctx.fillText(s, Math.round(left + w / 2), top + 2 * u + (i + 0.5) * font, maxW - 2 * pad));
      const rows = ["...###...", "...#+#...", "...#+#...", "#########", ".#+++++#.", "..#+++#..", "...#+#...", "....#...."];
      rows.forEach((r, j) => {
        for (let i = 0; i < r.length; i++) {
          if (r[i] !== ".") {
            tctx.fillStyle = r[i] === "#" ? "#3a271b" : (i === 3 ? "#fff0b0" : "#ffc347");
            tctx.fillRect(ax + (i - 4) * u, tip - arrowH + j * u, u, u);
          }
        }
      });
      tctx.restore();
      return { left: left / canvas.width, top: top / canvas.height, width: w / canvas.width, height: (h + arrowH + u) / canvas.height };
    }

    return { resizeText, clear, begin, label, tag, box, focus };
  })();
  window.CrispText = CrispText;

  function drawOutlinedNameTag(ctx, text, cx, y, fontPx) {
    ctx.save();
    const px = 8 * Math.max(1, Math.round((fontPx || 8) / 8));
    const op = Math.max(1, Math.round(px / 8));
    ctx.font = `${px}px "MinecraftPixel", monospace`;
    ctx.textAlign = "center";
    const sx = Math.round(cx);
    const sy = Math.round(y);
    ctx.fillStyle = "#17141a";
    for (let ox = -1; ox <= 1; ox++) {
      for (let oy = -1; oy <= 1; oy++) {
        if (ox || oy) ctx.fillText(text, sx + ox * op, sy + oy * op);
      }
    }
    ctx.fillStyle = "#ffffff";
    ctx.fillText(text, sx, sy);
    ctx.restore();
  }

  function drawNameplate(ctx, text, cx, y) {
    ctx.save();
    ctx.font = '16px "MinecraftPixel", monospace';
    ctx.textAlign = "center";
    const padX = 7;
    const tw = ctx.measureText(text).width;
    const bx = Math.round(cx - tw / 2 - padX);
    const by = Math.round(y - 18);
    const bw = Math.round(tw + padX * 2);
    const bh = 22;
    ctx.fillStyle = "rgba(16, 20, 34, 0.9)";
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = "rgba(255, 224, 125, 0.85)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx, by, bw, bh);
    ctx.fillStyle = "#fff8ea";
    ctx.fillText(text, Math.round(cx), by + 16);
    ctx.restore();
  }

  function drawTinyTag(ctx, text, cx, cy, borderCol, textCol) {
    ctx.save();
    ctx.font = '16px "MinecraftPixel", monospace';
    ctx.textAlign = "center";
    const w = ctx.measureText(text).width + 12;
    const h = 20;
    const x = Math.round(cx - w / 2);
    const y = Math.round(cy - h / 2);
    ctx.fillStyle = "rgba(14, 18, 30, 0.92)";
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = textCol || "#fff";
    ctx.fillText(text, Math.round(cx), y + 15);
    ctx.restore();
  }

  /* ==================== ЖИВАЯ ПРИРОДА И РЕАЛЬНЫЙ 16-БИТНЫЙ ФОЛИ-ЗВУК (БЕЗ МУЗЫКИ И ПИЩАЛОК) ====================
     Многошинная архитектура (audio-design skill):
       masterBus -> masterLimiter (DynamicsCompressorNode) -> destination
         |- footstepBus -> stepLp (5200 Hz)
         |- ambienceDuckBus -> treesBus (шум деревьев) + natureBus (сезонная природа и пруд)
         |- dialogueBus (уютное печатанье букв субтитров)
         |- sfxBus (фоли, машина, качели, салют)
     Поддерживает и http://, и прямое открытие file:// за счёт async base64-реестра window.SFX_DATA! */
  const STORAGE_MUTE = "st2026_mute_v1";
  const STORAGE_AUDIO_V86 = "st2026_audio_settings_v1";
  const STORAGE_LOCAL_SFX = "st2026_local_sfx_v1";
  const DEFAULT_AUDIO_SETTINGS = {
    enabled: true,
    steps: 0.85,
    trees: 0.70,
    nature: 0.75,
    typingOn: true,
    typing: 0.75,
  };

  function isLocalhostHost() {
    try {
      const h = String((window.location && window.location.hostname) || "").toLowerCase();
      return h === "localhost" || h === "127.0.0.1" || h === "[::1]";
    } catch {
      return false;
    }
  }

  function canShowLocalSfxRow() {
    if (!isLocalhostHost()) return false;
    if (document.documentElement.classList.contains("force-touch")) return false;
    const ua = String((navigator && navigator.userAgent) || "");
    const isIosUa = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && (navigator.maxTouchPoints || 0) > 1);
    if (isIosUa) return false;
    if (window.innerHeight < 520 && (navigator.maxTouchPoints || 0) > 0) return false;
    return true;
  }

  function readLocalSfxPref() {
    try { return localStorage.getItem(STORAGE_LOCAL_SFX) === "1"; } catch { return false; }
  }
  function saveLocalSfxPref(on) {
    try { localStorage.setItem(STORAGE_LOCAL_SFX, on ? "1" : "0"); } catch {}
  }

  let localOverrideActive = false;
  let localSfxCatalog = {};
  let localOverrideKeys = [];
  let localSfxHint = "";

  function normalizeLocalSfxPath(raw) {
    const s = String(raw || "").trim();
    if (!s) return "";
    if (/^(media\/|\/|https?:\/\/|data:)/i.test(s)) return s;
    return "media/sfx/local/" + s.replace(/^\.\/+/, "");
  }

  function clamp01(v, fallback) {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : fallback;
  }

  function sliderToGain(v) {
    const x = clamp01(v, 0);
    return x <= 0.001 ? 0 : x * x;
  }

  function readSoundOn() {
    try { return localStorage.getItem(STORAGE_MUTE) !== "1"; } catch { return true; }
  }
  function saveSoundOn(on) {
    try { localStorage.setItem(STORAGE_MUTE, on ? "0" : "1"); } catch {}
  }

  function readAudioSettings() {
    const fallbackEnabled = readSoundOn();
    try {
      const raw = localStorage.getItem(STORAGE_AUDIO_V86);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && typeof p === "object") {
          return {
            enabled: typeof p.enabled === "boolean" ? p.enabled : fallbackEnabled,
            steps: clamp01(p.steps, DEFAULT_AUDIO_SETTINGS.steps),
            trees: clamp01(p.trees, DEFAULT_AUDIO_SETTINGS.trees),
            nature: clamp01(p.nature, DEFAULT_AUDIO_SETTINGS.nature),
            typingOn: typeof p.typingOn === "boolean" ? p.typingOn : DEFAULT_AUDIO_SETTINGS.typingOn,
            typing: clamp01(p.typing, DEFAULT_AUDIO_SETTINGS.typing),
          };
        }
      }
    } catch {}
    return {
      enabled: fallbackEnabled,
      steps: DEFAULT_AUDIO_SETTINGS.steps,
      trees: DEFAULT_AUDIO_SETTINGS.trees,
      nature: DEFAULT_AUDIO_SETTINGS.nature,
      typingOn: DEFAULT_AUDIO_SETTINGS.typingOn,
      typing: DEFAULT_AUDIO_SETTINGS.typing,
    };
  }

  let audioSettings = readAudioSettings();

  function saveAudioSettings() {
    try {
      localStorage.setItem(STORAGE_AUDIO_V86, JSON.stringify({
        enabled: Boolean(audioSettings.enabled),
        steps: Math.round(clamp01(audioSettings.steps, 0.85) * 1000) / 1000,
        trees: Math.round(clamp01(audioSettings.trees, 0.70) * 1000) / 1000,
        nature: Math.round(clamp01(audioSettings.nature, 0.75) * 1000) / 1000,
        typingOn: Boolean(audioSettings.typingOn),
        typing: Math.round(clamp01(audioSettings.typing, 0.75) * 1000) / 1000,
      }));
    } catch {}
    saveSoundOn(Boolean(audioSettings.enabled));
  }

  const ambientMusic = {
    on: Boolean(audioSettings.enabled),
    ctx: null,
  };

  const DEFAULT_SFX_FILES = {
    trees_wind: "media/sfx/wind_trees_loop.m4a",
    wind: "media/sfx/wind_trees_loop.m4a",
    nature_summer: "media/sfx/nature_spring_summer.mp3",
    nature_autumn: "media/sfx/nature_autumn.mp3",
    nature_winter: "media/sfx/nature_winter.mp3",
    nature_pond: "media/sfx/nature_pond.mp3",
    step_snow: [1, 2, 3, 4].map((n) => `media/sfx/step_snow_${n}.m4a`),
    step_grass: [1, 2, 3, 4].map((n) => `media/sfx/step_grass_${n}.m4a`),
    step_dirt: [1, 2, 3, 4].map((n) => `media/sfx/step_dirt_${n}.m4a`),
    step_stone: [1, 2, 3, 4].map((n) => `media/sfx/step_stone_${n}.m4a`),
    step_wood: [1, 2, 3, 4].map((n) => `media/sfx/step_wood_${n}.m4a`),
    step_leaves: [1, 2, 3].map((n) => `media/sfx/step_leaves_${n}.m4a`),
    step_carpet: [1, 2, 3].map((n) => `media/sfx/step_carpet_${n}.m4a`),
    type_click: [1, 2, 3].map((n) => `media/sfx/type_click_${n}.m4a`),
    engine: "media/sfx/car_engine_loop.m4a",
    horn: "media/sfx/car_horn.m4a",
    swing: [1, 2].map((n) => `media/sfx/swing_creak_${n}.m4a`),
    firework: ["media/sfx/firework_1.m4a", "media/sfx/firework_2.m4a", "media/sfx/firework_3.m4a", "media/sfx/firework_crackle.m4a"],
    punch: ["media/sfx/foley_punch_1.mp3", "media/sfx/foley_punch_2.mp3"],
    whoosh: "media/sfx/foley_whoosh.mp3",
    clink: "media/sfx/foley_clink.mp3",
    paper: "media/sfx/foley_paper.mp3",
  };

  let catalogCache;
  function getSfxCatalog() {
    const base = window.SFX_CATALOG;
    const cozy = window.SFX_COZY_CATALOG;
    const local = localOverrideActive && isLocalhostHost() ? localSfxCatalog : null;
    if (!catalogCache || catalogCache.base !== base || catalogCache.cozy !== cozy || catalogCache.local !== local) {
      catalogCache = { base, cozy, local, files: Object.assign({}, DEFAULT_SFX_FILES, base, cozy, local) };
    }
    return catalogCache.files;
  }

  function dataUriToArrayBuffer(uri) {
    const comma = uri.indexOf(",");
    const b64 = comma >= 0 ? uri.slice(comma + 1) : uri;
    const bin = atob(b64);
    const len = bin.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }

  const FINALE_CUE_GAP_MS = 240;
  const PRODUCTION_AUDIO_MIX = Object.freeze({
    fireworks: 0.38,
    finaleCards: 0.57,
    footsteps: 1.00,
    uiClicks: 0.52,
    finaleLowpassHz: 1200,
  });
  const audioMix = window.AudioTuning?.createMix?.(PRODUCTION_AUDIO_MIX) ?? PRODUCTION_AUDIO_MIX;
  const Sfx = (function createSfx() {
    const buffers = new Map();
    const loading = new Map();
    const lastPickIdx = new Map();
    const natureLoops = new Map(); // key -> { node, gain, url, targetGain }
    let masterLimiter = null;
    let masterBus = null;
    let ambienceDuckBus = null;
    let treesBus = null;
    let natureBus = null;
    let footstepBus = null;
    let dialogueBus = null;
    let sfxBus = null;
    let uiBus = null;
    let transportBus = null;
    let storyBus = null;
    let finaleFilter = null;
    const finaleBuses = {};
    let engineNode = null;
    let engineGain = null;
    let lastTypeTick = 0;
    let typeTickCount = 0;
    let uiCueCount = 0;
    let lastUiCue = "";
    let lastUiCueFile = "";
    let lastUiCueAt = -Infinity;
    let inputSequence = 0;
    let activeInput = 0;
    let lastUiInput = 0;
    let cueGeneration = 0;
    let catalogSignature = "";
    const transportAttempts = new Map();
    const storyAttempts = new Map();
    const recentCueEvents = [];
    let mediaFallbackArmed = false;
    const mediaShots = new Set();
    const uiSounds = {
      click: ["ui_browse", 0.16], browse: ["ui_browse", 0.16],
      back: ["ui_back", 0.17], confirm: ["ui_confirm", 0.19],
      dialogue: ["ui_dialogue", 0.13], page: ["ui_page", 0.14],
      pickup: ["ui_pickup", 0.26], achievement: ["ui_achievement", 0.23],
    };
    const transportSounds = {
      car_door_open: [0.15, "clink"],
      car_door_close: [0.10, "punch"],
      room_door_open: [0.14, "clink"],
      room_door_close: [0.12, "punch"],
    };
    let lastFinaleStart = -Infinity;
    let lastStepSurface = "";
    let currentDuck = 1.0;

    const busGainTargets = {
      masterBus: audioSettings.enabled ? 1.0 : 0.0,
      footstepBus: sliderToGain(audioSettings.steps),
      ambienceDuckBus: 1.0,
      treesBus: sliderToGain(audioSettings.trees),
      natureBus: sliderToGain(audioSettings.nature),
      dialogueBus: audioSettings.typingOn ? sliderToGain(audioSettings.typing) : 0.0,
      sfxBus: 1.0,
      uiBus: 1.0,
      storyBus: 1.0,
      transportBus: 1.0,
    };

    function ac() { return ambientMusic.ctx; }
    function enabled() { return Boolean(ambientMusic.on && audioSettings.enabled && (ac() || mediaFallbackArmed) && !document.hidden); }

    function applyParamSmooth(param, target, immediate) {
      const c = ac();
      if (!param || !c) return;
      if (immediate) {
        param.value = target;
      } else {
        try {
          param.cancelScheduledValues(c.currentTime);
          param.setTargetAtTime(target, c.currentTime, 0.05);
        } catch {
          param.value = target;
        }
      }
    }

    function syncBuses(immediate) {
      busGainTargets.masterBus = (ambientMusic.on && audioSettings.enabled) ? 1.0 : 0.0;
      busGainTargets.footstepBus = sliderToGain(audioSettings.steps) * audioMix.footsteps;
      busGainTargets.ambienceDuckBus = currentDuck;
      busGainTargets.treesBus = sliderToGain(audioSettings.trees);
      busGainTargets.natureBus = sliderToGain(audioSettings.nature);
      busGainTargets.dialogueBus = audioSettings.typingOn ? sliderToGain(audioSettings.typing) : 0.0;
      busGainTargets.sfxBus = 1.0;
      const underVoice = currentDuck < 0.99;
      busGainTargets.storyBus = underVoice ? 0.66 : 1.0;
      busGainTargets.uiBus = busGainTargets.storyBus * audioMix.uiClicks;
      busGainTargets.finaleFireworks = 0.36 * audioMix.fireworks;
      busGainTargets.finaleCards = 0.48 * audioMix.finaleCards;
      busGainTargets.finaleUi = 0.42 * busGainTargets.uiBus;
      busGainTargets.finaleStory = 0.42 * busGainTargets.storyBus;
      busGainTargets.transportBus = underVoice ? 0.53 : 1.0;
      for (const entry of mediaShots) applyMediaVolume(entry);

      if (!masterBus) return;
      applyParamSmooth(masterBus.gain, busGainTargets.masterBus, immediate);
      applyParamSmooth(footstepBus.gain, busGainTargets.footstepBus, immediate);
      applyParamSmooth(ambienceDuckBus.gain, busGainTargets.ambienceDuckBus, immediate);
      applyParamSmooth(treesBus.gain, busGainTargets.treesBus, immediate);
      applyParamSmooth(natureBus.gain, busGainTargets.natureBus, immediate);
      applyParamSmooth(dialogueBus.gain, busGainTargets.dialogueBus, immediate);
      applyParamSmooth(sfxBus.gain, busGainTargets.sfxBus, immediate);
      applyParamSmooth(uiBus.gain, busGainTargets.uiBus, immediate);
      applyParamSmooth(storyBus.gain, busGainTargets.storyBus, immediate);
      applyParamSmooth(finaleFilter.frequency, audioMix.finaleLowpassHz, immediate);
      for (const [mix, bus] of Object.entries(finaleBuses)) applyParamSmooth(bus.gain, busGainTargets[mix], immediate);
      applyParamSmooth(transportBus.gain, busGainTargets.transportBus, immediate);
    }

    function ensureBuses() {
      const c = ac();
      if (!c) return false;
      if (!masterBus) {
        masterLimiter = c.createDynamicsCompressor();
        masterLimiter.threshold.value = -2;
        masterLimiter.knee.value = 6;
        masterLimiter.ratio.value = 8;
        masterLimiter.attack.value = 0.003;
        masterLimiter.release.value = 0.12;
        masterLimiter.connect(c.destination);

        masterBus = c.createGain();
        masterBus.connect(masterLimiter);

        ambienceDuckBus = c.createGain();
        ambienceDuckBus.connect(masterBus);

        treesBus = c.createGain();
        treesBus.connect(ambienceDuckBus);

        natureBus = c.createGain();
        natureBus.connect(ambienceDuckBus);

        const stepLp = c.createBiquadFilter();
        stepLp.type = "lowpass";
        stepLp.frequency.value = 5200;
        stepLp.Q.value = 0.65;
        footstepBus = c.createGain();
        footstepBus.connect(stepLp);
        stepLp.connect(masterBus);

        dialogueBus = c.createGain();
        dialogueBus.connect(masterBus);

        sfxBus = c.createGain();
        sfxBus.connect(masterBus);
        uiBus = c.createGain();
        uiBus.connect(sfxBus);
        storyBus = c.createGain();
        storyBus.connect(sfxBus);
        finaleFilter = c.createBiquadFilter();
        finaleFilter.type = "lowpass";
        finaleFilter.Q.value = 0.65;
        const softKnee = c.createDynamicsCompressor();
        softKnee.threshold.value = -18;
        softKnee.knee.value = 12;
        softKnee.ratio.value = 3;
        softKnee.attack.value = 0.008;
        softKnee.release.value = 0.16;
        finaleFilter.connect(softKnee);
        softKnee.connect(sfxBus);
        for (const mix of ["finaleFireworks", "finaleCards", "finaleUi", "finaleStory"]) {
          finaleBuses[mix] = c.createGain();
          finaleBuses[mix].connect(finaleFilter);
        }
        transportBus = c.createGain();
        transportBus.connect(sfxBus);

        syncBuses(true);
      }
      return true;
    }

    function load(url) {
      if (!url) return Promise.resolve(null);
      if (buffers.has(url)) return Promise.resolve(buffers.get(url));
      if (loading.has(url)) return loading.get(url);
      const c = ac();
      if (!c) return Promise.resolve(null);

      let abPromise;
      const isLocalOverrideUrl = url.indexOf("media/sfx/local/") === 0;
      const embedded = !isLocalOverrideUrl && (window.SFX_COZY_PRIME?.[url] || window.SFX_OFFLINE?.[url] || window.SFX_DATA?.[url]);
      if (embedded) {
        try {
          abPromise = Promise.resolve(dataUriToArrayBuffer(embedded));
        } catch {
          abPromise = Promise.reject(new Error("b64"));
        }
      } else {
        abPromise = fetch(url, isLocalOverrideUrl ? { cache: "no-store" } : undefined).then((r) => {
          if (!r.ok) throw new Error("sfx");
          return r.arrayBuffer();
        });
      }

      const p = abPromise
        .then((ab) => new Promise((res, rej) => c.decodeAudioData(ab, res, rej)))
        .then((b) => {
          loading.delete(url);
          buffers.set(url, b);
          return b;
        })
        .catch(() => {
          loading.delete(url);
          return null;
        });
      loading.set(url, p);
      return p;
    }

    function list(name) {
      const cat = getSfxCatalog();
      const v = cat[name];
      if (!v) return [];
      return Array.isArray(v) ? v : [v];
    }

    let primed = false;
    function preloadAll() {
      if (!ac() || !audioSettings.enabled) return;
      const cat = getSfxCatalog();
      const signature = JSON.stringify(cat);
      if (signature === catalogSignature) return;
      catalogSignature = signature;
      primed = true;
      const priority = ["ui_confirm", "ui_browse", "ui_back", "ui_dialogue", "ui_page", "ui_pickup", "type_click", "step_snow", "step_wood", "step_stone", "step_carpet", "trees_wind"];
      const first = state.screen === "calendar" ? "ui_page" : "ui_confirm";
      const queue = [...new Set([first, "ui_page", "car_door_open", ...priority, ...Object.keys(cat)]
        .filter((k) => k !== "nature_pond").flatMap((k) => list(k)))];
      async function primeNext() {
        while (queue.length && catalogSignature === signature) await load(queue.shift());
      }
      for (let i = 0; i < 4; i++) primeNext();
    }

    const remainingVariants = new Map();
    function pickNoRepeat(name) {
      const l = list(name);
      if (!l.length) return null;
      if (l.length === 1) return l[0];
      const prev = lastPickIdx.get(name);
      if (name === "type_click" || name === "shake" || name.startsWith("step_")) {
        let bag = remainingVariants.get(name);
        if (!bag?.length || bag.source !== l) {
          bag = l.map((_, i) => i);
          bag.source = l;
          if (prev != null && prev < l.length) [bag[prev], bag[l.length - 1]] = [bag[l.length - 1], prev];
          remainingVariants.set(name, bag);
        }
        const count = bag.length === l.length && bag[bag.length - 1] === prev ? bag.length - 1 : bag.length;
        const [index] = bag.splice(Math.floor(Math.random() * count), 1);
        lastPickIdx.set(name, index);
        return l[index];
      }
      let idx = Math.floor(Math.random() * (l.length - (prev == null ? 0 : 1)));
      if (prev != null && idx >= prev) idx++;
      lastPickIdx.set(name, idx);
      return l[idx];
    }

    function planDialogue(who) {
      const clicks = list("type_click");
      if (!clicks.length) return null;
      const isHigher = ["taya", "girl", "barista"].includes(String(who || "").toLowerCase());
      const file = isHigher ? (clicks[1] || clicks[0]) : clicks[0];
      const beat = window.SFX_DIALOG_SECONDS?.[file];
      return beat > 0 ? { file, rate: 1, beat, cps: 46 } : null;
    }

    let speechVersion = 0;
    let speechGain = null;
    let speechSource = null;
    function silenceSpeech() {
      speechVersion++;
      if (speechGain) {
        const source = speechSource;
        const now = speechGain.context.currentTime;
        speechGain.gain.setTargetAtTime(0, now, 0.009);
        if (source) try { source.stop(now + 0.045); } catch {}
        speechGain = null;
        speechSource = null;
      }
      for (const entry of mediaShots) if (entry.group === "typing") {
        entry.cancelled = true;
        entry.audio.pause();
        mediaShots.delete(entry);
      }
    }

    function playUrl(url, vol, rate, bus, offset = 0, loop = false) {
      const c = ac();
      if (!enabled() || !c || c.state !== "running" || !ensureBuses()) return null;
      const b = buffers.get(url);
      if (!b) { load(url); return null; }
      const src = c.createBufferSource();
      src.buffer = b;
      src.loop = loop;
      src.playbackRate.value = rate || 1;
      const g = c.createGain();
      g.gain.value = vol;
      if (bus === dialogueBus) { speechGain = g; speechSource = src; }
      src.connect(g);
      g.connect(bus || sfxBus);
      src.onended = () => {
        if (speechSource === src) { speechSource = null; speechGain = null; }
        src.disconnect();
        g.disconnect();
      };
      src.start(0, Math.min(Math.max(0, offset), Math.max(0, b.duration - 0.03)));
      return src;
    }

    function recordCue(kind, group, file, backend) {
      if (group === "ui") {
        lastUiCue = kind;
        lastUiCueFile = file;
        uiCueCount += 1;
      }
      recentCueEvents.push({ kind, group, file, backend, ms: Math.round(performance.now()) });
      if (recentCueEvents.length > 48) recentCueEvents.shift();
    }

    function applyMediaVolume(entry) {
      const gainByGroup = {
        transport: busGainTargets.transportBus, ui: busGainTargets.uiBus, story: busGainTargets.storyBus,
        steps: busGainTargets.footstepBus, typing: busGainTargets.dialogueBus, effects: busGainTargets.sfxBus,
      };
      const gain = entry.mix ? busGainTargets[entry.mix] * 0.75 : (gainByGroup[entry.group] ?? 1);
      entry.audio.volume = Math.min(1, Math.max(0, entry.volume * gain));
    }

    function cancelMediaShots() {
      for (const entry of mediaShots) {
        entry.cancelled = true;
        try { if (entry.cancel) entry.cancel(); else entry.audio.pause(); } catch {}
      }
      mediaShots.clear();
    }

    function mayStartFinaleShot(run, reserved = false) {
      return typeof finaleOwns === "function" && finaleOwns(run) && !finaleCalm() && !finaleCovered() &&
        run.shots.size - (reserved ? 1 : 0) < 2 && performance.now() - lastFinaleStart >= FINALE_CUE_GAP_MS;
    }

    function playMediaCue(kind, group, file, vol, rate, offset, voiceSync, owner, mix) {
      if (!mediaFallbackArmed || !enabled() || !file || mediaShots.size >= 12) return false;
      if (group === "ui") {
        for (const entry of mediaShots) {
          if (entry.group === "ui" && !entry.started) {
            entry.cancelled = true;
            entry.audio.pause();
            mediaShots.delete(entry);
          }
        }
      }
      const audio = new Audio();
      const entry = { audio, group, mix, volume: vol, started: false, cancelled: false };
      if (owner) audio.muted = true;
      const generation = cueGeneration;
      const deadline = performance.now() + (group === "ui" ? 500 : 545);
      const release = () => { mediaShots.delete(entry); owner?.shots.delete(cancel); };
      const cancel = () => { entry.cancelled = true; audio.pause(); release(); };
      entry.cancel = cancel;
      owner?.shots.add(cancel);
      audio.preload = "auto";
      audio.playbackRate = rate;
      audio.loop = false;
      if ("preservesPitch" in audio) audio.preservesPitch = false;
      else if ("webkitPreservesPitch" in audio) audio.webkitPreservesPitch = false;
      applyMediaVolume(entry);
      if (offset > 0) audio.addEventListener("loadedmetadata", () => {
        if (Number.isFinite(audio.duration)) audio.currentTime = Math.min(offset, Math.max(0, audio.duration - 0.03));
      }, { once: true });
      audio.addEventListener("error", release, { once: true });
      if (voiceSync?.loop) {
        let restarting = false;
        const restart = () => {
          if (restarting || entry.cancelled || !entry.started || !mediaShots.has(entry) ||
              !enabled() || generation !== cueGeneration || rotationPaused || document.hidden) return;
          restarting = true;
          setTimeout(() => {
            restarting = false;
            if (entry.cancelled || !mediaShots.has(entry) || !enabled() ||
                generation !== cueGeneration || rotationPaused || document.hidden) return;
            try {
              audio.currentTime = 0;
              const promise = audio.play();
              if (promise) promise.catch(release);
            } catch { release(); }
          }, 0);
        };
        audio.addEventListener("ended", restart);
        audio.addEventListener("pause", () => {
          if (audio.ended || (Number.isFinite(audio.duration) && audio.currentTime >= audio.duration - 0.035)) restart();
        });
      } else {
        audio.addEventListener("ended", release, { once: true });
      }
      const markStarted = () => {
        if (entry.cancelled || (owner && !finaleOwns(owner))) { audio.pause(); release(); return; }
        if (entry.started || !mediaShots.has(entry)) return;
        if (!enabled() || generation !== cueGeneration || performance.now() > deadline) {
          audio.pause(); release(); return;
        }
        if (owner) {
          if (!mayStartFinaleShot(owner, true)) { cancel(); return; }
          lastFinaleStart = performance.now();
          audio.muted = false;
        }
        entry.started = true;
        audio.removeEventListener("timeupdate", observeProgress);
        recordCue(kind, group, file, "html-audio");
        voiceSync?.onStart?.();
      };
      const observeProgress = () => {
        if (!audio.paused && !audio.ended && audio.currentTime > 0) markStarted();
      };
      audio.addEventListener("playing", markStarted, { once: true });
      audio.addEventListener("timeupdate", observeProgress);
      audio.src = file;
      if (kind === "dialogue_voice") {
        audio.defaultPlaybackRate = rate;
        audio.playbackRate = rate;
        audio.addEventListener("loadedmetadata", () => { audio.playbackRate = rate; }, { once: true });
      }
      mediaShots.add(entry);
      try {
        const promise = audio.play();
        if (promise) promise.then(observeProgress, release);
        const later = (fn) => owner ? finaleLater(owner, fn, 20) : setTimeout(fn, 20);
        const probeStart = () => {
          if (entry.started || entry.cancelled || !mediaShots.has(entry)) return;
          if (performance.now() > deadline) { if (owner) cancel(); return; }
          observeProgress();
          if (!entry.started) later(probeStart);
        };
        later(probeStart);
      } catch {
        release();
        return false;
      }
      return true;
    }

    function dispatchCue(kind, group, url, vol, rate, fallback, offset = 0, voiceSync = null, owner = null) {
      const burst = kind === "card_spread" ? "finaleCards" : /^(firework|firework_launch)$/.test(kind) ? "finaleFireworks" : null;
      if ((owner || burst) && !mayStartFinaleShot(owner)) return false;
      const onHeart = state.screen === "finale" && !window.__mdEpilogueOpen && !window.__mdDachaOpen;
      const mix = burst || (onHeart && group === "ui" ? "finaleUi" :
        onHeart && (group === "story" || group === "effects") ? "finaleStory" : null);
      if (mix) vol = Math.min(vol, mix === "finaleCards" ? 0.16 : 0.30);
      const c = ac();
      if (!enabled()) return false;
      if (!c) {
        const mediaFile = url || (fallback ? pickNoRepeat(fallback) : null);
        return playMediaCue(kind, group, mediaFile, vol, rate, url ? offset : 0, voiceSync, owner, mix);
      }
      if (c.state === "closed" || !ensureBuses()) return false;
      const alternate = fallback ? pickNoRepeat(fallback) : null;
      const generation = cueGeneration;
      const deadline = performance.now() + (group === "transport" ? 260 : 205);
      const busByGroup = { transport: transportBus, ui: uiBus, story: storyBus, steps: footstepBus, typing: dialogueBus, effects: sfxBus };
      const bus = finaleBuses[mix] || busByGroup[group] || sfxBus;
      const soundUrl = url || alternate;
      if (!soundUrl) return false;

      const speechId = speechVersion;
      const submit = (target) => {
        if ((owner && !finaleOwns(owner)) || (group === "typing" && speechId !== speechVersion)) return;
        if (!enabled() || ac() !== c || generation !== cueGeneration || performance.now() > deadline) return;
        if (c.state === "suspended" || c.state === "interrupted") {
          if (owner) finaleLater(owner, () => submit(target), 18);
          else setTimeout(() => submit(target), 18);
          return;
        }
        if (owner && !mayStartFinaleShot(owner)) return;
        const source = playUrl(target, vol, rate, bus, target === url ? offset : 0, Boolean(voiceSync?.loop));
        if (!source) return;
        if (owner) {
          lastFinaleStart = performance.now();
          const cancel = () => { try { source.disconnect(); source.stop(); } catch {} };
          owner.shots.add(cancel);
          source.addEventListener("ended", () => owner.shots.delete(cancel), { once: true });
        }
        recordCue(kind, group, target, "webaudio");
        voiceSync?.onStart?.();
      };
      if (buffers.has(soundUrl)) submit(soundUrl);
      else load(soundUrl).then((decoded) => {
        if (decoded) submit(soundUrl);
        else if (alternate && alternate !== soundUrl) {
          if (buffers.has(alternate)) submit(alternate);
          else load(alternate).then((ok) => { if (ok) submit(alternate); });
        }
      });
      return true;
    }

    function syncMediaDucking() {
      const want = (state.voicePlaying || (memVideo && !memVideo.paused && !memVideo.muted)) ? 0.22 : 1;
      if (Math.abs(want - currentDuck) > 0.001) {
        currentDuck = want;
        syncBuses(false);
      }
    }

    function makeLoop(url, bus) {
      const c = ac();
      if (!enabled() || !c || c.state !== "running" || !ensureBuses()) return null;
      const b = buffers.get(url);
      if (!b) { load(url); return null; }
      const node = c.createBufferSource();
      node.buffer = b;
      node.loop = true;
      const gain = c.createGain();
      gain.gain.value = 0;
      node.connect(gain);
      gain.connect(bus || natureBus);
      node.start();
      return { node, gain, url, targetGain: 0 };
    }

    function setMasterMute(muted) {
      cueGeneration++;
      if (muted) cancelMediaShots();
      lastUiCueAt = -Infinity;
      transportAttempts.clear();
      storyAttempts.clear();
      audioSettings.enabled = !muted;
      ambientMusic.on = !muted;
      syncBuses(false);
    }

    return {
      preloadAll,
      primeGesture() { if (!primed) preloadAll(); },
      setMasterMute,
      syncBuses,
      has(name) { return list(name).some((u) => buffers.has(u)); },
      syncMediaDucking,
      noteTrustedInput() {
        const input = ++inputSequence;
        activeInput = input;
        setTimeout(() => { if (activeInput === input) activeInput = 0; }, 0);
      },
      armMediaFallback() { mediaFallbackArmed = true; },
      cancelPending() { cueGeneration++; cancelMediaShots(); },
      ui(kind = "click") {
        if (!enabled()) return false;
        const now = performance.now();
        if (activeInput ? activeInput === lastUiInput : now - lastUiCueAt < 55) return false;
        const [key, level] = uiSounds[kind] || uiSounds.click;
        lastUiInput = activeInput;
        lastUiCueAt = now;
        return dispatchCue(kind, "ui", pickNoRepeat(key), level * (0.95 + Math.random() * 0.10),
          0.98 + Math.random() * 0.04, kind === "page" ? "paper" : "step_wood");
      },
      story(kind) {
        if (!enabled() || !uiSounds[kind]) return false;
        const now = performance.now();
        const previous = storyAttempts.get(kind) ?? -Infinity;
        if (now - previous < 100) return false;
        storyAttempts.set(kind, now);
        const [key, level] = uiSounds[kind];
        return dispatchCue(kind, "story", pickNoRepeat(key), level, 0.985 + Math.random() * 0.03, "clink");
      },
      transport(kind, volume, fallback) {
        if (!enabled()) return false;
        const now = performance.now();
        const previous = transportAttempts.get(kind) ?? -Infinity;
        if (now - previous < 70) return false;
        transportAttempts.set(kind, now);
        const [level, defaultFallback, offset] = transportSounds[kind] || [0.18, null, 0];
        return dispatchCue(kind, "transport", pickNoRepeat(kind), volume == null ? level : volume,
          0.985 + Math.random() * 0.03, fallback ?? defaultFallback, offset || 0);
      },
      step(surface) {
        const resolved = list(`step_${surface}`).length ? String(surface) : "grass";
        lastStepSurface = resolved;
        if (!enabled() || audioSettings.steps <= 0.001) return;
        const u = pickNoRepeat(`step_${resolved}`);
        const rate = 0.945 + Math.random() * 0.11;
        const contact = { snow: 0.87, grass: 0.94, dirt: 0.96, stone: 1.0, wood: 0.95, leaves: 0.84, carpet: 0.78 }[resolved] ?? 0.94;
        const vol = 0.16 * contact * (0.85 + Math.random() * 0.31);
        if (u) dispatchCue("step_" + resolved, "steps", u, vol, rate);
      },
      previewStep() {
        if (!enabled() || audioSettings.steps <= 0.001) return;
        const surf = state.interior ? interiorSurface() : (state.screen === "map" ? trailSurfaceAt(state.player.x, state.player.y) : "wood");
        const resolved = list(`step_${surf}`).length ? surf : "wood";
        const u = pickNoRepeat(`step_${resolved}`);
        if (u) dispatchCue("step_" + resolved, "steps", u, 0.16, 1.0);
      },
      silenceSpeech,
      dialogueTurn(final) {
        silenceSpeech();
        if (final || rotationPaused || document.hidden || !enabled() || !audioSettings.typingOn || audioSettings.typing <= 0.001) return;
        const file = pickNoRepeat("ui_dialogue");
        if (file) dispatchCue("dialog_next", "typing", file, 0.08, 0.98 + Math.random() * 0.04);
      },
      planDialogue,
      dialogueVoice(who, text = "", voiceSync = null, plan = planDialogue(who, text)) {
        if (rotationPaused || document.hidden || !enabled() || !audioSettings.typingOn || audioSettings.typing <= 0.001) return false;
        silenceSpeech();
        if (!plan || !dispatchCue("dialogue_voice", "typing", plan.file, 0.11, plan.rate, null, 0, voiceSync)) return false;
        typeTickCount++;
        return true;
      },
      typeTick() {
        if (!ambientMusic.on || !audioSettings.enabled || !audioSettings.typingOn || audioSettings.typing <= 0.001) return false;
        const now = performance.now();
        if (now - lastTypeTick < 58) return false;
        lastTypeTick = now;
        typeTickCount += 1;
        const u = pickNoRepeat("type_click");
        if (u) dispatchCue("type_click", "typing", u, 0.11, 0.96 + Math.random() * 0.08);
        return true;
      },
      previewTypeTick() {
        this.dialogueVoice("taya");
      },
      gymNote(index, perfect) {
        if (!enabled()) return;
        const bank = index === 6 ? "gym_note" : perfect ? "gym_star" : index % 2 ? "gym_bell" : "gym_note";
        const file = list(bank)[index];
        if (file) dispatchCue("gym_note", "effects", file, perfect ? 0.225 : 0.19, 1);
      },
      play(name, vol, owner = null) {
        if (!enabled() || (owner && !finaleOwns(owner))) return false;
        const u = pickNoRepeat(name);
        return Boolean(u) && dispatchCue(name, "effects", u, vol == null ? 0.16 : vol, 0.95 + Math.random() * 0.1, null, 0, null, owner);
      },
      foley(name, vol) {
        if (!enabled()) return;
        if (name === "page") name = "paper";
        const key = list(name).length ? name : (list(`step_${name}`).length ? `step_${name}` : "step_leaves");
        const u = pickNoRepeat(key);
        if (u) dispatchCue(key, "effects", u, vol == null ? 0.14 : vol, 0.93 + Math.random() * 0.14);
      },
      updateNature(mode, baseLevel, pondWeight, treesFactor) {
        syncMediaDucking();
        const c = ac();
        if (!c || !ensureBuses()) return;

        const isOn = Boolean(ambientMusic.on && audioSettings.enabled);
        const lv = baseLevel == null ? 0.34 : baseLevel;
        const tf = treesFactor == null ? (mode && mode !== "none" ? 1.0 : 0.0) : treesFactor;
        const gust = 0.92 + 0.08 * Math.sin((performance.now() * 0.001) * ((Math.PI * 2) / 14.0));
        const targets = {
          trees_wind: {
            gain: (isOn && tf > 0.001) ? (0.34 * tf * gust) : 0,
            bus: treesBus,
            tau: 0.55,
          },
          nature_winter: {
            gain: (isOn && mode === "winter") ? lv : 0,
            bus: natureBus,
            tau: 0.65,
          },
          nature_summer: {
            gain: (isOn && mode === "summer") ? lv : 0,
            bus: natureBus,
            tau: 0.65,
          },
          nature_autumn: {
            gain: (isOn && mode === "autumn") ? lv : 0,
            bus: natureBus,
            tau: 0.65,
          },
          nature_pond: {
            gain: (isOn && (pondWeight || 0) > 0.01) ? Math.min(0.28, (pondWeight || 0) * 0.26) : 0,
            bus: natureBus,
            tau: 0.65,
          },
        };

        Object.keys(targets).forEach((key) => {
          const spec = targets[key];
          const wantGain = spec.gain;
          const urls = list(key);
          const url = urls[0];
          if (!url) return;
          let entry = natureLoops.get(key);
          if (wantGain > 0.001 && !entry) {
            entry = makeLoop(url, spec.bus);
            if (entry) natureLoops.set(key, entry);
          }
          if (entry) {
            entry.targetGain = wantGain;
            const fadeTau = wantGain <= 0.001 ? 0.26 : spec.tau;
            entry.gain.gain.setTargetAtTime(wantGain, c.currentTime, fadeTau);
            if (wantGain <= 0.001 && entry.gain.gain.value < 0.0015) {
              try { entry.node.stop(); } catch {}
              natureLoops.delete(key);
            }
          }
        });
      },
      updateWind(on, level) {
        this.updateNature(on ? "winter" : "none", level || 0.30, 0, on ? 0.6 : 0);
      },
      startEngine() {
        const c = ac();
        const url = list("engine")[0];
        if (!enabled() || engineNode || !url) return;
        const lp = makeLoop(url, transportBus);
        if (!lp) return;
        engineNode = lp.node;
        engineGain = lp.gain;
        engineGain.gain.setTargetAtTime(0.09, c.currentTime, 0.25);
      },
      setEngineSpeed(k) {
        const c = ac();
        const target = 0.80 + Math.max(0, Math.min(1, k)) * 0.56;
        if (engineNode && c) {
          try {
            engineNode.playbackRate.setTargetAtTime(target, c.currentTime, 0.08);
          } catch {
            engineNode.playbackRate.value = target;
          }
        } else if (state.trailCar.driving || state.car) this.startEngine();
      },
      stopEngine() {
        const c = ac();
        if (engineGain && c) engineGain.gain.setTargetAtTime(0, c.currentTime, 0.15);
        const n = engineNode;
        engineNode = null;
        engineGain = null;
        if (n) setTimeout(() => { try { n.stop(); } catch {} }, 600);
      },
      invalidateKeys(keysIterable) {
        const keys = Array.from(keysIterable || []);
        catalogSignature = "";
        buffers.forEach((_, u) => {
          if (String(u).indexOf("media/sfx/local/") === 0) {
            buffers.delete(u);
            loading.delete(u);
          }
        });
        keys.forEach((k) => {
          lastPickIdx.delete(k);
          const lp = natureLoops.get(k);
          if (lp) {
            try { lp.node.stop(); } catch {}
            natureLoops.delete(k);
          }
        });
        if (keys.includes("engine") && engineNode) {
          this.stopEngine();
          if (state.trailCar.driving || state.car) this.startEngine();
        }
        if (ac()) {
          this.preloadAll();
          if (state.screen === "map") updateMapNatureAmbience();
          else if (state.screen === "title") this.updateNature("winter", 0.30, 0, 0.55);
        }
      },
      listKey(name) {
        return list(name);
      },
      getState() {
        const activeLoops = [];
        natureLoops.forEach((entry, key) => {
          if (entry && entry.targetGain > 0.001) {
            activeLoops.push(key);
          }
        });
        return {
          enabled: Boolean(ambientMusic.on && audioSettings.enabled),
          settings: {
            enabled: Boolean(audioSettings.enabled),
            steps: audioSettings.steps,
            trees: audioSettings.trees,
            nature: audioSettings.nature,
            typingOn: Boolean(audioSettings.typingOn),
            typing: audioSettings.typing,
          },
          mix: { ...audioMix },
          busGains: {
            masterBus: Math.round(busGainTargets.masterBus * 10000) / 10000,
            footstepBus: Math.round(busGainTargets.footstepBus * 10000) / 10000,
            ambienceDuckBus: Math.round(busGainTargets.ambienceDuckBus * 10000) / 10000,
            treesBus: Math.round(busGainTargets.treesBus * 10000) / 10000,
            natureBus: Math.round(busGainTargets.natureBus * 10000) / 10000,
            dialogueBus: Math.round(busGainTargets.dialogueBus * 10000) / 10000,
            sfxBus: Math.round(busGainTargets.sfxBus * 10000) / 10000,
            uiBus: Math.round(busGainTargets.uiBus * 10000) / 10000,
            transportBus: Math.round(busGainTargets.transportBus * 10000) / 10000,
          },
          activeLoops,
          loadedCount: buffers.size,
          typeTickCount,
          uiCueCount,
          lastUiCue,
          lastUiCueFile,
          contextState: ac()?.state || (mediaFallbackArmed ? "html-audio" : "not-created"),
          recentCueEvents: recentCueEvents.slice(),
          lastStepSurface,
          localOverrideActive: Boolean(localOverrideActive && isLocalhostHost()),
          localOverrideKeys: [...localOverrideKeys],
        };
      },
    };
  })();
  Sfx.syncBuses(true);
  window.addEventListener("md-audio-tuning", () => Sfx.syncBuses(false));
  window.__playFoley = (name, vol) => Sfx.foley(name, vol);
  window.__playUiCue = (kind) => Sfx.ui(kind);
  window.__mdPlayStep = (surface) => Sfx.step(String(surface || "grass").replace(/^step_/, ""));
  window.__mdPlaySfx = (key, volume, who) => {
    if (typeof key !== "string") return false;
    if (key.startsWith("step_")) return window.__mdPlayStep(key);
    if (key === "blip" || key === "type_click") return Sfx.dialogueVoice(who === "taya" ? "taya" : "sergey");
    if (key === "room_door_open" || key === "room_door_close") return Sfx.transport(key, volume, "clink");
    if (["pickup", "ui_pickup", "ach", "achievement", "ui_achievement"].includes(key)) {
      return Sfx.story(key.includes("pickup") ? "pickup" : "achievement");
    }
    const ui = { click: "click", browse: "browse", ui_browse: "browse", ui_confirm: "confirm", confirm: "confirm", back: "back", ui_back: "back", page: "page" };
    if (Object.hasOwn(ui, key)) return Sfx.ui(ui[key]);
    if (key.startsWith("firework")) return false;
    return Sfx.play(key, volume);
  };
  window.__sfxState = () => Object.assign(Sfx.getState(), {
    catalogFor: (k) => Sfx.listKey(k),
  });
  window.__onSfxDataReady = () => {
    if (ambientMusic.ctx) Sfx.preloadAll();
  };

  function playSfx(kind) {
    if (!ambientMusic.on || !audioSettings.enabled) return;
    if (kind === "horn") {
      Sfx.play("horn", 0.14);
    } else if (kind === "ach" || kind === "pickup") {
      Sfx.story(kind === "ach" ? "achievement" : kind);
    } else {
      Sfx.ui(kind === "blip" ? "dialogue" : kind);
    }
  }

  function trailSurfaceAt(x, y) {
    const TW = window.TrailWorld;
    if (!TW) return "grass";
    const rt = typeof TW.roadTypeAt === "function" ? TW.roadTypeAt(x, y) : null;
    if (rt === "bridge") return "wood";
    if (rt === "blvd" || rt === "blvd_curb" || rt === "plaza") return "stone";
    const season = TW.seasonAt(x, y);
    if (season === "winter") return rt ? "stone" : "snow";
    if (season === "autumn") return rt ? "dirt" : "leaves";
    return rt ? "dirt" : "grass";
  }

  function interiorSurface() {
    const intr = state.interior;
    const lm = intr && intr.landmark;
    if (lm === "zvezdny_camp" || lm === "yoshkar_visit" || lm === "yoshkar_home") return "wood";
    if (lm === "distance_ny") return "carpet";
    if (lm === "irkutsk_baikal") return state.player.y < 290 ? "wood" : "stone";
    return "stone";
  }

  const shotMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const trailRain = { inside: false, clock: 0, next: 0, showers: 0, raining: false, level: 0, open: 0 };
  function advanceTrailRain(dt) {
    const outside = state.screen === "map" && !state.interior && !state.seasonActive;
    const autumn = outside && window.TrailWorld?.seasonAt?.(state.player.x, state.player.y) === "autumn";
    const onFoot = outside && !state.trailCar.driving && !state.actionCutscene;
    window.WorldWind?.stepRain?.(trailRain, autumn, onFoot, dt, shotMotion.matches);
  }

  function updateMapNatureAmbience() {
    if (state.screen !== "map") {
      Sfx.updateNature("none", 0, 0, 0);
      return;
    }
    if (state.interior) {
      const lm = state.interior.landmark;
      if (lm === "irkutsk_baikal") {
        Sfx.updateNature("summer", 0.24, 0.30, 0.55);
      } else if (lm === "orlyonok_flag") {
        Sfx.updateNature("summer", 0.20, 0.22, 0.45);
      } else if (lm === "moscow_trip") {
        Sfx.updateNature("summer", 0.16, 0.12, 0.35);
      } else if (lm === "distance_ny") {
        Sfx.updateNature("winter", 0.12, 0, 0.25);
      } else {
        Sfx.updateNature("none", 0, 0, 0);
      }
      return;
    }
    const TW = window.TrailWorld;
    if (!TW) {
      Sfx.updateNature("summer", 0.30, 0, 1.0);
      return;
    }
    const season = TW.seasonAt(state.player.x, state.player.y);
    const mode = season === "winter" ? "winter" : season === "autumn" ? "autumn" : "summer";
    const nearWater = Boolean(TW.isWaterAt && TW.isWaterAt(state.player.x, state.player.y, 140));
    Sfx.updateNature(mode, mode === "autumn" ? 0.34 * trailRain.level : 0.34, nearWater ? 0.35 : 0, 1.0);
  }

  function pxHeartsHtml(hp, maxHp) {
    const full = Math.max(0, hp | 0);
    const empty = Math.max(0, (maxHp | 0) - full);
    return pxIconHtml("heart").repeat(full) + pxIconHtml("heart_empty").repeat(empty);
  }

  function pxIconHtml(name) {
    return `<img class="px-ui-icon" src="media/sprites/ui/${name}.png" alt="" draggable="false" />`;
  }

  function syncSoundSettingsPanelUI() {
    const panel = $("sound-settings-panel");
    if (!panel) return;
    const isOn = Boolean(audioSettings.enabled);
    panel.classList.toggle("is-muted", !isOn);

    const masterBtn = $("btn-sound-master");
    const masterLbl = $("lbl-sound-master");
    const masterIco = $("ico-sound-master");
    if (masterBtn) {
      masterBtn.classList.toggle("is-on", isOn);
      masterBtn.setAttribute("aria-pressed", isOn ? "true" : "false");
    }
    if (masterLbl) masterLbl.textContent = isOn ? "Вкл" : "Выкл";
    if (masterIco) masterIco.src = `media/sprites/ui/${isOn ? "sound_on" : "sound_off"}.png`;

    const bindPct = (rngId, valId, v) => {
      const pct = Math.round(clamp01(v, 0) * 100);
      const r = $(rngId);
      const vl = $(valId);
      if (r && document.activeElement !== r) r.value = String(pct);
      else if (r && Number(r.value) !== pct) r.value = String(pct);
      if (vl) vl.textContent = `${pct}%`;
    };
    bindPct("rng-sound-steps", "val-sound-steps", audioSettings.steps);
    bindPct("rng-sound-trees", "val-sound-trees", audioSettings.trees);
    bindPct("rng-sound-nature", "val-sound-nature", audioSettings.nature);
    bindPct("rng-sound-typing", "val-sound-typing", audioSettings.typing);

    const typBtn = $("btn-sound-typing");
    if (typBtn) {
      typBtn.classList.toggle("is-on", Boolean(audioSettings.typingOn));
      typBtn.setAttribute("aria-pressed", audioSettings.typingOn ? "true" : "false");
      typBtn.textContent = audioSettings.typingOn ? "Вкл" : "Выкл";
      const card = typBtn.closest(".ssp-card");
      if (card) card.classList.toggle("is-sub-off", !audioSettings.typingOn);
    }

    const localWrap = $("ssp-local-wrap");
    if (localWrap) {
      const showLocal = canShowLocalSfxRow();
      localWrap.classList.toggle("hidden", !showLocal);
      const localBtn = $("btn-sound-local");
      if (localBtn) {
        const locOn = Boolean(localOverrideActive && isLocalhostHost());
        localBtn.classList.toggle("is-on", locOn);
        localBtn.setAttribute("aria-pressed", locOn ? "true" : "false");
        localBtn.textContent = locOn ? "Вкл" : "Выкл";
      }
      const hintEl = $("ssp-local-hint");
      if (hintEl) {
        hintEl.textContent = localSfxHint || "Положи manifest.json в media/sfx/local/";
        hintEl.classList.toggle("hidden", !localSfxHint);
      }
    }
  }

  function disableLocalSfxOverride(keepHint) {
    const prevKeys = new Set(localOverrideKeys);
    localOverrideActive = false;
    localSfxCatalog = {};
    localOverrideKeys = [];
    if (!keepHint) localSfxHint = "";
    saveLocalSfxPref(false);
    Sfx.invalidateKeys(prevKeys);
    syncSoundSettingsPanelUI();
  }

  function enableLocalSfxOverride() {
    if (!isLocalhostHost()) return Promise.resolve(false);
    return fetch("media/sfx/local/manifest.json", { cache: "no-store" })
      .then((r) => {
        if (!r.ok) throw new Error("manifest_missing");
        return r.json();
      })
      .then((obj) => {
        if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
          throw new Error("manifest_invalid");
        }
        const nextCat = {};
        Object.keys(obj).forEach((k) => {
          if (!k || k[0] === "_" || k[0] === "$") return;
          const val = obj[k];
          if (typeof val === "string") {
            const norm = normalizeLocalSfxPath(val);
            if (norm) nextCat[k] = norm;
          } else if (Array.isArray(val)) {
            const arr = val.map(normalizeLocalSfxPath).filter(Boolean);
            if (arr.length) nextCat[k] = arr;
          }
        });
        const affected = new Set([...localOverrideKeys, ...Object.keys(nextCat)]);
        localSfxCatalog = nextCat;
        localOverrideKeys = Object.keys(nextCat);
        localOverrideActive = true;
        localSfxHint = "";
        saveLocalSfxPref(true);
        Sfx.invalidateKeys(affected);
        syncSoundSettingsPanelUI();
        return true;
      })
      .catch(() => {
        localSfxHint = "Положи manifest.json в media/sfx/local/";
        disableLocalSfxOverride(true);
        return false;
      });
  }

  function syncMusicButtons() {
    const isOn = Boolean(ambientMusic.on && audioSettings.enabled);
    const ico = isOn ? pxIconHtml("sound_on") : pxIconHtml("sound_off");
    const word = isOn ? "Звук" : "Тихо";
    ["btn-music-toggle", "btn-title-music"].forEach((id) => {
      const b = $(id);
      if (!b) return;
      b.innerHTML = `${ico} ${word}`;
      b.classList.toggle("is-music-on", isOn);
    });
    const tb = $("btn-trail-music");
    if (tb) {
      tb.innerHTML = ico;
      tb.classList.toggle("is-music-on", isOn);
    }
    syncSoundSettingsPanelUI();
  }

  function ensureAudioUnlocked(event) {
    if (!audioSettings.enabled || isIosInstallRequired() || (event && !event.isTrusted)) return;
    if (event) Sfx.noteTrustedInput();
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) {
        if (typeof Audio === "function" && (event?.isTrusted || navigator.userActivation?.isActive)) Sfx.armMediaFallback();
        return;
      }
      if (!ambientMusic.ctx) ambientMusic.ctx = new AC();
      const ctx = ambientMusic.ctx;
      if (ctx.state === "suspended" || ctx.state === "interrupted") ctx.resume().catch(() => {});
      Sfx.primeGesture();
      Sfx.syncBuses(false);
    } catch {}
  }

  ["pointerdown", "pointerup", "keydown", "touchstart", "touchend", "click"].forEach((ev) => {
    window.addEventListener(ev, ensureAudioUnlocked, { capture: true, passive: true });
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      Sfx.cancelPending();
      Sfx.silenceSpeech();
      if (typeof pauseDialogueReveal === "function") pauseDialogueReveal();
      Sfx.stopEngine();
      Sfx.updateNature("none", 0, 0, 0);
    } else if (typeof resumeDialogueReveal === "function") {
      resumeDialogueReveal();
    }
  });

  function setMasterSoundEnabled(nextOn) {
    const on = Boolean(nextOn);
    audioSettings.enabled = on;
    ambientMusic.on = on;
    saveAudioSettings();
    if (on) {
      ensureAudioUnlocked();
      Sfx.setMasterMute(false);
    } else {
      if (typeof clearPendingDialogueVoice === "function") clearPendingDialogueVoice();
      Sfx.silenceSpeech();
      Sfx.setMasterMute(true);
      Sfx.updateNature("none", 0, 0, 0);
      Sfx.stopEngine();
    }
    syncMusicButtons();
  }

  function isSoundSettingsPanelOpen() {
    const panel = $("sound-settings-panel");
    return Boolean(panel && !panel.classList.contains("hidden"));
  }

  let soundSettingsOpener = null;

  function closeSoundSettingsPanel(restoreFocus = true) {
    const panel = $("sound-settings-panel");
    if (!panel || panel.classList.contains("hidden")) return false;
    panel.classList.add("hidden");
    if (restoreFocus && soundSettingsOpener && soundSettingsOpener.getClientRects && soundSettingsOpener.getClientRects().length) {
      soundSettingsOpener.focus({ preventScroll: true });
    }
    soundSettingsOpener = null;
    return true;
  }

  function toggleSoundSettingsPanel(triggerEl) {
    const panel = $("sound-settings-panel");
    if (!panel) return;
    if (!panel.classList.contains("hidden")) {
      closeSoundSettingsPanel();
      return;
    }
    soundSettingsOpener = triggerEl || document.activeElement;
    clearInputs();
    ensureAudioUnlocked();
    const fromTitle = Boolean((triggerEl && triggerEl.id === "btn-title-music") || state.screen === "title");
    playSfx("click");
    panel.classList.toggle("is-from-title", fromTitle);
    syncSoundSettingsPanelUI();
    panel.classList.remove("hidden");
    queueMicrotask(() => {
      if (isSoundSettingsPanelOpen()) $("btn-sound-close")?.focus({ preventScroll: true });
    });
  }

  ["btn-music-toggle", "btn-title-music", "btn-trail-music"].forEach((id) => {
    const btn = $(id);
    if (btn) {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleSoundSettingsPanel(btn);
      });
    }
  });

  if ($("btn-sound-close")) {
    $("btn-sound-close").addEventListener("click", (e) => {
      e.stopPropagation();
      closeSoundSettingsPanel();
    });
  }
  if ($("btn-sound-master")) {
    $("btn-sound-master").addEventListener("click", () => {
      setMasterSoundEnabled(!audioSettings.enabled);
    });
  }
  if ($("btn-sound-typing")) {
    $("btn-sound-typing").addEventListener("click", () => {
      audioSettings.typingOn = !audioSettings.typingOn;
      saveAudioSettings();
      Sfx.syncBuses(false);
      syncSoundSettingsPanelUI();
      if (audioSettings.enabled && audioSettings.typingOn) Sfx.previewTypeTick();
    });
  }
  if ($("btn-sound-local")) {
    $("btn-sound-local").addEventListener("click", () => {
      if (!isLocalhostHost()) return;
      if (localOverrideActive) {
        disableLocalSfxOverride(false);
      } else {
        enableLocalSfxOverride();
      }
    });
  }

  // Zero-404 инициализация локального оверрайда (ТОЛЬКО на localhost/127.0.0.1 при ?localsfx=1 или сохранённом тумблере)
  (function initLocalSfxBoot() {
    if (!isLocalhostHost()) return;
    let qLocal = null;
    try {
      qLocal = new URLSearchParams(window.location.search || "").get("localsfx");
    } catch {}
    if (qLocal === "0") {
      saveLocalSfxPref(false);
      return;
    }
    if (qLocal === "1" || readLocalSfxPref()) {
      enableLocalSfxOverride();
    }
  })();

  [
    ["rng-sound-steps", "steps", () => Sfx.previewStep()],
    ["rng-sound-trees", "trees", null],
    ["rng-sound-nature", "nature", null],
    ["rng-sound-typing", "typing", () => Sfx.previewTypeTick()],
  ].forEach(([rngId, key, onPreview]) => {
    const rng = $(rngId);
    if (!rng) return;
    const applyVal = () => {
      audioSettings[key] = clamp01(Number(rng.value) / 100, DEFAULT_AUDIO_SETTINGS[key]);
      saveAudioSettings();
      Sfx.syncBuses(false);
      syncSoundSettingsPanelUI();
    };
    rng.addEventListener("input", applyVal);
    rng.addEventListener("change", () => {
      applyVal();
      if (onPreview) onPreview();
    });
  });

  document.addEventListener("pointerdown", (e) => {
    if (!isSoundSettingsPanelOpen()) return;
    const panel = $("sound-settings-panel");
    const t = e.target;
    if (panel && panel.contains(t)) return;
    if (t && t.closest && t.closest("#btn-title-music, #btn-trail-music, #btn-music-toggle")) return;
    closeSoundSettingsPanel();
  });

  syncMusicButtons();
  if ($("rotate-couple") && window.PixelSprites && window.PixelSprites.renderRotateCouple) {
    window.PixelSprites.renderRotateCouple($("rotate-couple"), 0, true);
  }

  /* ==================== КОЛЛИЗИИ И ПОИСК ПУТИ ==================== */
  function hashMap(x, y) {
    let n = (x * 374761393 + y * 668265263) ^ 1274126177;
    n = (n ^ (n >> 13)) * 1274126177;
    return ((n ^ (n >> 16)) >>> 0) / 4294967295;
  }

  function canWalkTo(nx, ny) {
    if (state.interior) {
      const room = state.interior.room;
      if (!room) return true;
      if (nx < 54 || nx > room.w - 54 || ny < 146 || ny > room.h - 42) return false;
      const pw = 18;
      const phTop = 10;
      const phBot = 6;
      const colliders = room.colliders || [];
      for (const c of colliders) {
        if (
          nx + pw > c.x &&
          nx - pw < c.x + c.w &&
          ny + phBot > c.y &&
          ny - phTop < c.y + c.h
        ) {
          return false;
        }
      }
      return true;
    }
    if (window.TrailWorld) {
      return nx >= 110 && nx <= window.TrailWorld.W - 110 && ny >= 120 && ny <= window.TrailWorld.H - 110
        && !footHitsObstacle(nx, ny, 13, 8, false);
    }
    return nx >= 55 && nx <= WORLD.w - 55 && ny >= 120 && ny <= WORLD.h - 48;
  }

  /* ==================== A* ПОИСК ПУТИ ПО КЛИКУ / ТАПУ ПО МЕСТНОСТИ ==================== */
  function findNearestWalkable(gx, gy) {
    if (canWalkTo(gx, gy)) return { x: gx, y: gy };
    for (let rad = 16; rad <= 176; rad += 16) {
      for (let a = 0; a < 16; a++) {
        const ang = (a / 16) * Math.PI * 2;
        const tx = gx + Math.cos(ang) * rad;
        const ty = gy + Math.sin(ang) * rad;
        if (canWalkTo(tx, ty)) return { x: tx, y: ty };
      }
    }
    return null;
  }

  function computeWalkPath(sx, sy, rawGx, rawGy) {
    const goalPt = findNearestWalkable(rawGx, rawGy);
    if (!goalPt) return [];
    const gx = goalPt.x;
    const gy = goalPt.y;

    // Если прямая линия полностью свободна - идём напрямик без лишних изгибов
    const directDist = Math.hypot(gx - sx, gy - sy);
    const steps = Math.max(2, Math.ceil(directDist / 4));
    let clearLine = true;
    for (let i = 1; i <= steps; i++) {
      const u = i / steps;
      if (!canWalkTo(sx + (gx - sx) * u, sy + (gy - sy) * u)) {
        clearLine = false;
        break;
      }
    }
    if (clearLine) return [{ x: gx, y: gy }];

    // 2D сетка A* (шаг 20px - быстро и огибает любые здания, столы и перегородки!)
    const STEP = 20;
    const maxW = state.interior ? state.interior.room.w : window.TrailWorld?.W || WORLD.w;
    const maxH = state.interior ? state.interior.room.h : window.TrailWorld?.H || WORLD.h;
    const cols = Math.ceil(maxW / STEP);
    const rows = Math.ceil(maxH / STEP);

    const startC = Math.max(0, Math.min(cols - 1, Math.round(sx / STEP)));
    const startR = Math.max(0, Math.min(rows - 1, Math.round(sy / STEP)));
    const goalC = Math.max(0, Math.min(cols - 1, Math.round(gx / STEP)));
    const goalR = Math.max(0, Math.min(rows - 1, Math.round(gy / STEP)));

    const key = (c, r) => r * cols + c;
    // Проверяем каждую клетку только один раз за поиск, включая углы
    // диагоналей. Новый поиск учитывает новую позицию припаркованной Lamborghini.
    const free = new Int8Array(rows * cols);
    const walkable = (c, r) => {
      const k = key(c, r);
      if (!free[k]) free[k] = canWalkTo(c * STEP, r * STEP) ? 1 : -1;
      return free[k] > 0;
    };
    const startK = key(startC, startR);
    const goalK = key(goalC, goalR);

    const open = [startK];
    const openSet = new Set([startK]);
    const closed = new Set();
    const cameFrom = new Map();
    const gScore = new Map([[startK, 0]]);
    const fScore = new Map([[startK, Math.hypot(goalC - startC, goalR - startR)]]);

    const dirs = [
      [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
      [1, 1, 1.41], [1, -1, 1.41], [-1, 1, 1.41], [-1, -1, 1.41],
    ];

    let iters = 0;
    let reached = startK;
    let bestH = Infinity;

    while (open.length > 0 && iters < rows * cols) {
      iters += 1;
      let bestIdx = 0;
      let bestF = fScore.get(open[0]) ?? Infinity;
      for (let i = 1; i < open.length; i++) {
        const f = fScore.get(open[i]) ?? Infinity;
        if (f < bestF) { bestF = f; bestIdx = i; }
      }
      const cur = open[bestIdx];
      open.splice(bestIdx, 1);
      openSet.delete(cur);

      if (cur === goalK) { reached = cur; break; }
      closed.add(cur);

      const cc = cur % cols;
      const cr = Math.floor(cur / cols);
      const hCur = Math.hypot(goalC - cc, goalR - cr);
      if (hCur < bestH) { bestH = hCur; reached = cur; }

      for (const [dc, dr, cost] of dirs) {
        const nc = cc + dc;
        const nr = cr + dr;
        if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
        const nk = key(nc, nr);
        if (closed.has(nk)) continue;
        if (nk !== goalK && !walkable(nc, nr)) continue;
        if (dc !== 0 && dr !== 0 && (!walkable(cc, nr) || !walkable(nc, cr))) continue;

        const tentG = (gScore.get(cur) ?? Infinity) + cost;
        if (tentG < (gScore.get(nk) ?? Infinity)) {
          cameFrom.set(nk, cur);
          gScore.set(nk, tentG);
          fScore.set(nk, tentG + Math.hypot(goalC - nc, goalR - nr));
          if (!openSet.has(nk)) {
            open.push(nk);
            openSet.add(nk);
          }
        }
      }
    }

    const raw = [];
    let trace = reached;
    while (trace !== undefined && trace !== startK) {
      const tc = trace % cols;
      const tr = Math.floor(trace / cols);
      raw.push({ x: tc * STEP, y: tr * STEP });
      trace = cameFrom.get(trace);
    }
    raw.reverse();
    if (reached === goalK && raw.length) {
      raw[raw.length - 1] = { x: gx, y: gy };
    } else if (reached === goalK) {
      raw.push({ x: gx, y: gy });
    }
    return raw;
  }

  /* ==================== RPG-ДИАЛОГИ, КВЕСТЫ И ДОСТИЖЕНИЯ ==================== */
  const SPEAKER_NAMES = {
    sergey: "СЕРЁЖА",
    taya: "ТАЯ",
    counselor: "ВОЖАТЫЙ «ОРЛЁНКА»",
    barista: "БАРИСТА НА БРЮГГЕ",
    cadet: "ЗНАМЕННАЯ ГРУППА",
    npc: "ПРОХОЖИЙ",
  };

  function normalizeWho(who) {
    const raw = String(who || "").toLowerCase();
    if (raw === "sergey" || raw === "boy") return "sergey";
    if (raw === "taya" || raw === "girl") return "taya";
    return raw || "sergey";
  }

  let interactCooldownUntil = 0;
  let afterDialogueCooldown = 0;
  let needsActionRelease = false;
  function dialogueReleaseGuard() { return needsActionRelease || performance.now() < afterDialogueCooldown; }
  const npcQuoteIdx = new Map();
  let activeTalkingNpc = null;

  function setInteractCooldown(ms = 380) {
    interactCooldownUntil = Math.max(interactCooldownUntil, performance.now() + ms);
  }
  function isInteractOnCooldown() {
    return dialogueReleaseGuard() || performance.now() < interactCooldownUntil;
  }
  function releaseTalkingNpc() {
    if (activeTalkingNpc) {
      activeTalkingNpc.talkLock = 0;
      activeTalkingNpc.facingOverride = null;
      activeTalkingNpc = null;
    }
  }
  function nextNpcQuote(npc) {
    if (!npc) return "Хорошего вам дня, ребята!";
    const list = Array.isArray(npc.quotes) && npc.quotes.length
      ? npc.quotes
      : (npc.quote ? [npc.quote] : ["Хорошего вам дня, ребята!"]);
    const key = npc.id || npc.name || "npc";
    const idx = npcQuoteIdx.get(key) || 0;
    const line = list[idx % list.length];
    npcQuoteIdx.set(key, (idx + 1) % list.length);
    return line;
  }
  function npcPoint(npc) {
    return { x: (npc.cx ?? npc.x) + (npc.dodgeX || 0), y: (npc.cy ?? npc.y) + (npc.dodgeY || 0) };
  }
  function faceCardinal(dx, dy, fallback = "down") {
    if (!dx && !dy) return fallback;
    return Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? "left" : "right") : (dy < 0 ? "up" : "down");
  }
  function handleNpcConversation(npc) {
    if (!npc || state.dialogueSeq || state.dialogue.active || isInteractOnCooldown()) return;
    playSfx("click");
    const pos = npcPoint(npc);
    const p = state.player;
    const dx = pos.x - p.x;
    const dy = pos.y - p.y;
    p.dir = faceCardinal(dx, dy, p.dir);
    p.facingLeft = p.dir === "left" || p.dir === "down_left" || p.dir === "up_left";
    p.walkTimer = 0;
    const npcFacing = faceCardinal(-dx, -dy, { up: "down", down: "up", left: "right", right: "left" }[p.dir] || "down");
    npc.talkLock = 14;
    npc.facingOverride = npcFacing;
    npc.dir = npcFacing;
    npc.frame = 0;
    activeTalkingNpc = npc;
    const line = nextNpcQuote(npc);
    const preset = npc.preset || npc.look || npc.sprite || null;
    const speaker = npc.name || "Прохожий";
    playDialogueSeq(
      [{ who: "npc", text: line, expr: "happy", speaker, actor: npc, npcPreset: preset, timer: 5.5 }],
      () => {
        releaseTalkingNpc();
        setInteractCooldown(380);
      },
      { focus: { x: (p.x + pos.x) * 0.5, y: (p.y + pos.y) * 0.5 - 18, z: 1.56, zTouch: 1.44, talkAt: pos, npc } }
    );
  }

  function resolvePortraitSeason() {
    if (state.interior) {
      const lm = state.interior.landmark;
      if (lm === "zvezdny_camp") return "autumn";
      if (lm === "distance_ny") return "winter";
      if (lm === "orlyonok_flag") return "ceremonial";
      return "summer";
    }
    if (window.TrailWorld && typeof window.TrailWorld.seasonAt === "function") {
      return window.TrailWorld.seasonAt(state.player.x, state.player.y);
    }
    return "summer";
  }

  const portraitAliases = { narrator: "sergey", memory: "taya", house: "taya", sign: "sergey", neighbor: "npc", "серёжа": "sergey", "тая": "taya" };
  function portraitInfo(key, actor) {
    const raw = normalizeWho(key);
    const who = portraitAliases[raw] || raw;
    const presets = window.PixelSprites?.NPC_PRESET_KEYS || [];
    if (presets.includes(who)) return { who: "npc", npcPreset: who };
    if (who === "npc" || (!Object.hasOwn(SPEAKER_NAMES, who) && actor)) {
      const preset = actor?.preset || actor?.look || actor?.sprite;
      return { who: "npc", npcPreset: presets.includes(preset) ? preset : (preset || "alina") };
    }
    return { who: Object.hasOwn(SPEAKER_NAMES, who) ? who : "sergey", npcPreset: null };
  }

  let portraitInk = null;
  function updateDialoguePortrait(tSec) {
    const cv = $("rpg-portrait");
    const d = state.dialogue;
    if (!cv || !d.active) return;
    if (cv.width !== 16 || cv.height !== 16) cv.width = cv.height = 16;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    if (!portraitInk) {
      const source = document.createElement("canvas");
      source.width = source.height = 20;
      portraitInk = source.getContext("2d");
    }
    ctx.imageSmoothingEnabled = false;
    if (portraitInk && window.PixelSprites?.drawPortrait16) {
      try {
        window.PixelSprites.drawPortrait16(portraitInk, { ...(d.portrait || { who: d.who }), npcPreset: d.npcPreset || d.portrait?.npcPreset || null, season: d.season, actor: d.actor }, tSec);
        ctx.clearRect(0, 0, 16, 16);
        ctx.drawImage(portraitInk.canvas, 0, 0, 16, 16);
        return;
      } catch {}
    }
    ctx.fillStyle = "#2e2839";
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = "#6a4637";
    ctx.fillRect(4, 2, 8, 7);
    ctx.fillStyle = "#f1c79f";
    ctx.fillRect(5, 5, 6, 6);
    ctx.fillStyle = "#322838";
    ctx.fillRect(6, 7, 1, 1);
    ctx.fillRect(9, 7, 1, 1);
    ctx.fillStyle = "#bf825f";
    ctx.fillRect(7, 9, 2, 1);
    ctx.fillStyle = "#7597b3";
    ctx.fillRect(3, 12, 10, 4);
  }

  function inferDialogueMeta(text) {
    const t = String(text || "");
    if (t.includes("Тая") || t.includes("Таи")) {
      return { who: "sergey", expr: "love" };
    }
    if (t.includes("Серёж")) {
      return { who: "taya", expr: "love" };
    }
    return { who: "sergey", expr: "happy" };
  }

  let pendingVoice = null;
  let pendingVoicePlan = null;
  function clearPendingDialogueVoice() {
    clearTimeout(pendingVoice);
    pendingVoice = null;
    pendingVoicePlan = null;
    state.dialogue.waitingVoice = false;
  }
  function openDialogueReveal(d) {
    d.waitingVoice = false;
    d.revealBase = d.typeTimer;
    d.revealClockAt = performance.now();
  }
  function launchDialogueReveal(d) {
    if (!d.active || d.shownLen >= d.fullText.length || rotationPaused || document.hidden) return;
    d.waitingVoice = true;
    d.voiceGateDeadline = performance.now() + 570;
    const token = d.lineToken;
    const onStart = () => {
      if (d.active && d.lineToken === token && d.waitingVoice && d.shownLen < d.fullText.length && !rotationPaused && !document.hidden) {
        openDialogueReveal(d);
      }
    };
    if (!Sfx.dialogueVoice(d.who, d.fullText, { loop: true, onStart }, d.voicePlan)) openDialogueReveal(d);
  }
  function pauseDialogueReveal() {
    const d = state.dialogue;
    if (!d.active || d.shownLen >= d.fullText.length) return;
    pausePendingDialogueVoice();
    d.revealResume = !pendingVoicePlan;
    d.revealClockAt = null;
    d.waitingVoice = false;
  }
  function resumeDialogueReveal() {
    const d = state.dialogue;
    if (rotationPaused || document.hidden || !d.active || d.shownLen >= d.fullText.length) return;
    if (pendingVoicePlan) {
      resumePendingDialogueVoice();
      return;
    }
    if (d.revealResume) {
      d.revealResume = false;
      launchDialogueReveal(d);
    }
  }
  function completeDialogueReveal(d) {
    clearPendingDialogueVoice();
    Sfx.silenceSpeech();
    d.revealClockAt = null;
    d.revealResume = false;
    d.shownLen = d.fullText.length;
    d.typeTimer = d.shownLen;
    const txt = $("rpg-text");
    if (txt) txt.textContent = d.fullText;
  }
  function pausePendingDialogueVoice() {
    if (!pendingVoicePlan || pendingVoice == null) return;
    clearTimeout(pendingVoice);
    pendingVoice = null;
    pendingVoicePlan.remaining = Math.max(0, pendingVoicePlan.due - performance.now());
  }
  function resumePendingDialogueVoice() {
    if (!pendingVoicePlan || pendingVoice != null || rotationPaused || document.hidden) return;
    const plan = pendingVoicePlan;
    plan.due = performance.now() + plan.remaining;
    pendingVoice = setTimeout(() => {
      pendingVoice = null;
      pendingVoicePlan = null;
      if (state.dialogue.active && state.dialogue.who === plan.speaker && state.dialogue.fullText === plan.utterance) {
        launchDialogueReveal(state.dialogue);
      }
    }, plan.remaining);
  }

  function showDialogue(who, text, opts) {
    clearPendingDialogueVoice();
    const o = opts || {};
    const d = state.dialogue;
    const source = String(text || "");
    const baseWho = normalizeWho(who || inferDialogueMeta(source).who);
    const actor = o.actor || null;
    const baseAvatar = o.avatar || o.npcPreset || actor?.preset || actor?.look || actor?.sprite || baseWho;
    d.active = true;
    d.actor = actor;
    d.portrait = portraitInfo(baseAvatar, actor);
    d.who = d.portrait.who;
    d.npcPreset = o.npcPreset || d.portrait.npcPreset;
    d.displayName = o.speaker || actor?.name || SPEAKER_NAMES[baseWho] || SPEAKER_NAMES[d.who] || "СЕРЁЖА";
    d.season = o.season || resolvePortraitSeason();
    d.expr = o.expr || "happy";
    d.fullText = source;
    d.shownLen = 0;
    d.timer = o.timer || 4.4;
    d.typeTimer = 0;
    d.lineToken = (d.lineToken || 0) + 1;
    d.revealClockAt = null;
    d.revealResume = false;
    d.waitingVoice = false;
    d.voicePlan = d.fullText.trim() ? Sfx.planDialogue(d.who, d.fullText) : null;
    const clip = d.voicePlan?.beat;
    const targetCps = d.voicePlan?.cps || 46;
    const cycles = clip ? Math.max(1, Math.round(d.fullText.length / (targetCps * clip)), Math.ceil(d.fullText.length / (52 * clip))) : 0;
    const duration = d.fullText.length === 1 ? 0.085 : (clip ? clip * cycles : d.fullText.length / targetCps);
    d.revealRate = d.fullText.length ? d.fullText.length / duration : 46;

    const box = $("rpg-dialogue");
    const spk = $("rpg-speaker");
    const txt = $("rpg-text");
    const hintEl = $("rpg-next-hint");
    if (!box || !spk || !txt) return;

    spk.textContent = d.displayName;
    box.dataset.speaker = d.who || "sergey";
    if (d.fullText.trim()) {
      if (audioSettings.enabled && audioSettings.typingOn && audioSettings.typing > 0.001) {
        if (!o.afterTurn) Sfx.dialogueTurn(false);
        pendingVoicePlan = { speaker: d.who, utterance: d.fullText, remaining: 55, due: 0 };
        resumePendingDialogueVoice();
      } else {
        openDialogueReveal(d);
      }
    }
    if (hintEl) hintEl.textContent = state.dialogueSeq ? "нажми, чтобы продолжить" : "далее";
    txt.textContent = "";
    box.classList.remove("hidden");
    document.body.classList.add("dialogue-open");
    updateDialoguePortrait(performance.now() * 0.001);
  }

  function hideDialogue(keepClosingSound = false) {
    if (state.dialogue.active) {
      afterDialogueCooldown = performance.now() + 380;
      needsActionRelease = heldActionKeys.size > 0;
      setInteractCooldown(380);
    }
    clearPendingDialogueVoice();
    if (!keepClosingSound) Sfx.silenceSpeech();
    state.dialogue.active = false;
    state.dialogue.actor = null;
    state.speechBubble = null;
    releaseTalkingNpc();
    const box = $("rpg-dialogue");
    if (box) box.classList.add("hidden");
    document.body.classList.remove("dialogue-open");
    if (!state.dialogueSeq) document.body.classList.remove("dialogue-seq-open");
  }

  function finishDialogueSeq() {
    const seq = state.dialogueSeq;
    if (!seq) return false;
    const cb = seq.onDone;
    state.dialogueSeq = null;
    document.body.classList.remove("dialogue-seq-open");
    hideDialogue();
    setInteractCooldown(380);
    if (cb) cb();
    return true;
  }

  function playDialogueSeq(lines, onDone, opts) {
    if (!Array.isArray(lines) || !lines.length) {
      if (onDone) onDone();
      return;
    }
    const o = opts || {};
    clearInputs();
    state.trail.targetX = null;
    state.trail.targetY = null;
    state.trail.pendingSpot = null;
    state.trail.pendingSit = null;
    state.trail.route = [];
    state.trail.targetS = null;
    state.trail.targetOff = null;
    state.player.target = null;
    state.player.path = [];
    state.player.pendingSpot = null;
    state.player.vx = 0;
    state.player.vy = 0;
    state.player.frame = 0;
    if (state.trailCar) {
      state.trailCar.vx = 0;
      state.trailCar.vy = 0;
      state.trailCar.drifting = false;
      state.trailCar.driftAmount = 0;
    }
    state.emote = null;
    setDiaryMobileOpen(false);
    state.nearSpot = null;
    if ($("map-prompt")) $("map-prompt").classList.add("hidden");

    state.dialogueSeq = {
      lines,
      i: 0,
      onDone: onDone || null,
      focus: o.focus || null,
    };
    document.body.classList.add("dialogue-seq-open");
    const first = lines[0];
    showDialogue(first.who || "sergey", first.text || "", {
      ...first,
      expr: first.expr || "happy",
      actor: first.actor || null,
      npcPreset: first.npcPreset || null,
      speaker: first.speaker,
      timer: first.timer || 7.5,
    });
  }

  function advanceDialogueSeq() {
    const seq = state.dialogueSeq;
    if (!seq) return false;
    const d = state.dialogue;
    if (d.active && d.shownLen < d.fullText.length) {
      completeDialogueReveal(d);
      return true;
    }
    seq.i += 1;
    if (seq.i < seq.lines.length) {
      Sfx.dialogueTurn(false);
      const nxt = seq.lines[seq.i];
      showDialogue(nxt.who || "sergey", nxt.text || "", {
        ...nxt,
        afterTurn: true,
        expr: nxt.expr || "happy",
        actor: nxt.actor || null,
        npcPreset: nxt.npcPreset || null,
        speaker: nxt.speaker,
        timer: nxt.timer || 7.5,
      });
    } else {
      finishDialogueSeq();
      if (!state.dialogue.active) Sfx.dialogueTurn(true);
    }
    return true;
  }

  let storyOverlayTimer = null;
  let storyOverlayBeatTimer = null;
  function stopStoryOverlay() {
    if (storyOverlayTimer) {
      clearTimeout(storyOverlayTimer);
      storyOverlayTimer = null;
    }
    if (storyOverlayBeatTimer) {
      clearTimeout(storyOverlayBeatTimer);
      storyOverlayBeatTimer = null;
    }
    state.overlayActive = false;
    state.overlaySkipFn = null;
    const ov = $("story-overlay");
    if (ov) {
      ov.classList.add("hidden");
      ov.classList.remove("is-countdown", "is-romance");
      const heartsRow = ov.querySelector(".story-overlay-hearts");
      if (heartsRow) heartsRow.remove();
    }
  }

  function playRomanceClosedDoorOverlay(onDone) {
    stopStoryOverlay();
    const ov = $("story-overlay");
    const txtEl = $("story-overlay-text");
    const subEl = $("story-overlay-sub");
    if (!ov || !txtEl) {
      if (onDone) onDone();
      return;
    }
    let finished = false;
    const finishNow = () => {
      if (finished) return;
      finished = true;
      stopStoryOverlay();
      if (onDone) onDone();
    };
    state.overlayActive = true;
    state.overlaySkipFn = finishNow;
    clearInputs();
    ov.classList.remove("hidden", "is-countdown");
    ov.classList.add("is-romance");
    const inner = ov.querySelector(".story-overlay-inner");
    if (inner) {
      const heartsDiv = document.createElement("div");
      heartsDiv.className = "story-overlay-hearts";
      heartsDiv.innerHTML = pxIconHtml("heart") + pxIconHtml("heart") + pxIconHtml("heart");
      inner.insertBefore(heartsDiv, inner.firstChild);
    }
    txtEl.textContent = "Тёплый вечер вдвоём · Время словно остановилось";
    if (subEl) subEl.textContent = "... · Пробел или тап — далее";
    Sfx.foley("whoosh", 0.10);
    storyOverlayBeatTimer = setTimeout(() => {
      if (finished) return;
      txtEl.textContent = "Тёплый вечер вдвоём · Серёжа и Тая ...";
      state.camShake = Math.max(state.camShake, 2);
      playSfx("blip");
    }, 1450);
    storyOverlayTimer = setTimeout(finishNow, 3400);
  }

  function playOverlayLines(lines, onDone) {
    stopStoryOverlay();
    const ov = $("story-overlay");
    const txtEl = $("story-overlay-text");
    const subEl = $("story-overlay-sub");
    if (!ov || !txtEl || !Array.isArray(lines) || !lines.length) {
      if (onDone) onDone();
      return;
    }
    state.overlayActive = true;
    clearInputs();
    ov.classList.remove("hidden", "is-countdown");
    if (subEl) subEl.textContent = "";
    let idx = 0;
    const showNext = () => {
      if (idx >= lines.length) {
        stopStoryOverlay();
        if (onDone) onDone();
        return;
      }
      const line = lines[idx++];
      txtEl.textContent = line;
      playSfx("blip");
      const dur = line === "…" ? 1200 : 1700;
      storyOverlayTimer = setTimeout(showNext, dur);
    };
    showNext();
  }

  function playFinaleCountdown(onDone) {
    stopStoryOverlay();
    const ov = $("story-overlay");
    const txtEl = $("story-overlay-text");
    const subEl = $("story-overlay-sub");
    if (!ov || !txtEl) {
      if (onDone) onDone();
      return;
    }
    state.overlayActive = true;
    clearInputs();
    ov.classList.remove("hidden");
    ov.classList.add("is-countdown");
    if (subEl) subEl.textContent = "На Lamborghini в закат…";
    let n = 5;
    const tick = () => {
      if (n >= 1) {
        txtEl.textContent = String(n);
        playSfx("blip");
        n -= 1;
        storyOverlayTimer = setTimeout(tick, 550);
      } else {
        txtEl.textContent = "НАВСТРЕЧУ ЗАКАТУ!";
        if (subEl) subEl.textContent = "Серёжа и Тая";
        playSfx("ach");
        storyOverlayTimer = setTimeout(() => {
          stopStoryOverlay();
          if (onDone) onDone();
        }, 900);
      }
    };
    tick();
  }

  function storyRequirement() {
    return null;
  }

  function startCutscene(kind, x, y, dur) {
    clearInputs();
    hideDialogue();
    state.storyCutscene = { kind, x, y, t: 0, dur: dur || 3.2, sparkTimer: 0 };
    const capEl = $("cine-caption");
    if (capEl) {
      capEl.textContent = kind === "baikal_sunset" ? "Ветер Байкала и солнце над скалой Шаманка" : "";
    }
    document.body.classList.add("cinematic-open");
    $("map-prompt").classList.add("hidden");
    playSfx("ach");
  }

  function finishStoryCutscene() {
    if (!state.storyCutscene) return;
    state.storyCutscene = null;
    if (!state.cinematic) {
      document.body.classList.remove("cinematic-open");
    }
    state.camZoom.target = 1;
    state.camZoom.focusX = null;
    state.camZoom.focusY = null;
    clearInputs();
  }

  function exitWorldPose(restorePos) {
    if (!state.worldPose) return;
    if (restorePos !== false && typeof state.worldPose.standX === "number" && typeof state.worldPose.standY === "number") {
      state.player.x = state.worldPose.standX;
      state.player.y = state.worldPose.standY;
    }
    state.worldPose = null;
    document.body.classList.remove("world-pose-open");
    updateLawnButtonLabel();
  }

  function setSpeech(text, timer, who, expr, opts) {
    if (state.dialogueSeq) return;
    if (!text) { hideDialogue(); return; }
    const meta = who ? { who, expr: expr || "happy" } : inferDialogueMeta(text);
    state.speechBubble = { text, timer: timer || 4 };
    showDialogue(meta.who, text, { ...(opts || {}), expr: meta.expr, timer: timer || 4 });
  }

  const VISIBLE_TYPE_CHAR_RE = /[A-Za-zА-Яа-яЁё0-9]/;

  function updateDialogue(dt) {
    const d = state.dialogue;
    if (!d.active || rotationPaused || document.hidden) return;
    if (activeTalkingNpc && activeTalkingNpc.talkLock < 6) activeTalkingNpc.talkLock = 10;
    updateDialoguePortrait(performance.now() * 0.001);
    if (d.shownLen < d.fullText.length) {
      if (pendingVoicePlan) return;
      if (d.waitingVoice) {
        if (performance.now() < d.voiceGateDeadline) return;
        Sfx.silenceSpeech();
        openDialogueReveal(d);
      }
      if (d.revealClockAt == null) openDialogueReveal(d);
      const prevLen = d.shownLen;
      d.typeTimer = Math.min(d.fullText.length, (d.revealBase || 0) + (performance.now() - d.revealClockAt) * (d.revealRate || 46) / 1000);
      const nextLen = Math.min(Math.max(0, d.fullText.length - 1), Math.floor(d.typeTimer) + 1);
      if (d.typeTimer >= d.fullText.length) {
        completeDialogueReveal(d);
      } else if (nextLen > prevLen) {
        d.shownLen = nextLen;
        const txt = $("rpg-text");
        if (txt) txt.textContent = d.fullText.slice(0, d.shownLen);
      }
    } else {
      d.timer -= dt;
      if (d.timer <= 0) {
        if (state.dialogueSeq) advanceDialogueSeq();
        else hideDialogue();
      }
    }
  }

  function advanceActiveDialogue() {
    if (state.dialogueSeq) return advanceDialogueSeq();
    const d = state.dialogue;
    if (!d.active) return false;
    if (d.shownLen < d.fullText.length) completeDialogueReveal(d);
    else { Sfx.dialogueTurn(true); hideDialogue(true); }
    return true;
  }

  if ($("rpg-dialogue")) {
    $("rpg-dialogue").addEventListener("click", (e) => {
      e.stopPropagation();
      advanceActiveDialogue();
    });
  }

  function unlockAchievement(id, title) {
    if (!id || state.achievements.has(id)) return;
    state.achievements.add(id);
    saveAchievements();
    const toast = $("achievement-toast");
    const tEl = $("ach-title");
    if (!toast || !tEl) return;
    tEl.textContent = title;
    toast.classList.remove("hidden");
    playSfx("ach");
    if (state.achTimer) clearTimeout(state.achTimer);
    state.achTimer = setTimeout(() => toast.classList.add("hidden"), 3600);
  }

  function touchControls() {
    return document.documentElement.classList.contains("force-touch")
      || Boolean(window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
  }

  function actionHint(label) {
    return touchControls() ? label : `E · ${label}`;
  }

  function yardControlsHint() {
    return touchControls() ? "Жми «Удар» и уклоняйся кнопкой «Рывок»!" : "Пробел — удар, Shift — рывок";
  }

  function updateQuestPill() {
    const pill = $("quest-pill");
    const txt = $("quest-text");
    if (!pill || !txt) return;
    pill.classList.remove("hidden");

    if (state.interior) {
      const lm = state.interior.landmark;
      const st = state.story;
      if (lm === "zvezdny_camp") {
        txt.textContent = st.orlyonokMeet
          ? "1 ноября 2024 · Мы познакомились в «Звёздном»! Можем выходить на зимний маршрут"
          : "Корпус «Звёздный» · Подойди в центр холла, чтобы вспомнить 1 ноября 2024 (E)";
        return;
      }
      if (lm === "distance_ny") {
        txt.textContent = st.distanceNy
          ? "30 декабря 2025 · Мы начали встречаться! Впереди встреча в Йошкар-Оле!"
          : "Йошкар-Ола — Иркутск · Встретьтесь на светящемся мосту 30 декабря 2025 (E)";
        return;
      }
      if (lm === "yoshkar_visit") {
        txt.textContent = st.yoshkarVisit
          ? "Набережная Брюгге · Долгожданная встреча в Йошкар-Оле! Выходим к 20 апреля"
          : (state.carryingTreat === "coffee"
            ? "Кофе в руках · Присядем вдвоём за столик у окна на Брюгге (E)"
            : "Тая в Йошкар-Оле · Возьми горячий раф у стойки или сядьте за столик у окна (E)");
        return;
      }
      if (lm === "orlyonok_flag") {
        txt.textContent = st.orlyonokFlag
          ? "20 апреля · Мечта о Знаменной группе сбылась! Впереди Иркутск и Байкал!"
          : "Орлёнок · Подойди к знамени и пройди 5 тактов марша Знаменной группы (E)";
        return;
      }
      if (lm === "irkutsk_baikal") {
        txt.textContent = st.irkutskBaikal
          ? "12 июня · Ветер Байкала и скала Шаманка! Следующая остановка — Москва"
          : "Байкал · Выйди на солнечную смотровую у скалы Шаманка (E)";
        return;
      }
      if (lm === "moscow_trip") {
        txt.textContent = st.moscowTrip
          ? "Москва · Огни столицы в сердце! Возвращаемся вместе в Йошкар-Олу"
          : "Лето в Москве · Подойди к панорамной смотровой на огни столицы (E)";
        return;
      }
      if (lm === "yoshkar_home") {
        txt.textContent = st.yoshkarHome
          ? "Все 7 глав пройдены · Выходи к нашей Lamborghini и воротам Финала — в закат!"
          : "Снова в Йошкар-Оле · Посмотри стену поездок и забери ключи от Lamborghini (E)";
        return;
      }
      txt.textContent = (state.interior.room && state.interior.room.title) || "Осмотрись вокруг";
      return;
    }

    const TW = window.TrailWorld;
    const distInfo = TW && typeof TW.districtAt === "function"
      ? TW.districtAt(state.player.x, state.player.y)
      : { name: "ВДЦ «Орлёнок»" };
    if (!state.story.diaryFound) {
      txt.textContent = `${distInfo.name} · Подними на берегу «Дневник нашей истории»`;
      return;
    }
    if (state.trailCar && state.trailCar.driving) {
      txt.textContent = touchControls()
        ? `${distInfo.name} · За рулём Lamborghini`
        : `${distInfo.name} · Lamborghini Huracan · H — сигнал`;
      return;
    }
    const qs = getOpenWorldQuests();
    const nextQ = qs.find((q) => !q.done);
    if (state.trail.waypoint && state.trail.waypoint.label) {
      const distM = Math.round(Math.hypot(state.trail.waypoint.x - state.player.x, state.trail.waypoint.y - state.player.y) / 10);
      const matchedQ = qs.find((q) => q.id === state.trail.waypoint.id && !q.done);
      if (matchedQ) {
        txt.textContent = `${distInfo.name} · Шаг ${matchedQ.stepNum}/${qs.length}: ${matchedQ.navLabel || matchedQ.label} (${distM}м)`;
      } else {
        txt.textContent = `${distInfo.name} · К цели: ${state.trail.waypoint.label} (${distM}м)`;
      }
      return;
    }
    txt.textContent = nextQ
      ? `${distInfo.name} · Шаг ${nextQ.stepNum}/${qs.length}: ${nextQ.navLabel || nextQ.label}`
      : `${distInfo.name} · Все ${qs.length} глав пройдены — садись в Lamborghini и в закат!`;
  }

  function findSpotAtWorldPoint(wx, wy) {
    if (state.interior) {
      const items = state.interior.room.interactables || [];
      for (const it of items) {
        if (Math.hypot(wx - it.x, wy - it.y) <= (it.radius || 58)) return it;
      }
      return null;
    }
    if (!window.TrailWorld) return null;
    for (const sp of window.TrailWorld.spots) {
      const hitBuilding = sp.kind === "building" && Math.abs(wx - sp.x) < 105 && wy < sp.y + 35 && wy > sp.y - 165;
      const hitDoor = Math.hypot(wx - sp.doorX, wy - sp.doorY) < 46;
      if (hitBuilding || hitDoor) return sp;
    }
    return null;
  }

  function resolveBuildingDoorThreshold(spot) {
    if (!spot) return { x: state.player.x, y: state.player.y };
    return { x: typeof spot.doorX === "number" ? spot.doorX : spot.x, y: typeof spot.doorY === "number" ? spot.doorY : (spot.y + 10) };
  }

  /* ==========================================================================
     КИНЕМАТОГРАФИЧНЫЕ КАТ-СЦЕНЫ И ДИНАМИЧЕСКИЙ ЗУМ
     ========================================================================== */
  const GYM_ZOOM_CONFIGS = {
    flag_ceremony: { z: 1.38, zTouch: 1.28, fx: 500, fy: 266, touchFx: 500, touchFy: 256 },
  };

  function startCinematic(cfg) {
    if (!cfg) return;
    setDiaryMobileOpen(false);
    clearInputs();
    hideDialogue();
    state.emote = null;
    if (state.worldPose) exitWorldPose(true);
    const keyframes = Array.isArray(cfg.keyframes) && cfg.keyframes.length
      ? cfg.keyframes
      : [{ t: 0, fx: state.player.x, fy: state.player.y, z: 1.24 }];
    state.cinematic = {
      id: cfg.id || "cine",
      t: 0,
      dur: Math.max(0.6, cfg.dur || 2.6),
      keyframes,
      caption: cfg.caption || "",
      choreo: cfg.choreo || null,
      hideNpcs: Boolean(cfg.hideNpcs),
      onDone: typeof cfg.onDone === "function" ? cfg.onDone : null,
      sparkTimer: 0,
    };
    const capEl = $("cine-caption");
    if (capEl) capEl.textContent = state.cinematic.caption;
    document.body.classList.add("cinematic-open");
    $("map-prompt").classList.add("hidden");
  }

  function finishCinematic() {
    const c = state.cinematic;
    if (!c) return;
    state.cinematic = null;
    if (!state.storyCutscene) {
      document.body.classList.remove("cinematic-open");
    }
    state.camZoom.target = 1;
    state.camZoom.focusX = null;
    state.camZoom.focusY = null;
    clearInputs();
    if (c.onDone) {
      try { c.onDone(); } catch {}
    }
  }

  function skipCinematic() {
    if (state.overlayActive && typeof state.overlaySkipFn === "function") {
      playSfx("click");
      state.overlaySkipFn();
      return;
    }
    if (state.cinematic) {
      playSfx("click");
      finishCinematic();
      return;
    }
    if (state.storyCutscene) {
      playSfx("click");
      finishStoryCutscene();
      return;
    }
    if (state.dialogueSeq) {
      playSfx("click");
      finishDialogueSeq();
    }
  }

  function sampleCinematicFrame(c) {
    const kfs = c.keyframes;
    if (!kfs.length) return { fx: state.player.x, fy: state.player.y, z: 1.2 };
    if (kfs.length === 1) return kfs[0];
    const u = Math.max(0, Math.min(1, c.t / Math.max(0.01, c.dur)));
    let a = kfs[0];
    let b = kfs[kfs.length - 1];
    for (let i = 0; i < kfs.length - 1; i++) {
      if (u >= kfs[i].t && u <= kfs[i + 1].t) {
        a = kfs[i];
        b = kfs[i + 1];
        break;
      }
    }
    const span = Math.max(0.0001, b.t - a.t);
    const local = Math.max(0, Math.min(1, (u - a.t) / span));
    const s = local * local * (3 - 2 * local);
    return {
      fx: a.fx + (b.fx - a.fx) * s,
      fy: a.fy + (b.fy - a.fy) * s,
      z: a.z + (b.z - a.z) * s,
    };
  }

  function updateCinematic(dt) {
    const c = state.cinematic;
    if (!c) return;
    c.t += dt;
    c.sparkTimer += dt;
    if ((c.choreo === "love" || c.choreo === "celebrate") && c.sparkTimer > 0.22) {
      c.sparkTimer = 0;
      const sx = state.player.x + (Math.random() - 0.5) * 44;
      const sy = state.player.y - 34;
      state.mapSparks.push({
        x: sx,
        y: sy,
        vx: (Math.random() - 0.5) * 28,
        vy: -24 - Math.random() * 20,
        col: Math.random() > 0.45 ? "#ff4d6d" : "#ffe066",
        life: 0.9,
        heart: true,
        gravity: 16,
      });
    }
    for (let i = state.mapSparks.length - 1; i >= 0; i--) {
      const sp = state.mapSparks[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vy += (sp.gravity != null ? sp.gravity : 80) * dt;
      sp.life -= dt;
      if (sp.life <= 0) state.mapSparks.splice(i, 1);
    }
    if (c.t >= c.dur) {
      finishCinematic();
    }
  }

  const drawnActors = Object.create(null);
  function resetDrawnActors() {
    for (const k in drawnActors) delete drawnActors[k];
  }
  function reportActor(key, x, y, height, grounded = true) {
    if (!key || !Number.isFinite(x) || !Number.isFinite(y)) return;
    drawnActors[key] = { x, y, height: height || 58, grounded: grounded !== false };
  }
  window.__mdReportActor = reportActor;

  const SPEAKER_GLOW_PAL = {
    sergey: { core: "rgba(255, 224, 118, 0.56)", mid: "rgba(255, 190, 74, 0.24)", edge: "rgba(255, 190, 74, 0)" },
    taya: { core: "rgba(255, 152, 196, 0.56)", mid: "rgba(255, 108, 168, 0.24)", edge: "rgba(255, 108, 168, 0)" },
    counselor: { core: "rgba(176, 240, 140, 0.54)", mid: "rgba(124, 214, 106, 0.22)", edge: "rgba(124, 214, 106, 0)" },
    barista: { core: "rgba(176, 240, 140, 0.54)", mid: "rgba(124, 214, 106, 0.22)", edge: "rgba(124, 214, 106, 0)" },
    cadet: { core: "rgba(255, 212, 130, 0.56)", mid: "rgba(255, 174, 80, 0.24)", edge: "rgba(255, 174, 80, 0)" },
    npc: { core: "rgba(176, 240, 140, 0.54)", mid: "rgba(124, 214, 106, 0.22)", edge: "rgba(124, 214, 106, 0)" },
  };

  function drawSpeakerBackGlow(ctx, cx, footY, who, t, sc = 2) {
    if (!ctx || !Number.isFinite(cx) || !Number.isFinite(footY)) return;
    const pal = SPEAKER_GLOW_PAL[who] || SPEAKER_GLOW_PAL.npc;
    const pulse = 1 + 0.07 * Math.sin((t || 0) * 4.6);
    const gx = Math.round(cx);
    const gy = Math.round(footY - 12 * sc);
    const r = Math.round(11.5 * sc * pulse);
    ctx.save();
    const grad = ctx.createRadialGradient(gx, gy, Math.max(2, r * 0.14), gx, gy, r);
    grad.addColorStop(0, pal.core);
    grad.addColorStop(0.55, pal.mid);
    grad.addColorStop(1, pal.edge);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(gx, gy, r * 0.86, r * 1.06, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  window.__mdDrawSpeakerBackGlow = drawSpeakerBackGlow;
  window.__mdIsSpeakerNpc = (npcId) => Boolean(
    state.dialogue && state.dialogue.active && state.dialogue.actor && state.dialogue.actor.id === npcId
  );

  function speakingActor() {
    const d = state.dialogue;
    if (!d.active) return null;
    if (d.actor) {
      const liveNpc = d.actor.id ? drawnActors[`npc:${d.actor.id}`] : null;
      if (liveNpc) return { ...liveNpc, who: "npc" };
      const nx = (typeof d.actor.cx === "number" ? d.actor.cx : d.actor.x) + (d.actor.dodgeX || 0);
      const ny = (typeof d.actor.cy === "number" ? d.actor.cy : d.actor.y) + (d.actor.dodgeY || 0);
      if (Number.isFinite(nx + ny)) return { x: nx, y: ny, height: 58, grounded: true, who: "npc" };
    }
    if (!["sergey", "taya"].includes(d.who)) return null;
    if (state.car || state.trailCar.driving || state.gymLive || state.swing) return null;
    if (drawnActors[d.who]) return { ...drawnActors[d.who], who: d.who };
    const left = d.who === "taya";
    const p = state.worldPose?.kind === "indoor_sit" || state.worldPose?.kind === "bench_sit" ? state.worldPose : state.player;
    const offset = state.interior ? 14 : 16;
    const bank = state.interior ? 0 : getCoupleBankShift(p.x, p.y, p.dir || "down");
    return { x: p.x + bank + (left ? -offset : offset), y: p.y, height: state.interior ? 64 : 56, grounded: true, who: d.who };
  }

  function getActiveSpeakerKey() {
    const a = speakingActor();
    return a ? a.who : null;
  }

  function getDesiredCameraZoom() {
    const a = speakingActor();
    const allowSpeakerZoom = a && !state.actionCutscene && !state.storyCutscene &&
      !state.cinematic && !state.gymLive && !state.swing &&
      Number.isFinite(a.x + a.y) &&
      !(state.worldPose?.kind === "snow_angels");
    if (allowSpeakerZoom) {
      return { target: touchControls() ? 1.60 : 1.72, fx: a.x, fy: a.y - 26, speed: 5.5, isSpeaker: true };
    }
    if (state.cinematic) {
      const kf = sampleCinematicFrame(state.cinematic);
      return { target: Math.max(1, kf.z || 1.35), fx: kf.fx, fy: kf.fy, speed: 4.5 };
    }
    if (state.interior && state.gymLive) {
      const cfg = GYM_ZOOM_CONFIGS[state.gymLive.gameId];
      if (cfg) {
        const isTouch = touchControls();
        return {
          target: isTouch ? cfg.zTouch : cfg.z,
          fx: isTouch && typeof cfg.touchFx === "number" ? cfg.touchFx : cfg.fx,
          fy: isTouch && typeof cfg.touchFy === "number" ? cfg.touchFy : cfg.fy,
          speed: 5.5,
        };
      }
      return { target: 1.44, fx: state.gymLive.x, fy: state.gymLive.y - 16, speed: 5.5 };
    }
    if (state.interior && state.worldPose && state.worldPose.kind === "indoor_sit") {
      const isTouch = touchControls();
      return { target: isTouch ? 1.18 : 1.24, fx: state.worldPose.x, fy: state.worldPose.y - 16, speed: 3.8 };
    }
    if (!state.interior && state.worldPose && state.worldPose.kind === "snow_angels") {
      return { target: 1.38, fx: state.worldPose.x, fy: state.worldPose.y, speed: 3.8 };
    }
    if (!state.interior && state.actionCutscene && (state.actionCutscene.kind === "car_board" || state.actionCutscene.kind === "car_exit")) {
      return { target: touchControls() ? 1.24 : 1.32, fx: state.actionCutscene.carX, fy: state.actionCutscene.carY, speed: 3.8 };
    }
    if (!state.interior && state.storyCutscene) {
      return { target: 1.44, fx: state.storyCutscene.x, fy: state.storyCutscene.y, speed: 3.8 };
    }
    if (state.dialogueSeq) {
      const isTouch = touchControls();
      const f = state.dialogueSeq.focus;
      const fx = f && typeof f.x === "number" ? f.x : state.player.x;
      const fy = f && typeof f.y === "number" ? f.y : (state.player.y - 16);
      const zDesktop = f && typeof f.z === "number" ? Math.max(f.z, f.z <= 1.01 ? f.z : 1.56) : 1.58;
      const zMobile = f && typeof f.zTouch === "number" ? Math.max(f.zTouch, f.zTouch <= 1.01 ? f.zTouch : 1.48) : 1.50;
      return { target: isTouch ? zMobile : zDesktop, fx, fy, speed: 4.8 };
    }
    return { target: 1, fx: null, fy: null, speed: 5.2 };
  }

  function startInteriorIntroCinematic(landmark, room, onDone) {
    if (!room) { if (onDone) onDone(); return; }
    if (!Array.isArray(state.story.seenIntro)) state.story.seenIntro = [];
    if (!state.story.seenIntro.includes(landmark)) {
      state.story.seenIntro.push(landmark);
      saveStory();
    }
    const introConfigs = {
      zvezdny_camp: {
        dur: 2.6,
        caption: "1 ноября 2024 · ВДЦ «Орлёнок», корпус «Звёздный»",
        keyframes: [
          { t: 0.0, fx: 240, fy: 240, z: 1.20 },
          { t: 0.55, fx: 720, fy: 260, z: 1.22 },
          { t: 1.0, fx: room.spawnX, fy: room.spawnY, z: 1.0 },
        ],
      },
      distance_ny: {
        dur: 2.7,
        caption: "Йошкар-Ола и Иркутск · Предновогодняя ночь 30 декабря 2025",
        keyframes: [
          { t: 0.0, fx: 240, fy: 240, z: 1.20 },
          { t: 0.52, fx: 720, fy: 240, z: 1.20 },
          { t: 0.80, fx: 480, fy: 270, z: 1.24 },
          { t: 1.0, fx: room.spawnX, fy: room.spawnY, z: 1.0 },
        ],
      },
      yoshkar_visit: {
        dur: 2.4,
        caption: "Йошкар-Ола · Набережная Брюгге — Тая приехала!",
        keyframes: [
          { t: 0.0, fx: 690, fy: 230, z: 1.20 },
          { t: 0.60, fx: 420, fy: 240, z: 1.18 },
          { t: 1.0, fx: room.spawnX, fy: room.spawnY, z: 1.0 },
        ],
      },
      orlyonok_flag: {
        dur: 2.6,
        caption: "20 апреля · ВДЦ «Орлёнок» — Знаменная группа",
        keyframes: [
          { t: 0.0, fx: 500, fy: 210, z: 1.22 },
          { t: 0.60, fx: 680, fy: 230, z: 1.18 },
          { t: 1.0, fx: room.spawnX, fy: room.spawnY, z: 1.0 },
        ],
      },
      irkutsk_baikal: {
        dur: 2.8,
        caption: "12 июня · Иркутск и скала Шаманка на озере Байкал",
        keyframes: [
          { t: 0.0, fx: 500, fy: 190, z: 1.24 },
          { t: 0.58, fx: 740, fy: 240, z: 1.20 },
          { t: 1.0, fx: room.spawnX, fy: room.spawnY, z: 1.0 },
        ],
      },
      moscow_trip: {
        dur: 2.6,
        caption: "Лето в Москве · Красная площадь и огни Москва-Сити",
        keyframes: [
          { t: 0.0, fx: 320, fy: 195, z: 1.22 },
          { t: 0.58, fx: 680, fy: 220, z: 1.20 },
          { t: 1.0, fx: room.spawnX, fy: room.spawnY, z: 1.0 },
        ],
      },
      yoshkar_home: {
        dur: 2.5,
        caption: "Снова вместе в Йошкар-Оле · Все дороги ведут в закат",
        keyframes: [
          { t: 0.0, fx: 460, fy: 190, z: 1.22 },
          { t: 0.58, fx: 690, fy: 280, z: 1.20 },
          { t: 1.0, fx: room.spawnX, fy: room.spawnY, z: 1.0 },
        ],
      },
    };
    const cfg = introConfigs[landmark];
    if (cfg) {
      startCinematic({
        id: `intro_${landmark}`,
        dur: cfg.dur,
        caption: cfg.caption,
        choreo: "panorama",
        keyframes: cfg.keyframes,
        onDone,
      });
    } else if (onDone) {
      onDone();
    }
  }

  function enterInteriorImmediate(spot, opts) {
    const IApi = getInteriorsApi();
    if (!IApi || !IApi.has(spot.landmark)) return false;
    setDiaryMobileOpen(false);
    const room = IApi.get(spot.landmark);
    const th = resolveBuildingDoorThreshold(spot);
    const skipIntro = Boolean(opts && opts.skipIntro);
    runSceneTransition(() => {
      state.actionCutscene = null;
      state.cinematic = null;
      state.worldPose = null;
      state.dialogueSeq = null;
      hideDialogue();
      state.camZoom = { cur: 1, target: 1, focusX: null, focusY: null, speed: 5.5 };
      document.body.classList.remove("gym-live-open", "cinematic-open", "world-pose-open", "dialogue-open", "dialogue-seq-open");
      updateLawnButtonLabel();
      state.interior = {
        spotId: spot.id,
        landmark: spot.landmark,
        monthIdx: spot.monthIdx || 0,
        room,
        returnX: th.x,
        returnY: th.y + 24,
        doorX: th.x,
        doorY: th.y,
        returnS: state.trail.s,
      };
      state.nearSpot = null;
      $("app").classList.remove("on-trail");
      if (window._mapResize) window._mapResize();
      state.player.x = room.spawnX;
      state.player.y = Math.min(room.h - 46, room.spawnY + 14);
      state.player.target = { x: room.spawnX, y: room.spawnY - 12 };
      state.player.path = [{ x: room.spawnX, y: room.spawnY - 12 }];
      state.player.facingLeft = false;
      state.player.dir = "up";
      state.footprints = [];
      state.idleTime = 0;

      const onEntered = () => {
        const lm = spot.landmark;
        if (lm === "zvezdny_camp") {
          setSpeech("Корпус «Звёздный» в «Орлёнке»! Здесь 1 ноября 2024 года мы впервые встретились", 4.4, "sergey", "love");
        } else if (lm === "distance_ny") {
          setSpeech("Йошкар-Ола и Иркутск, +5 часов разницы… и волшебная ночь 30 декабря 2025!", 4.6, "taya", "love");
        } else if (lm === "yoshkar_visit") {
          setSpeech("Уютная кофейня с видом на Набережную Брюгге! Наконец-то ты приехала ко мне в Йошкар-Олу", 4.6, "sergey", "love");
        } else if (lm === "orlyonok_flag") {
          setSpeech("20 апреля, снова наш «Орлёнок»! Готова встать со мной в Знаменную группу?", 4.5, "sergey", "happy");
        } else if (lm === "irkutsk_baikal") {
          setSpeech("12 июня — лазурный Байкал и скала Шаманка! Какой же здесь простор, Серёж!", 4.6, "taya", "love");
        } else if (lm === "moscow_trip") {
          setSpeech("Вечерняя Москва сияет! Пойдём на смотровую и возьмём мороженое", 4.4, "taya", "happy");
        } else if (lm === "yoshkar_home") {
          setSpeech("Мы снова вместе в Йошкар-Оле — на стене все наши поездки, а на столе ключи от Lambo!", 4.6, "sergey", "love");
        }
      };

      const seenList = Array.isArray(state.story.seenIntro) ? state.story.seenIntro : [];
      const wantsIntro = !skipIntro && !seenList.includes(spot.landmark);
      if (wantsIntro) {
        startInteriorIntroCinematic(spot.landmark, room, onEntered);
      } else {
        onEntered();
      }

      updateInteriorHud();
      updateQuestPill();
      $("btn-map-home").innerHTML = '<img class="px-ui-icon" src="media/sprites/ui/arrow_left.png" alt="" draggable="false" /> На карту';
      $("btn-map-places").textContent = "ГЛАВЫ";
      $("minimap-wrap").classList.add("hidden");
    });
    return true;
  }

  function enterInterior(spot, opts) {
    const IApi = getInteriorsApi();
    if (!IApi || !IApi.has(spot.landmark)) return false;
    setDiaryMobileOpen(false);
    if ((opts && opts.instant) || !window.TrailWorld || state.interior) {
      return enterInteriorImmediate(spot, opts);
    }
    if (state.actionCutscene) return true;
    clearInputs();
    state.emote = null;
    state.worldPose = null;
    updateLawnButtonLabel();
    state.trail.targetX = null;
    state.trail.targetY = null;
    state.trail.pendingSpot = null;
    const th = resolveBuildingDoorThreshold(spot);
    const doorLines = {
      zvezdny_camp: ["sergey", "Проходи в наш «Звёздный» — всё как в тот самый день 1 ноября!"],
      distance_ny: ["sergey", "Заходим в нашу предновогоднюю ночь 30 декабря 2025!"],
      yoshkar_visit: ["sergey", "Добро пожаловать в Йошкар-Олу, Тая! Идём греться вкусным рафом"],
      orlyonok_flag: ["taya", "Серёж, площадь Знаменной группы ждёт нас!"],
      irkutsk_baikal: ["taya", "Поднимаемся на солнечный утёс к Байкалу и Шаманке!"],
      moscow_trip: ["sergey", "Прошу, любовь моя — вся вечерняя Москва перед нами!"],
      yoshkar_home: ["sergey", "Заходим домой в Йошкар-Оле — пора за ключами от нашей Lamborghini!"],
    };
    const dl = doorLines[spot.landmark] || ["sergey", "Проходи вперёд, я придержу дверь"];
    state.actionCutscene = {
      kind: "door_enter",
      spot,
      t: 0,
      dur: 1.42,
      startX: state.player.x,
      startY: state.player.y,
      doorX: th.x,
      doorY: th.y,
      openedSfx: false,
      lineWho: dl[0],
      lineText: dl[1],
    };
    return true;
  }

  function updateInteriorHud() {
    if (!state.interior) return;
    const room = state.interior.room;
    const games = (room.interactables || []).filter((i) => i.kind === "minigame" || i.kind === "flag_minigame");
    const doneHere = games.filter((g) => state.gymDone.has(g.gameId) || (g.gameId === "flag_ceremony" && state.story.orlyonokFlag)).length;
    if (games.length > 0) {
      $("hud-city").textContent = `${room.title || "ВНУТРИ"} • ${doneHere}/${games.length}`;
    } else {
      $("hud-city").textContent = room.title || "ВНУТРИ";
    }
  }

  function exitInterior() {
    if (!state.interior) return;
    const retX = typeof state.interior.returnX === "number" ? state.interior.returnX : null;
    const retY = typeof state.interior.returnY === "number" ? state.interior.returnY : null;
    const prevSpotId = state.interior.spotId || null;
    const prevDoorX = typeof state.interior.doorX === "number" ? state.interior.doorX : retX;
    const prevDoorY = typeof state.interior.doorY === "number" ? state.interior.doorY : retY;
    runSceneTransition(() => {
      stopGymLive();
      state.cinematic = null;
      state.camZoom = { cur: 1, target: 1, focusX: null, focusY: null, speed: 5.5 };
      document.body.classList.remove("gym-live-open", "cinematic-open", "world-pose-open");
      state.emote = null;
      state.worldPose = null;
      updateLawnButtonLabel();
      state.player.target = null;
      state.footprints = [];
      state.dialogueSeq = null;
      hideDialogue();
      state.interior = null;
      state.idleTime = 0;
      if (retX != null && retY != null) {
        state.trail.x = retX;
        state.trail.y = retY;
      }
      $("app").classList.toggle("on-trail", state.screen === "map");
      if (window._mapResize) window._mapResize();
      syncPlayerToTrail();
      if (prevSpotId && prevDoorX != null && prevDoorY != null) {
        state.actionCutscene = {
          kind: "door_exit_out",
          spotId: prevSpotId,
          doorX: prevDoorX,
          doorY: prevDoorY,
          endX: state.player.x,
          endY: state.player.y,
          t: 0,
          dur: 0.68,
        };
      }
      if (state.story.diaryFound && (!state.trail.waypoint || state.trail.waypoint.id !== "custom")) {
        advanceChronologyHint(true);
      }
      renderTrailChaptersUI(true);
      updateTrailNextButton();
      const TW = window.TrailWorld;
      const distInfo = (TW && typeof TW.districtAt === "function") ? TW.districtAt(state.player.x, state.player.y) : { name: "ОРЛЁНОК" };
      $("hud-city").textContent = distInfo.name || "ОРЛЁНОК";
      $("btn-map-home").innerHTML = '<img class="px-ui-icon" src="media/sprites/ui/arrow_left.png" alt="" draggable="false" /> На старт';
      $("btn-map-places").textContent = "МЕСТА";
      $("minimap-wrap").classList.remove("hidden");
      updateQuestPill();
    });
  }

  /* ==================== ДВИЖОК ТРОПИНКИ 2026 (СТИЛЬ ВИДЕО) ==================== */
  const TRAIL_SPEED = 260;
  function walkingSpeed(full) { return full * (state.input.sprint ? 1.42 : 1.0); }
  function walkingBeat() { return state.input.sprint ? 0.092 : 0.125; }
  const DIRS_8_NAMES = ["right", "down_right", "down", "down_left", "left", "up_left", "up", "up_right"];
  function vecToDir8Name(vx, vy) {
    const oct = Math.round(Math.atan2(vy, vx) / (Math.PI / 4));
    return DIRS_8_NAMES[((oct % 8) + 8) % 8];
  }
  const TRAIL_FREE_OFF = 75;
  const TRAIL_MAX_OFF = 100;
  const TRAIL_SPRING = 2.2;
  const TRAIL_OFF_Y_MIN = 125;
  const TRAIL_CAR_SPEED = 640;
  let lastTrailSaveTs = 0;

  function vecToDir8(dx, dy, fallback) {
    if (Math.hypot(dx, dy) < 0.001) return fallback == null ? 0 : fallback;
    const a = Math.atan2(dy, dx);
    return ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8;
  }

  function syncPlayerToTrail() {
    if (!window.TrailWorld) return;
    const TW = window.TrailWorld;
    const sx = typeof state.trail.x === "number" ? state.trail.x : ((TW.START_POS && TW.START_POS.x) || 1160);
    const sy = typeof state.trail.y === "number" ? state.trail.y : ((TW.START_POS && TW.START_POS.y) || 640);
    state.player.x = Math.max(110, Math.min(TW.W - 110, sx));
    state.player.y = Math.max(120, Math.min(TW.H - 110, sy));
    state.trail.x = state.player.x;
    state.trail.y = state.player.y;
    state.trail.chapter = TW.monthAt(state.player.x, state.player.y);

    const canvas = $("map-canvas");
    const vw = state.mapBaseVW || ((canvas && canvas.width) ? canvas.width * 2 : window.innerWidth);
    const vh = state.mapBaseVH || ((canvas && canvas.height) ? canvas.height * 2 : window.innerHeight);
    state.camera.x = vw >= TW.W
      ? -(vw - TW.W) / 2
      : Math.max(0, Math.min(TW.W - vw, state.player.x - vw / 2));
    state.camera.y = vh >= TW.H
      ? -(vh - TW.H) / 2
      : Math.max(0, Math.min(TW.H - vh, state.player.y - vh / 2));
  }

  function walkOpenWorldTo(wx, wy, pendingSpot) {
    if (!window.TrailWorld || state.trail.bannerActive || state.actionCutscene) return;
    const TW = window.TrailWorld;
    const tr = state.trail;
    const x = Math.max(110, Math.min(TW.W - 110, wx));
    const y = Math.max(120, Math.min(TW.H - 110, wy));
    state.worldPose = null;
    state.emote = null;
    tr.pendingSit = null;
    tr.route = state.trailCar.driving ? [{x, y}] : computeWalkPath(state.player.x, state.player.y, x, y);
    const first = tr.route.shift();
    tr.targetX = first?.x ?? null;
    tr.targetY = first?.y ?? null;
    tr.pendingSpot = first ? pendingSpot || null : null;
  }

  function walkTrailTo(targetS, pendingSpot) {
    if (pendingSpot && typeof pendingSpot.doorX === "number" && typeof pendingSpot.doorY === "number") {
      walkOpenWorldTo(pendingSpot.doorX, pendingSpot.doorY, pendingSpot);
    }
  }

  function hideChapterBanner() {
    if (state.trail.bannerTimer) {
      clearTimeout(state.trail.bannerTimer);
      state.trail.bannerTimer = null;
    }
    state.trail.bannerActive = false;
    const el = $("chapter-banner");
    if (el) {
      el.classList.add("hidden");
      el.classList.remove("is-passing");
    }
  }

  // Лёгкая анимация «ГЛАВА N» при пересечении границы месяца - игра НЕ останавливается!
  function flashChapterBanner(monthIdx) {
    const el = $("chapter-banner");
    if (!el) return;
    if (state.trail.bannerTimer) {
      clearTimeout(state.trail.bannerTimer);
      state.trail.bannerTimer = null;
    }
    const m = DATA.months[monthIdx] || { name: `МЕСЯЦ ${monthIdx + 1}` };
    if ($("chapter-banner-num")) $("chapter-banner-num").textContent = `ГЛАВА ${monthIdx + 1}`;
    if ($("chapter-banner-month")) $("chapter-banner-month").textContent = m.name;
    el.classList.remove("hidden", "is-passing");
    void el.offsetWidth;
    el.classList.add("is-passing");
    state.trail.bannerTimer = setTimeout(() => {
      el.classList.add("hidden");
      el.classList.remove("is-passing");
      state.trail.bannerTimer = null;
    }, 2250);
  }

  function openMonthAlbum(idx) {
    playSfx("click");
    state.currentMonthIdx = idx;
    const mems = (DATA.months[idx] && DATA.months[idx].memories) || [];
    state.cursorDay = mems.length ? mems[0].day : 1;
    saveLastMonth(idx);
    runSceneTransition(() => showScreen("calendar"));
  }

  function goToFinale() {
    // Открытый мир: финал доступен на Центральной площади или по кнопке в любой момент!
    playSfx("ach");
    runSceneTransition(() => showScreen("finale"));
  }

  // Пара сама подходит к лавочке (без телепорта) и садится
  function walkToBenchThenSit(kind, bx, by, dur) {
    walkOpenWorldTo(bx, by, null);
    state.trail.pendingSit = { kind, x: bx, y: by, dur };
  }

  function ensureTrailCar() {
    const TW = window.TrailWorld;
    const car = state.trailCar;
    if (typeof car.x !== "number" || typeof car.y !== "number") {
      car.x = (TW && TW.CAR_START && TW.CAR_START.x) || 2180;
      car.y = (TW && TW.CAR_START && TW.CAR_START.y) || 640;
      car.s = car.x;
      car.off = 0;
    }
    return car;
  }

  function trailCarPos() {
    const car = ensureTrailCar();
    return { x: car.x, y: car.y };
  }

  /* ==================== СЛЕДЫ БОТИНОК (снег / земля) И ШИН ==================== */
  function printKindFor(surface) {
    if (surface === "snow") return "snow";
    if (surface === "dirt") return "dirt";
    return null;
  }

  function addTrailFootprints(p, surface, dxw, dyw) {
    const kind = printKindFor(surface);
    if (!kind) return;
    state.trailPrints = state.trailPrints || [];
    const horiz = Math.abs(dxw) >= Math.abs(dyw);
    const flip = dxw < 0 || (!horiz && dyw < 0);
    const footSide = p.frame === 1 ? -1 : 1;
    const now = performance.now() / 1000;
    const life = kind === "snow" ? 14 : 8;
    // Два человека - два следа: Серёжа и Тая идут рядом
    const offs = horiz ? [[-6, -3], [6, 3]] : [[-12, 0], [12, 0]];
    offs.forEach(([ox, oy], i) => {
      const side = (i === 0 ? footSide : -footSide) * 3;
      state.trailPrints.push({
        x: Math.round((p.x + ox + (horiz ? 0 : side)) / 2) * 2,
        y: Math.round((p.y + 2 + oy + (horiz ? side : 0)) / 2) * 2,
        horiz,
        flip,
        kind,
        born: now,
        life,
      });
    });
    if (state.trailPrints.length > 220) state.trailPrints.splice(0, state.trailPrints.length - 220);
  }

  // ==================== КОЛЛИЗИИ С УЧЁТОМ ДЛИНЫ И ПОВОРОТА МАШИНЫ (OBB SAT) + САБСТЕППИНГ ====================
  const CAR_HALF_LEN = 62;
  const CAR_HALF_WID = 25;
  const CAR_FORESHORTEN_Y = 0.56;
  const CAR_CENTER_Y_OFF = -23; // (cx, cy - 23) — истинный геометрический центр базы 4 колёс Lamborghini во всех 8 ракурсах!

  function wrapAngle(a) {
    let r = a;
    while (r > Math.PI) r -= Math.PI * 2;
    while (r < -Math.PI) r += Math.PI * 2;
    return r;
  }

  function angleToDir8(ang, prevDir) {
    const raw = (ang / (Math.PI / 4));
    const nearest = Math.round(raw);
    if (prevDir != null) {
      const prevNorm = ((prevDir % 8) + 8) % 8;
      let diff = wrapAngle(ang - prevNorm * (Math.PI / 4));
      if (Math.abs(diff) < (Math.PI / 8) + 0.08) return prevNorm;
    }
    return ((nearest % 8) + 8) % 8;
  }

  function getCarObbCorners(cx, cy, angle) {
    const ca = Math.cos(angle || 0);
    const sa = Math.sin(angle || 0);
    const ox = cx;
    const oy = cy + CAR_CENTER_Y_OFF;
    const pts = [
      [CAR_HALF_LEN, -CAR_HALF_WID],
      [CAR_HALF_LEN, CAR_HALF_WID],
      [-CAR_HALF_LEN, CAR_HALF_WID],
      [-CAR_HALF_LEN, -CAR_HALF_WID],
    ];
    return pts.map(([u, v]) => ({
      x: ox + (u * ca - v * sa),
      y: oy + (u * sa + v * ca) * CAR_FORESHORTEN_Y,
    }));
  }

  function getCarSortY(cy, angle) {
    const corners = getCarObbCorners(0, cy, angle);
    return Math.max(cy + 1, corners[0].y, corners[1].y, corners[2].y, corners[3].y);
  }

  function getCarRearWheels(cx, cy, angle) {
    const ca = Math.cos(angle || 0);
    const sa = Math.sin(angle || 0);
    const ox = cx;
    const oy = cy + CAR_CENTER_Y_OFF;
    const uRear = -36;
    const vTrack = 15;
    return {
      left: {
        x: ox + (uRear * ca - (-vTrack) * sa),
        y: oy + (uRear * sa + (-vTrack) * ca) * CAR_FORESHORTEN_Y,
      },
      right: {
        x: ox + (uRear * ca - vTrack * sa),
        y: oy + (uRear * sa + vTrack * ca) * CAR_FORESHORTEN_Y,
      },
    };
  }

  // Точный SAT-тест 4-угольника OBB машины против AABB препятствия [b.x0, b.y0, b.x1, b.y1]
  // Возвращает null, если нет пересечения, либо вектор минимального выталкивания { dx, dy, overlap }!
  function obbVsAabbMtv(corners, b) {
    let minX = corners[0].x, maxX = corners[0].x;
    let minY = corners[0].y, maxY = corners[0].y;
    for (let i = 1; i < 4; i++) {
      if (corners[i].x < minX) minX = corners[i].x;
      if (corners[i].x > maxX) maxX = corners[i].x;
      if (corners[i].y < minY) minY = corners[i].y;
      if (corners[i].y > maxY) maxY = corners[i].y;
    }
    if (maxX <= b.x0 || minX >= b.x1 || maxY <= b.y0 || minY >= b.y1) return null;

    let bestOverlap = Infinity;
    let bestAx = 0;
    let bestAy = 0;
    const obbCx = (minX + maxX) * 0.5;
    const obbCy = (minY + maxY) * 0.5;
    const boxCx = (b.x0 + b.x1) * 0.5;
    const boxCy = (b.y0 + b.y1) * 0.5;

    const testAxis = (ax, ay) => {
      const len = Math.hypot(ax, ay);
      if (len < 1e-6) return true;
      const nx = ax / len;
      const ny = ay / len;
      let pMin = Infinity, pMax = -Infinity;
      for (let i = 0; i < 4; i++) {
        const pr = corners[i].x * nx + corners[i].y * ny;
        if (pr < pMin) pMin = pr;
        if (pr > pMax) pMax = pr;
      }
      const bCorners = [
        b.x0 * nx + b.y0 * ny,
        b.x1 * nx + b.y0 * ny,
        b.x1 * nx + b.y1 * ny,
        b.x0 * nx + b.y1 * ny,
      ];
      const qMin = Math.min(bCorners[0], bCorners[1], bCorners[2], bCorners[3]);
      const qMax = Math.max(bCorners[0], bCorners[1], bCorners[2], bCorners[3]);
      const overlap = Math.min(pMax, qMax) - Math.max(pMin, qMin);
      if (overlap <= 0) return false;
      if (overlap < bestOverlap) {
        bestOverlap = overlap;
        const sign = ((obbCx - boxCx) * nx + (obbCy - boxCy) * ny) >= 0 ? 1 : -1;
        bestAx = nx * sign;
        bestAy = ny * sign;
      }
      return true;
    };

    if (!testAxis(1, 0)) return null;
    if (!testAxis(0, 1)) return null;
    const e0x = corners[1].x - corners[0].x;
    const e0y = corners[1].y - corners[0].y;
    if (!testAxis(-e0y, e0x)) return null;
    const e1x = corners[2].x - corners[1].x;
    const e1y = corners[2].y - corners[1].y;
    if (!testAxis(-e1y, e1x)) return null;

    return { dx: bestAx * (bestOverlap + 0.15), dy: bestAy * (bestOverlap + 0.15), nx: bestAx, ny: bestAy, overlap: bestOverlap };
  }

  function carHitsAnyObstacle(cx, cy, angle) {
    const TW = window.TrailWorld;
    if (!TW || typeof TW.getObstacles !== "function") return false;
    const obs = TW.getObstacles();
    const corners = getCarObbCorners(cx, cy, angle);
    for (let i = 0; i < obs.length; i++) {
      if (obbVsAabbMtv(corners, obs[i])) return true;
    }
    return false;
  }

  // Сабстеппинг движения машины мелкими шагами (<= 3.5px за подшаг) с выталкиванием OBB SAT:
  // гарантирует 0% проскока сквозь стены, деревья, столбы и лавочки даже на полной скорости и в дрифте!
  function resolveCarSubstepped(candX, candY, candAng, oldX, oldY, oldAng) {
    const TW = window.TrailWorld;
    const minX = 110, maxX = (TW ? TW.W : 3840) - 110;
    const minY = 120, maxY = (TW ? TW.H : 2560) - 110;
    if (!TW || typeof TW.getObstacles !== "function") {
      return { x: Math.max(minX, Math.min(maxX, candX)), y: Math.max(minY, Math.min(maxY, candY)), angle: candAng, hit: false, hitNx: 0, hitNy: 0 };
    }
    const obs = TW.getObstacles();
    const dAng = wrapAngle(candAng - oldAng);
    const totalMove = Math.hypot(candX - oldX, candY - oldY) + Math.abs(dAng) * 45;
    const steps = Math.max(1, Math.min(24, Math.ceil(totalMove / 3.5)));

    let curX = oldX;
    let curY = oldY;
    let curA = oldAng;
    let anyHit = false;
    let hitNx = 0;
    let hitNy = 0;

    for (let s = 1; s <= steps; s++) {
      let nx = Math.max(minX, Math.min(maxX, curX + (candX - oldX) / steps));
      let ny = Math.max(minY, Math.min(maxY, curY + (candY - oldY) / steps));
      let na = wrapAngle(oldAng + (dAng * s) / steps);

      // До 4 итераций мягкого MTV-выталкивания для скольжения вдоль углов и стен
      for (let iter = 0; iter < 4; iter++) {
        const corners = getCarObbCorners(nx, ny, na);
        let collided = false;
        for (let i = 0; i < obs.length; i++) {
          const mtv = obbVsAabbMtv(corners, obs[i]);
          if (mtv) {
            nx = Math.max(minX, Math.min(maxX, nx + mtv.dx));
            ny = Math.max(minY, Math.min(maxY, ny + mtv.dy));
            anyHit = true;
            hitNx = mtv.nx;
            hitNy = mtv.ny;
            collided = true;
            break;
          }
        }
        if (!collided) break;
      }

      // Если после поворота вплотную к стене всё ещё пересекается — откатываем подшаг
      if (carHitsAnyObstacle(nx, ny, na)) {
        if (!carHitsAnyObstacle(nx, ny, curA)) {
          na = curA;
        } else if (!carHitsAnyObstacle(nx, curY, curA)) {
          ny = curY; na = curA;
        } else if (!carHitsAnyObstacle(curX, ny, curA)) {
          nx = curX; na = curA;
        } else {
          nx = curX; ny = curY; na = curA;
          break;
        }
      }
      curX = nx;
      curY = ny;
      curA = na;
    }

    return { x: curX, y: curY, angle: curA, hit: anyHit, hitNx, hitNy };
  }

  // Сабстеппинг пешей ходьбы (<= 3.5px) с проверкой всех препятствий И припаркованной машины!
  function footHitsObstacle(x, y, hw, hh, ignoreParkedCar) {
    const TW = window.TrailWorld;
    if (!TW || typeof TW.getObstacles !== "function") return false;
    const obs = TW.getObstacles();
    for (let i = 0; i < obs.length; i++) {
      const b = obs[i];
      if (x + hw > b.x0 && x - hw < b.x1 && y + hh > b.y0 && y - hh < b.y1) return true;
    }
    if (!ignoreParkedCar && state.trailCar && !state.trailCar.driving && !state.actionCutscene && typeof state.trailCar.x === "number") {
      const carAng = typeof state.trailCar.angle === "number" ? state.trailCar.angle : ((state.trailCar.dir8 || 0) * Math.PI) / 4;
      const carCorners = getCarObbCorners(state.trailCar.x, state.trailCar.y, carAng);
      const footBox = { x0: x - hw, y0: y - hh, x1: x + hw, y1: y + hh };
      if (obbVsAabbMtv(carCorners, footBox)) return true;
    }
    return false;
  }

  function resolveTrailObstacles(candX, candY, oldX, oldY, hw, hh, opts) {
    const TW = window.TrailWorld;
    if (!TW || typeof TW.getObstacles !== "function") return { x: candX, y: candY };
    const ignoreCar = Boolean(opts && opts.ignoreParkedCar);
    if (footHitsObstacle(oldX, oldY, hw, hh, ignoreCar)) {
      if (!footHitsObstacle(candX, candY, hw, hh, ignoreCar)) return { x: candX, y: candY };
    }
    const dist = Math.hypot(candX - oldX, candY - oldY);
    const steps = Math.max(1, Math.min(20, Math.ceil(dist / 3.5)));
    let curX = oldX;
    let curY = oldY;
    for (let s = 1; s <= steps; s++) {
      const nx = curX + (candX - oldX) / steps;
      const ny = curY + (candY - oldY) / steps;
      if (!footHitsObstacle(nx, ny, hw, hh, ignoreCar)) {
        curX = nx; curY = ny;
      } else if (!footHitsObstacle(nx, curY, hw, hh, ignoreCar)) {
        curX = nx;
      } else if (!footHitsObstacle(curX, ny, hw, hh, ignoreCar)) {
        curY = ny;
      } else {
        break;
      }
    }
    return { x: curX, y: curY };
  }

  function getCoupleWalkingAnchors(x, y, indoor) {
    const spacing = indoor ? 14 : (16 - 5 * smoothCover(trailRain.open));
    return { tX: x - spacing, tY: y + 2, sX: x + spacing, sY: y - 2 };
  }

  function getTrailCarTransferPlan(x, y, angle, dir, party, exiting) {
    const TW = window.TrailWorld;
    const S = window.PixelSprites;
    const doorLayoutFn = S && (S.getLamboDoorLayout || S.getAudiDoorLayout);
    if (!TW || !doorLayoutFn) return null;
    const snapX = Math.round(x / 2) * 2;
    const snapY = Math.round(y / 2) * 2;
    const drawDoors = doorLayoutFn(dir);
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const project = (u, v) => ({
      x: x + c * u - s * v,
      y: y + CAR_CENTER_Y_OFF + CAR_FORESHORTEN_Y * (s * u + c * v),
    });
    const corners = getCarObbCorners(x, y, angle);
    const obs = TW.getObstacles().filter((o) => o.x1 >= x - 240 && o.x0 <= x + 240 && o.y1 >= y - 190 && o.y0 <= y + 190);
    const validTransfer = (routes) => {
      const inWorld = (pt) => pt && Number.isFinite(pt.x + pt.y) &&
        pt.x >= 115 && pt.x <= TW.W - 115 && pt.y >= 125 && pt.y <= TW.H - 116;
      const throughWall = (a, b, wall) => {
        let start = 0, end = 1;
        const axis = (pos, delta, low, high) => {
          if (Math.abs(delta) < 1e-8) return pos > low && pos < high;
          const u = (low - pos) / delta, v = (high - pos) / delta;
          start = Math.max(start, Math.min(u, v));
          end = Math.min(end, Math.max(u, v));
          return start < end;
        };
        return axis(a.x, b.x - a.x, wall.x0 - 8, wall.x1 + 8) &&
               axis(a.y, b.y - a.y, wall.y0 - 6, wall.y1 + 6);
      };
      return routes.every((points) => points?.length >= 2 && points.every(inWorld) &&
        points.slice(1).every((b, i) => !obs.some((wall) => throughWall(points[i], b, wall))));
    };
    const safeFoot = (pt) => {
      if (pt.x < 115 || pt.x > TW.W - 115 || pt.y < 125 || pt.y > TW.H - 116) return false;
      const foot = { x0: pt.x - 8, x1: pt.x + 8, y0: pt.y - 6, y1: pt.y + 6 };
      if (obs.some((b) => foot.x0 < b.x1 && foot.x1 > b.x0 && foot.y0 < b.y1 && foot.y1 > b.y0)) return false;
      return !obbVsAabbMtv(corners, foot);
    };
    const between = (a, b) => {
      const n = Math.max(1, Math.ceil(Math.hypot(a.x - b.x, a.y - b.y) / 6));
      for (let i = 0; i <= n; i++) {
        const f = i / n;
        if (!safeFoot({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f })) return false;
      }
      return true;
    };
    const pivots = [
      [-104, 0], [-96, -68], [-96, 68], [-47, -72], [-47, 72], [18, -72], [18, 72],
      [96, -68], [96, 68], [104, 0], [-120, -84], [-120, 84], [112, -84], [112, 84],
    ].map(([u, v]) => project(u, v)).filter(safeFoot);
    const path = (from, to) => {
      if (!from || !to) return null;
      const pts = [from, to, ...pivots];
      const cost = pts.map((_, i) => (i ? Infinity : 0));
      const previous = pts.map(() => -1);
      const done = new Set();
      for (;;) {
        let cur = -1;
        for (let i = 0; i < pts.length; i++) if (!done.has(i) && (cur < 0 || cost[i] < cost[cur])) cur = i;
        if (cur < 0 || !Number.isFinite(cost[cur]) || cur === 1) break;
        done.add(cur);
        for (let i = 1; i < pts.length; i++) {
          if (done.has(i) || i === cur) continue;
          const d = Math.hypot(pts[i].x - pts[cur].x, pts[i].y - pts[cur].y);
          if (cost[cur] + d < cost[i] && between(pts[cur], pts[i])) {
            previous[i] = cur;
            cost[i] = cost[cur] + d;
          }
        }
      }
      if (Number.isFinite(cost[1])) {
        const result = [];
        for (let i = 1; i >= 0; i = previous[i]) result.unshift(pts[i]);
        return { points: result, length: cost[1] };
      }
      const hood = project(102, 0);
      const trunk = project(-102, 0);
      const mid = Math.hypot(from.x - hood.x, from.y - hood.y) <= Math.hypot(from.x - trunk.x, from.y - trunk.y) ? hood : trunk;
      const lenFb = Math.hypot(mid.x - from.x, mid.y - from.y) + Math.hypot(to.x - mid.x, to.y - mid.y);
      return { points: [from, mid, to], length: Math.max(1, lenFb) };
    };
    const doorway = (slotKey) => {
      const d = drawDoors[slotKey];
      if (!d) return null;
      const sill = { x: snapX + d.x, y: snapY + d.y };
      for (const spread of [22, 30, 38, 46]) {
        const apron = { x: sill.x + d.ox * spread, y: sill.y + d.oy * spread };
        if (!safeFoot(apron)) continue;
        let blocked = false;
        for (let i = 0; i <= 8; i++) {
          const u = i / 8;
          const px = sill.x + (apron.x - sill.x) * u;
          const py = sill.y + (apron.y - sill.y) * u;
          if (obs.some((o) => px + 6 > o.x0 && px - 6 < o.x1 && py + 4 > o.y0 && py - 4 < o.y1)) {
            blocked = true;
            break;
          }
        }
        if (!blocked) return { sill, apron, far: d.far, ox: d.ox, oy: d.oy, fx: d.fx, fy: d.fy };
      }
      return { sill, apron: { x: sill.x + d.ox * 24, y: sill.y + d.oy * 24 }, far: d.far, ox: d.ox, oy: d.oy, fx: d.fx, fy: d.fy };
    };
    const sDoor = doorway("sergey") || doorway("misha");
    const tDoor = doorway("taya") || doorway("dasha");
    if (!sDoor || !tDoor) return null;
    const pickHoldSpot = (door) => {
      const candidates = [
        { x: door.apron.x + door.fx * 18 + door.ox * 6, y: door.apron.y + door.fy * 18 + door.oy * 6 },
        { x: door.apron.x - door.fx * 18 + door.ox * 6, y: door.apron.y - door.fy * 18 + door.oy * 6 },
        { x: door.apron.x + door.ox * 14, y: door.apron.y + door.oy * 14 },
      ];
      for (const pt of candidates) if (safeFoot(pt)) return pt;
      return candidates[0];
    };
    const sHold = pickHoldSpot(tDoor);
    const findExitStand = () => {
      const rawCandidates = [
        { x: tDoor.apron.x + tDoor.ox * 14, y: tDoor.apron.y + tDoor.oy * 14 },
        { x: tDoor.apron.x + tDoor.ox * 22, y: tDoor.apron.y + tDoor.oy * 22 },
        project(14, 82), project(14, -82), project(-49, 77), project(-49, -77),
        project(-96, 0), project(96, 0), project(-99, 27), project(-99, -27),
      ];
      for (const st of rawCandidates) {
        if (!safeFoot(st)) continue;
        const a = getCoupleWalkingAnchors(st.x, st.y, false);
        if (safeFoot({ x: a.sX, y: a.sY }) && safeFoot({ x: a.tX, y: a.tY })) return st;
      }
      return { x: tDoor.apron.x, y: tDoor.apron.y };
    };
    const stand = exiting ? findExitStand() : party;
    const aStand = getCoupleWalkingAnchors(stand.x, stand.y, false);
    const sStand = { x: aStand.sX, y: aStand.sY };
    const tStand = { x: aStand.tX, y: aStand.tY };
    const walkSpeed = 165;
    const openDur = 0.22;
    const stepDur = 0.44;
    const closeDur = 0.20;

    if (!exiting) {
      const tToDoor = path(tStand, tDoor.apron);
      const sToPass = path(sStand, sHold);
      const sAround = path(sHold, sDoor.apron);
      if (!validTransfer([tToDoor?.points, sToPass?.points, sAround?.points,
        [sDoor.sill, sDoor.apron], [tDoor.sill, tDoor.apron]])) return null;
      const walkToPassT = Math.max(0.32, Math.max(tToDoor.length, sToPass.length) / walkSpeed);
      const tOpenStart = walkToPassT;
      const tStepStart = tOpenStart + openDur;
      const tStepEnd = tStepStart + stepDur;
      const tCloseEnd = tStepEnd + closeDur;
      const sWalkAroundStart = tCloseEnd + 0.04;
      const sWalkAroundDur = Math.max(0.36, sAround.length / walkSpeed);
      const sOpenStart = sWalkAroundStart + sWalkAroundDur;
      const sStepStart = sOpenStart + openDur;
      const sStepEnd = sStepStart + stepDur;
      const sCloseEnd = sStepEnd + closeDur;
      return {
        exiting: false, stand, tDoor, sDoor, sHold, tToDoor, sToPass, sAround,
        t: { tOpenStart, tStepStart, tStepEnd, tCloseEnd, sWalkAroundStart, sOpenStart, sStepStart, sStepEnd, sCloseEnd },
        duration: sCloseEnd + 0.14,
      };
    } else {
      const sAround = path(sDoor.apron, sHold);
      const tToStand = path(tDoor.apron, tStand);
      const sToStand = path(sHold, sStand);
      if (!validTransfer([sAround?.points, tToStand?.points, sToStand?.points,
        [sDoor.sill, sDoor.apron], [tDoor.sill, tDoor.apron]])) return null;
      const sOpenStart = 0.08;
      const sStepStart = sOpenStart + openDur;
      const sStepEnd = sStepStart + stepDur;
      const sCloseEnd = sStepEnd + closeDur;
      const sWalkAroundStart = sCloseEnd + 0.04;
      const sWalkAroundDur = Math.max(0.36, sAround.length / walkSpeed);
      const tOpenStart = sWalkAroundStart + sWalkAroundDur;
      const tStepStart = tOpenStart + openDur;
      const tStepEnd = tStepStart + stepDur;
      const tCloseEnd = tStepEnd + closeDur;
      const walkOutStart = tCloseEnd + 0.02;
      const walkOutDur = Math.max(0.26, Math.max(tToStand.length, sToStand.length) / walkSpeed);
      return {
        exiting: true, stand, tDoor, sDoor, sHold, sAround, tToStand, sToStand,
        t: { sOpenStart, sStepStart, sStepEnd, sCloseEnd, sWalkAroundStart, tOpenStart, tStepStart, tStepEnd, tCloseEnd, walkOutStart, walkOutEnd: walkOutStart + walkOutDur },
        duration: walkOutStart + walkOutDur + 0.14,
      };
    }
  }

  function getTrailCarTransferFrame(ac) {
    const info = ac.transfer;
    const ease = (u) => u * u * (3 - 2 * u);
    const sat = (u) => Math.max(0, Math.min(1, u));
    const t = Math.max(0, ac.t - (ac.pullDur || 0));
    const T = info.t;
    const result = {
      kind: ac.kind,
      t,
      doors: { sergey: 0, taya: 0, misha: 0, dasha: 0 },
      occupants: { sergey: false, taya: false, misha: false, dasha: false },
      poses: {},
    };
    const walkRoute = (route, ratio) => {
      if (!route || !route.points || !route.points.length) return { x: info.stand.x, y: info.stand.y, dir: "down" };
      let left = sat(ratio) * Math.max(0, route.length || 0);
      const pts = route.points;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i], dx = b.x - a.x, dy = b.y - a.y;
        const len = Math.hypot(dx, dy);
        if (left <= len || i === pts.length - 1) {
          const f = len > 0.001 ? sat(left / len) : 1;
          return { x: a.x + dx * f, y: a.y + dy * f, dir: len > 0.5 ? vecToDir8Name(dx, dy) : "down" };
        }
        left -= len;
      }
      const last = pts[pts.length - 1];
      return { x: last.x, y: last.y, dir: "down" };
    };
    const doorOpenAmount = (openStart, closeEnd) => {
      if (t <= openStart || t >= closeEnd) return 0;
      return ease(Math.min(sat((t - openStart) / 0.20), sat((closeEnd - t) / 0.20)));
    };

    if (!info.exiting) {
      const tDoorAmt = doorOpenAmount(T.tOpenStart, T.tCloseEnd);
      const sDoorAmt = doorOpenAmount(T.sOpenStart, T.sCloseEnd);
      result.doors.taya = result.doors.dasha = tDoorAmt;
      result.doors.sergey = result.doors.misha = sDoorAmt;
      result.occupants.taya = result.occupants.dasha = t >= T.tStepEnd;
      result.occupants.sergey = result.occupants.misha = t >= T.sStepEnd;

      if (t < T.tOpenStart) {
        const p = walkRoute(info.tToDoor, t / Math.max(0.01, T.tOpenStart));
        result.poses.taya = { ...p, phase: "walk", draw: true, tuck: 0, far: info.tDoor.far };
      } else if (t < T.tStepStart) {
        const dFace = vecToDir8Name(info.tDoor.sill.x - info.tDoor.apron.x, info.tDoor.sill.y - info.tDoor.apron.y);
        result.poses.taya = { x: info.tDoor.apron.x, y: info.tDoor.apron.y, dir: dFace, phase: "wait", draw: true, tuck: 0, far: info.tDoor.far };
      } else if (t < T.tStepEnd) {
        const k = ease(sat((t - T.tStepStart) / Math.max(0.01, T.tStepEnd - T.tStepStart)));
        const dFace = vecToDir8Name(info.tDoor.sill.x - info.tDoor.apron.x, info.tDoor.sill.y - info.tDoor.apron.y);
        result.poses.taya = {
          x: info.tDoor.apron.x + (info.tDoor.sill.x - info.tDoor.apron.x) * k,
          y: info.tDoor.apron.y + (info.tDoor.sill.y - info.tDoor.apron.y) * k,
          dir: dFace, phase: "door", draw: true, tuck: k * 0.55, far: info.tDoor.far,
        };
      } else {
        result.poses.taya = { x: info.tDoor.sill.x, y: info.tDoor.sill.y, dir: "down", phase: "seat", draw: false, tuck: 0, far: info.tDoor.far };
      }

      if (t < T.tOpenStart) {
        const p = walkRoute(info.sToPass, t / Math.max(0.01, T.tOpenStart));
        result.poses.sergey = { ...p, phase: "walk", draw: true, tuck: 0, far: info.tDoor.far };
      } else if (t < T.sWalkAroundStart) {
        const mFace = vecToDir8Name(info.tDoor.sill.x - info.sHold.x, info.tDoor.sill.y - info.sHold.y);
        result.poses.sergey = { x: info.sHold.x, y: info.sHold.y, dir: mFace, phase: "wait", draw: true, tuck: 0, far: info.tDoor.far };
      } else if (t < T.sOpenStart) {
        const p = walkRoute(info.sAround, (t - T.sWalkAroundStart) / Math.max(0.01, T.sOpenStart - T.sWalkAroundStart));
        result.poses.sergey = { ...p, phase: "walk", draw: true, tuck: 0, far: false };
      } else if (t < T.sStepStart) {
        const mFace = vecToDir8Name(info.sDoor.sill.x - info.sDoor.apron.x, info.sDoor.sill.y - info.sDoor.apron.y);
        result.poses.sergey = { x: info.sDoor.apron.x, y: info.sDoor.apron.y, dir: mFace, phase: "wait", draw: true, tuck: 0, far: info.sDoor.far };
      } else if (t < T.sStepEnd) {
        const k = ease(sat((t - T.sStepStart) / Math.max(0.01, T.sStepEnd - T.sStepStart)));
        const mFace = vecToDir8Name(info.sDoor.sill.x - info.sDoor.apron.x, info.sDoor.sill.y - info.sDoor.apron.y);
        result.poses.sergey = {
          x: info.sDoor.apron.x + (info.sDoor.sill.x - info.sDoor.apron.x) * k,
          y: info.sDoor.apron.y + (info.sDoor.sill.y - info.sDoor.apron.y) * k,
          dir: mFace, phase: "door", draw: true, tuck: k * 0.55, far: info.sDoor.far,
        };
      } else {
        result.poses.sergey = { x: info.sDoor.sill.x, y: info.sDoor.sill.y, dir: "down", phase: "seat", draw: false, tuck: 0, far: info.sDoor.far };
      }
    } else {
      const sDoorAmt = doorOpenAmount(T.sOpenStart, T.sCloseEnd);
      const tDoorAmt = doorOpenAmount(T.tOpenStart, T.tCloseEnd);
      result.doors.sergey = result.doors.misha = sDoorAmt;
      result.doors.taya = result.doors.dasha = tDoorAmt;
      result.occupants.sergey = result.occupants.misha = t < T.sStepStart;
      result.occupants.taya = result.occupants.dasha = t < T.tStepStart;

      if (t < T.sStepStart) {
        result.poses.sergey = { x: info.sDoor.sill.x, y: info.sDoor.sill.y, dir: "down", phase: "seat", draw: false, tuck: 0, far: info.sDoor.far };
      } else if (t < T.sStepEnd) {
        const k = ease(sat((t - T.sStepStart) / Math.max(0.01, T.sStepEnd - T.sStepStart)));
        const mFace = vecToDir8Name(info.sDoor.apron.x - info.sDoor.sill.x, info.sDoor.apron.y - info.sDoor.sill.y);
        result.poses.sergey = {
          x: info.sDoor.sill.x + (info.sDoor.apron.x - info.sDoor.sill.x) * k,
          y: info.sDoor.sill.y + (info.sDoor.apron.y - info.sDoor.sill.y) * k,
          dir: mFace, phase: "door", draw: true, tuck: (1 - k) * 0.55, far: info.sDoor.far,
        };
      } else if (t < T.sWalkAroundStart) {
        const mFace = vecToDir8Name(info.sDoor.sill.x - info.sDoor.apron.x, info.sDoor.sill.y - info.sDoor.apron.y);
        result.poses.sergey = { x: info.sDoor.apron.x, y: info.sDoor.apron.y, dir: mFace, phase: "wait", draw: true, tuck: 0, far: info.sDoor.far };
      } else if (t < T.tOpenStart) {
        const p = walkRoute(info.sAround, (t - T.sWalkAroundStart) / Math.max(0.01, T.tOpenStart - T.sWalkAroundStart));
        result.poses.sergey = { ...p, phase: "walk", draw: true, tuck: 0, far: false };
      } else if (t < T.walkOutStart) {
        const mFace = vecToDir8Name(info.tDoor.sill.x - info.sHold.x, info.tDoor.sill.y - info.sHold.y);
        result.poses.sergey = { x: info.sHold.x, y: info.sHold.y, dir: mFace, phase: "wait", draw: true, tuck: 0, far: info.tDoor.far };
      } else {
        const r = sat((t - T.walkOutStart) / Math.max(0.01, T.walkOutEnd - T.walkOutStart));
        const p = walkRoute(info.sToStand, r);
        result.poses.sergey = { ...p, dir: r >= 0.98 ? "down" : p.dir, phase: r < 0.98 ? "walk" : "wait", draw: true, tuck: 0, far: false };
      }

      if (t < T.tStepStart) {
        result.poses.taya = { x: info.tDoor.sill.x, y: info.tDoor.sill.y, dir: "down", phase: "seat", draw: false, tuck: 0, far: info.tDoor.far };
      } else if (t < T.tStepEnd) {
        const k = ease(sat((t - T.tStepStart) / Math.max(0.01, T.tStepEnd - T.tStepStart)));
        const dFace = vecToDir8Name(info.tDoor.apron.x - info.tDoor.sill.x, info.tDoor.apron.y - info.tDoor.sill.y);
        result.poses.taya = {
          x: info.tDoor.sill.x + (info.tDoor.apron.x - info.tDoor.sill.x) * k,
          y: info.tDoor.sill.y + (info.tDoor.apron.y - info.tDoor.sill.y) * k,
          dir: dFace, phase: "door", draw: true, tuck: (1 - k) * 0.55, far: info.tDoor.far,
        };
      } else if (t < T.walkOutStart) {
        const dFace = vecToDir8Name(info.sHold.x - info.tDoor.apron.x, info.sHold.y - info.tDoor.apron.y);
        result.poses.taya = { x: info.tDoor.apron.x, y: info.tDoor.apron.y, dir: dFace, phase: "wait", draw: true, tuck: 0, far: info.tDoor.far };
      } else {
        const r = sat((t - T.walkOutStart) / Math.max(0.01, T.walkOutEnd - T.walkOutStart));
        const p = walkRoute(info.tToStand, r);
        result.poses.taya = { ...p, dir: r >= 0.98 ? "down" : p.dir, phase: r < 0.98 ? "walk" : "wait", draw: true, tuck: 0, far: false };
      }
    }
    return result;
  }

  function playTrailCarTransferSfx(ac) {
    if (!ac.audioDone) ac.audioDone = new Set();
    const t = Math.max(0, ac.t - (ac.pullDur || 0));
    const T = ac.transfer.t;
    const cue = (id, when, key, legacy) => {
      if (t < when || ac.audioDone.has(id)) return;
      ac.audioDone.add(id);
      if (Sfx.transport) Sfx.transport(key);
      else if (legacy) Sfx.foley(legacy, 0.13);
    };
    if (!ac.transfer.exiting) {
      cue("tOpen", T.tOpenStart, "car_door_open", "clink");
      if (t >= T.tOpenStart && !ac.audioDone.has("tSpark")) {
        ac.audioDone.add("tSpark");
        setSpeech("Прошу в нашу Lamborghini, Тая — пристёгивайся!", 2.4, "sergey", "love");
        state.mapSparks.push({ x: ac.carX, y: ac.carY - 34, vx: 0, vy: -22, col: "#ff4d6d", life: 0.9, heart: true, gravity: 10 });
      }
      cue("tClose", T.tStepEnd, "car_door_close", "punch");
      cue("tBelt", T.tStepEnd + 0.08, "car_belt");
      cue("sOpen", T.sOpenStart, "car_door_open", "clink");
      cue("sClose", T.sStepEnd, "car_door_close", "punch");
      cue("sBelt", T.sStepEnd + 0.08, "car_belt");
    } else {
      cue("sOpen", T.sOpenStart, "car_door_open", "clink");
      cue("sClose", T.sStepEnd, "car_door_close", "punch");
      cue("tOpen", T.tOpenStart, "car_door_open", "clink");
      if (t >= T.tOpenStart && !ac.audioDone.has("tHand")) {
        ac.audioDone.add("tHand");
        setSpeech("Осторожно, подай руку", 2.4, "sergey", "love");
      }
      cue("tClose", T.tStepEnd, "car_door_close", "punch");
    }
  }

  function pickCarExitSpot(carX, carY, sideDir) {
    const TW = window.TrailWorld;
    const minX = 115, maxX = (TW ? TW.W : 3840) - 115;
    const minY = 125, maxY = (TW ? TW.H : 2560) - 115;
    // Для леворульной машины при взгляде влево (sideDir === 4) пассажирская сторона Таи — сверху (cy - 48)
    const candidates = sideDir === 4
      ? [[0, -48], [-76, 12], [0, 38], [76, 12], [-56, -42], [-56, 36], [56, 36], [0, -64], [0, 54]]
      : [[0, 38], [0, -48], [-76, 12], [76, 12], [-56, 36], [56, 36], [0, 54], [0, -64]];
    for (let i = 0; i < candidates.length; i++) {
      const tx = Math.max(minX, Math.min(maxX, carX + candidates[i][0]));
      const ty = Math.max(minY, Math.min(maxY, carY + candidates[i][1]));
      if (!footHitsObstacle(tx, ty, 13, 8, false)) return { x: tx, y: ty };
    }
    return null;
  }

  function pickSafeCarParkSpot(wantX, wantY, angle) {
    const TW = window.TrailWorld;
    const minX = 135, maxX = (TW ? TW.W : 3840) - 135;
    const minY = 140, maxY = (TW ? TW.H : 2560) - 135;
    const cx0 = Math.max(minX, Math.min(maxX, wantX));
    const cy0 = Math.max(minY, Math.min(maxY, wantY));
    if (!carHitsAnyObstacle(cx0, cy0, angle)) return { x: cx0, y: cy0 };
    const radii = [32, 60, 92, 128, 168];
    const dirs = [[0, 1], [0, -1], [1, 0], [-1, 0], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]];
    for (let r = 0; r < radii.length; r++) {
      for (let d = 0; d < dirs.length; d++) {
        const tx = Math.max(minX, Math.min(maxX, Math.round(cx0 + dirs[d][0] * radii[r])));
        const ty = Math.max(minY, Math.min(maxY, Math.round(cy0 + dirs[d][1] * radii[r])));
        if (!carHitsAnyObstacle(tx, ty, angle)) return { x: tx, y: ty };
      }
    }
    return null;
  }

  // ==================== ДВОЙНЫЕ СЛЕДЫ ЗАДНИХ КОЛЁС (5–8 СЕК) И ЛЁГКАЯ ПЫЛЬ/СНЕГ ====================
  function classifyTireSurface(x, y) {
    const TW = window.TrailWorld;
    if (!TW) return "road";
    const season = TW.seasonAt(x, y);
    const rt = typeof TW.roadTypeAt === "function" ? TW.roadTypeAt(x, y) : null;
    if (rt === "blvd" || rt === "blvd_curb" || rt === "plaza") return "road";
    if (rt) return season === "winter" ? "road_winter" : "dirt";
    if (season === "winter") return "snow";
    if (season === "autumn") return "grass_autumn";
    return "grass";
  }

  function recordRearTireTracks(cx, cy, angle, speed, driftAmt, braking, forceBreak) {
    const car = state.trailCar;
    if (forceBreak || speed < 10) {
      car.lastRearL = null;
      car.lastRearR = null;
      return;
    }
    const wheels = getCarRearWheels(cx, cy, angle);
    const surf = classifyTireSurface(cx, cy);
    const heavy = driftAmt > 0.16 || Boolean(braking);
    // На асфальте/брусчатке следы остаются в дрифте и на торможении, а на снегу, траве и грунте — всегда по реальной колее!
    const shouldLeave = heavy || surf === "snow" || surf === "grass" || surf === "grass_autumn" || surf === "dirt";
    if (!shouldLeave) {
      car.lastRearL = wheels.left;
      car.lastRearR = wheels.right;
      return;
    }
    if (!car.lastRearL || !car.lastRearR) {
      car.lastRearL = wheels.left;
      car.lastRearR = wheels.right;
      return;
    }
    const dL = Math.hypot(wheels.left.x - car.lastRearL.x, wheels.left.y - car.lastRearL.y);
    const dR = Math.hypot(wheels.right.x - car.lastRearR.x, wheels.right.y - car.lastRearR.y);
    if (Math.max(dL, dR) < 3.0) return;
    if (Math.max(dL, dR) > 64) {
      car.lastRearL = wheels.left;
      car.lastRearR = wheels.right;
      return;
    }
    const now = performance.now() / 1000;
    state.tireTracks = state.tireTracks || [];
    state.tireTracks.push({
      lx0: car.lastRearL.x, ly0: car.lastRearL.y,
      lx1: wheels.left.x,   ly1: wheels.left.y,
      rx0: car.lastRearR.x, ry0: car.lastRearR.y,
      rx1: wheels.right.x,  ry1: wheels.right.y,
      surf,
      heavy,
      intensity: Math.min(1, heavy ? (0.62 + driftAmt * 0.38) : 0.42),
      born: now,
      life: heavy ? 7.0 : 5.8, // плавно исчезают за 5.8–7.0 секунд!
    });
    if (state.tireTracks.length > 520) {
      state.tireTracks.splice(0, state.tireTracks.length - 520);
    }
    car.lastRearL = wheels.left;
    car.lastRearR = wheels.right;
  }

  function drawPixelTrackLine(ctx, x0, y0, x1, y1, widthPx) {
    const dist = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(1, Math.ceil(dist / 2));
    for (let s = 0; s <= steps; s++) {
      const k = s / steps;
      const px = Math.round((x0 + (x1 - x0) * k) / 2) * 2;
      const py = Math.round((y0 + (y1 - y0) * k) / 2) * 2;
      ctx.fillRect(px - (widthPx >= 4 ? 2 : 0), py, widthPx, 2);
    }
  }

  function drawAllTireTracks(ctx) {
    const list = state.tireTracks;
    if (!list || !list.length) return;
    const now = performance.now() / 1000;
    for (let i = list.length - 1; i >= 0; i--) {
      const tr = list[i];
      const age = now - tr.born;
      if (age >= tr.life) {
        list.splice(i, 1);
        continue;
      }
      const fade = Math.max(0, 1 - age / tr.life);
      const a = Math.min(1, fade * 1.18) * tr.intensity;
      if (a <= 0.02) continue;

      let col;
      let rimCol = null;
      if (tr.surf === "snow") {
        col = `rgba(76, 102, 146, ${(0.64 * a).toFixed(3)})`;
        rimCol = `rgba(244, 250, 255, ${(0.36 * a).toFixed(3)})`;
      } else if (tr.surf === "grass") {
        col = `rgba(24, 52, 16, ${(0.62 * a).toFixed(3)})`;
      } else if (tr.surf === "grass_autumn") {
        col = `rgba(68, 42, 18, ${(0.60 * a).toFixed(3)})`;
      } else if (tr.surf === "dirt") {
        col = `rgba(62, 38, 18, ${(0.62 * a).toFixed(3)})`;
      } else {
        // Асфальт и брусчатка: тёмные прорезиненные полосы протектора
        col = `rgba(20, 22, 28, ${(0.68 * a).toFixed(3)})`;
      }
      const w = tr.heavy ? 4 : 2;
      if (rimCol) {
        ctx.fillStyle = rimCol;
        drawPixelTrackLine(ctx, tr.lx0, tr.ly0 + 2, tr.lx1, tr.ly1 + 2, 2);
        drawPixelTrackLine(ctx, tr.rx0, tr.ry0 + 2, tr.rx1, tr.ry1 + 2, 2);
      }
      ctx.fillStyle = col;
      drawPixelTrackLine(ctx, tr.lx0, tr.ly0, tr.lx1, tr.ly1, w);
      drawPixelTrackLine(ctx, tr.rx0, tr.ry0, tr.rx1, tr.ry1, w);
    }
  }

  function spawnCarPuffs(x, y, angle, speed, season, dt, carObj) {
    const ang = typeof angle === "number" ? angle : 0;
    const driftAmt = carObj.driftAmount || 0;
    if (speed < 45 && driftAmt < 0.1) return;
    carObj.exhaustT = (carObj.exhaustT || 0) + dt;
    const interval = driftAmt > 0.22 ? 0.068 : 0.16;
    if (carObj.exhaustT < interval) return;
    carObj.exhaustT = 0;

    const wheels = getCarRearWheels(x, y, ang);
    const surf = classifyTireSurface(x, y);
    const bx = -Math.cos(ang);
    const by = -Math.sin(ang);

    // Сдержанная лёгкая пыль или снежная крошка из-под задних колёс (без перегруза!)
    if (driftAmt > 0.18 || (speed > 155 && (surf === "snow" || surf === "dirt" || surf === "grass" || surf === "grass_autumn"))) {
      let pCol;
      if (surf === "snow" || season === "winter") {
        pCol = Math.random() > 0.4 ? "rgba(242, 249, 255, 0.78)" : "rgba(196, 218, 246, 0.66)";
      } else if (surf === "grass") {
        pCol = Math.random() > 0.5 ? "rgba(92, 148, 56, 0.62)" : "rgba(156, 134, 96, 0.52)";
      } else if (surf === "grass_autumn") {
        pCol = Math.random() > 0.5 ? "rgba(198, 124, 42, 0.64)" : "rgba(156, 118, 78, 0.52)";
      } else {
        pCol = Math.random() > 0.4 ? "rgba(210, 204, 194, 0.56)" : "rgba(176, 170, 162, 0.46)";
      }
      const pts = driftAmt > 0.22 ? [wheels.left, wheels.right] : [Math.random() > 0.5 ? wheels.left : wheels.right];
      pts.forEach((w) => {
        state.mapSparks.push({
          x: w.x + (Math.random() - 0.5) * 3,
          y: w.y + (Math.random() - 0.5) * 2,
          vx: bx * (18 + speed * 0.07) + (Math.random() - 0.5) * 16,
          vy: by * (10 + speed * 0.05) - 8 - Math.random() * 10,
          col: pCol,
          life: 0.26 + Math.random() * 0.14,
          gravity: 12,
          size: driftAmt > 0.35 ? 4 : 2,
        });
      });
      if (state.mapSparks.length > 90) state.mapSparks.splice(0, state.mapSparks.length - 90);
    }
  }

  // Пиксельный отпечаток ботинка: подошва + каблук (по направлению шага)
  function drawBootPrint(ctx, x, y, horiz, flip, alpha, kind) {
    const a = Math.max(0, Math.min(1, alpha));
    if (a <= 0.02) return;
    let dark;
    let mid;
    if (kind === "snow" || kind === "tire_snow") {
      dark = `rgba(96, 116, 158, ${(0.55 * a).toFixed(3)})`;
      mid = `rgba(150, 170, 206, ${(0.6 * a).toFixed(3)})`;
    } else {
      dark = `rgba(64, 40, 24, ${(0.5 * a).toFixed(3)})`;
      mid = `rgba(96, 64, 40, ${(0.45 * a).toFixed(3)})`;
    }
    if (kind === "tire_snow" || kind === "tire_dirt") {
      ctx.fillStyle = dark;
      ctx.fillRect(x - 4, y - 2, 8, 4);
      ctx.fillStyle = mid;
      ctx.fillRect(x - 2, y - 2, 2, 4);
      return;
    }
    if (horiz) {
      const d = flip ? -1 : 1;
      // подошва впереди, каблук сзади
      ctx.fillStyle = dark;
      ctx.fillRect(x + (d > 0 ? 0 : -6), y - 2, 6, 4);
      ctx.fillRect(x + (d > 0 ? -6 : 2), y - 2, 4, 4);
      ctx.fillStyle = mid;
      ctx.fillRect(x + (d > 0 ? 2 : -4), y - 2, 2, 2);
    } else {
      const d = flip ? -1 : 1;
      ctx.fillStyle = dark;
      ctx.fillRect(x - 2, y + (d > 0 ? 0 : -6), 4, 6);
      ctx.fillRect(x - 2, y + (d > 0 ? -6 : 2), 4, 4);
      ctx.fillStyle = mid;
      ctx.fillRect(x - 2, y + (d > 0 ? 2 : -4), 2, 2);
    }
  }

  function makeTrailCarSpot() {
    const car = ensureTrailCar();
    const pos = car.driving ? { x: state.player.x, y: state.player.y } : trailCarPos();
    return {
      id: "trail-car",
      kind: "trail_car",
      label: car.driving ? "НАША LAMBORGHINI" : "LAMBORGHINI HURACAN",
      place: car.driving ? "Припарковаться и выйти вдвоём" : "Открыть Тае дверь и умчать в закат",
      actionText: car.driving ? "Выйти" : "Сесть",
      x: pos.x,
      y: pos.y,
      doorX: pos.x,
      doorY: pos.y + 18,
      s: car.s,
    };
  }

  function updateLawnButtonLabel() {
    const lbl = $("lawn-label");
    if (!lbl) return;
    const isWin = window.TrailWorld && window.TrailWorld.seasonAt(state.player.x, state.player.y) === "winter";
    if (!state.worldPose) {
      lbl.textContent = isWin ? "Ангелы" : "На травку";
    } else if (state.worldPose.kind === "snow_angels") {
      lbl.textContent = "Встать";
    } else if (state.worldPose.kind === "lawn_sit") {
      lbl.textContent = isWin ? "Ангелы" : "Поваляться";
    } else {
      lbl.textContent = "Встать";
    }
  }

  function pickClearLawnSpot(px, py) {
    const tw = window.TrailWorld;
    if (!tw) return { x: px, y: py };
    const obs = tw.getObstacles ? tw.getObstacles() : [];
    const dec = tw.getDecorItems ? tw.getDecorItems() : [];
    const isClear = (cx, cy, roadPad) => {
      if (cx < 90 || cy < 90 || cx > tw.W - 90 || cy > tw.H - 90) return false;
      if (roadPad >= 0 && tw.isRoadAt && tw.isRoadAt(cx, cy, roadPad)) return false;
      for (let i = 0; i < obs.length; i++) {
        const o = obs[i];
        if (cx + 46 > o.x0 && cx - 46 < o.x1 && cy + 72 > o.y0 && cy - 26 < o.y1) {
          return false;
        }
      }
      for (let i = 0; i < dec.length; i++) {
        const it = dec[i];
        if (Math.abs(cx - it.x) < 64 && it.y >= cy - 22 && it.y <= cy + 148) {
          return false;
        }
      }
      return true;
    };
    if (isClear(px, py, 38)) return { x: px, y: py };
    const radii = [36, 58, 82, 108, 134];
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]];
    const roadPads = [38, 0, -1];
    for (let pass = 0; pass < roadPads.length; pass++) {
      const rPad = roadPads[pass];
      if (pass > 0 && isClear(px, py, rPad)) return { x: px, y: py };
      for (let r = 0; r < radii.length; r++) {
        const rad = radii[r];
        for (let d = 0; d < dirs.length; d++) {
          const nx = Math.round(px + dirs[d][0] * rad);
          const ny = Math.round(py + dirs[d][1] * rad);
          if (isClear(nx, ny, rPad)) return { x: nx, y: ny };
        }
      }
    }
    return { x: px, y: py };
  }

  function toggleLawnPose() {
    if (state.screen !== "map" || state.interior || state.trailCar.driving || state.actionCutscene || state.dialogueSeq) return;
    clearInputs();
    state.emote = null;
    state.trail.targetX = null;
    state.trail.targetY = null;
    state.trail.pendingSpot = null;
    const season = window.TrailWorld ? window.TrailWorld.seasonAt(state.player.x, state.player.y) : "summer";
    const isWin = season === "winter";
    if (isWin) {
      if (!state.worldPose || state.worldPose.kind !== "snow_angels") {
        const clearPt = pickClearLawnSpot(state.player.x, state.player.y);
        state.player.x = clearPt.x;
        state.player.y = clearPt.y;
        state.trail.x = clearPt.x;
        state.trail.y = clearPt.y;
        if (!Array.isArray(state.story.snowAngels)) state.story.snowAngels = [];
        let imprint = state.story.snowAngels.find((a) => Math.hypot(a.x - clearPt.x, a.y - clearPt.y) < 34);
        if (!imprint) {
          const nextVar = (state.story.snowAngels.length + Math.floor(Math.random() * 2)) % 5;
          imprint = {
            x: Math.round(clearPt.x),
            y: Math.round(clearPt.y),
            progress: 0.22,
            variant: nextVar,
            mirror: state.story.snowAngels.length % 2,
          };
          state.story.snowAngels.push(imprint);
          if (state.story.snowAngels.length > 24) state.story.snowAngels.shift();
        }
        state.worldPose = {
          kind: "snow_angels",
          x: imprint.x,
          y: imprint.y,
          imprint,
          progress: imprint.progress,
          snowTimer: 0,
          t: 0,
        };
        saveStory();
        Sfx.foley("whoosh", 0.14);
        for (let k = 0; k < 16; k++) {
          const ang = (Math.PI * 2 * k) / 16;
          state.mapSparks.push({
            x: imprint.x + (Math.random() - 0.5) * 64,
            y: imprint.y + (Math.random() - 0.5) * 20,
            vx: Math.cos(ang) * (24 + Math.random() * 28),
            vy: -20 - Math.random() * 26,
            col: k % 3 === 0 ? "#ffffff" : (k % 3 === 1 ? "#dceeff" : "#b8d6f5"),
            size: k % 2 ? 4 : 2,
            life: 0.9 + Math.random() * 0.45,
            heart: k % 7 === 0,
            gravity: 34,
          });
        }
        setSpeech("Снежные ангелы! Машем руками и ногами — наши следы останутся на снегу", 4.5, "taya", "love");
      } else {
        if (state.worldPose.imprint) {
          state.worldPose.imprint.progress = Math.max(0.55, state.worldPose.imprint.progress || 1);
        }
        state.worldPose = null;
        saveStory();
        Sfx.foley("whoosh", 0.10);
        setSpeech("Встаём и любуемся нашими снежными ангелами!", 3.2, "sergey", "happy");
      }
      updateLawnButtonLabel();
      return;
    }

    if (!state.worldPose || (state.worldPose.kind !== "lawn_sit" && state.worldPose.kind !== "lawn_lie")) {
      const clearPt = pickClearLawnSpot(state.player.x, state.player.y);
      state.player.x = clearPt.x;
      state.player.y = clearPt.y;
      state.trail.x = clearPt.x;
      state.trail.y = clearPt.y;
      state.worldPose = { kind: "lawn_sit", x: clearPt.x, y: clearPt.y, t: 0 };
      Sfx.foley("whoosh", 0.13);
      setSpeech(
        "Расстелил плед прямо на лужайке! Нажми ещё раз — поваляемся и посмотрим на облака",
        4.2, "sergey", "love"
      );
    } else if (state.worldPose.kind === "lawn_sit") {
      state.worldPose = { kind: "lawn_lie", x: state.worldPose.x, y: state.worldPose.y, t: 0 };
      Sfx.foley("whoosh", 0.13);
      for (let k = 0; k < 10; k++) {
        state.mapSparks.push({
          x: state.player.x + (Math.random() - 0.5) * 56,
          y: state.player.y - 16,
          vx: (Math.random() - 0.5) * 28,
          vy: -18 - Math.random() * 22,
          col: k % 2 ? "#ff6b8b" : "#ffe066",
          life: 1.1,
          heart: k % 3 === 0,
          gravity: 16,
        });
      }
      setSpeech(
        "Валяемся вдвоём под южным небом… смотри, вон то облако похоже на сердечко над морем!",
        4.5, "taya", "love"
      );
    } else {
      state.worldPose = null;
      Sfx.foley("whoosh", 0.10);
      setSpeech("Давай руку, поднимаемся и идём гулять дальше", 2.8, "sergey", "happy");
    }
    updateLawnButtonLabel();
  }

  function activateWorldInteract(spot) {
    if (!spot) return;
    const p = state.player;
    const dist = Math.hypot(p.x - spot.doorX, p.y - spot.doorY);
    if (dist > 34) {
      walkOpenWorldTo(spot.doorX, spot.doorY, spot);
      return;
    }
    clearInputs();
    state.emote = null;
    const ik = spot.interactKind;
    if (ik === "bench" || ik === "log") {
      if (state.worldPose && state.worldPose.kind === "bench_sit" && Math.hypot(state.worldPose.x - spot.seatX, state.worldPose.y - spot.seatY) < 18) {
        state.worldPose.stage = ((state.worldPose.stage || 0) + 1) % 3;
        playSfx("click");
        for (let k = 0; k < 7; k++) {
          state.mapSparks.push({
            x: spot.seatX + (Math.random() - 0.5) * 26,
            y: spot.seatY - 36,
            vx: (Math.random() - 0.5) * 26,
            vy: -24 - Math.random() * 18,
            col: "#ff4d6d",
            life: 0.9,
            heart: true,
            gravity: 24,
          });
        }
        const lines = [
          ["taya", "Так хорошо сидеть с тобой в обнимку… никакие километры больше не разделят нас"],
          ["sergey", "Иди сюда, Тая, крепко обниму и поцелую!"],
          ["taya", "Можем сидеть так хоть до самого заката"],
        ];
        const ln = lines[state.worldPose.stage];
        setSpeech(ln[1], 3.4, ln[0], "love");
        return;
      }
      state.worldPose = { kind: "bench_sit", x: spot.seatX, y: spot.seatY, subKind: ik, stage: 0, t: 0 };
      Sfx.foley("whoosh", 0.11);
      setSpeech(
        ik === "log"
          ? "Присели у тёплого орлятского костра… слышишь прибой и сосны?"
          : "Присели отдохнуть вдвоём на лавочку (нажми E ещё раз - поцеловаться, стрелки - встать)",
        4.2, "taya", "love"
      );
      updateLawnButtonLabel();
    } else if (ik === "pergola" || ik === "playground") {
      state.worldPose = { kind: "swing_sit", x: spot.seatX, y: spot.seatY, subKind: ik, t: 0 };
      Sfx.foley("whoosh", 0.13);
      setSpeech("Качаемся вдвоём! Выше-выше!", 3.8, "taya", "love");
      updateLawnButtonLabel();
    } else if (ik === "gazebo") {
      state.worldPose = { kind: "gazebo_dance", x: spot.seatX, y: spot.seatY, t: 0 };
      playSfx("ach");
      setSpeech("Медленный танец вдвоём под тёплым фонариком беседки…", 4.2, "sergey", "love");
      updateLawnButtonLabel();
    } else if (ik === "fountain") {
      Sfx.foley("clink", 0.16);
      for (let k = 0; k < 18; k++) {
        const isCoin = k === 0;
        state.mapSparks.push({
          x: spot.x + (isCoin ? 0 : (Math.random() - 0.5) * 32),
          y: spot.y - (isCoin ? 6 : 8),
          vx: isCoin ? 0 : (Math.random() - 0.5) * 52,
          vy: isCoin ? -58 : (-32 - Math.random() * 36),
          col: isCoin ? "#ffe066" : (k % 2 ? "#7ce8ff" : "#ffffff"),
          life: 0.9,
          heart: k % 5 === 0,
          size: isCoin ? 6 : 4,
          gravity: 95,
        });
      }
      setSpeech("Бросили монетку на счастье! Пусть впереди у нас будут десятки новых путешествий", 4.2, "taya", "love");
    } else if (ik === "snowman") {
      Sfx.foley("whoosh", 0.15);
      for (let k = 0; k < 16; k++) {
        state.mapSparks.push({
          x: spot.x + (Math.random() - 0.5) * 34,
          y: spot.y - 18,
          vx: (Math.random() - 0.5) * 60,
          vy: -28 - Math.random() * 38,
          col: k % 3 === 0 ? "#9ad1ff" : "#ffffff",
          life: 0.85,
          size: 4,
          gravity: 85,
        });
      }
      setSpeech("Поправили снеговику шарфик на зимнем пути Йошкар-Ола — Иркутск!", 3.8, "sergey", "happy");
    } else if (ik === "flower_bed") {
      playSfx("click");
      state.carryingTreat = "bouquet";
      for (let k = 0; k < 12; k++) {
        state.mapSparks.push({
          x: spot.x + (Math.random() - 0.5) * 30,
          y: spot.y - 14,
          vx: (Math.random() - 0.5) * 36,
          vy: -22 - Math.random() * 26,
          col: k % 2 ? "#ff7aa2" : "#ffe066",
          life: 1.0,
          heart: k % 2 === 0,
          gravity: 25,
        });
      }
      setSpeech("Сорвал самый нежный весенний цветок для моей любимой Таи", 3.8, "sergey", "love");
    } else if (ik === "notice_board" || ik === "phone_booth" || ik === "campfire") {
      playSfx("click");
      const notes = [
        "Надпись на стенде «Орлёнка»: «1 ноября 2024 · д/л «Звёздный» — место, где встретились Серёжа и Тая!»",
        "Указатель маршрута: «Йошкар-Ола — Иркутск: 4 000 километров и +5 часов не помеха настоящей любви!»",
        "Памятка смены: «20 апреля — торжественный вынос знамени! Мечты сбываются, когда вы рядом»",
        "Открытка путешественников: «Орлёнок — Йошкар-Ола — Байкал — Москва — и на Lamborghini в закат!»",
      ];
      const msg = notes[state.noticeIdx % notes.length];
      state.noticeIdx++;
      setSpeech(msg, 4.4, "taya", "happy");
    } else if (ik === "doorbell") {
      Sfx.foley("clink", 0.14);
      const replies = [
        "Из приоткрытого окна доносится звук гитары и прибоя Чёрного моря!",
        "Соседи улыбаются: «Счастливого пути вам, Серёжа и Тая!»",
        "Тёплый вечерний свет и аромат свежесваренного кофе на набережной!",
      ];
      setSpeech(replies[(Math.round(spot.x + spot.y)) % replies.length], 3.8, "sergey", "happy");
    } else {
      playSfx("click");
      setSpeech(spot.place || spot.label || "Как же здорово путешествовать с тобой вдвоём!", 3.6, "taya", "love");
    }
  }

  function toggleTrailCar() {
    if (state.actionCutscene || state.interior || state.storyCutscene || state.dialogueSeq) return;
    const car = ensureTrailCar();
    const tr = state.trail;
    clearInputs();
    state.emote = null;
    state.worldPose = null;
    updateLawnButtonLabel();
    tr.targetX = null;
    tr.targetY = null;
    tr.pendingSpot = null;
    tr.pendingSit = null;

    if (!car.driving) {
      const p = state.player;
      const dist = Math.hypot(p.x - car.x, p.y - car.y);
      const needPullUp = dist > 150;
      const parkX = needPullUp
        ? Math.max(150, Math.min((window.TrailWorld ? window.TrailWorld.W : 3840) - 150, p.x + 14))
        : car.x;
      const parkY = needPullUp
        ? Math.max(150, Math.min((window.TrailWorld ? window.TrailWorld.H : 2560) - 150, p.y - 22))
        : car.y;
      const sideDir = (car.dir8 === 3 || car.dir8 === 4 || car.dir8 === 5) ? 4 : 0;
      const parkAngle = needPullUp ? (sideDir === 4 ? Math.PI : 0) : (car.angle || 0);
      const parkDir = needPullUp ? sideDir : ((car.dir8 || 0) % 8);
      const safePark = needPullUp ? pickSafeCarParkSpot(parkX, parkY, parkAngle) : { x: parkX, y: parkY };
      if (!safePark || carHitsAnyObstacle(safePark.x, safePark.y, parkAngle)) {
        setSpeech("Тут для Lamborghini тесновато. Давай выйдем на свободную дорогу!", 2.6, "sergey");
        return;
      }
      const transfer = getTrailCarTransferPlan(safePark.x, safePark.y, parkAngle, parkDir, p, false);
      if (!transfer) {
        setSpeech("Дверь загорожена. Подойдём с другой стороны?", 2.6, "sergey");
        return;
      }
      car.dir8 = parkDir;
      car.angle = parkAngle;
      car.facingLeft = parkDir >= 3 && parkDir <= 5;
      car.drifting = false;
      car.driftAmount = 0;
      car.lastRearL = null;
      car.lastRearR = null;
      const pullDur = needPullUp ? 0.48 : 0;
      state.actionCutscene = {
        kind: "car_board",
        t: 0,
        pullDur,
        dur: pullDur + transfer.duration,
        fromCarX: needPullUp ? (safePark.x - (sideDir === 4 ? -140 : 140)) : safePark.x,
        fromCarY: safePark.y,
        carX: safePark.x,
        carY: safePark.y,
        sideDir,
        transfer,
        startPX: p.x,
        startPY: p.y,
        openedPassSfx: false,
        closedPassSfx: false,
        openedDrvSfx: false,
      };
      if (needPullUp) playSfx("horn");
    } else {
      const heading = car.angle || 0;
      const dir = (car.dir8 || 0) % 8;
      const sideDir = (dir >= 3 && dir <= 5) ? 4 : 0;
      const { x, y } = state.player;
      if (carHitsAnyObstacle(x, y, heading)) {
        setSpeech("Для парковки мало места. Отъедем чуть дальше?", 2.6, "taya");
        return;
      }
      const transfer = getTrailCarTransferPlan(x, y, heading, dir, null, true);
      if (!transfer) {
        setSpeech("Дверь не открыть. Отъедем чуть дальше?", 2.6, "taya");
        return;
      }
      car.driving = false;
      car.x = x;
      car.y = y;
      car.vx = 0;
      car.vy = 0;
      car.brake = false;
      Sfx.stopEngine();
      car.facingLeft = dir >= 3 && dir <= 5;
      car.drifting = false;
      car.driftAmount = 0;
      car.lastRearL = null;
      car.lastRearR = null;
      state.input.drift = false;
      state.nearSpot = null;
      $("app").classList.remove("is-driving");
      $("btn-car-drift").classList.add("hidden");
      state.actionCutscene = {
        kind: "car_exit",
        t: 0,
        dur: transfer.duration,
        carX: car.x,
        carY: car.y,
        sideDir,
        transfer,
        endX: transfer.stand.x,
        endY: transfer.stand.y,
        openedSfx: false,
      };
    }
  }

  function showChapterBanner(monthIdx, onDone) {
    hideChapterBanner();
    const m = DATA.months[monthIdx] || { name: `МЕСЯЦ ${monthIdx + 1}` };
    const el = $("chapter-banner");
    if ($("chapter-banner-num")) $("chapter-banner-num").textContent = `ГЛАВА ${monthIdx + 1}`;
    if ($("chapter-banner-month")) $("chapter-banner-month").textContent = m.name;
    if (el) el.classList.remove("hidden");
    state.trail.bannerActive = true;
    state.trail.bannerTimer = setTimeout(() => {
      hideChapterBanner();
      if (onDone) onDone();
    }, 1280);
  }

  function getNextTrailTarget() {
    if (!window.TrailWorld) return { kind: "chest", monthIdx: 0 };
    const TW = window.TrailWorld;
    const chCount = getChapterCount();
    const ch = state.trail.chapter;
    const curChest = TW.getChestSpot(ch);
    const passedOrAtCur = curChest && (state.trail.s >= curChest.s - 34 || state.trail.opened.has(ch));
    const nextIdx = passedOrAtCur ? ch + 1 : ch;
    if (nextIdx >= chCount) {
      const gate = TW.spots.find((sp) => sp.kind === "finale");
      return { kind: "finale", spot: gate };
    }
    return { kind: "chest", monthIdx: nextIdx, spot: TW.getChestSpot(nextIdx) };
  }

  function getDistanceLettersList() {
    const TW = window.TrailWorld;
    const pts = TW && TW.storyPoints;
    if (!pts) return [];
    if (Array.isArray(pts.letters) && pts.letters.length) return pts.letters;
    if (Array.isArray(pts.flowers) && pts.flowers.length) return pts.flowers;
    return [];
  }

  /* ==================== ДНЕВНИК НАШЕЙ ИСТОРИИ (7 ХРОНОЛОГИЧЕСКИХ ГЛАВ) ==================== */
  function getOpenWorldQuests() {
    const TW = window.TrailWorld;
    const st = state.story;
    const spots = TW ? TW.spots : [];
    const findSpot = (landmark, fallbackId) => (
      spots.find((sp) => sp.landmark === landmark || sp.id === fallbackId) || null
    );
    const zvezdny = findSpot("zvezdny_camp", "b-zvezdny");
    const distance = findSpot("distance_ny", "b-distance");
    const yoshkar1 = findSpot("yoshkar_visit", "b-yoshkar1");
    const flagHall = findSpot("orlyonok_flag", "b-flag");
    const baikal = findSpot("irkutsk_baikal", "b-baikal");
    const moscow = findSpot("moscow_trip", "b-moscow");
    const yoshkar2 = findSpot("yoshkar_home", "b-yoshkar2");

    const letters = getDistanceLettersList();
    const totalLetters = letters.length || 3;
    const collectedLetters = letters.length
      ? letters.filter((l) => st.letters.includes(l.id)).length
      : Math.min(3, st.letters.length);
    const nextLetter = letters.find((l) => !st.letters.includes(l.id)) || null;
    const needMoreLetters = !st.distanceNy && letters.length > 0 && collectedLetters < letters.length;

    return [
      {
        id: "q-orlyonok-meet",
        stepNum: 1,
        label: "«Звёздный»",
        navLabel: "Орлёнок · «Звёздный»",
        tag: "1 ноя 2024",
        note: "Шаг 1 (1 ноя 2024): зайди в корпус «Звёздный» — день нашего знакомства в «Орлёнке»",
        done: Boolean(st.orlyonokMeet),
        x: zvezdny ? zvezdny.doorX : 540,
        y: zvezdny ? zvezdny.doorY : 580,
        spot: zvezdny,
      },
      {
        id: "q-distance-ny",
        stepNum: 2,
        label: needMoreLetters ? `Письма ${collectedLetters}/${totalLetters}` : "30 дек 2025",
        navLabel: needMoreLetters ? `Письмо ${collectedLetters + 1}/${totalLetters}` : "30 дек 2025 · Вместе",
        tag: "30 дек 2025",
        note: needMoreLetters
          ? `Шаг 2: собери ${totalLetters} тёплых сообщения на зимнем пути Йошкар-Ола — Иркутск (${collectedLetters}/${totalLetters})`
          : "Шаг 2 (30 дек 2025): зайди в предновогоднюю ночь, когда мы начали встречаться!",
        done: Boolean(st.distanceNy),
        x: (needMoreLetters && nextLetter) ? nextLetter.x : (distance ? distance.doorX : 1480),
        y: (needMoreLetters && nextLetter) ? nextLetter.y : (distance ? distance.doorY : 560),
        spot: needMoreLetters ? null : distance,
      },
      {
        id: "q-yoshkar-visit",
        stepNum: 3,
        label: "Йошкар-Ола",
        navLabel: "Набережная Брюгге",
        tag: "Йошкар-Ола",
        note: "Шаг 3: Тая приехала в Йошкар-Олу — зайдём на свидание в кофейню у Набережной Брюгге!",
        done: Boolean(st.yoshkarVisit),
        x: yoshkar1 ? yoshkar1.doorX : 2460,
        y: yoshkar1 ? yoshkar1.doorY : 580,
        spot: yoshkar1,
      },
      {
        id: "q-orlyonok-flag",
        stepNum: 4,
        label: "Знаменная гр.",
        navLabel: "20 апр · Знаменная группа",
        tag: "20 апр",
        note: "Шаг 4 (20 апреля): снова вместе в «Орлёнке» — исполним нашу мечту о Знаменной группе!",
        done: Boolean(st.orlyonokFlag),
        x: flagHall ? flagHall.doorX : 3260,
        y: flagHall ? flagHall.doorY : 640,
        spot: flagHall,
      },
      {
        id: "q-irkutsk-baikal",
        stepNum: 5,
        label: "Байкал",
        navLabel: "12 июн · Иркутск и Байкал",
        tag: "12 июн",
        note: "Шаг 5 (12 июня): Серёжа прилетел к Тае в Иркутск — поднимемся на утёс у Байкала и Шаманки!",
        done: Boolean(st.irkutskBaikal),
        x: baikal ? baikal.doorX : 3180,
        y: baikal ? baikal.doorY : 1680,
        spot: baikal,
      },
      {
        id: "q-moscow",
        stepNum: 6,
        label: "Москва",
        navLabel: "Лето в Москве",
        tag: "Москва",
        note: "Шаг 6: наше совместное путешествие в Москву — выйдем к вечерним огням столицы!",
        done: Boolean(st.moscowTrip),
        x: moscow ? moscow.doorX : 1960,
        y: moscow ? moscow.doorY : 1760,
        spot: moscow,
      },
      {
        id: "q-yoshkar-home",
        stepNum: 7,
        label: "В закат!",
        navLabel: "Йошкар-Ола · Ключи Lambo",
        tag: "В закат!",
        note: "Шаг 7: вернёмся вместе в Йошкар-Олу за ключами от Lamborghini и умчим в закат!",
        done: Boolean(st.yoshkarHome),
        x: yoshkar2 ? yoshkar2.doorX : 960,
        y: yoshkar2 ? yoshkar2.doorY : 1760,
        spot: yoshkar2,
      },
    ];
  }

  function getActiveQuestId() {
    if (!state.story.diaryFound) return null;
    const qs = getOpenWorldQuests();
    const active = qs.find((q) => !q.done);
    return active ? active.id : "finale";
  }

  function advanceChronologyHint(forcePin) {
    if (!state.story.diaryFound || !window.TrailWorld) return;
    if (!forcePin && state.trail.waypoint && state.trail.waypoint.id === "custom") return;
    const qs = getOpenWorldQuests();
    const nextQ = qs.find((q) => !q.done);
    if (nextQ) {
      pinWaypoint(nextQ.x, nextQ.y, nextQ.navLabel || nextQ.label, nextQ.id);
    } else {
      const gate = window.TrailWorld.spots.find((sp) => sp.kind === "finale");
      if (gate) pinWaypoint(gate.doorX, gate.doorY, "Финал · В закат!", "finale-gate");
    }
  }

  function collectDiary() {
    if (state.story.diaryFound) return;
    state.story.diaryFound = true;
    saveStory();
    playSfx("ach");
    const dp = (window.TrailWorld && window.TrailWorld.DIARY_POS) || { x: state.player.x, y: state.player.y };
    for (let k = 0; k < 18; k++) {
      const ang = (Math.PI * 2 * k) / 18;
      state.mapSparks.push({
        x: dp.x,
        y: dp.y - 16,
        vx: Math.cos(ang) * (36 + Math.random() * 44),
        vy: Math.sin(ang) * 32 - 42,
        col: k % 2 ? "#ffe066" : "#ff5c8a",
        life: 0.95 + Math.random() * 0.35,
        heart: k % 3 === 0,
        gravity: 34,
      });
    }
    if (state.trail.waypoint && state.trail.waypoint.id === "story-diary") {
      state.trail.waypoint = null;
    }
    renderTrailChaptersUI(true);
    updateTrailNextButton();
    updateQuestPill();
    const startDiaryTalk = () => {
      playDialogueSeq([
        { who: "taya", text: "«Дневник нашей истории — Серёжа и Тая»… с 1 ноября 2024 года в «Звёздном»!", expr: "love" },
        { who: "sergey", text: "Тут весь наш маршрут: «Орлёнок», год переписок между Йошкар-Олой и Иркутском и ночь 30 декабря 2025", expr: "happy" },
        { who: "sergey", text: "А дальше твой приезд в Йошкар-Олу, 20 апреля и Знаменная группа, Байкал 12 июня, Москва и Lamborghini в закат!", expr: "love" },
      ], () => {
        advanceChronologyHint(true);
        updateQuestPill();
      });
    };
    startCinematic({
      id: "story_diary",
      dur: 2.3,
      caption: "1 ноября 2024 — всё началось в «Звёздном»",
      choreo: "love",
      keyframes: [
        { t: 0.0, fx: dp.x, fy: dp.y - 10, z: 1.05 },
        { t: 0.55, fx: dp.x, fy: dp.y - 12, z: 1.28 },
        { t: 1.0, fx: state.player.x, fy: state.player.y, z: 1.0 },
      ],
      onDone: startDiaryTalk,
    });
  }

  function pinWaypoint(x, y, label, id) {
    state.trail.waypoint = { x, y, label, id: id || "" };
    renderTrailChaptersUI(true);
    updateTrailNextButton();
    updateQuestPill();
  }

  function updateTrailNextButton() {
    const lbl = $("trail-next-label");
    const prevBtn = $("btn-trail-prev");
    if (!lbl || !window.TrailWorld) return;
    if (prevBtn) {
      prevBtn.disabled = false;
      prevBtn.textContent = state.trailCar.driving ? "Выйти" : "Машина";
      prevBtn.title = state.trailCar.driving ? "Выйти из Lamborghini" : "Сесть в нашу Lamborghini";
      prevBtn.setAttribute("aria-label", prevBtn.title);
    }
    if (!state.story.diaryFound && (!state.trail.waypoint || state.trail.waypoint.id === "story-diary")) {
      lbl.textContent = "К дневнику истории";
      return;
    }
    const qs = getOpenWorldQuests();
    const nextQ = qs.find((q) => !q.done);
    if (state.trail.waypoint && state.trail.waypoint.label) {
      const matchedQ = qs.find((q) => q.id === state.trail.waypoint.id && !q.done);
      lbl.textContent = matchedQ
        ? `Шаг ${matchedQ.stepNum}/${qs.length}: ${matchedQ.navLabel || matchedQ.label}`
        : `К цели: ${state.trail.waypoint.label}`;
    } else if (nextQ) {
      lbl.textContent = `Шаг ${nextQ.stepNum}/${qs.length}: ${nextQ.navLabel || nextQ.label}`;
    } else {
      lbl.textContent = "Финал · В закат";
    }
  }

  function isCollapsibleDiaryMode() {
    return window.innerHeight <= 500 || document.documentElement.classList.contains("force-touch");
  }

  function isDiaryReading() {
    return Boolean($("app") && $("app").classList.contains("is-diary-reading"));
  }

  function setDiaryMobileOpen(open) {
    const panel = $("trail-chapters-panel");
    const toggleBtn = $("btn-diary-toggle");
    if (!panel) return;
    const next = Boolean(open) && isCollapsibleDiaryMode();
    const wasOpen = panel.classList.contains("is-diary-open");
    if (next && !wasOpen) clearInputs();
    panel.classList.toggle("is-diary-open", next);
    if ($("app")) $("app").classList.toggle("is-diary-reading", next);
    const drawer = $("diary-panel-body");
    if (drawer) {
      if (next) {
        drawer.setAttribute("role", "dialog");
        drawer.setAttribute("aria-modal", "true");
        drawer.setAttribute("aria-label", "Наша история");
        drawer.setAttribute("aria-describedby", "diary-pause-note");
      } else {
        for (const attr of ["role", "aria-modal", "aria-label", "aria-describedby"]) drawer.removeAttribute(attr);
      }
    }
    if (toggleBtn) {
      toggleBtn.setAttribute("aria-expanded", next ? "true" : "false");
    }
  }

  function renderTrailChaptersUI(force) {
    const list = $("trail-chapters-list");
    const qList = $("trail-quests-list");
    const countEl = $("trail-ch-count");
    const toggleCountEl = $("diary-toggle-count");
    const guideEl = $("diary-guide-note");
    if (!list) return;
    const chCount = getChapterCount();
    const ch = state.trail.chapter;
    const openedSize = state.trail.opened.size;
    const qs = getOpenWorldQuests();
    const qSig = `${Boolean(state.story.diaryFound)}|${chCount}|` + qs.map((q) => `${q.id}:${q.done}:${q.label}:${q.x}:${q.y}`).join(",") + `|${state.trail.waypoint ? state.trail.waypoint.id : ""}|${state.trail.panelTab}`;
    if (!force && ch === state.trail.lastRenderedChapter && openedSize === state.trail.lastRenderedOpenedSize && qSig === state.trail.lastRenderedQuestSig) {
      return;
    }
    state.trail.lastRenderedChapter = ch;
    state.trail.lastRenderedOpenedSize = openedSize;
    state.trail.lastRenderedQuestSig = qSig;
    updateTrailNextButton();

    const doneQ = qs.filter((q) => q.done).length;
    const nextQ = qs.find((q) => !q.done);
    if (countEl) {
      countEl.textContent = state.trail.panelTab === "quests"
        ? `Путь ${doneQ}/${qs.length}`
        : `Главы ${openedSize}/${chCount}`;
    }
    if (toggleCountEl) {
      toggleCountEl.textContent = state.trail.panelTab === "quests"
        ? `${doneQ}/${qs.length}`
        : `${openedSize}/${chCount}`;
    }
    if (guideEl) {
      if (!state.story.diaryFound) {
        guideEl.textContent = "Найди «Дневник нашей истории» у берега «Орлёнка»";
        guideEl.classList.add("is-finding");
      } else if (nextQ) {
        guideEl.textContent = nextQ.note;
        guideEl.classList.remove("is-finding");
      } else {
        guideEl.textContent = "Вся история пройдена — садимся в Lamborghini и в закат!";
        guideEl.classList.remove("is-finding");
      }
    }

    if (qList) {
      qList.classList.toggle("hidden", state.trail.panelTab !== "quests");
      list.classList.toggle("hidden", state.trail.panelTab === "quests");
      qList.innerHTML = "";
      qs.forEach((q) => {
        const btn = document.createElement("button");
        btn.type = "button";
        const isPinned = Boolean(state.trail.waypoint && state.trail.waypoint.id === q.id);
        btn.className = `trail-q-btn${q.done ? " is-done" : ""}${isPinned ? " is-pinned" : ""}`;
        btn.innerHTML = `<span>${q.stepNum}. ${q.label}</span><span class="trail-q-tag">${q.done ? "Есть" : q.tag}</span>`;
        btn.addEventListener("click", () => {
          playSfx("click");
          pinWaypoint(q.x, q.y, q.navLabel || q.label, q.id);
          setDiaryMobileOpen(false);
          setSpeech(`Отметил «${q.navLabel || q.label}» (${q.tag}) на карте — идём туда!`, 2.8, "sergey", "happy");
        });
        qList.appendChild(btn);
      });
    }

    if (list.children.length !== chCount) {
      list.innerHTML = "";
      for (let i = 0; i < chCount; i++) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "trail-ch-btn";
        btn.dataset.monthIdx = String(i);
        btn.innerHTML = `<span>${escapeHtml(getChapterShortLabel(i))}</span><span class="trail-ch-dot"></span>`;
        btn.addEventListener("click", () => {
          if (!window.TrailWorld) return;
          playSfx("click");
          setDiaryMobileOpen(false);
          if (state.trail.opened.has(i)) {
            openMonthAlbum(i);
            return;
          }
          const chest = window.TrailWorld.getChestSpot(i);
          const mName = (DATA.months[i] && DATA.months[i].name) || getChapterShortLabel(i);
          if (chest) {
            pinWaypoint(chest.doorX, chest.doorY, `Глава «${mName}»`, `chest-${i}`);
            setSpeech(`Отметил сундук главы «${mName}» на карте — откроем его вместе!`, 3, "sergey", "happy");
          }
        });
        list.appendChild(btn);
      }
    }

    for (let i = 0; i < list.children.length; i++) {
      const btn = list.children[i];
      const isOpen = state.trail.opened.has(i);
      btn.classList.toggle("is-active", i === ch);
      btn.classList.toggle("is-opened", isOpen);
      btn.classList.toggle("is-locked", false);
      const dot = btn.querySelector(".trail-ch-dot");
      if (dot) dot.textContent = isOpen ? "*" : "";
    }
  }

  function openTrailSpot(spot) {
    if (!spot || state.trail.bannerActive || state.overlayActive || state.actionCutscene || state.dialogueSeq) return;
    if (spot.kind === "trail_car") {
      toggleTrailCar();
      return;
    }
    if (state.storyCutscene) return;
    if (state.trailCar.driving && !["chest", "memory", "finale"].includes(spot.kind)) {
      setSpeech("Давай припаркуем Lamborghini и выйдем вдвоём.", 2.4, "taya");
      return;
    }
    if (spot.kind === "chest") {
      const idx = Math.max(0, Math.min(getChapterCount() - 1, spot.monthIdx || 0));
      if (!state.trail.opened.has(idx)) {
        state.trail.opened.add(idx);
        saveTrailState();
        renderTrailChaptersUI(true);
        updateTrailNextButton();
        playSfx("ach");
      }
      openMonthAlbum(idx);
    } else if (spot.kind === "story") {
      const s = state.story;
      if (spot.storyId === "diary" && !s.diaryFound) {
        collectDiary();
      } else if (spot.letterId && !s.letters.includes(spot.letterId)) {
        collectDistanceLetter(spot);
      }
      renderTrailChaptersUI(false);
    } else if (spot.kind === "building") {
      playSfx("click");
      enterInterior(spot);
    } else if (spot.kind === "memory" && spot.mem) {
      playSfx("click");
      openMemoryList(spot.monthIdx, [spot.mem], 0);
    } else if (spot.kind === "world_interact") {
      activateWorldInteract(spot);
    } else if (spot.kind === "npc_chat" && spot.npc) {
      handleNpcConversation(spot.npc);
    } else if (spot.kind === "finale") {
      startCinematic({
        id: "story_finale_gate",
        dur: 2.0,
        caption: "Серёжа и Тая — от «Звёздного» в закат",
        choreo: "celebrate",
        keyframes: [
          { t: 0.0, fx: spot.x, fy: spot.y, z: 1.05 },
          { t: 0.7, fx: spot.x, fy: spot.y - 16, z: 1.28 },
          { t: 1.0, fx: spot.x, fy: spot.y - 16, z: 1.32 },
        ],
        onDone: goToFinale,
      });
    }
  }

  function collectDistanceLetter(letterObj) {
    if (!letterObj || !letterObj.id || state.story.letters.includes(letterObj.id)) return;
    state.story.letters.push(letterObj.id);
    saveStory();
    playSfx("ach");
    for (let k = 0; k < 14; k++) {
      const ang = (Math.PI * 2 * k) / 14;
      state.mapSparks.push({
        x: letterObj.x,
        y: letterObj.y - 14,
        vx: Math.cos(ang) * (30 + Math.random() * 34),
        vy: Math.sin(ang) * 26 - 36,
        col: k % 2 ? "#ffe066" : "#7ce8ff",
        life: 0.9,
        heart: k % 3 === 0,
        gravity: 26,
      });
    }
    const allLetters = getDistanceLettersList();
    const total = allLetters.length || 3;
    const cur = allLetters.length
      ? allLetters.filter((l) => state.story.letters.includes(l.id)).length
      : state.story.letters.length;
    advanceChronologyHint(true);
    renderTrailChaptersUI(true);
    updateTrailNextButton();
    updateQuestPill();

    if (cur >= total) {
      playDialogueSeq([
        { who: "taya", text: "Целый год мы писали и звонили друг другу каждый день через 4 000 км и +5 часов разницы…", expr: "love" },
        { who: "sergey", text: "И с каждым сообщением ты становилась мне только роднее. Впереди — наша ночь 30 декабря 2025!", expr: "love" },
      ], () => {
        advanceChronologyHint(true);
        renderTrailChaptersUI(true);
        updateTrailNextButton();
        updateQuestPill();
      });
    } else {
      const warmNotes = [
        `Тёплая весточка Йошкар-Ола — Иркутск (${cur}/${total}): «Доброе утро, Тая! У тебя уже день, а я только проснулся с мыслью о тебе»`,
        `Ночной звонок через 4 000 км (${cur}/${total}): «Серёж, так жду дня, когда мы снова увидимся вживую!»`,
      ];
      setSpeech(warmNotes[(cur - 1) % warmNotes.length], 3.8, cur % 2 === 1 ? "sergey" : "taya", "love");
    }
  }

  function updateTrailWalker(dt) {
    if (!window.TrailWorld || state.trail.bannerActive) return;
    const TW = window.TrailWorld;
    const p = state.player;
    const tr = state.trail;

    // Обновляем пиксельные частицы (сердечки, листья, крошки) на тропе
    for (let i = state.mapSparks.length - 1; i >= 0; i--) {
      const sp = state.mapSparks[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vy += (sp.gravity != null ? sp.gravity : 90) * dt;
      sp.life -= dt;
      if (sp.life <= 0) state.mapSparks.splice(i, 1);
    }

    if (state.overlayActive) return;
    if (state.dialogueSeq) {
      p.vx = 0;
      p.vy = 0;
      p.frame = 0;
      if (state.trailCar) {
        state.trailCar.vx = 0;
        state.trailCar.vy = 0;
        state.trailCar.drifting = false;
      }
      return;
    }

    // Обнимашки пары на месте
    updateEmote(dt);

    const hasMoveInput = Boolean(state.joyVec)
      || state.input.up || state.input.down || state.input.left || state.input.right;

    // Плавное обновление реалистичных сюжетных микро-катсцен (посадка в Lamborghini с открытием двери Тае + вход/выход через двери зданий!)
    if (state.actionCutscene) {
      const ac = state.actionCutscene;
      ac.t += dt;
      if (ac.kind === "car_board") {
        const car = ensureTrailCar();
        if (ac.t < ac.pullDur) {
          const pk = Math.min(1, ac.t / Math.max(0.01, ac.pullDur));
          const ease = 1 - Math.pow(1 - pk, 3);
          car.x = ac.fromCarX + (ac.carX - ac.fromCarX) * ease;
          car.y = ac.carY;
          car.wheelPhase = (car.wheelPhase || 0) + dt * 10;
        } else {
          car.x = ac.carX;
          car.y = ac.carY;
          const bt = ac.t - ac.pullDur;
          if (ac.transfer) playTrailCarTransferSfx(ac);
          if (!ac.transfer && bt >= 0.52 && !ac.openedPassSfx) {
            ac.openedPassSfx = true;
            Sfx.transport("car_door_open");
            setSpeech("Прошу в нашу Lamborghini, Тая — пристёгивайся!", 2.4, "sergey", "love");
            state.mapSparks.push({ x: ac.carX, y: ac.carY - 34, vx: 0, vy: -22, col: "#ff4d6d", life: 0.9, heart: true, gravity: 10 });
          }
          if (!ac.transfer && bt >= 1.48 && !ac.closedPassSfx) {
            ac.closedPassSfx = true;
            Sfx.transport("car_door_close");
          }
          if (!ac.transfer && bt >= 2.12 && !ac.openedDrvSfx) {
            ac.openedDrvSfx = true;
            Sfx.transport("car_door_open");
          }
        }
        p.x = ac.carX;
        p.y = ac.carY + 12;
        tr.x = p.x;
        tr.y = p.y;
        if (ac.t >= ac.dur) {
          state.actionCutscene = null;
          car.x = ac.carX;
          car.y = ac.carY;
          car.driving = true;
          car.vx = 0;
          car.vy = 0;
          car.brake = false;
          car.hornPulse = 0.75;
          p.x = car.x;
          p.y = car.y;
          tr.x = p.x;
          tr.y = p.y;
          if (!ac.transfer) Sfx.transport("car_door_close");
          Sfx.startEngine();
          setSpeech("Погнали вдвоём на Lamborghini навстречу закату!", 3.0, "taya", "happy");
          updateTrailNextButton();
          updateQuestPill();
        }
        return;
      }
      if (ac.kind === "car_exit") {
        const car = ensureTrailCar();
        car.x = ac.carX;
        car.y = ac.carY;
        if (ac.transfer) playTrailCarTransferSfx(ac);
        if (ac.t >= 0.55 && !ac.openedSfx) {
          ac.openedSfx = true;
          if (!ac.transfer) Sfx.transport("car_door_open");
          setSpeech("Осторожно, подай руку", 2.4, "sergey", "love");
        }
        p.x = ac.endX;
        p.y = ac.endY;
        tr.x = p.x;
        tr.y = p.y;
        if (ac.t >= ac.dur) {
          state.actionCutscene = null;
          p.dir = "down";
          p.frame = 0;
          saveTrailState();
          if (!ac.transfer) Sfx.transport("car_door_close");
          updateTrailNextButton();
          updateQuestPill();
        }
        return;
      }
      if (ac.kind === "door_enter") {
        if (ac.t >= 0.42 && !ac.openedSfx) {
          ac.openedSfx = true;
          Sfx.foley("clink", 0.14);
          setSpeech(ac.lineText, 2.5, ac.lineWho, "love");
        }
        p.x = ac.doorX;
        p.y = ac.doorY;
        tr.x = p.x;
        tr.y = p.y;
        if (ac.t >= ac.dur) {
          const targetSpot = ac.spot;
          state.actionCutscene = null;
          enterInteriorImmediate(targetSpot);
        }
        return;
      }
      if (ac.kind === "door_exit_out") {
        const k = Math.min(1, ac.t / Math.max(0.01, ac.dur));
        p.x = ac.doorX + (ac.endX - ac.doorX) * k;
        p.y = (ac.doorY - 8) + (ac.endY - (ac.doorY - 8)) * k;
        p.dir = "down";
        p.frame = k < 0.88 ? ((Math.floor(ac.t * 10) % 4) + 1) : 0;
        tr.x = p.x;
        tr.y = p.y;
        if (ac.t >= ac.dur) {
          state.actionCutscene = null;
          p.frame = 0;
        }
        return;
      }
    }

    // Никакого захвата управления на отдыхе: любое движение — и пара плавно встаёт с лавочки или с травки!
    if (state.storyCutscene && hasMoveInput && state.storyCutscene.t > 0.35) {
      finishStoryCutscene();
    }
    if (state.worldPose && hasMoveInput && state.worldPose.t > 0.25) {
      if (state.worldPose.kind === "snow_angels") {
        if (state.worldPose.imprint) {
          state.worldPose.imprint.progress = Math.max(0.55, state.worldPose.imprint.progress || 1);
        }
        saveStory();
      }
      state.worldPose = null;
      updateLawnButtonLabel();
    }
    if (state.worldPose) {
      state.worldPose.t += dt;
      if (state.worldPose.kind === "snow_angels") {
        const wp = state.worldPose;
        wp.progress = Math.min(1, (wp.progress || 0.22) + dt * 0.46);
        if (wp.imprint) wp.imprint.progress = wp.progress;
        wp.snowTimer = (wp.snowTimer || 0) + dt;
        if (wp.snowTimer >= 0.14) {
          wp.snowTimer = 0;
          // Мелкие пиксельные снежинки летят от взмахов рук и ног Серёжи и Таи!
          for (let s = 0; s < 3; s++) {
            const side = Math.random() < 0.5 ? -1 : 1;
            const whoOff = Math.random() < 0.5 ? -34 : 34;
            state.mapSparks.push({
              x: wp.x + whoOff + side * (12 + Math.random() * 16),
              y: wp.y + (Math.random() - 0.5) * 24,
              vx: side * (18 + Math.random() * 24),
              vy: -16 - Math.random() * 20,
              col: Math.random() < 0.55 ? "#ffffff" : "#cde4fc",
              size: Math.random() < 0.65 ? 2 : 4,
              life: 0.55 + Math.random() * 0.35,
              gravity: 38,
            });
          }
        }
      }
    }

    if (state.storyCutscene) {
      const cs = state.storyCutscene;
      cs.t += dt;
      cs.sparkTimer += dt;
      if (cs.sparkTimer >= 0.2) {
        cs.sparkTimer = 0;
        state.mapSparks.push({
          x: cs.x + (Math.random() - 0.5) * 26,
          y: cs.y - 24,
          vx: (Math.random() - 0.5) * 32,
          vy: -26 - Math.random() * 24,
          col: Math.random() > 0.45 ? "#f5c242" : "#ff6b8b",
          life: 0.85,
          heart: Math.random() > 0.6,
          gravity: 40,
        });
      }
      if (cs.t >= cs.dur) {
        finishStoryCutscene();
      }
      return;
    }

    const oldX = p.x;
    const oldY = p.y;

    // 2D-вектор ввода: аналоговый джойстик ИЛИ клавиатура WASD/стрелки
    let vx = 0;
    let vy = 0;
    if (state.joyVec) {
      vx = state.joyVec.x;
      vy = state.joyVec.y;
    } else {
      const kx = (state.input.right ? 1 : 0) - (state.input.left ? 1 : 0);
      const ky = (state.input.down ? 1 : 0) - (state.input.up ? 1 : 0);
      const klen = Math.hypot(kx, ky);
      if (klen > 0) {
        vx = kx / klen;
        vy = ky / klen;
      }
    }

    const vLen = Math.hypot(vx, vy);
    const driving = state.trailCar.driving;
    const tcar = state.trailCar;
    const minX = 110;
    const maxX = TW.W - 110;
    const minY = 120;
    const maxY = TW.H - 110;

    // Синхронизация HUD режима езды и кнопки «Дрифт» на тач-экранах
    $("app").classList.toggle("is-driving", Boolean(driving && !state.interior));
    const driftBtnEl = $("btn-car-drift");
    if (driftBtnEl) {
      driftBtnEl.classList.toggle("hidden", !driving || Boolean(state.interior));
      driftBtnEl.classList.toggle("is-drifting", Boolean(driving && (state.input.drift || tcar.drifting)));
    }

    if (driving) {
      tcar.hornPulse = Math.max(0, (tcar.hornPulse || 0) - dt * 2.2);
      if (typeof tcar.angle !== "number" || !Number.isFinite(tcar.angle)) {
        tcar.angle = ((tcar.dir8 || 0) * Math.PI) / 4;
      }
    }

    if (vLen > 0.05 || (driving && (Math.hypot(tcar.vx || 0, tcar.vy || 0) > 3 || state.input.drift) && tr.targetX == null)) {
      if (vLen > 0.05) {
        state.emote = null;
        tr.targetX = null;
        tr.targetY = null;
        tr.pendingSpot = null;
        tr.pendingSit = null;
      }

      if (driving) {
        // ФИЗИКА ЕЗДЫ И ДРИФТА ЧЕРЕЗ ФИКСИРОВАННЫЕ ПОДШАГИ dt <= 1/120 с (одинаково на 60 и 120 Гц!):
        // При резком повороте на скорости ИЛИ удержании Пробела / кнопки «Дрифт» зад заносит, скорость плавно гаснет, машина управляема!
        const handbrake = Boolean(state.input.drift);
        let remDt = Math.min(0.1, Math.max(0, dt));
        let simX = oldX;
        let simY = oldY;
        let simAng = tcar.angle;

        while (remDt > 1e-6) {
          const h = Math.min(1 / 120, remDt);
          remDt -= h;
          const beforeTurn = simAng;

          const prevSpd = Math.hypot(tcar.vx || 0, tcar.vy || 0);
          const wantAng = vLen > 0.05 ? Math.atan2(vy, vx) : simAng;
          const angDiff = vLen > 0.05 ? wrapAngle(wantAng - simAng) : 0;

          const sharpTurn = vLen > 0.05 && prevSpd > 155 && Math.abs(angDiff) > 0.65;
          if (sharpTurn) {
            tcar.driftHold = Math.max(tcar.driftHold || 0, 0.30);
          } else {
            tcar.driftHold = Math.max(0, (tcar.driftHold || 0) - h);
          }

          const inDrift = (handbrake && prevSpd > 42)
            || sharpTurn
            || ((tcar.driftHold || 0) > 0 && prevSpd > 80 && Math.abs(angDiff) > 0.22);
          tcar.drifting = inDrift;
          const targetDriftAmt = inDrift ? (handbrake ? 1.0 : Math.min(1, 0.55 + Math.abs(angDiff) * 0.4)) : 0;
          tcar.driftAmount = (tcar.driftAmount || 0) + (targetDriftAmt - (tcar.driftAmount || 0)) * (1 - Math.exp(-12 * h));

          // Плавный поворот кузова к курсу руля (в дрифте нос охотно заходит в вираж, сохраняя полный контроль!)
          if (vLen > 0.05) {
            const turnRate = inDrift ? 6.0 : (prevSpd < 70 ? 6.4 : 4.4);
            const maxStepAng = turnRate * h;
            if (Math.abs(angDiff) <= maxStepAng) {
              simAng = wantAng;
            } else {
              simAng = wrapAngle(simAng + Math.sign(angDiff) * maxStepAng);
            }
          }

          const fx = Math.cos(simAng);
          const fy = Math.sin(simAng);
          const rx = -fy;
          const ry = fx;

          let vFwd = (tcar.vx || 0) * fx + (tcar.vy || 0) * fy;
          let vLat = (tcar.vx || 0) * rx + (tcar.vy || 0) * ry;

          if (handbrake) {
            // Ручник (Пробел / кнопка «Дрифт»): скорость плавно гаснет, но при нажатом газе сохраняется тяга для управляемой дуги!
            const driftTarget = vLen > 0.05 ? TRAIL_CAR_SPEED * 0.42 * vLen : 0;
            vFwd += (driftTarget - vFwd) * (1 - Math.exp(-2.15 * h));
          } else if (inDrift) {
            // Резкий вираж на скорости: скорость умеренно гасится трением шин в заносе
            const cornerTarget = TRAIL_CAR_SPEED * 0.74 * Math.max(0.3, vLen);
            vFwd += (cornerTarget - vFwd) * (1 - Math.exp(-3.1 * h));
          } else if (vLen > 0.05) {
            const targetSpd = TRAIL_CAR_SPEED * Math.min(1, vLen);
            vFwd += (targetSpd - vFwd) * (1 - Math.exp(-6.2 * h));
          } else {
            vFwd *= Math.exp(-5.4 * h);
          }

          // Боковое скольжение задней оси: в дрифте низкое боковое трение даёт красивый управляемый занос!
          const latGrip = inDrift ? 2.15 : 13.5;
          vLat *= Math.exp(-latGrip * h);

          // При входе в ручной дрифт с поворотом руля добавляем лёгкий импульс заноса кормы наружу виража
          if (inDrift && vLen > 0.05 && Math.abs(angDiff) > 0.08 && Math.abs(vLat) < Math.abs(vFwd) * 0.62) {
            vLat -= Math.sign(angDiff) * Math.abs(vFwd) * 2.2 * h;
          }

          tcar.vx = fx * vFwd + rx * vLat;
          tcar.vy = fy * vFwd + ry * vLat;
          if (Math.hypot(tcar.vx, tcar.vy) < 3.5 && vLen <= 0.05) {
            tcar.vx = 0;
            tcar.vy = 0;
          }
          tcar.slipAngle = Math.atan2(vLat, Math.max(12, Math.abs(vFwd)));
          tcar.brake = handbrake
            || (vLen <= 0.05 && prevSpd > 22)
            || (vLen > 0.05 && prevSpd > 90 && Math.abs(angDiff) > 2.1);

          const nextX = simX + tcar.vx * h;
          const nextY = simY + tcar.vy * h;
          const colRes = resolveCarSubstepped(nextX, nextY, simAng, simX, simY, beforeTurn);
          if (colRes.hit) {
            // Гасим компоненту скорости в сторону стены, позволяя мягко скользить вдоль препятствия
            const vn = tcar.vx * colRes.hitNx + tcar.vy * colRes.hitNy;
            if (vn < 0) {
              tcar.vx -= colRes.hitNx * vn * 1.05;
              tcar.vy -= colRes.hitNy * vn * 1.05;
            }
            tcar.vx *= 0.86;
            tcar.vy *= 0.86;
          }
          simX = colRes.x;
          simY = colRes.y;
          simAng = colRes.angle;
        }

        tcar.angle = simAng;
        p.x = simX;
        p.y = simY;
        tr.x = p.x;
        tr.y = p.y;
      } else {
        const pace = walkingSpeed(TRAIL_SPEED);
        const candX = Math.max(minX, Math.min(maxX, oldX + vx * pace * dt));
        const candY = Math.max(minY, Math.min(maxY, oldY + vy * pace * dt));
        const res = resolveTrailObstacles(candX, candY, oldX, oldY, 13, 8);
        p.x = res.x;
        p.y = res.y;
        tr.x = p.x;
        tr.y = p.y;
      }
    } else if (tr.targetX != null && tr.targetY != null) {
      const dx = tr.targetX - oldX;
      const dy = tr.targetY - oldY;
      const dist = Math.hypot(dx, dy);
      const step = (driving ? TRAIL_CAR_SPEED * 0.72 : walkingSpeed(TRAIL_SPEED)) * dt;
      if (dist <= Math.max(8, step)) {
        let res;
        if (driving) {
          const ang = Math.atan2(dy, dx);
          res = resolveCarSubstepped(tr.targetX, tr.targetY, ang, oldX, oldY, tcar.angle || 0);
          tcar.angle = res.angle;
        } else {
          res = resolveTrailObstacles(tr.targetX, tr.targetY, oldX, oldY, 13, 8);
        }
        p.x = res.x;
        p.y = res.y;
        tr.x = p.x;
        tr.y = p.y;
        tr.targetX = null;
        tr.targetY = null;
        const next = tr.route.shift();
        if (next) {
          tr.targetX = next.x;
          tr.targetY = next.y;
        } else {
          const arriveSpot = tr.pendingSpot;
          tr.pendingSpot = null;
          const sit = tr.pendingSit;
          tr.pendingSit = null;
          saveTrailState();
          if (sit && Math.hypot(p.x - sit.x, p.y - sit.y) < 52) {
            startCutscene(sit.kind, sit.x, sit.y, sit.dur);
          } else if (arriveSpot && Math.hypot(p.x - arriveSpot.doorX, p.y - arriveSpot.doorY) < 34) {
            openTrailSpot(arriveSpot);
          }
        }
      } else {
        const candX = Math.max(minX, Math.min(maxX, oldX + (dx / dist) * step));
        const candY = Math.max(minY, Math.min(maxY, oldY + (dy / dist) * step));
        let res;
        if (driving) {
          const ang = Math.atan2(dy, dx);
          res = resolveCarSubstepped(candX, candY, ang, oldX, oldY, tcar.angle ?? ang);
          tcar.angle = res.angle;
        } else {
          res = resolveTrailObstacles(candX, candY, oldX, oldY, 13, 8);
        }
        if (Math.hypot(res.x - oldX, res.y - oldY) < 0.4) {
          tr.targetX = null;
          tr.targetY = null;
          tr.pendingSpot = null;
          tr.pendingSit = null;
        } else {
          p.x = res.x;
          p.y = res.y;
          tr.x = p.x;
          tr.y = p.y;
        }
      }
    }

    // Снимаем GPS-метку при прибытии ТОЛЬКО для ручных меток мини-карты или сундуков (активную цель Дневника НЕ сбрасываем!)
    if (tr.waypoint && Math.hypot(p.x - tr.waypoint.x, p.y - tr.waypoint.y) < 78) {
      const wpId = tr.waypoint.id || "";
      if (wpId === "custom" || wpId.startsWith("chest-")) {
        tr.waypoint = null;
        if (state.story.diaryFound && wpId.startsWith("chest-")) {
          advanceChronologyHint(false);
        }
        renderTrailChaptersUI(true);
        updateTrailNextButton();
        updateQuestPill();
      }
    }

    // Сюжетные авто-триггеры в открытом 2D-мире (Дневник в Орлёнке и 3 тёплых зимних письма Йошкар-Ола — Иркутск!)
    const spPts = TW.storyPoints;
    if (spPts) {
      const diaryPt = spPts.diary || TW.DIARY_POS;
      if (!state.story.diaryFound && diaryPt && !driving && !state.dialogueSeq && Math.hypot(p.x - diaryPt.x, p.y - diaryPt.y) < 46) {
        collectDiary();
      }
      const letters = getDistanceLettersList();
      if (state.story.diaryFound && letters.length > 0 && !state.dialogueSeq) {
        for (let li = 0; li < letters.length; li++) {
          const lt = letters[li];
          if (lt && lt.id && !state.story.letters.includes(lt.id) && Math.hypot(p.x - lt.x, p.y - lt.y) < 46) {
            collectDistanceLetter(lt);
            break;
          }
        }
      }
    }

    const dxw = p.x - oldX;
    const dyw = p.y - oldY;
    const movedDist = Math.hypot(dxw, dyw);
    if (driving) {
      const carSpd = Math.hypot(tcar.vx || 0, tcar.vy || 0);
      tcar.dir8 = angleToDir8(tcar.angle || 0, tcar.dir8);
      tcar.facingLeft = (tcar.dir8 === 3 || tcar.dir8 === 4 || tcar.dir8 === 5);
      tcar.wheelPhase = (tcar.wheelPhase || 0) + movedDist * 0.14;
      Sfx.setEngineSpeed(Math.min(1, carSpd / Math.max(1, TRAIL_CAR_SPEED)));
      recordRearTireTracks(p.x, p.y, tcar.angle || 0, carSpd, tcar.driftAmount || 0, tcar.brake, false);
      spawnCarPuffs(p.x, p.y, tcar.angle || 0, carSpd, TW.seasonAt(p.x, p.y), dt, tcar);
    } else if (tcar.lastRearL) {
      tcar.lastRearL = null;
      tcar.lastRearR = null;
    }
    const isMoving = movedDist > 0.35 * dt * 60;
    if (isMoving || (!driving && vLen > 0.05)) {
      if (vLen > 0.05) {
        p.dir = Math.abs(vy) > Math.abs(vx) * 1.05
          ? (vy < 0 ? "up" : "down")
          : (vx < 0 ? "left" : "right");
      } else if (isMoving) {
        p.dir = Math.abs(dyw) > Math.abs(dxw) * 1.1
          ? (dyw < 0 ? "up" : "down")
          : (dxw < 0 ? "left" : "right");
      }
      p.facingLeft = p.dir === "left";
      if (isMoving) {
        p.walkTimer += dt;
        const beat = driving ? 0.12 : walkingBeat();
        if (p.walkTimer >= beat) {
          p.walkTimer %= beat;
          p.frame = (p.frame % 4) + 1;
          if (!driving && (p.frame === 1 || p.frame === 3)) {
            const surf = trailSurfaceAt(p.x, p.y);
            Sfx.step(surf);
            addTrailFootprints(p, surf, dxw, dyw);
          }
        }
        state.idleTime = 0;
        const nowTs = performance.now();
        if (nowTs - lastTrailSaveTs > 1000) {
          lastTrailSaveTs = nowTs;
          saveTrailState();
        }
      } else if (p.frame !== 0) {
        p.frame = 0;
      }
    } else {
      if (p.frame !== 0) {
        p.frame = 0;
        saveTrailState();
      }
      state.idleTime += dt;
    }

    // Нелинейное открытие альбомов: подошёл к ЛЮБОМУ сундуку главы -> глава открыта!
    let newlyOpened = -1;
    const chCount = getChapterCount();
    for (let i = 0; i < chCount; i++) {
      if (tr.opened.has(i)) continue;
      const chSpot = TW.getChestSpot(i);
      if (chSpot && Math.hypot(p.x - chSpot.x, p.y - chSpot.y) < 76) {
        tr.opened.add(i);
        newlyOpened = i;
      }
    }
    if (newlyOpened >= 0) {
      saveTrailState();
      renderTrailChaptersUI(true);
      updateTrailNextButton();
      updateQuestPill();
      playSfx("ach");
      const mName = (DATA.months[newlyOpened] && DATA.months[newlyOpened].name) || getChapterShortLabel(newlyOpened);
      setSpeech(`Глава «${mName}» открыта! Можно смотреть альбом в любой момент`, 3.4, "taya", "love");
    }

    const newCh = Math.max(0, Math.min(chCount - 1, TW.monthAt(p.x, p.y)));
    if (newCh !== tr.chapter || tr.opened.size !== tr.lastRenderedOpenedSize) {
      tr.chapter = newCh;
      renderTrailChaptersUI(false);
      updateTrailNextButton();
      updateQuestPill();
    }
  }

  function drawTrailMap(ctx, vw, vh, t) {
    if (!window.TrailWorld) return;
    resetDrawnActors();
    const TW = window.TrailWorld;
    const S = window.PixelSprites;
    const z = Math.max(1, state.camZoom.cur || 1);
    const viewW = z > 1.001 ? Math.max(320, Math.min(TW.W, vw / z)) : vw;
    const viewH = z > 1.001 ? Math.max(180, Math.min(TW.H, vh / z)) : vh;
    const zx = ctx.canvas.width / Math.max(1, viewW);
    const zy = ctx.canvas.height / Math.max(1, viewH);
    state.lastViewW = viewW;
    state.lastViewH = viewH;
    const rawCamX = viewW < TW.W ? Math.max(0, Math.min(TW.W - viewW, state.camera.x)) : state.camera.x;
    const rawCamY = viewH < TW.H ? Math.max(0, Math.min(TW.H - viewH, state.camera.y)) : state.camera.y;
    const camX = Math.floor(rawCamX / 2) * 2;
    const camY = Math.floor(rawCamY / 2) * 2;
    const nxt = getNextTrailTarget();
    const nextChestIdx = nxt.kind === "chest" ? nxt.monthIdx : -1;
    const cs = state.storyCutscene;
    const isChestLocked = (idx) => !state.trail.opened.has(idx);
    const tcar = ensureTrailCar();

    const actors = [];
    // Двойные следы задних шин (5–8 сек), следы ботинок и оставшиеся на снегу отпечатки снежных ангелов!
    const hasSnowAngels = Array.isArray(state.story.snowAngels) && state.story.snowAngels.length > 0;
    if ((state.tireTracks && state.tireTracks.length) || (state.trailPrints && state.trailPrints.length) || hasSnowAngels) {
      actors.push({
        y: -1e9,
        draw: (c) => {
          if (hasSnowAngels && S && S.drawSnowAngelImprint) {
            const isSnowAt = (wx, wy) => {
              const sx = Math.floor(wx / 8) * 8 + 4;
              const sy = Math.floor(wy / 8) * 8 + 4;
              if (TW.seasonAt(sx, sy) !== "winter") return false;
              if (TW.isRoadAt) {
                const rx = Math.floor(wx / 4) * 4 + 2;
                const ry = Math.floor(wy / 4) * 4 + 2;
                if (TW.isRoadAt(rx, ry)) return false;
              }
              return true;
            };
            for (let i = 0; i < state.story.snowAngels.length; i++) {
              const sa = state.story.snowAngels[i];
              if (sa.x < camX - 140 || sa.x > camX + vw + 140 || sa.y < camY - 120 || sa.y > camY + vh + 120) continue;
              S.drawSnowAngelImprint(c, sa.x, sa.y, 2, sa.progress, sa, isSnowAt);
            }
          }
          drawAllTireTracks(c);
          if (state.trailPrints && state.trailPrints.length) {
            const now = performance.now() / 1000;
            for (let i = state.trailPrints.length - 1; i >= 0; i--) {
              const fp = state.trailPrints[i];
              const age = now - fp.born;
              if (age > fp.life) { state.trailPrints.splice(i, 1); continue; }
              const a = Math.min(1, (fp.life - age) / (fp.life * 0.4));
              drawBootPrint(c, fp.x, fp.y, fp.horiz, fp.flip, a, fp.kind);
            }
          }
        },
      });
    }

    const ac = state.actionCutscene;
    const isCarCutscene = Boolean(ac && (ac.kind === "car_board" || ac.kind === "car_exit"));
    if (!tcar.driving && !isCarCutscene && tcar.s != null) {
      const cp = trailCarPos();
      const parkedAng = typeof tcar.angle === "number" ? tcar.angle : ((tcar.dir8 || 0) * Math.PI) / 4;
      actors.push({
        x: cp.x,
        y: getCarSortY(cp.y, parkedAng),
        draw: (c) => {
          const isWin = TW.seasonAt(cp.x, cp.y) === "winter";
          S.drawCar8(c, Math.round(cp.x / 2) * 2, Math.round(cp.y / 2) * 2, 2.4, tcar.col, tcar.dir8 || 0, {
            snow: isWin, people: false, angle: tcar.angle, t,
          });
        },
      });
    }
    const isHdChars = Boolean(S && S.getCharRes && S.getCharRes() === "64");
    const hiResDrawList = [];
    let playerSortX = state.player.x;
    let playerSortY = state.player.y + 4;
    let openDoorInfo = null;
    if (ac && ac.kind === "door_enter" && ac.spot) {
      const dp = ac.t < 0.42 ? 0 : Math.min(1, (ac.t - 0.42) / 0.34);
      openDoorInfo = { id: ac.spot.id, progress: dp };
    } else if (ac && ac.kind === "door_exit_out" && ac.spotId) {
      const dp = Math.max(0, 1 - Math.max(0, ac.t - 0.18) / Math.max(0.1, ac.dur - 0.18));
      openDoorInfo = { id: ac.spotId, progress: dp };
    }

    if (isCarCutscene && ac.transfer) {
      const cx = Math.round(tcar.x / 2) * 2;
      const cy = Math.round(tcar.y / 2) * 2;
      const view = getTrailCarTransferFrame(ac);
      const season = TW.seasonAt(cx, cy);
      const sortY = getCarSortY(cy, tcar.angle);
      const both = view.occupants.sergey && view.occupants.taya;
      actors.push({
        x: cx,
        y: sortY,
        draw: (c) => S.drawCar8(c, cx, cy, 2.4, tcar.col, tcar.dir8, {
          snow: season === "winter",
          people: both,
          occupants: view.occupants,
          doors: view.doors,
          angle: tcar.angle,
          moving: ac.kind === "car_board" && ac.t < (ac.pullDur || 0),
          wheelPhase: tcar.wheelPhase || 0,
          t,
        }),
      });
      for (const who of ["sergey", "taya"]) {
        const p = view.poses[who];
        if (!p || !p.draw) continue;
        const wf = p.phase === "walk" || p.phase === "door" ? 1 + (Math.floor(ac.t * 11) % 4) : 0;
        const actorSortY = p.phase === "door" ? (sortY + 4) : (p.far && p.phase === "wait" ? (sortY + 3) : p.y);
        actors.push({
          x: p.x,
          y: actorSortY,
          draw: (c) => {
            c.save();
            const duckY = p.phase === "door" ? Math.round(6 * (p.tuck || 0)) : 0;
            S.drawCharacter(c, who, p.x - 16, p.y - 46 + duckY, 2, wf, season, false, p.dir, { t });
            c.restore();
          },
        });
      }
    } else if (isCarCutscene) {
      // РЕАЛИСТИЧНАЯ ЛЕВОРУЛЬНАЯ КАТ-СЦЕНА LAMBORGHINI HURACAN:
      // - sideDir === 0 (вправо, sgn=+1): ближняя дверь (cy+22) пассажирская (Тая), дальняя (cy-22) водительская (Серёжа).
      // - sideDir === 4 (влево, sgn=-1): дальняя дверь (cy-22) пассажирская (Тая), ближняя (cy+22) водительская (Серёжа).
      const cx = Math.round(tcar.x / 2) * 2;
      const cy = Math.round(tcar.y / 2) * 2;
      const season = TW.seasonAt(cx, cy);
      const sgn = ac.sideDir === 4 ? -1 : 1;
      const wf = (Math.floor(ac.t * 10) % 4) + 1;
      let doorState = "closed";
      let suspBounce = 0;
      let drawSergeyBeforeCar = false;
      let drawTayaBeforeCar = false;
      let sDraw = null;
      let tDraw = null;

      if (ac.kind === "car_board") {
        if (ac.t < ac.pullDur) {
          doorState = "closed";
          drawTayaBeforeCar = ac.startPY <= cy + 2;
          drawSergeyBeforeCar = ac.startPY <= cy + 2;
          const waitDir = ac.startPY <= cy ? "down" : "up";
          tDraw = (c) => S.drawCharacter(c, "taya", ac.startPX - 32, ac.startPY - 46, 2, 0, season, false, waitDir, { t });
          sDraw = (c) => S.drawCharacter(c, "sergey", ac.startPX, ac.startPY - 46, 2, 0, season, false, waitDir, { t });
        } else if (sgn > 0) {
          // Машина смотрит ВПРАВО: ближняя дверь = пассажирская (Тая), дальняя = водительская (Серёжа)
          const bt = ac.t - ac.pullDur;
          const passDoorX = cx + 8;
          const passDoorY = cy + 22;
          const hoodX = cx + 76;
          if (bt < 0.52) {
            const k = bt / 0.52;
            let dx, dy, mx, my, wDir;
            if (ac.startPY < cy - 6) {
              if (k < 0.56) {
                const sk = k / 0.56;
                dx = (ac.startPX - 16) + ((hoodX - 4) - (ac.startPX - 16)) * sk;
                dy = ac.startPY + ((cy - 2) - ac.startPY) * sk;
                mx = (ac.startPX + 16) + ((hoodX + 14) - (ac.startPX + 16)) * sk;
                my = ac.startPY + ((cy + 4) - ac.startPY) * sk;
                wDir = "right";
              } else {
                const sk = (k - 0.56) / 0.44;
                dx = (hoodX - 4) + ((passDoorX - 18) - (hoodX - 4)) * sk;
                dy = (cy - 2) + (passDoorY - (cy - 2)) * sk;
                mx = (hoodX + 14) + ((passDoorX + 18) - (hoodX + 14)) * sk;
                my = (cy + 4) + ((passDoorY - 2) - (cy + 4)) * sk;
                wDir = "left";
              }
            } else {
              dx = ac.startPX - 16 + (passDoorX - 18 - (ac.startPX - 16)) * k;
              dy = ac.startPY + (passDoorY - ac.startPY) * k;
              mx = ac.startPX + 16 + (passDoorX + 18 - (ac.startPX + 16)) * k;
              my = ac.startPY + (passDoorY - 2 - ac.startPY) * k;
              wDir = "up";
            }
            drawTayaBeforeCar = dy <= cy + 2;
            drawSergeyBeforeCar = my <= cy + 2;
            tDraw = (c) => S.drawCharacter(c, "taya", dx - 16, dy - 46, 2, wf, season, false, wDir, { t });
            sDraw = (c) => S.drawCharacter(c, "sergey", mx - 16, my - 46, 2, wf, season, false, wDir, { t });
          } else if (bt < 1.05) {
            doorState = "pass_open";
            tDraw = (c) => S.drawCharacter(c, "taya", passDoorX - 18 - 16, passDoorY - 46, 2, 0, season, false, "right", { t });
            sDraw = (c) => S.drawCharacter(c, "sergey", passDoorX + 18 - 16, passDoorY - 2 - 46, 2, 0, season, false, "left", { t });
          } else if (bt < 1.52) {
            const k = (bt - 1.05) / 0.47;
            doorState = k < 0.82 ? "pass_open" : "dasha_in";
            if (k >= 0.82) suspBounce = 1;
            if (k < 0.82) {
              const dy = passDoorY - k * 16;
              tDraw = (c) => S.drawCharacter(c, "taya", passDoorX - 18 + 15 * k - 16, dy - 46, 2, wf, season, false, "up", { t });
            }
            sDraw = (c) => S.drawCharacter(c, "sergey", passDoorX + 16 - 16, passDoorY - 4 - 46, 2, 0, season, false, "left", { t });
          } else if (bt < 2.18) {
            const k = (bt - 1.52) / 0.66;
            doorState = bt >= 2.12 ? "driver_open_dasha_in" : "dasha_in";
            let mx, my, mDir;
            const hoodX = cx + 76;
            if (k < 0.42) {
              const sk = k / 0.42;
              mx = (passDoorX + 16) + (hoodX - (passDoorX + 16)) * sk;
              my = (passDoorY - 4) + ((cy + 2) - (passDoorY - 4)) * sk;
              mDir = "right";
            } else if (k < 0.72) {
              const sk = (k - 0.42) / 0.30;
              mx = hoodX;
              my = (cy + 2) + ((cy - 22) - (cy + 2)) * sk;
              mDir = "up";
              drawSergeyBeforeCar = sk > 0.4;
            } else {
              const sk = (k - 0.72) / 0.28;
              mx = hoodX + ((cx + 8) - hoodX) * sk;
              my = cy - 22;
              mDir = "left";
              drawSergeyBeforeCar = true;
            }
            sDraw = (c) => S.drawCharacter(c, "sergey", mx - 16, my - 46, 2, wf, season, false, mDir, { t });
          } else {
            const k = (bt - 2.18) / 0.37;
            doorState = k < 0.75 ? "driver_open_dasha_in" : "both_in";
            suspBounce = k >= 0.75 ? 1 : 0;
            if (k < 0.75) {
              drawSergeyBeforeCar = true;
              sDraw = (c) => S.drawCharacter(c, "sergey", cx + 8 - 16, (cy - 20 + k * 8) - 46, 2, 0, season, false, "down", { t });
            }
          }
        } else {
          // Машина смотрит ВЛЕВО (леворульная!): дальняя дверь (cy-22) = пассажирская (Тая), ближняя (cy+22) = водительская (Серёжа)
          const bt = ac.t - ac.pullDur;
          const farDoorX = cx - 8;
          const farDoorY = cy - 22;
          const nearDoorX = cx - 8;
          const nearDoorY = cy + 22;
          const hoodX = cx - 76;
          if (bt < 0.52) {
            const k = bt / 0.52;
            let dx, dy, mx, my, wDir;
            if (ac.startPY > cy - 6) {
              if (k < 0.56) {
                const sk = k / 0.56;
                dx = (ac.startPX - 16) + ((hoodX - 6) - (ac.startPX - 16)) * sk;
                dy = ac.startPY + ((cy - 4) - ac.startPY) * sk;
                mx = (ac.startPX + 16) + ((hoodX + 12) - (ac.startPX + 16)) * sk;
                my = ac.startPY + ((cy + 2) - ac.startPY) * sk;
                wDir = "left";
              } else {
                const sk = (k - 0.56) / 0.44;
                dx = (hoodX - 6) + ((farDoorX - 14) - (hoodX - 6)) * sk;
                dy = (cy - 4) + (farDoorY - (cy - 4)) * sk;
                mx = (hoodX + 12) + ((farDoorX + 16) - (hoodX + 12)) * sk;
                my = (cy + 2) + (farDoorY - (cy + 2)) * sk;
                wDir = "right";
              }
            } else {
              dx = (ac.startPX - 16) + ((farDoorX - 14) - (ac.startPX - 16)) * k;
              dy = ac.startPY + (farDoorY - ac.startPY) * k;
              mx = (ac.startPX + 16) + ((farDoorX + 16) - (ac.startPX + 16)) * k;
              my = ac.startPY + (farDoorY - ac.startPY) * k;
              wDir = "down";
            }
            drawTayaBeforeCar = dy <= cy + 2;
            drawSergeyBeforeCar = my <= cy + 2;
            tDraw = (c) => S.drawCharacter(c, "taya", dx - 16, dy - 46, 2, wf, season, false, wDir, { t });
            sDraw = (c) => S.drawCharacter(c, "sergey", mx - 16, my - 46, 2, wf, season, false, wDir, { t });
          } else if (bt < 1.05) {
            doorState = "far_open";
            drawTayaBeforeCar = true;
            drawSergeyBeforeCar = true;
            tDraw = (c) => S.drawCharacter(c, "taya", farDoorX - 14 - 16, farDoorY - 46, 2, 0, season, false, "right", { t });
            sDraw = (c) => S.drawCharacter(c, "sergey", farDoorX + 16 - 16, farDoorY - 46, 2, 0, season, false, "left", { t });
          } else if (bt < 1.52) {
            const k = (bt - 1.05) / 0.47;
            doorState = k < 0.82 ? "far_open" : "dasha_in";
            if (k >= 0.82) suspBounce = 1;
            if (k < 0.82) {
              drawTayaBeforeCar = true;
              const dy = farDoorY + k * 8;
              tDraw = (c) => S.drawCharacter(c, "taya", farDoorX - 14 + 12 * k - 16, dy - 46, 2, wf, season, false, "down", { t });
            }
            drawSergeyBeforeCar = true;
            sDraw = (c) => S.drawCharacter(c, "sergey", farDoorX + 14 - 16, farDoorY - 46, 2, 0, season, false, "left", { t });
          } else if (bt < 2.18) {
            const k = (bt - 1.52) / 0.66;
            doorState = bt >= 2.12 ? "near_open_dasha_in" : "dasha_in";
            let mx, my, mDir;
            if (k < 0.38) {
              const sk = k / 0.38;
              mx = (farDoorX + 14) + (hoodX - (farDoorX + 14)) * sk;
              my = farDoorY + ((cy - 16) - farDoorY) * sk;
              mDir = "left";
            } else if (k < 0.68) {
              const sk = (k - 0.38) / 0.30;
              mx = hoodX;
              my = (cy - 16) + ((cy + 16) - (cy - 16)) * sk;
              mDir = "down";
            } else {
              const sk = (k - 0.68) / 0.32;
              mx = hoodX + ((nearDoorX + 10) - hoodX) * sk;
              my = (cy + 16) + (nearDoorY - (cy + 16)) * sk;
              mDir = "right";
            }
            drawSergeyBeforeCar = my <= cy + 2;
            sDraw = (c) => S.drawCharacter(c, "sergey", mx - 16, my - 46, 2, wf, season, false, mDir, { t });
          } else {
            const k = (bt - 2.18) / 0.37;
            doorState = k < 0.75 ? "near_open_dasha_in" : "both_in";
            suspBounce = k >= 0.75 ? 1 : 0;
            if (k < 0.75) {
              sDraw = (c) => S.drawCharacter(c, "sergey", nearDoorX + 8 * (1 - k) - 16, (nearDoorY - k * 14) - 46, 2, wf, season, false, "up", { t });
            }
          }
        }
      } else if (sgn > 0) {
        // Кат-сцена высадки ВПРАВО: Серёжа выходит из дальней водительской двери, обходит капот и подаёт руку Тае у ближней пассажирской двери!
        const k = ac.t / Math.max(0.01, ac.dur);
        const passDoorX = cx + 8;
        const passDoorY = cy + 24;
        const hoodX = cx + 76;
        if (k < 0.35) {
          doorState = k < 0.16 ? "driver_open_dasha_in" : "dasha_in";
          drawSergeyBeforeCar = true;
          const sk = k / 0.35;
          const mx = (cx + 8) + (hoodX - (cx + 8)) * sk;
          sDraw = (c) => S.drawCharacter(c, "sergey", mx - 16, cy - 22 - 46, 2, wf, season, false, "right", { t });
        } else if (k < 0.65) {
          doorState = "dasha_in";
          const sk = (k - 0.35) / 0.30;
          const mx = hoodX + ((passDoorX + 18) - hoodX) * sk;
          const my = (cy - 10) + (passDoorY - (cy - 10)) * sk;
          drawSergeyBeforeCar = my <= cy;
          sDraw = (c) => S.drawCharacter(c, "sergey", mx - 16, my - 46, 2, wf, season, false, "left", { t });
        } else {
          doorState = k < 0.90 ? "pass_open" : "closed";
          const sk = Math.min(1, (k - 0.65) / 0.32);
          let dx, dy, mx, my, outDir;
          if (ac.endY < cy) {
            if (sk < 0.52) {
              const uk = sk / 0.52;
              dx = (passDoorX - 6) + ((hoodX - 4) - (passDoorX - 6)) * uk;
              dy = (cy + 20) + ((cy + 4) - (cy + 20)) * uk;
              mx = (passDoorX + 18) + ((hoodX + 14) - (passDoorX + 18)) * uk;
              my = passDoorY + ((cy - 2) - passDoorY) * uk;
              outDir = "right";
            } else {
              const uk = (sk - 0.52) / 0.48;
              dx = (hoodX - 4) + ((ac.endX - 16) - (hoodX - 4)) * uk;
              dy = (cy + 4) + (ac.endY - (cy + 4)) * uk;
              mx = (hoodX + 14) + ((ac.endX + 16) - (hoodX + 14)) * uk;
              my = (cy - 2) + (ac.endY - (cy - 2)) * uk;
              outDir = sk < 0.88 ? "up" : "down";
            }
          } else {
            dy = (cy + 8) + (ac.endY - (cy + 8)) * sk;
            dx = passDoorX - 8 + (ac.endX - 16 - (passDoorX - 8)) * sk;
            mx = passDoorX + 18 + (ac.endX + 16 - (passDoorX + 18)) * sk;
            my = passDoorY + (ac.endY - passDoorY) * sk;
            outDir = "down";
          }
          drawTayaBeforeCar = dy <= cy + 2;
          drawSergeyBeforeCar = my <= cy + 2;
          tDraw = (c) => S.drawCharacter(c, "taya", dx - 16, dy - 46, 2, sk < 0.85 ? wf : 0, season, false, outDir, { t });
          sDraw = (c) => S.drawCharacter(c, "sergey", mx - 16, my - 46, 2, sk < 0.85 ? wf : 0, season, false, outDir, { t });
        }
      } else {
        // Кат-сцена высадки ВЛЕВО (леворульная!): Серёжа первым выходит из ближней водительской двери (cy+22),
        // обходит капот к дальней пассажирской двери (cy-22), открывает её Тае, и они вдвоём выходят!
        const k = ac.t / Math.max(0.01, ac.dur);
        const nearDoorX = cx - 8;
        const nearDoorY = cy + 24;
        const farDoorX = cx - 8;
        const farDoorY = cy - 22;
        const hoodX = cx - 76;
        if (k < 0.35) {
          doorState = k < 0.16 ? "near_open_dasha_in" : "dasha_in";
          const sk = k / 0.35;
          const mx = nearDoorX + (hoodX - nearDoorX) * sk;
          const my = nearDoorY + ((cy + 10) - nearDoorY) * sk;
          drawSergeyBeforeCar = false;
          sDraw = (c) => S.drawCharacter(c, "sergey", mx - 16, my - 46, 2, wf, season, false, "left", { t });
        } else if (k < 0.65) {
          doorState = "dasha_in";
          const sk = (k - 0.35) / 0.30;
          let mx, my, mDir;
          if (sk < 0.45) {
            const uk = sk / 0.45;
            mx = hoodX;
            my = (cy + 10) + (farDoorY - (cy + 10)) * uk;
            mDir = "up";
          } else {
            const uk = (sk - 0.45) / 0.55;
            mx = hoodX + ((farDoorX + 18) - hoodX) * uk;
            my = farDoorY;
            mDir = "right";
          }
          drawSergeyBeforeCar = my <= cy + 2;
          sDraw = (c) => S.drawCharacter(c, "sergey", mx - 16, my - 46, 2, wf, season, false, mDir, { t });
        } else {
          doorState = k < 0.88 ? "far_open" : "closed";
          const sk = Math.min(1, (k - 0.65) / 0.32);
          let dx, dy, mx, my, outDir;
          if (ac.endY > cy) {
            if (sk < 0.52) {
              const uk = sk / 0.52;
              dx = (farDoorX - 8) + ((hoodX - 6) - (farDoorX - 8)) * uk;
              dy = farDoorY + ((cy + 4) - farDoorY) * uk;
              mx = (farDoorX + 18) + ((hoodX + 12) - (farDoorX + 18)) * uk;
              my = farDoorY + ((cy + 10) - farDoorY) * uk;
              outDir = "left";
            } else {
              const uk = (sk - 0.52) / 0.48;
              dx = (hoodX - 6) + ((ac.endX - 16) - (hoodX - 6)) * uk;
              dy = (cy + 4) + (ac.endY - (cy + 4)) * uk;
              mx = (hoodX + 12) + ((ac.endX + 16) - (hoodX + 12)) * uk;
              my = (cy + 10) + (ac.endY - (cy + 10)) * uk;
              outDir = "down";
            }
          } else {
            dx = (farDoorX - 8) + ((ac.endX - 16) - (farDoorX - 8)) * sk;
            dy = (farDoorY + 4) + (ac.endY - (farDoorY + 4)) * sk;
            mx = (farDoorX + 18) + ((ac.endX + 16) - (farDoorX + 18)) * sk;
            my = farDoorY + (ac.endY - farDoorY) * sk;
            outDir = sk < 0.85 ? "up" : "down";
          }
          drawTayaBeforeCar = dy <= cy + 2;
          drawSergeyBeforeCar = my <= cy + 2;
          tDraw = (c) => S.drawCharacter(c, "taya", dx - 16, dy - 46, 2, sk < 0.85 ? wf : 0, season, false, outDir, { t });
          sDraw = (c) => S.drawCharacter(c, "sergey", mx - 16, my - 46, 2, sk < 0.85 ? wf : 0, season, false, outDir, { t });
        }
      }

      if (drawTayaBeforeCar && tDraw) {
        actors.push({ x: cx, y: cy - 7, draw: tDraw });
      }
      if (drawSergeyBeforeCar && sDraw) {
        actors.push({ x: cx, y: cy - 6, draw: sDraw });
      }
      actors.push({
        x: cx,
        y: cy + 2,
        draw: (c) => S.drawCar8(c, cx, cy, 2.4, tcar.col, ac.sideDir, {
          snow: season === "winter",
          people: doorState === "both_in",
          doorState,
          suspBounce,
          moving: ac.kind === "car_board" && ac.t < ac.pullDur,
          wheelPhase: tcar.wheelPhase || 0,
          t,
        }),
      });
      if (!drawSergeyBeforeCar && sDraw) {
        actors.push({ x: cx, y: cy + 26, draw: sDraw });
      }
      if (!drawTayaBeforeCar && tDraw) {
        actors.push({ x: cx, y: cy + 28, draw: tDraw });
      }
    } else if (ac && ac.kind === "door_enter") {
      // РЕАЛИСТИЧНЫЙ ВХОД В ЗДАНИЕ: подходят к крыльцу -> двери открываются -> Серёжа пропускает Таю в тёплый свет -> заходит следом!
      const season = TW.seasonAt(ac.doorX, ac.doorY);
      const wf = (Math.floor(ac.t * 10) % 4) + 1;
      actors.push({
        x: ac.doorX,
        y: ac.doorY + 4,
        draw: (c) => {
          if (ac.t < 0.42) {
            const k = ac.t / 0.42;
            const dx = ac.startX - 14 + ((ac.doorX - 8) - (ac.startX - 14)) * k;
            const dy = ac.startY + (ac.doorY - ac.startY) * k;
            const mx = ac.startX + 14 + ((ac.doorX + 16) - (ac.startX + 14)) * k;
            const my = ac.startY + ((ac.doorY + 2) - ac.startY) * k;
            S.drawCharacter(c, "taya", dx - 16, dy - 46, 2, wf, season, false, "up", { t });
            S.drawCharacter(c, "sergey", mx - 16, my - 46, 2, wf, season, false, "up", { t });
          } else if (ac.t < 0.88) {
            // Серёжа придерживает открытую дверь, Тая перед светящимся входом
            S.drawCharacter(c, "taya", ac.doorX - 4 - 16, ac.doorY - 2 - 46, 2, 0, season, false, "up", { t });
            S.drawCharacter(c, "sergey", ac.doorX + 18 - 16, ac.doorY + 2 - 46, 2, 0, season, false, "left", { t });
          } else {
            const k = (ac.t - 0.88) / Math.max(0.01, ac.dur - 0.88);
            if (k < 0.65) {
              const dk = k / 0.65;
              c.save();
              c.globalAlpha = Math.max(0.15, 1 - dk * 0.85);
              S.drawCharacter(c, "taya", ac.doorX - 2 - 16, (ac.doorY - 2 - dk * 14) - 46, 2, wf, season, false, "up", { t });
              c.restore();
            }
            const mk = Math.max(0, (k - 0.22) / 0.78);
            c.save();
            c.globalAlpha = Math.max(0.2, 1 - mk * 0.85);
            const mx = (ac.doorX + 18) + (ac.doorX - (ac.doorX + 18)) * mk;
            const my = (ac.doorY + 2) - mk * 14;
            S.drawCharacter(c, "sergey", mx - 16, my - 46, 2, wf, season, false, "up", { t });
            c.restore();
          }
        },
      });
    } else if (cs) {
      playerSortX = cs.x;
      playerSortY = cs.y + 6;
      const drawBenchScene = (c) => {
        const bx = Math.round(cs.x / 2) * 2;
        const by = Math.round(cs.y / 2) * 2;
        if (S.drawSitLieCharacter) {
          S.drawSitLieCharacter(c, "taya", "sit", bx - 11, by - 4, 2, "summer", t, "right");
          S.drawSitLieCharacter(c, "sergey", "sit", bx + 11, by - 4, 2, "summer", t, "left");
        } else {
          S.drawCharacter(c, "taya", bx - 24, by - 38, 2, 0, "summer", false, "down");
          S.drawCharacter(c, "sergey", bx, by - 38, 2, 0, "summer", false, "down");
        }
        S.drawPixelHeart(c, bx - 6, by - 60 + Math.round(Math.sin(t * 5) * 2), 2, "#ff4d6d", "#ffe07d");
      };
      if (isHdChars) hiResDrawList.push(drawBenchScene);
      actors.push({
        x: cs.x,
        y: cs.y + 6,
        hiRes: isHdChars,
        draw: drawBenchScene,
      });
    } else if (state.worldPose && !state.interior) {
      // ЖИВОЙ ОТДЫХ НА КАРТЕ: сидим на любой лавочке, сидим или валяемся на лужайке, снежные ангелы, танец в беседке!
      const wp = state.worldPose;
      const bx = Math.round(wp.x / 2) * 2;
      const by = Math.round(wp.y / 2) * 2;
      const season = TW.seasonAt(bx, by);
      playerSortX = bx;
      playerSortY = by + 6;
      actors.push({
        x: bx,
        y: by + 6,
        draw: (c) => {
          if (wp.kind === "snow_angels") {
            const saOff = S.getSnowAngelOffsets ? S.getSnowAngelOffsets(wp.imprint || wp) : { dOx: -17, dOy: 0, mOx: 17, mOy: 0 };
            if (S.drawSnowAngelCharacter) {
              S.drawSnowAngelCharacter(c, "taya", bx + saOff.dOx * 2, by + saOff.dOy * 2, 2, t);
              S.drawSnowAngelCharacter(c, "sergey", bx + saOff.mOx * 2, by + saOff.mOy * 2, 2, t);
            }
            S.drawPixelHeart(c, bx - 6, by - 46 + Math.round(Math.sin(t * 4.5) * 2), 2, "#ff4d6d", "#ffd0d9");
          } else if (wp.kind === "lawn_sit" || wp.kind === "lawn_lie") {
            const isLie = wp.kind === "lawn_lie";
            if (S.drawPicnicBlanket) S.drawPicnicBlanket(c, bx, by + 2, 2, season, isLie);
            S.drawSitLieCharacter(c, "taya", isLie ? "lie" : "sit", bx - (isLie ? 17 : 12), by + (isLie ? 6 : 2), 2, season, t, isLie ? undefined : "right");
            S.drawSitLieCharacter(c, "sergey", isLie ? "lie" : "sit", bx + (isLie ? 17 : 12), by + (isLie ? 6 : 2), 2, season, t, isLie ? undefined : "left");
            if (!isLie && state.carryingTreat && S.drawHeldTreat) {
              S.drawHeldTreat(c, bx, by - 8, 2, state.carryingTreat, t);
            }
            S.drawPixelHeart(c, bx - 6, by - (isLie ? 52 : 58) + Math.round(Math.sin(t * 4.2) * 2), 2, "#ff4d6d", "#ffd0d9");
          } else if (wp.kind === "bench_sit") {
            const sitOff = wp.stage === 1 ? 10 : 12;
            S.drawSitLieCharacter(c, "taya", "sit", bx - sitOff, by - 4, 2, season, t, "right");
            S.drawSitLieCharacter(c, "sergey", "sit", bx + sitOff, by - 4, 2, season, t, "left");
            if (state.carryingTreat && S.drawHeldTreat) {
              S.drawHeldTreat(c, bx - 24, by - 14, 2, state.carryingTreat, t);
            }
            S.drawPixelHeart(c, bx - 6, by - 62 + Math.round(Math.sin(t * 4.8) * 2), 2, "#ff4d6d", "#ffe07d");
          } else if (wp.kind === "swing_sit") {
            const sw = Math.round(Math.sin(t * 3.4) * 5);
            const lift = -Math.round(Math.abs(Math.sin(t * 3.4)) * 3);
            S.drawSitLieCharacter(c, "taya", "sit", bx - 11 + sw, by - 4 + lift, 2, season, t, "right");
            S.drawSitLieCharacter(c, "sergey", "sit", bx + 11 + sw, by - 4 + lift, 2, season, t, "left");
            S.drawPixelHeart(c, bx - 6 + sw, by - 64 + lift, 2, "#ff4d6d", "#ffd0d9");
          } else if (wp.kind === "gazebo_dance") {
            const sway = Math.round(Math.sin(t * 2.6) * 4);
            S.drawCharacter(c, "taya", bx - 10 + sway - 16, by - 46, 2, 0, season, false, "right", { t });
            S.drawCharacter(c, "sergey", bx + 10 + sway - 16, by - 46, 2, 0, season, false, "left", { t });
            reportActor("taya", bx - 10 + sway, by, 56, true);
            reportActor("sergey", bx + 10 + sway, by, 56, true);
            S.drawPixelHeart(c, bx - 6 + sway, by - 62 + Math.round(Math.cos(t * 4) * 2), 2, "#ff4d6d", "#ffe07d");
          }
          if (trailRain.open > 0.005 && wp.kind !== "snow_angels") {
            drawPairUmbrella(c, trailRain.open);
          }
        },
      });
    } else if (tcar.driving) {
      const drvAng = typeof tcar.angle === "number" ? tcar.angle : ((tcar.dir8 || 0) * Math.PI) / 4;
      actors.push({
        x: state.player.x,
        y: getCarSortY(state.player.y, drvAng),
        draw: (c) => {
          const cx = Math.round(state.player.x / 2) * 2;
          const cy = Math.round(state.player.y / 2) * 2;
          const isWin = TW.seasonAt(state.player.x, state.player.y) === "winter";
          const carSpd = Math.hypot(tcar.vx || 0, tcar.vy || 0);
          S.drawCar8(c, cx, cy, 2.4, tcar.col, tcar.dir8 || 0, {
            snow: isWin,
            people: true,
            angle: tcar.angle,
            moving: carSpd > 14,
            wheelPhase: tcar.wheelPhase || 0,
            brake: Boolean(tcar.brake),
            hornPulse: tcar.hornPulse || 0,
            t,
          });
        },
      });
    } else {
      const drawCoupleFn = (c) => drawCoupleOnMap(c, t, false);
      if (isHdChars) hiResDrawList.push(drawCoupleFn);
      actors.push({
        x: state.player.x,
        y: state.player.y + 1,
        hiRes: isHdChars,
        draw: drawCoupleFn,
      });
    }

    if (state.mapSparks.length) {
      actors.push({
        x: state.player.x,
        y: TW.H + 100,
        draw: (c) => {
          state.mapSparks.forEach((sp) => {
            if (sp.heart && S) {
              S.drawPixelHeart(c, Math.round(sp.x / 2) * 2, Math.round(sp.y / 2) * 2, 2, sp.col, "#ffd0d9");
            } else {
              const sz = sp.size || 4;
              c.fillStyle = sp.col;
              c.fillRect(Math.round(sp.x / 2) * 2, Math.round(sp.y / 2) * 2, sz, sz);
            }
          });
        },
      });
    }

    if (state.dialogue.active && state.dialogue.actor) {
      const nAct = state.dialogue.actor;
      const nx = (typeof nAct.cx === "number" ? nAct.cx : nAct.x) + (nAct.dodgeX || 0);
      const ny = (typeof nAct.cy === "number" ? nAct.cy : nAct.y) + (nAct.dodgeY || 0);
      if (Number.isFinite(nx + ny)) {
        reportActor(nAct.id ? `npc:${nAct.id}` : "npc", nx, ny, 58, true);
        actors.push({
          x: nx,
          y: Math.round(ny) - 0.1,
          draw: (c) => drawSpeakerBackGlow(c, 2 * Math.round(nx / 2), 2 * Math.round(ny / 2), "npc", t, 2),
        });
      }
    }

    const curActiveQuestId = getActiveQuestId();
    const weatherStep = gameSettings.weather === "low" ? 4 : (gameSettings.weather === "medium" ? 2 : 1);
    const isCalmWeather = false;
    // Прямой рендер открытого мира в видимый #map-canvas (без промежуточного off-DOM буфера mapPixCanvas!)
    TW.draw(ctx, camX, camY, viewW, viewH, t, {
      actors,
      openedChests: state.trail.opened,
      nextChest: nextChestIdx,
      nearSpotId: state.nearSpot ? state.nearSpot.id : null,
      walkFromS: state.trail.targetS != null ? state.trail.s : null,
      walkToS: state.trail.targetS,
      story: state.story,
      activeQuestId: curActiveQuestId,
      isChestLocked: () => false,
      waypoint: state.trail.waypoint,
      openDoor: openDoorInfo,
      hideNpcs: Boolean(state.cinematic && state.cinematic.hideNpcs),
      scaleX: zx,
      scaleY: zy,
      rainLevel: trailRain.level,
      calm: isCalmWeather,
      quality: weatherStep,
      weatherStep,
    });

    if ((cs && cs.kind === "july_bench") || state.debugCollisions) {
      ctx.save();
      ctx.setTransform(zx, 0, 0, zy, 0, 0);
      ctx.imageSmoothingEnabled = false;
      if (cs && cs.kind === "july_bench") {
        ctx.fillStyle = "rgba(255, 140, 60, 0.18)";
        ctx.fillRect(0, 0, viewW + 4, viewH + 4);
      }
      if (state.debugCollisions) {
        drawDebugCollisionsWorld(ctx, camX, camY, viewW, viewH);
      }
      ctx.restore();
    }

    CrispText.begin(camX, camY, viewW, viewH);
    drawSlapEmotePopText();
    if (state.debugCollisions) {
      const spdNow = Math.round(Math.hypot(tcar.vx || 0, tcar.vy || 0));
      const obsCnt = (TW.getObstacles && TW.getObstacles().length) || 0;
      CrispText.tag(
        camX + viewW * 0.5,
        camY + 54,
        `DEBUG КОЛЛИЗИИ: ${obsCnt} ОБЪЕКТОВ • X:${Math.round(state.player.x)} Y:${Math.round(state.player.y)}${tcar.driving ? ` • V:${spdNow}${tcar.drifting ? " ДРИФТ" : ""}` : ""}`,
        "#00f0ff",
        "#ffffff",
        "rgba(12, 18, 28, 0.88)"
      );
    }

    ctx.save();
    ctx.setTransform(zx, 0, 0, zy, 0, 0);
    ctx.imageSmoothingEnabled = false;
    TW.drawOverlay(ctx, camX, camY, viewW, viewH, t, {
      nearSpotId: state.nearSpot ? state.nearSpot.id : null,
      nextChest: nextChestIdx,
      story: state.story,
      activeQuestId: curActiveQuestId,
      isChestLocked: () => false,
      waypoint: (state.cinematic || !gameSettings.showHints) ? null : state.trail.waypoint,
      skipCrispText: Boolean(state.cinematic),
      rainLevel: trailRain.level,
      calm: isCalmWeather,
      quality: weatherStep,
      weatherStep,
    });
    ctx.restore();
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    // Обновляем живую пиксельную мини-карту открытого города!
    const mini = $("minimap-canvas");
    if (mini && typeof TW.drawMinimap === "function") {
      const mctx = mini.getContext("2d");
      if (mctx) {
        TW.drawMinimap(mctx, mini.width, mini.height, {
          px: state.player.x,
          py: state.player.y,
          carPos: trailCarPos(),
          driving: tcar.driving,
          opened: state.trail.opened,
          waypoint: state.trail.waypoint,
          diaryPending: !state.story.diaryFound,
        });
      }
    }

    if (!cs && !state.cinematic && !tcar.driving && !isCarCutscene && gameSettings.showNames) {
      // Белые пиксельные имена «Серёжа» и «Тая» над парой через CrispText (с проверкой перекрытия зданиями!)
      const p = state.player;
      const wp = state.worldPose;
      const boyLbl = DATA.meta.boyName || "Серёжа";
      const girlLbl = DATA.meta.girlName || "Тая";
      const nameDepth = wp ? playerSortY : p.y + 1;
      const putHeroName = (x, y, text) => {
        const liftY = y - 20 * smoothCover(trailRain.open);
        if (!TW.isNameOccluded || !TW.isNameOccluded(x, liftY, nameDepth)) {
          CrispText.label(x, liftY, text, { color: "#ffffff", size: 12 });
        }
      };
      if (wp && !state.interior) {
        const wx = Math.round(wp.x / 2) * 2;
        const wy = Math.round(wp.y / 2) * 2 - (wp.kind === "lawn_lie" || wp.kind === "snow_angels" ? 42 : 54);
        if (wp.kind === "snow_angels" && S && S.getSnowAngelOffsets) {
          const saOff = S.getSnowAngelOffsets(wp.imprint || wp);
          putHeroName(wx + saOff.dOx * 2, wy + saOff.dOy * 2, girlLbl);
          putHeroName(wx + saOff.mOx * 2, wy + saOff.mOy * 2, boyLbl);
        } else {
          const dxLbl = wp.kind === "snow_angels" ? 34 : 20;
          putHeroName(wx - dxLbl, wy, girlLbl);
          putHeroName(wx + dxLbl, wy, boyLbl);
        }
      } else if (state.emote && S && S.getEmoteCoupleLayout) {
        const dir = p.dir || "down";
        const bShift = getCoupleBankShift(p.x, p.y, dir);
        const wx = Math.round((p.x + bShift) / 2) * 2;
        const py = Math.round(p.y / 2) * 2;
        const lay = S.getEmoteCoupleLayout(wx, py, 2, state.emote);
        let dLx = lay.dCx;
        let mLx = lay.mCx;
        if (Math.abs(dLx - mLx) < 42) {
          const midX = (dLx + mLx) * 0.5;
          const dSign = dLx <= mLx ? -1 : 1;
          dLx = midX + dSign * 21;
          mLx = midX - dSign * 21;
        }
        putHeroName(Math.round(dLx), Math.round(lay.dFootY) - 56, girlLbl);
        putHeroName(Math.round(mLx), Math.round(lay.mFootY) - 56, boyLbl);
      } else {
        const dir = p.dir || "down";
        const bShift = getCoupleBankShift(p.x, p.y, dir);
        const wx = Math.round((p.x + bShift) / 2) * 2;
        const wy = Math.round(p.y / 2) * 2 - 56;
        if (!state.dialogueSeq && (dir === "left" || dir === "right")) {
          const lead = dir === "right" ? 1 : -1;
          putHeroName(wx + lead * 22, wy - 4, boyLbl);
          putHeroName(wx - lead * 22, wy + 4, girlLbl);
        } else {
          putHeroName(wx - 22, wy, girlLbl);
          putHeroName(wx + 22, wy, boyLbl);
        }
      }
    }
  }

  function bindTrailHud() {
    const btnNext = $("btn-trail-next");
    const btnPrev = $("btn-trail-prev");
    const btnFin = $("btn-trail-finale");
    const btnHome = $("btn-trail-home");

    const tabQuests = $("tab-btn-quests");
    const tabAlbums = $("tab-btn-albums");
    const setTab = (tab) => {
      state.trail.panelTab = tab;
      if (tabQuests) {
        tabQuests.classList.toggle("is-active", tab === "quests");
        tabQuests.setAttribute("aria-selected", tab === "quests" ? "true" : "false");
      }
      if (tabAlbums) {
        tabAlbums.classList.toggle("is-active", tab === "albums");
        tabAlbums.setAttribute("aria-selected", tab === "albums" ? "true" : "false");
      }
      renderTrailChaptersUI(true);
    };
    if (tabQuests) tabQuests.addEventListener("click", () => { playSfx("click"); setTab("quests"); });
    if (tabAlbums) tabAlbums.addEventListener("click", () => { playSfx("click"); setTab("albums"); });

    // Клик по мини-карте ставит золотую GPS-метку в любой точке города!
    const mini = $("minimap-canvas");
    if (mini) {
      mini.addEventListener("click", (e) => {
        if (!window.TrailWorld || state.interior) return;
        const rect = mini.getBoundingClientRect();
        const fx = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
        const fy = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)));
        const wx = Math.round(fx * window.TrailWorld.W);
        const wy = Math.round(fy * window.TrailWorld.H);
        const dist = window.TrailWorld.districtAt ? window.TrailWorld.districtAt(wx, wy) : { name: "Точка на карте" };
        playSfx("click");
        pinWaypoint(wx, wy, dist.name, "custom");
        setSpeech(`Поставил метку: ${dist.name}!`, 2.6, "sergey", "happy");
      });
    }

    const btnDiaryToggle = $("btn-diary-toggle");
    const btnDiaryClose = $("btn-diary-close");
    const diaryHead = $("trail-chapters-head");
    if (btnDiaryToggle) {
      btnDiaryToggle.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        playSfx("click");
        setDiaryMobileOpen(true);
      });
    }
    if (btnDiaryClose) {
      btnDiaryClose.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        playSfx("click");
        setDiaryMobileOpen(false);
      });
    }
    if (diaryHead) {
      diaryHead.addEventListener("click", (e) => {
        if (!isCollapsibleDiaryMode()) return;
        e.preventDefault();
        playSfx("click");
        setDiaryMobileOpen(false);
      });
    }

    const guideNote = $("diary-guide-note");
    if (guideNote) {
      guideNote.addEventListener("click", () => {
        if (!window.TrailWorld || state.actionCutscene) return;
        playSfx("click");
        setDiaryMobileOpen(false);
        if (!state.story.diaryFound && window.TrailWorld.DIARY_POS) {
          const dp = window.TrailWorld.DIARY_POS;
          const dSpot = window.TrailWorld.spots.find((sp) => sp.id === "story-diary" || sp.storyId === "diary");
          pinWaypoint(dp.x, dp.y, "Дневник истории", "story-diary");
          walkOpenWorldTo(dp.x, dp.y, dSpot);
          return;
        }
        const qs = getOpenWorldQuests();
        const nextQ = qs.find((q) => !q.done);
        if (nextQ) {
          pinWaypoint(nextQ.x, nextQ.y, nextQ.label, nextQ.id);
          setSpeech(`${nextQ.note}`, 3.0, "sergey", "love");
        } else {
          goToFinale();
        }
      });
    }

    if (btnNext) {
      btnNext.addEventListener("click", () => {
        if (!window.TrailWorld || state.actionCutscene) return;
        playSfx("click");
        setDiaryMobileOpen(false);
        if (!state.story.diaryFound && (!state.trail.waypoint || state.trail.waypoint.id === "story-diary") && window.TrailWorld.DIARY_POS) {
          const dp = window.TrailWorld.DIARY_POS;
          const dSpot = window.TrailWorld.spots.find((sp) => sp.id === "story-diary" || sp.storyId === "diary");
          pinWaypoint(dp.x, dp.y, "Дневник истории", "story-diary");
          walkOpenWorldTo(dp.x, dp.y, dSpot);
          setSpeech("Идём за нашим «Дневником истории»!", 2.6, "taya", "love");
          return;
        }
        const qs = getOpenWorldQuests();
        const pin = state.trail.waypoint;
        const nextQ = pin ? qs.find((q) => q.id === pin.id) || pin : qs.find((q) => !q.done);
        if (nextQ) {
          pinWaypoint(nextQ.x, nextQ.y, nextQ.label, nextQ.id);
          const chest = /^chest-(\d+)$/.exec(nextQ.id);
          const spot = chest ? window.TrailWorld.getChestSpot(Number(chest[1])) : nextQ.spot;
          walkOpenWorldTo(nextQ.x, nextQ.y, spot);
          setSpeech(`${state.trailCar.driving ? "Едем" : "Идём"} к цели: ${nextQ.label}`, 2.8, "taya", "happy");
        } else {
          goToFinale();
        }
      });
    }
    if (btnPrev) {
      btnPrev.addEventListener("click", () => {
        if (!window.TrailWorld || state.actionCutscene) return;
        playSfx("click");
        setDiaryMobileOpen(false);
        toggleTrailCar();
      });
    }
    if (btnFin) {
      btnFin.addEventListener("click", () => {
        playSfx("click");
        goToFinale();
      });
    }
    if (btnHome) {
      btnHome.addEventListener("click", () => {
        playSfx("click");
        runSceneTransition(() => showScreen("title"));
      });
    }

    const S = window.PixelSprites;
    if ($("rotate-couple") && S && S.renderRotateCouple) {
      S.renderRotateCouple($("rotate-couple"), 0, "summer");
    }
  }

  function getInteractiveSpots() {
    return window.TrailWorld ? window.TrailWorld.spots : [];
  }

  // Прямой рендер в видимый #map-canvas (без промежуточного off-DOM буфера mapPixCanvas!)
  function startMapLoop() {
    if (state.mapAnimId) return;
    const canvas = $("map-canvas");
    const ctx = canvas.getContext("2d");
    const mini = $("minimap-canvas");
    const mctx = mini.getContext("2d");
    let lastTs = performance.now();
    let elapsed = 0;

    let lastCW = 0;
    let lastCH = 0;
    let lastPS = 0;
    let lastWorldW = 0;
    let lastWorldH = 0;
    let lastIsInt = false;

    function getCurrentWorldW() {
      if (state.interior && state.interior.room) return state.interior.room.w;
      return window.TrailWorld ? window.TrailWorld.W : WORLD.w;
    }

    function getCurrentWorldH() {
      if (state.interior && state.interior.room) return state.interior.room.h;
      return window.TrailWorld ? window.TrailWorld.H : WORLD.h;
    }

    // Честный целый масштаб для интерьеров (Вариант 2А):
    // 1920x1080 -> 2x (960x540), 2560x1300 -> 2x (1280x650), iPhone 844x390 -> 1x (844x390) => 0 чёрных полос!
    function pickInteriorScale(cw, ch, rw, rh) {
      const minK = (cw >= 1100 && ch >= 640) ? 2 : 1;
      const k = Math.max(minK, Math.ceil(cw / Math.max(1, rw)), Math.ceil(ch / Math.max(1, rh)));
      return Math.max(1, Math.min(4, k));
    }

    function resize() {
      const cw = canvas.clientWidth || window.innerWidth;
      const ch = canvas.clientHeight || window.innerHeight;
      const isInt = Boolean(state.interior && state.interior.room);
      const ww = getCurrentWorldW();
      const wh = getCurrentWorldH();
      if (isInt) {
        const kInt = pickInteriorScale(cw, ch, ww, wh);
        lastCW = cw;
        lastCH = ch;
        lastPS = kInt;
        lastWorldW = ww;
        lastWorldH = wh;
        lastIsInt = true;
        const vw = Math.min(ww, Math.max(320, Math.round(cw / kInt / 2) * 2));
        const vh = Math.min(wh, Math.max(180, Math.round(ch / kInt / 2) * 2));
        canvas.width = vw;
        canvas.height = vh;
        state.mapBaseVW = vw;
        state.mapBaseVH = vh;
      } else {
        const maxArtH = Math.floor(wh / 2);
        const { k, effDpr } = pickArtPixelScale(ch, maxArtH);
        lastCW = cw;
        lastCH = ch;
        lastPS = k;
        lastWorldW = ww;
        lastWorldH = wh;
        lastIsInt = false;
        const artW = Math.max(180, Math.round((cw * effDpr) / k));
        const artH = Math.min(maxArtH, Math.max(120, Math.round((ch * effDpr) / k)));
        canvas.width = artW;
        canvas.height = artH;
        state.mapBaseVW = artW * 2;
        state.mapBaseVH = artH * 2;
      }
      CrispText.resizeText(cw, ch);
    }
    resize();
    if (!state.interior) syncPlayerToTrail();
    window._mapResize = resize;
    window.addEventListener("resize", resize);

    function step(ts) {
      if (state.screen !== "map") {
        state.mapAnimId = null;
        return;
      }
      const cw = canvas.clientWidth || window.innerWidth;
      const ch = canvas.clientHeight || window.innerHeight;
      const isInt = Boolean(state.interior && state.interior.room);
      const ww = getCurrentWorldW();
      const wh = getCurrentWorldH();
      const ps = isInt
        ? pickInteriorScale(cw, ch, ww, wh)
        : pickPixelScale(ch, wh);
      if (cw !== lastCW || ch !== lastCH || ps !== lastPS || ww !== lastWorldW || wh !== lastWorldH || isInt !== lastIsInt) {
        resize();
      }
      // В первом RAF метка начала кадра может предшествовать запуску цикла.
      const dt = Math.max(0, Math.min((ts - lastTs) / 1000, 0.05));
      lastTs = ts;
      if (rotationPaused || state.seasonActive) {
        state.mapAnimId = requestAnimationFrame(step);
        return;
      }
      elapsed += dt;

      const vw = state.mapBaseVW || (isInt ? canvas.width : canvas.width * 2);
      const vh = state.mapBaseVH || (isInt ? canvas.height : canvas.height * 2);

      updateDialogue(dt);
      state.camShake = Math.max(0, state.camShake - dt * 28);
      state.damageVignette = Math.max(0, state.damageVignette - dt * 2.4);

      if (isDiaryReading()) {
        // Дневник открыт на мобильном — ставим движение на паузу, фон продолжает рисоваться.
      } else if (state.hitstop > 0) {
        state.hitstop -= dt;
      } else if (state.cinematic) {
        updateCinematic(dt);
        const IApi = getInteriorsApi();
        if (state.interior && IApi && IApi.updateRoomNpcs) {
          IApi.updateRoomNpcs(state.interior.landmark, dt);
        } else if (!state.interior && window.TrailWorld && window.TrailWorld.updateNpcs) {
          window.TrailWorld.updateNpcs(dt, state.player, state.trailCar);
        }
      } else if (state.interior) {
        const IApi = getInteriorsApi();
        if (IApi && IApi.updateRoomNpcs) {
          IApi.updateRoomNpcs(state.interior.landmark, dt);
        }
        if (state.gymLive) {
          updateGymLive(dt);
        } else {
          updatePlayer(dt);
          updateEmote(dt);
        }
      } else {
        updateTrailWalker(dt);
        if (window.TrailWorld && window.TrailWorld.updateNpcs) {
          window.TrailWorld.updateNpcs(dt, state.player, state.trailCar);
        }
      }
      advanceTrailRain(dt);
      updateMapNatureAmbience();
      updateCamera(vw, vh, dt);
      updateProximitySpot();
      if (state.interior) {
        drawInteriorScene(ctx, vw, vh, elapsed);
      } else {
        drawTrailMap(ctx, vw, vh, elapsed);
      }

      state.mapAnimId = requestAnimationFrame(step);
    }

    state.mapAnimId = requestAnimationFrame(step);
  }

  function stopMapLoop() {
    if (state.mapAnimId) {
      cancelAnimationFrame(state.mapAnimId);
      state.mapAnimId = null;
    }
    if (window._mapResize) {
      window.removeEventListener("resize", window._mapResize);
      window._mapResize = null;
    }
    CrispText.clear();
  }

  function updatePlayer(dt) {
    if (state.dialogueSeq || state.overlayActive) {
      state.player.vx = 0;
      state.player.vy = 0;
      state.player.frame = 0;
      for (let i = state.mapSparks.length - 1; i >= 0; i--) {
        const sp = state.mapSparks[i];
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vy += (sp.gravity != null ? sp.gravity : 120) * dt;
        sp.life -= dt;
        if (sp.life <= 0) state.mapSparks.splice(i, 1);
      }
      return;
    }
    const p = state.player;
    let dx = (state.input.right ? 1 : 0) - (state.input.left ? 1 : 0);
    let dy = (state.input.down ? 1 : 0) - (state.input.up ? 1 : 0);
    if (state.joyVec) {
      dx += state.joyVec.x;
      dy += state.joyVec.y;
    }

    if (dx !== 0 || dy !== 0) {
      state.emote = null;
      if (state.worldPose) exitWorldPose(true);
      p.target = null;
      p.path = [];
      p.pendingSpot = null;
    } else if (p.path && p.path.length > 0) {
      if (state.worldPose) exitWorldPose(true);
      const wp = p.path[0];
      const tx = wp.x - p.x;
      const ty = wp.y - p.y;
      const dist = Math.hypot(tx, ty);
      if (dist < 10) {
        p.path.shift();
        if (p.path.length === 0) {
          p.target = null;
          if (p.pendingSpot) {
            const spotToOpen = p.pendingSpot;
            p.pendingSpot = null;
            setTimeout(() => {
              const IApi = getInteriorsApi();
              if (state.nearSpot) triggerMapAction();
              else if (spotToOpen.kind === "building" && IApi && IApi.has(spotToOpen.landmark)) {
                enterInterior(spotToOpen);
              }
            }, 60);
          }
        }
      } else {
        dx = tx / dist;
        dy = ty / dist;
      }
    } else if (p.target) {
      const tx = p.target.x - p.x;
      const ty = p.target.y - p.y;
      const dist = Math.hypot(tx, ty);
      if (dist < 10) {
        p.target = null;
      } else {
        dx = tx / dist;
        dy = ty / dist;
      }
    }

    const len = Math.hypot(dx, dy);
    const speed = walkingSpeed(235);
    if (len > 0.01) {
      const nx = (dx / len) * speed * dt;
      const ny = (dy / len) * speed * dt;
      let moved = false;

      if (canWalkTo(p.x + nx, p.y)) {
        p.x += nx;
        moved = true;
      } else if (Math.abs(nx) > 0.2 && Math.abs(ny) < 0.2) {
        for (const slide of [-14, 14, -26, 26]) {
          if (canWalkTo(p.x + nx, p.y + slide)) {
            p.y += Math.sign(slide) * speed * 0.65 * dt;
            moved = true;
            break;
          }
        }
      }

      if (canWalkTo(p.x, p.y + ny)) {
        p.y += ny;
        moved = true;
      } else if (Math.abs(ny) > 0.2 && Math.abs(nx) < 0.2) {
        for (const slide of [-14, 14, -26, 26]) {
          if (canWalkTo(p.x + slide, p.y + ny)) {
            p.x += Math.sign(slide) * speed * 0.65 * dt;
            moved = true;
            break;
          }
        }
      }

      if (!moved && (p.target || (p.path && p.path.length))) {
        p.target = null;
        p.path = [];
        p.pendingSpot = null;
      }

      if (Math.abs(dx) > 0.1) p.facingLeft = dx < 0;
      if (Math.abs(dx) > Math.abs(dy) * 1.1) {
        p.dir = dx < 0 ? "left" : "right";
      } else if (Math.abs(dy) > 0.1) {
        p.dir = dy < 0 ? "up" : "down";
      }
      p.walkTimer += dt;
      const beat = walkingBeat();
      if (p.walkTimer >= beat) {
        p.walkTimer %= beat;
        p.frame = (p.frame % 4) + 1;
        if (p.frame === 1 || p.frame === 3) {
          const fpHoriz = Math.abs(dx) >= Math.abs(dy);
          const fpFlip = dx < 0 || (!fpHoriz && dy < 0);
          const fpSide = p.frame === 1 ? -3 : 3;
          const fpLife = 2.2;
          const fpOffs = fpHoriz ? [[-7, -3], [7, 3]] : [[-14, 0], [14, 0]];
          fpOffs.forEach(([ox, oy], i) => {
            const sd = i === 0 ? fpSide : -fpSide;
            state.footprints.push({
              x: Math.round((p.x + ox + (fpHoriz ? 0 : sd)) / 2) * 2,
              y: Math.round((p.y + 4 + oy + (fpHoriz ? sd : 0)) / 2) * 2,
              life: fpLife,
              max: fpLife,
              horiz: fpHoriz,
              flip: fpFlip,
            });
          });
          Sfx.step(interiorSurface());
          if (state.footprints.length > 26) state.footprints.splice(0, state.footprints.length - 26);
        }
      }
      state.idleTime = 0;
    } else {
      p.frame = 0;
      state.idleTime += dt;
      if (state.idleTime > 2.6 && Math.random() < dt * 1.4) {
        state.mapSparks.push({
          x: p.x + (Math.random() - 0.5) * 18,
          y: p.y - 38,
          vx: (Math.random() - 0.5) * 14,
          vy: -26 - Math.random() * 14,
          col: Math.random() > 0.4 ? "#ff4d6d" : "#ffd0d9",
          life: 1.0,
          heart: true,
        });
      }
    }

    for (let i = state.footprints.length - 1; i >= 0; i--) {
      state.footprints[i].life -= dt;
      if (state.footprints[i].life <= 0) state.footprints.splice(i, 1);
    }
    if (state.speechBubble) {
      state.speechBubble.timer -= dt;
      if (state.speechBubble.timer <= 0) state.speechBubble = null;
    }
    if (state.celebrateTimer > 0) state.celebrateTimer = Math.max(0, state.celebrateTimer - dt);
    for (let i = state.mapSparks.length - 1; i >= 0; i--) {
      const sp = state.mapSparks[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vy += 120 * dt;
      sp.life -= dt;
      if (sp.life <= 0) state.mapSparks.splice(i, 1);
    }
  }

  function updateCamera(vw, vh, dt) {
    const rawDesired = getDesiredCameraZoom();
    const allowZoom = Boolean(gameSettings.camZoom);
    const desired = allowZoom
      ? rawDesired
      : { target: 1, fx: rawDesired.isSpeaker ? null : rawDesired.fx, fy: rawDesired.isSpeaker ? null : rawDesired.fy, speed: 6, isSpeaker: false };
    state.camZoom.target = desired.target;
    state.camZoom.focusX = desired.fx;
    state.camZoom.focusY = desired.fy;
    const stepDt = Math.min(0.05, Math.max(0, dt || 0));
    const zk = 1 - Math.exp(-(desired.speed || 5.2) * stepDt);
    state.camZoom.cur += (desired.target - state.camZoom.cur) * zk;
    if (desired.target === 1 && Math.abs(state.camZoom.cur - 1) < 0.002) {
      state.camZoom.cur = 1;
    }
    const z = Math.max(1, state.camZoom.cur);

    const worldW = state.interior
      ? state.interior.room.w
      : (window.TrailWorld ? window.TrailWorld.W : WORLD.w);
    const worldH = state.interior
      ? state.interior.room.h
      : (window.TrailWorld ? window.TrailWorld.H : WORLD.h);
    const viewW = z > 1.001 ? Math.max(240, Math.min(worldW, vw / z)) : vw;
    const viewH = z > 1.001 ? Math.max(150, Math.min(worldH, vh / z)) : vh;
    state.lastViewW = viewW;
    state.lastViewH = viewH;

    let goalFx = typeof desired.fx === "number" ? desired.fx : state.player.x;
    let goalFy = typeof desired.fy === "number" ? desired.fy : state.player.y;
    if (desired.isSpeaker && state.dialogue.active) {
      const dlgEl = $("rpg-dialogue");
      const cvEl = $("map-canvas");
      if (dlgEl && !dlgEl.classList.contains("hidden") && cvEl) {
        const dlgH = dlgEl.getBoundingClientRect().height || 0;
        const cvH = cvEl.getBoundingClientRect().height || window.innerHeight || 390;
        if (dlgH > 12 && cvH > 60) {
          goalFy += ((dlgH / cvH) * viewH) * 0.44;
        }
      }
    }
    if (!state.camFocus || !Number.isFinite(state.camFocus.x) || Math.hypot(goalFx - state.camFocus.x, goalFy - state.camFocus.y) > 900) {
      state.camFocus = { x: goalFx, y: goalFy };
    } else {
      const fRate = desired.isSpeaker ? 5.6 : (state.cinematic ? 6.5 : 8.5);
      const fEase = 1 - Math.exp(-fRate * stepDt);
      state.camFocus.x += (goalFx - state.camFocus.x) * fEase;
      state.camFocus.y += (goalFy - state.camFocus.y) * fEase;
    }
    const fx = state.camFocus.x;
    const fy = state.camFocus.y;
    let targetX;
    let targetY;
    if (state.interior) {
      targetX = viewW >= worldW
        ? -(viewW - worldW) / 2
        : Math.max(0, Math.min(worldW - viewW, fx - viewW / 2));
      targetY = viewH >= worldH
        ? -(viewH - worldH) / 2
        : Math.max(0, Math.min(worldH - viewH, fy - viewH / 2));
    } else if (window.TrailWorld) {
      const inStage1 = !desired.fx && state.player.x >= 9650 && state.player.x <= 10950;
      const focusY = inStage1 ? (fy + 18) : fy;
      targetX = viewW >= worldW
        ? -(viewW - worldW) / 2
        : Math.max(0, Math.min(worldW - viewW, fx - viewW / 2));
      targetY = viewH >= worldH
        ? -(viewH - worldH) / 2
        : Math.max(0, Math.min(worldH - viewH, focusY - viewH / 2));
    } else {
      targetX = Math.max(0, Math.min(WORLD.w - viewW, fx - viewW / 2));
      targetY = Math.max(0, Math.min(WORLD.h - viewH, fy - viewH / 2));
    }
    const k = 1 - Math.exp(-(state.cinematic ? 6.8 : (desired.isSpeaker ? 6.4 : 9.2)) * stepDt);
    state.camera.x += (targetX - state.camera.x) * k;
    state.camera.y += (targetY - state.camera.y) * k;
    if (viewW < worldW) state.camera.x = Math.max(0, Math.min(worldW - viewW, state.camera.x));
    else state.camera.x = -(viewW - worldW) / 2;
    if (viewH < worldH) state.camera.y = Math.max(0, Math.min(worldH - viewH, state.camera.y));
    else state.camera.y = -(viewH - worldH) / 2;
  }

  function updateProximitySpot() {
    const prompt = $("map-prompt");
    const actionBtn = $("btn-map-action");
    const actionLabel = $("action-label");
    $("app").classList.toggle("is-touch-hud", touchControls());

    if (state.dialogue.active || state.dialogueSeq || state.overlayActive || state.transitioning || isDiaryReading() || isAnyModalOpen() || isSoundSettingsPanelOpen()) {
      state.nearSpot = null;
      if (prompt) prompt.classList.add("hidden");
      if (actionLabel && state.dialogue.active) actionLabel.textContent = "Далее";
      if (actionBtn) actionBtn.classList.remove("is-ready");
      return;
    }

    if (state.interior) {
      if (state.cinematic) {
        prompt.classList.add("hidden");
        $("gamepad-hint").classList.add("hidden");
        return;
      }
      const items = state.interior.room.interactables || [];
      let best = null;
      let bestDist = Infinity;
      for (const it of items) {
        const d = Math.hypot(state.player.x - it.x, state.player.y - it.y);
        if (d < (it.radius || 60) && d < bestDist) {
          bestDist = d;
          best = it;
        }
      }
      const IApi = getInteriorsApi();
      if (!best && !state.gymLive && !state.worldPose && IApi && IApi.findNearRoomNpc) {
        const npc = IApi.findNearRoomNpc(state.interior.landmark, state.player.x, state.player.y, false);
        if (npc) {
          best = {
            id: `npc_${npc.id}`,
            kind: "npc_chat",
            npc,
            x: npc.cx,
            y: npc.cy,
            badge: "РЯДОМ",
            title: "Поздороваться и поболтать",
            actionText: "ПРИВЕТ",
          };
        }
      }
      if (state.worldPose) {
        best = {
          id: "world_pose_stand",
          kind: "world_pose_stand",
          x: state.player.x,
          y: state.player.y,
          badge: "ОТДЫХ",
          title: "Встать и пойти дальше",
          actionText: "ВСТАТЬ",
        };
      }
      if (state.gymLive) {
        const g = state.gymLive;
        const isTouch = touchControls();
        const MApi = getMinigamesApi();
        const info = (MApi && MApi.getPromptInfo && MApi.getPromptInfo(g, isTouch)) || {
          badge: `${g.title} · ${g.reps}/${g.goal}`,
          title: isTouch ? "Жми кнопку справа в золотом центре дуги!" : "Жми Пробел или E в золотом центре дуги!",
          actionText: `МАРШ ${g.reps}/${g.goal}`,
        };
        best = {
          id: "gym_live",
          kind: "gym_live",
          x: g.x,
          y: g.y,
          badge: info.badge,
          title: info.title,
          actionText: info.actionText,
        };
      }
      state.nearSpot = best;
      if (best) {
        const suppressPrompt = Boolean(
          state.gymLive
          || state.worldPose
          || state.dialogueSeq
          || state.cinematic
          || (state.dialogue && state.dialogue.active && (best.kind === "exit" || best.kind === "npc_chat"))
        );
        if (suppressPrompt) {
          prompt.classList.add("hidden");
        } else {
          prompt.classList.remove("hidden");
          $("prompt-month").textContent = best.badge || "МЕСТО";
          $("prompt-place").textContent = best.title || "";
          const cta = prompt.querySelector(".prompt-cta");
          if (cta) cta.textContent = actionHint(best.actionText || "Открыть");
        }
        actionBtn.classList.add("is-ready");
        actionLabel.textContent = best.actionText || "ДЕЙСТВИЕ";
        $("gamepad-hint").classList.add("hidden");
      } else {
        prompt.classList.add("hidden");
        actionBtn.classList.remove("is-ready");
        actionLabel.textContent = "ОСМОТРИСЬ";
        $("gamepad-hint").classList.remove("hidden");
      }
      return;
    }

    if (window.TrailWorld) {
      if (state.trail.bannerActive || state.overlayActive || state.storyCutscene || state.actionCutscene || state.dialogueSeq || state.cinematic) {
        state.nearSpot = null;
        prompt.classList.add("hidden");
        if (actionBtn) actionBtn.classList.remove("is-ready");
        return;
      }
      updateLawnButtonLabel();
      const spots = window.TrailWorld.spots;
      const st = state.story;
      let best = null;
      let bestDist = 76;
      const carSpot = makeTrailCarSpot();
      if (state.trailCar.driving) {
        best = carSpot;
        bestDist = -1;
      } else {
        const dCar = Math.hypot(state.player.x - carSpot.x, state.player.y - (carSpot.y + 10));
        if (dCar < 88) {
          best = carSpot;
          bestDist = dCar;
        }
      }
      for (const sp of (bestDist < 0 ? [] : spots)) {
        if (sp.kind === "story") {
          if (sp.storyId === "diary" && st.diaryFound) continue;
          if (sp.letterId && st.letters.includes(sp.letterId)) continue;
        }
        const d = Math.hypot(state.player.x - sp.doorX, state.player.y - sp.doorY);
        if (d < bestDist) {
          bestDist = d;
          best = sp;
        }
      }
      if (!best && !state.trailCar.driving && !state.worldPose && window.TrailWorld.findNearNpc) {
        const npc = window.TrailWorld.findNearNpc(state.player.x, state.player.y);
        if (npc) {
          const pos = npcPoint(npc);
          best = {
            id: `wnpc_${npc.id}`,
            kind: "npc_chat",
            npc,
            label: npc.name || "Прохожий",
            place: "Помахать и поболтать",
            actionText: "Привет",
            doorX: pos.x,
            doorY: pos.y,
          };
        }
      }
      state.nearSpot = best;
      if (best) {
        prompt.classList.remove("hidden");
        $("prompt-month").textContent = best.label;
        $("prompt-place").textContent = best.place;
        const cta = prompt.querySelector(".prompt-cta");
        if (cta) cta.textContent = actionHint(best.actionText || "Открыть");
        if (actionBtn) actionBtn.classList.add("is-ready");
        if (actionLabel) actionLabel.textContent = best.actionText || "Открыть";
      } else {
        prompt.classList.add("hidden");
        const isWin = window.TrailWorld.seasonAt(state.player.x, state.player.y) === "winter";
        if (actionBtn) actionBtn.classList.add("is-ready");
        if (actionLabel) {
          actionLabel.textContent = !state.worldPose
            ? (isWin ? "Ангелы" : "На травку")
            : (state.worldPose.kind === "lawn_sit" ? (isWin ? "Ангелы" : "Поваляться") : "Встать");
        }
      }
    }
  }

  function burstHeartSparks(cx, cy, count) {
    const n = count || 16;
    for (let k = 0; k < n; k++) {
      const ang = (Math.PI * 2 * k) / n;
      state.mapSparks.push({
        x: cx + (Math.random() - 0.5) * 20,
        y: cy - 26,
        vx: Math.cos(ang) * (32 + Math.random() * 38),
        vy: Math.sin(ang) * 26 - 38,
        col: ["#ff4d6d", "#ffe07d", "#ff94b8", "#72efdd"][k % 4],
        life: 0.95 + Math.random() * 0.35,
        heart: k % 2 === 0,
        gravity: 24,
      });
    }
  }

  function triggerInteriorStorySpot(spot) {
    if (!spot || !state.interior) return;
    const id = spot.id;
    playSfx("ach");
    burstHeartSparks(spot.x, spot.y, 18);

    if (id === "camp_meet_spot") {
      startCinematic({
        id: "story_zvezdny_meet",
        dur: 2.3,
        caption: "1 ноября 2024 · Знакомство в корпусе «Звёздный» ВДЦ «Орлёнок»",
        choreo: "love",
        keyframes: [
          { t: 0.0, fx: state.player.x, fy: state.player.y - 10, z: 1.08 },
          { t: 0.65, fx: spot.x, fy: spot.y - 16, z: 1.30 },
          { t: 1.0, fx: state.player.x, fy: state.player.y - 8, z: 1.0 },
        ],
        onDone: () => {
          playDialogueSeq([
            { who: "sergey", text: "1 ноября 2024 года, лагерь «Звёздный»… Помнишь, как мы впервые встретились здесь у Чёрного моря?", expr: "love" },
            { who: "taya", text: "Будто знали друг друга всю жизнь! Шум прибоя за панорамными окнами и разговоры до самого отбоя…", expr: "love" },
            { who: "sergey", text: "Смена пролетела так быстро, и нам пришлось уехать по разным городам — мне в Йошкар-Олу, а тебе в Иркутск", expr: "happy" },
            { who: "taya", text: "Но мы пообещали быть на связи каждый день. И сдержали это обещание через тысячи километров!", expr: "love" },
          ], () => {
            state.story.orlyonokMeet = true;
            saveStory();
            unlockAchievement("meet_zvezdny", "1.11.2024 · Встреча в «Звёздном»");
            advanceChronologyHint(true);
            renderTrailChaptersUI(true);
            updateTrailNextButton();
            updateInteriorHud();
            updateQuestPill();
          });
        },
      });
      return;
    }

    if (id === "ny_confess_spot") {
      startCinematic({
        id: "story_distance_ny",
        dur: 2.5,
        caption: "30 декабря 2025 · Предновогодняя ночь, соединившая Йошкар-Олу и Иркутск",
        choreo: "love",
        keyframes: [
          { t: 0.0, fx: 260, fy: 255, z: 1.22 },
          { t: 0.45, fx: 700, fy: 255, z: 1.22 },
          { t: 0.80, fx: spot.x, fy: spot.y - 14, z: 1.32 },
          { t: 1.0, fx: state.player.x, fy: state.player.y - 8, z: 1.0 },
        ],
        onDone: () => {
          playDialogueSeq([
            { who: "taya", text: "Целый год ежедневных переписок, кружочков и ночных звонков через 4 000 километров и +5 часов разницы…", expr: "love" },
            { who: "sergey", text: "И вот предновогодняя ночь 30 декабря 2025 года. Тая, за этот год ты стала самым родным человеком на свете", expr: "love" },
            { who: "sergey", text: "Давай начнём встречаться — хочу, чтобы каждый следующий год мы встречали только вдвоём!", expr: "love" },
            { who: "taya", text: "Да, Серёжа! С 30 декабря 2025 мы официально вместе — и совсем скоро я приеду к тебе в Йошкар-Олу!", expr: "love" },
          ], () => {
            getDistanceLettersList().forEach((lt) => {
              if (lt && lt.id && !state.story.letters.includes(lt.id)) state.story.letters.push(lt.id);
            });
            state.story.distanceNy = true;
            saveStory();
            unlockAchievement("together_dec30", "30 декабря 2025 · Мы вместе!");
            advanceChronologyHint(true);
            renderTrailChaptersUI(true);
            updateTrailNextButton();
            updateInteriorHud();
            updateQuestPill();
          });
        },
      });
      return;
    }

    if (id === "baikal_cliff_photo") {
      startCinematic({
        id: "story_baikal_june12",
        dur: 2.5,
        caption: "12 июня · Солнечный утёс Байкала и скала Шаманка",
        choreo: "love",
        keyframes: [
          { t: 0.0, fx: spot.x, fy: 170, z: 1.26 },
          { t: 0.65, fx: spot.x, fy: spot.y - 12, z: 1.30 },
          { t: 1.0, fx: state.player.x, fy: state.player.y - 8, z: 1.0 },
        ],
        onDone: () => {
          playDialogueSeq([
            { who: "taya", text: "12 июня — ты прилетел ко мне в Иркутск! Посмотри, как сверкает Байкал у скалы Шаманка!", expr: "love" },
            { who: "sergey", text: "Я летел через всю страну ради твоей улыбки. Какой же здесь чистый воздух и бескрайняя бирюзовая вода!", expr: "love" },
            { who: "taya", text: "Обними меня покрепче на ветру — этот солнечный день на Байкале я запомню навсегда", expr: "love" },
            { who: "sergey", text: "А следующее наше приключение — летим гулять вдвоём по летней Москве!", expr: "happy" },
          ], () => {
            state.story.irkutskBaikal = true;
            saveStory();
            unlockAchievement("baikal_june12", "12 июня · Ветер Байкала");
            advanceChronologyHint(true);
            renderTrailChaptersUI(true);
            updateTrailNextButton();
            updateInteriorHud();
            updateQuestPill();
          });
        },
      });
      return;
    }

    if (id === "moscow_view") {
      startCinematic({
        id: "story_moscow_summer",
        dur: 2.4,
        caption: "Лето в Москве · Огни Красной площади и Москва-Сити",
        choreo: "love",
        keyframes: [
          { t: 0.0, fx: 320, fy: 185, z: 1.24 },
          { t: 0.55, fx: 680, fy: 190, z: 1.24 },
          { t: 1.0, fx: state.player.x, fy: state.player.y - 8, z: 1.0 },
        ],
        onDone: () => {
          playDialogueSeq([
            { who: "taya", text: "Вечерняя Москва как на ладони — купола, рубиновые звёзды Кремля и сияющие башни Москва-Сити!", expr: "love" },
            { who: "sergey", text: "Гулять с тобой по летней столице до самой ночи — чистое счастье, Тая", expr: "love" },
            { who: "taya", text: "А теперь возвращаемся вместе из Москвы в уютную Йошкар-Олу!", expr: "happy" },
          ], () => {
            state.story.moscowTrip = true;
            saveStory();
            unlockAchievement("moscow_summer", "Огни летней Москвы");
            advanceChronologyHint(true);
            renderTrailChaptersUI(true);
            updateTrailNextButton();
            updateInteriorHud();
            updateQuestPill();
          });
        },
      });
      return;
    }

    if (id === "home_lambo_keys") {
      startCinematic({
        id: "story_yoshkar_lambo_keys",
        dur: 2.5,
        caption: "Снова вместе в Йошкар-Оле · Ключи от Lamborghini — пора в закат!",
        choreo: "celebrate",
        keyframes: [
          { t: 0.0, fx: 460, fy: 185, z: 1.22 },
          { t: 0.60, fx: spot.x, fy: spot.y - 14, z: 1.30 },
          { t: 1.0, fx: state.player.x, fy: state.player.y - 8, z: 1.0 },
        ],
        onDone: () => {
          playDialogueSeq([
            { who: "sergey", text: "Из Москвы — снова вместе в Йошкар-Олу! На стене уже целая гирлянда наших поездок: Орлёнок, Иркутск, Байкал, Москва…", expr: "happy" },
            { who: "taya", text: "От знакомства 1 ноября 2024 в «Звёздном» и ночи 30 декабря 2025 мы преодолели все расстояния!", expr: "love" },
            { who: "sergey", text: "Забираем ключи от нашей Lamborghini. Все 7 глав пройдены — впереди только мы и золотой закат!", expr: "love" },
            { who: "taya", text: "Идём скорее к воротам Финала и умчим на Lamborghini в закат!", expr: "love" },
          ], () => {
            state.story.yoshkarHome = true;
            saveStory();
            unlockAchievement("lambo_sunset", "Ключи от Lamborghini · В закат!");
            advanceChronologyHint(true);
            renderTrailChaptersUI(true);
            updateTrailNextButton();
            updateInteriorHud();
            updateQuestPill();
          });
        },
      });
    }
  }

  function triggerMapAction() {
    if (state.screen !== "map" || state.seasonActive || isDiaryReading() || isAnyModalOpen() || isSoundSettingsPanelOpen()) return;
    if (advanceActiveDialogue() || dialogueReleaseGuard()) return;
    try { if (navigator.vibrate) navigator.vibrate(10); } catch {}
    if (state.overlayActive && typeof state.overlaySkipFn === "function") {
      state.overlaySkipFn();
      return;
    }
    if (state.cinematic || state.storyCutscene) {
      skipCinematic();
      return;
    }
    if (state.actionCutscene) return;
    if (!state.nearSpot) {
      if (!state.interior && window.TrailWorld && !state.trailCar.driving) {
        toggleLawnPose();
      }
      return;
    }
    if (state.interior) {
      if (state.gymLive) {
        hitGymLive();
        return;
      }
      if (state.worldPose || (state.nearSpot && state.nearSpot.kind === "world_pose_stand")) {
        exitWorldPose(true);
        return;
      }
      const spot = state.nearSpot;
      if (spot.kind === "exit") {
        exitInterior();
      } else if (spot.kind === "story_spot") {
        triggerInteriorStorySpot(spot);
      } else if (spot.kind === "flag_minigame" || spot.kind === "minigame") {
        startGymLive(spot);
      } else if (spot.kind === "calendar") {
        state.currentMonthIdx = Math.max(0, Math.min(getChapterCount() - 1, state.interior.monthIdx || 0));
        state.cursorDay = 1;
        saveLastMonth(state.currentMonthIdx);
        showScreen("calendar");
      } else if (spot.kind === "npc_chat" && spot.npc) {
        handleNpcConversation(spot.npc);
      } else if (spot.kind === "cafe_order") {
        playSfx("ach");
        if (spot.id === "baikal_tea" || spot.shop === "baikal_tea") {
          state.carryingTreat = "coffee";
          playDialogueSeq([
            { who: "sergey", text: "Два горячих таёжных чая с чабрецом и байкальскими травами!", expr: "happy" },
            { who: "taya", text: "Какой аромат! На солнечном ветру у Байкала согревает идеально", expr: "love" },
          ], () => updateQuestPill());
        } else {
          state.carryingTreat = "coffee";
          playDialogueSeq([
            { who: "sergey", text: "Два горячих ванильных рафа и десерт — за твой приезд ко мне в Йошкар-Олу!", expr: "love" },
            { who: "taya", text: "Наконец-то держим тёплые стаканчики рядом, а не через экран телефона! Сядем у окна на Брюгге?", expr: "love" },
          ], () => updateQuestPill());
        }
      } else if (spot.kind === "cafe_treat") {
        const trKind = spot.treat;
        playSfx("ach");
        burstHeartSparks(spot.x, spot.y, 10);
        if (spot.id === "camp_polaroid" || trKind === "polaroid") {
          playDialogueSeq([
            { who: "sergey", text: "Щёлк! Наш первый совместный полароид в «Орлёнке» на память о смене в «Звёздном»!", expr: "happy" },
            { who: "taya", text: "Какой тёплый кадр получился — сохраню его у самого сердца", expr: "love" },
          ]);
        } else if (spot.id === "ny_tree" || trKind === "ny_tree") {
          setSpeech("Зажгли новогодние огни между Йошкар-Олой и Иркутском — гирлянда сияет через все часовые пояса!", 4.2, "taya", "love");
        } else if (spot.id === "moscow_gelato" || trKind === "gelato") {
          setSpeech("Взяли пломбир и фисташковое мороженое на вечерней прогулке по Москве!", 4.0, "taya", "love");
        } else {
          setSpeech(spot.bubble || "Такой уютный момент вдвоём!", 3.8, "taya", "love");
        }
      } else if (spot.kind === "cafe_sit") {
        Sfx.foley("whoosh", 0.11);
        state.worldPose = {
          kind: "indoor_sit",
          x: spot.x,
          y: spot.seatY || (spot.y - 12),
          standX: Math.max(76, Math.min(spot.x - 74, state.player.x)),
          standY: state.player.y,
          seatKind: spot.seatKind,
          t: 0,
        };
        document.body.classList.add("world-pose-open");
        state.player.x = spot.x;
        state.player.y = spot.y;
        if (spot.seatKind === "bruges_table") {
          const firstVisit = !state.story.yoshkarVisit;
          if (firstVisit) {
            state.story.yoshkarVisit = true;
            saveStory();
            unlockAchievement("taya_in_yoshkar", "Встреча в Йошкар-Оле!");
            advanceChronologyHint(true);
            renderTrailChaptersUI(true);
            updateTrailNextButton();
            updateInteriorHud();
            updateQuestPill();
            burstHeartSparks(spot.x, spot.y, 16);
          }
          setSpeech("У окна на Набережную Брюгге… не верится, что тысячи километров позади и ты здесь, в Йошкар-Оле! (E — встать)", 4.8, "sergey", "love");
        } else if (spot.seatKind === "baikal_bench") {
          setSpeech("Сидим в обнимку над бирюзовым Байкалом с видом на скалу Шаманка… (E — встать)", 4.4, "taya", "love");
        } else if (spot.seatKind === "moscow_table") {
          setSpeech("Уютный столик под вечерними огнями Москвы — весь город сияет для нас! (E — встать)", 4.4, "taya", "love");
        } else if (spot.seatKind === "home_sofa") {
          setSpeech("Тёплый золотой вечер вдвоём дома в Йошкар-Оле после всех наших перелётов (E — встать)", 4.4, "sergey", "love");
        } else {
          setSpeech("Уютное свидание вдвоём (стрелки или E — встать)", 4.2, "taya", "love");
        }
      } else if (spot.kind === "flavor") {
        playSfx("click");
        const flavorById = {
          camp_guitar: "Тихий перебор гитары в орлятском кругу… песни «Звёздного» навсегда связали нас!",
          ny_call_desk: "Ноутбук и телефон светятся: «Иркутск +5 ч — Серёжа и Тая на связи уже 6 часов подряд!»",
          flag_sea_view: "Весеннее Чёрное море переливается на солнце — 20 апреля, наш любимый «Орлёнок»!",
          home_wall: "На ниточке наши полароиды: «Звёздный» 1.11.2024, Йошкар-Ола, Знаменная группа 20.04, Байкал 12.06 и Москва!",
        };
        setSpeech(spot.bubble || flavorById[spot.id] || "Тёплая деталь нашей истории!", 4.2, "taya", "love");
      }
      return;
    }

    if (window.TrailWorld && !state.interior) {
      openTrailSpot(state.nearSpot);
    }
  }

  function drawPixelPad(ctx, cx, cy, rx, ry, fillCol, rimCol) {
    const x0 = Math.round(cx / 2) * 2;
    const y0 = Math.round(cy / 2) * 2;
    for (let dy = -ry; dy <= ry; dy += 2) {
      const span = Math.floor((rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry + 1)))) / 2) * 2;
      if (span >= 0) {
        ctx.fillStyle = fillCol;
        ctx.fillRect(x0 - span, y0 + dy, span * 2 + 2, 2);
        ctx.fillStyle = rimCol;
        ctx.fillRect(x0 - span, y0 + dy, 2, 2);
        ctx.fillRect(x0 + span, y0 + dy, 2, 2);
        if (Math.abs(dy) >= ry - 2) ctx.fillRect(x0 - span, y0 + dy, span * 2 + 2, 2);
      }
    }
  }

  /* ==================== ОБНИМАШКИ И «ЗА РУЧКУ» ==================== */
  const EMOTES = [
    { kind: "hug", label: "Обнять", dur: 2.4, say: ["Иди сюда", "Обнимаю"] },
    { kind: "kiss", label: "Чмок", dur: 2.1, say: ["Чмок", "Люблю"] },
    { kind: "spin", label: "Покружить", dur: 2.6, say: ["Кружимся", "Держу крепко"] },
    { kind: "bump", label: "Лоб в лоб", dur: 1.9, say: ["Бум", "Тёплая"] },
    { kind: "hearts", label: "Тепло", dur: 2.4, say: ["Люблю тебя", "Ты лучшая"] },
    { kind: "slap", label: "Шлёп", dur: 1.9, say: ["Ой, Серёжа!", "Ай, хулиган!"] },
  ];
  let emoteCycle = 0;

  function drawSlapEmotePopText() {
    const em = state.emote;
    if (!em || em.kind !== "slap" || em.t < 0.42 || em.t > 1.05 || !window.CrispText) return;
    const u = (em.t - 0.42) / 0.63;
    const rise = Math.round(u * 14);
    CrispText.label(state.player.x + 10, state.player.y - 46 - rise, "*шлёп*", {
      color: "#ffe066",
      size: 12,
      outline: "#26141c",
      alpha: Math.max(0, Math.min(1, (1 - u) * 1.6)),
    });
  }

  function updateEmoteLabel() {
    const el = $("emote-label");
    if (el) el.textContent = EMOTES[emoteCycle % EMOTES.length].label;
  }

  function startEmote(idx) {
    if (state.screen !== "map") return;
    if (state.trailCar.driving || state.actionCutscene || state.gymLive
      || state.storyCutscene || state.cinematic || state.dialogueSeq || state.worldPose || state.overlayActive || state.trail.bannerActive) return;
    const useIdx = typeof idx === "number" ? idx : emoteCycle;
    const e = EMOTES[useIdx % EMOTES.length];
    emoteCycle = (useIdx + 1) % EMOTES.length;
    clearInputs();
    const line = e.say[Math.floor(Math.random() * e.say.length)];
    state.emote = { kind: e.kind, t: 0, dur: e.dur, sparkT: 0, bumped: false, slapped: false, sayLine: line };
    if (e.kind !== "slap") {
      setSpeech(line, 1.8, e.kind === "spin" || e.kind === "kiss" ? "taya" : "sergey", "love");
    }
    playSfx("blip");
    updateEmoteLabel();
  }

  function updateEmote(dt) {
    const em = state.emote;
    if (!em) return;
    em.t += dt;
    em.sparkT += dt;
    const p = state.player;
    const every = em.kind === "hearts" ? 0.09 : (em.kind === "makeout" ? 0.11 : (em.kind === "slap" ? 0.28 : 0.24));
    if (em.sparkT >= every && !(em.kind === "slap" && em.t < 0.42)) {
      em.sparkT = 0;
      const count = em.kind === "makeout" ? 2 : 1;
      for (let c = 0; c < count; c++) {
        state.mapSparks.push({
          x: p.x + (Math.random() - 0.5) * (em.kind === "makeout" ? 28 : 24),
          y: p.y - (em.kind === "makeout" ? 46 : 52) - Math.random() * 6,
          vx: (Math.random() - 0.5) * (em.kind === "makeout" ? 48 : 40),
          vy: -36 - Math.random() * 32,
          col: Math.random() > 0.42 ? "#ff3b6b" : "#ff94b8",
          life: 1.05,
          heart: true,
          gravity: 16,
        });
      }
    }
    if (em.kind === "slap" && !em.slapped && em.t >= 0.42) {
      em.slapped = true;
      state.camShake = Math.max(state.camShake, 2.2);
      if (ambientMusic.on) Sfx.foley("punch", 0.14);
      setSpeech(em.sayLine || "Ой, Серёжа!", 1.8, "taya", "love");
      for (let k = 0; k < 10; k++) {
        const a = (Math.PI * 2 * k) / 10;
        state.mapSparks.push({
          x: p.x + 8,
          y: p.y - 20,
          vx: Math.cos(a) * (54 + (k % 2) * 20),
          vy: Math.sin(a) * 42 - 26,
          col: k % 3 === 0 ? "#ff6b9d" : (k % 2 === 0 ? "#ffe066" : "#ffffff"),
          life: 0.48,
          heart: k % 4 === 0,
          gravity: 55,
        });
      }
    }
    if (em.kind === "bump" && !em.bumped && em.t > 0.45) {
      em.bumped = true;
      state.camShake = Math.max(state.camShake, 3);
      sqTone(220, 0.06, "square", 0.04, 140);
      for (let k = 0; k < 10; k++) {
        const a = (Math.PI * 2 * k) / 10;
        state.mapSparks.push({
          x: p.x, y: p.y - 38,
          vx: Math.cos(a) * 70, vy: Math.sin(a) * 50 - 20,
          col: k % 2 ? "#ffe066" : "#ffffff", life: 0.5, gravity: 60,
        });
      }
    }
    if (em.t >= em.dur) state.emote = null;
  }

  // Маленькая кисть руки (2x2 арт-пикселя с мягким цветным контуром, без крупных шариков)
  function drawRoundHand(ctx, x, y, winter, artStep) {
    const u = artStep || 2;
    const out = winter ? "#1a1824" : "#3b2318";
    const fill = winter ? "#282b3a" : "#f3c5a2";
    const shade = winter ? "#1c1e29" : "#d99d77";
    ctx.fillStyle = out;
    ctx.fillRect(x - u, y, u, 2 * u);
    ctx.fillRect(x + 2 * u, y, u, 2 * u);
    ctx.fillRect(x, y - u, 2 * u, u);
    ctx.fillRect(x, y + 2 * u, 2 * u, u);
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, 2 * u, u);
    ctx.fillStyle = shade;
    ctx.fillRect(x, y + u, 2 * u, u);
  }

  // Сцепленные ладони как естественное продолжение рук Серёжи и Таи
  function drawHoldingHands(ctx, px, dy, sc, seasonOrWinter, dir, frame) {
    const is64 = window.PixelSprites && window.PixelSprites.getCharRes && window.PixelSprites.getCharRes() === "64";
    const u = is64 ? 1 : 2;
    const isWinter = seasonOrWinter === "winter" || seasonOrWinter === true;
    const isAutumn = seasonOrWinter === "spring" || seasonOrWinter === "autumn";
    const snap = (v) => Math.round(v / u) * u;
    const swing = frame === 1 ? -u : frame === 3 ? u : 0;
    const side = dir === "left" || dir === "right";
    const out = "#1c1418";
    const skin = "#f4c29e";
    const skinSh = "#dca07a";
    const sleeveM = isWinter ? "#20232d" : (isAutumn ? "#222533" : "#221e28");
    const sleeveD = isWinter ? "#20232e" : (isAutumn ? "#583824" : "#f4c29e");

    const footY = dy + 23 * sc;
    const hy = snap(footY - (is64 ? 19 : 18)) + (side ? 0 : swing);
    const cx = snap(px + (side ? swing : 0));

    if (side) {
      const lead = dir === "right" ? 1 : -1;
      ctx.fillStyle = out;
      ctx.fillRect(cx - 3 * u, hy - u, 6 * u, 3 * u);
      ctx.fillRect(cx - u, hy + 2 * u, 2 * u, u);
      ctx.fillStyle = lead > 0 ? sleeveD : sleeveM;
      ctx.fillRect(cx - 2 * u, hy, u, u);
      ctx.fillStyle = lead > 0 ? sleeveM : sleeveD;
      ctx.fillRect(cx + u, hy, u, u);
      ctx.fillStyle = skin;
      ctx.fillRect(cx - u, hy, 2 * u, u);
      ctx.fillStyle = skinSh;
      ctx.fillRect(cx - u, hy + u, 2 * u, u);
    } else {
      ctx.fillStyle = out;
      ctx.fillRect(cx - 2 * u, hy - u, 4 * u, 3 * u);
      ctx.fillRect(cx - u, hy + 2 * u, 2 * u, u);
      ctx.fillStyle = skin;
      ctx.fillRect(cx - u, hy, 2 * u, u);
      ctx.fillStyle = skinSh;
      ctx.fillRect(cx - u, hy + u, 2 * u, u);
    }
  }

  function drawEmotePose(ctx, px, py, sc, season, t) {
    const S = window.PixelSprites;
    const em = state.emote;
    if (!em || !S) return;
    if (S.drawCoupleEmote) {
      S.drawCoupleEmote(ctx, px, py, sc, season, em, t);
      return;
    }
  }

  function drawDebugCollisionsWorld(ctx, camX, camY, vw, vh) {
    const TW = window.TrailWorld;
    if (!TW || typeof TW.getObstacles !== "function") return;
    const obs = TW.getObstacles();
    ctx.save();
    ctx.translate(-camX, -camY);
    ctx.lineWidth = 2;

    for (let i = 0; i < obs.length; i++) {
      const b = obs[i];
      if (b.x1 < camX - 40 || b.x0 > camX + vw + 40 || b.y1 < camY - 40 || b.y0 > camY + vh + 40) continue;
      const isBld = b.kind === "building" || b.kind === "kiosk" || b.kind === "house" || b.kind === "townhouse2" || b.kind === "midrise5" || b.kind === "tower";
      const isTree = b.kind === "tree_trunk";
      ctx.fillStyle = isBld
        ? "rgba(255, 56, 92, 0.28)"
        : (isTree ? "rgba(255, 184, 36, 0.34)" : "rgba(180, 110, 255, 0.28)");
      ctx.strokeStyle = isBld
        ? "#ff385c"
        : (isTree ? "#ffb824" : "#c078ff");
      ctx.fillRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
      ctx.strokeRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
    }

    // Припаркованная или управляемая машина: повёрнутый 4-угольник OBB + точки задних колёс + вектор курса!
    const tcar = ensureTrailCar();
    const carX = tcar.driving ? state.player.x : tcar.x;
    const carY = tcar.driving ? state.player.y : tcar.y;
    const carAng = typeof tcar.angle === "number" ? tcar.angle : ((tcar.dir8 || 0) * Math.PI) / 4;
    if (typeof carX === "number" && typeof carY === "number") {
      const corners = getCarObbCorners(carX, carY, carAng);
      ctx.fillStyle = tcar.drifting ? "rgba(255, 64, 160, 0.28)" : "rgba(0, 240, 255, 0.22)";
      ctx.strokeStyle = tcar.drifting ? "#ff40a0" : "#00f0ff";
      ctx.beginPath();
      ctx.moveTo(corners[0].x, corners[0].y);
      for (let i = 1; i < 4; i++) ctx.lineTo(corners[i].x, corners[i].y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Вектор носа машины и точки контакта задних колёс
      const cx0 = carX;
      const cy0 = carY + CAR_CENTER_Y_OFF;
      ctx.beginPath();
      ctx.moveTo(cx0, cy0);
      ctx.lineTo(cx0 + Math.cos(carAng) * 70, cy0 + Math.sin(carAng) * 70 * CAR_FORESHORTEN_Y);
      ctx.stroke();
      const rw = getCarRearWheels(carX, carY, carAng);
      ctx.fillStyle = "#ffe066";
      ctx.fillRect(rw.left.x - 3, rw.left.y - 3, 6, 6);
      ctx.fillRect(rw.right.x - 3, rw.right.y - 3, 6, 6);
    }

    // Хитбокс основания пары при пешей ходьбе
    if (!tcar.driving) {
      const px = state.player.x;
      const py = state.player.y;
      ctx.fillStyle = "rgba(56, 255, 106, 0.28)";
      ctx.strokeStyle = "#38ff6a";
      ctx.fillRect(px - 13, py - 8, 26, 16);
      ctx.strokeRect(px - 13, py - 8, 26, 16);
    }
    ctx.restore();
  }

  function drawDebugCollisionsInterior(ctx, room, camX, camY) {
    ctx.save();
    ctx.translate(-camX, -camY);
    ctx.lineWidth = 2;
    (room.colliders || []).forEach((c) => {
      ctx.fillStyle = "rgba(255, 56, 92, 0.28)";
      ctx.strokeStyle = "#ff385c";
      ctx.fillRect(c.x, c.y, c.w, c.h);
      ctx.strokeRect(c.x, c.y, c.w, c.h);
    });
    (room.interactables || []).forEach((it) => {
      const r = it.radius || 58;
      ctx.strokeStyle = "rgba(255, 224, 102, 0.65)";
      ctx.beginPath();
      ctx.arc(it.x, it.y, r, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.fillStyle = "rgba(56, 255, 106, 0.30)";
    ctx.strokeStyle = "#38ff6a";
    ctx.fillRect(state.player.x - 12, state.player.y - 8, 24, 16);
    ctx.strokeRect(state.player.x - 12, state.player.y - 8, 24, 16);
    ctx.restore();
  }

  function getCoupleBankShift(x, y, dir) {
    const TW = window.TrailWorld;
    if (!TW || !TW.isWaterAt) return 0;
    const span = (dir === "left" || dir === "right") ? 14 : 20;
    const wetL = TW.isWaterAt(x - span, y, 6);
    const wetR = TW.isWaterAt(x + span, y, 6);
    if (wetL && !wetR && !TW.isWaterAt(x + span + 18, y, 4)) return 18;
    if (wetR && !wetL && !TW.isWaterAt(x - span - 18, y, 4)) return -18;
    return 0;
  }

  const smoothCover = (v) => v * v * (3 - 2 * v);
  function drawPairUmbrella(g, open) {
    const s = drawnActors.sergey;
    const t = drawnActors.taya;
    if (!s || !t || open <= 0.005 || Math.hypot(s.x - t.x, s.y - t.y) > 74) return;
    const rise = smoothCover(Math.min(1, open / 0.72));
    const spread = smoothCover(Math.max(0, Math.min(1, (open - 0.20) / 0.80)));
    const grid = (v) => 2 * Math.round(v / 2);
    const toward = t.x < s.x ? -1 : 1;
    const hx = grid(s.x + toward * (5 + 4 * rise));
    const hy = grid(s.y - 18 - 9 * rise);
    const cx = grid(hx + ((s.x + t.x) * 0.5 - hx) * spread);
    const high = Math.min(s.y - s.height, t.y - t.height) - 20;
    const top = grid(hy - 10 + (high - hy + 10) * rise);
    const half = 2 + Math.round((Math.max(17, Math.abs(s.x - t.x) / 4 + 10) - 2) * spread);
    const depth = 8 + Math.round(2 * (1 - spread));
    const px = (x, y, w, h, ink) => { g.fillStyle = ink; g.fillRect(cx + x * 2, top + y * 2, w * 2, h * 2); };
    for (let y = top + 4; y <= hy + 2; y += 2) {
      const u = (y - top) / Math.max(2, hy - top);
      const x = grid(cx + (hx - cx) * u);
      g.fillStyle = "#554536";
      g.fillRect(x, y, 2, 2);
    }
    g.fillStyle = "#493b39";
    g.fillRect(hx - 2, hy + 2, 4, 4);
    g.fillStyle = "#ba844e";
    g.fillRect(hx - 2, hy + 4, 3, 2);
    g.fillStyle = "#59424a";
    g.fillRect(hx + (toward < 0 ? 2 : -5), hy + 1, 4, 4);
    g.fillStyle = "#e0a182";
    g.fillRect(hx - 2, hy - 2, 5, 4);
    g.fillStyle = "#ffcfaa";
    g.fillRect(hx - 2, hy - 2, 3, 2);
    for (let x = -half; x <= half; x++) {
      const n = x / half;
      const a = Math.abs(n);
      const roof = Math.round(depth * (1 - Math.sqrt(Math.max(0, 1 - a * a))));
      const edge = depth + Math.round((1 - Math.abs(Math.cos((n + 1) * Math.PI * 2))) * 2 * spread);
      px(x, roof, 1, edge - roof + 1, "#243e45");
      const fill = n < -0.47 ? "#528985" : n < 0.04 ? "#629c94" : n < 0.56 ? "#417c79" : "#356265";
      if (edge > roof + 1) px(x, roof + 1, 1, edge - roof - 1, fill);
      if (a < 0.88 && n < 0.57) px(x, roof + 1, 1, 1, n < 0.06 ? "#99b8a5" : "#77a393");
      if (a < 0.98) px(x, edge, 1, 1, "#d4ad79");
    }
    for (const direction of [-1, 1]) {
      for (let y = 2; y < depth; y++) {
        const x = Math.round(direction * half * 0.51 * Math.sqrt(y / depth));
        px(x, y, 1, 1, direction < 0 ? "#507e75" : "#396c6a");
      }
    }
    px(0, -1, 1, 2, "#594e41");
  }

  function drawCoupleOnMap(ctx, t, forceIndoor) {
    const p = state.player;
    const sc = forceIndoor ? 2.4 : 2;
    const dir = p.dir || "down";
    const inRoom = forceIndoor && state.interior ? state.interior.landmark : null;
    const season = !forceIndoor
      ? (window.TrailWorld ? window.TrailWorld.seasonAt(p.x, p.y) : "summer")
      : (inRoom === "zvezdny_camp" ? "autumn" : (inRoom === "orlyonok_flag" ? "spring" : "summer"));
    const charOpts = inRoom === "orlyonok_flag" ? { t, ceremonial: true } : { t };
    const winter = !forceIndoor && season === "winter";
    const celebrateHop = state.celebrateTimer > 0 ? Math.round(Math.abs(Math.sin(t * 14)) * 5) * 2 : 0;
    const bob = celebrateHop;
    const bankShift = forceIndoor ? 0 : getCoupleBankShift(p.x, p.y, dir);
    const px = Math.round((p.x + bankShift) / 2) * 2;
    const py = Math.round(p.y / 2) * 2;
    const speakerNow = getActiveSpeakerKey();

    // Единая пиксельная SE-тень вплотную от подошв обуви Таи и Серёжи (0px просвета, единый цвет и функция!)
    if (window.PixelSprites && window.PixelSprites.drawUnifiedShadowWorld && !state.emote && !(forceIndoor && state.worldPose && state.worldPose.kind === "indoor_sit")) {
      if (!state.dialogueSeq && (dir === "left" || dir === "right")) {
        window.PixelSprites.drawUnifiedShadowWorld(ctx, px, py, 2, { kind: "oval", rx: 10, ry: 2, castY: 4, yBase: -1 });
      } else {
        window.PixelSprites.drawUnifiedShadowWorld(ctx, px, py, 2, { kind: "box", xLeft: -15, xRight: 15, yBase: 0, height: 18, scale: 0.22 });
      }
    }

    const dy = Math.round((py - 23 * sc - bob) / 2) * 2;
    const sergeyFrame = p.frame === 0 ? 0 : (p.frame === 1 ? 3 : p.frame === 3 ? 1 : p.frame);

    // Посиделки за уютным столиком в кофейне, на скале Шаманке, в Москве или дома!
    if (forceIndoor && state.worldPose && state.worldPose.kind === "indoor_sit" && window.PixelSprites.drawSitLieCharacter) {
      const sx = Math.round(state.worldPose.x / 2) * 2;
      const sy = Math.round(state.worldPose.y / 2) * 2;
      if (speakerNow === "taya") drawSpeakerBackGlow(ctx, sx - 12, sy, "taya", t, sc);
      window.PixelSprites.drawSitLieCharacter(ctx, "taya", "sit", sx - 12, sy, sc, season, t, "right");
      if (speakerNow === "sergey") drawSpeakerBackGlow(ctx, sx + 12, sy, "sergey", t, sc);
      window.PixelSprites.drawSitLieCharacter(ctx, "sergey", "sit", sx + 12, sy, sc, season, t, "left");
      reportActor("taya", sx - 12, sy, 58, true);
      reportActor("sergey", sx + 12, sy, 58, true);
      if (state.carryingTreat && window.PixelSprites.drawHeldTreat) {
        window.PixelSprites.drawHeldTreat(ctx, sx, sy - 16, 2, state.carryingTreat, t);
      }
      window.PixelSprites.drawPixelHeart(ctx, sx - 6, sy - 64 + Math.round(Math.sin(t * 4.5) * 2), 2, "#ff4d6d", "#ffe07d");
      return;
    }

    // Обнимашки на месте: объятие, чмок, кружение, бум лбами, сердечки
    if (state.emote) {
      if (speakerNow === "taya") drawSpeakerBackGlow(ctx, px - 10, py, "taya", t, sc);
      if (speakerNow === "sergey") drawSpeakerBackGlow(ctx, px + 10, py, "sergey", t, sc);
      drawEmotePose(ctx, px, py, sc, season, t);
      reportActor("taya", px - 10, py, Math.round(25 * sc), true);
      reportActor("sergey", px + 10, py, Math.round(25 * sc), true);
      return;
    }

    if (state.dialogueSeq) {
      const is32 = !window.PixelSprites || !window.PixelSprites.getCharRes || window.PixelSprites.getCharRes() === "32";
      const shelter = forceIndoor ? 0 : 4 * smoothCover(trailRain.open);
      const tOff = forceIndoor ? 14 * sc : ((is32 ? 32 : 28) - shelter);
      const sOff = forceIndoor ? 2 * sc : ((is32 ? 0 : 4) + shelter);
      const tayaX = Math.round((px - tOff) / 2) * 2;
      const sergeyX = Math.round((px - sOff) / 2) * 2;
      const typing = state.dialogue && state.dialogue.active && state.dialogue.shownLen < state.dialogue.fullText.length;
      const talkBob = typing && Math.sin(t * 11) > 0.3 ? 2 : 0;
      const tBob = (typing && state.dialogue.who === "taya") ? talkBob : 0;
      const sBob = (typing && state.dialogue.who === "sergey") ? talkBob : 0;
      const at = state.dialogueSeq?.focus?.talkAt;
      const tDir = at ? faceCardinal(at.x - (tayaX + 8 * sc), at.y - py, dir) : "right";
      const sDir = at ? faceCardinal(at.x - (sergeyX + 8 * sc), at.y - py, dir) : "left";
      if (speakerNow === "taya") drawSpeakerBackGlow(ctx, tayaX + 8 * sc, py - tBob, "taya", t, sc);
      window.PixelSprites.drawCharacter(ctx, "taya", tayaX, dy - tBob, sc, 0, season, false, tDir, charOpts);
      if (speakerNow === "sergey") drawSpeakerBackGlow(ctx, sergeyX + 8 * sc, py - sBob, "sergey", t, sc);
      window.PixelSprites.drawCharacter(ctx, "sergey", sergeyX, dy - sBob, sc, 0, season, false, sDir, charOpts);
      reportActor("taya", tayaX + 8 * sc, py, Math.round(25 * sc), true);
      reportActor("sergey", sergeyX + 8 * sc, py, Math.round(25 * sc), true);
    } else if (dir === "left" || dir === "right") {
      const lead = dir === "right" ? 1 : -1;
      const sep = forceIndoor ? 14 : Math.round(14 - 4 * smoothCover(trailRain.open));
      const sergeyX = Math.round((px - 8 * sc + lead * sep) / 2) * 2;
      const tayaX = Math.round((px - 8 * sc - lead * sep) / 2) * 2;
      if (speakerNow === "sergey") drawSpeakerBackGlow(ctx, sergeyX + 8 * sc, py - 2, "sergey", t, sc);
      window.PixelSprites.drawCharacter(ctx, "sergey", sergeyX, dy - 2, sc, sergeyFrame, season, false, dir, charOpts);
      if (speakerNow === "taya") drawSpeakerBackGlow(ctx, tayaX + 8 * sc, py + 2, "taya", t, sc);
      window.PixelSprites.drawCharacter(ctx, "taya", tayaX, dy + 2, sc, p.frame, season, false, dir, charOpts);
      reportActor("sergey", sergeyX + 8 * sc, py - 2, Math.round(25 * sc), true);
      reportActor("taya", tayaX + 8 * sc, py + 2, Math.round(25 * sc), true);
    } else {
      const is32 = !window.PixelSprites || !window.PixelSprites.getCharRes || window.PixelSprites.getCharRes() === "32";
      const shelter = forceIndoor ? 0 : 4 * smoothCover(trailRain.open);
      const tOff = forceIndoor ? 14 * sc : ((is32 ? 32 : 28) - shelter);
      const sOff = forceIndoor ? 2 * sc : ((is32 ? 0 : 4) + shelter);
      const tayaX = Math.round((px - tOff) / 2) * 2;
      const sergeyX = Math.round((px - sOff) / 2) * 2;
      if (speakerNow === "taya") drawSpeakerBackGlow(ctx, tayaX + 8 * sc, py, "taya", t, sc);
      window.PixelSprites.drawCharacter(ctx, "taya", tayaX, dy, sc, p.frame, season, false, dir, charOpts);
      if (speakerNow === "sergey") drawSpeakerBackGlow(ctx, sergeyX + 8 * sc, py, "sergey", t, sc);
      window.PixelSprites.drawCharacter(ctx, "sergey", sergeyX, dy, sc, sergeyFrame, season, false, dir, charOpts);
      reportActor("taya", tayaX + 8 * sc, py, Math.round(25 * sc), true);
      reportActor("sergey", sergeyX + 8 * sc, py, Math.round(25 * sc), true);
    }
    if (state.carryingTreat && window.PixelSprites.drawHeldTreat && dir !== "up") {
      window.PixelSprites.drawHeldTreat(ctx, px - 20, dy + 34, 2, state.carryingTreat, t);
      if (state.carryingTreat === "coffee" || state.carryingTreat === "croissant") {
        window.PixelSprites.drawHeldTreat(ctx, px + 18, dy + 34, 2, state.carryingTreat, t);
      }
    }
    if (!forceIndoor && trailRain.open > 0.005) {
      drawPairUmbrella(ctx, trailRain.open);
    } else {
      window.PixelSprites.drawPixelHeart(ctx, px - 6, dy - 10 + Math.round(Math.sin(t * 4)) * 2, forceIndoor ? 1.5 : 2, "#ff4d6d", "#ffd0d9");
    }

    // Пиксельный пар изо рта на морозе!
    if (winter && dir !== "up") {
      const breath = (t * 0.55) % 1;
      if (breath < 0.45) {
        const a = (1 - breath / 0.45) * 0.6;
        const dSign = dir === "left" ? -1 : 1;
        ctx.fillStyle = `rgba(240, 248, 255, ${a.toFixed(2)})`;
        ctx.fillRect(Math.round((px + dSign * (8 + breath * 14)) / 2) * 2, Math.round((dy + 14 - breath * 12) / 2) * 2, 4, 4);
        ctx.fillRect(Math.round((px - 10 + dSign * (4 + breath * 12)) / 2) * 2, Math.round((dy + 16 - breath * 10) / 2) * 2, 4, 2);
      }
    }
  }

  function drawCoupleReflection(ctx, cx, bottomY, _mx, _my, _mw, _mh, t) {
    const S = window.PixelSprites;
    if (!S || !S.drawCharacter || state.gymLive || state.worldPose) return;
    const sc = 2.2;
    const nowT = typeof t === "number" ? t : 0;
    const p = state.player;
    const reflDir = p.dir === "up" ? "down" : p.dir === "down" ? "up" : p.dir;
    const sergeyFrame = (p.frame + (p.frame ? 1 : 0)) % 3;
    const dy = Math.round((bottomY - 23 * sc) / 2) * 2;
    const isCeremonial = Boolean(state.interior && state.interior.landmark === "orlyonok_flag");
    const reflOpts = isCeremonial ? { t: nowT, ceremonial: true } : { t: nowT };
    const reflSeason = isCeremonial ? "spring" : "summer";
    if (p.dir === "left" || p.dir === "right") {
      const lead = p.dir === "right" ? 1 : -1;
      const sep = 14;
      const sergeyX = Math.round((cx - 8 * sc + lead * sep) / 2) * 2;
      const tayaX = Math.round((cx - 8 * sc - lead * sep) / 2) * 2;
      S.drawCharacter(ctx, "sergey", sergeyX, dy - 1, sc, sergeyFrame, reflSeason, false, reflDir, reflOpts);
      S.drawCharacter(ctx, "taya", tayaX, dy + 1, sc, p.frame, reflSeason, false, reflDir, reflOpts);
    } else {
      const tayaX = Math.round((cx - 14 * sc) / 2) * 2;
      const sergeyX = Math.round((cx - 2 * sc) / 2) * 2;
      S.drawCharacter(ctx, "taya", tayaX, dy, sc, p.frame, reflSeason, false, reflDir, reflOpts);
      S.drawCharacter(ctx, "sergey", sergeyX, dy, sc, sergeyFrame, reflSeason, false, reflDir, reflOpts);
    }
  }

  /* ==========================================================================
     ОРГАНИЧЕСКИЕ ФОЛИ-ТОНЫ И БЕЗОПАСНЫЕ ЗАГЛУШКИ ДЛЯ СОВМЕСТИМОСТИ
     ========================================================================== */
  function sqTone(freq, dur, type, vol, slideTo) {
    // 0 синтетических 8-битных осцилляторов - только живые органичные фоли-звуки!
    if (!ambientMusic.on) return;
    if (freq >= 400) Sfx.foley("clink", 0.13);
    else if (slideTo && slideTo > freq) Sfx.foley("whoosh", 0.13);
    else Sfx.foley("punch", 0.14);
  }
  function sqGunshotSfx() {}
  function startSchoolScenario() { return false; }
  function stopSchoolScenario() {}
  function syncSchoolScenarioHud() {}
  function schoolScenarioDash() { return false; }
  function schoolScenarioAction() { return false; }
  function updateSchoolScenario() {}
  function drawSchoolScenarioWorld() {}
  function drawSchoolScenarioFront() {}
  function makeYardWave() { return []; }
  /* ==========================================================================
     «ЗНАМЕННАЯ ГРУППА» В «ОРЛЁНКЕ» (БЕСШОВНАЯ РИТМ-МИНИ-ИГРА НА КАНВАСЕ!)
     ========================================================================== */
  const CEREMONY_DONE_BUBBLES = {
    flag_ceremony: "Знамя «Орлёнка» поднято! Наша мечта сбылась, Тая!",
    camp_guitar: "Тёплая песня в орлятском кругу под шум Чёрного моря!",
  };

  function isFlagCeremonySpot(spotOrGame) {
    if (!spotOrGame) return false;
    return spotOrGame.gameId === "flag_ceremony"
      || spotOrGame.id === "flag_ceremony"
      || spotOrGame.id === "flag-ceremony-pole";
  }

  function finishGymLive(g) {
    const doneId = (g && g.gameId) || "flag_ceremony";
    const doneX = g ? g.x : state.player.x;
    const doneY = g ? g.y : state.player.y;
    const isFlagCeremony = isFlagCeremonySpot(g)
      || Boolean(state.interior && state.interior.room && state.interior.room.id === "orlyonok_flag");
    stopGymLive();
    state.gymDone.add(doneId);
    if (isFlagCeremony) {
      state.gymDone.add("flag_ceremony");
      window.__flagCeremonyProgress = 1;
      window.__flagRaised = true;
      state.story.orlyonokFlag = true;
      state.story.flagGroupDone = true;
    }
    const doneCount = CEREMONY_GAMES.filter((id) => state.gymDone.has(id)).length;
    const allCeremonyDone = doneCount >= CEREMONY_GAMES.length;
    window.__gymAllDone = allCeremonyDone;
    saveStory();
    if (isFlagCeremony || allCeremonyDone) {
      advanceChronologyHint(true);
    }
    renderTrailChaptersUI(true);
    updateTrailNextButton();
    state.celebrateTimer = 1.6;
    playSfx("ach");
    for (let i = 0; i < 20; i++) {
      const ang = (Math.PI * 2 * i) / 20;
      state.mapSparks.push({
        x: doneX,
        y: doneY - 26,
        vx: Math.cos(ang) * (50 + Math.random() * 64),
        vy: Math.sin(ang) * (40 + Math.random() * 42) - 58,
        col: ["#ffe07d", "#ff4d6d", "#ffd43b", "#fff3bf"][i % 4],
        life: 0.75 + Math.random() * 0.45,
        heart: i % 3 === 0,
      });
    }
    updateInteriorHud();
    updateQuestPill();
    if (isFlagCeremony) {
      unlockAchievement("flag_ceremony", "Знаменная группа «Орлёнка»");
      setSpeech("Знамя «Орлёнка» поднято! Наша мечта сбылась, Тая!", 5.2, "sergey", "love");
    } else {
      setSpeech(CEREMONY_DONE_BUBBLES[doneId] || "Отличный такт, Тая!", 4.0, "sergey", "happy");
    }
  }

  function startGymLive(spot) {
    if (!spot) return;
    const gameId = spot.gameId || (spot.id === "flag-ceremony-pole" ? "flag_ceremony" : null);
    if (!gameId) return;
    const normalizedSpot = spot.gameId ? spot : { ...spot, gameId };
    state.emote = null;
    if (state.worldPose) exitWorldPose(false);
    state.player.target = null;
    state.player.path = [];
    state.player.pendingSpot = null;
    state.dialogueSeq = null;
    hideDialogue();
    const MG = getMinigamesApi();
    state.gymLive = MG && typeof MG.create === "function"
      ? MG.create(normalizedSpot)
      : {
          gameId,
          id: normalizedSpot.id || gameId,
          x: normalizedSpot.x,
          y: normalizedSpot.y,
          title: normalizedSpot.shortLabel || "ЗНАМЕННАЯ ГРУППА",
          reps: 0,
          rep: 0,
          goal: 5,
          target: 5,
          cursor: 0.18,
          dir: 1,
          speed: 1.12,
          lift: 0,
          bannerProgress: 0,
          flash: 0,
          t: 0,
        };
    if (state.gymLive) {
      state.gymLive.id = normalizedSpot.id || state.gymLive.id || gameId;
      state.gymLive.rep = state.gymLive.reps || 0;
      state.gymLive.target = state.gymLive.goal || 5;
    }
    window.__gymActive = gameId;
    window.__gymLift = 0;
    if (isFlagCeremonySpot(normalizedSpot)) {
      window.__flagCeremonyProgress = 0;
      window.__flagRaised = false;
    }
    document.body.classList.add("gym-live-open");
  }

  function stopGymLive() {
    const wasFlag = isFlagCeremonySpot(state.gymLive);
    state.gymLive = null;
    window.__gymActive = null;
    window.__gymLift = 0;
    if (wasFlag && (state.story.orlyonokFlag || state.story.flagGroupDone)) {
      window.__flagRaised = true;
      window.__flagCeremonyProgress = 1;
    }
    document.body.classList.remove("gym-live-open");
  }

  function hitGymLive() {
    const g = state.gymLive;
    if (!g) return;
    const MG = getMinigamesApi();
    let res;
    if (MG && typeof MG.hit === "function") {
      res = MG.hit(g);
    } else {
      const ok = g.cursor >= 0.20 && g.cursor <= 0.80;
      if (ok) {
        g.reps = (g.reps || 0) + 1;
        g.lift = 1;
        g.flash = 1;
      } else {
        g.flash = -1;
      }
      res = { ok, done: g.reps >= (g.goal || 5), tone: ok ? 480 : 185, colors: ["#ffe07d", "#ff4d6d"] };
    }
    g.rep = g.reps || 0;
    g.target = g.goal || 5;
    if (res.ok) {
      if (isFlagCeremonySpot(g)) {
        window.__flagCeremonyProgress = Math.max(0, Math.min(1, g.rep / Math.max(1, g.target)));
      }
      sqTone(res.tone || 460, 0.055, "triangle", 0.012);
      const cols = res.colors || ["#ffe066", "#ff4d6d"];
      const sparkCount = res.perfect ? 11 : 7;
      for (let i = 0; i < sparkCount; i++) {
        const a = (Math.PI * 2 * i) / sparkCount;
        state.mapSparks.push({
          x: g.x,
          y: g.y - 36,
          vx: Math.cos(a) * (40 + Math.random() * 44),
          vy: Math.sin(a) * 32 - 46,
          col: cols[i % cols.length],
          life: 0.55 + Math.random() * 0.25,
          heart: i % 3 === 0,
        });
      }
      if (res.done || g.rep >= g.target) {
        finishGymLive(g);
      }
    } else {
      sqTone(res.tone || 180, 0.07, "triangle", 0.012, 120);
      if (res.stumble) {
        state.camShake = Math.max(state.camShake || 0, 4);
        const cols = res.colors || ["#ff4d4d", "#ffa8a8"];
        for (let i = 0; i < 8; i++) {
          const a = (Math.PI * 2 * i) / 8;
          state.mapSparks.push({
            x: g.x,
            y: g.y - 30,
            vx: Math.cos(a) * (34 + Math.random() * 28),
            vy: Math.sin(a) * 24 - 28,
            col: cols[i % cols.length],
            life: 0.45 + Math.random() * 0.2,
            heart: false,
          });
        }
      }
    }
  }

  function updateGymLive(dt) {
    const g = state.gymLive;
    if (!g) return;
    const MG = getMinigamesApi();
    if (MG && typeof MG.update === "function") {
      MG.update(g, dt);
    } else {
      g.t += dt;
      g.cursor += g.dir * g.speed * dt;
      if (g.cursor >= 1) { g.cursor = 1; g.dir = -1; }
      if (g.cursor <= 0) { g.cursor = 0; g.dir = 1; }
      g.lift = Math.max(0, g.lift - dt * 2.2);
      g.flash = g.flash > 0 ? Math.max(0, g.flash - dt * 3) : Math.min(0, g.flash + dt * 3);
    }
    g.rep = g.reps || 0;
    g.target = g.goal || 5;
    window.__gymLift = g.lift;
    if (isFlagCeremonySpot(g)) {
      const targetProg = Math.max(0, Math.min(1, g.rep / Math.max(1, g.target)));
      window.__flagCeremonyProgress = typeof g.bannerProgress === "number" ? g.bannerProgress : targetProg;
    }
    if (g.rep >= g.target) {
      finishGymLive(g);
      return;
    }

    const moving = Boolean(state.joyVec) || state.input.up || state.input.down || state.input.left || state.input.right;
    if (moving && g.t > 0.32) {
      stopGymLive();
      updatePlayer(dt);
      return;
    }
    for (let i = state.mapSparks.length - 1; i >= 0; i--) {
      const sp = state.mapSparks[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vy += 110 * dt;
      sp.life -= dt;
      if (sp.life <= 0) state.mapSparks.splice(i, 1);
    }
  }

  function drawGymLiveBar(ctx, g, t) {
    const MG = getMinigamesApi();
    if (MG && typeof MG.drawWidget === "function") {
      MG.drawWidget(ctx, g, t || 0);
      return;
    }
    const bw = 76;
    const bh = 10;
    const bx = Math.round(g.x - bw / 2);
    const by = Math.round(g.y - 70);
    ctx.fillStyle = "#12151e";
    ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
    ctx.fillStyle = "#242938";
    ctx.fillRect(bx, by, bw, bh);
  }

  /* ==========================================================================
     СЕРЁЖА И ТАЯ: ПРОГУЛОЧНАЯ LAMBORGHINI И 3D-КАЧЕЛИ (СОВМЕСТИМОСТЬ)
     ========================================================================== */
  function yardCar() {
    if (!window.__yardCar) {
      window.__yardCar = { x: 770, y: 268, col: "#d4a238", facingLeft: true, dir8: 4, vx: 0, vy: 0 };
    }
    return window.__yardCar;
  }

  function carFits(nx, ny, dir8) {
    const hw = (dir8 === 2 || dir8 === 6) ? 18 : 26;
    return canWalkTo(nx - hw, ny) && canWalkTo(nx + hw, ny) && canWalkTo(nx, ny);
  }

  function startYardCar() {
    const c = yardCar();
    c.vx = 0;
    c.vy = 0;
    c.brake = false;
    c.hornPulse = 1;
    state.emote = null;
    clearInputs();
    state.car = c;
    window.__yardCarDriving = true;
    state.player.x = c.x;
    state.player.y = c.y;
    state.skids = state.skids || [];
    playSfx("horn");
    Sfx.startEngine();
    setSpeech("Серёж, заводи нашу Lamborghini — поехали в закат!", 3, "taya", "happy");
  }

  function exitYardCar(silent) {
    const c = state.car;
    if (!c) return;
    state.car = null;
    window.__yardCarDriving = false;
    c.vx = 0;
    c.vy = 0;
    c.brake = false;
    c.hornPulse = 1;
    Sfx.stopEngine();
    const spots = [[c.x, c.y + 32], [c.x, c.y - 34], [c.x - 52, c.y + 8], [c.x + 52, c.y + 8]];
    let placed = false;
    for (const [sx, sy] of spots) {
      if (canWalkTo(sx, sy)) {
        state.player.x = sx;
        state.player.y = sy;
        placed = true;
        break;
      }
    }
    if (!placed) {
      state.player.x = c.x;
      state.player.y = c.y + 32;
    }
    clearInputs();
    if (!silent) setSpeech("Припарковали нашу Lamborghini — пойдём гулять дальше, Тая!", 3, "sergey", "happy");
  }

  function updateYardCar(dt) {
    const c = state.car;
    if (!c) return;
    let ix = (state.input.right ? 1 : 0) - (state.input.left ? 1 : 0);
    let iy = (state.input.down ? 1 : 0) - (state.input.up ? 1 : 0);
    const il = Math.hypot(ix, iy);
    if (il > 0) { ix /= il; iy /= il; }
    const MAXV = 320;
    const tvx = ix * MAXV;
    const tvy = iy * MAXV * 0.8;
    const k = Math.min(1, dt * (il > 0 ? 2.4 : 1.5));
    const prevSpeed = Math.hypot(c.vx, c.vy);
    const turnDot = il > 0 && prevSpeed > 1 ? (c.vx * tvx + c.vy * tvy) / (prevSpeed * MAXV) : 1;
    c.vx += (tvx - c.vx) * k;
    c.vy += (tvy - c.vy) * k;

    const nx = c.x + c.vx * dt;
    if (carFits(nx, c.y, c.dir8)) {
      c.x = nx;
    } else {
      if (Math.abs(c.vx) > 120) { state.camShake = Math.max(state.camShake, 5); sqTone(90, 0.08, "triangle", 0.03, 60); }
      c.vx *= -0.35;
    }
    const ny = c.y + c.vy * dt;
    if (carFits(c.x, ny, c.dir8)) {
      c.y = ny;
    } else {
      if (Math.abs(c.vy) > 120) { state.camShake = Math.max(state.camShake, 5); sqTone(90, 0.08, "triangle", 0.03, 60); }
      c.vy *= -0.35;
    }
    if (Math.abs(c.vx) > 18) c.facingLeft = c.vx < 0;
    if (Math.hypot(c.vx, c.vy) > 14) c.dir8 = vecToDir8(c.vx, c.vy, c.dir8);
    else if (il > 0) c.dir8 = vecToDir8(ix, iy, c.dir8);

    // Анимации Lamborghini: вращение дисков, стоп-огни и выхлоп
    const speed = Math.hypot(c.vx, c.vy);
    c.wheelPhase = (c.wheelPhase || 0) + speed * dt * 0.14;
    c.brake = (il <= 0 && speed > 20) || (il > 0 && speed > 70 && turnDot < 0);
    c.hornPulse = Math.max(0, (c.hornPulse || 0) - dt * 2.2);
    spawnCarPuffs(c.x, c.y, c.dir8 || 0, speed, "summer", dt, c);
    state.player.x = c.x;
    state.player.y = c.y;
    state.player.frame = speed > 20 ? 1 : 0;
    Sfx.setEngineSpeed(speed / MAXV);
    for (let i = state.mapSparks.length - 1; i >= 0; i--) {
      const sp = state.mapSparks[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vy += (sp.gravity != null ? sp.gravity : 120) * dt;
      sp.life -= dt;
      if (sp.life <= 0) state.mapSparks.splice(i, 1);
    }
  }

  function startSwing() {
    state.emote = null;
    clearInputs();
    state.swing = { t: 0, phase: 0, amp: 0.34, push: 0, lastSign: 1 };
    window.__swingActive = true;
    setSpeech("Серёжа, раскачай меня! Жми ещё раз!", 3.2, "taya", "love");
  }

  function stopSwing() {
    state.swing = null;
    window.__swingActive = false;
  }

  function pumpSwing() {
    const s = state.swing;
    if (!s) return;
    s.amp = Math.min(1.15, s.amp + 0.17);
    s.push = 0.35;
    if (s.amp > 1.0) setSpeech("Ааа, выше-выше!!", 1.6, "taya", "love");
  }

  function updateSwing(dt) {
    const s = state.swing;
    if (!s) return;
    s.t += dt;
    s.phase += dt * 2.7;
    s.amp = Math.max(0.3, s.amp - dt * 0.035);
    s.push = Math.max(0, s.push - dt);
    const sign = Math.cos(s.phase) >= 0 ? 1 : -1;
    if (sign !== s.lastSign) {
      s.lastSign = sign;
      Sfx.play("swing", 0.025 + s.amp * 0.028);
      if (Math.random() < 0.35) {
        state.mapSparks.push({ x: 182, y: 298, vx: (Math.random() - 0.5) * 40, vy: -40, col: "#ff4d6d", life: 1, heart: true });
      }
    }
    const moving = state.input.up || state.input.down || state.input.left || state.input.right;
    if (moving && s.t > 0.4) stopSwing();
    for (let i = state.mapSparks.length - 1; i >= 0; i--) {
      const sp = state.mapSparks[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vy += 60 * dt;
      sp.life -= dt;
      if (sp.life <= 0) state.mapSparks.splice(i, 1);
    }
  }

  // Псевдо-3D качели: Серёжа стоит справа от стойки и раскачивает, Тая сидит на сиденье
  function drawSwingScene(ctx, t) {
    const S = window.PixelSprites;
    const s = state.swing;
    const snap = (v) => Math.round(v / 2) * 2;
    const theta = Math.max(-0.95, Math.min(0.95, s.amp * Math.sin(s.phase)));
    const z = Math.sin(theta);
    const pivY = 286;
    const seatCX = 182;
    const seatY = Math.round(318 - (1 - Math.cos(theta)) * 9 + z * 9);
    const k = 1 + z * 0.20;
    const sw = snap(34 * k);
    const sh = Math.max(4, snap(6 * k));
    const seatLX = seatCX - Math.round(sw / 2) + 3;
    const seatRX = seatCX + Math.round(sw / 2) - 3;

    // 1. Тень сиденья
    ctx.fillStyle = "rgba(30, 20, 40, 0.22)";
    ctx.fillRect(snap(seatCX - 14 * k), snap(340 + z * 8), snap(28 * k), 6);

    // 2. Серёжа стоит сбоку справа от стойки качелей
    const pushOff = s.push > 0 ? 4 : 0;
    S.drawCharacter(ctx, "sergey", snap(228 - 8 * 2.3), snap(338 - 23 * 2.3), 2.3, 0, "spring", false, "left");
    if (s.push > 0) {
      drawRoundHand(ctx, snap(210 - pushOff), snap(308), false);
    }

    // 3. Цепи строго от верхней перекладины (166, 198) к краям сиденья
    ctx.fillStyle = "#cfd8e6";
    [[166, seatLX], [198, seatRX]].forEach(([pvx, ex]) => {
      const steps = 14;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        ctx.fillRect(Math.round(pvx + (ex - pvx) * u) - 1, Math.round(pivY + (seatY - pivY) * u), 2, 2);
      }
    });

    // 4. Синяя доска сиденья
    ctx.fillStyle = "#143570";
    ctx.fillRect(snap(seatCX - sw / 2), snap(seatY), sw, sh);
    ctx.fillStyle = "#3b8ce0";
    ctx.fillRect(snap(seatCX - sw / 2) + 2, snap(seatY) + 1, sw - 4, Math.max(2, sh - 3));

    // 5. Тая сидит на сиденье (верх туловища от спрайта, ноги согнуты вперёд)
    const sc2 = 2.2 * k;
    const dTopY = snap(seatY - 17 * sc2);
    ctx.save();
    ctx.beginPath();
    ctx.rect(seatCX - 40, dTopY - 8, 80, Math.max(8, (seatY + 2) - (dTopY - 8)));
    ctx.clip();
    S.drawCharacter(ctx, "taya", snap(seatCX - 8 * sc2), dTopY, sc2, 0, "spring", false, "down");
    ctx.restore();

    // Согнутые ноги и светло-голубые джинсы с замшевыми ботинками Таи
    const legDrop = Math.max(6, Math.round((8 + z * 3) * k));
    const legW = Math.max(4, Math.round(4 * k));
    const lx1 = Math.round(seatCX - 6 * k);
    const lx2 = Math.round(seatCX + 2 * k);
    ctx.fillStyle = "#120d15";
    ctx.fillRect(lx1 - 1, seatY + 2, legW + 2, legDrop + 3);
    ctx.fillRect(lx2 - 1, seatY + 2, legW + 2, legDrop + 3);
    ctx.fillStyle = "#8cb0d6";
    ctx.fillRect(lx1, seatY + 2, legW, Math.max(2, legDrop - 2));
    ctx.fillRect(lx2, seatY + 2, legW, Math.max(2, legDrop - 2));
    ctx.fillStyle = "#9c7248";
    ctx.fillRect(lx1, seatY + legDrop - 1, legW, 4);
    ctx.fillRect(lx2, seatY + legDrop - 1, legW, 4);

    // Рукава тёмно-синего свитера и ладошки держатся за цепи
    const gripY = Math.round(seatY - 10 * k);
    const shY = Math.round(seatY - 12 * k);
    const drawArmToChain = (shX, grX) => {
      const steps = 6;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const ax = Math.round(shX + (grX - shX) * u);
        const ay = Math.round(shY + (gripY - shY) * u);
        ctx.fillStyle = "#120d15";
        ctx.fillRect(ax - 2, ay - 2, 5, 5);
        ctx.fillStyle = "#1d243b";
        ctx.fillRect(ax - 1, ay - 1, 3, 3);
      }
      ctx.fillStyle = "#120d15";
      ctx.fillRect(Math.round(grX - 3), gripY - 2, 6, 6);
      ctx.fillStyle = "#f4c29e";
      ctx.fillRect(Math.round(grX - 2), gripY - 1, 4, 4);
      ctx.fillStyle = "#ffd9ba";
      ctx.fillRect(Math.round(grX - 1), gripY - 1, 2, 1);
    };
    drawArmToChain(seatCX - Math.round(8 * k), seatLX);
    drawArmToChain(seatCX + Math.round(8 * k), seatRX);

    // 6. Перерисовываем верхнюю перекладину поверх крепления цепей
    ctx.fillStyle = "#5c250b";
    ctx.fillRect(148, 280, 68, 8);
    ctx.fillStyle = "#e66229";
    ctx.fillRect(150, 282, 64, 4);
  }

  function drawYardVehicles(ctx, t) {
    const S = window.PixelSprites;
    const c = yardCar();
    const cx = Math.round(c.x / 2) * 2;
    const cy = Math.round(c.y / 2) * 2;
    const carSpd = Math.hypot(c.vx || 0, c.vy || 0);
    if (S.drawCar8) {
      S.drawCar8(ctx, cx, cy, 2.2, c.col, c.dir8 != null ? c.dir8 : (c.facingLeft ? 4 : 0), {
        snow: false,
        people: Boolean(state.car),
        moving: Boolean(state.car) && carSpd > 14,
        wheelPhase: c.wheelPhase || 0,
        brake: Boolean(state.car && c.brake),
        hornPulse: c.hornPulse || 0,
        t,
      });
    } else {
      S.drawCar(ctx, cx, cy, 2, c.col, c.facingLeft);
    }
  }

  function startYardScenario() { return false; }
  function stopYardScenario() {}
  function syncYardScenarioHud() {}
  function yardScenarioDash() { return false; }
  function yardScenarioAction() { return false; }
  function checkYardWaveClear() { return false; }
  function updatePodiezdScenario() {}
  function updateYardScenario() {}
  function drawYardScenarioWorld() {}
  function drawYardScenarioFront() {}
  function isInteriorStorySpotDone(it) {
    if (!it) return false;
    const st = state.story || {};
    if (it.id === "camp_meet_spot") return Boolean(st.orlyonokMeet);
    if (it.id === "ny_confess_spot") return Boolean(st.distanceNy);
    if (it.id === "baikal_cliff_photo") return Boolean(st.irkutskBaikal);
    if (it.id === "moscow_view") return Boolean(st.moscowTrip);
    if (it.id === "home_lambo_keys") return Boolean(st.yoshkarHome);
    return false;
  }

  function drawInteriorScene(ctx, vw, vh, t) {
    resetDrawnActors();
    const room = state.interior.room;
    const z = Math.max(1, state.camZoom.cur || 1);
    const viewW = z > 1.001 ? Math.max(240, Math.min(room.w, vw / z)) : vw;
    const viewH = z > 1.001 ? Math.max(150, Math.min(room.h, vh / z)) : vh;
    state.lastViewW = viewW;
    state.lastViewH = viewH;
    const shX = state.camShake > 0.3 ? Math.round(((Math.random() - 0.5) * state.camShake) / 2) * 2 : 0;
    const shY = state.camShake > 0.3 ? Math.round(((Math.random() - 0.5) * state.camShake) / 2) * 2 : 0;
    const rawCamX = viewW < room.w ? Math.max(0, Math.min(room.w - viewW, state.camera.x)) : -(viewW - room.w) / 2;
    const rawCamY = viewH < room.h ? Math.max(0, Math.min(room.h - viewH, state.camera.y)) : -(viewH - room.h) / 2;
    const camX = Math.floor(rawCamX / 2) * 2 + shX;
    const camY = Math.floor(rawCamY / 2) * 2 + shY;
    const zx = z > 1.001 ? (vw / Math.max(1, viewW)) : 1;
    const zy = z > 1.001 ? (vh / Math.max(1, viewH)) : 1;
    const pctx = ctx;

    // Прямой чёткий 1:1 рендер интерьера в видимый #map-canvas (без промежуточного mapPixCanvas!)
    pctx.save();
    pctx.setTransform(zx, 0, 0, zy, 0, 0);
    pctx.imageSmoothingEnabled = false;
    pctx.fillStyle = room.bgColor || "#12151e";
    pctx.fillRect(0, 0, viewW + 4, viewH + 4);
    pctx.translate(-camX, -camY);

    room.drawBackground(pctx, t, state.player, drawCoupleReflection);

    // Пиксельные интерактивные площадки внутри помещения (скрываем во время церемонии, кат-сцен и поз отдыха!)
    if (!state.gymLive && !state.cinematic && !state.worldPose) {
      (room.interactables || []).forEach((it) => {
        const isNear = state.nearSpot && state.nearSpot.id === it.id;
        const pulse = Math.round(Math.sin(t * 4.5) * 2) * 2;
        if (it.kind === "story_spot") {
          const done = isInteriorStorySpotDone(it);
          drawPixelPad(
            pctx,
            it.x,
            it.y,
            18 + pulse,
            14 + Math.round(pulse * 0.5),
            done ? "rgba(123, 224, 136, 0.30)" : (isNear ? "rgba(255, 224, 125, 0.42)" : "rgba(255, 77, 109, 0.26)"),
            done ? "#7be088" : (isNear ? "#ffe07d" : "#ff4d6d")
          );
          if (window.PixelSprites && window.PixelSprites.drawPixelHeart) {
            window.PixelSprites.drawPixelHeart(
              pctx,
              it.x - 6,
              it.y - 6,
              2,
              done ? "#7be088" : (isNear ? "#ffe07d" : "#ff4d6d"),
              "#fff0f3"
            );
          }
        } else if (it.kind === "calendar") {
          drawPixelPad(pctx, it.x, it.y, 18 + pulse, 14 + Math.round(pulse * 0.5), isNear ? "rgba(255, 224, 125, 0.36)" : "rgba(255, 77, 109, 0.24)", isNear ? "#ffe07d" : "#ff4d6d");
          window.PixelSprites.drawPixelHeart(pctx, it.x - 6, it.y - 6, 2, isNear ? "#ffe07d" : "#ff4d6d", "#fff0f3");
        } else if (it.kind === "flag_minigame" || it.kind === "minigame") {
          const completed = state.gymDone.has(it.gameId)
            || (isFlagCeremonySpot(it) && Boolean(state.story.orlyonokFlag || state.story.flagGroupDone));
          drawPixelPad(
            pctx,
            it.x,
            it.y,
            18 + pulse,
            14 + Math.round(pulse * 0.5),
            completed ? "rgba(123, 224, 136, 0.32)" : (isNear ? "rgba(255, 224, 125, 0.46)" : "rgba(217, 43, 63, 0.30)"),
            completed ? "#7be088" : (isNear ? "#ffe07d" : "#f5c236")
          );
        } else if (it.kind === "cafe_order" || it.kind === "cafe_treat" || it.kind === "cafe_sit") {
          drawPixelPad(
            pctx,
            it.x,
            it.y,
            15 + pulse,
            12 + Math.round(pulse * 0.5),
            isNear ? "rgba(255, 224, 125, 0.44)" : "rgba(255, 168, 96, 0.26)",
            isNear ? "#ffe07d" : "#ffad66"
          );
        } else if (it.kind === "flavor" || it.kind === "swing") {
          drawPixelPad(pctx, it.x, it.y, 10 + pulse, 8, isNear ? "rgba(255, 224, 125, 0.35)" : "rgba(255, 224, 125, 0.16)", isNear ? "#fff5cc" : "#ffe07d");
          pctx.fillStyle = isNear ? "#fff5cc" : "#ffe07d";
          pctx.fillRect(Math.round(it.x / 2) * 2 - 2, Math.round(it.y / 2) * 2 - 2, 4, 4);
        }
      });
    }

    if (state.player.target && !state.cinematic) {
      const pulse = 6 + Math.round(Math.sin(t * 8)) * 2;
      drawPixelPad(pctx, state.player.target.x, state.player.target.y, pulse, Math.max(4, Math.round(pulse * 0.6)), "rgba(255, 224, 125, 0.16)", "#ffe07d");
    }

    // Честная Y-сортировка мебели, декора, NPC, церемонии и пары Серёжи и Таи!
    const hideRoomNpcs = Boolean(state.cinematic && state.cinematic.hideNpcs);
    const depthList = [];
    if (typeof room.getDepthObjects === "function") {
      const objs = room.getDepthObjects(t, state.player, {
        gymLive: state.gymLive,
        worldPose: state.worldPose,
        hideNpcs: hideRoomNpcs,
      });
      for (let i = 0; i < objs.length; i++) depthList.push(objs[i]);
    }
    const IApi = getInteriorsApi();
    if (IApi && IApi.getRoomNpcDepthObjects) {
      const npcs = IApi.getRoomNpcDepthObjects(room.id, t, hideRoomNpcs);
      for (let i = 0; i < npcs.length; i++) depthList.push(npcs[i]);
    }
    if (state.dialogue.active && state.dialogue.actor) {
      const nAct = state.dialogue.actor;
      const nx = (typeof nAct.cx === "number" ? nAct.cx : nAct.x) + (nAct.dodgeX || 0);
      const ny = (typeof nAct.cy === "number" ? nAct.cy : nAct.y) + (nAct.dodgeY || 0);
      if (Number.isFinite(nx + ny)) {
        reportActor(nAct.id ? `npc:${nAct.id}` : "npc", nx, ny, 60, true);
        depthList.push({
          y: Math.round(ny) - 0.1,
          draw: (c) => drawSpeakerBackGlow(c, 2 * Math.round(nx / 2), 2 * Math.round(ny / 2), "npc", t, 2.2),
        });
      }
    }

    const MG = getMinigamesApi();
    const customFlagDraw = MG && MG.flag_ceremony && typeof MG.flag_ceremony.drawExercise === "function"
      ? MG.flag_ceremony.drawExercise
      : null;

    if (state.gymLive && (typeof room.drawExercise === "function" || (isFlagCeremonySpot(state.gymLive) && customFlagDraw))) {
      const exY = state.gymLive.gameId === "flag_ceremony" ? 316 : Math.round(state.gymLive.y);
      depthList.push({
        y: exY,
        draw: (c) => {
          if (typeof room.drawExercise === "function") {
            room.drawExercise(c, state.gymLive.gameId, state.gymLive.lift, t);
          } else if (customFlagDraw) {
            customFlagDraw(c, state.gymLive.gameId, state.gymLive.lift, t);
          }
        },
      });
    } else if (!state.car && !state.swing) {
      depthList.push({
        y: Math.round(state.player.y),
        draw: (c) => drawCoupleOnMap(c, t, true),
      });
    }

    depthList.sort((a, b) => a.y - b.y);
    for (let i = 0; i < depthList.length; i++) {
      depthList[i].draw(pctx);
    }

    // Праздничные пиксельные искорки и сердечки в простое
    state.mapSparks.forEach((sp) => {
      if (sp.heart && window.PixelSprites) {
        window.PixelSprites.drawPixelHeart(pctx, Math.round(sp.x / 2) * 2, Math.round(sp.y / 2) * 2, 1, sp.col, "#ffd0d9");
      } else {
        const sz = sp.size || 4;
        pctx.fillStyle = sp.col;
        pctx.fillRect(Math.round(sp.x / 2) * 2, Math.round(sp.y / 2) * 2, sz, sz);
      }
    });

    // Потолочные светильники и блики СТРОГО до виджета церемонии, чтобы не резать дугу!
    if (typeof room.drawOverlay === "function") {
      room.drawOverlay(pctx, t);
    }
    if (state.gymLive) {
      drawGymLiveBar(pctx, state.gymLive, t);
    }
    pctx.restore();

    // Чёткие кириллические таблички 1:1 в device pixels на #map-text-canvas (CrispText) + debug-оверлей!
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (state.debugCollisions && state.interior && state.interior.room) {
      ctx.save();
      ctx.setTransform(zx, 0, 0, zy, 0, 0);
      drawDebugCollisionsInterior(ctx, state.interior.room, camX, camY);
      ctx.restore();
    }

    CrispText.begin(camX, camY, viewW, viewH);
    drawSlapEmotePopText();
    if (state.gymLive) {
      const g = state.gymLive;
      const tagTxt = MG && typeof MG.getTagText === "function"
        ? MG.getTagText(g)
        : `${g.title} · ${g.reps}/${g.goal}`;
      const tagPos = MG && typeof MG.getTagPos === "function"
        ? MG.getTagPos(g)
        : { x: g.x, y: g.y - 102 };
      CrispText.tag(tagPos.x, tagPos.y, tagTxt, "#ffe07d", "#ffffff");
    }

    if (Array.isArray(room.labels) && !state.cinematic) {
      room.labels.forEach((l) => {
        if (l.bg || l.border) {
          CrispText.tag(l.x, l.y, l.text, l.border || "#ffe07d", l.color || "#ffffff", l.bg);
        } else {
          CrispText.label(l.x, l.y, l.text, {
            color: l.color || "#ffffff",
            size: l.size || 12,
            outline: l.outline || "#17141a",
            align: l.align || "center",
          });
        }
      });
    }

    if (!state.cinematic && !state.gymLive && !state.worldPose) {
      (room.interactables || []).forEach((it) => {
        const isNear = state.nearSpot && state.nearSpot.id === it.id;
        const bobY = Math.round(Math.sin(t * 4.2 + it.x * 0.02) * 2.5);
        if (it.kind === "story_spot" && it.shortLabel) {
          const done = isInteriorStorySpotDone(it);
          CrispText.tag(
            it.x,
            it.y - 25 + bobY,
            it.shortLabel,
            done ? "#3fb555" : (isNear ? "#ffe07d" : "#ff4d6d"),
            "#fff8ea"
          );
        } else if (it.kind === "calendar" && it.shortLabel) {
          CrispText.tag(it.x, it.y - 25 + bobY, it.shortLabel, isNear ? "#ffe07d" : "#ff4d6d", "#fff8ea");
        } else if (it.kind === "swing" && it.shortLabel && !state.swing) {
          CrispText.tag(it.x, it.y - 25 + bobY, it.shortLabel, isNear ? "#ffe07d" : "#3b8ce0", "#ffffff");
        } else if (it.kind === "flag_minigame" || it.kind === "minigame") {
          const completed = state.gymDone.has(it.gameId)
            || (isFlagCeremonySpot(it) && Boolean(state.story.orlyonokFlag || state.story.flagGroupDone));
          CrispText.label(it.x, it.y + 5, completed ? "" : ">", {
            color: completed ? "#d8ffe0" : "#fff8e8",
            size: 12,
            outline: "#17141a",
          });
          if (it.shortLabel) {
            CrispText.tag(
              it.x,
              it.y - 24 + bobY,
              it.shortLabel,
              completed ? "#3fb555" : (isNear ? "#ffe07d" : "#d92b3f"),
              "#ffffff"
            );
          }
        } else if ((it.kind === "cafe_order" || it.kind === "cafe_treat" || it.kind === "cafe_sit") && it.shortLabel) {
          CrispText.tag(it.x, it.y - 24 + bobY, it.shortLabel, isNear ? "#ffe07d" : "#ff9b54", "#ffffff");
        } else if (it.kind === "flavor" && it.shortLabel) {
          CrispText.tag(it.x, it.y - 22 + bobY, it.shortLabel, isNear ? "#ffe07d" : "#94a3b8", "#ffffff");
        }
      });
    }

    if (state.damageVignette > 0.02) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = `rgba(220, 24, 48, ${(state.damageVignette * 0.28).toFixed(2)})`;
      ctx.fillRect(0, 0, vw, vh);
      ctx.restore();
    }

    ctx.restore();
  }

  function drawMiniMap(mctx, mw, mh, t) {
    mctx.clearRect(0, 0, mw, mh);
    mctx.fillStyle = "#b8cbe3";
    mctx.fillRect(0, 0, mw, mh);

    const sx = mw / WORLD.w;
    const sy = mh / WORLD.h;

    // Ключевые места путешествия Серёжи и Таи
    getInteractiveSpots().forEach((sp) => {
      mctx.fillStyle = sp.kind === "building" ? "#ff6829" : "#66b2ff";
      mctx.fillRect(Math.round(sp.x * sx - 3), Math.round(sp.y * sy - 3), 6, 6);
    });

    // Мигающая точка пары
    mctx.fillStyle = Math.sin(t * 8) > 0 ? "#ffffff" : "#ff4d6d";
    mctx.fillRect(Math.round(state.player.x * sx - 3), Math.round(state.player.y * sy - 3), 6, 6);
  }

  /* -------------------- Minecraft Bedrock сенсорный джойстик и управление -------------------- */
  function bindGamepad() {
    const canUseMapTouch = () => state.screen === "map" && !rotationPaused
      && !isIosInstallRequired() && !isDiaryReading() && !isAnyModalOpen() && !isSoundSettingsPanelOpen();
    const joy = $("touch-dpad");
    const knob = $("mc-joy-knob");
    if (joy && knob) {
      let joyPointerId = null;
      let joyTouchId = null;
      const resetJoystick = () => {
        state.joyVec = null;
        joy.classList.remove("is-active");
        knob.style.transform = "translate3d(0px, 0px, 0)";
      };

      releaseHeldMapInputs.add(() => {
        const captured = joyPointerId;
        joyPointerId = null;
        joyTouchId = null;
        resetJoystick();
        if (captured !== null && joy.hasPointerCapture?.(captured)) {
          try { joy.releasePointerCapture(captured); } catch {}
        }
      });

      const applyJoyPoint = (clientX, clientY) => {
        const rect = joy.getBoundingClientRect();
        const kRect = knob.getBoundingClientRect();
        const cx = rect.left + rect.width * 0.5;
        const cy = rect.top + rect.height * 0.5;
        const dx = clientX - cx;
        const dy = clientY - cy;
        const radius = Math.min(rect.width, rect.height) * 0.5;
        const dead = Math.max(6, Math.round(radius * 0.14));
        const maxTravel = Math.max(16, Math.round((rect.width - kRect.width) * 0.5 - 4));

        const kx = Math.max(-maxTravel, Math.min(maxTravel, dx));
        const ky = Math.max(-maxTravel, Math.min(maxTravel, dy));
        knob.style.transform = `translate3d(${Math.round(kx)}px, ${Math.round(ky)}px, 0)`;

        const dist = Math.hypot(dx, dy);
        if (dist <= dead) {
          state.joyVec = null;
          return;
        }

        const fullR = Math.max(dead + 12, Math.round(radius * 0.7));
        const mag = Math.min(1, (dist - dead) / (fullR - dead));
        state.joyVec = { x: (dx / dist) * mag, y: (dy / dist) * mag };

        state.trail.targetS = null;
        state.trail.targetOff = null;
        state.trail.targetX = null;
        state.trail.targetY = null;
        state.trail.route = [];
        state.trail.pendingSpot = null;
        state.trail.pendingSit = null;
        state.player.target = null;
        state.player.path = [];
        state.player.pendingSpot = null;
      };

      const findChangedTouch = (touchList, id) => {
        if (!touchList || id === null) return null;
        for (let i = 0; i < touchList.length; i++) {
          if (touchList[i].identifier === id) return touchList[i];
        }
        return null;
      };

      joy.addEventListener("touchstart", (e) => {
        e.preventDefault();
        if (!canUseMapTouch() || state.dialogueSeq) return;
        if (joyTouchId === null && e.changedTouches && e.changedTouches.length > 0) {
          const t = e.changedTouches[0];
          joyTouchId = t.identifier;
          joyPointerId = null;
          joy.classList.add("is-active");
          applyJoyPoint(t.clientX, t.clientY);
        }
      }, { passive: false });

      joy.addEventListener("touchmove", (e) => {
        e.preventDefault();
        const t = findChangedTouch(e.changedTouches, joyTouchId);
        if (!t) return;
        applyJoyPoint(t.clientX, t.clientY);
      }, { passive: false });

      const releaseJoyTouch = (e) => {
        e.preventDefault();
        const t = findChangedTouch(e.changedTouches, joyTouchId);
        if (!t) return;
        joyTouchId = null;
        resetJoystick();
      };

      joy.addEventListener("touchend", releaseJoyTouch, { passive: false });
      joy.addEventListener("touchcancel", releaseJoyTouch, { passive: false });

      joy.addEventListener("pointerdown", (e) => {
        if (e.pointerType === "touch" && "ontouchstart" in window) return;
        if (joyTouchId !== null || !canUseMapTouch() || state.dialogueSeq) return;
        e.preventDefault();
        e.stopPropagation();
        joyPointerId = e.pointerId;
        if (joy.setPointerCapture) {
          try { joy.setPointerCapture(e.pointerId); } catch {}
        }
        joy.classList.add("is-active");
        applyJoyPoint(e.clientX, e.clientY);
      });

      joy.addEventListener("pointermove", (e) => {
        if (joyTouchId !== null || joyPointerId !== e.pointerId) return;
        e.preventDefault();
        e.stopPropagation();
        applyJoyPoint(e.clientX, e.clientY);
      });

      const releaseJoyPointer = (e) => {
        if (joyTouchId !== null) return;
        if (joyPointerId !== null && e && e.pointerId !== undefined && e.pointerId !== joyPointerId) return;
        joyPointerId = null;
        resetJoystick();
      };

      joy.addEventListener("pointerup", releaseJoyPointer);
      joy.addEventListener("pointercancel", releaseJoyPointer);
      joy.addEventListener("lostpointercapture", releaseJoyPointer);
      joy.addEventListener("contextmenu", (e) => e.preventDefault());
      joy.addEventListener("selectstart", (e) => e.preventDefault());
    }

    $("screen-map").addEventListener("click", (event) => {
      if (isDiaryReading() && event.target === $("screen-map")) setDiaryMobileOpen(false);
    });
    $("map-canvas").addEventListener("pointerdown", () => {
      if (isDiaryReading()) {
        setDiaryMobileOpen(false);
        return;
      }
      if (state.screen !== "map") return;
      if (advanceActiveDialogue() || dialogueReleaseGuard()) return;
      if (state.overlayActive || state.storyCutscene || state.actionCutscene || state.cinematic) return;
      if (state.gymLive) {
        hitGymLive();
      }
    });

    const mapActionBtn = $("btn-map-action");
    if (mapActionBtn) {
      let lastTouchActionAt = 0;
      mapActionBtn.addEventListener("touchstart", (e) => {
        e.preventDefault();
        if (!canUseMapTouch()) return;
        lastTouchActionAt = performance.now();
        triggerMapAction();
      }, { passive: false });
      mapActionBtn.addEventListener("click", (e) => {
        if (!canUseMapTouch()) return;
        if (lastTouchActionAt && performance.now() - lastTouchActionAt < 500 && e.detail !== 0) {
          return;
        }
        lastTouchActionAt = 0;
        triggerMapAction();
      });
      mapActionBtn.addEventListener("contextmenu", (e) => e.preventDefault());
      mapActionBtn.addEventListener("selectstart", (e) => e.preventDefault());
    }
    if ($("map-prompt")) $("map-prompt").addEventListener("click", triggerMapAction);
    if ($("story-overlay")) {
      $("story-overlay").addEventListener("pointerdown", (e) => {
        if (state.overlayActive && typeof state.overlaySkipFn === "function") {
          e.preventDefault();
          e.stopPropagation();
          playSfx("click");
          state.overlaySkipFn();
        }
      });
    }
    if ($("btn-cine-skip")) {
      $("btn-cine-skip").addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        skipCinematic();
      });
    }
    if ($("btn-emote")) {
      $("btn-emote").addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        startEmote();
      });
      updateEmoteLabel();
    }
    if ($("btn-lawn")) {
      $("btn-lawn").addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleLawnPose();
      });
      updateLawnButtonLabel();
    }
    const bossDashBtn = $("btn-boss-dash");
    if (bossDashBtn) {
      let lastDashTouchAt = 0;
      const fireBossDash = () => {
        if (state.yardQuest) yardScenarioDash();
        else schoolScenarioDash();
      };
      bossDashBtn.addEventListener("touchstart", (e) => {
        e.preventDefault();
        e.stopPropagation();
        lastDashTouchAt = performance.now();
        fireBossDash();
      }, { passive: false });
      bossDashBtn.addEventListener("pointerdown", (e) => {
        if (e.pointerType === "touch" && "ontouchstart" in window) return;
        e.preventDefault();
        if (lastDashTouchAt && performance.now() - lastDashTouchAt < 500) return;
        fireBossDash();
      });
      bossDashBtn.addEventListener("contextmenu", (e) => e.preventDefault());
      bossDashBtn.addEventListener("selectstart", (e) => e.preventDefault());
    }
    const driftBtn = $("btn-car-drift");
    if (driftBtn) {
      let driftTouchId = null;
      const setTouchDrift = (on, e) => {
        if (e) {
          e.preventDefault();
          e.stopPropagation();
        }
        state.input.drift = Boolean(on);
        driftBtn.classList.toggle("is-drifting", Boolean(on));
      };
      releaseHeldMapInputs.add(() => {
        driftTouchId = null;
        setTouchDrift(false, null);
      });
      driftBtn.addEventListener("touchstart", (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!canUseMapTouch()) return;
        if (driftTouchId === null && e.changedTouches && e.changedTouches.length > 0) {
          driftTouchId = e.changedTouches[0].identifier;
          setTouchDrift(true, null);
        }
      }, { passive: false });
      const endDriftTouch = (e) => {
        e.preventDefault();
        if (!e.changedTouches || driftTouchId === null) return;
        for (let i = 0; i < e.changedTouches.length; i++) {
          if (e.changedTouches[i].identifier === driftTouchId) {
            driftTouchId = null;
            setTouchDrift(false, null);
            break;
          }
        }
      };
      driftBtn.addEventListener("touchend", endDriftTouch, { passive: false });
      driftBtn.addEventListener("touchcancel", endDriftTouch, { passive: false });
      driftBtn.addEventListener("pointerdown", (e) => {
        if (!canUseMapTouch() || (e.pointerType === "touch" && "ontouchstart" in window) || driftTouchId !== null) return;
        try { driftBtn.setPointerCapture(e.pointerId); } catch {}
        setTouchDrift(true, e);
      });
      driftBtn.addEventListener("pointerup", (e) => { if (driftTouchId === null) setTouchDrift(false, e); });
      driftBtn.addEventListener("pointercancel", (e) => { if (driftTouchId === null) setTouchDrift(false, e); });
      driftBtn.addEventListener("lostpointercapture", () => { if (driftTouchId === null) setTouchDrift(false, null); });
      driftBtn.addEventListener("contextmenu", (e) => e.preventDefault());
      driftBtn.addEventListener("selectstart", (e) => e.preventDefault());
    }

    ["screen-map", "screen-title"].forEach((sid) => {
      const scEl = $(sid);
      if (!scEl) return;
      scEl.addEventListener("contextmenu", (e) => e.preventDefault());
      scEl.addEventListener("selectstart", (e) => e.preventDefault());
    });
  }

  /* -------------------- Модалка наших реальных мест -------------------- */
  function openPlacesModal() {
    const grid = $("places-grid");
    grid.innerHTML = "";
    const TW = window.TrailWorld;
    const findDoor = (landmark, fx, fy) => {
      const sp = TW && Array.isArray(TW.spots)
        ? TW.spots.find((s) => s.kind === "building" && s.landmark === landmark)
        : null;
      return sp ? { x: sp.doorX, y: sp.doorY } : { x: fx, y: fy };
    };
    const jumpWorld = (x, y) => {
      state.actionCutscene = null;
      state.player.x = x;
      state.player.y = y;
      state.trail.x = x;
      state.trail.y = y;
      if (state.trailCar.driving) {
        state.trailCar.x = x;
        state.trailCar.y = y;
        state.trailCar.lastRearL = null;
        state.trailCar.lastRearR = null;
      }
      state.trail.targetX = null;
      state.trail.targetY = null;
      state.trail.route = [];
      state.trail.pendingSpot = null;
      syncPlayerToTrail();
      renderTrailChaptersUI(true);
      updateQuestPill();
    };

    const realPlaces = [
      {
        tag: "1 НОЯБРЯ 2024",
        name: "ВДЦ «Орлёнок» · «Звёздный»",
        sub: "Чёрное море · день нашего знакомства",
        onClick: () => {
          const p = findDoor("zvezdny_camp", 860, 1946);
          jumpWorld(p.x, p.y);
        },
      },
      {
        tag: "30 ДЕКАБРЯ 2025",
        name: "Йошкар-Ола — Иркутск",
        sub: "Предновогодняя ночь · мы начали встречаться!",
        onClick: () => {
          const p = findDoor("distance_ny", 890, 596);
          jumpWorld(p.x, p.y);
        },
      },
      {
        tag: "ЙОШКАР-ОЛА",
        name: "Набережная Брюгге",
        sub: "Долгожданный приезд Таи в Йошкар-Олу",
        onClick: () => {
          const p = findDoor("yoshkar_visit", 2155, 642);
          jumpWorld(p.x, p.y);
        },
      },
      {
        tag: "20 АПРЕЛЯ",
        name: "Орлёнок · Знаменная группа",
        sub: "Вернулись вдвоём и исполнили общую мечту!",
        onClick: () => {
          const p = findDoor("orlyonok_flag", 1960, 1888);
          jumpWorld(p.x, p.y);
        },
      },
      {
        tag: "12 ИЮНЯ",
        name: "Иркутск и озеро Байкал",
        sub: "Солнечный утёс у скалы Шаманка",
        onClick: () => {
          const p = findDoor("irkutsk_baikal", 3155, 586);
          jumpWorld(p.x, p.y);
        },
      },
      {
        tag: "ЛЕТО 2026",
        name: "Путешествие в Москву",
        sub: "Красная площадь, Москва-Сити и наш концерт",
        onClick: () => {
          const p = findDoor("moscow_trip", 3175, 1510);
          jumpWorld(p.x, p.y);
        },
      },
      {
        tag: "ФИНАЛ · В ЗАКАТ",
        name: "Снова в Йошкар-Оле",
        sub: "Ключи от Lamborghini и дорога в закат",
        onClick: () => {
          const p = findDoor("yoshkar_home", 2695, 1920);
          jumpWorld(p.x, p.y);
        },
      },
      {
        tag: "НАШ АЛЬБОМ",
        name: `Альбом истории (${getChapterCount()} глав)`,
        sub: "Все 35 фотографий, 8 голосовых и важные даты",
        onClick: () => {
          showScreen("calendar");
        },
      },
    ];

    realPlaces.forEach((pl) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "place-item";
      btn.innerHTML = `
        <span class="place-item-m">${pl.tag}</span>
        <span class="place-item-p">${escapeHtml(pl.name)}</span>
        <span class="place-item-s">${escapeHtml(pl.sub)}</span>
      `;
      btn.addEventListener("click", () => {
        $("places-modal").classList.add("hidden");
        pl.onClick();
      });
      grid.appendChild(btn);
    });

    $("places-modal").classList.remove("hidden");
  }

  $("btn-map-places").addEventListener("click", () => {
    if (state.interior) {
      state.currentMonthIdx = state.interior.monthIdx;
      state.cursorDay = 1;
      saveLastMonth(state.currentMonthIdx);
      showScreen("calendar");
      return;
    }
    openPlacesModal();
  });
  $("btn-places-close").addEventListener("click", () => $("places-modal").classList.add("hidden"));
  $("places-modal").addEventListener("click", (e) => {
    if (e.target === $("places-modal")) $("places-modal").classList.add("hidden");
  });

  /* ==================== ЭКРАН 3: КАЛЕНДАРЬ МЕСЯЦА ==================== */
  const calWalker = {
    day: 1,
    monthIdx: -1,
    x: 0,
    y: 0,
    cellH: 56,
    dir: "down",
    frame: 0,
    frameAcc: 0,
    walking: false,
    path: [],
    stepIdx: 0,
    stepStart: 0,
    stepDur: 140,
    hopTimer: 0,
    onArrive: null,
    pendingDay: null,
    pendingOpen: false,
    queuedDir: null,
    animId: null,
    lastTs: 0,
    offset: 0,
    daysInMonth: 31,
  };

  function calKeyToDir(e) {
    const mc = movementCode(e);
    if (mc === "ArrowLeft" || mc === "KeyA") return "left";
    if (mc === "ArrowRight" || mc === "KeyD") return "right";
    if (mc === "ArrowUp" || mc === "KeyW") return "up";
    if (mc === "ArrowDown" || mc === "KeyS") return "down";
    return "";
  }

  function getHeldCalDir() {
    return calHeldDirs.length ? calHeldDirs[calHeldDirs.length - 1] : "";
  }

  function stepCalDayInDir(fromDay, dir) {
    const rc = dayToRC(fromDay);
    let r = rc.r;
    let c = rc.c;
    if (dir === "left") c -= 1;
    else if (dir === "right") c += 1;
    else if (dir === "up") r -= 1;
    else if (dir === "down") r += 1;
    else return null;
    if (c < 0 || c > 6 || r < 0) return null;
    const cellIdx = r * 7 + c;
    const nextDay = cellIdx - calWalker.offset + 1;
    if (nextDay < 1 || nextDay > calWalker.daysInMonth) return null;
    return nextDay;
  }

  function walkCalStepInDir(dir, continuous = false) {
    const fromDay = calWalker.day || state.cursorDay || 1;
    const nextDay = stepCalDayInDir(fromDay, dir);
    calWalker.pendingDay = null;
    calWalker.pendingOpen = false;
    calWalker.onArrive = null;
    if (nextDay == null) {
      calWalker.dir = dir;
      if (!continuous) drawCalWalkerSprite(performance.now());
      return false;
    }
    const a = dayToRC(fromDay);
    const b = dayToRC(nextDay);
    calWalker.path = [{ r: a.r, c: a.c }, { r: b.r, c: b.c }];
    calWalker.stepIdx = 0;
    calWalker.stepDur = 135;
    calWalker.stepStart = performance.now();
    calWalker.dir = dir;
    if (!continuous) {
      calWalker.frameAcc = 0;
      calWalker.frame = 1;
    }
    calWalker.walking = true;
    ensureCalWalkerLoop();
    return true;
  }

  function stopCalWalker() {
    calHeldDirs.length = 0;
    calWalker.walking = false;
    calWalker.path = [];
    calWalker.onArrive = null;
    calWalker.pendingDay = null;
    calWalker.pendingOpen = false;
    calWalker.queuedDir = null;
    calWalker.hopTimer = 0;
    calWalker.frame = 0;
    calWalker.dir = "down";
    if (calWalker.animId) {
      cancelAnimationFrame(calWalker.animId);
      calWalker.animId = null;
    }
  }

  function getCalGridSlotPos(row, col) {
    const grid = $("cal-grid");
    if (!grid || !grid.children.length) return null;
    const idx = row * 7 + col;
    const el = grid.children[idx];
    if (el) {
      return {
        x: el.offsetLeft + el.offsetWidth / 2,
        y: el.offsetTop + el.offsetHeight - 2,
        cellH: el.offsetHeight || 56,
      };
    }
    const colRef = grid.children[7 + col] || grid.children[col];
    const rowRef = grid.children[row * 7] || grid.children[grid.children.length - 1];
    if (!colRef || !rowRef) return null;
    return {
      x: colRef.offsetLeft + colRef.offsetWidth / 2,
      y: rowRef.offsetTop + rowRef.offsetHeight - 2,
      cellH: rowRef.offsetHeight || 56,
    };
  }

  function dayToRC(day) {
    const idx = calWalker.offset + (day - 1);
    return { r: Math.floor(idx / 7), c: idx % 7 };
  }

  function buildCalPath(fromDay, toDay) {
    const a = dayToRC(fromDay);
    const b = dayToRC(toDay);
    const pts = [{ r: a.r, c: a.c }];
    if (a.r === b.r && a.c === b.c) return pts;

    // Избегаем пустых клеток первой строки при движении влево по 0-й строке
    const horizFirstHitsEmpty = (a.r === 0 && b.c < calWalker.offset)
      || (a.r * 7 + b.c >= calWalker.offset + calWalker.daysInMonth);

    let r = a.r;
    let c = a.c;
    if (horizFirstHitsEmpty) {
      while (r !== b.r) {
        r += Math.sign(b.r - r);
        pts.push({ r, c });
      }
      while (c !== b.c) {
        c += Math.sign(b.c - c);
        pts.push({ r, c });
      }
    } else {
      while (c !== b.c) {
        c += Math.sign(b.c - c);
        pts.push({ r, c });
      }
      while (r !== b.r) {
        r += Math.sign(b.r - r);
        pts.push({ r, c });
      }
    }
    return pts;
  }

  function drawCalWalkerSprite(ts) {
    const canvas = $("cal-walker");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;

    const month = DATA.months[state.currentMonthIdx];
    const calSeason = (month && month.season)
      || ["autumn", "winter", "winter", "spring", "spring", "summer", "summer", "summer"][state.currentMonthIdx]
      || "summer";
    const sc = 3;
    const dir = calWalker.dir || "down";
    const f = calWalker.frame || 0;
    const sergeyFrame = f ? ((f + 1) % 4) + 1 : 0;
    const hop = calWalker.hopTimer > 0
      ? Math.round(Math.sin(Math.min(1, 1 - calWalker.hopTimer / 0.14) * Math.PI) * 7)
      : (f === 0 ? (Math.sin((ts || performance.now()) * 0.0045) > 0.35 ? 2 : 0) : 0);
    const dy = 10 - hop;

    // Тень под парой
    ctx.fillStyle = "rgba(22, 18, 28, 0.22)";
    ctx.fillRect(14, 78, 68, 5);

    if (dir === "left" || dir === "right") {
      const lead = dir === "right" ? 1 : -1;
      const sergeyX = 24 + lead * 14;
      const tayaX = 24 - lead * 14;
      window.PixelSprites.drawCharacter(ctx, "sergey", sergeyX, dy - 2, sc, sergeyFrame, calSeason, false, dir);
      window.PixelSprites.drawCharacter(ctx, "taya", tayaX, dy + 2, sc, f, calSeason, false, dir);
    } else {
      window.PixelSprites.drawCharacter(ctx, "taya", 8, dy + 1, sc, f, calSeason, false, dir);
      window.PixelSprites.drawCharacter(ctx, "sergey", 40, dy, sc, sergeyFrame, calSeason, false, dir);
    }

    if (!calWalker.walking) {
      window.PixelSprites.drawPixelHeart(ctx, 42, Math.max(0, dy - 8), 2, "#ff4d6d", "#ffd0d9");
    }

    const h = Math.round(Math.max(28, Math.min(84, (calWalker.cellH || 56) * 1.06)));
    const w = Math.round(h * (canvas.width / canvas.height));
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    canvas.style.transform = `translate(${Math.round(calWalker.x - w / 2)}px, ${Math.round(calWalker.y - h)}px)`;
  }

  function ensureCalWalkerLoop() {
    if (calWalker.animId) return;
    calWalker.lastTs = performance.now();
    function tick(ts) {
      if (state.screen !== "calendar") {
        calWalker.animId = null;
        return;
      }
      const dt = Math.min((ts - calWalker.lastTs) / 1000, 0.05);
      calWalker.lastTs = ts;

      if (calWalker.walking && calWalker.path.length > 1) {
        const curStep = calWalker.path[calWalker.stepIdx];
        const nextStep = calWalker.path[calWalker.stepIdx + 1];
        const p0 = getCalGridSlotPos(curStep.r, curStep.c);
        const p1 = getCalGridSlotPos(nextStep.r, nextStep.c);
        if (!p0 || !p1) {
          stopCalWalker();
          return;
        }
        calWalker.cellH = p1.cellH;
        const dc = nextStep.c - curStep.c;
        const dr = nextStep.r - curStep.r;
        if (Math.abs(dc) >= Math.abs(dr)) {
          calWalker.dir = dc < 0 ? "left" : "right";
        } else {
          calWalker.dir = dr < 0 ? "up" : "down";
        }

        const t = Math.min(1, (ts - calWalker.stepStart) / calWalker.stepDur);
        calWalker.x = p0.x + (p1.x - p0.x) * t;
        calWalker.y = p0.y + (p1.y - p0.y) * t;

        calWalker.frameAcc += dt * 1000;
        if (calWalker.frameAcc >= 90) {
          calWalker.frameAcc = 0;
          calWalker.frame = (calWalker.frame % 4) + 1;
        }

        if (t >= 1) {
          calWalker.stepIdx += 1;
          calWalker.stepStart = ts;
          // Обновляем промежуточную подсветку клетки
          const cellIdx = nextStep.r * 7 + nextStep.c;
          const midDay = cellIdx - calWalker.offset + 1;
          if (midDay >= 1 && midDay <= calWalker.daysInMonth) {
            calWalker.day = midDay;
            state.cursorDay = midDay;
            updateCalendarCursorClass(midDay);
          }
          if (calWalker.stepIdx >= calWalker.path.length - 1) {
            calWalker.x = p1.x;
            calWalker.y = p1.y;
            const arriveCb = calWalker.onArrive;
            calWalker.onArrive = null;

            if (calWalker.pendingDay != null) {
              calWalker.walking = false;
              const nextTarget = calWalker.pendingDay;
              const nextOpen = calWalker.pendingOpen;
              calWalker.pendingDay = null;
              calWalker.pendingOpen = false;
              walkCalToDay(nextTarget, nextOpen);
            } else {
              const nextDir = calWalker.queuedDir || getHeldCalDir();
              calWalker.queuedDir = null;
              if (nextDir && !arriveCb && walkCalStepInDir(nextDir, true)) {
                // Плавное продолжение шага по удерживаемой оси.
              } else {
                calWalker.walking = false;
                calWalker.dir = "down";
                calWalker.frame = 0;
                calWalker.hopTimer = 0.14;
                if (arriveCb) {
                  setTimeout(() => {
                    if (state.screen === "calendar" && !calWalker.walking) arriveCb();
                  }, 120);
                }
              }
            }
          }
        }
      } else if (calWalker.hopTimer > 0) {
        calWalker.hopTimer = Math.max(0, calWalker.hopTimer - dt);
      }

      drawCalWalkerSprite(ts);
      calWalker.animId = requestAnimationFrame(tick);
    }
    calWalker.animId = requestAnimationFrame(tick);
  }

  function updateCalendarCursorClass(day) {
    const grid = $("cal-grid");
    if (!grid) return;
    grid.querySelectorAll(".cal-cell.is-cursor").forEach((el) => el.classList.remove("is-cursor"));
    const target = grid.querySelector(`.cal-cell[data-day="${day}"]`);
    if (target) {
      target.classList.add("is-cursor");
      const viewport = $("cal-grid-wrap");
      if (viewport && viewport.scrollHeight > viewport.clientHeight) {
        const top = target.offsetTop;
        const bottom = top + target.offsetHeight;
        if (top < viewport.scrollTop) viewport.scrollTop = top;
        if (bottom > viewport.scrollTop + viewport.clientHeight) viewport.scrollTop = bottom - viewport.clientHeight;
      }
    }
  }

  function placeWalkerAtDay(day, monthIdx) {
    const rc = dayToRC(day);
    const pos = getCalGridSlotPos(rc.r, rc.c);
    if (!pos) return;
    window.FinaleGallery?.syncCalendarHint?.();
    calWalker.day = day;
    calWalker.monthIdx = monthIdx;
    calWalker.x = pos.x;
    calWalker.y = pos.y;
    calWalker.cellH = pos.cellH;
    calWalker.dir = "down";
    calWalker.frame = 0;
    drawCalWalkerSprite(performance.now());
    ensureCalWalkerLoop();
  }

  function walkCalToDay(targetDay, openOnArrive) {
    const monthIdx = state.currentMonthIdx;
    const month = DATA.months[monthIdx];
    const dayMems = (month.memories || []).filter((m) => m.day === targetDay);
    calHeldDirs.length = 0;
    calWalker.queuedDir = null;

    if (calWalker.walking) {
      calWalker.pendingDay = targetDay;
      calWalker.pendingOpen = !!openOnArrive;
      return;
    }

    const fromDay = calWalker.day || state.cursorDay || 1;
    if (fromDay === targetDay) {
      state.cursorDay = targetDay;
      updateCalendarCursorClass(targetDay);
      calWalker.hopTimer = 0.14;
      if (openOnArrive && dayMems.length) {
        setTimeout(() => {
          if (state.screen === "calendar" && state.currentMonthIdx === monthIdx && state.cursorDay === targetDay && !calWalker.walking) {
            openMemoryList(monthIdx, dayMems, 0);
          }
        }, 120);
      }
      return;
    }

    const path = buildCalPath(fromDay, targetDay);
    const steps = Math.max(1, path.length - 1);
    calWalker.path = path;
    calWalker.stepIdx = 0;
    calWalker.stepDur = Math.max(90, Math.min(180, 1500 / steps));
    calWalker.stepStart = performance.now();
    calWalker.frameAcc = 0;
    calWalker.frame = 1;
    calWalker.walking = true;
    calWalker.onArrive = openOnArrive && dayMems.length
      ? () => {
        if (state.currentMonthIdx === monthIdx && state.cursorDay === targetDay) openMemoryList(monthIdx, dayMems, 0);
      }
      : null;
    ensureCalWalkerLoop();
  }

  function renderCalendar(monthIdx) {
    const chCount = getChapterCount();
    const safeIdx = Math.max(0, Math.min(chCount - 1, monthIdx || 0));
    const month = DATA.months[safeIdx];
    if (!month) return;
    const resolved = resolveCalendarMonthYear(month, safeIdx);
    const year = resolved.year;
    const monthIndex0 = resolved.monthIndex0;
    const hasYearInName = /\b20\d{2}\b/.test(String(month.name || ""));
    $("cal-month-title").innerHTML = hasYearInName
      ? escapeHtml(month.name)
      : `${escapeHtml(month.name)} <span class="cal-year">${year}</span>`;
    $("cal-subtitle").textContent = month.subtitle || "";
    if (month.place) {
      $("cal-place-tag").textContent = ` ${month.place}`;
      $("cal-place-tag").classList.remove("hidden");
    } else {
      $("cal-place-tag").classList.add("hidden");
    }

    setupVoiceBar(month, safeIdx);

    const firstDay = new Date(year, monthIndex0, 1);
    const offset = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(year, monthIndex0 + 1, 0).getDate();
    calWalker.offset = offset;
    calWalker.daysInMonth = daysInMonth;

    const memories = month.memories || [];
    const byDay = new Map();
    memories.forEach((mem) => {
      if (!byDay.has(mem.day)) byDay.set(mem.day, []);
      byDay.get(mem.day).push(mem);
    });

    const emptyNote = $("cal-empty-note");
    if (emptyNote) {
      if (!memories.length) {
        emptyNote.textContent = month.emptyNote || "В этой главе пока нет фотографий";
        emptyNote.classList.remove("hidden");
      } else {
        emptyNote.classList.add("hidden");
      }
    }

    if (calWalker.monthIdx !== safeIdx) {
      stopCalWalker();
      calWalker.monthIdx = safeIdx;
    }

    if (state.cursorDay < 1 || state.cursorDay > daysInMonth) {
      state.cursorDay = memories.length ? memories[0].day : 1;
    }

    const grid = $("cal-grid");
    grid.innerHTML = "";

    for (let i = 0; i < offset; i++) {
      const empty = document.createElement("div");
      empty.className = "cal-cell is-empty";
      grid.appendChild(empty);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const dayMems = byDay.get(day) || [];
      const hasMem = dayMems.length > 0;
      const allViewed = hasMem && dayMems.every((m) => state.viewedIds.has(m.id));
      const isCursor = day === state.cursorDay;

      const cell = document.createElement("div");
      cell.className = "cal-cell";
      if (hasMem) cell.classList.add("has-memory");
      if (allViewed) cell.classList.add("is-viewed");
      if (isCursor) cell.classList.add("is-cursor");
      cell.dataset.day = String(day);

      const firstBadgeMem = dayMems.find((m) => m.badge);
      if (firstBadgeMem) cell.classList.add("has-badge");
      const badgeHtml = firstBadgeMem
        ? `<span class="cell-badge badge-${firstBadgeMem.badgeColor || "pink"}">${escapeHtml(firstBadgeMem.badge)}</span>`
        : "";

      const photoMem = dayMems.find((m) => m.type !== "video");
      const circleMem = dayMems.find((m) => m.isCircle || m.type === "video");
      let thumbHtml = "";
      if (photoMem) {
        const pThumb = getMemoryThumb(photoMem);
        if (pThumb) {
          cell.classList.add("has-photo-thumb");
          thumbHtml = `<div class="cell-thumb-strip" aria-hidden="true"><img class="cell-photo-thumb" src="${escapeHtml(pThumb)}" alt="" loading="lazy" /></div>`;
        }
      } else if (circleMem) {
        const cThumb = getMemoryThumb(circleMem);
        cell.classList.add("has-circle-thumb");
        thumbHtml = `<div class="cell-circle-preview" aria-hidden="true">${cThumb ? `<img class="cell-circle-img" src="${escapeHtml(cThumb)}" alt="" loading="lazy" />` : ""}<span class="cell-circle-play">${pxIconHtml("arrow_right")}</span></div>`;
      }

      const countTag = dayMems.length > 1
        ? `<span class="cell-multi-tag">×${dayMems.length}</span>`
        : "";
      const viewedRibbon = allViewed
        ? `<span class="cell-viewed-ribbon"> ПРОСМОТРЕНО</span>`
        : "";
      cell.innerHTML = `
        <div class="cell-top">
          <span class="cell-day">${day}</span>
          ${hasMem ? `<span class="cell-dot ${allViewed ? "is-viewed" : ""}" aria-hidden="true"></span>` : ""}
        </div>
        ${thumbHtml}
        ${countTag}
        ${viewedRibbon || badgeHtml}
      `;

      cell.addEventListener("click", () => {
        walkCalToDay(day, hasMem);
      });

      grid.appendChild(cell);
    }

    const viewedCount = memories.filter((m) => state.viewedIds.has(m.id)).length;
    $("cal-progress").textContent = memories.length
      ? `Глава ${safeIdx + 1} из ${chCount} · просмотрено ${viewedCount} из ${memories.length}`
      : `Глава ${safeIdx + 1} из ${chCount}`;
    applyMetaUI();

    if (!calWalker.walking) {
      requestAnimationFrame(() => placeWalkerAtDay(state.cursorDay, safeIdx));
    } else {
      requestAnimationFrame(() => window.FinaleGallery?.syncCalendarHint?.());
    }
  }

  /* --------------------------- Голосовой плеер --------------------------- */
  function setupVoiceBar(month, monthIdx) {
    const voice = month.voice || { label: "1 голосовое", src: "", durationText: "0:00", bars: [] };
    $("voice-bar").classList.toggle("hidden", !voice.src);
    $("voice-label").textContent = voice.title || voice.label || "1 голосовое";
    $("voice-hint").textContent = "";

    const wave = $("voice-wave");
    const rawBars = Array.isArray(voice.bars) && voice.bars.length
      ? voice.bars
      : [4, 7, 10, 6, 12, 8, 5, 9, 13, 7, 11, 6, 8, 12, 5, 9, 7, 10, 6, 4];
    // Интерполируем до ~55 тонких вертикальных столбиков (как на референс-видео!)
    const bars = [];
    for (let i = 0; i < rawBars.length; i++) {
      bars.push(rawBars[i]);
      if (i < rawBars.length - 1) {
        bars.push(Math.round((rawBars[i] + rawBars[i + 1]) * 0.5));
      }
    }

    wave.innerHTML = "";
    bars.forEach((amp) => {
      const b = document.createElement("span");
      b.className = "wave-bar";
      b.style.height = `${Math.max(3, Math.min(20, amp * 1.45))}px`;
      wave.appendChild(b);
    });

    if (state.voiceMonthIdx !== monthIdx) {
      stopVoice();
      state.voiceMonthIdx = monthIdx;
      voiceAudio.removeAttribute("data-active-src");
      const nextSrc = resolveMediaSrc(voice.src) || "";
      if (nextSrc) {
        voiceAudio.src = nextSrc;
        voiceAudio.setAttribute("data-active-src", nextSrc);
      } else {
        voiceAudio.removeAttribute("src");
        voiceAudio.load();
      }
      $("voice-time").textContent = voice.durationText || "0:00";
    }
    updateVoiceVisual();
  }

  function updateVoiceVisual() {
    $("btn-voice-play").innerHTML = state.voicePlaying ? "||" : pxIconHtml("arrow_right");
    const dur = voiceAudio.duration || 0;
    const cur = voiceAudio.currentTime || 0;
    const pct = dur > 0 ? cur / dur : 0;
    const bars = $("voice-wave").querySelectorAll(".wave-bar");
    const filled = Math.round(pct * bars.length);
    bars.forEach((b, i) => b.classList.toggle("is-played", i < filled));
    $("voice-wave").setAttribute("aria-valuenow", String(Math.round(pct * 100)));
    const curMonth = DATA.months[state.currentMonthIdx];
    const fallbackDur = (curMonth && curMonth.voice && curMonth.voice.durationText) || "0:00";
    if (state.voicePlaying || cur > 0.05) {
      $("voice-time").textContent = formatTime(cur);
    } else {
      $("voice-time").textContent = dur > 0 && fallbackDur === "0:00" ? formatTime(dur) : fallbackDur;
    }
  }

  function stopVoice() {
    voiceAudio.pause();
    state.voicePlaying = false;
    $("btn-voice-play").innerHTML = pxIconHtml("arrow_right");
  }

  $("btn-voice-play").addEventListener("click", () => {
    const month = DATA.months[state.currentMonthIdx];
    const src = resolveMediaSrc(month.voice && month.voice.src);
    if (!src) {
      return;
    }
    $("voice-hint").textContent = "";
    if (voiceAudio.getAttribute("data-active-src") !== src) {
      voiceAudio.src = src;
      voiceAudio.setAttribute("data-active-src", src);
    }
    if (voiceAudio.paused) {
      voiceAudio.play().then(() => {
        if (voiceAudio.paused || voiceAudio.getAttribute("data-active-src") !== src) return;
        state.voicePlaying = true;
        updateVoiceVisual();
      }).catch((err) => {
        if (err.name !== "AbortError" && voiceAudio.getAttribute("data-active-src") === src) {
          $("voice-hint").textContent = "Не удалось включить запись. Попробуй ещё раз.";
        }
      });
    } else {
      stopVoice();
    }
  });

  voiceAudio.addEventListener("timeupdate", updateVoiceVisual);
  voiceAudio.addEventListener("ended", () => {
    state.voicePlaying = false;
    voiceAudio.currentTime = 0;
    updateVoiceVisual();
  });

  $("voice-wave").addEventListener("click", (e) => {
    if (!voiceAudio.duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    voiceAudio.currentTime = ratio * voiceAudio.duration;
    updateVoiceVisual();
  });

  /* ==================== МОДАЛКА ВОСПОМИНАНИЯ ==================== */
  function openMemoryList(monthIdx, list, index) {
    state.activeMemList = list.map((item) => ({ ...item, monthIndex: monthIdx }));
    state.activeMemIndex = index || 0;
    $("memory-modal").classList.remove("hidden");
    renderActiveMemory();
  }

  function renderActiveMemory() {
    const mem = state.activeMemList[state.activeMemIndex];
    if (!mem) return;

    state.viewedIds.add(mem.id);
    saveViewedSet();
    window.FinaleGallery?.setViewed?.(mem.id);

    const img = $("mem-img");
    const frame = $("mem-media-frame");
    const vidCtrl = $("mem-video-controls");
    const src = resolveMediaSrc(mem.src);

    memVideo.pause();
    memVideo.removeAttribute("src");
    memVideo.load();
    if (frame) frame.classList.toggle("is-circle", !!(mem.type === "video" && mem.isCircle));

    if (mem.type === "video") {
      stopVoice();
      img.classList.add("hidden");
      memVideo.classList.remove("hidden");
      vidCtrl.classList.remove("hidden");
      memVideo.loop = !!mem.isCircle;
      memVideo.src = src;
      $("btn-vid-play").innerHTML = pxIconHtml("arrow_right");
      if (mem.isCircle) {
        memVideo.play().then(() => { $("btn-vid-play").textContent = "||"; }).catch(() => {});
      }
    } else {
      memVideo.classList.add("hidden");
      vidCtrl.classList.add("hidden");
      img.classList.remove("hidden");
      img.src = src;
    }

    const badge = $("mem-badge");
    if (mem.badge) {
      badge.textContent = mem.badge;
      badge.className = `mem-badge badge-${mem.badgeColor || "pink"}`;
    } else {
      badge.className = "mem-badge hidden";
    }

    $("mem-caption").textContent = mem.caption || "";
    $("mem-date").textContent = mem.dateLabel || (mem.day ? formatRuDate(mem.monthIndex, mem.day) : "");

    const many = state.activeMemList.length > 1;
    $("mem-nav-row").classList.toggle("hidden", !many);
    $("mem-counter").textContent = `${state.activeMemIndex + 1} / ${state.activeMemList.length}`;

    if (state.screen === "calendar") renderCalendar(state.currentMonthIdx);
    const { total, viewed } = getStats();
    if (total > 0 && viewed >= total) {
      unlockAchievement("memory_keeper", "Хранители нашей истории");
    }
    applyMetaUI();
  }

  function closeMemoryModal() {
    memVideo.pause();
    $("memory-modal").classList.add("hidden");
  }

  $("btn-mem-close").addEventListener("click", closeMemoryModal);
  $("memory-modal").addEventListener("click", (e) => {
    if (e.target === $("memory-modal")) closeMemoryModal();
  });

  $("btn-mem-prev").addEventListener("click", () => {
    if (state.activeMemList.length < 2) return;
    state.activeMemIndex = (state.activeMemIndex - 1 + state.activeMemList.length) % state.activeMemList.length;
    renderActiveMemory();
  });
  $("btn-mem-next").addEventListener("click", () => {
    if (state.activeMemList.length < 2) return;
    state.activeMemIndex = (state.activeMemIndex + 1) % state.activeMemList.length;
    renderActiveMemory();
  });

  let touchStartX = 0;
  $("memory-card").addEventListener("touchstart", (e) => {
    touchStartX = e.changedTouches[0].clientX;
  }, { passive: true });
  $("memory-card").addEventListener("touchend", (e) => {
    if (state.activeMemList.length < 2) return;
    const dx = e.changedTouches[0].clientX - touchStartX;
    if (Math.abs(dx) > 55) {
      if (dx < 0) $("btn-mem-next").click();
      else $("btn-mem-prev").click();
    }
  }, { passive: true });

  $("btn-vid-play").addEventListener("click", () => {
    if (memVideo.paused) {
      memVideo.play().then(() => { $("btn-vid-play").textContent = "||"; }).catch(() => {});
    } else {
      memVideo.pause();
      $("btn-vid-play").innerHTML = pxIconHtml("arrow_right");
    }
  });
  memVideo.addEventListener("click", () => $("btn-vid-play").click());
  memVideo.addEventListener("ended", () => { $("btn-vid-play").innerHTML = pxIconHtml("arrow_right"); });
  $("btn-vid-mute").addEventListener("click", () => {
    memVideo.muted = !memVideo.muted;
    $("btn-vid-mute").innerHTML = pxIconHtml(memVideo.muted ? "sound_off" : "sound_on");
  });
  $("btn-vid-fs").addEventListener("click", () => {
    if (memVideo.requestFullscreen) memVideo.requestFullscreen();
    else if (memVideo.webkitEnterFullscreen) memVideo.webkitEnterFullscreen();
  });

  /* ==================== ЭКРАН 4: ФИНАЛ (ЖИВОЕ СЕРДЦЕ + УПРУГИЙ DRAG & SPRING-BACK) ==================== */
  let finaleRun = null;
  let epilogueOpening = false;
  function finaleOnTop() {
    return state.screen === "finale" && !epilogueOpening && !window.__mdDachaOpen && !window.__mdEpilogueOpen;
  }
  function finaleOwns(run) { return run != null && run === finaleRun && finaleOnTop(); }
  function finaleLater(run, fn, delay) {
    if (!finaleOwns(run)) return;
    const id = setTimeout(() => { run.timers.delete(id); if (finaleOwns(run)) fn(); }, delay);
    run.timers.add(id);
  }
  function finaleSound(key, volume) {
    if (!finaleOwns(finaleRun) || finaleCalm() || finaleCovered()) return;
    Sfx.play(key, volume, finaleRun);
  }
  let finaleIntro = { age: 0, layout: false, readyAt: 0, cue: 0, spreadSfx: false };
  let finalePaused = false;
  const finaleReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finalePhoneLayout = window.matchMedia("(orientation: landscape) and (max-width: 950px) and (max-height: 520px)");
  const finaleCalm = () => finalePaused;
  const finaleSoft = () => finaleReducedMotion.matches;
  const finaleCovered = () => !finaleOnTop() || rotationPaused || document.hidden || isAnyModalOpen()
    || Boolean(window.FinaleGallery?.isOpen?.()) || Boolean(document.querySelector(".epilogue-overlay"));
  let finaleHeart = null;
  let finaleOrbitPhase = 0;
  let finaleElapsed = 0;
  let finaleCardStates = [];

  function sampleHeartPoint(hc, u) {
    const nu = ((u % 1) + 1) % 1;
    const target = hc.L * nu;
    let lo = 0;
    let hi = hc.samples;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (hc.cum[mid] <= target) lo = mid;
      else hi = mid;
    }
    const seg = hc.cum[hi] - hc.cum[lo];
    const frac = seg > 1e-9 ? (target - hc.cum[lo]) / seg : 0;
    const hx = hc.xs[lo] + (hc.xs[hi] - hc.xs[lo]) * frac;
    const hy = hc.ys[lo] + (hc.ys[hi] - hc.ys[lo]) * frac;
    return { x: hc.cx + hx * hc.scale, y: hc.cy + hy * hc.scale };
  }

  function getHeartOrbitTarget(hc, idx, phase, elapsedSec, baseRot) {
    const u = ((((idx / Math.max(1, hc.n)) + phase) % 1) + 1) % 1;
    const pt = sampleHeartPoint(hc, u);
    const breath = 1 + 0.028 * Math.sin(elapsedSec * 2.2);
    const tx = hc.centerX + (pt.x - hc.centerX) * breath;
    const ty = hc.centerY + (pt.y - hc.centerY) * breath;
    const tilt = (baseRot || 0) + Math.sin(elapsedSec * 1.65 + idx * 0.62) * 3.1;
    return { x: tx, y: ty, tilt, breath };
  }

  function renderFinale() {
    applyMetaUI();
    const stage = $("heart-stage");
    stage.innerHTML = "";
    stage.classList.remove("is-beating", "is-cycling");
    finaleHeart = null;
    finaleOrbitPhase = 0;
    finaleElapsed = 0;
    finaleCardStates = [];
    finaleIntro = { age: 0, layout: false, readyAt: 0, cue: 0, spreadSfx: false };
    fw.rockets.length = fw.parts.length = fw.interactive.length = fw.stardust.length = 0;
    fw.autoT = 2.8;
    fw.side = 0;
    syncFinaleMotion();

    const photos = [
      ...getAllMemories().filter((m) => m && m.src),
      ...(DATA.extraPhotos || []).filter((p) => p && p.src).map((p) => ({ ...p, type: "photo", monthIndex: -1 })),
    ];
    window.FinaleGallery?.configure?.(photos, {
      thumb: getMemoryThumb,
      original: (mem) => resolveMediaSrc(mem.src),
      viewed: (id) => state.viewedIds.has(id),
      date: (mem) => mem.dateLabel || (mem.day && mem.monthIndex >= 0 ? formatRuDate(mem.monthIndex, mem.day).split(",")[0] : "Без даты"),
      month: (mem) => DATA.months[mem.monthIndex]?.name || "Дополнительно",
      select: (list, index) => openMemoryList(list[index].monthIndex, list, index),
    });
    if (!photos.length) {
      stage.innerHTML = `<p style="color:#fff;text-align:center;margin-top:30vh;font-size:24px;">Добавь фото в главы, чтобы собрать сердце</p>`;
      return;
    }

    const total = photos.length;
    const stepDelayMs = Math.min(32, 980 / Math.max(1, total - 1));

    photos.forEach((mem, i) => {
      const card = document.createElement("div");
      card.className = "heart-polaroid heart-card is-entering";
      card.dataset.idx = String(i);
      card.dataset.memoryId = String(mem.id);
      card.setAttribute("role", "button");
      card.setAttribute("aria-label", (mem.type === "video" ? "Видео " : "Фото ") + (i + 1));
      card.tabIndex = 0;
      card.draggable = false;
      const baseRot = ((i * 19) % 16) - 8;
      card.style.setProperty("--rot", `${baseRot}deg`);
      const initX = -100 - (i % 4) * 28;
      const initY = Math.round(((24 + ((i * 23) % 52)) / 100) * (stage.clientHeight || window.innerHeight * 0.7));
      card.style.left = `${initX}px`;
      card.style.top = `${initY}px`;
      card.style.transitionProperty = "box-shadow";
      card.style.opacity = "0";
      const thumb = getMemoryThumb(mem) || resolveMediaSrc(mem.src);
      card.innerHTML = `<img src="${escapeHtml(thumb)}" alt="" draggable="false" />`;
      const st = {
        card,
        mem,
        idx: i,
        baseRot,
        entryDelay: (i * stepDelayMs) / 1000,
        assembled: false,
        x: initX,
        y: initY,
        dragging: false,
        spring: null,
        suppressClickUntil: 0,
      };
      finaleCardStates.push(st);
      card.addEventListener("click", () => {
        if (performance.now() < st.suppressClickUntil || st.dragging) return;
        openMemoryList(mem.monthIndex, [mem], 0);
      });
      card.addEventListener("keydown", (e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        e.stopPropagation();
        card.click();
      });
      stage.appendChild(card);
    });

    finaleIntro.readyAt = (Math.max(0, total - 1) * stepDelayMs) / 1000 + 0.86;
  }

  function finishFinaleAssembly(stage) {
    if (!finaleIntro.layout) layoutHeartPolaroids(true);
    finaleIntro.layout = true;
    if (finaleCalm()) {
      finaleCardStates.forEach((st) => { st.assembled = true; st.card.style.opacity = "1"; });
      layoutHeartPolaroids(true);
    }
    stage.classList.add("is-cycling");
  }

  function layoutHeartPolaroids(instant) {
    const stage = $("heart-stage");
    const cards = [...stage.querySelectorAll(".heart-polaroid")];
    const n = cards.length;
    if (!n) return;
    const w = stage.clientWidth || window.innerWidth;
    const h = stage.clientHeight || window.innerHeight * 0.7;

    const SAMPLES = 800;
    const xs = new Float64Array(SAMPLES + 1);
    const ys = new Float64Array(SAMPLES + 1);
    const cum = new Float64Array(SAMPLES + 1);
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let k = 0; k <= SAMPLES; k++) {
      const u = (k / SAMPLES) * Math.PI * 2;
      const sn = Math.sin(u);
      const hx = 16 * sn * sn * sn;
      const hy = -(13 * Math.cos(u) - 5 * Math.cos(2 * u) - 2 * Math.cos(3 * u) - Math.cos(4 * u));
      xs[k] = hx;
      ys[k] = hy;
      if (hx < minX) minX = hx;
      if (hx > maxX) maxX = hx;
      if (hy < minY) minY = hy;
      if (hy > maxY) maxY = hy;
      if (k > 0) {
        cum[k] = cum[k - 1] + Math.hypot(hx - xs[k - 1], hy - ys[k - 1]);
      }
    }
    const L = cum[SAMPLES];
    let pad = 38;
    let scale = Math.min((w - 2 * pad) / Math.max(1, maxX - minX), (h - 2 * pad) / Math.max(1, maxY - minY));
    let polW = Math.max(19, Math.min(52, Math.round((L * scale / n) * 0.90)));
    pad = polW * 0.78 + 12;
    scale = Math.min((w - 2 * pad) / Math.max(1, maxX - minX), (h - 2 * pad) / Math.max(1, maxY - minY));
    polW = Math.max(19, Math.min(52, Math.round((L * scale / n) * 0.90)));

    if (finalePhoneLayout.matches) {
      const fit = (inset) => Math.min(
        (w - inset * 2) / ((maxX - minX) * 1.028),
        (h - inset * 2) / ((maxY - minY) * 1.028)
      );
      const mobileWidth = Math.max(19, Math.min(37, Math.round(h * 0.075)));
      polW = mobileWidth;
      scale = Math.max(0.01, fit(Math.ceil(mobileWidth * 0.63 + 6)));
    }

    const midHx = (minX + maxX) * 0.5;
    const midHy = (minY + maxY) * 0.5;
    const cx = w * 0.5 - midHx * scale;
    const cy = h * 0.5 - midHy * scale;
    const centerX = w * 0.5;
    const centerY = h * 0.5;
    const stageTop = stage.offsetTop || 0;
    const stageLeft = stage.offsetLeft || 0;
    finaleHeart = {
      xs, ys, cum, L, samples: SAMPLES,
      cx, cy, centerX, centerY, stageLeft, stageTop,
      radiusApprox: Math.max((maxX - minX) * scale, (maxY - minY) * scale) * 0.54,
      scale, polW, w, h, n,
    };

    if (!instant && !finaleIntro.spreadSfx && !finaleCalm()) {
      finaleIntro.spreadSfx = true;
      const spreadCount = Math.min(4, Math.max(1, Math.ceil(cards.length / 15)));
      for (let sIdx = 0; sIdx < spreadCount; sIdx++) {
        finaleLater(finaleRun, () => finaleSound("card_spread", sIdx === 0 ? 0.16 : 0.12), sIdx * (FINALE_CUE_GAP_MS + 20));
      }
    }
    cards.forEach((card, i) => {
      card.classList.remove("is-entering");
      card.style.setProperty("--pol-w", `${polW}px`);
      const st = finaleCardStates[i];
      if (st && st.dragging) return;
      const tgt = getHeartOrbitTarget(finaleHeart, i, finaleOrbitPhase, finaleElapsed, st ? st.baseRot : 0);
      if (st && !st.assembled && !finaleCalm()) return;
      if (st) {
        st.x = tgt.x;
        st.y = tgt.y;
      }
      card.style.left = `${tgt.x.toFixed(1)}px`;
      card.style.top = `${tgt.y.toFixed(1)}px`;
    });
  }

  /* ==================== ИНТЕРАКТИВНЫЙ САЛЮТ ФИНАЛА ==================== */
  const fw = { rockets: [], parts: [], interactive: [], stardust: [], autoT: 2.8, side: 0, touchHue: 0, dustT: 0 };
  const FW_TOUCH = ["#ff88c4", "#86f4df", "#ffd882", "#c5a5ff"];
  const FW_HEART_PIXELS = [
    "0110110", "1111111", "1111111", "0111110", "0011100", "0001000",
  ];
  function finaleRipple(x, y, heart, brush = false) {
    if (finaleCalm()) return;
    if (!brush) finaleSound("card_spread", heart ? 0.15 : 0.11);
    if (fw.interactive.length >= 36) fw.interactive.shift();
    fw.interactive.push({
      x, y, heart, brush, age: 0, life: brush ? 0.66 : 0.82,
      col: FW_TOUCH[fw.touchHue++ % FW_TOUCH.length],
      spin: fw.touchHue * 0.71,
    });
  }

  function drawFinaleTouches(ctx, dt, soft) {
    for (let i = fw.interactive.length - 1; i >= 0; i--) {
      const fx = fw.interactive[i];
      fx.age += dt;
      const t = fx.age / fx.life;
      if (t >= 1) { fw.interactive.splice(i, 1); continue; }
      const lift = fx.brush ? 18 : fx.heart ? 26 : 4;
      const y = fx.y - t * lift;
      ctx.fillStyle = fx.col;
      ctx.globalAlpha = (soft ? 0.66 : 0.94) * (1 - t);
      if (fx.heart) {
        const unit = fx.brush ? 2 : 3;
        const x0 = Math.round(fx.x - 3.5 * unit);
        const y0 = Math.round(y - 3 * unit);
        FW_HEART_PIXELS.forEach((row, ry) => {
          for (let x = 0; x < row.length; x++) {
            if (row[x] === "1") ctx.fillRect(x0 + x * unit, y0 + ry * unit, unit, unit);
          }
        });
      }
      if (!fx.brush) {
        const radius = 7 + (soft ? 26 : 47) * (1 - Math.pow(1 - t, 2));
        for (let k = 0; k < (soft ? 12 : 20); k++) {
          const ang = fx.spin + k * Math.PI / (soft ? 6 : 10);
          const x = Math.round(fx.x + Math.cos(ang) * radius);
          const py = Math.round(y + Math.sin(ang) * radius * 0.82);
          ctx.fillRect(x, py, 3, 3);
          if (!soft && k % 5 === 0) {
            ctx.fillRect(x - 2, py + 1, 7, 1);
            ctx.fillRect(x + 1, py - 2, 1, 7);
          }
        }
      } else if (!fx.heart) {
        const x = Math.round(fx.x), py = Math.round(y);
        ctx.fillRect(x - 3, py, 7, 1);
        ctx.fillRect(x, py - 3, 1, 7);
        ctx.fillRect(x - 1, py - 1, 3, 3);
      }
    }
    ctx.globalAlpha = 1;
  }

  const FW_OPENING = [
    { time: 0.16, x: 0.255, y: 0.28, color: "#ff71a0", heart: true },
    { time: 0.48, x: 0.745, y: 0.28, color: "#ffd95e", heart: false },
    { time: 1.33, x: 0.74, y: 0.64, color: "#72efdd", heart: true },
    { time: 1.83, x: 0.26, y: 0.60, color: "#c77dff", heart: false },
  ];
  const FW_COLORS = ["#ff4d6d", "#ffd95e", "#72efdd", "#c77dff", "#ffffff", "#ff9e3d", "#7be088"];

  function fwLaunch(x, targetY, col, { startY, feature = false, heart = false } = {}) {
    const h = window.innerHeight;
    fw.rockets.push({
      x,
      y: startY ?? h + 10,
      feature,
      heart,
      vx: (Math.random() - 0.5) * 30,
      vy: -(startY == null ? 360 + Math.random() * 140 : 270 + h * 0.24),
      targetY: targetY != null ? targetY : h * (0.12 + Math.random() * 0.35),
      col: col || FW_COLORS[Math.floor(Math.random() * FW_COLORS.length)],
      trail: 0,
    });
    if (!finaleCalm()) {
      finaleSound("firework_launch", feature ? 0.14 : 0.09);
    }
  }

  function fwExplode(x, y, col, big, feature, heart = false) {
    const soft = finaleSoft();
    const n = soft ? (feature ? 46 : 32) : feature ? 84 : big ? 70 : 48;
    const shape = heart ? 0 : feature ? 1 : Math.random();
    const scale = Math.max(0.7, Math.min(1.25, window.innerHeight / 400));
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * 2 * i) / n + Math.random() * 0.08;
      const sp = (big ? 150 : 110) + Math.random() * 70;
      let vx = Math.cos(a) * sp;
      let vy = Math.sin(a) * sp;
      if (shape < 0.28) {
        const tt = a;
        const hx = 16 * Math.pow(Math.sin(tt), 3);
        const hy = -(13 * Math.cos(tt) - 5 * Math.cos(2 * tt) - 2 * Math.cos(3 * tt) - Math.cos(4 * tt));
        vx = hx * 7.5;
        vy = hy * 7.5;
      }
      const core = !soft && i % 4 === 0;
      const life = (feature ? 1.25 : 0.95) + Math.random() * 0.55;
      const gain = scale * (feature ? 1.18 : 1) * (soft ? 0.73 : 1);
      fw.parts.push({
        x, y, vx: vx * gain, vy: vy * gain,
        life, max: life, col,
        core, size: feature ? (core ? 4 : 3) : (core ? 3 : 2),
        twinkle: !soft && !feature && Math.random() < 0.25,
      });
    }
    if (!finaleCalm()) {
      finaleSound("firework", big ? 0.30 : 0.22);
    }
  }

  function fwSparkle(x, y, count) {
    for (let i = 0; i < count; i++) {
      fw.parts.push({
        x: x + (Math.random() - 0.5) * 8,
        y: y + (Math.random() - 0.5) * 8,
        vx: (Math.random() - 0.5) * 90,
        vy: (Math.random() - 0.5) * 90 - 30,
        life: 0.5 + Math.random() * 0.5,
        max: 1,
        col: ["#ffd95e", "#ffffff", "#ff8fab", "#72efdd"][Math.floor(Math.random() * 4)],
        size: Math.random() < 0.3 ? 4 : 2,
        twinkle: true,
      });
    }
  }

  function updateDrawFireworks(ctx, dt, w, h, elapsed) {
    fw.autoT -= dt;
    if (fw.autoT <= 0) {
      fw.autoT = 0.85 + Math.random() * 0.67;
      const beat = fw.side++;
      const side = beat % 2;
      const x = w * ((side ? 0.25 : 0.75) + (Math.random() - 0.5) * 0.08);
      const accent = beat % 3 === 0 ? FW_OPENING[(beat / 3) % FW_OPENING.length] : null;
      fwLaunch(x, h * (0.25 + Math.random() * 0.33), accent?.color, {
        startY: h * 0.83, feature: Boolean(accent), heart: Boolean(accent?.heart),
      });
    }
    for (let i = fw.rockets.length - 1; i >= 0; i--) {
      const r = fw.rockets[i];
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.vy += 120 * dt;
      r.trail += dt;
      if (r.trail > 0.03) {
        r.trail = 0;
        fw.parts.push({ x: r.x, y: r.y + 4, vx: (Math.random() - 0.5) * 20, vy: 30, life: 0.35, max: 0.35, col: "#ffcf7a", size: 2, twinkle: false });
      }
      ctx.fillStyle = "#fff3c4";
      ctx.fillRect(Math.round(r.x) - 2, Math.round(r.y) - 2, 4, 6);
      if (r.y <= r.targetY || r.vy > -40) {
        fwExplode(r.x, r.y, r.col, r.feature || Math.random() < 0.3, r.feature, r.heart);
        fw.rockets.splice(i, 1);
      }
    }
    for (let i = fw.parts.length - 1; i >= 0; i--) {
      const p = fw.parts[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - dt * 1.4;
      p.vy = p.vy * (1 - dt * 1.4) + 70 * dt;
      p.life -= dt;
      if (p.life <= 0) { fw.parts.splice(i, 1); continue; }
      if (p.twinkle && Math.sin(elapsed * 40 + i) > 0.6) continue;
      ctx.globalAlpha = (finaleSoft() ? 0.73 : 1) * Math.max(0, Math.min(1, p.life / (p.max * 0.6)));
      const px = Math.round(p.x), py = Math.round(p.y);
      ctx.fillStyle = p.col;
      ctx.fillRect(px, py, p.size, p.size);
      if (p.core && p.life > p.max * 0.45) {
        ctx.fillStyle = "#fff2ce";
        ctx.fillRect(px + 1, py + 1, 2, 2);
      }
    }
    ctx.globalAlpha = 1;
    if (fw.parts.length > 720) fw.parts.splice(0, fw.parts.length - 720);
  }

  function syncFinaleMotion() {
    const button = $("btn-finale-motion");
    const fin = $("screen-finale");
    if (fin) {
      fin.toggleAttribute("data-quiet-motion", finaleCalm());
      fin.toggleAttribute("data-soft-motion", finaleSoft());
    }
    if (button) {
      button.setAttribute("aria-pressed", String(finaleCalm()));
      button.textContent = finaleCalm() ? "Продолжить" : "Пауза";
    }
  }

  function bindFinaleInteractions() {
    const scr = $("screen-finale");
    if (!scr) return;
    let drag = null;
    let sparklePtr = null;

    $("btn-replay-finale")?.addEventListener("click", () => {
      if (state.screen !== "finale" || finaleCovered()) return;
      playSfx("confirm");
      finalePaused = false;
      stopFinaleCanvas();
      renderFinale();
      startFinaleCanvas();
    });

    $("btn-finale-motion")?.addEventListener("click", () => {
      if (state.screen !== "finale" || finaleCovered()) return;
      finalePaused = !finalePaused;
      playSfx(finalePaused ? "back" : "confirm");
      syncFinaleMotion();
    });

    scr.addEventListener("pointerdown", (e) => {
      if (state.screen !== "finale" || finaleCovered()) return;
      if (e.target.closest("button") || !e.isPrimary) return;
      const card = e.target.closest(".heart-polaroid");
      if (card) {
        e.preventDefault();
        const idx = parseInt(card.dataset.idx || "-1", 10);
        const st = finaleCardStates[idx];
        const stage = $("heart-stage");
        if (!st || !stage) return;
        const stRect = stage.getBoundingClientRect();
        const cRect = card.getBoundingClientRect();
        const curCx = (cRect.left + cRect.width * 0.5) - stRect.left;
        const curCy = (cRect.top + cRect.height * 0.5) - stRect.top;
        const ptrX = e.clientX - stRect.left;
        const ptrY = e.clientY - stRect.top;
        st.x = curCx;
        st.y = curCy;
        st.spring = null;
        card.classList.remove("is-springing");
        drag = {
          st, card, id: e.pointerId,
          sx: e.clientX, sy: e.clientY,
          grabOffX: curCx - ptrX, grabOffY: curCy - ptrY,
          dragDist: 0, lastFxX: e.clientX, lastFxY: e.clientY, isDrag: false,
        };
        try { scr.setPointerCapture(e.pointerId); } catch {}
        return;
      }
      if (finaleCalm()) return;
      sparklePtr = { id: e.pointerId, sx: e.clientX, sy: e.clientY, moved: false, lx: e.clientX, ly: e.clientY };
      try { scr.setPointerCapture(e.pointerId); } catch {}
      finaleRipple(e.clientX, e.clientY, false);
      fwSparkle(e.clientX, e.clientY, 8);
    });

    scr.addEventListener("pointermove", (e) => {
      if (drag && e.pointerId === drag.id) {
        const dx = e.clientX - drag.sx;
        const dy = e.clientY - drag.sy;
        drag.dragDist = Math.hypot(dx, dy);
        if (!drag.isDrag && drag.dragDist >= 8) {
          drag.isDrag = true;
          drag.st.dragging = true;
          drag.card.style.transitionDelay = "0ms";
          drag.card.classList.remove("is-entering", "is-springing");
          drag.card.classList.add("is-dragging");
          drag.st.assembled = true;
          drag.card.style.opacity = "1";
        }
        if (drag.isDrag) {
          const stage = $("heart-stage");
          const stRect = stage ? stage.getBoundingClientRect() : { left: 0, top: 0 };
          const nx = (e.clientX - stRect.left) + drag.grabOffX;
          const ny = (e.clientY - stRect.top) + drag.grabOffY;
          drag.st.x = nx;
          drag.st.y = ny;
          drag.card.style.left = `${nx.toFixed(1)}px`;
          drag.card.style.top = `${ny.toFixed(1)}px`;
          if (Math.hypot(e.clientX - drag.lastFxX, e.clientY - drag.lastFxY) >= 13) {
            finaleRipple(e.clientX, e.clientY, true, true);
            if (!finaleCalm()) fwSparkle(e.clientX, e.clientY, 2);
            drag.lastFxX = e.clientX;
            drag.lastFxY = e.clientY;
          }
        }
        return;
      }
      if (sparklePtr && e.pointerId === sparklePtr.id) {
        const d = Math.hypot(e.clientX - sparklePtr.lx, e.clientY - sparklePtr.ly);
        if (Math.hypot(e.clientX - sparklePtr.sx, e.clientY - sparklePtr.sy) > 10) sparklePtr.moved = true;
        if (d < 8) return;
        const steps = Math.min(5, Math.max(1, Math.round(d / 12)));
        for (let i = 0; i < steps; i++) {
          const u = (i + 1) / steps;
          const x = sparklePtr.lx + (e.clientX - sparklePtr.lx) * u;
          const y = sparklePtr.ly + (e.clientY - sparklePtr.ly) * u;
          finaleRipple(x, y, (fw.touchHue % 3) === 0, true);
          if (!finaleCalm() && i === steps - 1) fwSparkle(x, y, 2);
        }
        sparklePtr.lx = e.clientX;
        sparklePtr.ly = e.clientY;
      }
    });

    const end = (e) => {
      if (drag && e.pointerId === drag.id) {
        const { st, card, isDrag } = drag;
        try { scr.releasePointerCapture(e.pointerId); } catch {}
        drag = null;
        card.classList.remove("is-dragging");
        st.dragging = false;
        if (isDrag) {
          st.suppressClickUntil = performance.now() + 360;
          if (finaleHeart && finaleCalm()) layoutHeartPolaroids(true);
          else if (finaleHeart) {
            const tgt = getHeartOrbitTarget(finaleHeart, st.idx, finaleOrbitPhase, finaleElapsed, st.baseRot);
            st.spring = { t: 0, dur: 0.56, offX: st.x - tgt.x, offY: st.y - tgt.y };
            card.classList.add("is-springing");
          }
          if (!finaleCalm() && e.type === "pointerup") {
            finaleRipple(e.clientX, e.clientY, true);
            fwSparkle(e.clientX, e.clientY, 8);
          }
        } else if (e.type === "pointerup") {
          st.suppressClickUntil = performance.now() + 360;
          openMemoryList(st.mem.monthIndex, [st.mem], 0);
        }
        return;
      }
      if (sparklePtr && e.pointerId === sparklePtr.id) {
        try { scr.releasePointerCapture(e.pointerId); } catch {}
        if (!sparklePtr.moved && e.type === "pointerup" && !finaleCalm()) {
          finaleRipple(e.clientX, e.clientY, true);
          if (!finaleSoft()) fwSparkle(e.clientX, e.clientY, 10);
        }
        sparklePtr = null;
      }
    };
    scr.addEventListener("pointerup", end);
    scr.addEventListener("pointercancel", end);
  }

  function drawFinaleGlow(ctx, w, h, elapsed, soft) {
    const inset = Math.min(42, w * 0.055);
    const run = Math.min(150, w * 0.18);
    const ceiling = Math.max(12, Math.round(h * 0.051));
    const sag = Math.max(10, Math.min(22, h * 0.068));
    const strands = [
      { x: inset, dx: run, phase: 0 },
      { x: w - inset, dx: -run, phase: 2 },
    ];
    for (const strand of strands) {
      const pxAt = (u) => Math.round(strand.x + strand.dx * u);
      const pyAt = (u) => Math.round(ceiling + sag * Math.sin(u * Math.PI));
      ctx.fillStyle = "#644155";
      for (let k = 0; k < 18; k++) {
        const u = k / 18, v = (k + 1) / 18;
        ctx.fillRect(Math.min(pxAt(u), pxAt(v)), pyAt(u), Math.abs(pxAt(v) - pxAt(u)) + 1, 1);
      }
      for (let k = 0; k < 4; k++) {
        const u = (k + 1) / 5;
        const x = pxAt(u), y = pyAt(u) + 3;
        const shimmer = 0.73 + 0.12 * Math.sin(elapsed * (soft ? 0.32 : 0.68) + k * 0.9 + strand.phase);
        ctx.fillStyle = "#8c5a50";
        ctx.fillRect(x, y - 3, 1, 4);
        ctx.globalAlpha = shimmer * 0.20;
        ctx.fillStyle = "#f3a05d";
        ctx.fillRect(x - 5, y - 2, 11, 9);
        ctx.globalAlpha = shimmer;
        ctx.fillStyle = k % 3 === 1 ? "#ffb78d" : "#ffd891";
        ctx.fillRect(x - 2, y, 5, 5);
        ctx.fillStyle = "#fff1c8";
        ctx.fillRect(x - 1, y + 1, 3, 2);
        ctx.globalAlpha = 1;
      }
    }
    for (let i = 0; i < 10; i++) {
      const edgeX = (i < 5 ? 0.18 : 0.82) * w;
      const x = Math.round(edgeX + (((i * 23) % 51) - 25) + Math.sin(elapsed * 0.48 + i * 1.31) * 11);
      const y = Math.round(h * (0.62 + ((i * 17) % 22) * 0.01) + 8 * Math.cos(elapsed * 0.73 + i));
      ctx.globalAlpha = 0.26 + 0.28 * (0.5 + 0.5 * Math.sin(elapsed * 0.9 + i * 1.9));
      ctx.fillStyle = "#ffc980";
      ctx.fillRect(x, y, 2, 2);
      if (i % 3 === 0) ctx.fillRect(x - 2, y + 1, 6, 1);
    }
    ctx.globalAlpha = 1;
  }

  function startFinaleCanvas() {
    if (!finaleOnTop() || finaleRun) return;
    const run = finaleRun = { raf: 0, timers: new Set(), shots: new Set() };
    const canvas = $("finale-canvas");
    const ctx = canvas.getContext("2d");
    let lastTs = performance.now();
    let wasCalm = finaleCalm();
    let lastSize = "";
    let stageSize = "";

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.round((canvas.clientWidth || window.innerWidth) * dpr);
      const height = Math.round((canvas.clientHeight || window.innerHeight) * dpr);
      const size = width + "x" + height;
      if (lastSize === size) return;
      lastSize = size;
      canvas.width = width;
      canvas.height = height;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();

    function draw(ts) {
      if (!finaleOwns(run)) { if (run === finaleRun) stopFinaleCanvas(); return; }
      if (rotationPaused !== isPortraitGameViewport()) syncRotationPause();
      const dt = Math.max(0, Math.min((ts - lastTs) / 1000, 0.05));
      lastTs = ts;
      if (finaleCovered()) {
        state.finaleAnimId = run.raf = requestAnimationFrame(draw);
        return;
      }
      const calm = finaleCalm();
      const stage = $("heart-stage");
      const soft = finaleSoft();
      $("screen-finale").toggleAttribute("data-soft-motion", soft);
      const nextStageSize = stage.clientWidth + "x" + stage.clientHeight;
      const layoutChanged = stageSize !== nextStageSize;
      if (layoutChanged && stageSize && finaleIntro.layout) layoutHeartPolaroids(true);
      stageSize = nextStageSize;
      resize();
      if (calm) {
        if (!stage.classList.contains("is-cycling")) finishFinaleAssembly(stage);
        if (!wasCalm || layoutChanged) fw.rockets.length = fw.parts.length = fw.interactive.length = 0;
        state.confetti.length = 0;
      } else {
        finaleElapsed += dt * (soft ? 0.64 : 1);
        finaleIntro.age += dt;
        if (!finaleIntro.layout) {
          layoutHeartPolaroids(false);
          finaleIntro.layout = true;
        }
        if (finaleIntro.age >= finaleIntro.readyAt && !stage.classList.contains("is-cycling")) {
          finishFinaleAssembly(stage);
        }
      }
      wasCalm = calm;
      const elapsed = finaleElapsed;
      const w = canvas.clientWidth || window.innerWidth;
      const h = canvas.clientHeight || window.innerHeight;
      if (!calm) {
        const cue = FW_OPENING[finaleIntro.cue];
        if (cue && finaleIntro.age >= cue.time) {
          fwLaunch(w * cue.x, h * cue.y, cue.color, { startY: h * 0.65 + h * cue.y * 0.29, feature: true, heart: cue.heart });
          finaleIntro.cue++;
        }
      }
      ctx.clearRect(0, 0, w, h);
      drawFinaleGlow(ctx, w, h, elapsed, soft);

      stars.forEach((st, sIdx) => {
        const tw = 0.30 + 0.70 * (0.5 + 0.5 * Math.sin(elapsed * 2.4 + st.phase));
        const sx = Math.round(st.x * w);
        const sy = Math.round(((st.y * 2.2) % 1) * h);
        ctx.fillStyle = sIdx % 5 === 0
          ? `rgba(255, 205, 224, ${tw.toFixed(2)})`
          : `rgba(255, 242, 204, ${tw.toFixed(2)})`;
        const sz = st.big ? 3 : 2;
        ctx.fillRect(sx, sy, sz, sz);
        if (st.big && tw > 0.78) {
          ctx.fillStyle = `rgba(255, 248, 225, ${(tw * 0.55).toFixed(2)})`;
          ctx.fillRect(sx - 2, sy + 1, 7, 1);
          ctx.fillRect(sx + 1, sy - 2, 1, 7);
        }
      });

      if (finaleHeart && stage) {
        const breath = 1 + 0.028 * Math.sin(elapsed * 2.2);
        const stTop = stage.offsetTop || finaleHeart.stageTop || 0;
        const stLeft = stage.offsetLeft || finaleHeart.stageLeft || 0;
        const hCx = stLeft + finaleHeart.centerX;
        const hCy = stTop + finaleHeart.centerY;
        const auraR = Math.max(120, (finaleHeart.radiusApprox || 180) * 1.18 * breath);
        const grad = ctx.createRadialGradient(hCx, hCy, auraR * 0.08, hCx, hCy, auraR);
        grad.addColorStop(0, "rgba(255, 118, 158, 0.22)");
        grad.addColorStop(0.48, "rgba(255, 188, 134, 0.15)");
        grad.addColorStop(1, "rgba(24, 14, 28, 0)");
        ctx.fillStyle = grad;
        ctx.fillRect(Math.max(0, hCx - auraR), Math.max(0, hCy - auraR), auraR * 2, auraR * 2);

        for (let k = 0; k < 36; k++) {
          const uSpark = ((k / 36) + finaleOrbitPhase * 0.5) % 1;
          const ptS = sampleHeartPoint(finaleHeart, uSpark);
          const pxS = Math.round(stLeft + finaleHeart.centerX + (ptS.x - finaleHeart.centerX) * breath);
          const pyS = Math.round(stTop + finaleHeart.centerY + (ptS.y - finaleHeart.centerY) * breath);
          const pulseA = 0.18 + 0.22 * (0.5 + 0.5 * Math.sin(elapsed * 3.1 + k * 0.9));
          ctx.fillStyle = k % 2 === 0
            ? `rgba(255, 214, 153, ${pulseA.toFixed(2)})`
            : `rgba(255, 138, 174, ${pulseA.toFixed(2)})`;
          ctx.fillRect(pxS - 1, pyS - 1, 3, 3);
        }

        if (!calm) {
          const haloWave = (elapsed * 0.36) % 1;
          const haloAlpha = (1 - haloWave) * (1 - haloWave) * (soft ? 0.16 : 0.26);
          const haloScale = (0.98 + haloWave * 0.26) * breath;
          ctx.strokeStyle = `rgba(255, 200, 152, ${haloAlpha.toFixed(3)})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (let k = 0; k <= 60; k++) {
            const ptH = sampleHeartPoint(finaleHeart, k / 60);
            const hx = stLeft + finaleHeart.centerX + (ptH.x - finaleHeart.centerX) * haloScale;
            const hy = stTop + finaleHeart.centerY + (ptH.y - finaleHeart.centerY) * haloScale;
            if (k === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
          }
          ctx.stroke();

          fw.dustT -= dt;
          if (fw.dustT <= 0 && fw.stardust.length < (soft ? 28 : 56)) {
            fw.dustT = soft ? 0.16 : 0.08;
            const uDust = Math.random();
            const ptD = sampleHeartPoint(finaleHeart, uDust);
            const dx0 = ptD.x - finaleHeart.centerX;
            const dy0 = ptD.y - finaleHeart.centerY;
            const dLen = Math.max(1, Math.hypot(dx0, dy0));
            const spd = 10 + Math.random() * 18;
            fw.stardust.push({
              x: stLeft + ptD.x,
              y: stTop + ptD.y,
              vx: (dx0 / dLen) * spd + (Math.random() - 0.5) * 6,
              vy: (dy0 / dLen) * spd - 6 - Math.random() * 10,
              life: 1.6 + Math.random() * 1.4,
              max: 3.0,
              col: ["#ffe3a3", "#ffb0cb", "#fff6de", "#ffd08a"][Math.floor(Math.random() * 4)],
              sz: Math.random() < 0.35 ? 3 : 2,
              phase: Math.random() * Math.PI * 2,
            });
          }
          for (let i = fw.stardust.length - 1; i >= 0; i--) {
            const ds = fw.stardust[i];
            ds.x += ds.vx * dt;
            ds.y += ds.vy * dt;
            ds.life -= dt;
            if (ds.life <= 0) { fw.stardust.splice(i, 1); continue; }
            const tw = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(elapsed * 6.5 + ds.phase));
            ctx.globalAlpha = Math.min(1, ds.life / 0.8) * tw * (soft ? 0.55 : 0.85);
            ctx.fillStyle = ds.col;
            const dxp = Math.round(ds.x), dyp = Math.round(ds.y);
            ctx.fillRect(dxp, dyp, ds.sz, ds.sz);
            if (ds.sz === 3 && tw > 0.72) {
              ctx.fillRect(dxp - 1, dyp + 1, 5, 1);
              ctx.fillRect(dxp + 1, dyp - 1, 1, 5);
            }
          }
          ctx.globalAlpha = 1;
        }
      }

      if (!calm) {
        updateDrawFireworks(ctx, dt, w, h, elapsed);
        drawFinaleTouches(ctx, dt, soft);
      }

      if (!calm && stage && finaleHeart) {
        const cycling = stage.classList.contains("is-cycling");
        if (cycling) finaleOrbitPhase = (finaleOrbitPhase + dt * (soft ? 0.020 : 0.032)) % 1;
        for (let i = 0; i < finaleCardStates.length; i++) {
          const st = finaleCardStates[i];
          if (!st || st.dragging) continue;
          const tgt = getHeartOrbitTarget(finaleHeart, st.idx, finaleOrbitPhase, elapsed, st.baseRot);
          let nx = tgt.x;
          let ny = tgt.y;
          let tilt = tgt.tilt;
          if (!st.assembled) {
            const u = Math.max(0, Math.min(1, (finaleIntro.age - st.entryDelay) / 0.86));
            const ease = u * u * (3 - 2 * u);
            const left = 1 - ease;
            const spread = soft ? 0.07 : 0.24;
            nx += left * ((tgt.x - finaleHeart.centerX) * spread + (soft ? 0 : Math.sin(st.idx * 2.7) * 11));
            ny += left * ((tgt.y - finaleHeart.centerY) * spread + (soft ? 3 : 13));
            tilt += left * (soft ? 0 : ((st.idx % 7) - 3) * 3);
            st.card.style.opacity = String(Math.min(1, ease * 1.5));
            if (u === 1) st.assembled = true;
          }
          if (st.spring) {
            st.spring.t += dt;
            const u = Math.min(1, st.spring.t / st.spring.dur);
            if (u >= 1) {
              st.spring = null;
              st.card.classList.remove("is-springing");
            } else {
              const elastic = Math.exp(-5.2 * u) * Math.cos(u * Math.PI * 1.85) * (1 - u);
              nx += st.spring.offX * elastic;
              ny += st.spring.offY * elastic;
            }
          }
          st.x = nx;
          st.y = ny;
          st.card.style.left = `${nx.toFixed(1)}px`;
          st.card.style.top = `${ny.toFixed(1)}px`;
          st.card.style.setProperty("--rot", `${tilt.toFixed(2)}deg`);
        }
      }

      for (let i = state.confetti.length - 1; i >= 0; i--) {
        const c = state.confetti[i];
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.vy += 120 * dt;
        c.life -= dt;
        if (c.life <= 0) { state.confetti.splice(i, 1); continue; }
        ctx.fillStyle = c.color;
        ctx.fillRect(Math.round(c.x), Math.round(c.y), c.size, c.size);
      }
      state.finaleAnimId = run.raf = requestAnimationFrame(draw);
    }
    state.finaleAnimId = run.raf = requestAnimationFrame(draw);
  }

  function stopFinaleCanvas() {
    const run = finaleRun;
    if (!run) return;
    finaleRun = null;
    cancelAnimationFrame(run.raf);
    state.finaleAnimId = null;
    for (const id of run.timers) clearTimeout(id);
    run.timers.clear();
    for (const cancel of run.shots) cancel();
    run.shots.clear();
    fw.rockets.length = fw.parts.length = fw.interactive.length = fw.stardust.length = 0;
    fw.dustT = 0;
    fw.autoT = 1.15;
    state.confetti.length = 0;
  }
  window.__mdStopFinale = stopFinaleCanvas;
  window.__mdResumeFinale = () => { if (finaleOnTop() && !document.hidden) startFinaleCanvas(); };

  function burstConfetti() {
    if (state.screen === "finale" && finaleCalm()) return;
    const colors = ["#ffd95e", "#ff4d6d", "#ffafcc", "#ffffff", "#72efdd"];
    const w = window.innerWidth;
    for (let i = 0; i < 65; i++) {
      state.confetti.push({
        x: w * (0.2 + Math.random() * 0.6),
        y: window.innerHeight * 0.25,
        vx: (Math.random() - 0.5) * 260,
        vy: -140 - Math.random() * 180,
        size: 5 + Math.floor(Math.random() * 4),
        color: colors[i % colors.length],
        life: 2.2 + Math.random() * 1.4,
      });
    }
  }

  window.addEventListener("resize", () => {
    if (!isCollapsibleDiaryMode()) setDiaryMobileOpen(false);
    if (state.screen === "finale") layoutHeartPolaroids(true);
    if (state.screen === "calendar" && !calWalker.walking) {
      placeWalkerAtDay(state.cursorDay, state.currentMonthIdx);
    }
  });

  // Полное отключение двойного тапа и щипкового автозума в iOS Safari (не ломая мультитач по кнопкам)
  ["gesturestart", "gesturechange", "gestureend"].forEach((ev) => {
    document.addEventListener(ev, (e) => {
      e.preventDefault();
    }, { passive: false });
  });
  document.addEventListener("dblclick", (e) => {
    e.preventDefault();
  }, { passive: false });

  function initIosInstallGate() {
    const gate = $("ios-install-gate");
    const step1 = $("ios-step-1");
    const step2 = $("ios-step-2");
    const step3 = $("ios-step-3");
    if (!gate) return false;

    const params = new URLSearchParams(window.location.search);
    const iosParam = params.get("ios");
    const forceIos = iosParam === "1" || iosParam === "safari" || iosParam === "inapp";

    const isStandalone = Boolean(
      (window.navigator && window.navigator.standalone === true)
      || (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches)
    );
    if (isStandalone) {
      gate.classList.add("hidden");
      document.body.classList.remove("ios-install-required");
      return false;
    }

    const ua = (window.navigator && window.navigator.userAgent) || "";
    const platform = (window.navigator && window.navigator.platform) || "";
    const maxTP = (window.navigator && window.navigator.maxTouchPoints) || 0;
    const isRealIos = /iPhone|iPod|iPad/i.test(ua)
      || (/Macintosh/i.test(ua) && maxTP > 1)
      || (platform === "MacIntel" && maxTP > 1);

    if (!forceIos && !isRealIos) {
      gate.classList.add("hidden");
      document.body.classList.remove("ios-install-required");
      return false;
    }

    const isNonSafariIos = iosParam === "inapp"
      || (isRealIos && iosParam !== "safari" && (!/Safari\//i.test(ua) || /CriOS|FxiOS|EdgiOS|OPiOS|Telegram|Instagram|FBAN|FBAV|VKClient|YaBrowser/i.test(ua)));

    if (isNonSafariIos) {
      if (step1) step1.textContent = "Нажми «Открыть в Safari» в меню браузера";
      if (step2) step2.textContent = "В Safari нажми «Поделиться» → «На экран «Домой»»";
      if (step3) step3.textContent = "Нажми «Добавить» и запусти игру с новой иконки";
    } else {
      if (step1) step1.textContent = "Нажми «Поделиться» в Safari (кнопка со стрелкой вверх)";
      if (step2) step2.textContent = "Выбери пункт «На экран «Домой»»";
      if (step3) step3.textContent = "Нажми «Добавить» и открой игру с новой иконки";
    }

    document.body.classList.add("ios-install-required");
    gate.classList.remove("hidden");
    stopTitleCanvas();
    stopMapLoop();
    Sfx.updateNature("none", 0, 0);
    Sfx.stopEngine();
    return true;
  }

  function tryRequestAppFullscreen() {
    try {
      if (document.fullscreenElement || document.webkitFullscreenElement) return;
      if (window.navigator && window.navigator.standalone) return;
      if (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) return;
      const root = document.documentElement;
      if (!root) return;
      const req = root.requestFullscreen || root.webkitRequestFullscreen;
      if (typeof req === "function") {
        const res = req.call(root);
        if (res && typeof res.catch === "function") res.catch(() => {});
      }
    } catch (_) {
      // iPhone Safari без Fullscreen API или запрет браузера — тихо игнорируем без ошибок
    }
  }

  /* ==================== НАВИГАЦИЯ И КЛАВИАТУРА ==================== */
  $("btn-start").addEventListener("click", () => {
    if (isIosInstallRequired()) return;
    playSfx("click");
    tryRequestAppFullscreen();
    if ($("reset-confirm-box")) $("reset-confirm-box").classList.add("hidden");
    runSceneTransition(() => showScreen("map"));
  });
  if ($("btn-reset-progress")) {
    $("btn-reset-progress").addEventListener("click", () => {
      playSfx("click");
      if ($("reset-confirm-box")) $("reset-confirm-box").classList.toggle("hidden");
    });
  }
  if ($("btn-reset-cancel")) {
    $("btn-reset-cancel").addEventListener("click", () => {
      playSfx("click");
      if ($("reset-confirm-box")) $("reset-confirm-box").classList.add("hidden");
    });
  }
  if ($("btn-reset-confirm")) {
    $("btn-reset-confirm").addEventListener("click", () => {
      playSfx("click");
      resetAllProgress(false);
    });
  }
  $("btn-map-home").addEventListener("click", () => {
    playSfx("click");
    if (state.interior) {
      exitInterior();
      return;
    }
    runSceneTransition(() => showScreen("title"));
  });
  $("btn-map-finale").addEventListener("click", () => {
    playSfx("click");
    goToFinale();
  });
  $("btn-to-map").addEventListener("click", () => {
    playSfx("click");
    // Без телепорта: возвращаемся ровно туда, где пара стояла
    runSceneTransition(() => showScreen("map"));
  });
  $("btn-finale-map").addEventListener("click", () => {
    playSfx("click");
    if (window.TrailWorld) {
      const chest = window.TrailWorld.getChestSpot(getChapterCount() - 1);
      if (chest) {
        state.trail.s = chest.s;
        saveTrailState();
      }
    }
    runSceneTransition(() => showScreen("map"));
  });

  function stepOpenedMonth(dir) {
    const opened = [...state.trail.opened].sort((a, b) => a - b);
    if (opened.length <= 1) return;
    const pos = opened.indexOf(state.currentMonthIdx);
    const nextIdx = pos === -1
      ? opened[0]
      : opened[(pos + dir + opened.length) % opened.length];
    state.currentMonthIdx = nextIdx;
    const mems = (DATA.months[nextIdx] && DATA.months[nextIdx].memories) || [];
    state.cursorDay = mems.length ? mems[0].day : 1;
    saveLastMonth(state.currentMonthIdx);
    renderCalendar(state.currentMonthIdx);
  }
  $("btn-prev-month").addEventListener("click", () => stepOpenedMonth(-1));
  $("btn-next-month").addEventListener("click", () => stepOpenedMonth(1));

  $("btn-open-letter").addEventListener("click", () => {
    $("letter-modal").classList.remove("hidden");
    $("letter-modal").querySelector(".letter-card").scrollTop = 0;
    burstConfetti();
  });
  const closeLetterWithCue = () => {
    if (!$("letter-modal").classList.contains("hidden")) playSfx("back");
    $("letter-modal").classList.add("hidden");
  };
  $("btn-letter-close").addEventListener("click", closeLetterWithCue);
  $("btn-letter-back").addEventListener("click", closeLetterWithCue);

  // ЭПИЛОГ: Серёжа и Тая мчат на Lamborghini Huracán в закат по побережью + переход на дачу
  function ensureEpilogueLoaded(cb, unavailable) {
    if (window.Epilogue && typeof window.Epilogue.start === "function") {
      cb();
      return;
    }
    let tries = 0;
    const poll = () => {
      if (window.Epilogue && typeof window.Epilogue.start === "function") {
        cb();
        return;
      }
      tries += 1;
      if (tries === 1 && !document.querySelector("script[data-epilogue-retry]")) {
        const s = document.createElement("script");
        s.src = "epilogue.js?v=151";
        s.async = true;
        s.dataset.epilogueRetry = "1";
        document.head.appendChild(s);
      }
      if (tries < 60) setTimeout(poll, 100);
      else if (unavailable) unavailable();
    };
    poll();
  }

  function openEpilogue() {
    if (!finaleOnTop()) return;
    epilogueOpening = true;
    stopFinaleCanvas();
    playSfx("page");
    ensureEpilogueLoaded(() => {
      epilogueOpening = false;
      if (!window.Epilogue || !finaleOnTop()) return;
      $("letter-modal").classList.add("hidden");
      stopFinaleCanvas();
      Sfx.updateNature("none", 0, 0, 0);
      Sfx.stopEngine();
      const resume = () => {
        audioSettings = readAudioSettings();
        ambientMusic.on = Boolean(audioSettings.enabled);
        Sfx.syncBuses(false);
        syncMusicButtons();
        if (state.screen === "finale") startFinaleCanvas();
      };
      const launchDacha = (fromEpilogue) => {
        if (window.Seasons && typeof window.Seasons.openDacha === "function") {
          window.Seasons.openDacha({ storage: localStorage, fromEpilogue: Boolean(fromEpilogue), onClose: resume });
        } else if (window.Seasons && typeof window.Seasons.garden === "function") {
          window.Seasons.garden(localStorage, resume);
        } else {
          resume();
        }
      };
      window.Epilogue.start((garden) => {
        if (garden) launchDacha(true);
        else resume();
      }, {
        onContinueToFarm: () => launchDacha(true),
      });
    }, () => { epilogueOpening = false; window.__mdResumeFinale?.(); });
  }
  if ($("btn-open-epilogue")) $("btn-open-epilogue").addEventListener("click", openEpilogue);
  if ($("btn-letter-epilogue")) $("btn-letter-epilogue").addEventListener("click", openEpilogue);
  bindFinaleInteractions();
  $("btn-restart").addEventListener("click", () => {
    $("letter-modal").classList.add("hidden");
    showScreen("title");
  });

  const uiDialogs = Array.from(document.querySelectorAll('#app [role="dialog"][aria-modal="true"], #diary-panel-body'));
  const focusReturns = new WeakMap();
  const uiInert = new Set();
  let activeUiDialog = null;
  function isolateUiDialog(dialog) {
    const scopes = new Set();
    for (let node = dialog; node && node !== $("app"); node = node.parentElement) {
      if (!node.parentElement) break;
      for (const sibling of node.parentElement.children) {
        if (sibling !== node) scopes.add(sibling);
      }
    }
    for (const el of uiInert) {
      if (!scopes.has(el)) {
        el.inert = false;
        uiInert.delete(el);
      }
    }
    for (const el of scopes) {
      if (!el.inert) {
        el.inert = true;
        uiInert.add(el);
      }
    }
  }
  const isUiVisible = (el) => Boolean(el && el.getClientRects().length && getComputedStyle(el).visibility === "visible");
  const tabbables = (dialog) => Array.from(dialog.querySelectorAll("button, a[href], input, select, textarea, [tabindex]"))
    .filter((el) => !el.disabled && el.tabIndex >= 0 && isUiVisible(el));
  function focusDialogEntry(dialog) {
    const first = dialog.querySelector('#btn-diary-close, [aria-label^="Закрыть"]') || tabbables(dialog)[0];
    if (first && isUiVisible(first)) first.focus({ preventScroll: true });
  }
  function syncUiDialogFocus() {
    const next = uiDialogs.slice().reverse().find((el) => el.getAttribute("aria-modal") === "true" && isUiVisible(el)) || null;
    if (next === activeUiDialog) return;
    const prev = activeUiDialog;
    const priorFocus = prev && focusReturns.get(prev);
    const currentFocus = document.activeElement;
    activeUiDialog = next;
    isolateUiDialog(next);
    if (next) {
      if (priorFocus && next.contains(priorFocus) && isUiVisible(priorFocus)) {
        priorFocus.focus({ preventScroll: true });
      } else if (!next.contains(currentFocus)) {
        let opener = next.id === "diary-panel-body" ? $("btn-diary-toggle") : currentFocus;
        if (prev && !isUiVisible(prev) && (!opener || opener === document.body || prev.contains(opener))) opener = priorFocus;
        if (opener && opener !== document.body) focusReturns.set(next, opener);
        else focusReturns.delete(next);
        focusDialogEntry(next);
      }
    } else if (!isSoundSettingsPanelOpen()) {
      if (isUiVisible(priorFocus)) priorFocus.focus({ preventScroll: true });
      else if (prev?.id === "diary-panel-body" && isUiVisible($("tab-btn-quests"))) $("tab-btn-quests").focus({ preventScroll: true });
    }
  }
  const uiDialogObserver = new MutationObserver(syncUiDialogFocus);
  uiDialogs.forEach((dialog) => uiDialogObserver.observe(dialog, { attributes: true, attributeFilter: ["class", "aria-modal"] }));
  document.addEventListener("focusin", (event) => {
    if (activeUiDialog && isUiVisible(activeUiDialog) && !activeUiDialog.contains(event.target)) focusDialogEntry(activeUiDialog);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Tab" || !activeUiDialog || !isUiVisible(activeUiDialog)) return;
    const items = tabbables(activeUiDialog);
    const index = items.indexOf(document.activeElement);
    if (!items.length || index === -1 || (event.shiftKey ? index === 0 : index === items.length - 1)) {
      event.preventDefault();
      (event.shiftKey ? items[items.length - 1] : items[0])?.focus();
    }
  });

  function isAnyModalOpen() {
    const isOpen = (id) => {
      const el = $(id);
      return Boolean(el && !el.classList.contains("hidden"));
    };
    return isOpen("memory-modal")
      || isOpen("letter-modal")
      || isOpen("editor-modal")
      || isOpen("places-modal")
      || isOpen("wardrobe-modal")
      || isOpen("game-settings-modal");
  }

  window.addEventListener("keydown", (e) => {
    if (isIosInstallRequired() || rotationPaused) return;
    if (isSoundSettingsPanelOpen()) {
      if (e.key === "Escape") { e.preventDefault(); playSfx("back"); closeSoundSettingsPanel(); }
      return;
    }
    if (isDiaryReading()) {
      if (e.key === "Escape") { e.preventDefault(); playSfx("back"); setDiaryMobileOpen(false); }
      return;
    }
    if (state.seasonActive) return;
    const ac = actionCode(e);
    const mc = movementCode(e);
    const mapInput = state.screen === "map" && !isAnyModalOpen();
    const exitKey = mapInput && ac === "KeyE" && state.trailCar.driving && !state.dialogueSeq;
    if (mapInput && mc) {
      heldMoveKeys.add(mc);
      if (state.dialogueSeq || movementNeedsUp.has(mc)) { movementNeedsUp.add(mc); e.preventDefault(); return; }
    }
    if (mapInput && (e.code === "ShiftLeft" || e.code === "ShiftRight" || e.key === "Shift")) {
      heldShiftKeys.add(e.code || "Shift");
    }
    if (mapInput) state.input.sprint = !state.dialogueSeq && (heldShiftKeys.size > 0 || e.shiftKey);
    if (mapInput && ac) {
      const nativeControl = e.target?.closest?.("button,a,input,select,textarea,[contenteditable]");
      if (!state.dialogue.active && !state.dialogueSeq && !state.overlayActive && !state.cinematic && !state.storyCutscene &&
        (ac === "Space" || ac.includes("Enter")) && nativeControl && !nativeControl.matches("#map-prompt,#btn-map-action,#rpg-dialogue") && !needsActionRelease) return;
      const held = heldActionKeys.has(ac);
      heldActionKeys.add(ac);
      e.preventDefault();
      if (e.repeat || held || needsActionRelease) return;
      if (!exitKey && (advanceActiveDialogue() || dialogueReleaseGuard())) return;
    }
    if (state.overlayActive && typeof state.overlaySkipFn === "function") {
      if (e.key === "Escape" || ac) {
        e.preventDefault();
        playSfx("click");
        state.overlaySkipFn();
      }
      return;
    }
    if (state.screen === "map" && (state.cinematic || state.storyCutscene)) {
      if (e.key === "Escape" || ac) {
        e.preventDefault();
        skipCinematic();
      }
      return;
    }
    if (e.key === "Escape") {
      if ($("wardrobe-modal") && !$("wardrobe-modal").classList.contains("hidden")) closeWardrobeModal();
      else if ($("game-settings-modal") && !$("game-settings-modal").classList.contains("hidden")) closeGameSettingsModal();
      else if (!$("memory-modal").classList.contains("hidden")) closeMemoryModal();
      else if (window.FinaleGallery?.isOpen?.()) window.FinaleGallery.close(true);
      else if (!$("letter-modal").classList.contains("hidden")) closeLetterWithCue();
      else if (!$("editor-modal").classList.contains("hidden")) $("editor-modal").classList.add("hidden");
      else if (!$("places-modal").classList.contains("hidden")) $("places-modal").classList.add("hidden");
      else if (state.screen === "map" && state.dialogueSeq) { e.preventDefault(); playSfx("click"); finishDialogueSeq(); }
      else if (state.screen === "map" && state.gymLive) stopGymLive();
      else if (state.screen === "map" && state.interior) exitInterior();
      return;
    }

    if (state.screen === "map" && !isAnyModalOpen()) {
      const k = e.key.toLowerCase();
      if (state.dialogueSeq) return;
      if (e.key === "ArrowUp" || k === "w" || k === "ц") { state.input.up = true; e.preventDefault(); }
      else if (e.key === "ArrowDown" || k === "s" || k === "ы") { state.input.down = true; e.preventDefault(); }
      else if (e.key === "ArrowLeft" || k === "a" || k === "ф") { state.input.left = true; e.preventDefault(); }
      else if (e.key === "ArrowRight" || k === "d" || k === "в") { state.input.right = true; e.preventDefault(); }
      else if ((k === "q" || k === "й") && !e.repeat) { e.preventDefault(); startEmote(); }
      else if ((k === "r" || k === "к") && !e.repeat && !state.interior && !state.trailCar.driving) { e.preventDefault(); toggleLawnPose(); }
      else if (/^[1-5]$/.test(e.key) && !e.repeat) { e.preventDefault(); startEmote(parseInt(e.key, 10) - 1); }
      else if ((k === "h" || k === "р") && (state.car || state.trailCar.driving)) {
        e.preventDefault();
        if (state.car) state.car.hornPulse = 1;
        if (state.trailCar.driving) state.trailCar.hornPulse = 1;
        playSfx("horn");
      }
      else if (e.key === " " && state.trailCar.driving && !state.interior && !state.dialogueSeq && !state.gymLive) {
        e.preventDefault();
        state.input.drift = true;
      }
      else if (exitKey) {
        if (!state.transitioning && !state.overlayActive && !state.trail.bannerActive && performance.now() >= interactCooldownUntil) toggleTrailCar();
      }
      else if (ac && (state.gymLive || state.nearSpot)) {
        e.preventDefault();
        triggerMapAction();
      }
      return;
    }

    if ((state.screen === "calendar" || state.screen === "finale") && !$("memory-modal").classList.contains("hidden")) {
      if (!document.fullscreenElement && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
        e.preventDefault();
        $(e.key === "ArrowLeft" ? "btn-mem-prev" : "btn-mem-next").click();
      }
      return;
    }
    if (state.screen === "calendar") {
      if (isAnyModalOpen()) return;
      const calDir = calKeyToDir(e);
      if (calDir) {
        e.preventDefault();
        const prevIdx = calHeldDirs.indexOf(calDir);
        if (prevIdx !== -1) calHeldDirs.splice(prevIdx, 1);
        calHeldDirs.push(calDir);
        calWalker.pendingDay = null;
        calWalker.pendingOpen = false;
        calWalker.onArrive = null;
        if (!e.repeat) {
          if (!calWalker.walking) walkCalStepInDir(calDir, false);
          else calWalker.queuedDir = calDir;
        }
      } else if (e.key === "Enter" || e.key === " ") {
        if (e.target?.closest?.("button,input,select,textarea,a,[role=button],[role=slider]")) return;
        const m = DATA.months[state.currentMonthIdx];
        const list = (m.memories || []).filter((x) => x.day === state.cursorDay);
        if (list.length) { e.preventDefault(); openMemoryList(state.currentMonthIdx, list, 0); }
      }
    }
  });

  window.addEventListener("keyup", (e) => {
    const ac = actionCode(e);
    const mc = movementCode(e);
    const calDir = calKeyToDir(e);
    if (calDir) {
      const idx = calHeldDirs.indexOf(calDir);
      if (idx !== -1) calHeldDirs.splice(idx, 1);
    }
    if (ac && heldActionKeys.delete(ac)) {
      e.preventDefault();
      if (!heldActionKeys.size) needsActionRelease = false;
    }
    if (mc) {
      heldMoveKeys.delete(mc);
      movementNeedsUp.delete(mc);
    }
    if (e.key === "Shift" || e.code === "ShiftLeft" || e.code === "ShiftRight") {
      heldShiftKeys.delete(e.code || "Shift");
      state.input.sprint = heldShiftKeys.size > 0;
    }
    const k = e.key.toLowerCase();
    if (e.key === "ArrowUp" || k === "w" || k === "ц") state.input.up = false;
    else if (e.key === "ArrowDown" || k === "s" || k === "ы") state.input.down = false;
    else if (e.key === "ArrowLeft" || k === "a" || k === "ф") state.input.left = false;
    else if (e.key === "ArrowRight" || k === "d" || k === "в") state.input.right = false;
    else if (e.key === " ") state.input.drift = false;
  }, true);

  /* ==================== ВСТРОЕННЫЙ РЕДАКТОР  ==================== */
  let editorMonthIdx = 0;

  function openEditor() {
    clearInputs();
    editorMonthIdx = state.currentMonthIdx;
    fillEditorGeneral();
    const sel = $("ed-month-select");
    sel.innerHTML = DATA.months.map((m, i) => `<option value="${i}">${i + 1}. ${m.name} (${m.place || ""})</option>`).join("");
    sel.value = String(editorMonthIdx);
    renderEditorMonth();
    renderEditorChecklist();
    $("editor-modal").classList.remove("hidden");
  }

  function fillEditorGeneral() {
    $("ed-title-left").value = DATA.meta.titleLeft || "";
    $("ed-title-right").value = DATA.meta.titleRight || "";
    $("ed-subtitle").value = DATA.meta.subtitle || "";
    $("ed-finale-title").value = DATA.meta.finaleTitle || "";
    $("ed-finale-letter").value = DATA.meta.finaleLetter || "";
    $("ed-show-fab").checked = !!DATA.meta.showEditorButton;
  }

  function bindGeneralInput(id, key) {
    $(id).addEventListener("input", () => {
      DATA.meta[key] = $(id).value;
      saveDraft();
      applyMetaUI();
    });
  }
  bindGeneralInput("ed-title-left", "titleLeft");
  bindGeneralInput("ed-title-right", "titleRight");
  bindGeneralInput("ed-subtitle", "subtitle");
  bindGeneralInput("ed-finale-title", "finaleTitle");
  bindGeneralInput("ed-finale-letter", "finaleLetter");
  $("ed-show-fab").addEventListener("change", () => {
    DATA.meta.showEditorButton = $("ed-show-fab").checked;
    saveDraft();
    applyMetaUI();
  });

  $("btn-open-editor").addEventListener("click", openEditor);
  $("btn-editor-close").addEventListener("click", () => {
    $("editor-modal").classList.add("hidden");
    if (state.screen === "calendar") renderCalendar(state.currentMonthIdx);
    else if (state.screen === "finale") renderFinale();
    else applyMetaUI();
  });

  document.querySelectorAll(".editor-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".editor-tab").forEach((t) => t.classList.remove("active"));
      document.querySelectorAll(".editor-pane").forEach((p) => p.classList.remove("active"));
      tab.classList.add("active");
      $(`pane-${tab.dataset.tab}`).classList.add("active");
      if (tab.dataset.tab === "export") renderEditorChecklist();
    });
  });

  $("ed-month-select").addEventListener("change", (e) => {
    editorMonthIdx = parseInt(e.target.value, 10) || 0;
    renderEditorMonth();
  });

  $("ed-month-place").addEventListener("input", (e) => {
    DATA.months[editorMonthIdx].place = e.target.value;
    saveDraft();
  });
  $("ed-month-subtitle").addEventListener("input", (e) => {
    DATA.months[editorMonthIdx].subtitle = e.target.value;
    saveDraft();
  });
  $("ed-voice-label").addEventListener("input", (e) => {
    DATA.months[editorMonthIdx].voice.label = e.target.value;
    saveDraft();
  });
  $("ed-voice-src").addEventListener("input", (e) => {
    DATA.months[editorMonthIdx].voice.src = e.target.value.trim();
    saveDraft();
  });

  $("ed-voice-file").addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const targetPath = `media/audio/${file.name}`;
    previewUrls.set(targetPath, URL.createObjectURL(file));
    DATA.months[editorMonthIdx].voice.src = targetPath;
    $("ed-voice-src").value = targetPath;
    $("ed-voice-file-note").textContent = `Предпросмотр готов! Положи «${file.name}» в папку media/audio/`;
    state.voiceMonthIdx = -1;
    saveDraft();
  });

  function renderEditorMonth() {
    const m = DATA.months[editorMonthIdx];
    $("ed-month-place").value = m.place || "";
    $("ed-month-subtitle").value = m.subtitle || "";
    $("ed-voice-label").value = (m.voice && m.voice.label) || "1 голосовое";
    $("ed-voice-src").value = (m.voice && m.voice.src) || "";
    $("ed-voice-file-note").textContent = "";

    const list = $("ed-memories-list");
    list.innerHTML = "";
    (m.memories || []).forEach((mem, idx) => {
      const box = document.createElement("div");
      box.className = "ed-mem-item";
      box.innerHTML = `
        <div class="ed-mem-row">
          <label class="ed-field">
            <span>День</span>
            <input type="number" min="1" max="31" value="${mem.day}" data-k="day" />
          </label>
          <label class="ed-field">
            <span>Тип</span>
            <select data-k="type">
              <option value="photo" ${mem.type !== "video" ? "selected" : ""}>Фото</option>
              <option value="video" ${mem.type === "video" ? "selected" : ""}>Видео</option>
            </select>
          </label>
          <button type="button" class="ed-btn-del" data-del="${idx}">Удалить</button>
        </div>
        <label class="ed-field">
          <span>Путь (media/photos/... или media/videos/...)</span>
          <input type="text" value="${escapeHtml(mem.src)}" data-k="src" />
        </label>
        <label class="ed-file-btn">
          Выбрать фото/видео с ПК (предпросмотр)
          <input type="file" accept="image/*,video/*" data-file="${idx}" />
        </label>
        <label class="ed-field">
          <span>Подпись</span>
          <textarea rows="2" data-k="caption">${escapeHtml(mem.caption)}</textarea>
        </label>
        <div class="ed-mem-row-2">
          <label class="ed-field">
            <span>Стикер (необязательно)</span>
            <input type="text" value="${escapeHtml(mem.badge || "")}" placeholder="Например: 14 февраля " data-k="badge" />
          </label>
          <label class="ed-field">
            <span>Цвет</span>
            <select data-k="badgeColor">
              <option value="pink" ${mem.badgeColor === "pink" ? "selected" : ""}>Розовый</option>
              <option value="green" ${mem.badgeColor === "green" ? "selected" : ""}>Зелёный</option>
              <option value="blue" ${mem.badgeColor === "blue" ? "selected" : ""}>Голубой</option>
              <option value="yellow" ${mem.badgeColor === "yellow" ? "selected" : ""}>Жёлтый</option>
            </select>
          </label>
        </div>
      `;

      box.querySelectorAll("[data-k]").forEach((inp) => {
        inp.addEventListener("input", () => {
          const k = inp.dataset.k;
          mem[k] = k === "day" ? Math.max(1, Math.min(31, parseInt(inp.value, 10) || 1)) : inp.value;
          saveDraft();
        });
      });

      box.querySelector("[data-del]").addEventListener("click", () => {
        m.memories.splice(idx, 1);
        saveDraft();
        renderEditorMonth();
      });

      box.querySelector("[data-file]").addEventListener("change", (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const isVid = file.type.startsWith("video/");
        const targetPath = `${isVid ? "media/videos" : "media/photos"}/${file.name}`;
        previewUrls.set(targetPath, URL.createObjectURL(file));
        mem.type = isVid ? "video" : "photo";
        mem.src = targetPath;
        saveDraft();
        renderEditorMonth();
      });

      list.appendChild(box);
    });
  }

  $("btn-ed-add-mem").addEventListener("click", () => {
    const m = DATA.months[editorMonthIdx];
    m.memories.push({
      id: `${m.id}-${Date.now().toString(36)}`,
      day: 1,
      type: "photo",
      src: "",
      caption: "",
      badge: "",
      badgeColor: "pink",
    });
    saveDraft();
    renderEditorMonth();
  });

  function renderEditorChecklist() {
    const files = new Set();
    DATA.months.forEach((m) => {
      if (m.voice && m.voice.src) files.add(m.voice.src);
      (m.memories || []).forEach((mem) => {
        if (mem.src) files.add(mem.src);
      });
    });
    $("ed-files-checklist").innerHTML = [...files].sort().map((f) => `<li><code>${escapeHtml(f)}</code></li>`).join("");
  }

  $("btn-ed-download").addEventListener("click", () => {
    const content = `/* ==========================================================================\n   data.js - Сгенерировано встроенным редактором\n   ========================================================================== */\nwindow.LOVE_DATA = ${JSON.stringify(DATA, null, 2)};\n`;
    const blob = new Blob([content], { type: "application/javascript;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "data.js";
    document.body.appendChild(a);
    a.click();
    a.remove();
  });

  $("btn-ed-reset").addEventListener("click", () => {
    if (!confirm("Сбросить черновик редактора и вернуть данные из файла data.js?")) return;
    localStorage.removeItem(STORAGE_DRAFT);
    DATA = JSON.parse(JSON.stringify(BASE_DATA));
    fillEditorGeneral();
    renderEditorMonth();
    renderEditorChecklist();
    applyMetaUI();
  });

  /* --------------------------- Инициализация --------------------------- */
  try {
    if (document.fonts && document.fonts.load) {
      document.fonts.load('400 18px "MinecraftPixel"');
      document.fonts.load('700 18px "MinecraftPixel"');
    }
  } catch {}
  try {
    if ($("rotate-couple") && window.PixelSprites && window.PixelSprites.renderRotateCouple) {
      window.PixelSprites.renderRotateCouple($("rotate-couple"), 0, true);
    }
  } catch {}
  // Синхронизация сохранённой церемонии Знаменной группы
  state.gymDone = new Set(state.story.completed || []);
  if (state.story.orlyonokFlag || state.story.flagGroupDone || state.achievements.has("flag_ceremony")) {
    state.story.orlyonokFlag = true;
    state.story.flagGroupDone = true;
    state.gymDone.add("flag_ceremony");
    window.__flagRaised = true;
    window.__flagCeremonyProgress = 1;
  }
  try {
    if (window.TrailWorld) {
      window.TrailWorld.init(DATA);
      loadTrailState();
      syncPlayerToTrail();
    }
  } catch (err) {
    console.error("TrailWorld init error:", err);
  }
  /* ==================== НАСТРОЙКИ ИГРЫ И ИНТЕРАКТИВНЫЙ ГАРДЕРОБ (v151) ==================== */
  const STORAGE_GAME_SETTINGS = "st2026_game_settings_v1";
  const gameSettings = (() => {
    const def = {
      weather: "high",
      showNames: true,
      showHints: true,
      camZoom: true,
      joySize: "medium",
    };
    try {
      const raw = localStorage.getItem(STORAGE_GAME_SETTINGS);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && (p.weather === "high" || p.weather === "medium" || p.weather === "low")) def.weather = p.weather;
        if (p && typeof p.showNames === "boolean") def.showNames = p.showNames;
        if (p && typeof p.names === "boolean") def.showNames = p.names;
        if (p && typeof p.showHints === "boolean") def.showHints = p.showHints;
        if (p && typeof p.hints === "boolean") def.showHints = p.hints;
        if (p && typeof p.camZoom === "boolean") def.camZoom = p.camZoom;
        if (p && typeof p.zoom === "boolean") def.camZoom = p.zoom;
        if (p && (p.joySize === "small" || p.joySize === "medium" || p.joySize === "large")) def.joySize = p.joySize;
      }
    } catch {}
    return def;
  })();

  function saveAndApplyGameSettings() {
    try {
      localStorage.setItem(STORAGE_GAME_SETTINGS, JSON.stringify({
        weather: gameSettings.weather,
        joySize: gameSettings.joySize,
        names: gameSettings.showNames,
        hints: gameSettings.showHints,
        zoom: gameSettings.camZoom,
        showNames: gameSettings.showNames,
        showHints: gameSettings.showHints,
        camZoom: gameSettings.camZoom,
      }));
    } catch {}
    document.body.classList.toggle("hide-hints", !gameSettings.showHints);
    document.body.classList.toggle("joy-sm", gameSettings.joySize === "small");
    document.body.classList.toggle("joy-lg", gameSettings.joySize === "large");
  }
  saveAndApplyGameSettings();

  const WD_DIRS8 = [
    { id: "down", label: "Спереди" },
    { id: "down_right", label: "Вперёд-право" },
    { id: "right", label: "Справа" },
    { id: "up_right", label: "Назад-право" },
    { id: "up", label: "Со спины" },
    { id: "up_left", label: "Назад-лево" },
    { id: "left", label: "Слева" },
    { id: "down_left", label: "Вперёд-лево" },
  ];
  const WD_SWATCHES = {
    auto: "#e8b858",
    summer: "#232128",
    sweater_cream: "#e8dfd2",
    sweater_berry: "#7a2a3e",
    winter: "#d8cbb8",
    ceremonial: "#25406b",
    polo_white: "#eeecf2",
    polo_navy: "#263a5c",
    autumn: "#386894",
    jeans: "#5d8cc4",
    jeans_dark: "#262834",
    jeans_cream: "#dfd6c4",
    jeans_blue: "#486e9e",
    trousers: "#23222b",
    winter_pants: "#434553",
    none: "#cfc2a8",
    bow: "#e63556",
    crown: "#f5c842",
    glasses: "#1f2330",
    scarf: "#c94a5a",
    beanie: "#2b2c3a",
    cap: "#262838",
  };

  const wdUi = {
    hero: "taya",
    slot: "top",
    season: "summer",
    dirIdx: 0,
    walking: false,
    rafId: 0,
  };

  function renderWardrobeItems() {
    const grid = $("wardrobe-items-grid");
    const S = window.PixelSprites;
    if (!grid || !S || !S.WARDROBE_CATALOG || !S.getWardrobe) return;
    const cat = S.WARDROBE_CATALOG[wdUi.hero];
    const list = (cat && cat[wdUi.slot]) || [];
    const cur = S.getWardrobe()[wdUi.hero][wdUi.slot];
    const focusedItem = grid.contains(document.activeElement) ? document.activeElement.dataset.wardrobeItem : null;
    grid.innerHTML = "";
    list.forEach((item) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "wd-item-card" + (item.id === cur ? " is-selected" : "");
      btn.dataset.wardrobeItem = item.id;
      btn.setAttribute("aria-pressed", item.id === cur ? "true" : "false");
      const sw = document.createElement("span");
      sw.className = "wd-swatch";
      sw.style.backgroundColor = WD_SWATCHES[item.id] || "#d6be96";
      const lbl = document.createElement("span");
      lbl.textContent = item.label;
      btn.appendChild(sw);
      btn.appendChild(lbl);
      btn.addEventListener("click", () => {
        Sfx.play("action_fabric", 0.22);
        S.setWardrobe(wdUi.hero, { [wdUi.slot]: item.id });
        renderWardrobeItems();
      });
      grid.appendChild(btn);
      if (focusedItem === item.id) btn.focus({ preventScroll: true });
    });

    if ($("btn-wardrobe-taya")) {
      $("btn-wardrobe-taya").classList.toggle("is-active", wdUi.hero === "taya");
      $("btn-wardrobe-taya").setAttribute("aria-selected", wdUi.hero === "taya" ? "true" : "false");
    }
    if ($("btn-wardrobe-sergey")) {
      $("btn-wardrobe-sergey").classList.toggle("is-active", wdUi.hero === "sergey");
      $("btn-wardrobe-sergey").setAttribute("aria-selected", wdUi.hero === "sergey" ? "true" : "false");
    }
    document.querySelectorAll(".wd-slot-tab").forEach((el) => {
      const active = el.getAttribute("data-wd-slot") === wdUi.slot;
      el.classList.toggle("is-active", active);
      el.setAttribute("aria-selected", active ? "true" : "false");
    });
    document.querySelectorAll(".wd-season-btn").forEach((el) => {
      el.classList.toggle("is-active", el.getAttribute("data-wd-season") === wdUi.season);
    });
    if ($("wd-dir-label")) $("wd-dir-label").textContent = WD_DIRS8[wdUi.dirIdx].label;
    if ($("btn-wd-walk-toggle")) {
      $("btn-wd-walk-toggle").classList.toggle("is-active", wdUi.walking);
      $("btn-wd-walk-toggle").textContent = wdUi.walking ? "Стоять" : "Идти";
    }
  }

  function drawWardrobePreviewLoop(ts) {
    const modal = $("wardrobe-modal");
    const cv = $("wardrobe-preview-canvas");
    const S = window.PixelSprites;
    if (!modal || modal.classList.contains("hidden") || !cv || !S || !S.drawCharacter) {
      wdUi.rafId = 0;
      return;
    }
    const ctx = cv.getContext("2d");
    const w = cv.width, h = cv.height;
    const t = (ts || performance.now()) * 0.001;
    ctx.imageSmoothingEnabled = false;
    const bgSky = wdUi.season === "winter" ? "#263452" : (wdUi.season === "summer" ? "#2c4c48" : "#3a2e3e");
    const bgFloor = wdUi.season === "winter" ? "#c8d9ee" : (wdUi.season === "summer" ? "#548a42" : "#9c6d42");
    ctx.fillStyle = bgSky;
    ctx.fillRect(0, 0, w, 78);
    ctx.fillStyle = bgFloor;
    ctx.fillRect(0, 78, w, h - 78);
    ctx.fillStyle = "rgba(24, 18, 28, 0.25)";
    ctx.fillRect(0, 78, w, 4);

    const activeCx = wdUi.hero === "taya" ? 54 : 114;
    ctx.fillStyle = "rgba(255, 224, 125, 0.42)";
    ctx.fillRect(activeCx - 24, 98, 48, 12);
    ctx.fillStyle = "rgba(24, 18, 28, 0.28)";
    ctx.fillRect(34, 102, 40, 6);
    ctx.fillRect(94, 102, 40, 6);

    const dir = WD_DIRS8[wdUi.dirIdx].id;
    const frame = wdUi.walking ? ((Math.floor(t * 7.5) % 4) + 1) : 0;
    const sc = 2;
    S.drawCharacter(ctx, "taya", 54 - 8 * sc, 104 - 23 * sc, sc, frame, wdUi.season, false, dir, { t });
    S.drawCharacter(ctx, "sergey", 114 - 8 * sc, 104 - 23 * sc, sc, frame, wdUi.season, false, dir, { t });

    wdUi.rafId = requestAnimationFrame(drawWardrobePreviewLoop);
  }

  function openWardrobeModal(initialHero) {
    const modal = $("wardrobe-modal");
    if (!modal) return;
    closeSoundSettingsPanel();
    closeGameSettingsModal();
    clearInputs();
    if (initialHero === "taya" || initialHero === "sergey") wdUi.hero = initialHero;
    if (state.screen === "map" && window.TrailWorld && !state.interior) {
      const sNow = window.TrailWorld.seasonAt(state.player.x, state.player.y);
      wdUi.season = sNow === "winter" ? "winter" : (sNow === "summer" ? "summer" : "autumn");
    }
    renderWardrobeItems();
    modal.classList.remove("hidden");
    if (!wdUi.rafId) wdUi.rafId = requestAnimationFrame(drawWardrobePreviewLoop);
  }

  function closeWardrobeModal() {
    const modal = $("wardrobe-modal");
    if (!modal || modal.classList.contains("hidden")) return false;
    modal.classList.add("hidden");
    if (wdUi.rafId) {
      cancelAnimationFrame(wdUi.rafId);
      wdUi.rafId = 0;
    }
    return true;
  }

  let gsetResetArmTimer = 0;
  function syncGameSettingsUI() {
    document.querySelectorAll("[data-gset-group]").forEach((grp) => {
      const key = grp.getAttribute("data-gset-group");
      grp.querySelectorAll("[data-gset-val]").forEach((btn) => {
        const selected = btn.getAttribute("data-gset-val") === gameSettings[key];
        btn.classList.toggle("is-active", selected);
        btn.setAttribute("aria-pressed", String(selected));
      });
    });
    const setTgl = (id, on) => {
      const el = $(id);
      if (!el) return;
      el.classList.toggle("is-on", Boolean(on));
      el.setAttribute("aria-pressed", on ? "true" : "false");
      el.textContent = on ? "Вкл" : "Выкл";
    };
    setTgl("btn-gset-names", gameSettings.showNames);
    setTgl("btn-gset-hints", gameSettings.showHints);
    setTgl("btn-gset-zoom", gameSettings.camZoom);
    if ($("btn-gset-reset-prog")) {
      $("btn-gset-reset-prog").textContent = "Сброс игры";
      $("btn-gset-reset-prog").dataset.armed = "";
    }
  }

  function openGameSettingsModal() {
    const modal = $("game-settings-modal");
    if (!modal) return;
    closeSoundSettingsPanel();
    closeWardrobeModal();
    clearInputs();
    syncGameSettingsUI();
    modal.classList.remove("hidden");
  }

  function closeGameSettingsModal() {
    const modal = $("game-settings-modal");
    if (!modal || modal.classList.contains("hidden")) return false;
    modal.classList.add("hidden");
    if (gsetResetArmTimer) { clearTimeout(gsetResetArmTimer); gsetResetArmTimer = 0; }
    return true;
  }

  ["btn-title-wardrobe", "btn-trail-wardrobe", "btn-map-wardrobe"].forEach((id) => {
    const el = $(id);
    if (el) el.addEventListener("click", () => { playSfx("click"); openWardrobeModal(); });
  });
  ["btn-wardrobe-close", "btn-wardrobe-done"].forEach((id) => {
    const el = $(id);
    if (el) el.addEventListener("click", () => { playSfx("click"); closeWardrobeModal(); });
  });
  if ($("wardrobe-modal")) {
    $("wardrobe-modal").addEventListener("click", (e) => {
      if (e.target === $("wardrobe-modal")) closeWardrobeModal();
    });
  }
  if ($("btn-wardrobe-taya")) $("btn-wardrobe-taya").addEventListener("click", () => { playSfx("click"); wdUi.hero = "taya"; renderWardrobeItems(); });
  if ($("btn-wardrobe-sergey")) $("btn-wardrobe-sergey").addEventListener("click", () => { playSfx("click"); wdUi.hero = "sergey"; renderWardrobeItems(); });
  document.querySelectorAll(".wd-slot-tab").forEach((el) => {
    el.addEventListener("click", () => {
      playSfx("click");
      wdUi.slot = el.getAttribute("data-wd-slot") || "top";
      renderWardrobeItems();
    });
  });
  document.querySelectorAll(".wd-season-btn").forEach((el) => {
    el.addEventListener("click", () => {
      playSfx("click");
      wdUi.season = el.getAttribute("data-wd-season") || "summer";
      renderWardrobeItems();
    });
  });
  if ($("btn-wd-turn-left")) $("btn-wd-turn-left").addEventListener("click", () => { playSfx("click"); wdUi.dirIdx = (wdUi.dirIdx + WD_DIRS8.length - 1) % WD_DIRS8.length; renderWardrobeItems(); });
  if ($("btn-wd-turn-right")) $("btn-wd-turn-right").addEventListener("click", () => { playSfx("click"); wdUi.dirIdx = (wdUi.dirIdx + 1) % WD_DIRS8.length; renderWardrobeItems(); });
  if ($("btn-wd-walk-toggle")) $("btn-wd-walk-toggle").addEventListener("click", () => { playSfx("click"); wdUi.walking = !wdUi.walking; renderWardrobeItems(); });
  if ($("btn-wardrobe-reset")) {
    $("btn-wardrobe-reset").addEventListener("click", () => {
      playSfx("click");
      if (window.PixelSprites && window.PixelSprites.resetWardrobe) window.PixelSprites.resetWardrobe();
      renderWardrobeItems();
    });
  }

  ["btn-title-settings", "btn-trail-settings", "btn-map-settings"].forEach((id) => {
    const el = $(id);
    if (el) el.addEventListener("click", () => { playSfx("click"); openGameSettingsModal(); });
  });
  if ($("btn-gset-close")) $("btn-gset-close").addEventListener("click", () => { playSfx("click"); closeGameSettingsModal(); });
  if ($("game-settings-modal")) {
    $("game-settings-modal").addEventListener("click", (e) => {
      if (e.target === $("game-settings-modal")) closeGameSettingsModal();
    });
  }
  document.querySelectorAll("[data-gset-group]").forEach((grp) => {
    const key = grp.getAttribute("data-gset-group");
    grp.querySelectorAll("[data-gset-val]").forEach((btn) => {
      btn.addEventListener("click", () => {
        playSfx("click");
        gameSettings[key] = btn.getAttribute("data-gset-val");
        saveAndApplyGameSettings();
        syncGameSettingsUI();
      });
    });
  });
  if ($("btn-gset-names")) $("btn-gset-names").addEventListener("click", () => { playSfx("click"); gameSettings.showNames = !gameSettings.showNames; saveAndApplyGameSettings(); syncGameSettingsUI(); });
  if ($("btn-gset-hints")) $("btn-gset-hints").addEventListener("click", () => { playSfx("click"); gameSettings.showHints = !gameSettings.showHints; saveAndApplyGameSettings(); syncGameSettingsUI(); });
  if ($("btn-gset-zoom")) $("btn-gset-zoom").addEventListener("click", () => { playSfx("click"); gameSettings.camZoom = !gameSettings.camZoom; saveAndApplyGameSettings(); syncGameSettingsUI(); });
  if ($("btn-gset-open-sound")) {
    $("btn-gset-open-sound").addEventListener("click", () => {
      playSfx("click");
      closeGameSettingsModal();
      const entryId = state.screen === "title" ? "btn-title-settings"
        : (state.interior ? "btn-map-settings" : "btn-trail-settings");
      toggleSoundSettingsPanel($(entryId));
    });
  }
  if ($("btn-gset-open-wardrobe")) {
    $("btn-gset-open-wardrobe").addEventListener("click", () => {
      playSfx("click");
      openWardrobeModal();
    });
  }
  if ($("btn-gset-reset-prog")) {
    $("btn-gset-reset-prog").addEventListener("click", () => {
      const btn = $("btn-gset-reset-prog");
      playSfx("click");
      if (btn.dataset.armed !== "1") {
        btn.dataset.armed = "1";
        btn.textContent = "Точно сбросить?";
        if (gsetResetArmTimer) clearTimeout(gsetResetArmTimer);
        gsetResetArmTimer = setTimeout(() => {
          btn.dataset.armed = "";
          btn.textContent = "Сброс игры";
        }, 4000);
        return;
      }
      closeGameSettingsModal();
      resetAllProgress(false);
    });
  }

  bindGamepad();
  bindTrailHud();
  applyMetaUI();
  const iosGateActive = initIosInstallGate();
  syncRotationPause();

  // Отладочные диплинки (?story=reset|all&touch=1&screen=map|calendar|finale&month=N&s=S&mem=ID&interior=zvezdny_camp|distance_ny|yoshkar_visit|orlyonok_flag|irkutsk_baikal|moscow_trip|yoshkar_home&ix=X&iy=Y)
  (function applyDeepLink() {
    const q = new URLSearchParams(window.location.search);
    if (document.fonts && document.fonts.load) {
      document.fonts.load('16px "MinecraftPixel"').catch(() => {});
    }
    if (q.get("touch") === "1") {
      document.documentElement.classList.add("force-touch");
    }
    const storyParam = q.get("story");
    if (storyParam === "reset") {
      resetAllProgress(true);
    } else if (storyParam === "all") {
      const flList = (window.TrailWorld && window.TrailWorld.storyPoints && (window.TrailWorld.storyPoints.letters || window.TrailWorld.storyPoints.flowers)) || [];
      const flIds = flList.length ? flList.map((f) => f.id) : ["fl-1", "fl-2", "fl-3"];
      const chCount = getChapterCount();
      state.story = {
        prologue: true,
        diaryFound: true,
        orlyonokMeet: true,
        letters: flIds,
        distanceNy: true,
        yoshkarVisit: true,
        orlyonokFlag: true,
        flagGroupDone: true,
        irkutskBaikal: true,
        moscowTrip: true,
        yoshkarHome: true,
        snowAngels: [],
        seenIntro: [
          "zvezdny_camp",
          "distance_ny",
          "yoshkar_visit",
          "orlyonok_flag",
          "irkutsk_baikal",
          "moscow_trip",
          "yoshkar_home",
        ],
      };
      state.trail.opened = new Set(Array.from({ length: chCount }, (_, i) => i));
      state.gymDone = new Set([...CEREMONY_GAMES]);
      window.__flagRaised = true;
      window.__flagCeremonyProgress = 1;
      saveStory();
      saveTrailState();
    }
    if (storyParam === "reset" || storyParam === "all") {
      applyMetaUI();
    }
    if (!iosGateActive) {
      const scr = q.get("screen") || (q.get("interior") ? "map" : null);
      const mStr = q.get("month");
      const sStr = q.get("s");
      const memId = q.get("mem");
      const interiorId = q.get("interior");
      const ixStr = q.get("ix");
      const iyStr = q.get("iy");
      if (mStr != null && mStr !== "") {
        const mi = parseInt(mStr, 10);
        if (Number.isFinite(mi) && mi >= 0 && mi < getChapterCount()) {
          state.currentMonthIdx = mi;
          const mems = (DATA.months[mi] && DATA.months[mi].memories) || [];
          state.cursorDay = mems.length ? mems[0].day : 1;
          if (window.TrailWorld && (!sStr || sStr === "")) {
            const chest = window.TrailWorld.getChestSpot(mi);
            if (chest) state.trail.s = chest.s;
          }
        }
      }
      if (sStr != null && sStr !== "" && window.TrailWorld) {
        const sv = parseFloat(sStr);
        if (Number.isFinite(sv)) state.trail.s = sv;
      }
      if (scr === "map" || scr === "calendar" || scr === "finale") {
        showScreen(scr);
      } else {
        startTitleCanvas();
      }
      const IApiInit = getInteriorsApi();
      if (scr === "map" && interiorId && window.TrailWorld && IApiInit && IApiInit.has(interiorId)) {
        const bSpot = window.TrailWorld.spots.find((sp) => sp.kind === "building" && sp.landmark === interiorId);
        if (bSpot) {
          enterInterior(bSpot, { instant: true, skipIntro: q.get("cine") !== "1" });
          const ix = parseFloat(ixStr);
          const iy = parseFloat(iyStr);
          if (Number.isFinite(ix) || Number.isFinite(iy)) {
            setTimeout(() => {
              if (state.interior && state.interior.landmark === interiorId) {
                // Координаты диплинка заменяют автоматические шаги от двери.
                state.player.path = [];
                state.player.target = null;
                if (Number.isFinite(ix)) state.player.x = ix;
                if (Number.isFinite(iy)) state.player.y = iy;
                updateProximitySpot();
                const canvas = $("map-canvas");
                const room = state.interior.room;
                const vw = canvas ? canvas.width : window.innerWidth;
                const vh = canvas ? canvas.height : window.innerHeight;
                state.camera.x = vw >= room.w ? -(vw - room.w) / 2 : Math.max(0, Math.min(room.w - vw, state.player.x - vw / 2));
                state.camera.y = vh >= room.h ? -(vh - room.h) / 2 : Math.max(0, Math.min(room.h - vh, state.player.y - vh / 2));
              }
            }, 260);
          }
        }
      }
      if (memId) {
        for (let mi = 0; mi < DATA.months.length; mi++) {
          const list = DATA.months[mi].memories || [];
          const found = list.find((m) => m.id === memId);
          if (found) {
            const dayList = list.filter((m) => m.day === found.day);
            const idx = Math.max(0, dayList.findIndex((m) => m.id === memId));
            if (scr !== "calendar" || state.currentMonthIdx !== mi) {
              state.currentMonthIdx = mi;
              state.cursorDay = found.day;
              showScreen("calendar");
            }
            setTimeout(() => openMemoryList(mi, dayList, idx), 60);
            break;
          }
        }
      }
    }
    window.__mdState = () => ({
      iosInstallGate: isIosInstallRequired(),
      px: state.player.x,
      py: state.player.y,
      dir: state.player.dir,
      frame: state.player.frame,
      screen: state.screen,
      interior: state.interior ? state.interior.landmark : null,
      driving: state.trailCar.driving,
      dir8: state.trailCar.dir8,
      carAngle: state.trailCar.angle || 0,
      carSpeed: Math.hypot(state.trailCar.vx || 0, state.trailCar.vy || 0),
      drifting: Boolean(state.trailCar.drifting),
      driftAmount: state.trailCar.driftAmount || 0,
      slipAngle: state.trailCar.slipAngle || 0,
      tireTracks: (state.tireTracks || []).length,
      tireSurfaces: [...new Set((state.tireTracks || []).map((t) => t.surf))],
      debug: Boolean(state.debugCollisions),
      openedChapters: [...state.trail.opened],
      diaryFound: Boolean(state.story.diaryFound),
      snowAngels: Array.isArray(state.story.snowAngels) ? state.story.snowAngels.length : 0,
      worldPose: state.worldPose ? state.worldPose.kind : null,
      camZoom: Number((state.camZoom && state.camZoom.cur) || 1),
      viewW: state.lastViewW || 0,
      viewH: state.lastViewH || 0,
      artScale: pickPixelScale(
        window.innerHeight,
        state.interior && state.interior.room ? state.interior.room.h : (window.TrailWorld ? window.TrailWorld.H : WORLD.h)
      ),
      diaryMobileOpen: Boolean($("trail-chapters-panel") && $("trail-chapters-panel").classList.contains("is-diary-open")),
      cinematicActive: Boolean(state.cinematic || state.storyCutscene),
      hasWalkTarget: Boolean((state.trail && state.trail.targetX !== null) || (state.player && (state.player.target !== null || (state.player.path && state.player.path.length > 0)))),
      npcCount: (window.TrailWorld && window.TrailWorld.getNpcCount) ? window.TrailWorld.getNpcCount() : 0,
      interiorNpcCount: (state.interior && window.PixelInteriors && window.PixelInteriors.getRoomNpcCount)
        ? window.PixelInteriors.getRoomNpcCount(state.interior.landmark)
        : 0,
      skipCinematic,
      triggerGymIntro: () => {
        if (state.interior && state.interior.room) {
          startInteriorIntroCinematic(state.interior.landmark, state.interior.room);
        }
      },
      sparks: state.mapSparks.length,
      near: state.nearSpot ? state.nearSpot.id : null,
      district: window.TrailWorld && window.TrailWorld.districtAt ? window.TrailWorld.districtAt(state.player.x, state.player.y).name : "",
      season: window.TrailWorld ? window.TrailWorld.seasonAt(state.player.x, state.player.y) : "",
      setDebug: (v) => { state.debugCollisions = Boolean(v); },
      boardCarInstant: (x, y, ang, raw) => {
        const car = ensureTrailCar();
        state.actionCutscene = null;
        const a0 = typeof ang === "number" ? ang : 0;
        if (typeof x === "number" && typeof y === "number") {
          const safe = raw ? { x, y } : pickSafeCarParkSpot(x, y, a0);
          if (!safe) throw new Error("No free space for the car");
          state.player.x = safe.x;
          state.player.y = safe.y;
          state.trail.x = safe.x;
          state.trail.y = safe.y;
          car.x = safe.x;
          car.y = safe.y;
        }
        car.angle = a0;
        car.dir8 = angleToDir8(car.angle);
        car.vx = 0;
        car.vy = 0;
        car.driftHold = 0;
        car.driftAmount = 0;
        car.drifting = false;
        car.slipAngle = 0;
        car.driving = true;
        car.lastRearL = null;
        car.lastRearR = null;
        updateTrailNextButton();
        updateQuestPill();
      },
      stepTrail: (dt) => updateTrailWalker(dt),
      dialogueOpen: () => Boolean(state.dialogueSeq),
      flagRaised: Boolean(window.__flagRaised),
      flagProgress: Number(window.__flagCeremonyProgress || 0),
      startTestDialogue: () => {
        playDialogueSeq([
          { who: "sergey", text: "Тестовая реплика 1", expr: "happy" },
          { who: "taya", text: "Тестовая реплика 2", expr: "love" },
        ]);
      },
      toggleCar: toggleTrailCar,
      finishDialogueSeq,
      say: (txt) => setSpeech(String(txt || ""), 4, "sergey", "happy"),
      setVoiceDuck: (on) => {
        state.voicePlaying = Boolean(on);
        updateMapNatureAmbience();
      },
      enterInteriorById: (landmarkId) => {
        if (!window.TrailWorld) return false;
        const bSpot = window.TrailWorld.spots.find((sp) => sp.kind === "building" && sp.landmark === landmarkId);
        if (!bSpot) return false;
        return enterInterior(bSpot, { instant: true, skipIntro: true });
      },
      teleportInterior: (x, y) => {
        state.player.x = x;
        state.player.y = y;
        state.player.target = null;
        state.player.path = [];
      },
      teleport: (x, y) => {
        state.actionCutscene = null;
        state.player.x = x;
        state.player.y = y;
        state.trail.x = x;
        state.trail.y = y;
        if (state.trailCar.driving) {
          state.trailCar.x = x;
          state.trailCar.y = y;
          state.trailCar.lastRearL = null;
          state.trailCar.lastRearR = null;
        }
        state.trail.targetX = null;
        state.trail.targetY = null;
        syncPlayerToTrail();
        renderTrailChaptersUI(true);
        updateQuestPill();
      },
    });
    document.body.classList.remove("app-loading");
    if ($("boot-watchdog-box")) $("boot-watchdog-box").classList.add("hidden");
    window.__mdBootReady = true;
  })();
})();
