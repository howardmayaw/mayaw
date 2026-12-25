// 戰鬥與經濟規則。這個檔案不碰畫面，所以可以讓兩個電腦自動對打來測試平衡。
import { createPaths, resetPaths, waypoint } from './path.js';

export const WORLD = { w: 2560, h: 1080 };
export const CELL = 92;
const GRID = { cols: 9, rows: 9, x: 74, y: 128 };          // 我方可以蓋房子的格子
const MAIN = [{ x: 300, y: 540 }, { x: WORLD.w - 300, y: 540 }];

const ZONE = 940;   // 地盤的寬度，從自己這一側算起
const KNOCK = 10; // 擊退每秒衰減 10 倍，所以 knock 的數字就是大約被推開幾像素
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function cellAt(team, x, y) {
  const lx = team ? WORLD.w - x : x;
  const c = Math.floor((lx - GRID.x) / CELL + 0.5), r = Math.floor((y - GRID.y) / CELL + 0.5);
  return c >= 0 && c < GRID.cols && r >= 0 && r < GRID.rows ? { c, r } : null;
}
export function cellCenter(team, c, r) {
  const x = GRID.x + c * CELL;
  return { x: team ? WORLD.w - x : x, y: GRID.y + r * CELL };
}
export const territory = team => ({ x: team ? WORLD.w - GRID.x - 8.5 * CELL : GRID.x - CELL / 2, y: GRID.y - CELL / 2, w: 9 * CELL, h: 9 * CELL });

export function createBattle(cfg, level = 'normal', rng = Math.random) {
  const b = { cfg, rng, time: 0, nextId: 1, units: [], buildings: [], shots: [], wild: [], events: [], wildAt: cfg.wild.first, over: null, level, paths: createPaths(WORLD.w, WORLD.h),
    teams: [0, 1].map(id => ({ id, sheep: cfg.startSheep, stolen: 0, caught: 0, trained: 0, lost: 0, queue: { main: [], range: [] }, cryAt: 0, heroAt: 0, order: { type: 'hold', n: 1 }, hitAt: -99, mid: [null, null], incomeRate: id ? cfg.ai[level].income : 1, ai: null })) };
  for (const t of [0, 1]) { addBuilding(b, t, 'main', MAIN[t].x, MAIN[t].y, true); spawn(b, t, 'hero'); }
  return b;
}

function addBuilding(b, team, kind, x, y, done) {
  const d = b.cfg.buildings[kind];
  const o = { id: b.nextId++, team, kind, x, y, r: d.radius, max: d.hp, hp: done ? d.hp : d.hp * 0.3, done: !!done, progress: done ? 1 : 0, clock: 0, cd: 0, isBuilding: true };
  b.buildings.push(o); if (b.paths) changed(b); return o;
}
function spawn(b, team, kind) {
  const d = b.cfg.units[kind], m = MAIN[team], dir = team ? -1 : 1;
  const home = kind === 'archer' ? b.buildings.find(o => o.team === team && o.kind === 'range' && o.done) || m : m;
  const u = { id: b.nextId++, team, kind, x: home.x + dir * 80, y: home.y + (b.rng() - 0.5) * 90, r: kind === 'hero' ? 16 : 13, hp: d.hp, max: d.hp, cd: 0, look: 0, target: null, face: dir, buff: 0, stuck: 0, swing: 0, moving: false, kx: 0, ky: 0, vx: 0, vy: 0, knock: d.knock, slot: null, way: null, raider: false, born: b.time, rally: b.teams[team].order.type === 'attack' };
  b.units.push(u); b.events.push({ type: 'spawn', unit: u }); return u;
}

export const mainOf = (b, t) => b.buildings.find(o => o.team === t && o.kind === 'main');
export const count = (b, t, kind, done) => b.buildings.filter(o => o.team === t && o.kind === kind && (!done || o.done)).length;
export const POP_MAX = 30;
export const popCap = (b, t) => Math.min(POP_MAX, b.buildings.reduce((n, o) => n + (o.team === t && o.done ? b.cfg.buildings[o.kind].pop || 0 : 0), 0));
export const popUsed = (b, t) => b.units.filter(u => u.team === t && u.kind !== 'hero').length + b.teams[t].queue.main.length + b.teams[t].queue.range.length;
export const phaseOf = b => b.cfg.phases.findIndex(p => b.time < p.until);

export function canBuild(b, t, kind, c, r) {
  if (b.over || c < 0 || r < 0 || c >= GRID.cols || r >= GRID.rows) return false;
  const p = cellCenter(t, c, r);
  if (dist(p, MAIN[t]) < 104) return false;
  return !b.buildings.some(o => o.team === t && o.kind !== 'main' && dist(o, p) < CELL * 0.6);
}
export function build(b, t, kind, c, r) {
  const cost = b.cfg.buildings[kind].cost;
  if (!canBuild(b, t, kind, c, r) || b.teams[t].sheep < cost) return false;
  b.teams[t].sheep -= cost;
  const p = cellCenter(t, c, r), o = addBuilding(b, t, kind, p.x, p.y, false);
  b.events.push({ type: 'build', building: o }); return true;
}
export function whyNotTrain(b, t, kind) {
  if (kind === 'archer' && !count(b, t, 'range', true)) return '要先蓋射箭場';
  if (b.teams[t].sheep < b.cfg.units[kind].cost) return '羊不夠';
  if (popUsed(b, t) >= popCap(b, t)) return popCap(b, t) >= POP_MAX ? `隊伍滿了，最多 ${POP_MAX} 人` : '人住滿了，先蓋家屋';
  return '';
}
export function train(b, t, kind) {
  if (b.over || whyNotTrain(b, t, kind)) return false;
  b.teams[t].sheep -= b.cfg.units[kind].cost;
  b.teams[t].queue[kind === 'archer' ? 'range' : 'main'].push({ kind, left: b.cfg.units[kind].train });
  return true;
}
// 取消最後一個排隊的人，羊全部退回
export function cancelTrain(b, t, kind) {
  const q = b.teams[t].queue[kind === 'archer' ? 'range' : 'main']; if (b.over || !q.length) return false;
  q.pop(); b.teams[t].sheep += b.cfg.units[kind].cost; return true;
}
// 還在蓋的房子可以反悔，羊全部退回
export function cancelBuild(b, o) {
  if (b.over || !o || o.done || o.hp <= 0) return false;
  b.teams[o.team].sheep += b.cfg.buildings[o.kind].cost; b.buildings = b.buildings.filter(p => p !== o); changed(b);
  b.events.push({ type: 'cancel', building: o }); return true;
}
export function order(b, t, type, x, y, focus) {
  const o = b.teams[t].order; if (o.type === type && !focus && !o.focus && (type !== 'point' || Math.hypot(o.x - x, o.y - y) < 24)) { if (type === 'attack') march(b, t, b.units.filter(u => u.team === t && u.rally)); return; }
  b.teams[t].order = { type, x, y, focus, n: o.n + 1 };
  const mine = b.units.filter(u => u.team === t); for (const u of mine) { u.target = null; u.rally = u.raider = false; u.look = 0; u.way = null; }
  if (type === 'attack') march(b, t, mine);
}
export function warCry(b, t) {
  const h = b.units.find(u => u.team === t && u.kind === 'hero'), T = b.teams[t];
  if (!h || b.time < T.cryAt || b.over) return false;
  T.cryAt = b.time + b.cfg.cry.cooldown;
  for (const u of b.units) if (u.team === t && dist(u, h) < b.cfg.cry.radius) u.buff = b.cfg.cry.seconds;
  b.events.push({ type: 'cry', unit: h }); return true;
}

// 竹圍往哪幾個方向伸。旁邊沒有竹圍時預設南北向，因為敵人從左右兩邊來
export function fenceArms(list, x, y) {
  const at = (dx, dy) => list.some(o => Math.abs(o.x - x - dx * CELL) < 8 && Math.abs(o.y - y - dy * CELL) < 8);
  const n = at(0, -1), e = at(1, 0), w = at(-1, 0), s = at(0, 1), v = n || s, h = e || w;
  if (v && h) return (n ? 'n' : '') + (e ? 'e' : '') + (s ? 's' : '') + (w ? 'w' : '');
  return h ? 'ew' : 'ns';
}
function linkFences(b) { for (const t of [0, 1]) { const list = b.buildings.filter(o => o.team === t && o.kind === 'fence'); for (const o of list) o.arms = fenceArms(list, o.x, o.y); } }
export { changed as relink };
function changed(b) { linkFences(b); for (const T of b.teams) T.sorted = null; resetPaths(b.paths); }

// 房子表面上離 (x, y) 最近的點，和到那裡的距離。竹圍是一道薄牆，不是圓的
export function edge(o, x, y) {
  if (!o.arms) { const dx = x - o.x, dy = y - o.y, l = Math.hypot(dx, dy) || 0.01; return { d: l - o.r, x: o.x + dx / l * o.r, y: o.y + dy / l * o.r, nx: dx / l, ny: dy / l }; }
  let best = null;
  for (const a of o.arms) {
    const ex = a === 'e' ? 1 : a === 'w' ? -1 : 0, ey = a === 's' ? 1 : a === 'n' ? -1 : 0, k = clamp((x - o.x) * ex + (y - o.y) * ey, 0, CELL / 2), px = o.x + ex * k, py = o.y + ey * k, l = Math.hypot(x - px, y - py) || 0.01;
    if (!best || l - 9 < best.d) best = { d: l - 9, x: px, y: py, nx: (x - px) / l || (o.team ? -1 : 1), ny: (y - py) / l };
  }
  return best;
}
const span = (u, t) => t.isBuilding ? edge(t, u.x, u.y).d : dist(u, t);

// 我方的地盤。守勢時，敵人只要踏進來就會有人去處理
const inZone = (t, x) => t ? x > WORLD.w - ZONE : x < ZONE;
const front = t => t ? -1 : 1;

// 排隊形：長矛在前、弓手在後，頭目站最前排中間。人數或命令改變時才重排，走動時不會一直換位子
function arrange(b, t) {
  const T = b.teams[t], dir = front(t), mine = b.units.filter(u => u.team === t);
  const place = (list, base) => {
    const spear = list.filter(u => u.kind !== 'archer').sort((p, q) => (q.kind === 'hero') - (p.kind === 'hero') || (q.x - p.x) * dir), bow = list.filter(u => u.kind === 'archer').sort((p, q) => (q.x - p.x) * dir);
    const per = list.length > 16 ? 8 : list.length > 6 ? 6 : 4, rows = [];
    for (const g of [spear, bow]) for (let i = 0; i < g.length; i += per) rows.push(g.slice(i, i + per));
    rows.forEach((row, r) => {
      const hero = row.find(u => u.kind === 'hero'), rest = row.filter(u => u !== hero).sort((p, q) => p.y - q.y); if (hero) rest.splice(rest.length >> 1, 0, hero);
      rest.forEach((u, k) => {
        const s = { x: base.x - dir * (r - (rows.length - 1) / 2) * 44 + (k % 2 ? 13 : -13), y: base.y + (k - (rest.length - 1) / 2) * 44 };
        // 位子剛好在房子裡，就站到房子旁邊
        for (let n = 0; n < 4; n++) for (const o of b.buildings) if (o.kind !== 'fence') { const q = Math.hypot(s.x - o.x, s.y - o.y) || 0.01, m = o.r + 20; if (q < m) { s.x = o.x + (q < 1 ? dir : (s.x - o.x) / q) * m; s.y = o.y + (q < 1 ? 0 : (s.y - o.y) / q) * m; } }
        for (const o of b.buildings) if (o.kind === 'fence' && o.team === t) { const q = edge(o, s.x, s.y); if (q.d < 24) { s.x += q.nx * (24 - q.d); s.y += q.ny * (24 - q.d); } }
        u.slot = { x: clamp(s.x, 24, WORLD.w - 24), y: clamp(s.y, 74, WORLD.h - 30) };
      });
    });
  };
  const home = MAIN[t], o = T.order;
  place(mine.filter(u => u.rally), { x: home.x + dir * 200, y: 540 });
  // 防守的位置：有直的竹圍就守在竹圍後面，沒有就守在部落前面
  const wall = b.buildings.filter(p => p.team === t && p.kind === 'fence' && /[ns]/.test(p.arms)).map(p => p.x * dir), post = wall.length ? Math.max(home.x * dir + 190, Math.min(...wall) - 95) * dir : home.x + dir * 480;
  if (o.type !== 'attack') place(mine.filter(u => !u.rally), o.type === 'point' ? o : { x: post, y: 540 });
  T.sorted = mine.length + T.order.n * 1000 + mine.filter(u => u.rally).length * 100000;
}

function penNear(b, t, list) {
  const c = { x: list.reduce((n, u) => n + u.x, 0) / list.length, y: list.reduce((n, u) => n + u.y, 0) / list.length };
  return b.buildings.filter(p => p.team !== t && p.kind === 'pen').sort((p, q) => dist(c, p) - dist(c, q))[0] || null;
}
// 一批人出發。滿 9 個人時，離羊舍最近的三分之一組成搶羊隊，一起去、一起回
function march(b, t, list) {
  for (const u of list) { u.rally = false; u.raider = false; u.way = null; u.look = 0; }
  const men = list.filter(u => u.kind !== 'hero'), pen = men.length >= 9 && penNear(b, t, men); if (!pen) return;
  men.sort((p, q) => dist(p, pen) - dist(q, pen)).slice(0, Math.floor(men.length / 3)).forEach(u => { u.raider = true; });
  if (!b.teams[t].raid) b.teams[t].raid = pen;
}

// 這個人現在該往哪裡去；goal 是要拆的房子
function goalOf(b, u) {
  if (u.rally || b.teams[u.team].order.type !== 'attack') return { p: u.slot || u };
  const m = u.raider && b.teams[u.team].raid || mainOf(b, 1 - u.team); return m ? { p: m, goal: m } : { p: u };
}

// 選對手：手邊打得到的最優先，再來是近的，已經很多人在打的往後排，正在打的不要一直換
function pickTarget(b, u, d, home) {
  const o = b.teams[u.team].order, type = u.rally ? 'hold' : o.type, aggro = Math.max(190, d.range + 50);
  let best = null, bs = 1e9;
  for (const e of b.units) if (e.team !== u.team) {
    const q = dist(u, e), far = dist(e, home), help = (e.aimed || 0) < 4 || u.target === e;
    const ok = type === 'attack' ? q < aggro : type === 'hold' ? (q < aggro && far < 300) || (help && (inZone(u.team, e.x) || (e.fighting && q < 450 && far < 440))) : (q < aggro && far < 300) || (help && e.fighting && q < 400 && far < 400);
    if (!ok) continue;
    const s = q + 26 * Math.min(6, (e.aimed || 0) - (u.target === e)) - (u.target === e ? 40 : 0) - (q <= d.range ? 70 : 0); if (s < bs) { bs = s; best = e; }
  }
  const focus = type === 'point' && o.focus && o.focus.hp > 0 ? o.focus : null;
  if (focus) return best && dist(u, best) < 120 ? best : focus;
  if (best) return best;
  // 被打了要還手，不能站著挨打
  if (u.foe && u.foe.hp > 0 && b.time - u.foeAt < 2.5 && (type === 'attack' || dist(u.foe, home) < 480)) return u.foe;
  const raid = type === 'attack' && u.raider && b.teams[u.team].raid;
  if (raid) { if (dist(u, raid) < 330) return raid; if (u.stuck < 0.5) return null; }
  let bd = type === 'attack' ? 170 : 130;
  for (const e of b.buildings) if (e.team !== u.team) { const q = span(u, e) + (e.kind === 'fence' ? 90 : 0); if (q < bd) { bd = q; best = e; } }
  return best;
}

function hurt(b, target, dmg, by) {
  if (target.hp <= 0) return;
  if (target.isBuilding && b.time > b.cfg.siegeFrom) dmg *= 1 + (b.time - b.cfg.siegeFrom) / 40; // 拖越久房子越不耐打，一定會分出勝負
  target.hp -= dmg; target.hit = 0.14; b.teams[target.team].hitAt = b.time;
  if (!target.isBuilding) { target.foe = by.src || by; target.foeAt = b.time; }
  // 命中方向：箭用飛行方向，近戰用兩人的相對位置
  const l = dist(by, target) || 1, dx = by.shot ? by.vx : (target.x - by.x) / l, dy = by.shot ? by.vy : (target.y - by.y) / l;
  if (!target.isBuilding) { const v = (by.knock || 0) * KNOCK * (target.kind === 'hero' ? 0.35 : 1); target.kx += dx * v; target.ky += dy * v; target.fallDir = dx < 0 ? -1 : 1; }
  b.events.push({ type: 'hit', target, by, dx, dy, heavy: by.kind === 'hero' });
  if (target.hp > 0) return;
  if (!target.isBuilding) {
    b.teams[target.team].lost++;
    if (target.kind === 'hero') b.teams[target.team].heroAt = b.time + b.cfg.units.hero.respawn;
    b.events.push({ type: 'fall', unit: target, phase: phaseOf(b) });
  } else {
    const loot = b.cfg.buildings[target.kind].loot || 0; // 羊舍裡的種羊會被牽走
    if (loot && target.done) { b.teams[1 - target.team].sheep += loot; b.teams[1 - target.team].stolen += loot; }
    b.events.push({ type: 'collapse', building: target, loot: target.done ? loot : 0 });
    if (target.kind === 'main') { b.over = { winner: 1 - target.team, time: b.time }; b.events.push({ type: 'over', winner: 1 - target.team }); }
  }
}

// 交出這一步的事件並清空。玩家在兩步之間下的命令（戰吼、蓋房子）也會一起交出去
function flush(b) { const out = b.events; b.events = []; return out; }

export function step(b, dt) {
  if (b.over) return flush(b);
  const before = phaseOf(b);
  b.time += dt; b.paths.budget = 1;
  if (phaseOf(b) !== before) b.events.push({ type: 'phase', phase: phaseOf(b) });
  if (b.time >= b.cfg.dawn - 60 && b.time - dt < b.cfg.dawn - 60) b.events.push({ type: 'nearDawn' });
  if (b.time >= b.cfg.dawn) { // 天亮就分勝負：集會所傷得比較輕的一方贏
    const f = t => { const m = mainOf(b, t); return m ? m.hp / m.max : 0; }, winner = f(0) >= f(1) ? 0 : 1;
    b.over = { winner, time: b.time, dawn: true }; b.events.push({ type: 'over', winner }); return flush(b);
  }
  stepEconomy(b, dt); stepWild(b, dt);

  for (const t of [0, 1]) {
    // 進攻時，新來的人先在家門口集合，湊到 5 個或等 10 秒再一起出發，不會一個一個去送死
    const T = b.teams[t], wait = b.units.filter(u => u.team === t && u.rally); if (wait.length >= 5 || wait.some(u => b.time - u.born > 10)) march(b, t, wait);
    const mine = b.units.filter(u => u.team === t); if (T.sorted !== mine.length + T.order.n * 1000 + mine.filter(u => u.rally).length * 100000) arrange(b, t);
  }
  for (const T of b.teams) {
    const squad = b.units.filter(u => u.team === T.id && u.raider);
    if (T.order.type !== 'attack' || squad.length < 2) { T.raid = null; for (const u of squad) u.raider = false; }
    else if (!T.raid || T.raid.hp <= 0) T.raid = penNear(b, T.id, squad);
    // 行軍時每一隊的中心，走太前面的人會放慢等大家
    for (const k of [0, 1]) { const g = b.units.filter(u => u.team === T.id && !u.rally && !!u.raider === !!k); T.mid[k] = g.length > 2 ? g.map(u => u.x).sort((p, q) => p - q)[g.length >> 1] : null; }
  }
  for (const u of b.units) u.aimed = 0;
  for (const u of b.units) if (u.target && !u.target.isBuilding) u.target.aimed++;

  for (const u of b.units) {
    const d = b.cfg.units[u.kind], marching = b.teams[u.team].order.type === 'attack' && !u.rally;
    u.cd -= dt; u.look -= dt; u.buff = Math.max(0, u.buff - dt); u.swing = Math.max(0, u.swing - dt); u.hit = Math.max(0, (u.hit || 0) - dt);
    if (u.kx || u.ky) { u.x += u.kx * dt; u.y += u.ky * dt; const f = Math.exp(-KNOCK * dt); u.kx *= f; u.ky *= f; if (Math.abs(u.kx) + Math.abs(u.ky) < 2) u.kx = u.ky = 0; }
    const { p: g, goal } = goalOf(b, u);
    if (u.target && u.target.hp <= 0) { u.target = null; u.look = Math.min(u.look, 0.08); }
    const think = u.look <= 0;
    if (think) { u.look = 0.25 + b.rng() * 0.1; u.target = pickTarget(b, u, d, marching ? u : g) || (u.stuck > 0.5 ? nearestBlock(b, u) : null); }
    const t = u.target, gap = t ? span(u, t) : 0, inReach = !!t && gap <= (t.isBuilding && d.range < 100 ? 30 : d.range);
    let speed = d.speed; if (marching && !t) { speed = Math.min(speed, 72); const mid = b.teams[u.team].mid[u.raider ? 1 : 0]; if (mid !== null && (u.x - mid) * front(u.team) > 130) speed *= 0.5; } // 一起走，不要自己衝太前面
    if (u.buff) speed *= b.cfg.cry.speed;
    let wx = 0, wy = 0, want = false; u.fighting = inReach;
    if (inReach) {
      if (Math.abs(t.x - u.x) > 4) u.face = Math.sign(t.x - u.x);
      if (u.cd <= 0) {
        u.cd = d.cooldown; u.swing = 0.25;
        const dmg = d.damage * (u.buff ? b.cfg.cry.damage : 1) * (t.isBuilding && u.kind === 'archer' ? 0.5 : 1);
        if (d.range > 100) shoot(b, u, t, dmg); else hurt(b, t, dmg, u);
      }
    } else {
      const to = t || g, l = dist(u, to), arrive = t || marching ? 1 : u.moving ? 7 : 24; // 站定之後被輕輕推開，不用一直走回去
      if (l > arrive) {
        want = true;
        if (think || !u.way || dist(u, u.way) < 14) u.way = waypoint(b.paths, u.team, b.buildings, u, to.x, to.y, t ? (t.isBuilding ? t : null) : goal);
        let ax = u.way.x - u.x, ay = u.way.y - u.y; if (t && !t.isBuilding && l < 90) { ax = t.x - u.x; ay = t.y - u.y; }
        const m = Math.hypot(ax, ay) || 1; ax /= m; ay /= m;
        // 前面的同伴正在打：從旁邊繞過去；對手已經被圍滿就先等，不要硬擠
        if (t && d.range < 100) for (const o of b.units) if (o !== u && o.team === u.team && o.fighting) {
          const rx = o.x - u.x, ry = o.y - u.y, q = Math.hypot(rx, ry); if (q > u.r + o.r + 14 || (rx * ax + ry * ay) / (q || 1) < 0.6) continue;
          if ((t.aimed || 0) > 6) { want = false; break; }
          const side = u.side || (u.side = Math.sign(ax * ry - ay * rx) || 1), nx = side * ay, ny = -side * ax; ax = ax * 0.25 + nx; ay = ay * 0.25 + ny; const k = Math.hypot(ax, ay) || 1; ax /= k; ay /= k; break;
        }
        const ease = t || marching ? 1 : Math.min(1, 0.35 + l / 40); if (want) { wx = ax * speed * ease; wy = ay * speed * ease; }
      } else u.side = 0;
    }
    // 不要疊在一起。站著的人只有真的被擠到才讓開
    let sx = 0, sy = 0;
    for (const o of b.units) if (o !== u) { const q = Math.hypot(u.x - o.x, u.y - o.y) || 0.01, m = u.r + o.r + (o.team === u.team ? 4 : 12); if (q < m) { const f = (m - q) / m * 150; sx += (u.x - o.x) / q * f; sy += (u.y - o.y) / q * f; } }
    const push = Math.hypot(sx, sy), hold = inReach ? 0.35 : 1; if (!want && push < 16) sx = sy = 0; else if (push > 90) { sx *= 90 / push; sy *= 90 / push; }
    const f = 1 - Math.exp(-dt * 11); u.vx += (wx + sx * hold - u.vx) * f; u.vy += (wy + sy * hold - u.vy) * f;
    if (!want && Math.hypot(u.vx, u.vy) < 6) u.vx = u.vy = 0;
    const ox = u.x, oy = u.y; u.x += u.vx * dt; u.y += u.vy * dt;
    for (const o of b.buildings) {
      if (o.kind === 'fence' && o.team === u.team) continue;
      if (Math.abs(u.x - o.x) > 90 || Math.abs(u.y - o.y) > 90) continue;
      const q = edge(o, u.x, u.y), m = o.team === u.team ? 5 : u.r; // 自己人知道巷子怎麼走
      if (q.d < m) { u.x += q.nx * (m - q.d); u.y += q.ny * (m - q.d); }
    }
    u.x = clamp(u.x, 14, WORLD.w - 14); u.y = clamp(u.y, 60, WORLD.h - 20);
    const moved = Math.hypot(u.x - ox, u.y - oy) / dt;
    u.moving = want ? moved > 14 : moved > 30;
    if (u.moving && !inReach && Math.abs(u.vx) > 14) u.face = Math.sign(u.vx);
    u.stuck = want && moved < speed * 0.25 ? u.stuck + dt : Math.max(0, u.stuck - dt * 2);
  }
  for (const o of b.buildings) {
    o.hit = Math.max(0, (o.hit || 0) - dt);
    if (o.kind !== 'tower' || !o.done) continue;
    o.cd -= dt;
    if (o.cd > 0) continue;
    const d = b.cfg.buildings.tower; let best = null, bd = d.range;
    for (const e of b.units) if (e.team !== o.team && dist(o, e) < bd) { bd = dist(o, e); best = e; }
    if (best) { o.cd = d.cooldown; shoot(b, { x: o.x, y: o.y - 70, team: o.team, knock: d.knock, tower: o }, best, d.damage); }
  }
  for (const s of b.shots) {
    const l = dist(s, s.target), m = 460 * dt;
    if (s.target.hp <= 0) { s.gone = true; continue; }
    if (l <= m + 6) { s.gone = true; hurt(b, s.target, s.dmg, s); continue; }
    s.vx = (s.target.x - s.x) / l; s.vy = (s.target.y - s.y) / l; s.x += s.vx * m; s.y += s.vy * m;
  }
  b.shots = b.shots.filter(s => !s.gone);
  b.units = b.units.filter(u => u.hp > 0);
  if (b.buildings.some(o => o.hp <= 0)) { b.buildings = b.buildings.filter(o => o.hp > 0); changed(b); }
  return flush(b);
}

function nearestBlock(b, u) {
  let best = null, bd = 95;
  for (const o of b.buildings) if (o.team !== u.team && span(u, o) < bd) { bd = span(u, o); best = o; }
  return best;
}
function shoot(b, from, target, dmg) { b.shots.push({ shot: true, x: from.x, y: from.y, team: from.team, target, dmg, vx: 1, vy: 0, knock: from.knock, src: from.tower || from, far: Math.max(40, dist(from, target)) }); b.events.push({ type: 'shoot', x: from.x, y: from.y }); }

function stepEconomy(b, dt) {
  for (const o of b.buildings) {
    const d = b.cfg.buildings[o.kind], T = b.teams[o.team];
    if (!o.done) {
      o.progress += dt / d.build; o.hp = Math.min(o.max, o.hp + o.max * 0.7 * dt / d.build);
      if (o.progress >= 1) { o.done = true; o.progress = 1; b.events.push({ type: 'done', building: o }); }
    } else if (d.income) {
      o.clock += dt * T.incomeRate * (b.time > b.cfg.siegeFrom ? Math.max(0.12, 0.45 - (b.time - b.cfg.siegeFrom) / 500) : 1); // 夜越深，羊生得越慢
      if (o.clock >= d.income) { o.clock = 0; T.sheep++; b.events.push({ type: 'born', building: o }); }
    }
  }
  for (const T of b.teams) {
    for (const [place, q] of Object.entries(T.queue)) {
      if (!q.length || (place === 'range' && !count(b, T.id, 'range', true))) continue;
      q[0].left -= dt;
      if (q[0].left <= 0) { spawn(b, T.id, q.shift().kind); T.trained++; }
    }
    if (T.heroAt && b.time >= T.heroAt) { T.heroAt = 0; spawn(b, T.id, 'hero'); }
  }
}

// 中央草原的野羊：誰的勇士先碰到，羊就跟誰回家；路上還會被搶走
function stepWild(b, dt) {
  const w = b.cfg.wild;
  if (b.time >= b.wildAt) {
    b.wildAt += w.every;
    const y = 220 + b.rng() * 640;
    for (let i = 0; i < w.herd && b.wild.length < w.max; i++) b.wild.push({ id: b.nextId++, x: WORLD.w / 2 + (b.rng() - 0.5) * 120, y: y + (b.rng() - 0.5) * 90, team: -1, a: b.rng() * 6, face: 1, lock: 0 });
    b.events.push({ type: 'herd', y });
  }
  for (const s of b.wild) {
    s.lock -= dt;
    if (s.lock <= 0) for (const u of b.units) if (u.team !== s.team && dist(u, s) < 34) { s.team = u.team; s.lock = 1.2; b.events.push({ type: 'grab', sheep: s, team: u.team }); break; }
    if (s.team < 0) { s.a += (b.rng() - 0.5) * dt * 3; s.x = clamp(s.x + Math.cos(s.a) * 14 * dt, 1150, 1410); s.y = clamp(s.y + Math.sin(s.a) * 14 * dt, 150, 960); s.face = Math.sign(Math.cos(s.a)) || 1; continue; }
    const m = MAIN[s.team], l = dist(s, m);
    if (l < 100) { s.gone = true; b.teams[s.team].sheep++; b.teams[s.team].caught++; b.events.push({ type: 'home', team: s.team, sheep: s }); continue; }
    if (!((s.see = (s.see || 0) - dt) > 0) || s.to !== s.team) { s.see = 0.3; s.to = s.team; s.way = waypoint(b.paths, s.team, b.buildings, s, m.x, m.y, mainOf(b, s.team)); } // 回家的路上會繞過房子
    const q = dist(s, s.way) || 1; if (q < 8) { s.see = 0; } s.x += (s.way.x - s.x) / q * w.speed * dt; s.y += (s.way.y - s.y) / q * w.speed * dt; s.face = Math.sign(s.way.x - s.x) || s.face;
  }
  b.wild = b.wild.filter(s => !s.gone);
}
