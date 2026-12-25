// 打擊回饋：依事件大小分三級，全部從這裡發出，方便一起調整。
//   小：一般命中（火花、閃白）　中：頭目命中、箭射中建築（多一點碎屑、極短停頓）　大：建築倒塌、戰吼（停頓、震動、揚塵）
const UNDER = 5, OVER = 3800;

export function createEffects(scene) {
  const emit = (key, conf, depth) => scene.add.particles(0, 0, key, { emitting: false, ...conf }).setDepth(depth);
  const dust = emit('puff', { lifespan: { min: 320, max: 620 }, speed: { min: 12, max: 46 }, angle: { min: 200, max: 340 }, scale: { start: 0.22, end: 0.8 }, alpha: { start: 0.42, end: 0 }, tint: [0xb9a27a, 0xa08a64, 0xc9b48c] }, UNDER);
  const cloud = emit('puff', { lifespan: { min: 500, max: 1100 }, speed: { min: 40, max: 150 }, angle: { min: 185, max: 355 }, scale: { start: 0.5, end: 1.5 }, alpha: { start: 0.6, end: 0 }, tint: [0xb09a72, 0x8f7a58, 0xc4b08a] }, OVER);
  const ground = emit('puff', { lifespan: { min: 400, max: 800 }, speed: { min: 20, max: 70 }, scale: { start: 0.5, end: 1.5 }, alpha: { start: 0.75, end: 0 }, tint: [0xc9b48c, 0xb09a72] }, UNDER);
  const chips = emit('chip', { lifespan: { min: 300, max: 700 }, speed: { min: 60, max: 210 }, angle: { min: 200, max: 340 }, gravityY: 520, rotate: { min: 0, max: 360 }, scale: { min: 0.4, max: 0.8 }, alpha: { start: 1, end: 0.2 }, tint: [0xa88d5a, 0x6f5529, 0xc4ae7c] }, OVER);
  const sparks = emit('dot', { lifespan: { min: 110, max: 230 }, speed: { min: 80, max: 230 }, scale: { start: 0.17, end: 0 }, tint: [0xffffff, 0xffe9a8, 0xffc860] }, OVER);
  const haze = emit('puff', { lifespan: { min: 1100, max: 2100 }, speedX: { min: 6, max: 26 }, speedY: { min: -58, max: -30 }, scale: { start: 0.4, end: 1.7 }, alpha: { start: 0.42, end: 0 }, tint: [0x4a443e, 0x6a625a, 0x37322d] }, 5800);
  const embers = emit('dot', { lifespan: { min: 500, max: 1100 }, speedX: { min: -14, max: 24 }, speedY: { min: -90, max: -40 }, scale: { start: 0.11, end: 0 }, tint: [0xffb347, 0xff7a2a] }, 6105);
  let clock = 0, trauma = 0, stopUntil = 0, stopNext = 0, flashes = 0;
  const shakeOn = () => scene.registry.get('shake') !== false;
  const seen = o => scene.seen(o, 0);

  const fx = {
    seen,
    // 命中停頓：只給大事件用，而且隔一段時間才能再停一次，免得大混戰時一直卡
    stop(ms, gap = 260) { const n = clock; if (n >= stopNext) { stopUntil = n + ms; stopNext = n + ms + gap; } },
    stopped: () => clock < stopUntil,
    shake(v) { trauma = Math.min(1, trauma + v); },
    // 震動幅度用平方遞減，小打小鬧幾乎看不出來，大事件才明顯
    update(dt, now) {
      clock += dt * 1000;
      trauma = Math.max(0, trauma - dt * 1.9);
      const s = shakeOn() ? trauma * trauma : 0;
      scene.sway = { x: Math.sin(now * 51) * 13 * s, y: Math.sin(now * 69) * 9 * s };
    },
    step(o) { if (seen(o)) dust.emitParticleAt(o.x - (o.face || 1) * 5, o.y + 2, 1); },
    smoke(x, y, burning) { haze.emitParticleAt(x, y, 1); if (burning) embers.emitParticleAt(x, y + 14, 2); },
    puff(x, y, n = 6) { dust.emitParticleAt(x, y, n); },
    flash(x, y, size, rot, tint = 0xffffff) {
      if (flashes > 45) return; flashes++;
      const i = scene.add.image(x, y, 'burst').setScale(size * 0.45).setRotation(rot).setTint(tint).setDepth(OVER);
      scene.tweens.add({ targets: i, scale: size, alpha: { from: 1, to: 0 }, duration: 150, ease: 'Quad.out', onComplete: () => { flashes--; i.destroy(); } });
    },
    hit(e) {
      const o = e.target; if (!seen(o)) return;
      if (o.isBuilding) {
        const x = o.x - e.dx * o.r * 0.7, y = o.y - e.dy * o.r * 0.5 - 14;
        chips.emitParticleAt(x, y, e.heavy ? 8 : 3); if (e.heavy) { fx.flash(x, y, 0.8, Math.random() * 3, 0xffe9a8); fx.shake(0.12); }
        return;
      }
      const x = o.x - e.dx * 5, y = o.y - 42;
      fx.flash(x, y, e.heavy ? 1.05 : 0.5, Math.random() * 3, e.heavy ? 0xffe08a : 0xffffff);
      sparks.emitParticleAt(x, y, e.heavy ? 9 : 3);
      if (e.heavy) { dust.emitParticleAt(o.x, o.y, 5); fx.shake(0.2); fx.stop(45); }
    },
    collapse(o, main) { cloud.emitParticleAt(o.x, o.y + 8, main ? 34 : 16); chips.emitParticleAt(o.x, o.y - 22, main ? 40 : 18); fx.shake(main ? 1 : 0.55); fx.stop(main ? 140 : 70); },
    cry(o, radius) {
      for (let i = 0; i < 3; i++) {
        const r = scene.add.image(o.x, o.y, 'ring').setTint(i ? 0xffc860 : 0xfff2c4).setDepth(i ? UNDER : OVER).setScale(0.05).setAlpha(0);
        scene.tweens.add({ targets: r, scaleX: radius / 128, scaleY: radius / 128 * 0.62, alpha: { from: 1, to: 0, ease: 'Quad.in' }, delay: i * 120, duration: 700, ease: 'Cubic.out', onComplete: () => r.destroy() });
      }
      for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2; ground.emitParticleAt(o.x + Math.cos(a) * 62, o.y + Math.sin(a) * 34, 1); }
      fx.flash(o.x, o.y - 60, 1.7, 0.3, 0xffd76a); fx.shake(0.5); fx.stop(80);
    }
  };
  return fx;
}
