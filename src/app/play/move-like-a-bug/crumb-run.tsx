"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { CrumbRun, DEADLINE, EXIT, PICKUP_RADIUS, THRESHOLD, TICK, trail, type Mode, type Point } from "./engine";
import styles from "./crumb-run.module.css";

const MINT = '#9ae8bc', AMBER = '#ffb456', RED = '#ff795e';
const sy = (y: number) => y * 1.5 + 3;
const points = (path: Point[]) => path.map(p => `${p.x},${sy(p.y)}`).join(' ');

const modeKey = 'crumb-run-mode';
function readMode(): Mode {
  try { return localStorage.getItem(modeKey) === 'hunter' ? 'hunter' : 'chill'; }
  catch { return 'chill'; }
}
function subscribeMode(update: () => void) {
  window.addEventListener('storage', update);
  return () => window.removeEventListener('storage', update);
}
const defaultMode = (): Mode => 'chill';

export function CrumbGame() {
  const [game] = useState(() => new CrumbRun(1));
  const storedMode = useSyncExternalStore(subscribeMode, readMode, defaultMode);
  const [choice, setChoice] = useState<Mode | null>(null);
  const mode = game.phase === 'title' ? choice ?? storedMode : game.mode;
  const choose = (next: Mode) => {
    setChoice(next);
    try { localStorage.setItem(modeKey, next); } catch { /* Choice still applies to this session. */ }
  };
  const [, paint] = useState(0);
  const [visible, setVisible] = useState(false);
  const [paused, setPaused] = useState(false);
  const root = useRef<HTMLElement>(null);
  const board = useRef<SVGSVGElement>(null);
  const redraw = () => paint(n => n + 1);
  const playing = game.phase === 'playing', done = game.phase === 'won' || game.phase === 'lost';
  const active = visible && !paused;

  useEffect(() => {
    let intersects = false;
    const update = () => setVisible(intersects && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => { intersects = entry.isIntersecting; update(); }, { threshold: 0 });
    if (board.current) observer.observe(board.current);
    document.addEventListener('visibilitychange', update);
    return () => { observer.disconnect(); document.removeEventListener('visibilitychange', update); };
  }, []);

  useEffect(() => {
    if (!active || !playing) return;
    let id = 0, last = 0, clock = 0;
    const frame = (now: number) => {
      if (last) clock += Math.min(100, now - last);
      last = now;
      let changed = false;
      while (clock >= TICK*1000 && game.phase === 'playing') {
        clock -= TICK*1000; game.tick(); changed = true;
      }
      if (changed) paint(n => n + 1);
      if (game.phase === 'playing') id = requestAnimationFrame(frame);
    };
    id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
  }, [active, playing, game]);

  const begin = (same = false) => {
    if (done) {
      if (same) game.replay();
      else game.restart(crypto.getRandomValues(new Uint32Array(1))[0]);
    } else game.start(mode);
    setPaused(false); redraw(); root.current?.focus({ preventScroll: true });
  };
  const go = (p: Point | null) => { if (active) { game.go(p); redraw(); } };
  const key = (event: KeyboardEvent<HTMLElement>) => {
    if (!playing || !active || event.altKey || event.ctrlKey || event.metaKey) return;
    const p = game.ants[game.player];
    const moves: Record<string, Point> = { ArrowRight: {x:6,y:0}, d:{x:6,y:0}, ArrowLeft:{x:-6,y:0}, a:{x:-6,y:0}, ArrowUp:{x:0,y:-6}, w:{x:0,y:-6}, ArrowDown:{x:0,y:6}, s:{x:0,y:6} };
    const move = moves[event.key] ?? moves[event.key.toLowerCase()];
    if (move) { event.preventDefault(); go({ x:p.x+move.x, y:p.y+move.y }); }
    else if (event.key === ' ' && !(event.target instanceof HTMLButtonElement)) { event.preventDefault(); go(null); }
  };
  const p = game.ants[game.player], aimed = game.aim === game.player;
  const heat = Math.round(game.suspicion*100);
  const top = game.mostSuspicious === game.player;
  const status = aimed ? 'Locked on you — shot committed' : game.aim >= 0 ? 'Hunter locked on another ant' : top && game.heat[game.player] > THRESHOLD*0.6 ? 'You stand out. Blend back in!' : heat > 32 ? 'You look unusual' : 'Blending in';
  const spot = game.ants[game.aim >= 0 ? game.aim : game.mostSuspicious];
  const result = game.outcome === 'escaped' ? 'Sugar smuggled.' : game.outcome === 'shot' ? 'The hunter found you.' : 'Out of time.';
  const why = game.outcome === 'escaped' ? 'All three crumbs made it through the crack.' : game.outcome === 'shot' ? 'You stood out most when the hunter locked on. Leave the trail with nearby foragers; blend before the aim locks.' : `You collected ${game.collected}/3 crumbs. Bring all three to the right-hand exit within 50 seconds.`;

  return <section ref={root} tabIndex={0} onKeyDown={key} className={styles.game} aria-label="Crumb run game" data-mode={mode} data-phase={game.phase} data-active={active} data-tick={game.tick_} data-seed={game.seed}>
    <div className={styles.hud}>
      <div><span className={styles.eyebrow}>CRUMB RUN · {mode.toUpperCase()}</span><strong>{game.collected}/3 <span>crumbs</span></strong></div>
      <div><span className={styles.eyebrow}>HUNTER</span><strong>{3-game.shots.length} <span>shots left</span></strong></div>
      <div><span className={styles.eyebrow}>{done ? 'FINISHED' : 'TIME LEFT'}</span><strong>{done ? game.time.toFixed(1) : Math.ceil(DEADLINE-game.time)}<span>s</span></strong></div>
    </div>
    <div className={styles.arena}>
      <svg ref={board} viewBox="-3 0 90 60" role="img" aria-label="Colony chamber. You are the mint ant. Tap a sugar crumb or a destination to walk there." onPointerDown={event => {
        if (!playing || !active) return;
        const r = event.currentTarget.getBoundingClientRect();
        go({ x: (event.clientX-r.left)/r.width*90-3, y: ((event.clientY-r.top)/r.height*60-3)/1.5 });
        root.current?.focus({ preventScroll: true });
      }}>
        <rect x="-2" y="1" width="88" height="58" rx="3" fill="#101f21" stroke="#52736b" strokeWidth=".35" />
        <polyline points={trail.map(t => `${t.x},${sy(t.y)}`).concat(`${trail[0].x},${sy(trail[0].y)}`).join(' ')} fill="none" stroke="#34584b" strokeWidth="5.5" strokeLinejoin="round" />
        <polyline points={trail.map(t => `${t.x},${sy(t.y)}`).concat(`${trail[0].x},${sy(trail[0].y)}`).join(' ')} fill="none" stroke="#7aa58c" strokeWidth=".25" strokeDasharray=".5 1.2" />
        {playing && <ellipse cx={spot.x} cy={sy(spot.y)} rx={game.aim>=0 ? 5 : 9} ry={game.aim>=0 ? 7.5 : 13.5} fill="#ffb456" fillOpacity={game.aim>=0 ? '.17' : '.06'} stroke={game.aim>=0 ? RED : '#ac8d51'} strokeWidth=".35" strokeDasharray={game.aim>=0 ? undefined : '1 1'} />}
        <rect x="82" y={sy(EXIT.y)-4} width="4" height="8" fill={game.open ? MINT : '#736044'} />
        <text x="83.8" y={sy(EXIT.y)+1.5} textAnchor="middle" fontSize="4" fill="#10201c">{game.open ? '›' : '×'}</text>
        <text x="70" y="5" fontSize="2.2" fill={game.open ? MINT : '#c7b98f'}>{game.open ? 'EXIT OPEN →' : 'EXIT: 3 CRUMBS'}</text>
        {game.crumbs.map((c,i) => <g key={i} transform={`translate(${c.x} ${sy(c.y)})`} opacity={c.got ? .25 : 1} data-crumb={i} data-got={c.got}>
          <ellipse rx={PICKUP_RADIUS[mode]} ry={PICKUP_RADIUS[mode]*1.5} fill={c.got ? 'none' : '#f5f1d6'} fillOpacity=".08" />
          <path d="M0 -1.7 L.65 -.6 L1.7 0 L.65 .6 L0 1.7 L-.65 .6 L-1.7 0 L-.65 -.6 Z" fill={c.got ? MINT : '#fff5d4'} />
          <text x="2" y="-1.8" fontSize="2.3" fill="#fff5d4">{c.got ? '✓' : i+1}</text>
        </g>)}
        {done && <polyline points={points(game.path)} fill="none" stroke={MINT} strokeWidth=".45" strokeOpacity=".75" data-testid="run-path" />}
        {game.shots.map((s,i) => <g key={i} transform={`translate(${s.at.x} ${sy(s.at.y)})`} data-testid="hunter-guess">
          <circle r="2.3" fill="#101f21" stroke={RED} strokeWidth=".3" />
          <path d="M-1 -1 L1 1 M1 -1 L-1 1" stroke={RED} strokeWidth=".5" />
          <text x="2.5" y="1" fill={RED} fontSize="2.5">{i+1}</text>
        </g>)}
        {game.target && playing && <g data-testid="destination" transform={`translate(${game.target.x} ${sy(game.target.y)})`} stroke={MINT} strokeWidth=".4"><circle r="2.3" fill="none"/><path d="M-1 0 H1 M0 -1 V1"/></g>}
        {game.ants.map((a,i) => ({a,i})).sort((a,b) => Number(a.i===game.player)-Number(b.i===game.player)).map(({a,i}) => <g key={i} transform={`translate(${a.x} ${sy(a.y)})`} data-ant={i} data-player={i===game.player}>
          {i===game.player && <><circle r="2.35" fill="#10251c" fillOpacity=".8" stroke={MINT} strokeWidth=".35"/><path d="M-1 -4 L0 -2.8 L1 -4" fill={MINT}/></>}
          <g transform={`rotate(${a.heading*180/Math.PI})`} fill={i===game.player ? MINT : game.aim===i ? RED : AMBER} stroke={i===game.player ? MINT : AMBER} strokeWidth=".22">
            <path d="M-.5 -.5 L-1.1 -1.3 M0 -.5 L.3 -1.4 M.4 -.4 L1.1 -1.1 M-.5 .5 L-1.1 1.3 M0 .5 L.3 1.4 M.4 .4 L1.1 1.1" fill="none"/>
            <ellipse cx="-.7" rx=".65" ry=".5"/><circle r=".4"/><circle cx=".7" r=".45"/>
          </g>
          {game.aim===i && <circle r="3.4" fill="none" stroke={RED} strokeWidth=".5"/>}
        </g>)}
        {game.phase==='title' && <text x={p.x} y={sy(p.y)+5.5} fill={MINT} fontSize="2.6" textAnchor="middle">YOU</text>}
      </svg>
      {playing && !active && <div className={styles.pause}>Paused{paused && <button onClick={() => setPaused(false)}>Resume</button>}</div>}
    </div>
    {game.phase==='title' ? <div className={styles.intro}>
      <h2>You are the mint ant.</h2>
      <ol><li>Tap to collect <b>3 sugar crumbs</b>, then reach the right exit.</li><li>Go with nearby foragers. Alone off-trail, you stand out.</li></ol>
      <fieldset className={styles.modes}>
        <legend>Difficulty · {mode === 'chill' ? 'Wide pickup radius' : 'Close pickup only'}</legend>
        {(['chill','hunter'] as const).map(option => <label key={option}>
          <input type="radio" name="crumb-run-mode" value={option} checked={mode === option} onChange={() => choose(option)}/>
          {option === 'chill' ? 'Chill' : 'Hunter'}
        </label>)}
      </fieldset>
      <button className={styles.primary} onClick={() => begin()}>Start crumb run</button>
    </div> : done ? <div className={styles.result} aria-live="polite">
      <h2>{result}</h2><p>{why}</p>
      <p className={styles.legend}>Mint line: your path · Coral crosses: hunter guesses</p>
      <ol className={styles.guesses} aria-label="Hunter guesses">{game.shots.map((s,i) => <li key={i}>#{i+1} at {s.time.toFixed(1)}s: {s.hit ? 'you — caught' : 'another ant — missed'}</li>)}</ol>
      <div className={styles.buttons}><button className={styles.primary} onClick={() => begin(true)}>Replay same course</button><button onClick={() => begin()}>New course</button></div>
    </div> : <div className={styles.live}>
      <div className={styles.readout}><label htmlFor="bug-suspicion">Suspicion <b>{heat}%</b></label><span className={aimed ? styles.danger : ''}>{status}</span></div>
      <meter id="bug-suspicion" min="0" max="100" value={heat} aria-label="Your suspicion" />
      <p className={game.cover ? styles.cover : styles.hint}>{game.scattered ? 'Colony scattering — cover now.' : game.cover ? 'Foragers out — move near them for cover.' : 'No wave yet. Blend along the trail.'}</p>
      <p className={styles.hint}>{game.aim>=0 ? `Shot in ${Math.max(0,game.fireAt-game.time).toFixed(1)}s. A locked aim follows its ant.` : game.open ? 'All crumbs collected. Head to the right exit →' : 'Tap a crumb to walk there. Blend to rejoin the trail.'}</p>
      <div className={styles.buttons}><button onClick={() => go(null)} disabled={!active}>Blend into trail <kbd>Space</kbd></button><button onClick={() => { setPaused(v => !v); }}>{paused ? 'Resume' : 'Pause'}</button>{game.open && <button onClick={() => go(EXIT)} disabled={!active}>Exit →</button>}</div>
    </div>}
    <p className={styles.controls}>Tap to walk · Arrows / WASD to steer · Space to blend<br/>Hunter watches the most unusual movement. Its glow shows attention.</p>
  </section>;
}
