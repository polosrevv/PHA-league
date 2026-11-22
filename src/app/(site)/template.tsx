// A template (unlike a layout) re-mounts on every page change,
// so each page fades in when you navigate to it.
export default function LeagueTemplate({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
