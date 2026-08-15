// KAIROS — Game Extractor. LLM превращает текст решения в игру для движка.
// OpenAI-совместимый: работает с Qwen/DashScope, OpenAI, любым compatible endpoint.

const SYSTEM = `Ты — модельер решений KAIROS. По ЛЮБОМУ важному решению человека — бизнес, карьера, отношения, здоровье, крупная покупка, переговоры, переезд, учёба, личная дилемма — собери JSON-«игру» для Монте-Карло-симулятора.

Мысли как стратег: у решающего есть варианты хода; на каждый ход РЕАГИРУЕТ ДРУГАЯ СТОРОНА или разворачиваются ОБСТОЯТЕЛЬСТВА (другая сторона — человек, партнёр, работодатель, организация, рынок, конкурент — либо просто случай/жизнь); плюс действуют неопределённые силы.

Правила:
- moves: 2–4 КОНКРЕТНЫХ варианта, что решающий может сделать СЕЙЧАС.
- forces: 3–5 неопределённых сил. Каждая: 0..1, реалистичный диапазон {min,max}, короткий label, grounded:false, и kind:
    "opponent" — рычаг ДРУГОЙ СТОРОНЫ (как поведёт себя человек/организация/рынок/конкурент: жёсткость, скорость, готовность идти навстречу);
    "market" — внешние обстоятельства (среда, тренды, сроки, макро, удача);
    "internal" — твой ресурс/риск (деньги, силы, навыки, здоровье, выдержка).
  Минимум ОДНА сила должна быть kind:"opponent".
- Для КАЖДОГО хода — 2–3 РАЗНЫХ ответа/поворота (replies): как отреагирует другая сторона ИЛИ как повернутся обстоятельства именно на этот ход. У каждого:
    label: короткая реакция/поворот («идёт навстречу», «отказывает жёстко», «тянет время», «везёт», «сопротивляется»);
    prob: вероятность этого поворота (сумма prob по ходу ≈ 1);
    model — линейная модель исхода ЛИСТА (твой ход + этот поворот), успех 0..1:
      base (0..1); weights {forceId: вес} — силы, что ПОМОГАЮТ; penalties {forceId: вес} — что ВРЕДИТ (в т.ч. сопротивление другой стороны); shockProb, shockMult — шанс и множитель шока.
- КЛЮЧЕВОЕ: повороты должны РЕАЛЬНО различаться по исходу — плохой (жёсткий отказ / сопротивление / неудача) заметно ХУЖЕ, добрый (поддержка / принятие / везение) — ЛУЧШЕ. Это и делает игру ДЕРЕВОМ.
- Держи типичный исход листа в 0..1: примерно base + Σweights·0.6 − Σpenalties·0.6 ∈ [0,1]. Веса обычно 0.15..0.55.

Верни ТОЛЬКО валидный JSON строго по схеме, без пояснений:
{"decision":"...","forces":[{"id":"snake_case","label":"...","kind":"opponent","min":0.3,"max":0.9,"grounded":false}],"moves":[{"id":"snake_case","label":"...","replies":[{"id":"snake_case","label":"реакция/поворот","prob":0.5,"model":{"base":0.4,"weights":{"forceId":0.4},"penalties":{"forceId":0.3},"shockProb":0.15,"shockMult":0.6}}]}]}`;

export function getConfig() {
  return {
    baseURL: localStorage.getItem("kairos_base") || "https://openrouter.ai/api/v1",
    apiKey:  localStorage.getItem("kairos_key")  || "",
    model:   localStorage.getItem("kairos_model")|| "nvidia/nemotron-3-ultra-550b-a55b:free",
  };
}
export function saveConfig({ baseURL, apiKey, model }) {
  if (baseURL != null) localStorage.setItem("kairos_base", baseURL);
  if (apiKey  != null) localStorage.setItem("kairos_key", apiKey);
  if (model   != null) localStorage.setItem("kairos_model", model);
}
export const hasKey = () => !!getConfig().apiKey;

function extractJSON(text) {
  const a = text.indexOf("{"), b = text.lastIndexOf("}");
  if (a < 0 || b < 0) throw new Error("LLM не вернул JSON");
  return JSON.parse(text.slice(a, b + 1));
}

// нормализация: гарантируем структуру, которую переварит движок (экспорт — для тестов)
export function normalize(g, decision) {
  if (!g.moves?.length || !g.forces?.length) throw new Error("Игра без ходов/сил");
  const forceIds = new Set(g.forces.map((f) => f.id));
  g.decision = g.decision || decision;
  g.forces = g.forces.map((f) => ({
    id: f.id, label: f.label || f.id,
    kind: ["opponent", "market", "internal"].includes(f.kind) ? f.kind : "market",
    min: Math.max(0, Math.min(1, +f.min ?? 0.3)), max: Math.max(0, Math.min(1, +f.max ?? 0.9)),
    grounded: false,
  }));
  const clampMap = (obj) => {
    const out = {};
    for (const k in (obj || {})) if (forceIds.has(k)) out[k] = Math.max(0, Math.min(1, +obj[k]));
    return out;
  };
  const c01 = (x, d) => { const n = +x; return Math.max(0, Math.min(1, isNaN(n) ? d : n)); };
  const mkModel = (mm) => ({
    base: c01(mm?.base, 0.4),
    weights: clampMap(mm?.weights),
    penalties: clampMap(mm?.penalties),
    shockProb: c01(mm?.shockProb, 0.12),
    shockMult: c01(mm?.shockMult, 0.6),
  });
  g.moves = g.moves.map((m, i) => {
    const raw = (Array.isArray(m.replies) && m.replies.length)
      ? m.replies
      : [{ id: "na", label: "—", prob: 1, model: m.model }];   // фолбэк: старая схема без ответов
    const replies = raw.map((r, j) => ({
      id: r.id || `reply_${j}`, label: r.label || `Ответ ${j + 1}`,
      prob: Math.max(0, (() => { const n = +r.prob; return isNaN(n) ? 0.5 : n; })()),
      model: mkModel(r.model),
    }));
    const tot = replies.reduce((s, r) => s + r.prob, 0) || 1;
    replies.forEach((r) => (r.prob = +(r.prob / tot).toFixed(3)));
    return { id: m.id || `move_${i}`, label: m.label || m.id || `Ход ${i + 1}`, replies };
  });
  return g;
}

// запасные БЕСПЛАТНЫЕ модели: если выбранная снята с фри (404), KAIROS пробует их по очереди
const FREE_FALLBACKS = [
  "nvidia/nemotron-3-ultra-550b-a55b:free",
  "google/gemini-3.5-flash-lite",
  "poolside/laguna-s-2.1:free",
];

// централизованный вызов LLM с авто-фолбэком по моделям. Возвращает {text, model}.
export async function chatJSON(messages, cfg = getConfig(), temperature = 0.4) {
  if (!cfg.apiKey) throw new Error("Нет API-ключа");
  const seen = new Set();
  const models = [cfg.model, ...FREE_FALLBACKS].filter((m) => m && !seen.has(m) && seen.add(m));
  let lastErr = "Нет доступных моделей";
  for (const model of models) {
    let res;
    try {
      res = await fetch(`${cfg.baseURL}/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${cfg.apiKey}`,
          "HTTP-Referer": location.origin, "X-Title": "KAIROS" },
        body: JSON.stringify({ model, temperature, messages }),
      });
    } catch (e) { lastErr = "Сеть: " + e.message; continue; }
    if (res.ok) {
      const text = (await res.json()).choices?.[0]?.message?.content || "";
      if (text) return { text, model };
      lastErr = "Пустой ответ модели"; continue;
    }
    lastErr = `LLM ${res.status}: ${(await res.text()).slice(0, 160)}`;
    if (res.status === 401 || res.status === 403) throw new Error(lastErr); // проблема ключа — дальше бессмысленно
    // иначе (404 «снята с фри» / 429 лимит / 5xx) — пробуем следующую модель
  }
  throw new Error(lastErr);
}

// главный вызов: текст решения → игра
export async function extractGame(decision, cfg = getConfig()) {
  const { text } = await chatJSON([
    { role: "system", content: SYSTEM },
    { role: "user", content: `Решение: ${decision}` },
  ], cfg, 0.4);
  return normalize(extractJSON(text), decision);
}
