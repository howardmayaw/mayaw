// 程式畫的小零件：光、塵土、箭、介面底圖。人物、房子和地形是 3D 算好的圖片，放在 src/art/。
export const FONT = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
const RED = '#8f2a24';

function canvas(scene, key, w, h, q, draw) {
  if (scene.textures.exists(key)) return;
  const t = scene.textures.createCanvas(key, Math.ceil(w * q), Math.ceil(h * q)), c = t.getContext();
  c.scale(q, q); c.lineCap = c.lineJoin = 'round'; draw(c); t.refresh();
}
const el = (c, x, y, rx, ry, f, rot = 0) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, 7); c.fill(); };
const box = (c, x, y, w, h, f, r = 0) => { c.fillStyle = f; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const poly = (c, pts, f) => { c.fillStyle = f; c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fill(); };
const line = (c, x1, y1, x2, y2, s, w) => { c.strokeStyle = s; c.lineWidth = w; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); };

// 圓角框先畫成圖片再染色。Phaser 的圓角框每一格都會重新拆成上千個三角形，畫面會變慢。
export function plate(scene, x, y, w, h, r, color = 0xffffff, alpha = 1, line = 0) {
  const key = `plate${w}x${h}r${r}l${line}`, p = 2;
  canvas(scene, key, w + p * 2, h + p * 2, 2, c => {
    c.beginPath(); c.roundRect(p, p, w, h, r); c.fillStyle = c.strokeStyle = '#fff';
    if (line) { c.lineWidth = line; c.stroke(); } else c.fill();
  });
  return scene.add.image(x, y, key).setDisplaySize(w + p * 2, h + p * 2).setTint(color).setAlpha(alpha);
}

export function makeTextures(scene) {
  const Q = 3;
  canvas(scene, 'burst', 64, 64, 2, c => { const p = []; for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, r = i % 2 ? 8 : i % 4 ? 20 : 31; p.push([32 + Math.cos(a) * r, 32 + Math.sin(a) * r]); } poly(c, p, 'rgba(255,255,255,.95)'); });
  canvas(scene, 'cell', 88, 88, 2, c => { c.beginPath(); c.roundRect(2, 2, 84, 84, 10); c.fillStyle = 'rgba(255,242,196,.16)'; c.fill(); c.strokeStyle = 'rgba(255,242,196,.3)'; c.lineWidth = 1.5; c.stroke(); });
  canvas(scene, 'chip', 14, 5, 2, c => box(c, 0, 0, 14, 5, '#fff', 1.5));
  canvas(scene, 'ring', 256, 256, 1, c => { c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 22; c.beginPath(); c.arc(128, 128, 112, 0, 7); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 7; c.beginPath(); c.arc(128, 128, 120, 0, 7); c.stroke(); });
  canvas(scene, 'band', 960, 132, 1, c => { const g = c.createLinearGradient(0, 0, 960, 0); g.addColorStop(0, 'rgba(26,15,8,0)'); g.addColorStop(0.3, 'rgba(26,15,8,.66)'); g.addColorStop(0.7, 'rgba(26,15,8,.66)'); g.addColorStop(1, 'rgba(26,15,8,0)'); c.fillStyle = g; c.fillRect(0, 0, 960, 132); });
  canvas(scene, 'puff', 40, 40, 1, c => { const g = c.createRadialGradient(20, 20, 2, 20, 20, 20); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.55, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 40, 40); });
  canvas(scene, 'dot', 32, 32, 1, c => el(c, 16, 16, 16, 16, '#fff'));
  canvas(scene, 'glow', 128, 128, 1, c => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,190,100,1)'); g.addColorStop(0.35, 'rgba(255,150,60,.45)'); g.addColorStop(1, 'rgba(255,120,40,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
  canvas(scene, 'arrow', 30, 8, Q, c => { line(c, 3, 4, 24, 4, '#e8d7b0', 1.8); poly(c, [[23, 1], [30, 4], [23, 7]], '#dfe6ea'); poly(c, [[0, 1], [6, 4], [0, 7]], RED); });
  canvas(scene, 'cloud', 256, 160, 1, c => { for (const [x, y, r] of [[80, 80, 70], [150, 70, 66], [120, 100, 58], [190, 92, 50]]) { const g = c.createRadialGradient(x, y, 4, x, y, r); g.addColorStop(0, 'rgba(20,26,34,.55)'); g.addColorStop(1, 'rgba(20,26,34,0)'); c.fillStyle = g; c.fillRect(0, 0, 256, 160); } });
  canvas(scene, 'vignette', 320, 180, 1, c => { const g = c.createRadialGradient(160, 84, 70, 160, 90, 205); g.addColorStop(0, 'rgba(10,8,6,0)'); g.addColorStop(1, 'rgba(10,8,6,.62)'); c.fillStyle = g; c.fillRect(0, 0, 320, 180); });
  canvas(scene, 'shade', 640, 360, 1, c => { const g = c.createLinearGradient(0, 0, 640, 0); for (let i = 0; i <= 12; i++) { const t = i / 12; g.addColorStop(t * 0.78, `rgba(12,8,7,${(0.88 * (0.5 + 0.5 * Math.cos(t * Math.PI))).toFixed(3)})`); } c.fillStyle = g; c.fillRect(0, 0, 640, 360); });
  canvas(scene, 'wood', 640, 58, 2, c => { const g = c.createLinearGradient(0, 0, 0, 58); g.addColorStop(0, '#3a2a1e'); g.addColorStop(1, '#1f1610'); c.fillStyle = g; c.fillRect(0, 0, 640, 58); let q = 5; const r = () => (q = q * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 420; i++) { const y = r() * 58, x = r() * 640, l = 30 + r() * 160; line(c, x, y, x + l, y + (r() - 0.5) * 2, r() < 0.5 ? 'rgba(0,0,0,.16)' : 'rgba(210,160,110,.05)', 0.5 + r()); } });
}
