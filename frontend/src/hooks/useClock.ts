import { useEffect, useMemo, useState } from "react";
import { browserTimeZone as readBrowserTimeZone, resolveTimeZone } from "../utils/format";

export const browserTimeZone = readBrowserTimeZone;

export function formatClock(date: Date, timeZone = browserTimeZone()) {
  const dateLabel = new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone,
  }).format(date);
  const timeLabel = new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone,
  }).format(date);
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone }).format(date),
  );
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  return { dateLabel, timeLabel, greeting, timeZone };
}

export function useClock(preferredZone?: string) {
  const zone = resolveTimeZone(preferredZone);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const id = window.setInterval(tick, 1000);
    const onVisible = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [zone]);

  return useMemo(() => ({ now, ...formatClock(now, zone) }), [now, zone]);
}
