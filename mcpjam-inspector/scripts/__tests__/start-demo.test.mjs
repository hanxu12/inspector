import assert from "node:assert/strict";
import test from "node:test";
import { demoEnvironment, fixedDemoOrigins } from "../start-demo.mjs";

const app = "https://app-test.trycloudflare.com";
const sandbox = "https://sandbox-test.trycloudflare.com";
test("only the app origin can call Inspector", () => {
  const config = { mcpServers: { search: { command: "uvx" } } };
  const env = demoEnvironment(app, sandbox, config);
  assert.equal(env.MCPJAM_ALLOWED_HOSTS, new URL(app).hostname);
  assert.equal(env.ALLOWED_ORIGINS, app);
  assert.equal(env.WEB_ALLOWED_ORIGINS, app);
  assert.equal(env.MCPJAM_LOCAL_SANDBOX_ORIGIN, sandbox);
  assert.equal(env.VITE_MCPJAM_HOSTED_MODE, "false");
  assert.equal(env.MCPJAM_LOCAL_DEMO, "true");
  assert.equal(env.MCPJAM_DEMO_AGENTS, "false");
  assert.equal(demoEnvironment(app, sandbox, config, true).MCPJAM_DEMO_AGENTS, "true");
  assert.equal(env.DOCKER_CONTAINER, "false");
  assert.equal(env.LOCAL_EVALS_DIR, undefined);
  assert.deepEqual(JSON.parse(env.MCP_CONFIG_DATA), config);
});
test("pins the demo's feature flags over inherited ones", () => {
  const env = demoEnvironment(app, sandbox, {});
  assert.deepEqual(JSON.parse(env.MCPJAM_FEATURE_FLAGS), {
    "mcp-events-enabled": false,
  });
  assert.equal(env.MCPJAM_FEATURE_FLAGS_FILE, "");
});
test("rejects malformed, wildcard and shared origins", () => {
  for (const invalid of [
    "",
    null,
    "https://*.trycloudflare.com",
    "http://app.trycloudflare.com",
    app + "/x",
    app + ".example.org",
  ]) {
    assert.throws(() => demoEnvironment(invalid, sandbox, {}));
    assert.throws(() => demoEnvironment(app, invalid, {}));
  }
  assert.throws(() => demoEnvironment(app, app, {}));
});
test("a fixed domain gets a sibling sandbox host", () => {
  const { app: fixedApp, sandbox: fixedSandbox } = fixedDemoOrigins(" Inspector.hanxu.dev ");
  assert.equal(fixedApp, "https://inspector.hanxu.dev");
  assert.equal(fixedSandbox, "https://inspector-sandbox.hanxu.dev");
  assert.equal(
    fixedDemoOrigins("inspector.hanxu.dev", "apps.hanxu.dev").sandbox,
    "https://apps.hanxu.dev",
  );
  const env = demoEnvironment(fixedApp, fixedSandbox, {}, true, { fixed: true });
  assert.equal(env.MCPJAM_PUBLIC_ORIGIN, fixedApp);
  assert.equal(env.MCPJAM_DEMO_FIXED_ORIGIN, fixedApp);
  assert.equal(env.MCPJAM_ALLOWED_HOSTS, "inspector.hanxu.dev");
  assert.equal(env.MCPJAM_LOCAL_SANDBOX_ORIGIN, fixedSandbox);
  assert.equal(demoEnvironment(app, sandbox, {}).MCPJAM_DEMO_FIXED_ORIGIN, undefined);
  for (const bad of ["", "hanxu", "*.hanxu.dev", "inspector.hanxu.dev/x", "http://x.dev"])
    assert.throws(() => fixedDemoOrigins(bad));
  assert.throws(() => demoEnvironment(fixedApp, fixedApp, {}, false, { fixed: true }));
  // Without the fixed flag, only Quick Tunnel origins are accepted.
  assert.throws(() => demoEnvironment(fixedApp, fixedSandbox, {}));
});
test("a public demo is opt-in", () => {
  assert.equal(demoEnvironment(app, sandbox, {}).MCPJAM_DEMO_PUBLIC, "false");
  assert.equal(
    demoEnvironment(app, sandbox, {}, true, { publicDemo: true }).MCPJAM_DEMO_PUBLIC,
    "true",
  );
});
test("the demo browser is opt-in and needs agents", () => {
  assert.equal(demoEnvironment(app, sandbox, {}, true).MCPJAM_DEMO_BROWSER, "false");
  assert.equal(
    demoEnvironment(app, sandbox, {}, true, { browser: true }).MCPJAM_DEMO_BROWSER,
    "true",
  );
  assert.equal(
    demoEnvironment(app, sandbox, {}, false, { browser: true }).MCPJAM_DEMO_BROWSER,
    "false",
  );
});
