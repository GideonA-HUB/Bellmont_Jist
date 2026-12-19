import { describe, expect, it } from "vitest";
import { formatClock } from "./hooks/useClock";
import { formatMoney } from "./utils/format";

describe("clock and money formatting", () => {
  it("formats a known instant in Lagos", () => {
    const instant = new Date("2026-12-19T12:00:00Z");
    const lagos = formatClock(instant, "Africa/Lagos");
    const newYork = formatClock(instant, "America/New_York");
    expect(lagos.timeZone).toBe("Africa/Lagos");
    expect(lagos.timeLabel).not.toBe(newYork.timeLabel);
  });

  it("hides balances when privacy mode is on", () => {
    expect(formatMoney("120.00", "USD", true)).toBe("••••••");
  });
});
