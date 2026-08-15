// KAIROS — Grounding. Второй проход LLM: референс-классы / базовые ставки для сил, где есть данные.
// ЧЕСТНО: это знание модели о ТИПИЧНЫХ отраслевых данных (не live-веб) — так и помечаем.
// Заземлённая сила: grounded:true + refClass (короткий референс-класс с числом) + скорректированный диапазон.

import { getConfig, chatJSON } from "./extractor.js";

const SYSTEM = `Ты — аналитик-заземлитель KAIROS. Тебе дают решение и силы (неопределённости, 0..1). Для КАЖДОЙ силы реши: есть ли по ней ТИПОВЫЕ ДАННЫЕ / базовые ставки / референс-класс — по ЛЮБОЙ сфере (бизнес, карьера, здоровье, отношения, финансы, переговоры)?

Если ДА:
- refClass: короткий референс-класс с числом (напр. «медиана seed-runway ~12–18 мес», «отток SaaS 3–7%/мес», «оффер после финального интервью ~60–80%», «смена работы даёт +10–20% к доходу», «база успеха переезда ради партнёра ниже ожидаемой»);
- min,max: диапазон 0..1, скорректированный под этот референс-класс (нормируй ставку в 0..1 осмысленно, оставь реалистичную неопределённость);
- grounded:true.
Если по силе данных по сути НЕТ (чисто ситуативная догадка) → grounded:false, refClass:"".

НЕ выдумывай точные цифры и источники, если их нет. Лучше честно grounded:false, чем ложная «база».

Верни ТОЛЬКО валидный JSON, без пояснений (id — точно как во входе):
{"forces":[{"id":"...","grounded":true,"min":0.4,"max":0.7,"refClass":"..."}]}`;

function extractJSON(text) {
  const a = text.indexOf("{"), b = text.lastIndexOf("}");
  if (a < 0 || b < 0) throw new Error("Grounding не вернул JSON");
  return JSON.parse(text.slice(a, b + 1));
}
const c01 = (x, d) => { const n = +x; return Math.max(0, Math.min(1, isNaN(n) ? d : n)); };

// заземляет силы игры НА МЕСТЕ (мутирует game.forces), возвращает game; game.groundedCount = сколько заземлено
export async function groundForces(game, cfg = getConfig()) {
  if (!cfg.apiKey) throw new Error("Нет API-ключа");
  const brief = `Решение: ${game.decision}
Силы: ${JSON.stringify(game.forces.map((f) => ({ id: f.id, label: f.label, kind: f.kind, min: f.min, max: f.max })))}`;

  const { text } = await chatJSON([
    { role: "system", content: SYSTEM },
    { role: "user", content: brief },
  ], cfg, 0.3);
  const parsed = extractJSON(text);

  const byId = {};
  for (const g of (parsed.forces || [])) if (g && g.id) byId[g.id] = g;
  let n = 0;
  game.forces = game.forces.map((f) => {
    const g = byId[f.id];
    if (g && g.grounded === true && g.refClass) {
      n++;
      let mn = c01(g.min, f.min), mx = c01(g.max, f.max);
      if (mn > mx) { const t = mn; mn = mx; mx = t; }
      return { ...f, grounded: true, refClass: String(g.refClass).slice(0, 120), min: mn, max: mx };
    }
    return { ...f, grounded: false, refClass: "" };
  });
  game.groundedCount = n;
  return game;
}
