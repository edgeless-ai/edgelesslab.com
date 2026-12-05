import Link from "next/link";
import { createPageMetadata } from "@/lib/metadata";

export const metadata = createPageMetadata({
  title: "Play", description: "Playable terminal games from Edgeless Lab.", path: "/play/",
});

export default function PlayIndex() {
  return <>
    <h1>Play</h1>
    <Link className="play-card" href="/play/move-like-a-bug/">
      <img src="/play/move-like-a-bug/colony.webp" alt="" width="540" height="540" />
      <div><h2>Move Like a Bug</h2>
        <p>Smuggle a sugar cube through a colony of 31 ants. The hunter has three guesses.</p>
        <span>Play game <span aria-hidden="true">↗</span></span>
      </div>
    </Link>
  </>;
}
