// 正式版的圖片和音樂由 boot.js 先載好，放在 window.__PACK；開發時直接從資料夾讀。
import frames from './art/frames.json';
import { FONT } from './art.js';
const dev = import.meta.env.DEV ? import.meta.glob(['./art/*.webp', './music/*.mp3'], { eager: true, query: '?url', import: 'default' }) : null;
const files = dev ? Object.fromEntries(Object.entries(dev).map(([p, u]) => [p.split('/').pop().replace(/\.\w+$/, ''), u])) : window.__PACK;
const SONGS = ['title', 'day', 'dusk', 'night'];
export const song = n => files[n];
export const RES = 1.5;                       // 內部畫面 1920x1080，版面仍以 1280x720 計算
export const VIEW = { w: 1280, h: 720 };
export const TEX = 1 / 1.5;                   // 圖片以 1.5 倍大小算圖，縮回來才會銳利

export function loadArt(scene, done) {
  const names = Object.keys(files).filter(k => !SONGS.includes(k)); let left = names.length;
  for (const key of names) {
    const img = new Image();
    img.onload = () => {
      if (!scene.textures.exists(key)) {
        const t = scene.textures.addImage(key, img);
        for (const [n, [x, y, w, h, ox, oy]] of Object.entries(frames[key] || {})) { const f = t.add(n, 0, x, y, w, h); f.customPivot = true; f.pivotX = ox; f.pivotY = oy; }
      }
      if (!--left) done();
    };
    img.src = files[key];
  }
}
// 圖示用：把圖片縮放到指定大小並置中
export function icon(scene, x, y, key, frame, w, h) {
  const i = scene.add.image(x, y, key, frame).setOrigin(0.5); const s = Math.min(w / i.width, h / i.height); return i.setScale(s);
}
export { FONT };
