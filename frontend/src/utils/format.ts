export function formatMoney(value: string | number, currency = "USD", hidden = false) {
  if (hidden) return "••••••";
  const amount = Number(value || 0);
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

export function browserTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

/** Returns the zone if the browser understands it, otherwise the browser's own zone. */
export function resolveTimeZone(zone?: string | null) {
  if (zone) {
    try {
      new Intl.DateTimeFormat(undefined, { timeZone: zone });
      return zone;
    } catch {
      // fall through to the browser zone
    }
  }
  return browserTimeZone();
}

// One zone is used for every date and time in the portal: the location chosen in Settings.
let activeTimeZone = browserTimeZone();

export function setActiveTimeZone(zone?: string | null) {
  activeTimeZone = resolveTimeZone(zone);
}

export function getActiveTimeZone() {
  return activeTimeZone;
}

export function formatWhen(value: string, timeZone = activeTimeZone) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: resolveTimeZone(timeZone),
  }).format(new Date(value));
}

export function newIdempotencyKey() {
  return crypto.randomUUID();
}
