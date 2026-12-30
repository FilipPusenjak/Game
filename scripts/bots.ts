// Run with: npm run bots            1,000 games for every strategy
//           npm run bots -- 200     200 games each
//           npm run bots -- 1000 careful beginner
// Add --level=easy or --level=hard to play at another level, --from=5000 to use other luck numbers, or --pay=0.9 to cut what customers pay by 10%.
import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { playGame, strategies, type Result } from '../src/bots/strategies';
import { atLevel, gameData, type GameData } from '../src/sim';

interface Job { bot: string; from: number; to: number; pay: number; level: string }
type Report = { bot: string; results: Result[] };

if (process.send) {
  process.on('message', (job: Job) => {
    const data: GameData = JSON.parse(JSON.stringify(atLevel(gameData, job.level)));
    for (const c of data.missions) c.payMillions *= job.pay;
    const bot = strategies.find(b => b.id === job.bot)!;
    const results: Result[] = [];
    for (let i = job.from; i < job.to; i++) results.push(playGame(data, bot, String(i)));
    process.send!({ bot: job.bot, results } satisfies Report);
  });
} else {
  void main();
}

async function main() {
  const args = process.argv.slice(2);
  const option = (name: string, or: number) => Number(args.find(a => a.startsWith(`--${name}=`))?.split('=')[1] ?? or);
  const level = args.find(a => a.startsWith('--level='))?.split('=')[1] ?? gameData.level;
  atLevel(gameData, level); // stops here if there is no such level
  const plain = args.filter(a => !a.startsWith('--'));
  const games = Number(plain.find(a => /^\d+$/.test(a)) ?? 1000);
  const names = plain.filter(a => !/^\d+$/.test(a));
  const chosen = strategies.filter(b => names.length === 0 || names.includes(b.id));
  const [from, pay] = [option('from', 1), option('pay', 1)];

  const jobs: Job[] = [];
  const size = Math.max(5, Math.ceil(games / 20));
  for (const bot of chosen) for (let i = 0; i < games; i += size) jobs.push({ bot: bot.id, from: from + i, to: from + Math.min(games, i + size), pay, level });
  const all = new Map<string, Result[]>(chosen.map(b => [b.id, []]));
  const started = Date.now();
  const total = jobs.length;
  let done = 0;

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
      worker.on('message', (r: Report) => {
        all.get(r.bot)!.push(...r.results);
        if (process.stderr.isTTY) process.stderr.write(`\r${Math.round((100 * ++done) / total)}% done `);
        next();
      });
      worker.on('error', fail);
      worker.on('exit', code => code && fail(new Error(`A worker stopped with code ${code}.`)));
      next();
    })),
  );
  if (process.stderr.isTTY) process.stderr.write('\r            \r');

  const share = (list: Result[], test: (r: Result) => boolean) => Math.round((100 * list.filter(test).length) / list.length) + '%';
  const middle = (list: number[]) => (list.length ? list.sort((a, b) => a - b)[Math.floor(list.length / 2)] : null);
  console.log(`${games} ${level} games for each strategy, luck numbers ${from} to ${from + games - 1}${pay !== 1 ? `, customer pay times ${pay}` : ''} (${Math.round((Date.now() - started) / 1000)} seconds)\n`);
  console.table(
    Object.fromEntries(
      chosen.map(bot => {
        const list = all.get(bot.id)!;
        const wins = list.filter(r => r.end === 'won');
        const odds = list.map(r => r.firstOdds).filter((x): x is number => x !== null);
        const [low, mid, high] = [0.1, 0.5, 0.9].map(q => odds.sort((a, b) => a - b)[Math.floor(q * odds.length)]);
        return [
          bot.name,
          {
            Wins: share(list, r => r.end === 'won'),
            Bankrupt: share(list, r => r.end === 'bankrupt'),
            'Colony died': share(list, r => r.end === 'colonyDied'),
            Unfinished: share(list, r => r.end === 'unfinished'),
            'Usual winning window': middle(wins.map(r => r.windows)) ?? '-',
            'Odds at first hold': odds.length ? `${low} / ${mid} / ${high}` : '-',
            'First seen odds': middle(list.map(r => r.firstSeen).filter((x): x is number => x !== null)) ?? '-',
          },
        ];
      }),
    ),
  );
  for (const bot of chosen) console.log(`${bot.name}: ${bot.about}`);
}
