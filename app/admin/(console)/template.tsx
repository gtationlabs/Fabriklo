/** Re-mounts on every admin navigation so each page eases in (disabled for reduced motion in globals.css). */
export default function ConsoleTemplate({ children }: { children: React.ReactNode }) {
  return <div className="admin-page">{children}</div>;
}
