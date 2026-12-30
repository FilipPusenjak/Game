// Keeps two promises: the rules never touch the screens, and never mention data by name.
import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const read = (dir: string) => readdirSync(dir).map(f => ({ name: `${dir}/${f}`, text: readFileSync(`${dir}/${f}`, 'utf8') }));
const withoutComments = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

test('the rules use no React, browser, clock or unseeded luck', () => {
  for (const file of [...read('src/sim'), ...read('src/bots')]) {
    const code = withoutComments(file.text);
    for (const banned of [/from ['"]react/, /\bwindow\.[a-z]/, /\bdocument\b/, /localStorage/, /Math\.random/, /Date\.now|new Date/, /Math\.pow|\*\*/, /from ['"].*\/ui/]) {
      expect(code, `${file.name} must not contain ${banned}`).not.toMatch(banned);
    }
  }
});

test('no name from the data files appears in the rules', () => {
  const ids = read('src/data').flatMap(f => {
    const json = JSON.parse(f.text);
    const lists = Array.isArray(json) ? [json] : Object.values(json).filter(x => Array.isArray(x) && typeof x[0]?.id === 'string');
    return (lists as { id: string }[][]).flat().map(x => x.id);
  });
  expect(ids.length).toBeGreaterThan(3);
  for (const file of read('src/sim')) {
    const code = withoutComments(file.text).replace(/^import .*$/gm, '');
    for (const id of ids) expect(code, `${file.name} must not mention "${id}"`).not.toMatch(new RegExp(`['"\`.]${id}\\b`));
  }
});
