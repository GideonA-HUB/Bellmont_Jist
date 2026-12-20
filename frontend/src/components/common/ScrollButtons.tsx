import { useEffect, useState, type CSSProperties } from "react";
import { useLocation } from "react-router-dom";

function pageScrollState() {
  const top = window.scrollY;
  const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  return {
    canUp: top > 24,
    canDown: max - top > 24,
    scrollable: max > 48,
    progress: max > 0 ? Math.min(1, Math.max(0, Math.round((top / max) * 100) / 100)) : 0,
  };
}

export default function ScrollButtons() {
  const location = useLocation();
  const [{ canUp, canDown, scrollable, progress }, setState] = useState(pageScrollState);

  useEffect(() => {
    const update = () => setState(pageScrollState());
    update();
    const frame = window.requestAnimationFrame(update);
    const settle = window.setTimeout(update, 600);
    const observer = new ResizeObserver(update);
    observer.observe(document.documentElement);
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(settle);
      observer.disconnect();
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [location.pathname]);

  if (!scrollable) return null;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const behavior: ScrollBehavior = reduceMotion ? "auto" : "smooth";

  return (
    <div className="scroll-dock" role="group" aria-label="Page scroll" style={{ "--scroll-progress": progress } as CSSProperties}>
      <button
        className="scroll-dock-btn"
        type="button"
        aria-label="Scroll to top"
        title="Back to top"
        disabled={!canUp}
        onClick={() => window.scrollTo({ top: 0, behavior })}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6.5 14.5 12 9l5.5 5.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <span className="scroll-dock-track" aria-hidden="true"><span /></span>
      <button
        className="scroll-dock-btn"
        type="button"
        aria-label="Scroll to bottom"
        title="Go to bottom"
        disabled={!canDown}
        onClick={() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior })}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6.5 9.5 12 15l5.5-5.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
  );
}
