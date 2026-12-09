import Link from "next/link";
import { createPageMetadata } from "@/lib/metadata";
import { CrumbGame } from "./crumb-run";

const pitch = "You are the mint ant. Steal three sugar crumbs, blend with 30 workers, and reach the exit before the hunter finds you.";
const tarball = "/play/move-like-a-bug/move-like-a-bug-0.2.1.tgz";
export const metadata = createPageMetadata({ title: "Move Like a Bug", description: pitch, path: "/play/move-like-a-bug/" });

export default function GamePage() {
  return <>
    <Link className="play-back" href="/play/">← All games</Link>
    <h1>Move Like a Bug</h1>
    <p className="play-pitch">{pitch}</p>
    <CrumbGame />
    <section className="play-guide" aria-label="Game instructions">
      <div><h2>Small ant. Big risk.</h2>
        <p>Tap a destination or steer with arrows / WASD. Blend (Space) follows the colony trail automatically. Nearby foragers make off-trail movement less suspicious; the meter falls as you rejoin the trail.</p>
        <p>The hunter has three shots and watches the most unusual ant. The glow shows its attention; a coral ring means a one-second aim has locked. Blend before it locks. Collect all three crumbs, then leave through the crack on the right within 50 seconds.</p>
      </div>
      <div><h2>Classic terminal edition</h2>
        <p>The original sugar-cube smuggling game, not the browser crumb run. With Node.js 24 or later, run</p>
        <code>npx https://edgelesslab.com{tarball}</code>
        <a href={tarball} download>Download classic terminal source</a>
      </div>
    </section>
  </>;
}
