// 尋路：把戰場切成小格，從目的地往外算距離，每個人照著數字變小的方向走。
// 同一個目的地只算一次，大家共用；有房子蓋好或倒掉才重算。
export const S = 24;
const DX = [1, -1, 0, 0, 1, 1, -1, -1], DY = [0, 0, 1, -1, 1, -1, 1, -1], LEN = [10, 10, 10, 10, 14, 14, 14, 14];

export function createPaths(w, h) { return { W: Math.ceil(w / S), H: Math.ceil(h / S), top: 60, cost: [null, null], fields: new Map(), v: 0, budget: 1 }; }
// 地圖變了：舊的路先繼續用，每一步最多重算一份，免得房子蓋好的瞬間卡一下
export function resetPaths(p) { p.cost = [null, null]; p.v++; if (p.fields.size > 60) p.fields.clear(); }
const cellOf = (p, x, y) => Math.max(0, Math.min(p.H - 1, Math.floor(y / S))) * p.W + Math.max(0, Math.min(p.W - 1, Math.floor(x / S)));

// 每一格多難走。自己人可以鑽自家房子之間的窄巷，敵人不行；對方的竹圍可以硬闖（要先拆），所以只是比較貴
function costs(p, team, buildings) {
  if (p.cost[team]) return p.cost[team];
  const c = new Uint16Array(p.W * p.H);
  for (let y = 0; y < p.H; y++) if ((y + 0.5) * S < p.top) c.fill(900, y * p.W, (y + 1) * p.W);
  for (const o of buildings) {
    const own = o.team === team; if (own && o.kind === 'fence') continue;
    const R = o.r + 26, x0 = Math.max(0, Math.floor((o.x - R) / S)), x1 = Math.min(p.W - 1, Math.floor((o.x + R) / S)), y0 = Math.max(0, Math.floor((o.y - R) / S)), y1 = Math.min(p.H - 1, Math.floor((o.y + R) / S));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = (x + 0.5) * S - o.x, py = (y + 0.5) * S - o.y, i = y * p.W + x, a = o.arms; let d = Math.hypot(px, py);
      if (a) { d = 1e9; for (const k of a) { const ex = k === 'e' ? 1 : k === 'w' ? -1 : 0, ey = k === 's' ? 1 : k === 'n' ? -1 : 0, q = Math.max(0, Math.min(46, px * ex + py * ey)); d = Math.min(d, Math.hypot(px - ex * q, py - ey * q)); } }
      const v = own ? (d < o.r - 2 ? 300 : d < o.r + 12 ? 16 : 0) : a ? (d < 20 ? 160 : 0) : (d < o.r + 14 ? 220 : 0);
      if (v > c[i]) c[i] = v;
    }
  }
  return p.cost[team] = c;
}

function field(p, team, buildings, x, y, goal) {
  // 目的地是人或空地時，用 4×4 格的大方塊當目標，這樣附近的人共用同一份
  const bx = Math.max(0, Math.min(p.W - 1, Math.floor(x / S))) >> 2, by = Math.max(0, Math.min(p.H - 1, Math.floor(y / S))) >> 2;
  const key = team + ':' + (goal ? 'b' + goal.id : bx + ',' + by); const old = p.fields.get(key); if (old && (old.v === p.v || p.budget <= 0)) return old.f; p.budget--; let f;
  const c = costs(p, team, buildings), n = p.W * p.H, hv = [], hi = []; f = new Float32Array(n).fill(1e9);
  const push = (v, i) => { let k = hv.length; hv.push(v); hi.push(i); while (k) { const q = (k - 1) >> 1; if (hv[q] <= v) break; hv[k] = hv[q]; hi[k] = hi[q]; k = q; } hv[k] = v; hi[k] = i; };
  const pop = () => { const v = hv[0], i = hi[0], lv = hv.pop(), li = hi.pop(), m = hv.length; if (m) { let k = 0; for (;;) { let q = 2 * k + 1; if (q >= m) break; if (q + 1 < m && hv[q + 1] < hv[q]) q++; if (hv[q] >= lv) break; hv[k] = hv[q]; hi[k] = hi[q]; k = q; } hv[k] = lv; hi[k] = li; } return [v, i]; };
  if (goal) { const R = goal.r + 18; for (let gy = Math.max(0, Math.floor((goal.y - R) / S)); gy <= Math.min(p.H - 1, Math.floor((goal.y + R) / S)); gy++) for (let gx = Math.max(0, Math.floor((goal.x - R) / S)); gx <= Math.min(p.W - 1, Math.floor((goal.x + R) / S)); gx++) if (Math.hypot((gx + 0.5) * S - goal.x, (gy + 0.5) * S - goal.y) < R) { const i = gy * p.W + gx; f[i] = 0; push(0, i); } }
  else for (let gy = by * 4; gy < Math.min(p.H, by * 4 + 4); gy++) for (let gx = bx * 4; gx < Math.min(p.W, bx * 4 + 4); gx++) { const i = gy * p.W + gx; if (c[i] < 100) { f[i] = 0; push(0, i); } }
  if (!hv.length) { const i = cellOf(p, x, y); f[i] = 0; push(0, i); }
  while (hv.length) {
    const [v, i] = pop(); if (v > f[i]) continue; const cx = i % p.W, cy = (i / p.W) | 0;
    for (let k = 0; k < 8; k++) { const nx = cx + DX[k], ny = cy + DY[k]; if (nx < 0 || ny < 0 || nx >= p.W || ny >= p.H) continue; const j = ny * p.W + nx, w = v + LEN[k] + c[j]; if (w < f[j]) { f[j] = w; push(w, j); } }
  }
  p.fields.set(key, { v: p.v, f }); return f;
}

// 兩點之間的直線有沒有東西擋著
function clear(p, c, x0, y0, x1, y1, stop = 0) {
  const l = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil((l - stop) / (S * 0.7)); if (n <= 0) return true;
  for (let k = 1; k <= n; k++) { const t = Math.min(1, k * S * 0.7 / l); if (c[cellOf(p, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)] > 0) return false; }
  return true;
}

// 下一個要走去的點：直線通就直走，不通就沿著路走到看得到的最遠一格
export function waypoint(p, team, buildings, u, x, y, goal) {
  const c = costs(p, team, buildings);
  if (clear(p, c, u.x, u.y, x, y, goal ? goal.r + 40 : 0)) return { x, y };
  const f = field(p, team, buildings, x, y, goal); let i = cellOf(p, u.x, u.y), out = null;
  for (let s = 0; s < 14; s++) {
    const cx = i % p.W, cy = (i / p.W) | 0; let best = i;
    for (let k = 0; k < 8; k++) { const nx = cx + DX[k], ny = cy + DY[k]; if (nx < 0 || ny < 0 || nx >= p.W || ny >= p.H) continue; const j = ny * p.W + nx; if (f[j] < f[best]) best = j; }
    if (best === i) break; i = best;
    const q = { x: (i % p.W + 0.5) * S, y: (((i / p.W) | 0) + 0.5) * S };
    if (!out || (s < 3 && !clear(p, c, u.x, u.y, out.x, out.y)) || clear(p, c, u.x, u.y, q.x, q.y)) out = q; else break;
  }
  return out || { x, y };
}
