import Link from "next/link";
import { createPageMetadata } from "@/lib/metadata";
import { LiveTerminal } from "./live-terminal";

const pitch = "Smuggle a sugar cube through a colony of 31 ants. The hunter has three guesses.";
const tarball = "/play/move-like-a-bug/move-like-a-bug-0.2.1.tgz";
export const metadata = createPageMetadata({ title: "Move Like a Bug", description: pitch, path: "/play/move-like-a-bug/" });

export default function GamePage() {
  return <>
    <Link className="play-back" href="/play/">← All games</Link>
    <h1>Move Like a Bug</h1>
    <p className="play-pitch">{pitch}</p>
    <LiveTerminal />
    <section className="play-guide" aria-label="Game instructions">
      <div><h2>Controls</h2>
        <p>Press Enter to begin. Tap a marked ant or type its label to take the sugar. Steer with the arrows, WASD, or the pad. A pale ring briefly marks your ant as you steer. Tap the board to find it again. Release to blend back into the trail.</p>
        <p>Slip through the crack on the right when it opens. Q quits the round.</p>
      </div>
      <div><h2>Run it in your terminal</h2>
        <p>With Node.js 24 or later, run</p>
        <code>npx https://edgelesslab.com{tarball}</code>
        <a href={tarball} download>Download the game source</a>
      </div>
    </section>
  </>;
}
