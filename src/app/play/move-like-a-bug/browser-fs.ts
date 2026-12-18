// NOTICE: Adapted from Vercel Labs' tui docs, Apache-2.0. See tui-LICENSE.txt on the game page.
// tui only writes a file descriptor for plain, piped terminal output. The worker supplies a TTY.
export function writeSync(): never {
  throw new Error("A browser terminal has no file descriptor");
}
