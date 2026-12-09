// Dependency-free browser adaptation of lab/c.ts and the classic colony integrator.
// Fixed 50 ms steps; all random choices are seeded. No DOM, clocks or rendering.
export const WIDTH = 84, HEIGHT = 36, EXIT_Y = 18, TICK = 0.05;
export const SPEED = 7.5, TURN = 2.8, ACCELERATION = 8;
export const DEADLINE = 50, SHOT_EVERY = 6, THRESHOLD = 2.5;
export type Point = { x: number; y: number };
export type Ant = Point & { heading: number; speed: number; lane: number; phase: number; wander: number };
export type Mode = 'chill' | 'hunter';
export const PICKUP_RADIUS = { chill: 4.5, hunter: 2.4 } as const;
export type Phase = 'title' | 'playing' | 'won' | 'lost';
export const EXIT: Point = { x: WIDTH, y: EXIT_Y };
const corners = [[13,9],[34,9],[46,12],[60,10],[67,11],[71,15],[71,21],[65,25],[49,25],[39,29],[24,27],[14,26],[9,22],[8,16]];
export const trail = corners.map(([x,y], i) => {
  const [nx,ny] = corners[(i + 1) % corners.length], length = Math.hypot(nx-x, ny-y);
  return { x, y, dx: (nx-x)/length, dy: (ny-y)/length, length };
});
const perimeter = trail.reduce((sum, p) => sum + p.length, 0);
export const dist = (a: Point, b: Point) => Math.hypot(a.x-b.x, a.y-b.y);
export const toward = (a: Point, b: Point) => Math.atan2(b.y-a.y, b.x-a.x);
export function rng(seed: number) {
  return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
}
export function trailPoint(distance: number, lane = 0) {
  let d = ((distance % perimeter) + perimeter) % perimeter;
  for (const s of trail) {
    if (d <= s.length) return { x: s.x+s.dx*d-s.dy*lane, y: s.y+s.dy*d+s.dx*lane, heading: Math.atan2(s.dy,s.dx) };
    d -= s.length;
  }
  return { x: trail[0].x, y: trail[0].y+lane, heading: 0 };
}
export function nearestTrail(p: Point) {
  let best = Infinity, distance = 0, along = 0;
  for (const s of trail) {
    const projection = Math.max(0, Math.min(s.length, (p.x-s.x)*s.dx+(p.y-s.y)*s.dy));
    const gap = Math.hypot(p.x-s.x-projection*s.dx, p.y-s.y-projection*s.dy);
    if (gap < best) { best = gap; distance = along+projection; }
    along += s.length;
  }
  return { distance, gap: best };
}
export function trailHeading(a: Ant, time: number) {
  const offset = a.lane + a.wander*Math.sin(time*0.72+a.phase);
  return toward(a, trailPoint(nearestTrail(a).distance+4.8, offset));
}
export function advance(a: Ant, intent: number) {
  const turn = Math.atan2(Math.sin(intent-a.heading), Math.cos(intent-a.heading));
  a.heading += Math.max(-TURN*TICK, Math.min(TURN*TICK, turn));
  const cruise = SPEED*(1-0.21*Math.min(1, Math.abs(turn)/Math.PI));
  a.speed += Math.max(-ACCELERATION*TICK, Math.min(ACCELERATION*TICK, cruise-a.speed));
  a.speed = Math.max(0,a.speed);
  a.x = Math.max(0,Math.min(WIDTH,a.x+a.speed*Math.cos(a.heading)*TICK));
  a.y = Math.max(0,Math.min(HEIGHT,a.y+a.speed*Math.sin(a.heading)*TICK));
}
function colony(seed: number): Ant[] {
  const random = rng(seed);
  return Array.from({ length: 31 }, (_,i) => {
    const lane = (random()-0.5)*4.8;
    const p = trailPoint((i+random()*0.65)*perimeter/31+random()*2,lane);
    return { ...p, speed: 4+random()*3, lane, phase: random()*Math.PI*2, wander: random()<0.27 ? 4.2 : 0.65 };
  });
}
type Forager = { target: Point; back: number };
export class CrumbRun {
  phase: Phase = 'title';
  mode: Mode; seed: number; random: () => number;
  ants: Ant[] = []; player = 0; tick_ = 0;
  crumbs: (Point & { got: boolean })[] = [];
  foragers = new Map<number, Forager>(); nextWave = 2;
  heat: number[] = []; aim = -1; fireAt = 0; nextShot = SHOT_EVERY;
  shots: { at: Point; hit: boolean; time: number; ant: number }[] = [];
  scatterUntil = 0; scatter: number[] = [];
  target: Point | null = null; path: Point[] = []; outcome: '' | 'shot' | 'late' | 'escaped' = '';
  constructor(seed: number, mode: Mode = 'chill') { this.mode = mode; this.seed = seed >>> 0; this.random = rng(this.seed); this.reset(); }
  get time() { return this.tick_*TICK; }
  get collected() { return this.crumbs.filter(c => c.got).length; }
  get open() { return this.collected === 3; }
  get scattered() { return this.time < this.scatterUntil; }
  get cover() { return this.scattered || [...this.foragers.values()].filter(f => this.time < f.back).length >= 2; }
  get suspicion() { return Math.min(1,this.heat[this.player]/THRESHOLD); }
  get mostSuspicious() { return this.heat.reduce((best,h,i) => h > this.heat[best] ? i : best,0); }
  reset() {
    this.phase = 'title'; this.ants = colony(this.seed); this.random = rng(this.seed ^ 0xc4b5);
    this.player = Math.floor(this.random()*this.ants.length); this.crumbs = [];
    while (this.crumbs.length < 3) {
      const t = trailPoint(this.random()*165), side = this.random()<0.5 ? -1 : 1, off = 7+this.random()*4;
      const p = { x: t.x-Math.sin(t.heading)*off*side, y: t.y+Math.cos(t.heading)*off*side };
      if (p.x<3 || p.x>WIDTH-6 || p.y<2 || p.y>HEIGHT-2 || nearestTrail(p).gap<6) continue;
      if (this.crumbs.some(c => dist(c,p)<14)) continue;
      this.crumbs.push({ ...p, got: false });
    }
    this.tick_ = 0; this.foragers.clear(); this.nextWave = 2; this.heat = this.ants.map(() => 0);
    this.aim = -1; this.fireAt = 0; this.nextShot = SHOT_EVERY; this.shots = [];
    this.scatterUntil = 0; this.scatter = []; this.target = null;
    this.path = [{ x: this.ants[this.player].x, y: this.ants[this.player].y }]; this.outcome = '';
  }
  start(mode: Mode = this.mode) {
    if (this.phase !== 'title') return;
    this.mode = mode;
    this.phase = 'playing';
  }
  replay() { this.reset(); this.start(); }
  restart(seed: number) { this.seed = seed >>> 0; this.replay(); }
  go(p: Point | null) {
    if (this.phase !== 'playing') return;
    if (p && (!Number.isFinite(p.x) || !Number.isFinite(p.y))) return;
    this.target = p ? { x: Math.max(0,Math.min(WIDTH,p.x)), y: Math.max(0,Math.min(HEIGHT,p.y)) } : null;
  }
  tick() {
    if (this.phase !== 'playing') return;
    this.tick_++;
    const t = this.time;
    if (t >= this.nextWave) {
      for (let k=0;k<4;k++) {
        const i = Math.floor(this.random()*this.ants.length);
        if (i === this.player || this.foragers.has(i)) continue;
        const a = this.ants[i], near = this.crumbs[Math.floor(this.random()*3)];
        const target = this.random()<0.4 ? { x: near.x+(this.random()-0.5)*6, y: near.y+(this.random()-0.5)*6 }
          : { x: Math.max(2,Math.min(WIDTH-4,a.x+(this.random()-0.5)*26)), y: Math.max(2,Math.min(HEIGHT-2,a.y+(this.random()-0.5)*18)) };
        this.foragers.set(i,{ target, back: t+1.6+this.random()*1.4 });
      }
      this.nextWave = t+3.5+this.random()*2;
    }
    for (const [i,a] of this.ants.entries()) {
      if (i === this.player) continue;
      const fo = this.foragers.get(i);
      if (fo && t > fo.back+3) this.foragers.delete(i);
      advance(a,this.scattered ? this.scatter[i] : fo && t<fo.back && dist(a,fo.target)>1 ? toward(a,fo.target) : trailHeading(a,t));
    }
    const p = this.ants[this.player];
    const exitTarget = this.target?.x === EXIT.x && this.target?.y === EXIT.y;
    if (this.target && dist(p,this.target)<1.2 && !exitTarget) this.target = null;
    advance(p,this.target ? toward(p,this.target) : this.scattered ? this.scatter[this.player] : trailHeading(p,t));
    for (const c of this.crumbs) if (!c.got && dist(p,c)<PICKUP_RADIUS[this.mode]) {
      c.got = true;
      if (this.target && dist(this.target,c)<3) this.target = null;
    }
    if (this.tick_%2 === 0) this.path.push({ x: p.x, y: p.y });
    // Time off trail, especially alone, raises heat. Foragers provide real local cover.
    const trailGaps = this.ants.map(a => nearestTrail(a).gap);
    for (const [i,a] of this.ants.entries()) {
      const gap = trailGaps[i]-3;
      const company = this.ants.some((b,j) => j!==i && trailGaps[j]>3 && dist(a,b)<9);
      this.heat[i] = this.heat[i]*Math.exp(-TICK/4)+(gap>0 && !this.scattered ? TICK*Math.min(gap,6)*0.35*(company ? 0.3 : 1.5) : 0);
    }
    if (this.aim<0 && t>=this.nextShot && this.shots.length<3) {
      const best = this.mostSuspicious;
      if (this.heat[best]>THRESHOLD) { this.aim = best; this.fireAt = t+1; }
      else this.nextShot = t+1;
    }
    if (this.aim>=0 && t>=this.fireAt) {
      const hit = this.aim === this.player;
      this.shots.push({ at: { x: this.ants[this.aim].x, y: this.ants[this.aim].y }, hit, time: t, ant: this.aim });
      this.heat[this.aim] = 0; this.aim = -1; this.nextShot = t+SHOT_EVERY;
      this.scatterUntil = t+1.5; this.scatter = this.ants.map(() => this.random()*Math.PI*2);
      if (hit) { this.phase = 'lost'; this.outcome = 'shot'; return; }
    }
    if (this.open && p.x>=WIDTH-0.6 && Math.abs(p.y-EXIT_Y)<=2.6) { this.phase = 'won'; this.outcome = 'escaped'; }
    else if (t>=DEADLINE) { this.phase = 'lost'; this.outcome = 'late'; }
  }
}
// Visible-state reference bots, useful for deterministic balance checks.
export function greedyBot(l: CrumbRun) {
  const left = l.crumbs.filter(c => !c.got).sort((a,b) => dist(l.ants[l.player],a)-dist(l.ants[l.player],b));
  if (!l.target) l.go(left[0] ?? EXIT);
}
export function patientBot(l: CrumbRun) {
  const p = l.ants[l.player], h = l.heat[l.player];
  const top = l.mostSuspicious === l.player;
  const exitTarget = l.target?.x === EXIT.x && l.target?.y === EXIT.y;
  if (l.target && !exitTarget && (l.aim===l.player || (top && h>THRESHOLD*0.6))) { l.go(null); return; }
  if (l.target) return;
  const left = l.crumbs.filter(c => !c.got).sort((a,b) => dist(p,a)-dist(p,b));
  if (!left.length) { if (p.x>52 || l.time>42) l.go(EXIT); return; }
  if (l.cover && dist(p,left[0])<18 && l.aim<0) l.go(left[0]);
}

// No taps or steering: the player follows the trail for the whole round.
export function idleBot() {}

// A casual player checks the HUD twice a second and keeps walking between taps.
export function casualBot(l: CrumbRun) {
  if (l.tick_ % 10 !== 0) return;
  if (l.open) { l.go(EXIT); return; }
  if (l.suspicion > 0.7) { l.go(null); return; }
  if (l.cover || l.suspicion < 0.4) {
    const p = l.ants[l.player];
    const nearest = l.crumbs.filter(c => !c.got).sort((a,b) => dist(p,a)-dist(p,b))[0];
    l.go(nearest);
  }
}
