// Opens every mission for a minute, to see that none of them breaks.
(async () => { const out = []; for (const n of ['title', 'fall', 'night', 'water', 'dark']) { go[n](); game.auto = true; await tick(50, 1200); out.push([n, !!game.mission, (document.querySelector('.task, .now') || {}).innerText].join(' | ')); } return out; })
