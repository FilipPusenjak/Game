// Run with: npm run check-data
import { checkData, gameData } from '../src/sim';

const problems = checkData(gameData);
if (problems.length === 0) console.log('The data files are fine.');
else {
  console.log(`${problems.length} ${problems.length === 1 ? 'problem' : 'problems'} in the data files:`);
  for (const p of problems) console.log(`- ${p}`);
  process.exitCode = 1;
}
