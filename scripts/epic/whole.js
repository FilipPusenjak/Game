// The computer plays one mission to its end in the real page. Logs when each part began, every line on the radio, and the last card. Argument: seconds of real time at most.
(async (most = 80) => { const t0 = performance.now(); const log = []; let part = '', t = 0; const said = []; let last = ''; game.auto = true;
while (performance.now() - t0 < most * 1000) { await tick(100, 3); t += 0.3; const m = game.mission; const k = m && m.e ? m.e.part : 'none'; const r = document.querySelector('.radio'); const w = r && r.innerText.replace(/\n/g, ': '); if (w && w !== last) { said.push(Math.round(t) + ' ' + w); last = w; }
 if (k !== part) { log.push(k + ' ' + Math.round(t)); part = k; } if ((m && m.done) || document.querySelector('.card')) break; }
await tick(50, 20); const m = game.mission;
return { log, t: Math.round(t), real: Math.round((performance.now() - t0) / 1000), card: (document.querySelector('.card') || {}).innerText, kept: { night: game.kept.night, water: game.kept.water, dark: game.kept.dark }, said }; })
