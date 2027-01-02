// Opens the built page of the epic in a browser without a window, and plays it step by step.
// node scripts/epic/play.cjs [options] '<steps>' ['<steps for a second browser>']      (see README.md beside this file)
const http = require('http'), fs = require('fs'), path = require('path');
const load = () => { try { return require('playwright'); } catch { return require(path.join(require('child_process').execSync('npm root -g').toString().trim(), 'playwright')); } };
const root = path.resolve(__dirname, '../..'), dist = path.join(root, 'dist'), out = path.join(root, '.pictures');

const args = process.argv.slice(2), lists = [], o = { width: '960', night: '{"dead":[],"park":false,"warm":100}', litres: '800', sheet: '' };
while (args.length) { const a = args.shift(); if (a.startsWith('--')) o[a.slice(2)] = args.shift(); else lists.push(JSON.parse(a)); }

const serve = () => new Promise(r => {
  const s = http.createServer((q, a) => {
    let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(dist, p); if (!f.startsWith(dist)) { a.writeHead(403); return a.end(); }
    fs.readFile(f, (e, d) => { if (e) { a.writeHead(404); return a.end(); } a.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); a.end(d); });
  });
  s.listen(0, '127.0.0.1', () => r(s));
});
// What counts as played before, and two helpers: one lets time run until something is true, the other waits for the land.
// (The game stays black until the land is there. Time that runs faster than the land is made gives black pictures.)
const before = `Object.assign(game.kept, { down: { x: 300, z: -400, hull: 1, hard: false, touch: 3 }, night: ${o.night}, water: { litres: ${o.litres}, dead: [] } });
window.until = async (f, n = 600, ms = 100) => { for (let i = 0; i < n && !f(); i++) await tick(ms, 1); };
window.land = async () => { await tick(50, 1); for (let i = 0; i < 400 && !game.engine.ready; i++) { game.engine.follow(0.05); await new Promise(r => setTimeout(r, 10)); } }; 0`;

async function play(steps, port, chromium) {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const w = Number(o.width), p = await b.newPage({ viewport: { width: w, height: Math.round(w * 9 / 16) }, deviceScaleFactor: 2 });
  p.on('console', m => { if (!/GL Driver|ReadPixels/.test(m.text())) console.log('LOG', m.text().slice(0, 900)); });
  p.on('pageerror', e => { process.exitCode = 1; console.log('ERR', e.message, (e.stack || '').slice(0, 500)); });
  await p.goto(`http://127.0.0.1:${port}/epic/#test`);
  await p.waitForFunction('window.game', null, { timeout: 60000 });
  await p.waitForTimeout(1100);
  await p.evaluate(before);
  for (const [k, a, c] of steps) {
    const t = Date.now();
    if (k === 'js') { const r = await p.evaluate(async code => { const x = await (0, eval)(code); return typeof x === 'object' && !Array.isArray(x) ? undefined : x; }, a); if (r !== undefined && r !== 0) console.log('=', JSON.stringify(r).slice(0, 7000)); }
    else if (k === 'file') { const code = fs.readFileSync(path.join(__dirname, a), 'utf8').replace(/^\/\/.*\n/gm, '').trim(); console.log('=', JSON.stringify(await p.evaluate(`${code}(${c ?? ''})`), null, 1).slice(0, 9000)); }
    else if (k === 'run') await p.evaluate(async ([s, ms]) => { await window.land(); await window.tick(ms, Math.round(s * 1000 / ms)); }, [a, c || 50]);
    else if (k === 'shot') {
      await p.evaluate(async () => { await land(); game.draw(); game.engine.renderer.getContext().finish(); });
      await p.screenshot({ path: path.join(out, `${a}.png`) });
    } else throw Error(`There is no step called ${k}`);
    if (Date.now() - t > 4000) console.log(k, String(a).slice(0, 40), ((Date.now() - t) / 1000).toFixed(1), 's');
  }
  await b.close();
}
async function glue(names, chromium) {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1920, height: 540 }, deviceScaleFactor: 1 });
  await p.setContent(`<style>body{margin:0;display:grid;grid-template-columns:1fr 1fr}img{width:100%;display:block}</style>${names.map(n => `<img src="data:image/png;base64,${fs.readFileSync(path.join(out, `${n}.png`)).toString('base64')}">`).join('')}`);
  await p.screenshot({ path: path.join(out, `${o.sheet}.png`), fullPage: true });
  await b.close(); console.log(`.pictures/${o.sheet}.png`);
}
(async () => {
  const { chromium } = load(); fs.mkdirSync(out, { recursive: true });
  const s = await serve();
  try { await Promise.all(lists.map(l => play(l, s.address().port, chromium))); if (o.sheet) await glue(lists.flat().filter(x => x[0] === 'shot').map(x => x[1]), chromium); } finally { s.close(); }
})().catch(e => { console.error(e); process.exit(1); });
