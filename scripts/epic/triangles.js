// How heavy the picture is in every part of a mission. Arguments: how to open a part, and the parts. For example: storm, ['field', 'race']
(async (open, parts) => { const r = game.engine.renderer, out = [];
for (const p of parts) { open(p); await tick(50, 50); for (let i = 0; i < 400 && !game.engine.ready; i++) await tick(20, 1); game.draw(); r.getContext().finish(); out.push([p, Math.round(r.info.render.triangles / 1000) + 'k', 'calls', r.info.render.calls, 'shapes', r.info.memory.geometries].join(' ')); } return out; })
