// What happens after the Mars test. Run with: npm run late            24 games, 16 years each
//                                              npm run late -- 40 10   40 games, 10 years each
// Add --level=easy or --level=hard to play at another level, and --from=100 to use other luck numbers.
// The careful computer player plays every game until Mars passes its test. From there three others go on, each on a copy.
import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { inTrouble, latePlayers, passTheTest, playOn, type LateResult } from '../src/bots/later';
import { atLevel, copyGame, gameData } from '../src/sim';

interface Job { luck: number; years: number; level: string }
type Report = Record<string, LateResult> | null;

if (process.send) {
  process.on('message', ({ luck, years, level }: Job) => {
    const data = atLevel(gameData, level);
    const start = passTheTest(data, String(luck));
    const report: Report = start && Object.fromEntries(latePlayers.map(bot => [bot.id, playOn(data, copyGame(start), bot, String(luck), years)]));
    process.send!({ report });
  });
} else {
  void main();
}

async function main() {
  const args = process.argv.slice(2);
  const option = (name: string, or: string) => args.find(a => a.startsWith(`--${name}=`))?.split('=')[1] ?? or;
  const level = option('level', gameData.level);
  atLevel(gameData, level); // stops here if there is no such level
  const [games = 24, years = 16] = args.filter(a => /^\d+$/.test(a)).map(Number);
  const from = Number(option('from', '1'));
  const jobs: Job[] = Array.from({ length: games }, (_, i) => ({ luck: from + i, years, level }));
  const all: NonNullable<Report>[] = [];
  const started = Date.now();
  await Promise.all(
    Array.from({ length: Math.min(availableParallelism(), jobs.length) }, () => new Promise<void>((finish, fail) => {
      const worker = fork(process.argv[1], [], { execArgv: process.execArgv });
      const next = () => {
        const job = jobs.shift();
        if (job) worker.send(job);
        else {
          worker.kill();
          finish();
        }
      };
      worker.on('message', ({ report }: { report: Report }) => {
        if (report) all.push(report);
        next();
      });
      worker.on('error', fail);
      worker.on('exit', code => code && fail(new Error(`A worker stopped with code ${code}.`)));
      next();
    })),
  );
  const share = (list: LateResult[], test: (r: LateResult) => boolean) => `${Math.round((100 * list.filter(test).length) / list.length)}%`;
  const middle = (list: number[]) => list.sort((a, b) => a - b)[Math.floor(list.length / 2)];
  console.log(`${all.length} of ${games} ${level} games passed the Mars test, and were played for up to ${years} more years (${Math.round((Date.now() - started) / 1000)} seconds)\n`);
  console.table(Object.fromEntries(latePlayers.map(bot => {
    const list = all.map(x => x[bot.id]);
    return [bot.name, {
      Bankrupt: share(list, r => r.end === 'bankrupt'),
      'Everybody died': share(list, r => r.end === 'everybodyDied'),
      'In real trouble': share(list, inTrouble),
      People: middle(list.map(r => r.people)),
      Deaths: middle(list.map(r => r.deaths)),
      'Worlds reached': Math.round((10 * list.reduce((n, r) => n + r.reached, 0)) / list.length) / 10,
      'Least cash': middle(list.map(r => r.least)),
      'Cash at the end': middle(list.map(r => r.cash)),
      'Tried the silence': share(list, r => r.silences > 0),
      'Passed it': share(list, r => r.silent),
    }];
  })));
  for (const bot of latePlayers) console.log(`${bot.name}: ${bot.about}`);
}
