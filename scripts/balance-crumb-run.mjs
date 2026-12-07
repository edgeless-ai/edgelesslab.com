// node scripts/balance-crumb-run.mjs [seed count] [--engine path/to/shipped-engine.ts]
// The optional module runs the same strategies against an archived, single-mode engine.
import { parseArgs } from 'node:util';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import * as current from '../src/app/play/move-like-a-bug/engine.ts';

const { values, positionals } = parseArgs({ options: { engine: { type: 'string' } }, allowPositionals: true });
const count = Number(positionals[0] ?? 300);
if (positionals.length > 1 || !Number.isSafeInteger(count) || count < 1) throw new Error('Expected a positive seed count');
const engine = values.engine ? await import(pathToFileURL(resolve(values.engine))) : current;
const modes = values.engine ? ['Shipped'] : ['chill', 'hunter'];
const bots = { casual: current.casualBot, patient: engine.patientBot, greedy: engine.greedyBot, idle: current.idleBot };

function median(numbers) {
  if (!numbers.length) return '—';
  numbers.sort((a,b) => a-b);
  const middle = Math.floor(numbers.length / 2);
  return Number(((numbers[middle] + numbers[Math.floor((numbers.length - 1) / 2)]) / 2).toFixed(3));
}

console.log(`Seeds 1000–${999+count} (${count} per strategy and mode)`);
console.log('mode\tbot\twins\twin %\tshot losses\tlate losses\tmedian win (s)\tmedian shots');
for (const mode of modes) {
  for (const [name, bot] of Object.entries(bots)) {
    const shots = [], times = [];
    let shot = 0, late = 0;
    for (let seed = 1000; seed < 1000+count; seed++) {
      const game = new engine.CrumbRun(seed, values.engine ? undefined : mode);
      game.start();
      while (game.phase === 'playing') { bot(game); game.tick(); }
      shots.push(game.shots.length);
      if (game.outcome === 'escaped') times.push(game.time);
      else if (game.outcome === 'shot') shot++;
      else if (game.outcome === 'late') late++;
      else throw new Error(`Unexpected outcome: ${game.outcome}`);
    }
    console.log([mode, name, times.length, (100*times.length/count).toFixed(1), shot, late, median(times), median(shots)].join('\t'));
  }
}
