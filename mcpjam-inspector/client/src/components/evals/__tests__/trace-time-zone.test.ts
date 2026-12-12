import { expect, it } from "vitest";
import { traceTimeZone } from "../trace-time-zone";

it.each([
  ["2026-01-15T12:00:00Z", "America/New_York", "America/New_York (UTC-05:00)"],
  ["2026-07-15T12:00:00Z", "America/New_York", "America/New_York (UTC-04:00)"],
  ["2026-01-15T12:00:00Z", "Asia/Kolkata", "Asia/Kolkata (UTC+05:30)"],
  ["2026-01-15T12:00:00Z", "UTC", "UTC (UTC+00:00)"],
])(
  "labels %s in %s with the offset at that instant",
  (date, zone, expected) => {
    expect(traceTimeZone(Date.parse(date), zone)).toBe(expected);
  },
);

it.each([null, undefined, NaN, Infinity])(
  "omits the zone for missing or invalid time %s",
  (value) => {
    expect(traceTimeZone(value)).toBeUndefined();
  },
);
