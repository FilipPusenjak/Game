// How somebody moves, seen from the side: freezes the picture of the first night, and lays so many moments of it side by side. Arguments: what ('run', 'walk', 'front' or a thing that E does), and how many pictures.
(async (what, n = 6) => {
  const m = game.mission; const out = []; const w = 300, h = 420;
  await until(() => m.play, 400); await land();
  const e = m.e; const c = e.car;
  const acts = !['run', 'walk', 'front'].includes(what);
  const at = acts ? { x: c.x + Math.cos(c.turn) * 2.6 + Math.sin(c.turn) * 0.9, z: c.z - Math.sin(c.turn) * 2.6 + Math.cos(c.turn) * 0.9 } : { x: e.foot.x, z: e.foot.z };
  const board = document.createElement('canvas'); board.width = w * n; board.height = h; const pen = board.getContext('2d');
  const high = m.p.land.at; let steps = 0; const v = what === 'walk' ? 2.1 : 5.2;
  m.step = dt => { m.t += dt; }; 
  for (let i = 0; i < n; i++) {
    const turn = acts ? c.turn - Math.PI / 2 : 0;
    m.e = { ...e, storm: 0, mode: 'foot', foot: { ...e.foot, x: at.x, z: at.z, y: high(at.x, at.z), vx: acts ? 0 : 0, vz: acts ? 0 : v, turn, ground: true, steps: (i / n) * 2 } };
    if (acts) m.doing.now = { what, ...m.acts[what], t: (i + 0.5) / n * m.acts[what].long, done: false, side: 1, at: m.where(what) ?? m.doing.now?.at };
    const from = acts ? [at.x + Math.sin(c.turn) * 4.2 + Math.cos(c.turn) * 1.6, at.z + Math.cos(c.turn) * 4.2 - Math.sin(c.turn) * 1.6] : what === 'front' ? [at.x + 0.6, at.z + 3.6] : [at.x + 3.4, at.z + 0.6];
    m.film = { t: 1, show: (t, k) => { k.position.set(from[0], high(at.x, at.z) + 1.5, from[1]); k.fov = acts ? 42 : 38; k.lookAt(at.x - (acts ? Math.cos(c.turn) * 0.5 : 0), high(at.x, at.z) + (acts ? 1.3 : 0.95), at.z + (acts ? Math.sin(c.turn) * 0.5 : 0)); } };
    await tick(50, i ? 1 : 30); if (!i) await land(); game.engine.spot2.intensity *= 0.5; game.engine.lens.light = 2; game.draw();
    const g = game.engine.canvas; const s = g.height; pen.drawImage(g, (g.width - s * w / h) / 2, 0, s * w / h, s, i * w, 0, w, h);
  }
  document.body.append(board); board.style.cssText = `position:fixed;inset:0;z-index:99;width:100vw;height:${100 * h / w / n}vw`; document.querySelectorAll('.hud').forEach(x => x.remove());
  return what;
})
