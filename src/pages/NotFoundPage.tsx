import { Link } from "react-router-dom";

export function NotFoundPage() {
  return (
    <div className="page not-found">
      <span className="sidebar__label">404 · NOT FOUND</span>
      <h1>This page isn’t in the demo workspace.</h1>
      <p>The route may be unavailable or the mock menu may not include it.</p>
      <Link className="button button--primary" to="/">Return to Component Lab</Link>
    </div>
  );
}
