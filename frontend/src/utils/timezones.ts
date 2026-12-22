import { browserTimeZone } from "./format";

const FALLBACK_ZONES = [
  "UTC",
  "Africa/Lagos",
  "Africa/Johannesburg",
  "Africa/Nairobi",
  "Africa/Cairo",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Toronto",
  "America/Sao_Paulo",
  "Asia/Dubai",
  "Asia/Kolkata",
  "Asia/Bangkok",
  "Asia/Singapore",
  "Asia/Shanghai",
  "Asia/Tokyo",
  "Asia/Seoul",
  "Australia/Sydney",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "Europe/Moscow",
  "Pacific/Auckland",
];

function offsetLabel(zone: string) {
  try {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "shortOffset" }).formatToParts(new Date());
    return parts.find((part) => part.type === "timeZoneName")?.value || "";
  } catch {
    return "";
  }
}

export type TimeZoneOption = { value: string; label: string };

/** Every location the browser knows, with its current UTC offset, plus the saved value if it is unusual. */
export function timeZoneOptions(current?: string): TimeZoneOption[] {
  const supported = (Intl as unknown as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf;
  const zones = new Set<string>(supported ? supported("timeZone") : FALLBACK_ZONES);
  zones.add("UTC");
  zones.add(browserTimeZone());
  if (current) zones.add(current);
  return [...zones]
    .sort((a, b) => a.localeCompare(b))
    .map((zone) => {
      const offset = offsetLabel(zone);
      return { value: zone, label: offset ? `${zone.replaceAll("_", " ")} (${offset})` : zone.replaceAll("_", " ") };
    });
}
