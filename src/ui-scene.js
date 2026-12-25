import Phaser from 'phaser';
import cfg from '../config/game-balance.json';
import langs from '../config/languages.json';
import * as rules from './battle.js';
import { KINDS } from './battle-scene.js';
import { FONT, plate } from './art.js';
import { RES, TEX, icon } from './assets.js';
import * as sound from './sound.js';

const INK = '#2f2118', GOLD = '#ffe08a', RED = 0xb3262a, DARK = 0x241913;
const WORDS = { pen: 'sheep', house: 'house', spear: 'spear', archer: 'bow' };

export class UiScene extends Phaser.Scene {
  constructor() { super('ui'); }

  create() {
    const shakeName = () => this.registry.get('shake') === false ? '畫面震動：關' : '畫面震動：開';
    this.cameras.main.setZoom(RES).setScroll(-320, -180);
    this.g = this.scene.get('battle'); this.zones = []; this.step = 0;
    this.hud = this.add.container().setVisible(false);
    const on = (e, f) => { this.g.events.on(e, f, this); this.events.once('shutdown', () => this.g.events.off(e, f, this)); };
    on('begin', this.startHud); on('pick', this.onPick); on('say', s => this.toastMsg(s));
    on('built', k => k === 'pen' && this.learn('pen')); on('trained', () => this.learn('train')); on('command', t => this.learn(t === 'point' ? 'move' : t));
    on('alarm', o => { this.toastMsg(`${o.isBuilding ? cfg.buildings[o.kind].name + '被攻擊了' : '頭目快撐不住了'}！按 H 過去看`); this.ping = { x: o.x, y: o.y, until: this.time.now + 5000 }; });
    on('caught', () => { if (!this.gotWild) { this.gotWild = true; this.toastMsg('野羊帶回家了！對面也會來搶'); } });
    on('lost', k => k === 'pen' && this.toastMsg('羊舍被拆了！快回防'));
    on('nearDawn', () => this.showBanner('天快亮了', '再一分鐘。集會所傷得比較輕的一方贏', 2600)); on('phase', this.onPhase); on('over', this.showOver);
    on('pause', p => { if (!p) { this.pauseBox?.destroy(); this.free('pause'); return; } this.pauseBox = this.modal('pause', 460, 400, [this.txt(640, 222, '暫停', 38, INK, true), this.button('pause', 640, 306, 250, 58, '繼續', () => this.g.togglePause()), this.button('pause', 640, 382, 250, 58, '重新開始', c => { if (c.sure) return this.g.again(); c.sure = true; c.label.setText('再按一次就重來'); }, 0x7a5a3c, 22), this.button('pause', 640, 458, 250, 58, shakeName(), c => { this.registry.set('shake', this.registry.get('shake') === false); c.label.setText(shakeName()); }, 0x4a3426, 21)]); });
    on('mute', () => this.muteTxt?.setText(sound.isMuted() ? '聲音：關' : '聲音：開'));
    this.showTitle();
  }

  txt(x, y, s, size, color = '#ffffff', bold) {
    const t = this.add.text(x, y, s, { fontFamily: FONT, fontSize: size, color, align: 'center', fontStyle: bold ? 'bold' : '', lineSpacing: 4 }).setOrigin(0.5).setResolution(2);
    if (color === '#ffffff' || color === GOLD) t.setStroke('#24160d', Math.max(3, size / 6)); return t;
  }
  zone(tag, x, y, w, h) { const z = { tag, x: x - w / 2, y: y - h / 2, w, h }; this.zones.push(z); return z; }
  free(tag) { this.zones = this.zones.filter(z => z.tag !== tag); }
  covers(p) { const x = p.x / RES, y = p.y / RES; return this.zones.some(z => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h); }

  button(tag, x, y, w, h, label, fn, color = RED, size = 24) {
    const c = this.add.container(x, y), low = plate(this, 0, 4, w, h, 10, 0x140c07, 0.45), bg = plate(this, 0, 0, w, h, 10, color);
    c.paint = (over, on) => bg.setTint(on ? 0xe09a2c : over ? Phaser.Display.Color.ValueToColor(color).lighten(12).color : color);
    c.paint(false); c.label = this.txt(0, 0, label, size, '#fff6e2', true); c.add([low, bg, c.label]);
    c.setSize(w, h).setInteractive({ useHandCursor: true }).on('pointerover', () => c.paint(true, c.on1)).on('pointerout', () => c.paint(false, c.on1)).on('pointerdown', p => { if (p.leftButtonDown()) { sound.unlock(); fn(c); } });
    this.zone(tag, x, y, w, h); return c;
  }
  modal(tag, w, h, kids, y = 360) {
    this.zone(tag, 640, 360, 1280, 720);
    const g = this.add.graphics().fillStyle(0x0e0805, 0.5).fillRect(0, 0, 1280, 720).fillStyle(0xf8ecd2).fillRoundedRect(640 - w / 2, y - h / 2, w, h, 18);
    return this.add.container(0, 0, [g, ...kids]).setDepth(50);
  }

  showTitle() {
    const lang = () => langs.list.find(l => l.key === (this.registry.get('lang') || 'amis'));
    const box = this.add.container(0, 0); this.zone('title', 640, 360, 1280, 720);
    const shade = this.add.image(0, 0, 'shade').setOrigin(0).setDisplaySize(1280, 720);
    const art = () => 'title-' + lang().outfit, pic = this.add.image(640, 360, art()).setDisplaySize(1300, 731);
    const word = this.txt(76, 262, '', 25, GOLD, true).setOrigin(0, 0.5);
    box.add([pic, shade, this.txt(70, 150, '戰羽', 122, '#ffffff', true).setOrigin(0, 0.5), this.txt(76, 226, '縱谷部落戰記', 30, '#ffffff', true).setOrigin(0, 0.5), word,
      this.txt(76, 320, '養羊、蓋部落、練勇士。\n趁天還沒亮，拆掉對面的集會所。', 24, '#ffffff').setOrigin(0, 0.5).setAlign('left'),
      this.txt(76, 392, '我們的部落說哪一種話？', 21, '#ffffff', true).setOrigin(0, 0.5)]);
    const chips = langs.list.map((l, i) => this.button('t', 160 + i % 2 * 190, 436 + (i >> 1) * 54, 178, 44, l.name, () => { this.registry.set('lang', l.key); paint(); }, 0x5a4030, 19));
    box.add(this.txt(484, 392, '難度', 21, '#ffffff', true).setOrigin(0, 0.5));
    const lv = [['normal', '一般'], ['hard', '困難']].map(([k, n], i) => { const c = this.button('t', 548, 436 + i * 54, 128, 44, n, () => { this.registry.set('level', k); paint(); }, 0x5a4030, 19); c.k = k; return c; });
    const go = this.button('t', 245, 606, 340, 74, '開戰', () => { this.g.lang = lang(); this.g.level = this.registry.get('level') || 'normal'; box.destroy(); this.free('t'); this.free('title'); this.g.begin(); }, RED, 34);
    box.add([...chips, ...lv, go, this.txt(76, 686, '需要電腦的滑鼠和鍵盤。兩個部落都是虛構的。', 16, '#ffffff').setOrigin(0, 0.5)]);
    const paint = () => { const l = lang(); chips.forEach((c, i) => { c.on1 = langs.list[i] === l; c.paint(false, c.on1); }); lv.forEach(c => { c.on1 = c.k === (this.registry.get('level') || 'normal'); c.paint(false, c.on1); }); word.setText(`${l.w.village}  部落　·　${l.w.sheep}  羊`); pic.setTexture(art()); sound.say(l, 'village'); };
    paint(); this.tweens.add({ targets: pic, scale: pic.scale * 1.035, duration: 14000, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }

  startHud() {
    const L = this.g.lang, h = this.hud.setVisible(true);
    const top = [plate(this, 171, 38, 318, 56, 12, DARK, 0.78), plate(this, 640, 38, 300, 56, 12, DARK, 0.78)];
    this.sheepTxt = this.txt(66, 38, '', 30, GOLD, true).setOrigin(0, 0.5); this.popTxt = this.txt(172, 38, '', 21).setOrigin(0, 0.5);
    this.phaseTxt = this.txt(640, 28, '', 22, '#ffffff', true); this.hpBar = this.add.graphics();
    this.muteTxt = null; const mute = this.button('hud', 1206, 38, 124, 44, sound.isMuted() ? '聲音：關' : '聲音：開', () => this.g.toggleMute(), 0x4a3426, 18); this.muteTxt = mute.label;
    const pause = this.button('hud', 1090, 38, 92, 44, '暫停', () => this.g.togglePause(), 0x4a3426, 18);
    h.add([...top, icon(this, 40, 38, 'props', 'sheep0w0', 46, 40), this.sheepTxt, this.popTxt, this.phaseTxt, this.hpBar, mute, pause]);
    // 下方操作列
    this.zone('hud', 640, 664, 1280, 116); h.add([this.add.image(0, 606, 'wood').setOrigin(0).setDisplaySize(1280, 116), this.add.graphics().fillStyle(0x000000, 0.35).fillRect(0, 600, 1280, 6).fillStyle(RED).fillRect(0, 604, 1280, 3).fillStyle(0xe8dcc4, 0.8).fillRect(0, 607, 1280, 1)]);
    this.cards = [];
    const card = (i, x, key, kind, unit, fn) => {
      const d = unit ? cfg.units[kind] : cfg.buildings[kind], c = this.add.container(x, 663), bg = plate(this, 0, 0, 116, 102, 9), rim = plate(this, 0, 0, 116, 102, 9, 0xffffff, 1, 2);
      c.paint = (over, on) => { bg.setTint(on ? 0xe09a2c : over ? 0x6b4d38 : 0x4a3426); rim.setTint(on ? 0xffe6a8 : 0x7a5c44); };
      const pic = unit ? icon(this, -24, -8, `${L.outfit}-${kind}`, kind === 'archer' ? 'attack2_45' : 'idle0_45', 62, 70) : icon(this, -22, -9, 'props', kind === 'fence' ? 'fence-ew0' : kind + '0', kind === 'tower' ? 60 : 66, 62);
      const w = WORDS[kind] ? L.w[WORDS[kind]].split(' / ')[0] : '';
      c.add([bg, rim, pic, this.txt(-50, -40, key, 15, GOLD, true), this.txt(26, -16, `${d.cost}`, 25, GOLD, true), icon(this, 47, -16, 'props', 'sheep0w0', 25, 20), this.txt(26, 8, unit ? '' : '', 14), this.txt(0, w ? 23 : 33, d.name, 17, '#ffffff', true), this.txt(0, 41, w, 15, '#f3dcae')]);
      if (unit) { c.qty = this.txt(26, 5, '', 15, '#ffffff'); c.add(c.qty); }
      c.setSize(116, 102).setInteractive({ useHandCursor: true }).on('pointerover', () => { c.over = true; }).on('pointerout', () => { c.over = false; this.tip.setText(''); }).on('pointerdown', p => { if (p.leftButtonDown()) fn(); else if (unit && p.rightButtonDown() && rules.cancelTrain(this.g.b, 0, kind)) { sound.sfx.order(); this.toastMsg(`取消一名${d.name}，羊退回來了`); } });
      Object.assign(c, { kind, unit, cost: d.cost }); h.add(c); this.cards.push(c);
    };
    KINDS.forEach((k, i) => card(i, 284 + i * 122, String(i + 1), k, false, () => this.g.choose(k)));
    card(5, 912, 'Q', 'spear', true, () => this.g.train('spear')); card(6, 1034, 'E', 'archer', true, () => this.g.train('archer'));
    this.atk = this.button('hud', 1186, 628, 168, 32, '進攻 G', () => this.g.command('attack'), RED, 17); this.def = this.button('hud', 1186, 663, 168, 32, '防守 F', () => this.g.command('hold'), 0x3f5a72, 17);
    this.cryBtn = this.button('hud', 1186, 698, 168, 32, '戰吼 空白鍵', () => this.g.cry(), 0x8a5a14, 17); h.add([this.atk, this.def, this.cryBtn]);
    const land = this.add.image(12, 621, 'ground').setOrigin(0).setDisplaySize(200, 84); this.map = this.add.graphics(); this.mapBack = this.add.graphics(); h.add([this.mapBack, land, this.map]); this.mapBack.fillStyle(0x0e0a07).fillRect(9, 618, 206, 90);
    const mz = this.add.zone(112, 663, 200, 86).setInteractive(); const go = p => { if (!p.isDown) return; this.g.look((p.x / RES - 12) / 200 * rules.WORLD.w, (p.y / RES - 621) / 84 * rules.WORLD.h); }; mz.on('pointerdown', go).on('pointermove', go);
    h.add(this.button('hud', 62, 588, 100, 28, '回部落 H', () => this.g.goHome(), 0x4a3426, 15));
    this.tip = this.txt(640, 588, '', 19); this.hint = this.txt(640, 104, '', 25, GOLD, true); this.adviceTxt = this.txt(640, 104, '', 23, GOLD, true); this.nudge = plate(this, this.cards[1].x, this.cards[1].y, 122, 108, 11, 0xffe08a, 0, 4); this.lastSheep = this.g.b.teams[0].sheep; this.full = false; this.toast = this.txt(640, 150, '', 24, '#ffffff', true).setAlpha(0);
    this.banner = this.add.container(640, 218).setAlpha(0); this.bannerTxt = this.txt(0, 0, '', 44, '#ffffff', true); this.bannerSub = this.txt(0, 48, '', 24, GOLD, true); const band = this.add.image(0, 20, 'band').setScale(1, 0.86); this.banner.add([band, this.bannerTxt, this.bannerSub]);
    h.add([this.nudge, this.adviceTxt, this.tip, this.hint, this.toast, this.banner]);
    this.did = new Set(this.registry.get('demo') ? ['pen', 'train', 'move', 'attack'] : []); this.learn();
    this.showBanner(L.w.village.split(' / ')[0], '守住我們的部落', 1500);
  }

  // 教學：做過的就不再提，順序不同也沒關係
  learn(what) {
    if (what) { if (this.did.has(what)) return; this.did.add(what); }
    const next = ['pen', 'train', 'move', 'attack'].find(k => !this.did.has(k)), late = next === 'move' || next === 'attack';
    this.hint.setText({ pen: '先點下面的「羊舍」，再點亮起來的空地', train: '按 Q 訓練長矛勇士', move: '點一下草地，隊伍就會過去。中央草原有野羊可以搶', attack: '人夠多了就按 G 進攻，或直接點對面的房子' }[next] || '');
    this.hintT?.remove(); if (late) this.hintT = this.time.delayedCall(11000, () => this.hint.setText(''));
  }
  // 羊變多時，讓左上角的數字跳一下，地圖上就不用一直飄字
  gainPop(n) {
    this.tweens.killTweensOf(this.sheepTxt); this.sheepTxt.setScale(1.28); this.tweens.add({ targets: this.sheepTxt, scale: 1, duration: 260, ease: 'Back.out' });
    if (n > 1) { const t = this.txt(100, 84, `+${n}`, 24, GOLD, true); this.hud.add(t); this.tweens.add({ targets: t, y: 68, alpha: 0, delay: 500, duration: 500, onComplete: () => t.destroy() }); }
  }
  // 卡住的時候告訴玩家下一步：人住滿了、隊伍滿了、羊太多沒有用
  advise(b, T, used, cap) {
    const building = b.buildings.some(o => o.team === 0 && o.kind === 'house' && !o.done);
    let s = '', kind = null;
    if (used >= rules.POP_MAX) s = T.order.type === 'attack' ? '' : '隊伍滿了，按 G 進攻';
    else if (used >= cap) { if (building) s = '家屋快蓋好了，等一下就能再練兵'; else { s = T.sheep >= cfg.buildings.house.cost ? '人住滿了！按 2 蓋家屋，才能再練兵' : '人住滿了，存 5 隻羊蓋家屋'; kind = 'house'; } }
    else if (T.sheep >= 25) s = '羊很多了，拿去練勇士或蓋房子';
    if (this.hint.text || this.bannerOn) s = '';
    if (this.adviceTxt.text !== s) this.adviceTxt.setText(s);
    this.popTxt.setScale(used >= cap && !building ? 1 + Math.sin(this.time.now / 160) * 0.05 : 1);
    this.nudge.setAlpha(kind && s ? 0.55 + Math.sin(this.time.now / 160) * 0.45 : 0);
  }
  toastMsg(s) { this.tweens.killTweensOf(this.toast); this.toast.setText(s).setAlpha(1); this.tweens.add({ targets: this.toast, alpha: 0, delay: 1700, duration: 400 }); }
  showBanner(a, b, ms) { this.bannerOn = true; this.bannerT?.remove(); this.bannerT = this.time.delayedCall(ms + 500, () => { this.bannerOn = false; }); this.bannerTxt.setText(a); this.bannerSub.setText(b); this.tweens.killTweensOf(this.banner); this.banner.setAlpha(0).setScale(1.25); this.tweens.add({ targets: this.banner, alpha: 1, scale: 1, duration: 260, ease: 'Back.out' }); this.tweens.add({ targets: this.banner, alpha: 0, delay: ms + 260, duration: 500 }); }
  onPhase(p) { const w = this.g.lang.w; this.showBanner(p === 1 ? w.fight.split(' / ')[0] : w.dark.split(' / ')[0], p === 1 ? '黃昏了，他們要來真的' : '天黑了，倒下的人不會再笑著爬起來', 2300); if (p === 2) this.time.delayedCall(16000, () => this.g.mode === 'play' && this.toastMsg('他們的眼睛凹陷，手臂很細……他們多久沒吃飯了？')); }
  onPick(k) { this.tip?.setText(k ? `${cfg.buildings[k].name}：${cfg.buildings[k].desc}　（右鍵取消）` : ''); }

  update() {
    if (!this.hud.visible || !this.g.b) return;
    const b = this.g.b, T = b.teams[0], used = rules.popUsed(b, 0), cap = rules.popCap(b, 0), ph = rules.phaseOf(b);
    if (T.sheep > this.lastSheep) this.gainPop(T.sheep - this.lastSheep); this.lastSheep = T.sheep;
    this.sheepTxt.setText(`${T.sheep}`); this.advise(b, T, used, cap); this.popTxt.setText(`勇士 ${used} / ${cap}`);
    const full = used >= cap; if (full !== this.full) { this.full = full; this.popTxt.setColor(full ? '#ff9a7a' : '#ffffff'); }
    this.phaseTxt.setText(`${cfg.phases[ph].name}　${Math.floor(b.time / 60)}:${String(Math.floor(b.time % 60)).padStart(2, '0')}`);
    const f = t => { const m = rules.mainOf(b, t); return m ? m.hp / m.max : 0; }, q = this.hpBar.clear();
    q.fillStyle(0x000000, 0.5).fillRect(504, 48, 132, 9).fillRect(644, 48, 132, 9).fillStyle(0xe8603c).fillRect(504 + 132 * (1 - f(0)), 48, 132 * f(0), 9).fillStyle(0x7fa6c8).fillRect(644, 48, 132 * f(1), 9);
    for (const c of this.cards) {
      const ok = c.unit ? !rules.whyNotTrain(b, 0, c.kind) : T.sheep >= c.cost; c.setAlpha(ok || this.g.pick === c.kind ? 1 : 0.5); c.paint(c.over, this.g.pick === c.kind);
      // 滑到卡片上：現在不能用的話，直接說差什麼
      if (c.over && !this.g.pick) { const d = c.unit ? cfg.units[c.kind] : cfg.buildings[c.kind], why = c.unit ? rules.whyNotTrain(b, 0, c.kind) : T.sheep < c.cost ? `還差 ${c.cost - T.sheep} 隻羊` : '', q = c.unit && T.queue[c.kind === 'archer' ? 'range' : 'main'].length; const s = `${d.name}：${c.unit ? `體力 ${d.hp}，攻擊 ${d.damage}` : d.desc}${why ? `（${why}）` : q ? '（按右鍵取消一名）' : ''}`; if (this.tip.text !== s) this.tip.setText(s); }
      if (c.unit) { const n = T.queue[c.kind === 'archer' ? 'range' : 'main'].length; c.qty.setText(n ? `訓練 ${n}` : ''); }
    }
    const o = T.order.type; for (const [btn, k] of [[this.atk, 'attack'], [this.def, 'hold']]) if (btn.on1 !== (o === k)) { btn.on1 = o === k; btn.paint(false, btn.on1); }
    const hero = b.units.find(u => u.team === 0 && u.kind === 'hero'), cd = Math.ceil(T.cryAt - b.time);
    this.cryBtn.label.setText(!hero ? `頭目休息 ${Math.max(0, Math.ceil(T.heroAt - b.time))}` : cd > 0 ? `戰吼 ${cd}` : '戰吼 空白鍵'); this.cryBtn.setAlpha(hero && cd <= 0 ? 1 : 0.6);
    const k = 200 / rules.WORLD.w, m = this.map.clear(), at = (x, y) => [12 + x * k, 621 + y * k];
    // 小地圖的點只有幾像素大，用兩個長方形疊成圓點就夠
    const dot = (x, y, r) => m.fillRect(x - r, y - r * 0.55, r * 2, r * 1.1).fillRect(x - r * 0.55, y - r, r * 1.1, r * 2);
    for (const x of b.buildings) m.fillStyle(x.team ? 0x7fa6c8 : 0xe8603c).fillRect(at(x.x)[0] - 3, 621 + x.y * k - 3, x.kind === 'main' ? 9 : 5, x.kind === 'main' ? 9 : 5);
    for (const u of b.units) { m.fillStyle(u.team ? 0xcfe2f2 : 0xffd23c); dot(...at(u.x, u.y), u.kind === 'hero' ? 3.2 : 1.9); }
    m.fillStyle(0xffffff); for (const s of b.wild) dot(...at(s.x, s.y), 2);
    if (this.ping && this.time.now < this.ping.until) { const [x, y] = at(this.ping.x, this.ping.y), r = 5 + (this.time.now / 60) % 9; m.lineStyle(2, 0xff3b2a, 1).strokeRect(x - r, y - r, r * 2, r * 2); }
    m.lineStyle(1.5, 0xffffff, 0.9).strokeRect(12 + this.g.vx * k, 621 + this.g.vy * k, 1280 * k, 606 * k);
  }

  // 結局：整張大圖，文字放在左邊
  ending(pic, kids) {
    this.free('end'); this.endBox?.destroy(); this.zone('end', 640, 360, 1280, 720);
    const img = this.add.image(640, 360, 'end-' + pic).setDisplaySize(1300, 731), k = img.scaleX, veil = this.add.rectangle(640, 360, 1290, 730, 0x0c0705);
    this.endBox = this.add.container(0, 0, [img, this.add.image(0, 0, 'shade').setOrigin(0).setDisplaySize(1500, 720), ...kids, veil]).setDepth(50);
    this.tweens.add({ targets: veil, alpha: 0, duration: 900 }); this.tweens.add({ targets: img, scale: k * 1.05, duration: 16000, ease: 'Sine.out' });
  }
  left(y, s, size, color = '#ffffff', bold) { return this.txt(76, y, s, size, color, bold).setOrigin(0, 0.5).setAlign('left'); }
  stats() {
    const T = this.g.b.teams[0], t = this.g.b.over.time;
    return [['作戰時間', `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`], ['野羊', T.caught], ['搶來的羊', T.stolen], ['倒下的勇士', T.lost], ['草原上的燈', this.g.lamps.length]]
      .flatMap(([a, b], i) => [this.txt(76 + i * 104, 424, String(b), 32, GOLD, true).setOrigin(0, 0.5), this.txt(76 + i * 104, 458, a, 16, '#ffffff').setOrigin(0, 0.5)]);
  }
  foot() { return [this.left(664, langs.source, 13), this.left(686, `目前語言：${this.g.lang.name}`, 13)]; }
  showOver(winner) {
    this.hud.setVisible(false); this.free('hud');
    const w = this.g.lang.w;
    if (winner) { sound.music('night'); return void this.ending('lose', [this.left(176, this.g.b.over.dawn ? '天亮了' : '集會所倒了', 60, '#ffffff', true), this.left(252, this.g.b.over.dawn ? '我們的集會所傷得比較重，他們先回家了。' : '他們帶走了羊，留下一片安靜。', 25), ...this.stats(), this.button('end', 206, 560, 260, 66, '再戰一次', () => this.g.again()), ...this.foot()]); }
    sound.music('night');
    this.ending('yield', [
      this.left(160, '他們的頭目放下了矛', 48, '#ffffff', true), this.left(246, '對面的羊舍早就空了，\n屋子裡全是餓著肚子的孩子。', 25), this.left(312, `${w.hungry}（餓）`, 25, GOLD, true), this.left(400, '你要怎麼做？', 27, '#ffffff', true),
      this.button('end', 246, 472, 340, 84, `${w.share.split(' / ')[0]}\n分羊給他們`, () => this.finish(true), 0x2f7a4c, 23), this.button('end', 246, 572, 340, 84, '全部帶走\n戰利品是我們的', () => this.finish(false), RED, 23)]);
    sound.say(this.g.lang, 'hungry');
  }
  finish(share) {
    const w = this.g.lang.w; sound.say(this.g.lang, share ? 'thanks' : 'happy'); sound.music(share ? 'title' : 'night');
    this.ending(share ? 'share' : 'take', [
      this.left(160, share ? '兩個部落，\n一起圍籬笆' : '勝利', share ? 50 : 60, '#ffffff', true), this.left(share ? 256 : 236, share ? `${w.thanks.split(' / ')[0]}（謝謝）` : `${w.happy.split(' / ')[0]}（高興）`, 28, GOLD, true),
      this.left(328, share ? '隔天早上，兩邊的羊混在一起，\n誰也分不清是誰的。' : '羊舍滿了。\n只是那天晚上，草原上的燈亮了很久。', 24), ...this.stats(), this.button('end', 206, 560, 260, 66, '再戰一次', () => this.g.again()), ...this.foot()]);
  }
}
