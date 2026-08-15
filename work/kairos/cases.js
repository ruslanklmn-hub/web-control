// KAIROS — банк калибровки. Исторические стратегические решения с ИЗВЕСТНЫМ исходом.
// Игры смоделированы ex-ante (по информации «на тот момент»), truth.correctId — что подтвердила история.
// Честно: это иллюстративные кейсы; стенд проверяет, что РЕШАЮЩАЯ ЛОГИКА движка приходит к
// исторически-верному ходу при честной модели ситуации — это sanity-check, не доказательство пророчества.

export const CASES = [
  {
    id: "netflix_streaming", title: "Netflix — ставка на стриминг (2007)",
    decision: "DVD-по-почте прибыльна, но широкополосный интернет ускоряется. Вложиться в стриминг сейчас, каннибализируя DVD, — или доить DVD-бизнес?",
    truth: { correctId: "invest_streaming", outcome: "succeeded", note: "Netflix вложился в стриминг, каннибализировал свой DVD и стал лидером. «Доёжка» DVD убила бы компанию при сдвиге рынка." },
    game: {
      forces: [
        { id: "broadband", label: "Рост широкополосного", kind: "market", min: 0.60, max: 0.90, grounded: false },
        { id: "dvd_decline", label: "Спад DVD", kind: "market", min: 0.40, max: 0.80, grounded: false },
        { id: "rival_speed", label: "Скорость конкурентов", kind: "opponent", min: 0.30, max: 0.70, grounded: false },
        { id: "exec_risk", label: "Риск исполнения стриминга", kind: "internal", min: 0.20, max: 0.60, grounded: false },
      ],
      moves: [
        { id: "invest_streaming", label: "Вложиться в стриминг", replies: [
          { id: "rivals_slow", label: "Конкуренты медлят", prob: 0.6, model: { base: 0.55, weights: { broadband: 0.40 }, penalties: { exec_risk: 0.25 }, shockProb: 0.10, shockMult: 0.6 } },
          { id: "rivals_fast", label: "Конкуренты тоже входят", prob: 0.4, model: { base: 0.45, weights: { broadband: 0.35 }, penalties: { rival_speed: 0.30, exec_risk: 0.20 }, shockProb: 0.12, shockMult: 0.6 } } ] },
        { id: "milk_dvd", label: "Доить DVD-бизнес", replies: [
          { id: "disrupted", label: "Стриминг рушит рынок", prob: 0.6, model: { base: 0.42, weights: {}, penalties: { broadband: 0.40, dvd_decline: 0.30 }, shockProb: 0.15, shockMult: 0.5 } },
          { id: "slow_shift", label: "Сдвиг идёт медленно", prob: 0.4, model: { base: 0.52, weights: {}, penalties: { dvd_decline: 0.25 }, shockProb: 0.12, shockMult: 0.7 } } ] },
      ],
    },
  },
  {
    id: "netflix_qwikster", title: "Netflix — разделять бренды? (2011)",
    decision: "Отделить DVD в отдельный бренд «Qwikster» и поднять цену — или сохранить единый Netflix?",
    truth: { correctId: "keep_unified", outcome: "failed_split", note: "Netflix разделил на Qwikster и получил бунт клиентов и обвал; через ~3 недели откатил. Единый бренд был верным ходом." },
    game: {
      forces: [
        { id: "confusion", label: "Путаница клиентов", kind: "internal", min: 0.40, max: 0.85, grounded: false },
        { id: "price_backlash", label: "Реакция на рост цены", kind: "market", min: 0.40, max: 0.80, grounded: false },
        { id: "switching", label: "Лёгкость ухода к другим", kind: "opponent", min: 0.30, max: 0.60, grounded: false },
      ],
      moves: [
        { id: "keep_unified", label: "Сохранить единый бренд", replies: [
          { id: "smooth", label: "Клиенты остаются", prob: 0.7, model: { base: 0.60, weights: {}, penalties: { price_backlash: 0.20 }, shockProb: 0.10, shockMult: 0.7 } },
          { id: "grumble", label: "Ропот из-за цены", prob: 0.3, model: { base: 0.50, weights: {}, penalties: { price_backlash: 0.30 }, shockProb: 0.10, shockMult: 0.7 } } ] },
        { id: "split_brands", label: "Разделить на Qwikster", replies: [
          { id: "revolt", label: "Бунт и обвал", prob: 0.7, model: { base: 0.40, weights: {}, penalties: { confusion: 0.40, switching: 0.25 }, shockProb: 0.15, shockMult: 0.5 } },
          { id: "accepted", label: "Приняли спокойно", prob: 0.3, model: { base: 0.52, weights: {}, penalties: { confusion: 0.20 }, shockProb: 0.12, shockMult: 0.7 } } ] },
      ],
    },
  },
  {
    id: "slack_pivot", title: "Tiny Speck — пивот в Slack (2013)",
    decision: "Игра Glitch не взлетает, runway тает. Пивотнуть внутренний чат-инструмент команды в продукт — или доводить игру?",
    truth: { correctId: "pivot_chat", outcome: "succeeded", note: "Команда пивотнула внутренний чат в Slack — один из быстрейших ростов B2B SaaS. Доведение игры сожгло бы остаток." },
    game: {
      forces: [
        { id: "game_traction", label: "Тяга игры", kind: "internal", min: 0.10, max: 0.40, grounded: false },
        { id: "tool_demand", label: "Спрос на команд-инструменты", kind: "market", min: 0.50, max: 0.85, grounded: false },
        { id: "incumbents", label: "Сила инкумбентов (email/IRC)", kind: "opponent", min: 0.30, max: 0.65, grounded: false },
      ],
      moves: [
        { id: "pivot_chat", label: "Пивот в чат-инструмент", replies: [
          { id: "resonates", label: "Продукт резонирует", prob: 0.6, model: { base: 0.55, weights: { tool_demand: 0.40 }, penalties: { incumbents: 0.15 }, shockProb: 0.10, shockMult: 0.6 } },
          { id: "crowded", label: "Ниша тесная", prob: 0.4, model: { base: 0.45, weights: { tool_demand: 0.30 }, penalties: { incumbents: 0.30 }, shockProb: 0.12, shockMult: 0.6 } } ] },
        { id: "keep_game", label: "Доводить игру Glitch", replies: [
          { id: "flop", label: "Игра не взлетает", prob: 0.8, model: { base: 0.30, weights: { game_traction: 0.30 }, penalties: {}, shockProb: 0.15, shockMult: 0.5 } },
          { id: "miracle", label: "Внезапный успех", prob: 0.2, model: { base: 0.48, weights: { game_traction: 0.35 }, penalties: {}, shockProb: 0.15, shockMult: 0.7 } } ] },
      ],
    },
  },
  {
    id: "blockbuster_netflix", title: "Blockbuster — купить Netflix? (2000)",
    decision: "Netflix предлагает продаться за ~$50M. Купить и уйти в онлайн — или отказаться и доить прокатные точки?",
    truth: { correctId: "acquire", outcome: "failed_decline", note: "Blockbuster отказался; онлайн-сдвиг уничтожил прокатные точки, банкротство 2010. Покупка/переход в онлайн была верной." },
    game: {
      forces: [
        { id: "online_shift", label: "Сдвиг в онлайн", kind: "market", min: 0.50, max: 0.85, grounded: false },
        { id: "store_inertia", label: "Инерция прокатных точек", kind: "internal", min: 0.40, max: 0.75, grounded: false },
        { id: "integration", label: "Риск интеграции", kind: "internal", min: 0.25, max: 0.60, grounded: false },
      ],
      moves: [
        { id: "acquire", label: "Купить Netflix, уйти в онлайн", replies: [
          { id: "synergy", label: "Синергия срабатывает", prob: 0.5, model: { base: 0.55, weights: { online_shift: 0.35 }, penalties: { integration: 0.20 }, shockProb: 0.10, shockMult: 0.6 } },
          { id: "int_pain", label: "Больно интегрировать", prob: 0.5, model: { base: 0.46, weights: { online_shift: 0.30 }, penalties: { integration: 0.30 }, shockProb: 0.12, shockMult: 0.6 } } ] },
        { id: "decline", label: "Отказаться, доить точки", replies: [
          { id: "online_wins", label: "Онлайн побеждает", prob: 0.65, model: { base: 0.40, weights: {}, penalties: { online_shift: 0.40 }, shockProb: 0.15, shockMult: 0.5 } },
          { id: "stores_hold", label: "Точки ещё держатся", prob: 0.35, model: { base: 0.52, weights: { store_inertia: 0.20 }, penalties: {}, shockProb: 0.12, shockMult: 0.7 } } ] },
      ],
    },
  },
  {
    id: "kodak_digital", title: "Kodak — коммерциализировать цифру? (1995)",
    decision: "У Kodak есть цифровая камера, но плёнка — золотая жила. Коммерциализировать цифру (каннибализируя плёнку) — или защищать плёночную маржу?",
    truth: { correctId: "commercialize_digital", outcome: "failed_protect", note: "Kodak придержал цифру ради плёночной маржи; цифра всё равно пришла, банкротство 2012. Верным было вести цифру самим." },
    game: {
      forces: [
        { id: "digital_adopt", label: "Принятие цифры", kind: "market", min: 0.45, max: 0.85, grounded: false },
        { id: "film_margin", label: "Эрозия плёночной маржи", kind: "market", min: 0.35, max: 0.75, grounded: false },
        { id: "cannibal", label: "Каннибализация плёнки", kind: "internal", min: 0.30, max: 0.65, grounded: false },
      ],
      moves: [
        { id: "commercialize_digital", label: "Вести цифру самим", replies: [
          { id: "lead", label: "Захватываем цифру", prob: 0.55, model: { base: 0.55, weights: { digital_adopt: 0.35 }, penalties: { cannibal: 0.25 }, shockProb: 0.10, shockMult: 0.6 } },
          { id: "margin_hit", label: "Маржа проседает раньше", prob: 0.45, model: { base: 0.46, weights: { digital_adopt: 0.30 }, penalties: { cannibal: 0.30 }, shockProb: 0.12, shockMult: 0.6 } } ] },
        { id: "protect_film", label: "Защищать плёнку", replies: [
          { id: "disrupted", label: "Цифра приходит всё равно", prob: 0.65, model: { base: 0.40, weights: {}, penalties: { digital_adopt: 0.40, film_margin: 0.20 }, shockProb: 0.15, shockMult: 0.5 } },
          { id: "slow", label: "Плёнка живёт дольше", prob: 0.35, model: { base: 0.52, weights: {}, penalties: { film_margin: 0.25 }, shockProb: 0.12, shockMult: 0.7 } } ] },
      ],
    },
  },
  {
    id: "airbnb_covid", title: "Airbnb — реакция на COVID (2020)",
    decision: "Путешествия рухнули, деньги горят. Резать расходы и сфокусироваться на ядре (аренда у частников) — или агрессивно расширяться в новые направления?",
    truth: { correctId: "cut_focus", outcome: "succeeded", note: "Airbnb срезал расходы, сфокусировался на ядре, пережил и вышел на IPO в конце 2020. Агрессивная экспансия сожгла бы кэш." },
    game: {
      forces: [
        { id: "travel_collapse", label: "Обвал путешествий", kind: "market", min: 0.55, max: 0.90, grounded: false },
        { id: "cash_runway", label: "Запас кэша", kind: "internal", min: 0.25, max: 0.55, grounded: false },
        { id: "recovery", label: "Скорость восстановления", kind: "market", min: 0.30, max: 0.65, grounded: false },
      ],
      moves: [
        { id: "cut_focus", label: "Резать расходы, фокус на ядре", replies: [
          { id: "rebounds", label: "Спрос отскакивает", prob: 0.6, model: { base: 0.55, weights: { recovery: 0.30 }, penalties: { travel_collapse: 0.15 }, shockProb: 0.10, shockMult: 0.6 } },
          { id: "prolonged", label: "Спад затягивается", prob: 0.4, model: { base: 0.48, weights: {}, penalties: { travel_collapse: 0.20 }, shockProb: 0.12, shockMult: 0.7 } } ] },
        { id: "expand_aggressive", label: "Агрессивно расширяться", replies: [
          { id: "overextend", label: "Перерасход, кэш горит", prob: 0.7, model: { base: 0.38, weights: {}, penalties: { travel_collapse: 0.35, cash_runway: 0.25 }, shockProb: 0.15, shockMult: 0.5 } },
          { id: "lucky", label: "Ставка заходит", prob: 0.3, model: { base: 0.50, weights: { recovery: 0.30 }, penalties: { cash_runway: 0.20 }, shockProb: 0.15, shockMult: 0.6 } } ] },
      ],
    },
  },
];
