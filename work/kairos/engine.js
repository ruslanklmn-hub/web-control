// KAIROS — движок решений v2: НАСТОЯЩЕЕ 2-плайное дерево (не линейная модель).
//   твой ход → ответы оппонента (ветки с вероятностями) → Монте-Карло-исход на листе.
// Лист оценивается линейной моделью: base + Σ weights·force − Σ penalties·force, ± шок (0..1).
// Оппонент выбирает ответ по ПОЛИТИКЕ (рациональный / агрессивный / пассивный) — это и есть «игра».

export const MOCK_GAME = {
  decision: "Три оператора вручную обрабатывают заявки и документы. Поток растёт. Нанимать четвёртого, автоматизировать обработку или оставить как есть?",
  forces: [
    { id: "flowGrowth",  label: "Рост потока заявок",        kind: "market",   min: 0.45, max: 0.85, grounded: false },
    { id: "clientPatience", label: "Терпение клиентов к задержкам", kind: "opponent", min: 0.20, max: 0.60, grounded: false },
    { id: "teamReady",   label: "Готовность команды к новому", kind: "internal", min: 0.35, max: 0.75, grounded: false },
    { id: "hireRisk",    label: "Риск найма (поиск, ввод, текучка)", kind: "internal", min: 0.35, max: 0.75, grounded: false },
  ],
  moves: [
    { id: "automate", label: "Автоматизировать обработку", replies: [
      { id: "works",  label: "Рутина снимается, люди на сложном", prob: 0.6,
        model: { base: 0.60, weights: { flowGrowth: 0.35, teamReady: 0.20 }, penalties: {}, shockProb: 0.10, shockMult: 0.7 } },
      { id: "resist", label: "Команда сопротивляется, внедрение буксует", prob: 0.4,
        model: { base: 0.44, weights: { flowGrowth: 0.20 }, penalties: { teamReady: 0.30 }, shockProb: 0.12, shockMult: 0.6 } },
    ] },
    { id: "hire", label: "Нанять четвёртого оператора", replies: [
      { id: "ok",     label: "Нашли и ввели быстро", prob: 0.45,
        model: { base: 0.50, weights: {}, penalties: { hireRisk: 0.25, flowGrowth: 0.15 }, shockProb: 0.10, shockMult: 0.7 } },
      { id: "churn",  label: "Долгий поиск или текучка — снова дыра", prob: 0.55,
        model: { base: 0.38, weights: {}, penalties: { hireRisk: 0.40, flowGrowth: 0.20 }, shockProb: 0.15, shockMult: 0.6 } },
    ] },
    { id: "keep", label: "Оставить как есть", replies: [
      { id: "holds",  label: "Пока справляются", prob: 0.4,
        model: { base: 0.46, weights: {}, penalties: { flowGrowth: 0.30 }, shockProb: 0.10, shockMult: 0.7 } },
      { id: "burn",   label: "Сроки поплыли, клиенты уходят", prob: 0.6,
        model: { base: 0.34, weights: {}, penalties: { flowGrowth: 0.35, clientPatience: 0.30 }, shockProb: 0.15, shockMult: 0.5 } },
    ] },
  ],
};

const rnd = (a, b) => a + Math.random() * (b - a);
const clamp01 = (x) => Math.max(0, Math.min(1, x));

// один прогон листа (твой ход + конкретный ответ оппонента) при сэмпле сил → исход 0..1
export function rolloutLeaf(model, F) {
  const m = model || {};
  let s = m.base ?? 0.5;
  for (const id in (m.weights || {}))   s += m.weights[id]   * (F[id] ?? 0);
  for (const id in (m.penalties || {})) s -= m.penalties[id] * (F[id] ?? 0);
  if (Math.random() < (m.shockProb || 0)) s *= (m.shockMult ?? 1);
  return clamp01(s);
}

function sampleForces(game) {
  const F = {};
  for (const f of game.forces) F[f.id] = rnd(f.min, f.max);
  return F;
}

function stats(sorted) {
  const N = sorted.length;
  const mean = sorted.reduce((s, x) => s + x, 0) / N;
  const q = (p) => sorted[Math.min(N - 1, Math.floor(p * N))];
  const rate = (pred) => sorted.filter(pred).length / N;
  return {
    mean: +mean.toFixed(3), p10: +q(0.1).toFixed(3), p50: +q(0.5).toFixed(3), p90: +q(0.9).toFixed(3),
    winRate: +rate((s) => s > 0.4).toFixed(3), dieRate: +rate((s) => s < 0.2).toFixed(3),
  };
}

// распределение исхода ОДНОЙ ветки (твой ход + ответ оппонента)
export function evaluateBranch(game, reply, N = 1500) {
  const scores = new Array(N);
  for (let i = 0; i < N; i++) scores[i] = rolloutLeaf(reply.model, sampleForces(game));
  scores.sort((a, b) => a - b);
  return { replyId: reply.id, label: reply.label, prob: reply.prob ?? 0, ...stats(scores) };
}

// оценка ТВОЕГО хода с учётом ответов оппонента.
// policy: 'expected' (оппонент по вероятностям) | 'adversarial' (бьёт оптимально по тебе) | 'favorable' (пассивен)
export function evaluateMove(game, move, N = 2000, policy = "expected") {
  const replies = (move.replies && move.replies.length)
    ? move.replies
    : [{ id: "na", label: "—", prob: 1, model: move.model || { base: 0.4 } }];
  const per = Math.max(400, Math.floor(N / replies.length));
  const branches = replies.map((r) => evaluateBranch(game, r, per));
  const tot = branches.reduce((s, b) => s + (b.prob || 0), 0) || 1;
  branches.forEach((b) => (b.pw = (b.prob || 0) / tot));

  const worst = branches.reduce((m, b) => (b.mean < m.mean ? b : m), branches[0]);
  const best  = branches.reduce((m, b) => (b.mean > m.mean ? b : m), branches[0]);
  const expected = branches.reduce((s, b) => s + b.pw * b.mean, 0);

  // распределение хода под политикой оппонента
  const byId = Object.fromEntries(replies.map((r) => [r.id, r]));
  const pick = () => {
    if (policy === "adversarial") return byId[worst.replyId];
    if (policy === "favorable")   return byId[best.replyId];
    let x = Math.random(), acc = 0;                     // expected: сэмпл ответа по вероятности
    for (const b of branches) { acc += b.pw; if (x <= acc) return byId[b.replyId]; }
    return replies[replies.length - 1];
  };
  const scores = new Array(N);
  for (let i = 0; i < N; i++) scores[i] = rolloutLeaf(pick().model, sampleForces(game));
  scores.sort((a, b) => a - b);
  const st = stats(scores);

  const value = policy === "adversarial" ? worst.mean : policy === "favorable" ? best.mean : expected;
  return {
    moveId: move.id, label: move.label,
    value: +value.toFixed(3), expected: +expected.toFixed(3),
    worst: { replyId: worst.replyId, label: worst.label, mean: worst.mean },
    best:  { replyId: best.replyId,  label: best.label,  mean: best.mean },
    p10: st.p10, p50: st.p50, p90: st.p90, winRate: st.winRate, dieRate: st.dieRate,
    branches,
  };
}

// рекомендация: ходы по ценности под политикой (лучший первый)
export function recommend(game, N = 2000, policy = "expected") {
  return game.moves.map((m) => evaluateMove(game, m, N, policy)).sort((a, b) => b.value - a.value);
}

// спектр оппонентов: тот же ход против РАЗНЫХ политик ответа конкурента → робастность
const ARCHETYPES = [
  { id: "expected",    label: "Как вероятнее (по шансам)",      policy: "expected" },
  { id: "adversarial", label: "Худший поворот (против тебя)",   policy: "adversarial" },
  { id: "favorable",   label: "Лучший поворот (в твою пользу)", policy: "favorable" },
];

export function opponentSpectrum(game, N = 1500) {
  const baseBest = recommend(game, N, "expected")[0];
  const rows = ARCHETYPES.map((a) => {
    const r = recommend(game, N, a.policy);
    const best = r[0];
    const rec = r.find((x) => x.moveId === baseBest.moveId) || { value: 0 };
    return {
      id: a.id, label: a.label,
      bestMoveId: best.moveId, bestLabel: best.label, bestVal: best.value,
      recVal: rec.value, stillBest: best.moveId === baseBest.moveId,
    };
  });
  return {
    baseBestId: baseBest.moveId, baseBestLabel: baseBest.label,
    rows, robust: rows.filter((x) => x.stillBest).length, total: ARCHETYPES.length,
  };
}

// решающий фактор: какая сила, при пиннинге low↔high, сильнее всего меняет РАЗРЫВ двух лучших ходов
export function decisiveFactor(game) {
  const gap = (g) => { const r = recommend(g, 900, "expected"); return (r[0]?.value ?? 0) - (r[1]?.value ?? 0); };
  const baseGap = gap(game);
  let best = null;
  for (const f of game.forces) {
    const g = JSON.parse(JSON.stringify(game));
    const gf = g.forces.find((x) => x.id === f.id);
    gf.min = gf.max = f.min; const lo = gap(g);
    gf.min = gf.max = f.max; const hi = gap(g);
    const swing = Math.abs(hi - lo);
    if (!best || swing > best.swing) best = { force: f.id, label: f.label, swing: +swing.toFixed(3), grounded: f.grounded };
  }
  return { baseGap: +baseGap.toFixed(3), decisive: best };
}
