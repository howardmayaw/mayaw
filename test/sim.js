// 讓模擬玩家和電腦自動對打很多場，檢查勝率、時間長度和有沒有人卡住。
import fs from 'node:fs';
import { createBattle, step } from '../src/battle.js';
import { createAi, think } from '../src/ai.js';
const cfg = JSON.parse(fs.readFileSync(new URL('../config/game-balance.json', import.meta.url)));
const rngOf = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

export function play(seed, level, player) {
  const b = createBattle(cfg, level, rngOf(seed)), foe = createAi(1, cfg.ai[level]), me = player && createAi(0, player);
  let stuck = 0, frames = 0;
  while (!b.over && b.time < 900) {
    if (me) think(b, me, 1 / 30); think(b, foe, 1 / 30); step(b, 1 / 30); frames++;
    stuck += b.units.filter(u => u.stuck > 3).length;
    if (b.units.some(u => !Number.isFinite(u.x + u.y))) throw new Error('NaN');
  }
  return { win: b.over ? b.over.winner === 0 : null, time: b.time, stuck: stuck / frames, t: b.teams };
}
const players = {
  '熟練': { think: 0.9, firstAttack: 80, army: [10, 16, 22] },
  '普通': { think: 2.6, firstAttack: 110, army: [9, 14, 20] },
  '慢手': { think: 5.5, firstAttack: 150, army: [9, 14, 20] },
  '什麼都不做': null
};
for (const level of ['normal', 'hard']) for (const [name, p] of Object.entries(players)) {
  const rs = Array.from({ length: 40 }, (_, i) => play(i + 1, level, p)), ts = rs.map(r => r.time).sort((a, b) => a - b), avg = f => (rs.reduce((a, r) => a + f(r), 0) / rs.length).toFixed(1);
  console.log(level, name, '勝', rs.filter(r => r.win).length + '/40', '沒打完', rs.filter(r => r.win === null).length, '秒 最短/中位/最長', ts.map(Math.round).filter((_, i) => i === 0 || i === 20 || i === 39).join('/'), '練兵', avg(r => r.t[0].trained), avg(r => r.t[1].trained), '抓野羊', avg(r => r.t[0].caught), '搶羊', avg(r => r.t[0].stolen), avg(r => r.t[1].stolen), '卡住', avg(r => r.stuck));
}
