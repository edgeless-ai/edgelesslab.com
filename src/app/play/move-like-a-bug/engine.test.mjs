import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CrumbRun, DEADLINE, EXIT, HEIGHT, SPEED, TICK, TURN, WIDTH, casualBot, dist, greedyBot, idleBot, nearestTrail, patientBot } from './engine.ts';
const snapshot = l => JSON.stringify({ ants:l.ants, crumbs:l.crumbs, heat:l.heat, shots:l.shots, path:l.path, phase:l.phase, time:l.time });
const run = (seed,bot,mode='chill') => {
  const l = new CrumbRun(seed,mode); l.start();
  while (l.phase==='playing') { bot?.(l); l.tick(); }
  return l;
};
test('idle title and completed rounds do not tick; start is explicit', () => {
  const l = new CrumbRun(1), before = snapshot(l);
  l.go(EXIT); for(let i=0;i<100;i++) l.tick();
  assert.equal(snapshot(l),before); assert.equal(l.target,null);
  l.start(); l.tick(); assert.equal(l.time,TICK);
  l.phase='lost'; const end=snapshot(l); l.start(); l.tick(); assert.equal(snapshot(l),end);
});
test('31 ants and three distinct off-trail crumbs for every sampled seed', () => {
  for(let seed=0;seed<100;seed++) {
    const l=new CrumbRun(seed); assert.equal(l.ants.length,31); assert.equal(l.crumbs.length,3);
    for(const c of l.crumbs) { assert(nearestTrail(c).gap>=6); assert(!c.got); }
    assert(dist(l.crumbs[0],l.crumbs[1])>=14);
    assert(dist(l.crumbs[0],l.crumbs[2])>=14); assert(dist(l.crumbs[1],l.crumbs[2])>=14);
  }
});
test('crumb pickup is proximity-based, unique, and exit stays locked until all three', () => {
  const l=new CrumbRun(1); l.start();
  for(let i=0;i<3;i++) {
    Object.assign(l.ants[l.player],l.crumbs[i]); l.tick();
    assert.equal(l.collected,i+1); assert.equal(l.open,i===2);
  }
  l.tick(); assert.equal(l.collected,3);
});
test('right exit requires all crumbs (controlled boundary fixture)', () => {
  const l=new CrumbRun(1); l.start();
  Object.assign(l.ants[l.player],EXIT,{heading:0}); l.go(EXIT); l.tick();
  assert.equal(l.phase,'playing');
  l.crumbs.forEach(c=>c.got=true); l.tick();
  assert.equal(l.phase,'won'); assert.equal(l.outcome,'escaped');
});
test('hunter selects highest heat, telegraphs for a full second, then catches (rule fixture)', () => {
  const l=new CrumbRun(1); l.start(); l.tick_=119;
  l.heat[l.player]=20;
  l.tick(); assert.equal(l.aim,l.player); assert.equal(l.fireAt,l.time+1); assert.equal(l.shots.length,0);
  while(l.time+TICK<l.fireAt) { l.tick(); assert.equal(l.shots.length,0); }
  l.tick(); assert.equal(l.phase,'lost'); assert.equal(l.outcome,'shot');
  assert.equal(l.shots[0].hit,true); assert.equal(l.shots[0].ant,l.player);
});
test('misses spend one of three shots and scatter provides a cover window (rule fixture)', () => {
  const l=new CrumbRun(1); l.start();
  for(let i=0;i<3;i++) {
    l.aim=(l.player+1)%31; l.fireAt=l.time; l.tick();
    assert.equal(l.shots.length,i+1); assert.equal(l.shots[i].hit,false); assert(l.scattered); assert(l.cover);
  }
  l.nextShot=0; l.heat.fill(30); l.tick(); assert.equal(l.aim,-1); assert.equal(l.shots.length,3);
});
test('deadline loses without collecting; natural no-input strategy cannot win', () => {
  const l=new CrumbRun(1); l.start(); l.nextShot=Infinity; l.tick_=DEADLINE/TICK-1; l.tick();
  assert.equal(l.outcome,'late'); assert.equal(l.time,50);
  for(let seed=1;seed<=20;seed++) assert.equal(run(seed).phase,'lost');
});
test('bounded targets and shared speed/turn limits; invalid input cannot poison state', () => {
  const l=new CrumbRun(3); l.start(); l.nextShot=Infinity;
  l.go({x:Infinity,y:NaN}); assert.equal(l.target,null);
  l.go({x:1000,y:-1000}); assert.deepEqual(l.target,{x:WIDTH,y:0});
  for(let i=0;i<500;i++) {
    const before=l.ants.map(a=>({...a})); l.tick();
    l.ants.forEach((a,j)=> {
      assert(a.x>=0 && a.x<=WIDTH && a.y>=0 && a.y<=HEIGHT);
      assert(a.speed>=0 && a.speed<=SPEED);
      assert(dist(a,before[j])<=SPEED*TICK+1e-9);
      assert(Math.abs(a.heading-before[j].heading)<=TURN*TICK+1e-9);
    });
  }
});
test('seed and action history deterministically replay; replay resets all round state', () => {
  for (const mode of ['chill','hunter']) {
    const first=run(5,patientBot,mode), second=run(5,patientBot,mode);
    assert.equal(snapshot(first),snapshot(second));
    first.replay(); const fresh=new CrumbRun(5,mode); fresh.start();
    assert.equal(snapshot(first),snapshot(fresh)); assert.equal(first.aim,-1); assert.equal(first.foragers.size,0);
    assert.equal(first.mode,mode);
    first.restart(9); const other=new CrumbRun(9,mode); other.start(); assert.equal(snapshot(first),snapshot(other));
    assert.equal(first.mode,mode);
  }
});
test('real bots can win without forcing outcomes; patient and greedy strategies differ', () => {
  let patient=0, greedy=0;
  for(let seed=1000;seed<1100;seed++) {
    if(run(seed,patientBot,'hunter').phase==='won') patient++;
    if(run(seed,greedyBot,'hunter').phase==='won') greedy++;
  }
  console.log(`Seeds 1000–1099: patient ${patient}/100, greedy ${greedy}/100`);
  assert(patient>0 && greedy>0); assert(patient>greedy);
});

test('Chill is the first-play default and difficulty stays fixed during a round', () => {
  const game = new CrumbRun(1);
  assert.equal(game.mode, 'chill');
  game.start('hunter');
  game.start('chill');
  assert.equal(game.mode, 'hunter');
});

test('the same approach can collect a crumb earlier in Chill', () => {
  for (const mode of ['chill', 'hunter']) {
    const game = new CrumbRun(1, mode);
    game.start();
    const crumb = game.crumbs[0];
    Object.assign(game.ants[game.player], { x: crumb.x - 3.5, y: crumb.y, heading: 0 });
    game.go(crumb);
    game.tick();
    assert.equal(crumb.got, mode === 'chill');
  }
});

for (const mode of ['chill', 'hunter']) {
  test(`${mode} casual and idle win rates across fixed seeds 1000–1099`, () => {
    let casual = 0, idle = 0;
    for (let seed = 1000; seed < 1100; seed++) {
      if (run(seed, casualBot, mode).phase === 'won') casual++;
      if (run(seed, idleBot, mode).phase === 'won') idle++;
    }
    const [min, max] = mode === 'chill' ? [45, 65] : [30, 45];
    assert(casual >= min && casual <= max, `${mode} casual won ${casual}/100, expected ${min}–${max}`);
    assert(idle < 5, `${mode} idle won ${idle}/100`);
  });
}
