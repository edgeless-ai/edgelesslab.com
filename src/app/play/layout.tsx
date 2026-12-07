import { Nav } from "@/components/nav";
import { Footer } from "@/components/footer";
import "./play.css";

export default function PlayLayout({ children }: { children: React.ReactNode }) {
  return <><Nav /><main id="main-content" className="play-shell">{children}</main><Footer /></>;
}
