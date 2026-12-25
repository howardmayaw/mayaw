import { defineConfig } from 'vite';
import fs from 'node:fs';
import path from 'node:path';

// 圖片和音樂各自包成一個小 .js 檔，由 boot.js 依序載入並更新進度條。
// 這樣 GitHub Pages、itch.io 或直接開檔案都能用，不需要 fetch。
const PACK = [['src/art', '.webp', 'image/webp'], ['src/music', '.mp3', 'audio/mpeg']];
const pack = {
  name: 'pack-assets', apply: 'build', enforce: 'post',
  generateBundle(_, bundle) {
    for (const f of Object.keys(bundle)) if (/\.(webp|mp3)$/.test(f)) delete bundle[f]; // 開發用的原檔不用再放一份
    const main = Object.values(bundle).find(f => f.isEntry), list = [];
    for (const [dir, ext, mime] of PACK) for (const f of fs.readdirSync(dir).filter(f => f.endsWith(ext)).sort()) {
      const key = path.basename(f, ext), data = fs.readFileSync(path.join(dir, f)).toString('base64');
      const code = `(window.__PACK=window.__PACK||{})[${JSON.stringify(key)}]="data:${mime};base64,${data}";`;
      const ref = this.emitFile({ type: 'asset', name: `${key}.js`, source: code }); list.push([this.getFileName(ref), code.length]);
    }
    list.push([main.fileName, main.code.length]);
    const boot = fs.readFileSync('src/boot.js', 'utf8').replace('/*LIST*/[]', JSON.stringify(list));
    const bootFile = this.getFileName(this.emitFile({ type: 'asset', name: 'boot.js', source: boot })); // 檔名帶編碼，更新後才不會抓到舊的快取
    const html = bundle['index.html']; html.source = html.source.replace(/<script type="module"[^>]*><\/script>/, '').replace('</body>', `<script src="./${bootFile}"></script>\n</body>`);
  }
};
export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 2000, rollupOptions: { output: { format: 'iife' } } },
  plugins: [pack]
});
