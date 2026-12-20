# Полная передача проекта «Серёжа и Тая — Наша история любви»

> **Актуальность документа**: **v91** (полная кастомная сборка истории **Серёжи и Таи**).
> Этот файл — **главный источник истины** по архитектуре, контенту, спрайтам, открытому миру, интерьерам, мини-игре «Знаменная группа», эпилогу на Lamborghini и инженерным инвариантам проекта.

---

## 1. Общая сводка

- **Что это**: 16-битная пиксель-арт игра в открытом мире в стиле **Stardew Valley** — персональный подарок от **Серёжи** для **Таи** с хроникой их настоящей истории любви: от знакомства **1 ноября 2024 года** в ВДЦ «Орлёнок» (д/л «Звёздный»), через год на расстоянии между Йошкар-Олой и Иркутском (4 000 км и +5 часов разницы), предновогоднюю ночь **30 декабря 2025 года**, приезд Таи в Йошкар-Олу, возвращение вдвоём в «Орлёнок» **20 апреля** и исполнение общей мечты о **Знаменной группе**, поездку к Тае в Иркутск и на **озеро Байкал (скала Шаманка, 12 июня)**, путешествие по летней **Москве** и возвращение вместе в Йошкар-Олу — до поездки вдвоём на **Lamborghini Huracán** в закат.
- **Кто играет**: главная аудитория — **Тая** (интерфейс, Дневник истории, диалоги и финальное письмо обращены к ней тепло и лично).
- **Версия кэш-бастинга**: **`?v=91`** на всех **11** локальных тегах в `index.html` (`manifest.json?v=91`, `styles.css?v=91`, `9` тегов `<script>`) и в динамическом загрузчике `ensureEpilogueLoaded` (`epilogue.js?v=91`) в `app.js`.
- **Ключи `localStorage`**: выделенное пространство `st2026_*` (`st2026_viewed_v1`, `st2026_month_v1`, `st2026_draft_v1`, `st2026_ach_v1`, `st2026_trail_v1`, `st2026_story_v1`, `st2026_audio_settings_v1`, `st2026_mute_v1`).
- **Целевые платформы**:
  - **Десктоп (Chrome / Edge / LibreWolf 159 с `RFP=true`, `DrawTargetWebgl`)**: `1920×1080`, `2560×1440`, зум `100%–110%`.
  - **Мобильный iPhone Safari Landscape и PWA** (`manifest.json`, `display: "standalone"`, `orientation: "landscape"`): `844×390`, `844×285`, `667×375`, `667×270`, с экраном `#rotate-overlay` в портретной ориентации и `#ios-install-gate` для установки на экран «Домой».

---

## 2. Жёсткие инженерные инварианты (НЕ ЛОМАТЬ!)

1. **Стек**: только чистый **Vanilla JS**, **HTML5 Canvas 2D**, **CSS** и **Web Audio API**. Никаких сборщиков, фреймворков и внешних CDN-зависимостей в рантайме.
2. **Единая версия `?v=N`**: при любом изменении `.js` / `.css` синхронно обновлять `?v=N` на всех 11 ссылках в `index.html` и в `ensureEpilogueLoaded` в `app.js` (сейчас `?v=91`).
3. **Совместимость с LibreWolf (`privacy.resistFingerprinting = true`, `DrawTargetWebgl`)**:
   - **`0` вызовов `getImageData()` и `0` вызовов `toDataURL()`** во всём JS-коде. Вся обработка спрайтов выполняется в JS-памяти по декодированным RLE-массивам (`Uint8ClampedArray` -> `createImageData` -> `putImageData`).
   - **Прямой рендеринг** открытого мира, интерьеров и стартового экрана напрямую в видимые `<canvas id="map-canvas">` и `<canvas id="title-canvas">` (без промежуточных off-DOM буферов экрана).
4. **Пиксельный шрифт, `CrispText` и `0` эмодзи**:
   - Единственный локальный шрифт `fonts/minecraft.ttf` (`MinecraftPixel`, `font-weight: 400`).
   - **`0` эмодзи** во всём HTML, CSS, JS и `data.js` — только пиксельные PNG-иконки из `media/sprites/ui/`.
   - **`0` вызовов `fillText`** в запечённых буферах `trail.js`, `interiors.js`, `minigames.js`. Все кириллические таблички и плашки рисуются 1:1 в device pixels через `window.CrispText` на `#map-text-canvas` и `#title-text-canvas`.
5. **Пиксельный масштаб, тени и 3D-архитектура**:
   - `imageSmoothingEnabled = false`, CSS `image-rendering: pixelated; image-rendering: crisp-edges;`, целочисленный базовый масштаб и строгий кламп камеры без чёрных полос.
   - Плавный кинематографический зум (`1.0× -> 1.26×..1.44×`) в сюжетных кат-сценах (`state.cinematic`) и во время ритм-марша Знаменной группы (`GYM_ZOOM_CONFIGS.flag_ceremony`).
   - Единые пиксельные SE-тени (`drawUnifiedShadow` / `drawUnifiedShadowWorld`, `rgba(18, 24, 42, 0.26)`, свет `NW -> SE`, `0 px` зазора), 3D боковые стены и 3D-крыши зданий, коллайдеры деревьев только по стволам (за крону можно свободно заходить).
6. **Органический звук (`0` `createOscillator`, `0%` музыки)**:
   - Многошинный микшер Web Audio API (`masterBus -> DynamicsCompressorNode`, `footstepBus`, `ambienceDuckBus -> treesBus + natureBus`, `dialogueBus`, `sfxBus`).
   - Только настоящие открыто-лицензированные записи в `media/sfx/` и `media/sfx/sfx-data.js`: шаги по 7 поверхностям, ветер листвы, сезонная природа, печать субтитров (`type_click_1..3`), салют, фоли и двигатель Lamborghini. Никаких синтезированных 8-битных осцилляторов (`0` вызовов `createOscillator`).
7. **Управление и подарочный режим**:
   - Передвижение по клику/тапу по `#map-canvas` отключено: ходьба с клавиатуры (WASD / стрелки) и D-pad на телефоне (плюс кнопки Дневника / «Шаг»). Тап по канвасу листает диалоги и бьёт ритм в мини-игре `flag_ceremony`.
   - В `data.js` установлено `showEditorButton: false` — кнопка встроенного редактора скрыта от Таи и открывается только параметром `?edit=1`.

---

## 3. Карта файлов проекта

| Файл | Строк | Размер | Назначение |
| --- | ---: | ---: | --- |
| `index.html` | 631 | 37.4 КБ | Разметка 4 экранов (`title`, `map`, `calendar`, `finale`), `body.app-loading` (`СЕРЁЖА И ТАЯ`), PWA (`manifest.json?v=91`, `#ios-install-gate`), панель звука `#sound-settings-panel`, `#title-canvas` + `#title-text-canvas`, `#map-canvas` + `#map-text-canvas`, сворачиваемый Дневник (`0/7`), D-pad, кинополосы; все 11 локальных ссылок с `?v=91`. |
| `manifest.json` | 31 | 0.8 КБ | PWA-манифест «Серёжа и Тая — Наша история» (`display: "standalone"`, `orientation: "landscape"`, пиксельные иконки `180×180`, `192×192`, `512×512`). |
| `styles.css` | 4 264 | 153.0 КБ | `@font-face MinecraftPixel`, Stardew-интерфейс, адаптив ПК + iPhone Landscape / PWA, защита от автозума iOS, календарь-альбом, модалка воспоминаний, сердце финала и кинополосы. |
| `app.js` | 10 899 | 436.4 КБ | Главный игровой движок: цикл `rAF`, прямой рендер мира/интерьеров/старта, `CrispText`, физика леворульной **Lamborghini Huracán** (`dt <= 1/120 с`, дрифт, OBB-коллизии, LHD-посадка), сюжетные сцены 7 локаций, мини-игра «Знаменная группа» (`startGymLive`..`finishGymLive`), 8-главный календарь с `resolveCalendarMonthYear`, плеер голосовых `.m4a`, модалка 7 реальных мест + альбома, живое сердце из 35 полароидов, загрузчик `epilogue.js?v=91`, `window.__mdState()`. |
| `data.js` | 608 | 32.9 КБ | Контент `window.LOVE_DATA`: `meta` (`СЕРЁЖА` / `ТАЯ`, личное финальное письмо), **8 глав**, **35 реальных фотографий** с `dateLabel`, подписями и стикерами, **8 реальных голосовых** (`ch00-voice.m4a`..`ch07-voice.m4a` с 28-полосными RMS-волнами). |
| `trail.js` | 3 548 | 153.8 КБ | Открытый мир `3840×2560` (`window.TrailWorld`), 7 сюжетных регионов, 24 лениво запекаемых чанка `640×640`, 7 сюжетных зданий (1:1 с `interiors.js`), 3 зимних письма, лавка на Байкале, 8 сундуков глав + полароид-стенды, припаркованная Lamborghini (`CAR_START`), Ворота Финала, уличные NPC, погода и миникарта. |
| `interiors.js` | 2 704 | 116.6 КБ | 7 проходимых 16-bit интерьеров (`window.PixelInteriors` / `window.Interiors`): `zvezdny_camp`, `distance_ny`, `yoshkar_visit`, `orlyonok_flag`, `irkutsk_baikal`, `moscow_trip`, `yoshkar_home`, Y-сортировка `getDepthObjects`, `orlyonok_flag.drawExercise` с живым подъёмом знамени по `window.__flagCeremonyProgress` / `window.__flagRaised`, интерьерные NPC. |
| `minigames.js` | 328 | 10.9 КБ | Бесшовный ритм-виджет «Знаменная группа · ВДЦ Орлёнок» (`window.GymCanvasGames` / `window.Minigames` + заглушка `window.GymMiniGames`): 3-проходная ало-золотая Stardew-дуга (`drawStardewArc`), 5 тактов синхронного марша, 5 золотых звёзд, синхронизация `window.__flagCeremonyProgress` и `window.__flagRaised`. |
| `sprites.js` | 6 169 | 700.7 КБ | Кастомные `32×32` спрайт-листы **Серёжи** и **Таи** (лето, весна/осень, зима и парадная форма Знаменной группы `{ ceremonial: true }`), позы `sit`/`lie` и `snow_angel`, парные эмоции (`hug`, `kiss`, `spin`, `bump`, `hearts`, `slap`), **8-направленная Lamborghini Huracán** (`352×128`, двери-ножницы, LHD салон), 6 базовых листов NPC + 19 HSV-пресетов, единые SE-тени и 3D-декор. |
| `epilogue.js` | 3 930 | 149.5 КБ | Интерактивный 4-сценный эпилог (`window.Epilogue`): 1) **Lamborghini Huracán** (обсидианово-чёрный с золотыми акцентами и V12-пламенем) мчит на закат по побережью с бустом до `286 km/h`; 2–3) прогулка и объятия Серёжи и Таи на закате; 4) прыжок с яхты и золотой финальный баннер «Серёжа и Тая · Всегда вместе». |
| `pixelkit.js` | 923 | 35.3 КБ | Библиотека `16×16` Stardew-тайлов и материалов (`window.PixelKit`). |

### Медиаресурсы

- `media/photos/` (**35** оптимизированных JPEG, распределение по главам `0..7`: `[4, 5, 4, 5, 3, 4, 5, 5]`) + `media/thumbs/` (**35** квадратных превью `360×360`).
- `media/audio/` (**8** реальных голосовых сообщений `.m4a` AAC 44.1 кГц моно 96k: `ch00-voice.m4a`..`ch07-voice.m4a`, поочерёдно 4 от Таи и 4 от Серёжи).
- `media/sfx/` (**50** файлов, включая `sfx-data.js` и `CREDITS.md`).
- `media/sprites/`: `characters/` (42 файла), `npcs/` (6 базовых листов `128×128`), `ui/` (16 PNG-иконок и иконки PWA `icon-192.png`, `icon-512.png`, `apple-touch-icon.png`), `lambo_huracan_8dir.png`.

---

## 4. Сюжет: 8 глав и 7 регионов/интерьеров

### 4.1. 8 глав в `data.js` (`DATA.months[0..7]`)

| # | `id` | Название | Календарь (`calendarYear`/`Month`) | Локация (`landmark`) | Фото | Голосовое |
| -: | --- | --- | --- | --- | -: | --- |
| 0 | `nov_2024_orlyonok` | `1 НОЯБРЯ 2024` | Ноябрь 2024 (`2024, 10`) | ВДЦ «Орлёнок» · д/л «Звёздный» (`zvezdny_camp`) | 4 | `ch00-voice.m4a` (Тая, `0:06`) |
| 1 | `distance_2024_2025` | `2024–2025` | Январь 2025 (`2025, 0`) | Йошкар-Ола ↔ Иркутск · Год на расстоянии (`distance_ny`) | 5 | `ch01-voice.m4a` (Серёжа, `0:23`) |
| 2 | `dec30_2025_together` | `30 ДЕКАБРЯ 2025` | Декабрь 2025 (`2025, 11`) | Предновогодняя ночь · Мы начали встречаться (`distance_ny`) | 4 | `ch02-voice.m4a` (Тая, `0:07`) |
| 3 | `spring_2026_yoshkar` | `ЗИМА–ВЕСНА 2026` | Март 2026 (`2026, 2`) | Тая приехала в Йошкар-Олу · Набережная Брюгге (`yoshkar_visit`) | 5 | `ch03-voice.m4a` (Серёжа, `0:12`) |
| 4 | `apr20_2026_flag` | `20 АПРЕЛЯ 2026` | Апрель 2026 (`2026, 3`) | Снова в «Орлёнке» · Знаменная группа (`orlyonok_flag`) | 3 | `ch04-voice.m4a` (Тая, `0:05`) |
| 5 | `jun12_2026_baikal` | `12 ИЮНЯ 2026` | Июнь 2026 (`2026, 5`) | Иркутск и озеро Байкал · скала Шаманка (`irkutsk_baikal`) | 4 | `ch05-voice.m4a` (Серёжа, `0:27`) |
| 6 | `summer_2026_moscow` | `ЛЕТО 2026` | Июль 2026 (`2026, 6`) | Наше путешествие в Москву (`moscow_trip`) | 5 | `ch06-voice.m4a` (Тая, `0:16`) |
| 7 | `finale_yoshkar_sunset` | `ФИНАЛ` | Август 2026 (`2026, 7`) | Йошкар-Ола · На Lamborghini в закат (`yoshkar_home`) | 5 | `ch07-voice.m4a` (Серёжа, `0:15`) |

Календарь (`renderCalendar` в `app.js`) использует `resolveCalendarMonthYear(month, idx)` для корректной сетки дней 2024–2026 годов, выводит `month.emptyNote`, `mem.dateLabel` в модалке воспоминаний и прогресс `Глава X из 8`.

### 4.2. Открытый мир (`trail.js`, `3840×2560`) и 7 интерьеров (`interiors.js`)

Ключевые мировые точки:
- **Старт**: `START_POS { x: 580, y: 2006 }` (набережная ВДЦ «Орлёнок» · «Звёздный»).
- **Дневник истории**: `DIARY_POS { x: 654, y: 2024 }` (`story-diary`).
- **3 зимних письма на расстоянии**: `fl-1` (`545, 722`), `fl-2` (`890, 730`), `fl-3` (`1195, 718`).
- **Припаркованная Lamborghini Huracán**: `CAR_START { x: 3130, y: 2002 }` (подпись в `makeTrailCarSpot()` — `"LAMBORGHINI HURACAN"` / `"НАША LAMBORGHINI"`).
- **Ворота Финала**: `finale-gate` (`3460, 1968`, `door: 3460, 2026`).

7 зданий мира и соответствующие комнаты `PixelInteriors`:
1. **`zvezdny_camp`** (`960×520`, вход `860, 1946`) — `camp_meet_spot` (`story_spot`, `state.story.orlyonokMeet = true`), `camp_polaroid` (`cafe_treat`), `camp_guitar` (`flavor`), `exit`.
2. **`distance_ny`** (`960×520`, вход `890, 596`) — `ny_confess_spot` (`story_spot`, `state.story.distanceNy = true`), `ny_tree` (`cafe_treat`), `ny_call_desk` (`flavor`), `exit`.
3. **`yoshkar_visit`** (`920×480`, вход `2155, 642`) — `yo_order` (`cafe_order`), `yo_table` (`cafe_sit`, `seatKind: "bruges_table"`, `state.story.yoshkarVisit = true`), `exit`.
4. **`orlyonok_flag`** (`1000×540`, вход `1960, 1888`) — парадные спрайты `{ ceremonial: true }`, `flag_ceremony` (`flag_minigame`, `gameId: "flag_ceremony"`), `flag_sea_view` (`flavor`), `exit`.
5. **`irkutsk_baikal`** (`1000×540`, вход `3155, 586`) — `baikal_cliff_photo` (`story_spot`, `state.story.irkutskBaikal = true`), `baikal_bench` (`cafe_sit`), `baikal_tea` (`cafe_order`), `exit`.
6. **`moscow_trip`** (`960×520`, вход `3175, 1510`) — `moscow_view` (`story_spot`, `state.story.moscowTrip = true`), `moscow_gelato` (`cafe_treat`), `moscow_table` (`cafe_sit`), `exit`.
7. **`yoshkar_home`** (`920×480`, вход `2695, 1920`) — `home_wall` (`flavor`), `home_sofa` (`cafe_sit`), `home_lambo_keys` (`story_spot`, `state.story.yoshkarHome = true`), `exit`.

### 4.3. Мини-игра «Знаменная группа» (`orlyonok_flag` + `minigames.js` + `app.js`)

- В комнате `orlyonok_flag` Серёжа и Тая автоматически отображаются в парадной форме Знаменной группы (`{ ceremonial: true }`: ало-белая лента через плечо, золотой значок «Орлёнка», белые перчатки).
- Интерактивная точка `flag_ceremony` (`kind: "flag_minigame"`, `gameId: "flag_ceremony"`) запускает `startGymLive(spot)`.
- Во время церемонии `drawInteriorScene` вызывает `room.drawExercise(ctx, "flag_ceremony", lift, t)` и рисует ало-золотую Stardew-дугу `drawGymLiveBar` + тег через `CrispText`.
- На каждом точном такте (`hitGymLive` / `updateGymLive`) обновляется `window.__flagCeremonyProgress` (`0..1`), плавно поднимая знамя на центральном флагштоке.
- После 5-го такта `finishGymLive` фиксирует:
  - `window.__flagCeremonyProgress = 1` и `window.__flagRaised = true`,
  - `state.story.orlyonokFlag = true` и `state.story.flagGroupDone = true`,
  - `saveStory()`, достижение `("flag_ceremony", "Знаменная группа «Орлёнка»")`,
  - `advanceChronologyHint(true)`, обновление HUD/Дневника и тёплую реплику Серёжи: `«Знамя «Орлёнка» поднято! Наша мечта сбылась, Тая!»`.

---

## 5. Внешность персонажей и Lamborghini (`sprites.js`, `epilogue.js`)

- **Серёжа (`"sergey"`, обратно-совместимый алиас `isTayaWho = false`)**:
  - Пышные кудрявые русо-каштановые волосы, серо-голубые глаза.
  - Лето: чёрное поло + серебряная пряжка ремня + чёрные брюки + чёрные часы + белые кроссовки.
  - Весна/осень: тёмная/оранжевая ветровка «Орлёнка» + чёрные брюки + белые кроссовки.
  - Зима: чёрный пуховик + тёмный шарф + зимние ботинки.
  - Церемония (`{ ceremonial: true }`): парадная форма Знаменной группы с ало-белой лентой и белыми перчатками.
- **Тая (`"taya"`, `isTayaWho = true`)**:
  - Слегка ниже и стройнее Серёжи, светло-русое каре до плеч, тёплые карие глаза и выразительные ресницы.
  - Лето / весна / осень: объёмный тёмно-синий вязаный свитер + тонкий золотой кулон + 1px край белой футболки + светло-голубые широкие джинсы + песочные замшевые ботинки.
  - Зима: кремово-бежевый зимний пуховик поверх тёмно-синего свитера + светло-голубые джинсы + замшевые ботинки.
  - Церемония (`{ ceremonial: true }`): парадная форма Знаменной группы.
- **Lamborghini Huracán (`drawCar8` в `sprites.js` + `buildLamborghiniSprite` в `epilogue.js`)**:
  - Клиновидный суперкар цвета тёмный обсидиан с золотыми сплиттерами, суппортами и Y-оптикой, леворульный салон (Серёжа за рулём слева, Тая на пассажирском месте справа), поднимающиеся двери-ножницы в кат-сценах посадки и высадки.

---

## 6. Отладка и диплинки (`app.js`)

- `?story=reset` — полный сброс прогресса.
- `?story=all` — открыть все 8 глав, все 7 сюжетных вех и поднять знамя «Орлёнка».
- `?screen=map|calendar|finale` — прямой переход на экран.
- `?month=0..7` — открыть конкретную главу в календаре (или перенести пару к сундуку главы).
- `?interior=zvezdny_camp|distance_ny|yoshkar_visit|orlyonok_flag|irkutsk_baikal|moscow_trip|yoshkar_home&ix=X&iy=Y` — мгновенный вход в нужный интерьер.
- `?debug=1` — визуализация коллайдеров и OBB Lamborghini.
- `?touch=1` — принудительный мобильный режим управления на ПК.
- `?edit=1` — показать кнопку встроенного редактора `data.js`.
- `window.__mdState()` — рантайм-диагностика координат, экрана, интерьера, автомобиля, дрифта, состояния знамени (`flagRaised`, `flagProgress`), открытых глав и хелперов `teleport`, `enterInteriorById`, `boardCarInstant`, `toggleCar`, `skipCinematic`.
