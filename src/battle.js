// 戰鬥與經濟規則。這個檔案不碰畫面，所以可以讓兩個電腦自動對打來測試平衡。
export const WORLD = { w: 2560, h: 1080 };
export const CELL = 92;
const GRID = { cols: 9, rows: 9, x: 74, y: 128 };          // 我方可以蓋房子的格子
const MAIN = [{ x: 300, y: 540 }, { x: WORLD.w - 300, y: 540 }];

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
  const b = { cfg, rng, time: 0, nextId: 1, units: [], buildings: [], shots: [], wild: [], events: [], wildAt: cfg.wild.first, over: null, level,
    teams: [0, 1].map(id => ({ id, sheep: cfg.startSheep, stolen: 0, caught: 0, trained: 0, lost: 0, queue: { main: [], range: [] }, cryAt: 0, heroAt: 0, order: { type: 'hold' }, incomeRate: id ? cfg.ai[level].income : 1, ai: null })) };
  for (const t of [0, 1]) { addBuilding(b, t, 'main', MAIN[t].x, MAIN[t].y, true); spawn(b, t, 'hero'); }
  return b;
}

function addBuilding(b, team, kind, x, y, done) {
  const d = b.cfg.buildings[kind];
  const o = { id: b.nextId++, team, kind, x, y, r: d.radius, max: d.hp, hp: done ? d.hp : d.hp * 0.3, done: !!done, progress: done ? 1 : 0, clock: 0, cd: 0, isBuilding: true };
  b.buildings.push(o); return o;
}
function spawn(b, team, kind) {
  const d = b.cfg.units[kind], m = MAIN[team], dir = team ? -1 : 1;
  const home = kind === 'archer' ? b.buildings.find(o => o.team === team && o.kind === 'range' && o.done) || m : m;
  const u = { id: b.nextId++, team, kind, x: home.x + dir * 80, y: home.y + (b.rng() - 0.5) * 90, r: kind === 'hero' ? 16 : 13, hp: d.hp, max: d.hp, cd: 0, look: 0, target: null, face: dir, buff: 0, stuck: 0, swing: 0, moving: false, kx: 0, ky: 0, knock: d.knock };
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
export function order(b, t, type, x, y) { b.teams[t].order = { type, x, y }; for (const u of b.units) if (u.team === t) u.target = null; }
export function warCry(b, t) {
  const h = b.units.find(u => u.team === t && u.kind === 'hero'), T = b.teams[t];
  if (!h || b.time < T.cryAt || b.over) return false;
  T.cryAt = b.time + b.cfg.cry.cooldown;
  for (const u of b.units) if (u.team === t && dist(u, h) < b.cfg.cry.radius) u.buff = b.cfg.cry.seconds;
  b.events.push({ type: 'cry', unit: h }); return true;
}

function goal(b, u, i) {
  const o = b.teams[u.team].order, dir = u.team ? -1 : 1;
  if (o.type === 'attack') {
    // 每三個人有一個是搶羊隊，先去拆對方的羊舍
    const pens = u.id % 3 === 0 && u.kind !== 'hero' ? b.buildings.filter(p => p.team !== u.team && p.kind === 'pen') : [];
    const m = pens.sort((p, q) => dist(u, p) - dist(u, q))[0] || mainOf(b, 1 - u.team);
    return m ? { x: m.x, y: m.y } : u;
  }
  const base = o.type === 'point' ? o : { x: MAIN[u.team].x + dir * 480, y: 540 };
  const ring = Math.ceil((Math.sqrt(i + 1) - 1) / 2), k = i - (2 * ring - 1) ** 2 + 1; // 圍成一圈站好
  const a = ring ? k / (8 * ring) * Math.PI * 2 : 0;
  return { x: base.x + Math.cos(a) * ring * 34, y: base.y + Math.sin(a) * ring * 34 };
}

function pickTarget(b, u, d, home) {
  const o = b.teams[u.team].order, aggro = Math.max(190, d.range + 50), leash = o.type === 'attack' ? 1e9 : 360;
  let best = null, bd = aggro;
  for (const e of b.units) if (e.team !== u.team) { const q = dist(u, e); if (q < bd && dist(e, home) < leash) { bd = q; best = e; } }
  if (best) return best;
  if (o.type === 'attack' && u.id % 3 === 0) { const p = b.buildings.find(e => e.team !== u.team && e.kind === 'pen' && dist(u, e) < 330); if (p) return p; if (b.buildings.some(e => e.team !== u.team && e.kind === 'pen') && u.stuck < 0.5) return null; }
  bd = o.type === 'attack' ? 170 : 130;
  for (const e of b.buildings) if (e.team !== u.team) { const q = dist(u, e) - e.r - (e.kind === 'fence' ? -70 : 0); if (q < bd) { bd = q; best = e; } }
  return best;
}

function hurt(b, target, dmg, by) {
  if (target.hp <= 0) return;
  if (target.isBuilding && b.time > b.cfg.siegeFrom) dmg *= 1 + (b.time - b.cfg.siegeFrom) / 60;
  target.hp -= dmg; target.hit = 0.14;
  // 命中方向：箭用飛行方向，近戰用兩人的相對位置
  const l = dist(by, target) || 1, dx = by.vx ?? (target.x - by.x) / l, dy = by.vy ?? (target.y - by.y) / l;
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
  b.time += dt;
  if (phaseOf(b) !== before) b.events.push({ type: 'phase', phase: phaseOf(b) });
  stepEconomy(b, dt); stepWild(b, dt);

  const rank = [0, 0];
  for (const u of b.units) {
    const d = b.cfg.units[u.kind], i = u.kind === 'hero' ? 0 : ++rank[u.team];
    u.cd -= dt; u.look -= dt; u.buff = Math.max(0, u.buff - dt); u.swing = Math.max(0, u.swing - dt); u.hit = Math.max(0, (u.hit || 0) - dt);
    if (u.kx || u.ky) { u.x += u.kx * dt; u.y += u.ky * dt; const f = Math.exp(-KNOCK * dt); u.kx *= f; u.ky *= f; if (Math.abs(u.kx) + Math.abs(u.ky) < 2) u.kx = u.ky = 0; }
    const g = goal(b, u, i);
    if (u.target && u.target.hp <= 0) u.target = null;
    if (u.look <= 0) { u.look = 0.25 + b.rng() * 0.1; u.target = pickTarget(b, u, d, b.teams[u.team].order.type === 'attack' ? u : g) || (u.stuck > 0.5 ? nearestBlock(b, u) : null); }
    const t = u.target, gap = t ? dist(u, t) - (t.isBuilding ? t.r : 0) : 0;
    const speed = d.speed * (u.buff ? b.cfg.cry.speed : 1);
    let dx = 0, dy = 0; u.fighting = !!t && gap <= d.range;
    if (t && gap <= d.range) {
      if (Math.abs(t.x - u.x) > 4) u.face = Math.sign(t.x - u.x);
      if (u.cd <= 0) {
        u.cd = d.cooldown; u.swing = 0.25;
        const dmg = d.damage * (u.buff ? b.cfg.cry.damage : 1) * (t.isBuilding && u.kind === 'archer' ? 0.5 : 1);
        if (d.range > 100) shoot(b, u, t, dmg); else hurt(b, t, dmg, u);
      }
    } else {
      const to = t || g, l = dist(u, to);
      if (l > (t ? 1 : 9)) { dx = (to.x - u.x) / l; dy = (to.y - u.y) / l; }
    }
    // 不要疊在一起
    for (const o of b.units) if (o !== u) { const q = Math.hypot(u.x - o.x, u.y - o.y) || 0.01, m = u.r + o.r + (o.team === u.team ? 5 : 14); if (q < m) { dx += (u.x - o.x) / q * (m - q) / m * 1.4; dy += (u.y - o.y) / q * (m - q) / m * 1.4; } }
    // 前面有房子就從旁邊繞
    const l = Math.hypot(dx, dy), ox = u.x, oy = u.y;
    if (l > 0.05) {
      const k = Math.min(1, l); dx /= l; dy /= l;
      for (const o of b.buildings) {
        if (o === t || (o.kind === 'fence' && o.team === u.team)) continue;
        const rx = o.x - u.x, ry = o.y - u.y, q = Math.hypot(rx, ry), clear = o.r + u.r + 26;
        if (q < clear && dx * rx + dy * ry > 0) { const side = Math.sign(dx * ry - dy * rx) || (u.id % 2 ? 1 : -1); dx += side * ry / q * 0.9; dy += -side * rx / q * 0.9; }
      }
      const n = Math.hypot(dx, dy) || 1;
      u.x += dx / n * speed * k * dt; u.y += dy / n * speed * k * dt;
      if (Math.abs(dx) > 0.25 && !(t && gap <= d.range)) u.face = Math.sign(dx);
    }
    for (const o of b.buildings) {
      if (o.kind === 'fence' && o.team === u.team) continue;
      const q = Math.hypot(u.x - o.x, u.y - o.y) || 0.01, m = o.r + u.r;
      if (q < m) { u.x = o.x + (u.x - o.x) / q * m; u.y = o.y + (u.y - o.y) / q * m; }
    }
    u.x = clamp(u.x, 14, WORLD.w - 14); u.y = clamp(u.y, 60, WORLD.h - 20);
    const moved = Math.hypot(u.x - ox, u.y - oy) / dt;
    u.moving = moved > 16;
    const wants = !(t && gap <= d.range) && dist(u, g) > 60;
    u.stuck = wants && moved < speed * 0.25 ? u.stuck + dt : Math.max(0, u.stuck - dt * 2);
  }
  for (const o of b.buildings) {
    o.hit = Math.max(0, (o.hit || 0) - dt);
    if (o.kind !== 'tower' || !o.done) continue;
    o.cd -= dt;
    if (o.cd > 0) continue;
    const d = b.cfg.buildings.tower; let best = null, bd = d.range;
    for (const e of b.units) if (e.team !== o.team && dist(o, e) < bd) { bd = dist(o, e); best = e; }
    if (best) { o.cd = d.cooldown; shoot(b, { x: o.x, y: o.y - 70, team: o.team, knock: d.knock }, best, d.damage); }
  }
  for (const s of b.shots) {
    const l = dist(s, s.target), m = 460 * dt;
    if (s.target.hp <= 0) { s.gone = true; continue; }
    if (l <= m + 6) { s.gone = true; hurt(b, s.target, s.dmg, s); continue; }
    s.vx = (s.target.x - s.x) / l; s.vy = (s.target.y - s.y) / l; s.x += s.vx * m; s.y += s.vy * m;
  }
  b.shots = b.shots.filter(s => !s.gone);
  b.units = b.units.filter(u => u.hp > 0);
  b.buildings = b.buildings.filter(o => o.hp > 0);
  return flush(b);
}

function nearestBlock(b, u) {
  let best = null, bd = 95;
  for (const o of b.buildings) if (o.team !== u.team && dist(u, o) - o.r < bd) { bd = dist(u, o) - o.r; best = o; }
  return best;
}
function shoot(b, from, target, dmg) { b.shots.push({ x: from.x, y: from.y, team: from.team, target, dmg, vx: 1, vy: 0, knock: from.knock, far: Math.max(40, dist(from, target)) }); b.events.push({ type: 'shoot', x: from.x, y: from.y }); }

function stepEconomy(b, dt) {
  for (const o of b.buildings) {
    const d = b.cfg.buildings[o.kind], T = b.teams[o.team];
    if (!o.done) {
      o.progress += dt / d.build; o.hp = Math.min(o.max, o.hp + o.max * 0.7 * dt / d.build);
      if (o.progress >= 1) { o.done = true; o.progress = 1; b.events.push({ type: 'done', building: o }); }
    } else if (d.income) {
      o.clock += dt * T.incomeRate * (b.time > b.cfg.siegeFrom ? 0.45 : 1); // 夜深了，羊生得慢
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
    s.x += (m.x - s.x) / l * w.speed * dt; s.y += (m.y - s.y) / l * w.speed * dt; s.face = Math.sign(m.x - s.x);
  }
  b.wild = b.wild.filter(s => !s.gone);
}
