// KAIROS — Self-Red-Team (AEGIS). ИИ ЧЕСТНО атакует собственную рекомендацию.
// Тот же OpenAI-совместимый эндпоинт, что и extractor (Qwen / OpenRouter / любой compatible).

import { getConfig, chatJSON } from "./extractor.js";

const SYSTEM = `Ты — AEGIS, красная команда ВНУТРИ KAIROS. Тебе дают стратегическое решение фаундера, ход, который KAIROS рекомендовал, и модель игры. Твоя работа — не защищать рекомендацию, а ЧЕСТНО её ломать: найти сильнейшую причину, по которой этот ход может оказаться ошибкой.

Требования:
- Конкретика, без воды и общих слов. Опирайся на силы/оппонента из модели игры.
- Атакуй именно РЕКОМЕНДОВАННЫЙ ход, а не абстракцию.
- signal — ровно один ранний наблюдаемый сигнал (метрика/событие), который ПЕРВЫМ покажет, что реальность пошла по плохой ветке.

Верни ТОЛЬКО валидный JSON, без пояснений:
{"attack":"сильнейший довод, почему рекомендованный ход может быть неверным (1–2 предложения)","scenario":"конкретный правдоподобный сценарий, в котором ход ВЗРЫВАЕТСЯ — что именно идёт не так и к чему приводит (1–2 предложения)","signal":"один ранний наблюдаемый сигнал плохой ветки (коротко)","severity":"low|medium|high — насколько серьёзна уязвимость"}`;

function extractJSON(text) {
  const a = text.indexOf("{"), b = text.lastIndexOf("}");
  if (a < 0 || b < 0) throw new Error("AEGIS не вернул JSON");
  return JSON.parse(text.slice(a, b + 1));
}

// game — собранная игра; rec — лучший ход из recommend()[0] {label,mean,winRate,...}
export async function redTeam(game, rec, cfg = getConfig()) {
  if (!cfg.apiKey) throw new Error("Нет API-ключа");
  const brief = `Решение: ${game.decision}
KAIROS рекомендует ход: «${rec.label}» — ожидаемо ${(rec.expected * 100).toFixed(0)}%, но при ОПТИМАЛЬНОМ ответе конкурента («${rec.worst?.label}») падает до ${(rec.worst?.mean * 100).toFixed(0)}%; шанс гибели ${(rec.dieRate * 100).toFixed(0)}%.
Дерево ходов (твой ход → ответы конкурента → исход) и силы (JSON): ${JSON.stringify({ moves: game.moves, forces: game.forces })}`;

  const { text } = await chatJSON([
    { role: "system", content: SYSTEM },
    { role: "user", content: brief },
  ], cfg, 0.6);
  const r = extractJSON(text);
  return {
    attack: r.attack || "—",
    scenario: r.scenario || "—",
    signal: r.signal || "—",
    severity: ["low", "medium", "high"].includes(r.severity) ? r.severity : "medium",
  };
}
