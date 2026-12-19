import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";

function pageScrollState() {
  const top = window.scrollY;
  const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  return {
    canUp: top > 24,
    canDown: max - top > 24,
    scrollable: max > 48,
  };
}

export default function ScrollButtons() {
  const location = useLocation();
  const [{ canUp, canDown, scrollable }, setState] = useState(pageScrollState);

  useEffect(() => {
    const update = () => setState(pageScrollState());
    update();
    const frame = window.requestAnimationFrame(update);
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [location.pathname]);

  if (!scrollable) return null;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const behavior: ScrollBehavior = reduceMotion ? "auto" : "smooth";

  return (
    <div className="scroll-fabs" role="group" aria-label="Page scroll">
      <button
        className="scroll-fab"
        type="button"
        aria-label="Scroll to top"
        disabled={!canUp}
        onClick={() => window.scrollTo({ top: 0, behavior })}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 14.5 12 8.5l6 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <button
        className="scroll-fab"
        type="button"
        aria-label="Scroll to bottom"
        disabled={!canDown}
        onClick={() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior })}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 9.5 12 15.5l6-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
  );
}
