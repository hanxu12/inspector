export function traceTimeZone(
  timestampMs?: number | null,
  timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
): string | undefined {
  if (typeof timestampMs !== "number" || !Number.isFinite(timestampMs))
    return undefined;
  const offset = new Intl.DateTimeFormat("en-US", {
    timeZone,
    timeZoneName: "longOffset",
  })
    .formatToParts(timestampMs)
    .find((part) => part.type === "timeZoneName")?.value;
  return offset ? `${timeZone} (${offset.replace("GMT", "UTC")})` : timeZone;
}
