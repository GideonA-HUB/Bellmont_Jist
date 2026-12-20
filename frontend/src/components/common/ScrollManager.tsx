import { useEffect, useLayoutEffect, useRef } from "react";
import { useLocation, useNavigate, useNavigationType } from "react-router-dom";

/**
 * Scroll behaviour for the whole single-page app:
 *  - opening a new page starts at the top
 *  - going back or forward returns to the exact position left on that page
 *  - reloading returns to the exact position held before the reload
 *  - in-page links (#section) scroll to their target and become history entries
 *
 * Positions are stored per history entry (history key + URL) in sessionStorage.
 */

const STORE_KEY = "btb:scroll:v1";
const MAX_ENTRIES = 200;
const RESTORE_TIMEOUT_MS = 8000;
const RESTORE_SETTLE_MS = 700;

type Store = Record<string, number>;

function readStore(): Store {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(STORE_KEY) || "{}");
    return parsed && typeof parsed === "object" ? (parsed as Store) : {};
  } catch {
    return {};
  }
}

const memory: Store = readStore();
let activeId = "";
let restoring = false;
let persistTimer = 0;

function persist() {
  window.clearTimeout(persistTimer);
  persistTimer = 0;
  try {
    sessionStorage.setItem(STORE_KEY, JSON.stringify(memory));
  } catch {
    /* storage unavailable or full: positions stay in memory for this session */
  }
}

function schedulePersist() {
  if (persistTimer) return;
  persistTimer = window.setTimeout(persist, 150);
}

function save(id: string, y: number) {
  if (!id || restoring) return;
  delete memory[id];
  memory[id] = Math.max(0, Math.round(y));
  const keys = Object.keys(memory);
  if (keys.length > MAX_ENTRIES) {
    for (const key of keys.slice(0, keys.length - MAX_ENTRIES)) delete memory[key];
  }
}

function entryId(key: string, pathname: string, search: string) {
  return `${key}|${pathname}${search}`;
}

function maxScroll() {
  return Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
}

function jump(top: number) {
  window.scrollTo({ top, left: 0, behavior: "instant" });
}

function documentNavigationType() {
  const entry = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  return entry?.type ?? "navigate";
}

function decodeHash(hash: string) {
  const raw = hash.replace(/^#/, "");
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export default function ScrollManager() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const navigate = useNavigate();
  const previousPath = useRef<string | null>(null);
  const initialId = useRef<string | null>(null);
  const leftInitial = useRef(false);
  const locationRef = useRef(location);

  const navigateRef = useRef(navigate);

  useLayoutEffect(() => {
    locationRef.current = location;
    navigateRef.current = navigate;
  }, [location, navigate]);

  // Take over scroll restoration from the browser and keep positions saved.
  useEffect(() => {
    const previousMode = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";

    const onScroll = () => {
      save(activeId, window.scrollY);
      schedulePersist();
    };
    const flush = () => {
      save(activeId, window.scrollY);
      persist();
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };

    // Record the position of the page being left just before a new history entry is added.
    // (Back/forward need no hook: scroll events keep the current entry's position saved.)
    const originalPush = window.history.pushState;
    window.history.pushState = function pushState(...args: Parameters<History["pushState"]>) {
      flush();
      return originalPush.apply(this, args);
    };

    // Same-page anchors become real history entries so Back returns to where the click happened.
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target as Element | null;
      const anchor = target?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor || (anchor.target && anchor.target !== "_self") || anchor.hasAttribute("download")) return;
      const href = anchor.getAttribute("href") || "";
      if (!href.startsWith("#") || href.length < 2) return;
      event.preventDefault();
      const current = locationRef.current;
      if (current.hash === href) {
        scrollToHash(href, true);
        return;
      }
      navigateRef.current({ pathname: current.pathname, search: current.search, hash: href });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pagehide", flush);
    window.addEventListener("beforeunload", flush);
    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("click", onClick, true);
    return () => {
      window.history.scrollRestoration = previousMode;
      window.history.pushState = originalPush;
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("beforeunload", flush);
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("click", onClick, true);
    };
  }, []);

  // Decide where each navigation should land.
  useLayoutEffect(() => {
    const id = entryId(location.key, location.pathname, location.search);
    activeId = id;
    if (initialId.current === null) initialId.current = id;
    else if (id !== initialId.current) leftInitial.current = true;
    const first = !leftInitial.current;
    const pathChanged = previousPath.current !== null && previousPath.current !== location.pathname;
    previousPath.current = location.pathname;

    const saved = memory[id];
    let cancel: () => void = () => undefined;

    if (first) {
      const kind = documentNavigationType();
      if ((kind === "reload" || kind === "back_forward") && saved !== undefined) {
        cancel = restoreTo(saved);
      } else if (location.hash) {
        cancel = scrollToHash(location.hash, false);
      }
    } else if (navigationType === "POP") {
      if (saved !== undefined) cancel = restoreTo(saved);
      else if (location.hash) cancel = scrollToHash(location.hash, false);
      else if (pathChanged) jump(0);
    } else if (location.hash) {
      cancel = scrollToHash(location.hash, !pathChanged && navigationType === "PUSH");
    } else if (pathChanged) {
      jump(0);
    }

    return () => {
      cancel();
    };
  }, [location.key, location.pathname, location.search, location.hash, navigationType]);

  return null;
}

/** Return to a saved position, waiting for late-loading content to make it reachable. */
function restoreTo(target: number) {
  restoring = true;
  const start = performance.now();
  let reachedAt = 0;
  let timer = 0;
  let done = false;

  const stop = (commit: boolean) => {
    if (done) return;
    done = true;
    window.clearTimeout(timer);
    removeInterrupts();
    restoring = false;
    if (commit) {
      save(activeId, window.scrollY);
      schedulePersist();
    }
  };

  const interrupt = (event: Event) => {
    if (event.isTrusted) stop(true);
  };
  const interrupts: (keyof DocumentEventMap)[] = ["wheel", "touchstart", "keydown", "mousedown"];
  const removeInterrupts = () => interrupts.forEach((name) => document.removeEventListener(name, interrupt));
  interrupts.forEach((name) => document.addEventListener(name, interrupt, { passive: true }));

  const step = () => {
    if (done) return;
    const now = performance.now();
    const max = maxScroll();
    if (max >= target - 1) {
      if (Math.abs(window.scrollY - target) > 1) jump(target);
      if (!reachedAt) reachedAt = now;
      if (now - reachedAt >= RESTORE_SETTLE_MS) {
        stop(true);
        return;
      }
    } else {
      reachedAt = 0;
      if (now - start >= RESTORE_TIMEOUT_MS) {
        jump(max);
        stop(true);
        return;
      }
    }
    timer = window.setTimeout(step, 40);
  };

  jump(Math.min(target, maxScroll()));
  timer = window.setTimeout(step, 40);
  // A cancelled restore (another navigation took over) must not overwrite the saved value.
  return () => stop(false);
}

/** Scroll to an element once it exists on the page. */
function scrollToHash(hash: string, smooth: boolean) {
  const id = decodeHash(hash);
  if (!id) return () => undefined;
  const start = performance.now();
  let poll = 0;
  let timers: number[] = [];
  let cancelled = false;

  const align = (behavior: ScrollBehavior) => {
    document.getElementById(id)?.scrollIntoView({ behavior, block: "start" });
  };

  const find = () => {
    if (cancelled) return;
    if (document.getElementById(id)) {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      align(smooth && !reduce ? "smooth" : "instant");
      if (!smooth) {
        // Content above the target can still finish loading; re-align briefly.
        timers = [250, 600].map((delay) => window.setTimeout(() => !cancelled && align("instant"), delay));
      }
      return;
    }
    if (performance.now() - start < 3000) poll = window.setTimeout(find, 40);
  };
  poll = window.setTimeout(find, 0);

  return () => {
    cancelled = true;
    window.clearTimeout(poll);
    timers.forEach((timer) => window.clearTimeout(timer));
  };
}

