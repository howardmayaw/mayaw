// 電腦對手。測試時也用同一套思考方式來模擬不同程度的玩家。
import { build, train, order, warCry, canBuild, count, popCap, popUsed, whyNotTrain, mainOf, phaseOf } from './battle.js';

const PLAN = ['pen', 'pen', 'house', 'range', 'pen', 'tower', 'house', 'house', 'tower', 'pen', 'house', 'tower', 'house'];
const SPOTS = { pen: [[6, 1], [6, 7], [5, 0], [5, 8], [3, 0], [3, 8]], house: [[2, 1], [2, 7], [1, 2], [1, 6], [3, 1], [3, 7]], range: [[4, 3], [4, 5]], tower: [[5, 3], [5, 5], [6, 2], [6, 6], [6, 4]], fence: [[8, 3], [8, 5], [8, 2], [8, 6]] };

export function createAi(team, opts) { return { team, wait: 1, wave: 0, attacking: false, ...opts }; }

export function think(b, ai, dt) {
  ai.wait -= dt;
  if (ai.wait > 0 || b.over) return;
  ai.wait = ai.think * (0.8 + b.rng() * 0.4);
  const t = ai.team, T = b.teams[t], army = b.units.filter(u => u.team === t), foes = b.units.filter(u => u.team !== t);
  const home = mainOf(b, t), threat = foes.filter(u => Math.hypot(u.x - home.x, u.y - home.y) < 620).length;

  // 1. 照順序蓋房子；被拆掉的會重蓋
  const need = {}; let next = null;
  for (const k of PLAN) { need[k] = (need[k] || 0) + 1; if (count(b, t, k) < need[k]) { next = k; break; } }
  const cost = next ? b.cfg.buildings[next].cost : 0, soldiers = popUsed(b, t);
  const wantBuild = next && (soldiers >= (next === 'pen' ? 1 : 3) || count(b, t, 'pen') < 2) && !(threat > soldiers);
  if (wantBuild && T.sheep >= cost) {
    const spot = SPOTS[next].find(([c, r]) => canBuild(b, t, next, c, r));
    if (spot) build(b, t, next, ...spot);
  }
  // 2. 練兵；想蓋東西時留一點羊
  const reserve = wantBuild && soldiers >= 4 && threat === 0 ? cost : 0;
  for (let i = 0; i < 3; i++) {
    const kind = count(b, t, 'range', true) && b.rng() < 0.45 ? 'archer' : 'spear';
    if (T.sheep - b.cfg.units[kind].cost >= reserve && !whyNotTrain(b, t, kind)) train(b, t, kind);
  }
  // 3. 指揮：被打就回防，人夠了就進攻，平常去中央搶羊
  const goalSize = ai.army[Math.min(ai.wave, ai.army.length - 1)], n = army.length;
  if (threat >= 2 && !ai.attacking) order(b, t, 'point', home.x + (t ? -260 : 260), 540);
  else if (ai.attacking) { if (n <= Math.max(2, goalSize * 0.3)) { ai.attacking = false; order(b, t, 'hold'); } }
  else if ((n >= goalSize && b.time > ai.firstAttack) || (popUsed(b, t) >= popCap(b, t) && popCap(b, t) >= 16)) { ai.attacking = true; ai.wave++; order(b, t, 'attack'); }
  else { const w = b.wild.find(s => s.team !== t); if (w && n >= 2) order(b, t, 'point', w.x, w.y); else if (b.teams[t].order.type !== 'hold') order(b, t, 'hold'); }
  // 4. 頭目身邊有人在打架就戰吼（黃昏之後才會）
  const h = army.find(u => u.kind === 'hero');
  if (h && phaseOf(b) >= 1 && foes.some(f => Math.hypot(f.x - h.x, f.y - h.y) < 160)) warCry(b, t);
}
