import { useEffect, useState } from "react";

const QUERY = "(max-width: 899px)";

/** Compact viewport used for intentional single-pane phone/tablet-portrait layouts. */
export function useCompactViewport(): boolean {
  const [compact, setCompact] = useState(() => (typeof window.matchMedia === "function" ? window.matchMedia(QUERY).matches : window.innerWidth <= 899));
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const media = window.matchMedia(QUERY);
    const update = () => setCompact(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return compact;
}
