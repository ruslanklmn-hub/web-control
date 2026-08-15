// KAIROS — План действий. Превращает рекомендованный ход в конкретные шаги:
// что сделать в первые 48 часов, вехи на 2 недели, что мониторить, и план Б на каждый поворот.

import { getConfig, chatJSON } from "./extractor.js";

const SYSTEM = `Ты — оперативный планировщик KAIROS. Тебе дают решение человека, выбранный ход и возможные повороты событий (реакции другой стороны). Составь КОНКРЕТНЫЙ план реализации этого хода.

Требования:
- Только выполнимые действия. Никакой воды и общих слов («проанализировать ситуацию», «быть проактивным» — запрещено).
- first48h: 2–4 шага, которые человек может сделать в ближайшие 48 часов. У каждого: do (что именно сделать, с деталями — кому написать, что подготовить, какую цифру посчитать) и why (зачем это двигает решение).
- weeks2: 3–4 вехи на 2–4 недели: when (срок, напр. «к концу 1-й недели») и do (проверяемый результат, а не занятие).
- watch: ОДИН опережающий индикатор: metric (что измерять), threshold (порог, при котором пора менять курс — с числом), cadence (как часто смотреть).
- planB: по одному пункту НА КАЖДЫЙ поворот из списка: trigger (по какому признаку понятно, что случился именно этот поворот) и action (что делать тогда, конкретно).
- prep: 2–4 пункта, что подготовить заранее (деньги, документы, разговоры, навыки).
- Говори на «ты», по-русски, коротко и по делу. Учитывай реальные ограничения из формулировки решения.

Верни ТОЛЬКО валидный JSON, без пояснений:
{"first48h":[{"do":"...","why":"..."}],"weeks2":[{"when":"...","do":"..."}],"watch":{"metric":"...","threshold":"...","cadence":"..."},"planB":[{"trigger":"...","action":"..."}],"prep":["..."]}`;

function extractJSON(text) {
  const a = text.indexOf("{"), b = text.lastIndexOf("}");
  if (a < 0 || b < 0) throw new Error("План не вернулся JSON-ом");
  return JSON.parse(text.slice(a, b + 1));
}
const arr = (x) => (Array.isArray(x) ? x : []);
const str = (x, d = "") => (typeof x === "string" && x.trim() ? x.trim() : d);

// game — игра; mv — результат хода из recommend() (label, expected, worst, branches); extras — {decisive, signal}
export async function makePlan(game, mv, extras = {}, cfg = getConfig()) {
  const turns = (mv.branches || []).map((b) => `«${b.label}» (шанс ${(b.prob * 100).toFixed(0)}%, исход ${(b.mean * 100).toFixed(0)}%)`).join("; ");
  const brief = `Решение: ${game.decision}
Выбранный ход: «${mv.label}» — ожидаемо ${(mv.expected * 100).toFixed(0)}%, при худшем повороте ${(mv.worst?.mean * 100).toFixed(0)}%.
Возможные повороты событий: ${turns}
${extras.decisive ? `Решающий фактор: ${extras.decisive}.` : ""}
${extras.signal ? `Ранний сигнал риска (от красной команды): ${extras.signal}.` : ""}`;

  const { text } = await chatJSON([
    { role: "system", content: SYSTEM },
    { role: "user", content: brief },
  ], cfg, 0.5);

  const p = extractJSON(text);
  return {
    move: mv.label,
    first48h: arr(p.first48h).slice(0, 4).map((s) => ({ do: str(s.do, "—"), why: str(s.why) })),
    weeks2: arr(p.weeks2).slice(0, 5).map((s) => ({ when: str(s.when, "скоро"), do: str(s.do, "—") })),
    watch: {
      metric: str(p.watch?.metric, "—"),
      threshold: str(p.watch?.threshold, ""),
      cadence: str(p.watch?.cadence, ""),
    },
    planB: arr(p.planB).slice(0, 5).map((s) => ({ trigger: str(s.trigger, "—"), action: str(s.action, "—") })),
    prep: arr(p.prep).slice(0, 5).map((s) => str(s)).filter(Boolean),
  };
}
