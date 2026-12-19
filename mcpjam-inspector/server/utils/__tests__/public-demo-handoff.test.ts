import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import { mayHandOffPublicDemoToken } from "../public-demo-handoff.js";

const site = "https://inspector.example.dev";
const env = {
  MCPJAM_LOCAL_DEMO: "true",
  MCPJAM_DEMO_PUBLIC: "true",
  MCPJAM_PUBLIC_ORIGIN: site,
};

async function handsOff(
  headers: Record<string, string>,
  overrides: Record<string, string | undefined> = {},
) {
  const app = new Hono();
  app.get("/api/session-token", (c) =>
    c.json({ ok: mayHandOffPublicDemoToken(c, { ...env, ...overrides }) }),
  );
  const response = await app.request(site + "/api/session-token", { headers });
  return ((await response.json()) as { ok: boolean }).ok;
}

const visitor = { host: "inspector.example.dev", "x-forwarded-proto": "https" };

describe("public demo token handoff", () => {
  it("hands the token to a visitor of the public origin", async () => {
    expect(await handsOff(visitor)).toBe(true);
    expect(await handsOff({ ...visitor, origin: site })).toBe(true);
  });

  it("stays off unless the launcher opted in", async () => {
    expect(await handsOff(visitor, { MCPJAM_DEMO_PUBLIC: undefined })).toBe(false);
    expect(await handsOff(visitor, { MCPJAM_LOCAL_DEMO: "false" })).toBe(false);
    expect(await handsOff(visitor, { VITE_MCPJAM_HOSTED_MODE: "true" })).toBe(false);
    expect(
      await handsOff(visitor, { MCPJAM_PUBLIC_ORIGIN: "http://inspector.example.dev" }),
    ).toBe(false);
  });

  it("refuses other hosts, plain HTTP, forwarded hosts and other sites", async () => {
    expect(await handsOff({ ...visitor, host: "inspector-sandbox.example.dev" })).toBe(false);
    expect(await handsOff({ ...visitor, "x-forwarded-proto": "http" })).toBe(false);
    expect(await handsOff({ ...visitor, "x-forwarded-host": "evil.test" })).toBe(false);
    expect(await handsOff({ ...visitor, origin: "https://evil.test" })).toBe(false);
  });
});
