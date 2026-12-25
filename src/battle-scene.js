import Phaser from 'phaser';
import cfg from '../config/game-balance.json';
import langs from '../config/languages.json';
import * as rules from './battle.js';
import { createAi, think } from './ai.js';
import { makeTextures, FONT } from './art.js';
import { RES, VIEW, TEX, loadArt } from './assets.js';
import * as sound from './sound.js';
import { createEffects } from './effects.js';

// 一天的光線：白天、金黃的傍晚、深藍的夜
const SKY = [[0, 0xffffff], [80, 0xfff6e2], [115, 0xffd6a6], [165, 0xf4b08a], [205, 0xc98f95], [235, 0x7d83b4], [280, 0x626fa8], [415, 0x626fa8], [470, 0xe0b0a4], [9999, 0xffd9bd]];
export const KINDS = ['pen', 'house', 'range', 'tower', 'fence'];
const TOP = { main: 165, tower: 158, range: 88, house: 98, pen: 64, fence: 84 };  // 血條高度
const SQUASH = 0.57, STRIDE = 74;                    // 走一個循環前進的距離，腳才不會滑

export class BattleScene extends Phaser.Scene {
  constructor() { super('battle'); }

  create() {
    makeTextures(this);
    this.cameras.main.setZoom(RES); this.look(120, 180, true);
    if (this.textures.exists('ground')) return this.setup();
    const t = this.add.text(VIEW.w / 2 + 120, VIEW.h / 2 + 180, '載入中…', { fontFamily: FONT, fontSize: 26, color: '#e9dcc0' }).setOrigin(0.5).setResolution(2);
    loadArt(this, () => { t.destroy(); this.setup(); });
  }

  setup() {
    this.ready = true;
    this.lang = langs.list.find(l => l.key === this.registry.get('lang')) || langs.list[0];
    this.level = this.registry.get('level') || 'normal';
    this.mode = 'title'; this.acc = 0; this.pick = null; this.views = new Map(); this.sheepViews = new Map(); this.ruins = [];
    this.b = rules.createBattle(cfg, this.level);
    const { w, h } = rules.WORLD;
    this.add.image(0, 0, 'ground').setOrigin(0).setDisplaySize(w, h);
    this.plants();
    this.clouds = [0, 1, 2, 3].map(i => this.add.image(i * 760, 200 + i % 2 * 480, 'cloud').setScale(3.4 + i % 3, 2.6).setAlpha(0.3).setDepth(5900));
    this.grid = this.add.graphics().setDepth(1); this.cells = Array.from({ length: 81 }, (_, i) => { const p = rules.cellCenter(0, i % 9, Math.floor(i / 9)); return this.add.image(p.x, p.y, 'cell').setDisplaySize(88, 88).setDepth(1).setVisible(false); });
    this.ghost = this.add.image(0, 0, 'props', 'house0').setVisible(false).setAlpha(0.75).setDepth(5000).setScale(TEX);
    this.flag = this.add.image(0, 0, 'ring').setTint(0xffe08a).setAlpha(0).setDepth(2);
    this.under = this.add.graphics().setDepth(4); this.trails = this.add.graphics().setDepth(3699); this.fx = createEffects(this); this.sway = { x: 0, y: 0 };
    this.shotViews = []; this.bars = this.add.graphics().setDepth(4000);
    this.sky = this.add.rectangle(960, 540, 1300, 740, 0xffffff).setScrollFactor(0).setBlendMode('MULTIPLY').setDepth(6000);
    this.warm = this.add.image(960 + 430, 540 - 330, 'glow').setScrollFactor(0).setBlendMode('ADD').setScale(11, 8).setAlpha(0).setDepth(6050);
    this.add.image(960, 540, 'vignette').setScrollFactor(0).setDisplaySize(1300, 740).setAlpha(0.5).setDepth(6200);
    this.glows = []; this.lamps = []; this.fires = [];

    this.look(0, 180, true);
    this.controls();
    this.input.on('pointerdown', p => { sound.unlock(); if (this.mode === 'title') sound.music('title'); this.press(p); });
    this.input.on('pointermove', p => this.drag(p)); this.input.on('pointerup', p => this.release(p)); this.input.on('pointerupoutside', () => { this.grip = null; });
    this.input.on('wheel', (p, o, dx, dy) => { if (this.mode === 'play') this.look(this.vx + (dx || dy) * 0.8, this.vy, true); });
    this.scene.launch('ui'); sound.music('title');
    const l = document.getElementById('load'); if (l) { l.style.opacity = 0; setTimeout(() => l.remove(), 600); }
    this.draw(0);
  }

  // 鍵盤看「按鍵的位置」而不是打出來的字，所以開著注音輸入法也能玩
  controls() {
    this.held = new Set(); const map = { KeyQ: () => this.train('spear'), KeyE: () => this.train('archer'), KeyF: () => this.command('hold'), KeyG: () => this.command('attack'), Space: () => this.cry(), KeyH: () => this.goHome(), Escape: () => this.pick ? this.choose(null) : this.togglePause(), KeyP: () => this.togglePause(), KeyM: () => this.toggleMute() };
    KINDS.forEach((k, i) => { map['Digit' + (i + 1)] = map['Numpad' + (i + 1)] = () => this.choose(k); });
    const down = e => { if (e.ctrlKey || e.metaKey || e.altKey) return; this.held.add(e.code); if (/^(Space|Arrow)/.test(e.code)) e.preventDefault(); if (!e.repeat) map[e.code]?.(); };
    const up = e => this.held.delete(e.code), blur = () => { this.held.clear(); this.grip = null; };
    // 切到別的分頁就自動暫停、音樂停下來，回來再自己按繼續
    const hide = () => { blur(); if (document.hidden && this.mode === 'play') this.togglePause(); sound.sleep(document.hidden); };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', blur); document.addEventListener('visibilitychange', hide);
    this.events.once('shutdown', () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur); document.removeEventListener('visibilitychange', hide); });
  }
  // H：剛被攻擊就回去看出事的地方，平常回集會所
  goHome() { const a = this.alarm; if (a && this.b.time - a.t < 12) { this.look(a.x, a.y); this.alarm = null; } else this.look(0, 180, true); }

  // 鏡頭：vx、vy 是畫面左上角在地圖上的位置
  look(x, y, corner) {
    if (!corner) { x -= VIEW.w / 2; y -= VIEW.h / 2 - 40; }
    this.vx = Phaser.Math.Clamp(x, 0, rules.WORLD.w - VIEW.w); this.vy = Phaser.Math.Clamp(y, 0, rules.WORLD.h - VIEW.h + 114);
    const s = this.sway || { x: 0, y: 0 }; this.cameras.main.setScroll(this.vx - VIEW.w * (RES - 1) / 2 + s.x, this.vy - VIEW.h * (RES - 1) / 2 + s.y);
  }
  seen(o, m = 60) { return o.x > this.vx - m && o.x < this.vx + VIEW.w + m && o.y > this.vy - m && o.y < this.vy + VIEW.h + m; }
  world(p) { return { x: this.vx + p.x / RES, y: this.vy + p.y / RES }; }
  prop(x, y, frame, depth = y) { return this.add.image(x, y, 'props', frame).setScale(TEX).setDepth(depth); }

  // 樹林圍住草原；草原上的芒草和石頭不擋路
  plants() {
    const r = new Phaser.Math.RandomDataGenerator(['zhanyu-3']), { w, h } = rules.WORLD, flat = [];
    for (let x = -20, i = 0; x < w + 60; x += r.between(74, 128), i++) flat.push([x, r.between(6, 44), r.pick(['tree', 'tree', 'tree2', 'palm', 'tree']), r.realInRange(0.62, 0.86)]);
    for (let x = 10; x < w; x += r.between(120, 230)) flat.push([x, r.between(52, 76), r.pick(['bush', 'grass', 'bush', 'rock']), r.realInRange(0.8, 1.15)]);
    for (let x = 0; x < w; x += r.between(60, 130)) flat.push([x, r.between(1090, 1112), r.pick(['bush', 'bush', 'grass', 'tree2']), r.realInRange(0.8, 1.1)]);
    for (const [x, y] of [[905, 230], [930, 246], [1010, 830], [1650, 250], [1625, 268], [1560, 840], [1095, 330], [1470, 745], [1180, 930], [1385, 180], [960, 640], [1605, 455], [1120, 705], [1445, 330]]) flat.push([x + r.between(-14, 14), y + r.between(-10, 10), 'grass', r.realInRange(0.62, 0.95)]);
    for (const [x, y] of [[1052, 860], [1512, 236], [1210, 235], [1340, 900], [986, 452], [1580, 640]]) flat.push([x, y, 'rock', r.realInRange(0.7, 1.2)]);
    this.leaves = flat.map(([x, y, k, s]) => { const i = this.prop(x, y, k).setFlipX(r.frac() < 0.5 && k === 'grass'); return i.setScale(TEX * s).setTint(k === 'rock' ? 0xffffff : Phaser.Display.Color.GetColor(r.between(222, 255), r.between(228, 255), r.between(205, 240))); });
    this.wind = this.leaves.filter(i => i.frame.name === 'grass' || i.frame.name === 'palm');
  }

  begin() { sound.unlock(); sound.setMood(0); this.mode = 'play'; this.ai = createAi(1, cfg.ai[this.level]); this.demo = this.registry.get('demo') && createAi(0, { think: 0.9, firstAttack: 80, army: [8, 12, 16] }); this.b = rules.createBattle(cfg, this.level); this.clearViews(); this.look(0, 180, true); this.events.emit('begin'); sound.say(this.lang, 'village'); }
  clearViews() { for (const m of [this.views, this.sheepViews]) { for (const v of m.values()) v.destroy(); m.clear(); } for (const g of [...this.glows, ...this.lamps, ...this.ruins]) g.destroy(); this.glows = []; this.lamps = []; this.ruins = []; }
  again() { this.scene.stop('ui'); this.scene.restart(); }
  toggleMute() { sound.setMuted(!sound.isMuted()); this.events.emit('mute'); }
  togglePause() { if (this.mode === 'play') this.mode = 'pause'; else if (this.mode === 'pause') this.mode = 'play'; else return; sound.duck(this.mode === 'pause'); this.events.emit('pause', this.mode === 'pause'); }

  choose(kind) { if (this.mode !== 'play') return; this.pick = this.pick === kind ? null : kind; if (this.pick && this.vx > 420) this.look(0, 180, true); // 看著別處時要蓋房子，先把畫面帶回家
    this.events.emit('pick', this.pick); }
  train(kind) {
    if (this.mode !== 'play') return;
    const why = rules.whyNotTrain(this.b, 0, kind);
    if (why) { sound.sfx.no(); this.events.emit('say', why); } else { rules.train(this.b, 0, kind); sound.sfx.train(); this.events.emit('trained'); }
  }
  command(type, x, y, focus) {
    if (this.mode !== 'play') return;
    rules.order(this.b, 0, type, x, y, focus); sound.sfx.order(); this.events.emit('command', type);
    if (type === 'point') { this.tweens.killTweensOf(this.flag); this.flag.setTint(focus ? 0xff6a4a : 0xffe08a).setPosition(x, y).setAlpha(1).setScale(focus ? 0.8 : 0.3, focus ? 0.46 : 0.17); this.tweens.add({ targets: this.flag, alpha: 0, scaleX: 0.08, scaleY: 0.045, duration: 620 }); }
  }
  cry() { if (this.mode === 'play' && !rules.warCry(this.b, 0)) sound.sfx.no(); }

  // 滑鼠：點一下是下命令，按住拖曳是移動畫面。拖曳不會把隊伍叫走
  press(p) {
    this.grip = null; if (this.mode !== 'play' || this.scene.get('ui').covers(p)) return;
    const w = this.world(p), right = p.rightButtonDown();
    if (this.pick) return right ? this.choose(null) : this.place(w);
    if (right) { const o = this.b.buildings.find(o => !o.team && !o.done && rules.edge(o, w.x, w.y).d < 12); if (o) { rules.cancelBuild(this.b, o); sound.sfx.order(); return; } return this.go(w); }
    this.grip = { x: p.x, y: p.y, vx: this.vx, vy: this.vy, moved: false };
  }
  drag(p) {
    if (this.mode !== 'play') return; const w = this.world(p);
    if (p.isDown && this.pick === 'fence' && !this.scene.get('ui').covers(p)) { const c = rules.cellAt(0, w.x, w.y); if (c && rules.build(this.b, 0, 'fence', c.c, c.r)) sound.sfx.build(); return; } // 竹圍可以按住拖一整排
    const g = this.grip; if (!g || !p.isDown) { this.input.setDefaultCursor(!this.pick && !this.scene.get('ui').covers(p) && this.enemyAt(w) ? 'crosshair' : 'default'); return; }
    const dx = p.x - g.x, dy = p.y - g.y; if (!g.moved && Math.hypot(dx, dy) < 14) return;
    g.moved = true; this.look(g.vx - dx / RES, g.vy - dy / RES, true);
  }
  release(p) { const g = this.grip; this.grip = null; if (g && !g.moved && this.mode === 'play') this.go(this.world(p)); }
  enemyAt(w) { return this.b.buildings.find(o => o.team && (rules.edge(o, w.x, w.y).d < 6 || (Math.abs(w.x - o.x) < o.r && w.y < o.y && w.y > o.y - TOP[o.kind] * 0.8 && o.kind !== 'fence'))); }
  // 點空地是移動，點對方的房子是集中攻擊那一間
  go(w) { const o = this.enemyAt(w); if (!o) return this.command('point', w.x, w.y); this.command('point', o.x, o.y, o); this.events.emit('say', `集中攻擊：${cfg.buildings[o.kind].name}`); }
  place(w) {
    const c = rules.cellAt(0, w.x, w.y);
    if (this.b.teams[0].sheep < cfg.buildings[this.pick].cost) { sound.sfx.no(); return this.events.emit('say', '羊不夠'); }
    if (!c || !rules.build(this.b, 0, this.pick, c.c, c.r)) { sound.sfx.no(); return this.events.emit('say', '這裡不能蓋'); }
    sound.sfx.build(); this.events.emit('built', this.pick);
    if (!this.held.has('ShiftLeft') && !this.held.has('ShiftRight') && this.pick !== 'fence') this.choose(this.pick);
  }

  update(_, ms) {
    if (!this.ready) return;
    const dt = Math.min(ms / 1000, 0.1), k = (a, b) => this.held.has(a) || this.held.has(b); let x = this.vx, y = this.vy;
    if (this.mode === 'play') {
      const s = 760 * dt, rate = this.registry.get('speed') || 1;
      x += (k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft')) * s; y += (k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp')) * s;
      if (!this.fx.stopped()) this.acc = Math.min(this.acc + dt * rate, 0.12 * rate);
      while (this.acc >= 1 / 60 && this.mode === 'play') { this.acc -= 1 / 60; think(this.b, this.ai, 1 / 60); if (this.demo) think(this.b, this.demo, 1 / 60); for (const e of rules.step(this.b, 1 / 60)) this.react(e); }
    }
    this.fx.update(dt, this.time.now / 1000); this.look(x, y, true);
    this.draw(dt);
  }

  float(x, y, text, color = '#fff2c4', size = 24) {
    const sy = y - this.vy; if (this.scene.get('ui').bannerOn && sy > 140 && sy < 340) return; // 橫幅在的時候不要疊字
    const t = this.add.text(x, y, text, { fontFamily: FONT, fontSize: size, color, stroke: '#1c130c', strokeThickness: 4, fontStyle: 'bold' }).setOrigin(0.5).setDepth(6500).setResolution(2);
    this.tweens.add({ targets: t, y: y - 46, alpha: 0, duration: 1300, ease: 'Quad.out', onComplete: () => t.destroy() });
  }

  react(e) {
    const o = e.unit || e.building || e.target || e.sheep;
    if (e.type === 'hit') { this.fx.hit(e); if (this.seen(o)) e.heavy ? sound.sfx.smash() : o.isBuilding ? sound.sfx.wood() : sound.sfx.hit(); if (o.isBuilding && e.by.shot) this.stick(e); if (o.team === 0 && (o.isBuilding || (o.kind === 'hero' && o.hp < o.max * 0.35)) && !this.seen(o, 0) && !(this.b.time < this.alarmNext)) { this.alarmNext = this.b.time + 10; this.alarm = { x: o.x, y: o.y, t: this.b.time }; sound.sfx.alarm(); this.events.emit('alarm', o); } }
    if (e.type === 'spawn' && this.seen(o)) this.fx.puff(o.x, o.y, 5);
    if (e.type === 'cancel') { this.fx.puff(o.x, o.y + 10, 8); this.float(o.x, o.y - 40, '取消了，羊退回來', '#fff2c4', 19); }
    if (e.type === 'build') this.fx.puff(o.x, o.y + 16, 10);
    if (e.type === 'shoot' && this.seen(e)) sound.sfx.shoot();
    if (e.type === 'born' && o.team === 0 && o.kind === 'pen' && this.seen(o)) this.float(o.x, o.y - 40, '+1', '#fff2c4', 17);
    if (e.type === 'done' && o.team === 0) { sound.sfx.build(); this.fx.puff(o.x, o.y + 14, 8); if (o.kind !== 'fence') this.float(o.x, o.y - 60, `${cfg.buildings[o.kind].name}蓋好了`, '#fff2c4', 21); this.events.emit('done', o.kind); }
    if (e.type === 'grab' && this.seen(o)) { sound.sfx.sheep(); if (!(this.grabAt > this.time.now)) { this.grabAt = this.time.now + 900; this.float(o.x, o.y - 44, e.team ? '被搶走了！' : '抓到羊了！', e.team ? '#b9cfe2' : '#fff2c4', 20); } }
    if (e.type === 'home' && e.team === 0) this.events.emit('caught');
    if (e.type === 'cry') { sound.sfx.cry(); o.shout = 0.95; if (this.seen(o)) this.fx.cry(o, cfg.cry.radius); }
    if (e.type === 'collapse') {
      if (this.seen(o)) { sound.sfx.fall(); this.fx.collapse(o, o.kind === 'main'); }
      const s = { main: 1.7, fence: 0.7, tower: 0.95 }[o.kind] || 1; this.ruins.push(this.prop(o.x, o.y, 'rubble' + o.team, 2).setScale(TEX * s));
      if (e.loot) this.float(o.x, o.y - 40, o.team ? `搶到 ${e.loot} 隻羊！` : `被搶走 ${e.loot} 隻羊`, o.team ? '#ffe08a' : '#b9cfe2', 28);
      if (o.team === 0 && o.kind !== 'main') this.events.emit('lost', o.kind);
    }
    if (e.type === 'fall') this.fall(e.unit, e.phase);
    if (e.type === 'phase') { sound.setMood(e.phase); this.events.emit('phase', e.phase); sound.say(this.lang, e.phase === 1 ? 'fight' : 'dark'); }
    if (e.type === 'nearDawn') this.events.emit('nearDawn');
    if (e.type === 'over') { this.mode = 'end'; this.choose(null); this.time.delayedCall(2300, () => this.events.emit('over', e.winner)); }
  }

  // 三種氣氛：白天丟下武器逃回家、黃昏倒下、夜晚倒下後留下一盞燈
  fall(u, phase) {
    const v = this.views.get(u.id); if (!v) return;
    this.views.delete(u.id); v.clearTint(); this.fx.puff(u.x, u.y, 4);
    if (phase === 0) {
      const dir = u.team ? 1 : -1; let k = 0;
      this.tweens.add({ targets: v, x: u.x + dir * 300, y: u.y + Phaser.Math.Between(-46, 46), duration: 1700, onUpdate: () => { v.setFrame(`walk${Math.floor(k++ / 3) % 8}_${dir > 0 ? 90 : 270}`); if (k % 14 === 0) this.fx.puff(v.x, v.y, 1); } });
      this.tweens.add({ targets: v, alpha: 0, delay: 1250, duration: 450, onComplete: () => v.destroy() });
    } else {
      const side = (u.fallDir || 1) < 0 ? 315 : 45; [0, 1, 2, 3].forEach(i => this.time.delayedCall([0, 110, 260, 420][i], () => { if (v.active) v.setFrame(`die${i}_${side}`); if (i === 3 && v.active && this.seen(u)) this.fx.puff(u.x, u.y, 6); }));
      this.tweens.add({ targets: v, x: u.x + (u.fallDir || 1) * 16, duration: 420, ease: 'Quad.out' });
      this.tweens.add({ targets: v, alpha: 0, delay: phase === 1 ? 1500 : 1900, duration: 900, onComplete: () => v.destroy() });
      if (phase === 2 && this.lamps.length < 120) this.time.delayedCall(2100, () => this.mode === 'play' && this.light(u.x, u.y));
    }
  }

  // 倒下的人留下的燈。附近已經有燈時，新的光就畫淡一點，太擠就往旁邊挪，才看得出是一盞一盞的
  light(x, y) {
    for (let i = 0; i < 8 && this.lamps.some(l => Math.hypot(l.x - x, l.y - y) < 17); i++) { x += Math.cos(i * 2.4) * 14; y += Math.sin(i * 2.4) * 11; }
    const near = this.lamps.filter(l => Math.hypot(l.x - x, l.y - y) < 85).length;
    this.lamps.push(this.prop(x, y, 'lamp', y - 6));
    if (near < 7) this.glows.push(this.add.image(x, y - 8, 'glow').setBlendMode('ADD').setAlpha(0.55 / (1 + near * 0.8)).setScale(0.8).setDepth(6100));
  }
  // 射中建築的箭會插在上面一下子
  stick(e) {
    const o = e.target, v = this.views.get(o.id); if (!v || !this.seen(o) || (v.stuck = v.stuck || 0) > 6) return;
    v.stuck++; const a = this.add.image(o.x - e.dx * o.r * 0.6 + (Math.random() - 0.5) * 18, o.y - e.dy * o.r * 0.3 - 16 - Math.random() * 26, 'arrow').setScale(0.24).setRotation(Math.atan2(e.dy, e.dx) + 0.25 * Math.sign(e.dx || 1)).setDepth(o.y + 1);
    this.tweens.add({ targets: a, alpha: 0, delay: 1600, duration: 500, onComplete: () => { v.stuck--; a.destroy(); } });
  }

  drawBuilding(o, dt, now) {
    let v = this.views.get(o.id); const t = o.team, own = ['tower', 'fence', 'pen'].includes(o.kind);
    if (!v) {
      v = this.add.container(o.x, o.y); const put = f => { const i = this.add.image(0, 0, 'props', f).setScale(TEX); v.add(i); return i; };
      const y0 = o.kind === 'fence' ? 0 : Math.round(o.r * 0.3); v.y0 = y0;
      if (!own && !o.done) v.frame0 = put('frame' + t);
      v.body0 = put(o.arms ? `fence-${o.arms}${t}` : o.kind + t); v.arms = o.arms;
      if (o.kind === 'pen') { v.kids = [0, 1, 2, 3].map(i => { const s = put(`sheep${(i + o.id) % 3}g`).setScale(TEX * 0.78); return s; }); v.front = put('penfront' + t); }
      v.list.forEach(i => { i.y = y0; }); this.views.set(o.id, v);
    }
    // 竹圍：旁邊接上新的就換成相連的樣子；自己人走過去時變淡，表示讓路
    if (o.arms) { if (v.arms !== o.arms) { v.arms = o.arms; v.body0.setCrop(); v.body0.isCropped = false; v.body0.setFrame(`fence-${o.arms}${t}`); } const near = this.b.units.some(u => u.team === t && Math.abs(u.x - o.x) < 80 && Math.abs(u.y - o.y) < 80 && rules.edge(o, u.x, u.y).d < 16); v.setAlpha(v.alpha + ((near ? 0.45 : 1) - v.alpha) * Math.min(1, dt * 10)); }
    v.setDepth(o.y + (o.arms ? o.x * 1e-4 : o.r * 0.35)).setX(o.x + (o.hit ? Math.sin(now * 70) * 2.2 * o.hit / 0.14 : 0));
    // 蓋到一半：先立竹架，再從下往上長出來
    const rise = o.done ? 1 : own ? o.progress : Phaser.Math.Clamp((o.progress - 0.35) / 0.65, 0, 1);
    for (const i of [v.body0, v.front]) if (i) { const H = i.frame.cutHeight; if (o.done) { if (i.isCropped) i.setCrop(); i.isCropped = false; } else i.setCrop(0, H * (1 - rise), i.frame.cutWidth, H * rise); }
    if (v.frame0) v.frame0.setVisible(!o.done);
    if (!o.done && this.seen(o) && Math.random() < dt * 5) this.fx.puff(o.x + (Math.random() - 0.5) * o.r * 1.6, o.y + o.r * 0.4, 1);
    v.kids?.forEach((s, i) => { const a = now * 0.22 + i * 1.7 + o.id; s.setVisible(o.done).setPosition(Math.cos(a) * 24 + (i - 1.5) * 7, v.y0 + Math.sin(a * 1.3) * 7 + 2).setFlipX(Math.sin(a) > 0); });
    const hurt = 1 - o.hp / o.max;
    for (const i of [v.body0, v.front]) if (i) { if (o.hit > 0.06) i.setTint(0xffb8a4); else if (o.done && hurt > 0.45) i.setTint(0xb7a797); else i.clearTint(); }
    if (o.done && hurt > 0.4 && this.seen(o) && Math.random() < dt * (6 + hurt * 16)) this.fx.smoke(o.x + (Math.random() - 0.5) * o.r, o.y - o.r * 0.7, hurt > 0.65);
    if (o.hp < o.max || !o.done) this.bar(o.x, o.y - TOP[o.kind], o.kind === 'main' ? 120 : 58, o.done ? o.hp / o.max : o.progress, o.done ? (t ? 0x7fa6c8 : 0xe8603c) : 0xffe08a);
  }

  drawUnit(u, dt, now, run) {
    let v = this.views.get(u.id); const hero = u.kind === 'hero', key = `${u.team ? 'foe' : this.lang.outfit}-${u.kind}`;
    if (!v) { v = this.add.sprite(u.x, u.y, key, 'idle0_45').setScale(TEX); v.hx = u.face; v.hy = 0.15; v.px = u.x; v.py = u.y; v.walked = Math.random() * STRIDE; v.lag = 0; const q = Math.sin(u.id * 91.7) * 0.5 + 0.5, r = Math.sin(u.id * 37.3) * 0.5 + 0.5; v.big = hero ? 1.04 : 0.94 + q * 0.11; v.shade = Phaser.Display.Color.GetColor(255 - r * 34, 255 - r * 38, 255 - r * 40); v.beat = 1.5 + q * 0.8; this.views.set(u.id, v); }
    if (run) {
      const mx = u.x - v.px, my = u.y - v.py; v.px = u.x; v.py = u.y;
      let hx = 0, hy = 0;
      if (u.fighting && u.target) { hx = u.target.x - u.x; hy = u.target.y - u.y; } else if (u.moving) { hx = mx; hy = my; v.walked += Math.hypot(mx, my / SQUASH * 0.8); }
      const l = Math.hypot(hx, hy); if (l > 0.01) { const f = Math.min(1, dt * (u.fighting ? 16 : 9)); v.hx += (hx / l - v.hx) * f; v.hy += (hy / l - v.hy) * f; }
      // 站著的時候面向敵人那一邊；附近有敵人就看著他
      else if (!u.moving && !u.fighting && (v.idle = (v.idle || 0) + dt) > 0.35) { let e = null, q = 460; for (const o of this.b.units) if (o.team !== u.team) { const g = Math.hypot(o.x - u.x, o.y - u.y); if (g < q) { q = g; e = o; } } const tx = e ? e.x - u.x : u.team ? -1 : 1, ty = e ? e.y - u.y : 0.25 * Math.sin(u.id * 7), m = Math.hypot(tx, ty) || 1, f = Math.min(1, dt * 6); v.hx += (tx / m - v.hx) * f; v.hy += (ty / m - v.hy) * f; }
      if (u.moving || u.fighting) v.idle = 0;
      v.lag = u.moving && !u.fighting ? 0.12 : Math.max(0, v.lag - dt); // 剛停下來時別馬上切換，免得抖動
      if (u.shout) u.shout = Math.max(0, u.shout - dt);
      if (u.moving && (v.dust = (v.dust || 0) - dt) <= 0) { v.dust = 0.28 + Math.random() * 0.25; this.fx.step(u); }
    }
    // 八個方向都有自己的圖，不用鏡像，所以影子、背帶和拿矛的手不會左右對調
    const a = (Phaser.Math.RadToDeg(Math.atan2(v.hx, v.hy / SQUASH)) + 360) % 360; let d = Math.round(a / 45) % 8 * 45;
    if (v.dir !== undefined && Math.abs((a - v.dir + 540) % 360 - 180) < 29) d = v.dir; v.dir = d;
    let f = 'idle0';
    const side = () => d === 0 ? 45 : d <= 180 ? (d > 67 ? 90 : 45) : d < 293 ? 270 : 315, over = this.b.over;
    if (over && this.mode === 'end' && over.winner === u.team) { f = Math.sin(now * 7 + u.id * 1.7) > 0 ? 'cry1' : 'cry0'; d = side(); } // 贏的一方歡呼
    else if (u.shout > 0) { f = u.shout > 0.78 || u.shout < 0.1 ? 'cry0' : 'cry1'; if (!hero) d = side(); }
    else if (u.fighting) {
      const c = cfg.units[u.kind].cooldown;
      if (u.kind === 'archer') f = u.swing > 0 ? 'attack3' : u.cd > c * 0.5 ? 'attack0' : u.cd > c * 0.24 ? 'attack1' : 'attack2';
      else f = u.swing > 0.09 ? 'attack3' : u.swing > 0 ? 'attack2' : u.cd < 0.2 ? 'attack1' : 'attack0';
    } else if (v.lag > 0) f = 'walk' + Math.floor(v.walked / STRIDE * 8) % 8;
    v.setFrame(`${f}_${d}`);
    const hurt = (u.hit || 0) / 0.14;
    v.setPosition(u.x, u.y).setDepth(u.y).setScale(TEX * v.big * (1 + hurt * 0.04), TEX * v.big * (1 - hurt * 0.05 + (f === 'idle0' || f === 'attack0' ? Math.sin(now * v.beat + u.id) * 0.011 : 0)));
    if (u.hit > 0.112) v.setTintFill(0xfff4e6); else if (u.hit > 0.03) v.setTint(0xff9a8a); else if (u.buff) v.setTint(0xffe2b0); else v.setTint(v.shade);
    if (u.buff) this.under.fillStyle(0xffb03c, 0.26 + Math.sin(now * 9 + u.id) * 0.08).fillEllipse(u.x, u.y, 44, 22);
    if (hero) this.under.lineStyle(2.5, u.team ? 0xa9c6de : 0xffe08a, 0.95).strokeEllipse(u.x, u.y, 46, 23);
    if (u.hp < u.max || hero) this.bar(u.x, u.y - (hero ? 104 : 82), hero ? 44 : 28, u.hp / u.max, u.team ? 0x7fa6c8 : hero ? 0xffb03c : 0xe8603c);
  }

  draw(dt) {
    const b = this.b, now = this.time.now / 1000, seen = new Set(), run = this.mode === 'play';
    this.bars.clear(); this.under.clear();
    for (const o of b.buildings) { seen.add(o.id); this.drawBuilding(o, dt, now); }
    for (const u of b.units) { seen.add(u.id); this.drawUnit(u, dt, now, run); }
    for (const [id, v] of this.views) if (!seen.has(id)) { v.destroy(); this.views.delete(id); }
    const ws = new Set();
    for (const s of b.wild) {
      ws.add(s.id); let v = this.sheepViews.get(s.id);
      if (!v) { v = this.add.image(0, 0, 'props', `sheep${s.id % 3}w0`).setScale(TEX * 0.92); this.sheepViews.set(s.id, v); }
      const fast = s.team >= 0, k = fast ? [1, 0, 2, 0][Math.floor(now * 11 + s.id) % 4] : 0, eat = !fast && Math.sin(now * 0.5 + s.id * 2) > -0.2;
      v.setFrame(eat ? `sheep${s.id % 3}g` : `sheep${s.id % 3}w${fast ? k : [0, 1, 0, 2][Math.floor(now * 3 + s.id) % 4]}`).setPosition(s.x, s.y - (fast ? Math.abs(Math.sin(now * 12 + s.id)) * 4 : 0)).setDepth(s.y).setFlipX(s.face < 0);
    }
    for (const [id, v] of this.sheepViews) if (!ws.has(id)) { v.destroy(); this.sheepViews.delete(id); }
    this.trails.clear();
    while (this.shotViews.length < b.shots.length) this.shotViews.push(this.add.image(0, 0, 'arrow').setScale(0.3).setDepth(3700));
    this.shotViews.forEach((v, i) => { const s = b.shots[i]; v.setVisible(!!s); if (s) this.drawArrow(v, s); });
    this.wind.forEach((i, n) => i.setRotation(Math.sin(now * 1.1 + n * 1.3 + i.x * 0.004) * 0.018));
    this.clouds.forEach((c, i) => { c.x += dt * (9 + i * 2); if (c.x > 3200) c.x = -600; });
    this.drawGhost(); this.drawSky(now);
  }
  // 箭走拋物線：規則裡是直線飛，高度只影響畫面。地上有影子，後面拖一條淡淡的線
  drawArrow(v, s) {
    const p = Phaser.Math.Clamp(1 - Math.hypot(s.target.x - s.x, s.target.y - s.y) / s.far, 0, 1), top = Math.min(58, s.far * 0.24);
    const x = s.x, y = s.y - 44 - top * 4 * p * (1 - p), rot = Math.atan2(s.vy - top * 4 * (1 - 2 * p) / s.far, s.vx);
    v.setPosition(x, y).setRotation(rot);
    this.under.fillStyle(0x1d130c, 0.25).fillEllipse(x, s.y + 2, 16, 5);
    for (let i = 0; i < 3; i++) this.trails.lineStyle(2 - i * 0.5, 0xfff6dc, 0.42 - i * 0.13).lineBetween(x - Math.cos(rot) * (8 + i * 12), y - Math.sin(rot) * (8 + i * 12), x - Math.cos(rot) * (20 + i * 12), y - Math.sin(rot) * (20 + i * 12));
  }
  bar(x, y, w, f, color) { this.bars.fillStyle(0x120b07, 0.72).fillRect(x - w / 2 - 1, y - 1, w + 2, 5).fillStyle(color).fillRect(x - w / 2, y, w * Phaser.Math.Clamp(f, 0, 1), 3); }

  drawGhost() {
    const show = !!this.pick && this.mode === 'play'; this.grid.clear(); this.ghost.setVisible(false);
    if (show || this.gridOn) this.cells.forEach((v, i) => v.setVisible(show && rules.canBuild(this.b, 0, this.pick, i % 9, Math.floor(i / 9))));
    this.gridOn = show; if (!show) return;
    const p = this.input.activePointer, w = this.world(p), at = rules.cellAt(0, w.x, w.y);
    if (!at || this.scene.get('ui').covers(p)) return;
    const q = rules.cellCenter(0, at.c, at.r), ok = rules.canBuild(this.b, 0, this.pick, at.c, at.r) && this.b.teams[0].sheep >= cfg.buildings[this.pick].cost;
    const fence = this.pick === 'fence', arms = fence && rules.fenceArms(this.b.buildings.filter(o => !o.team && o.kind === 'fence'), q.x, q.y);
    this.ghost.setFrame(fence ? `fence-${arms}0` : this.pick + '0').setPosition(q.x, q.y + (fence ? 0 : cfg.buildings[this.pick].radius * 0.3)).setTint(ok ? 0xffffff : 0xff7a6a).setVisible(true);
    if (this.pick === 'tower') this.grid.lineStyle(3, 0xffe08a, 0.8).strokeCircle(q.x, q.y, cfg.buildings.tower.range);
  }
  drawSky(now) {
    const t = this.mode === 'title' ? 150 : this.b.time, i = SKY.findIndex(s => s[0] > t), [t0, a] = SKY[i - 1], [t1, c1] = SKY[i], V = Phaser.Display.Color;
    const c = V.Interpolate.ColorWithColor(V.ValueToColor(a), V.ValueToColor(c1), 100, (t - t0) / (t1 - t0) * 100);
    this.sky.setFillStyle(V.GetColor(c.r, c.g, c.b));
    const n = Phaser.Math.Clamp((t - 110) / 130, 0, 1) * (1 - Phaser.Math.Clamp((t - 420) / 60, 0, 1)); this.warm.setAlpha(0.2 * Phaser.Math.Clamp((t - 80) / 60, 0, 1) * (1 - Phaser.Math.Clamp((t - 200) / 40, 0, 1)));
    this.clouds.forEach(o => o.setAlpha(0.3 * (1 - n)));
    const mains = this.b.buildings.filter(o => o.kind === 'main');
    while (this.fires.length < 4) this.fires.push(this.add.image(0, 0, 'glow').setBlendMode('ADD').setDepth(6100));
    this.fires.forEach((f, j) => { const m = mains[j >> 1], s = m && m.team ? -1 : 1; f.setVisible(!!m); if (m) f.setPosition(m.x + (j % 2 ? 80 : -84) * s, m.y + (j % 2 ? 14 : -10)).setAlpha(0.12 + n * (0.6 + Math.sin(now * 7 + j) * 0.09)).setScale(2.3); });
  }
}
