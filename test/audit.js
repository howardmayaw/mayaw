// 行為檢查：自動對打很多場，抓出「真人不會這樣做」的情況。數字越低越好。
import fs from 'node:fs';
const SRC = process.env.SRC || new URL('../src', import.meta.url).pathname; // 用 SRC=舊版資料夾 可以拿舊版來比
const { createBattle, step, order, relink = () => {}, WORLD } = await import(SRC + '/battle.js'), { createAi, think } = await import(SRC + '/ai.js');
const cfg = JSON.parse(fs.readFileSync(new URL('../config/game-balance.json', import.meta.url)));
const rngOf = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), DT = 1 / 30, N = +process.argv[2] || 30;
const players = { 熟練: { think: 0.9, firstAttack: 80, army: [10, 16, 22] }, 普通: { think: 2.6, firstAttack: 110, army: [9, 14, 20] } };

const sum = {}, add = (k, v = 1) => { sum[k] = (sum[k] || 0) + v; };
let unitSec = 0, games = 0;
function run(seed, player) {
  const b = createBattle(cfg, 'normal', rngOf(seed)), foe = createAi(1, cfg.ai.normal), me = createAi(0, player), m = new Map(), sm = new Map(), hot = new Map();
  while (!b.over && b.time < 600) {
    think(b, me, DT); think(b, foe, DT); const ev = step(b, DT);
    for (const e of ev) if (e.type === 'hit') hot.set(e.target.id, { t: b.time, x: e.target.x, y: e.target.y, team: e.target.team, by: e.by, o: e.target });
    for (const [k, h] of hot) if (b.time - h.t > 1.2 || h.o.hp <= 0) hot.delete(k);
    for (const u of b.units) {
      let s = m.get(u.id); if (!s) m.set(u.id, s = { x: u.x, y: u.y, idleHit: 0, ignore: 0, stuck: 0, mark: false, born: b.time, back: 0, march: 0, lone: false });
      unitSec += DT;
      const v = Math.hypot(u.x - s.x, u.y - s.y) / DT, busy = u.fighting, still = v < 14 && !busy;
      // 1 站著挨打：剛被打、沒在打人也沒在移動
      s.idleHit = still && hot.has(u.id) ? s.idleHit + DT : 0; if (s.idleHit > 0.8) { add('站著挨打（次）'); if (process.env.WHY) { const h = hot.get(u.id), k = h.by.src || h.by; add('  挨打 ' + [b.teams[u.team].order.type, u.rally ? '集合' : '', u.kind, '目標' + (u.target ? u.target.kind + Math.round(D(u, u.target) / 50) * 50 : '無'), '被' + k.kind + Math.round(D(k, u) / 50) * 50, '擠' + (u.target?.aimed || 0)].join(' ')); } s.idleHit = -3; }
      // 2 見死不救：自己人或自己的房子就在 450 內被打，卻站著不動
      let near = false; if (still) for (const h of hot.values()) if (h.team === u.team && h.o !== u && D(h, u) < 450) { near = true; break; }
      s.ignore = near ? s.ignore + DT : 0; if (s.ignore > 1.5) { add('見死不救（次）'); if (process.env.WHY) { let h; for (const x of hot.values()) if (x.team === u.team && x.o !== u && D(x, u) < 450) h = x; add('  ' + [b.teams[u.team].order.type, u.rally ? '集合中' : '', u.target ? '有目標' : '沒目標', u.kind, h.o.isBuilding ? h.o.kind : '人', (h.by.src || h.by).kind, '距離' + Math.round(D(h, u) / 100) * 100].join(' ')); } s.ignore = -4; }
      // 3 卡住：想走卻走不動
      if (u.stuck > 2) add('卡住（人秒）', DT);
      // 4 站在房子裡
      for (const o of b.buildings) if (D(u, o) < o.r * 0.6 && !(o.kind === 'fence')) { add('人穿進房子（人秒）', DT); break; }
      // 5 一個人跑去送死：第一次走進對方領地時，400 內一個同伴都沒有
      const deep = u.team ? u.x < 860 : u.x > WORLD.w - 860;
      if (deep && !s.lone && u.kind !== 'hero') { s.lone = true; if (!b.units.some(o => o !== u && o.team === u.team && D(o, u) < 400)) { add('單獨送死（人）'); if (process.env.WHY) add('  單獨 ' + [u.team, b.teams[u.team].order.type, u.raider ? '搶羊' : '', u.kind, u.target ? '追' + u.target.kind : '走路', '全隊' + b.units.filter(o => o.team === u.team).length, '離出生' + Math.round((b.time - u.born) / 10) * 10].join(' ')); } }
      // 瞬間移動：一步之內移動超過 14 像素
      if (b.time - s.born > 0.1 && Math.hypot(u.x - s.x, u.y - s.y) > 14) add('瞬間移動（次）');
      // 6 原地發抖：短時間內一直改變方向
      const dx = u.x - s.x; if (Math.abs(dx) / DT > 20) { const g = Math.sign(dx); if (s.g && g !== s.g && b.time - s.gt < 0.35) add('左右抖動（次）'); if (g !== s.g) { s.g = g; s.gt = b.time; } }
      s.x = u.x; s.y = u.y;
    }
    // 7 羊穿過房子
    for (const w of b.wild) if (b.buildings.some(o => o.kind !== 'fence' && o.kind !== 'main' && D(w, o) < o.r * 0.7)) add('羊穿過房子（羊秒）', DT);
    // 8 弓手站在長矛前面（守勢、沒在打）
    if (Math.round(b.time * 30) % 30 === 0) for (const t of [0, 1]) if (b.teams[t].order.type !== 'attack') { const g = b.units.filter(u => u.team === t && !u.fighting && !u.moving), a = g.filter(u => u.kind === 'archer'), sp = g.filter(u => u.kind === 'spear'); if (a.length > 1 && sp.length > 1) { const f = (u) => t ? -u.x : u.x, avg = l => l.reduce((n, u) => n + f(u), 0) / l.length; add('有弓手的列隊（次）'); if (avg(a) > avg(sp) - 6) add('弓手擋在前面（次）'); } }
  }
  games++;
}
for (const p of Object.values(players)) for (let i = 1; i <= N; i++) run(i, p);
console.log(`${games} 場，平均每場：`); for (const [k, v] of Object.entries(sum).sort()) console.log(k.padEnd(16, '　'), (v / games).toFixed(1));

// 特定情境
const lab = (name, f) => console.log(name, f());
const put = (b, team, kind, x, y) => { const u = { id: b.nextId++, team, kind, x, y, r: 13, hp: cfg.units[kind].hp, max: cfg.units[kind].hp, cd: 0, look: 0, target: null, face: 1, buff: 0, stuck: 0, swing: 0, moving: false, kx: 0, ky: 0, vx: 0, vy: 0, slot: null, way: null, born: 0, rally: false, knock: 5 }; b.units.push(u); return u; };
const house = (b, team, kind, x, y) => { const d = cfg.buildings[kind], o = { id: b.nextId++, team, kind, x, y, r: d.radius, max: d.hp, hp: d.hp, done: true, progress: 1, clock: 0, cd: 0, isBuilding: true }; b.buildings.push(o); b.teams[team].order.n++; relink(b); return o; };
lab('家裡羊舍被 3 人拆，10 名守軍幾秒後趕到：', () => { const b = createBattle(cfg, 'normal', rngOf(3)); house(b, 0, 'pen', 350, 128); for (let i = 0; i < 10; i++) put(b, 0, 'spear', 760 + i * 6, 540); for (let i = 0; i < 3; i++) put(b, 1, 'spear', 420, 100 + i * 30); order(b, 0, 'hold'); while (b.time < 30) { step(b, DT); if (b.units.some(u => u.team === 0 && u.fighting)) return b.time.toFixed(1); } return '沒有人去'; });
lab('一整排房子擋在中間，6 人能不能走到對面：', () => { const b = createBattle(cfg, 'normal', rngOf(3)); for (let r = 0; r < 9; r++) house(b, 0, 'house', 74 + 6 * 92, 128 + r * 92); const g = []; for (let i = 0; i < 6; i++) g.push(put(b, 0, 'spear', 470, 420 + i * 40)); order(b, 0, 'point', 900, 540); while (b.time < 40) { step(b, DT); if (g.every(u => u.x > 760)) return b.time.toFixed(1) + ' 秒全部走到'; } return g.filter(u => u.x > 760).length + '/6 走到（40 秒）'; });
lab('一道 9 格竹圍擋住整條路，敵人 6 人有沒有直接穿牆：', () => { const b = createBattle(cfg, 'normal', rngOf(3)); for (let r = 0; r < 9; r++) house(b, 0, 'fence', 74 + 8 * 92, 128 + r * 92); order(b, 0, 'point', 200, 900); const g = []; for (let i = 0; i < 6; i++) g.push(put(b, 1, 'spear', 1000, 420 + i * 40)); order(b, 1, 'attack'); let broke = 0; while (b.time < 60) { for (const e of step(b, DT)) if (e.type === 'collapse' && e.building.kind === 'fence') broke = broke || b.time; if (g.some(u => u.x < 780)) return broke ? `先拆了竹圍（${broke.toFixed(1)} 秒）才進來` : '穿牆了！'; } return '60 秒內進不來'; });
