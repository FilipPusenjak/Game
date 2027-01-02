// Takes the pictures of the look test (src/epic). First: npx vite build --config vite.look.config.ts
// Then: node scripts/look.cjs <folder> <width> <height> <sharpness> fall night arrival rim portrait
const { chromium } = require('playwright');
const fs = require('fs');
const http = require('http');
const path = require('path');
const [out, width, height, sharp, ...names] = process.argv.slice(2);
(async () => {
  const page = path.join(__dirname, '../dist/look/index.html');
  const server = http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); if (q.url === '/') fs.createReadStream(page).pipe(r); else { r.statusCode = 404; r.end(); } }).listen(0);
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await browser.newPage({ viewport: { width: +width, height: +height }, deviceScaleFactor: +sharp });
  p.on('pageerror', e => console.log(e.stack));
  await p.goto(`http://localhost:${server.address().port}/`);
  await p.waitForFunction(() => window.take, null, { timeout: 110000 });
  for (const n of names) {
    console.log(n, await p.evaluate(x => window.take(x), n));
    const url = await p.evaluate(() => document.querySelector('canvas').toDataURL('image/jpeg', 0.93));
    fs.writeFileSync(path.join(out, n + '.jpg'), Buffer.from(url.split(',')[1], 'base64'));
  }
  await browser.close();
  server.close();
})().catch(e => { console.log(e); process.exit(1); });
