// Slow hands in the storm: real keys that are only up or down. Arguments: part to stop at, pictures of 50 ms that it sees late, seconds of real time.
(async (stop, late, seconds) => { const t0 = performance.now(); const log = []; let part = '', t = 0; const g = game, seen = []; let kt = 0, cool = 0;
const s = (x, l = 0.33) => (Math.abs(x) > l ? Math.sign(x) : 0);
while (performance.now() - t0 < (seconds || 85) * 1000) {
  const m = g.mission; if (!m || !m.e || document.querySelector('.card')) break;
  const e = m.e; if (e.part !== part) { log.push([e.part, Math.round(t), 'dead', e.dead.join(), 'gone', e.power.gone.join(), 'clog', Math.round(e.clog), 'left', Math.round(e.left), 'warm', Math.round(e.warm)].join(' ')); part = e.part; seen.length = 0; if (part === stop) break; } if (m.done) break;
  g.auto = true; const want = m.moves(); g.auto = false; seen.push({ want, turn: e.car.turn, mode: e.mode, part: e.part });
  const box = e.part === 'box' || e.part === 'black'; const o = box ? seen[seen.length - 1] : seen[Math.max(0, seen.length - 1 - late)]; if (seen.length > 60) seen.splice(0, 20);
  const d = g.keys.down, h = g.keys.hit; kt -= 0.05; cool -= 0.05;
  if (kt <= 0 && m.play) { kt = 0.15; for (const k of ['w', 'a', 's', 'd', 'shift', 'space', 'e']) d.delete(k);
    let a = 0, b = 0; const w = o.want;
    if (!box && o.mode === e.mode) {
      if (e.mode === 'foot') { const y = m.cam.yaw, n = Math.hypot(w.go.x, w.go.z); if (n > 0.2) { a = s((w.go.x * Math.sin(y) + w.go.z * Math.cos(y)) / n, 0.38); b = s((-w.go.x * Math.cos(y) + w.go.z * Math.sin(y)) / n, 0.38); } if (w.go.run) d.add('shift'); }
      else { a = s(w.drive.ahead); const p = seen[Math.max(0, seen.length - 1 - late - 4)]; const r = Math.atan2(Math.sin(o.turn - p.turn), Math.cos(o.turn - p.turn)) / 0.2; const q = -w.drive.side / 1.6 - r * 0.45; b = Math.abs(q) > 0.13 ? -Math.sign(q) : 0; if (w.drive.burn) d.add('space'); } }
    if (a > 0) d.add('w'); if (a < 0) d.add('s'); if (b > 0) d.add('d'); if (b < 0) d.add('a'); if (w.use) d.add('e'); if (w.push) d.add('space'); }
  if (m.play && cool <= 0) { if (o.want.press) { h.add('e'); cool = 0.7; } else if (box && o.want.pick) { h.add(o.want.pick > 0 ? 's' : 'w'); cool = 0.35; } else if (o.want.pass) { h.add('enter'); cool = 1; } }
  await tick(50, 1); t += 0.05; }
const e = g.mission && g.mission.e; return [log, Math.round(t), e && e.part, 'dead', e && e.dead, 'boxes', e && e.boxes.filter(b => b === 'car').length, 'real', Math.round((performance.now() - t0) / 1000), (document.querySelector('.card') || {}).innerText]; })
