// Slow hands in the water. Arguments: part to stop at, pictures of 50 ms that it sees late.
(async (stop, skill) => { const t0 = performance.now(); const log = []; let part = '', t = 0, t1 = 0; const g = game, seen = []; let kt = 0, hits = new Set();
const s = (x, l = 0.33) => (Math.abs(x) > l ? Math.sign(x) : 0);
while (performance.now() - t0 < 92000) {
  const m = g.mission; if (!m || !m.e || document.querySelector('.card')) break;
  const e = m.e; if (e.part !== part) { log.push([e.part, Math.round(t), Math.round(e.hull), Math.round(e.pump.litres), Math.round(e.left)]); part = e.part; seen.length = 0; if (part === stop) break; } if (m.done) break;
  g.auto = true; const mt = m.t; m.t = Math.floor(mt * 2) / 2 + 0.002; const want = m.moves(); m.t = mt; g.auto = false; seen.push({ want, turn: e.car.turn, mode: e.mode });
  const o = seen[Math.max(0, seen.length - 1 - skill)]; if (seen.length > 60) seen.splice(0, 20);
  const d = g.keys.down, h = g.keys.hit; kt -= 0.05;
  if (kt <= 0 && m.play) { kt = 0.15; for (const k of ['w', 'a', 's', 'd', 'shift', 'space', 'e']) d.delete(k);
    let a = 0, b = 0; const w = o.want;
    if (e.part === 'rope') { a = s(w.ropes.down); b = -s(w.ropes.side); }
    else if (e.part === 'up') { a = -s(w.ropes.down); b = -s(w.ropes.side); }
    else if (e.part === 'drill') a = s(w.bit);
    else if (e.mode === 'foot') { const y = m.cam.yaw, n = Math.hypot(w.go.x, w.go.z); if (n > 0.2) { a = s((w.go.x * Math.sin(y) + w.go.z * Math.cos(y)) / n, 0.38); b = s((-w.go.x * Math.cos(y) + w.go.z * Math.sin(y)) / n, 0.38); } if (w.go.run) d.add('shift'); }
    else { a = s(w.drive.ahead); const p = seen[Math.max(0, seen.length - 1 - skill - 4)]; const r = Math.atan2(Math.sin(o.turn - p.turn), Math.cos(o.turn - p.turn)) / 0.2; if (e.part === 'gully') { const q = -w.drive.side / 2.4 - r * 0.45; b = Math.abs(q) > 0.11 ? -Math.sign(q) : 0; } else b = s(w.drive.side); if (w.drive.burn) d.add('space'); }
    if (a > 0) d.add('w'); if (a < 0) d.add('s'); if (b > 0) d.add('d'); if (b < 0) d.add('a'); if (w.use) d.add('e'); }
  if (o.want.press && !hits.has(Math.round(t * 1.4))) { h.add('e'); hits.add(Math.round(t * 1.4)); }
  if (window.spy && e.part === 'pump' && Math.round(t * 20) % 30 === 0) { const q = e.mode === 'foot' ? e.foot : e.car; const C = e.car; const L = (q.x - C.x) * Math.cos(C.turn) - (q.z - C.z) * Math.sin(C.turn), A = (q.x - C.x) * Math.sin(C.turn) + (q.z - C.z) * Math.cos(C.turn); log.push([Math.round(t), e.mode, 'left', +L.toFixed(1), 'ahead', +A.toFixed(1), 'ice', e.pump.ice, +e.pump.thaw.toFixed(1), Math.round(e.pump.litres), Math.round(e.left), [...d].join(''), e.with]); }
  if (window.spy && e.part === 'race' && Math.round(t * 20) % 40 === 0) log.push([Math.round(t), 'x', Math.round(e.car.x), 'gap', Math.round(e.car.x - e.slide.at), 'v', +e.car.speed.toFixed(1), e.with, e.hull | 0, [...d].join('')]);
  await tick(50, 1); t += 0.05; }
return [log, Math.round(t), 'hull', g.mission && g.mission.e && Math.round(g.mission.e.hull), 'dead', g.mission && g.mission.e && g.mission.e.dead, 'real', Math.round((performance.now() - t0) / 1000), (document.querySelector('.card') || {}).innerText, g.auto]; })
