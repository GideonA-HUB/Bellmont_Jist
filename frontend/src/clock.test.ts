import { describe, expect, it } from "vitest";
import { formatClock } from "./hooks/useClock";
import { formatMoney } from "./utils/format";

describe("clock and money formatting", () => {
  it("formats a known instant in New York", () => {
    const instant = new Date("2026-12-19T12:00:00Z");
    const newYork = formatClock(instant, "America/New_York");
    const losAngeles = formatClock(instant, "America/Los_Angeles");
    expect(newYork.timeZone).toBe("America/New_York");
    expect(newYork.timeLabel).not.toBe(losAngeles.timeLabel);
  });

  it("hides balances when privacy mode is on", () => {
    expect(formatMoney("120.00", "USD", true)).toBe("••••••");
  });
});
