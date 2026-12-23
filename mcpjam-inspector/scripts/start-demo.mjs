import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { accessSync, existsSync, readFileSync } from "node:fs";
import { request } from "node:http";
import { connect, createServer } from "node:net";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { setTimeout as delay } from "node:timers/promises";
import { DEMO_FEATURE_FLAGS } from "./demo-feature-flags.mjs";
import { planEvalServers } from "./dev-eval.mjs";
import { readSecrets, resolveSecretsPath } from "./local-oauth.mjs";

const root = resolve(import.meta.dirname, "..");
const host = "127.0.0.1";
const port = 6274;

const QUICK_ORIGIN = /^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/;
const HOSTNAME = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

/**
 * The app and sandbox origins for a fixed domain served by a named
 * Cloudflare tunnel: `inspector.example.dev` puts MCP Apps on
 * `inspector-sandbox.example.dev` unless another sandbox host is given.
 */
export function fixedDemoOrigins(domain, sandboxDomain) {
  const appHost = String(domain ?? "").trim().toLowerCase();
  if (!HOSTNAME.test(appHost)) throw new Error("Expected a domain name");
  const dot = appHost.indexOf(".");
  const sandboxHost = String(
    sandboxDomain || appHost.slice(0, dot) + "-sandbox" + appHost.slice(dot),
  )
    .trim()
    .toLowerCase();
  if (!HOSTNAME.test(sandboxHost)) throw new Error("Expected a sandbox domain name");
  return { app: "https://" + appHost, sandbox: "https://" + sandboxHost };
}

export function demoEnvironment(
  app,
  sandbox,
  configData,
  { fixed = false, publicDemo = false, browser = false } = {},
) {
  for (const origin of [app, sandbox]) {
    const valid = fixed
      ? typeof origin === "string" &&
        origin.startsWith("https://") &&
        HOSTNAME.test(origin.slice("https://".length))
      : QUICK_ORIGIN.test(origin);
    if (!valid)
      throw new Error(
        fixed ? "Expected an HTTPS domain origin" : "Expected an HTTPS Quick Tunnel origin",
      );
  }
  if (app === sandbox) throw new Error("Use separate app and sandbox hosts");
  return {
    NODE_ENV: "production",
    VITE_MCPJAM_HOSTED_MODE: "false",
    MCPJAM_LOCAL_DEMO: "true",
    // Hands the session token to every visitor of the app origin.
    MCPJAM_DEMO_PUBLIC: String(publicDemo),
    // Lets demo visitors open and drive this machine's browser.
    MCPJAM_DEMO_BROWSER: String(Boolean(browser)),
    // Lets the server treat this fixed domain like a Quick Tunnel origin.
    ...(fixed ? { MCPJAM_DEMO_FIXED_ORIGIN: app } : {}),
    DO_NOT_TRACK: "1",
    MCPJAM_FEATURE_FLAGS: JSON.stringify(DEMO_FEATURE_FLAGS),
    MCPJAM_FEATURE_FLAGS_FILE: "",
    DOCKER_CONTAINER: "false",
    PORT: String(port),
    SERVER_PORT: String(port),
    MCPJAM_PUBLIC_ORIGIN: app,
    MCPJAM_LOCAL_SANDBOX_ORIGIN: sandbox,
    MCPJAM_ALLOWED_HOSTS: new URL(app).host,
    ALLOWED_ORIGINS: app,
    WEB_ALLOWED_ORIGINS: app,
    MCPJAM_LOCAL_SECRETS: "1",
    MCP_CONFIG_DATA: JSON.stringify(configData),
  };
}

export function refreshSecretsOnce(
  secretsPath,
  { cwd = root, execPath = process.execPath, spawnFn = spawn } = {},
) {
  if (!secretsPath || !existsSync(secretsPath)) return Promise.resolve();
  return new Promise((done) => {
    const child = spawnFn(execPath, ["scripts/local-oauth.mjs", "refresh"], {
      cwd,
      stdio: "inherit",
    });
    child.once("error", () => done());
    child.once("exit", () => done());
  });
}

function probe(origin, token) {
  return new Promise((done, reject) => {
    const req = request(
      {
        host,
        port,
        path: "/api/session-token",
        headers: {
          Host: new URL(origin).host,
          "X-Forwarded-Proto": "https",
          ...(token && { "X-MCP-Session-Auth": "Bearer " + token }),
        },
      },
      (res) => {
        res.resume();
        done(res.statusCode);
      },
    );
    req.on("error", (error) => {
      if (error.code === "ECONNREFUSED") done(0);
      else reject(error);
    });
    req.setTimeout(3000, () =>
      req.destroy(new Error("Inspector probe timed out")),
    );
    req.end();
  });
}

async function main() {
  const agents = process.argv.includes("--agents");
  const publicDemo = process.argv.includes("--public");
  const browser = process.argv.includes("--browser");
  if (browser && !agents) throw new Error("--browser needs --agents");
  if (browser) {
    console.warn(
      "Demo browser: visitors can open and drive a Chromium on this machine as your OS account.",
    );
  }
  if (publicDemo) {
    console.warn(
      "Public demo. Anyone who opens the address can use every configured credential" +
        (agents ? " and run agents as your OS account with its quota." : "."),
    );
  }
  if (agents) {
    console.warn("Private ACP demo: link holders can run agents as your OS account and use its quota. Share only with trusted operators.");
  }
  for (const file of ["dist/client/index.html", "dist/server/index.js"])
    accessSync(join(root, file));
  const config = JSON.parse(
    readFileSync(join(root, "eval-servers.json"), "utf8"),
  );
  const secrets = resolveSecretsPath(undefined);
  const { configData, warnings } = planEvalServers(
    config,
    readSecrets(secrets),
  );
  for (const warning of warnings) console.warn(warning);
  const children = new Set();
  const abort = new AbortController();
  const { signal } = abort;
  const shutdown = new Error("Demo stopped");
  const stop = () => abort.abort(shutdown);
  for (const name of ["SIGTERM", "SIGINT", "SIGHUP"]) process.once(name, stop);
  function start(command, args, options) {
    signal.throwIfAborted();
    const child = spawn(command, args, { cwd: root, ...options });
    children.add(child);
    child.once("error", (error) => abort.abort(error));
    child.once("exit", (code) => {
      children.delete(child);
      abort.abort(new Error(command + " exited (" + code + ")"));
    });
    return child;
  }

  // A fixed domain is served by a named tunnel that runs as its own service
  // and forwards both hostnames to the bridge port; no Quick Tunnels start.
  const fixed = process.env.MCPJAM_DEMO_DOMAIN
    ? fixedDemoOrigins(
        process.env.MCPJAM_DEMO_DOMAIN,
        process.env.MCPJAM_DEMO_SANDBOX_DOMAIN,
      )
    : null;
  const bridgePort = fixed ? Number(process.env.MCPJAM_DEMO_PORT || 6280) : 0;

  // Hold an ephemeral listener closed to traffic until Inspector proves
  // ownership. A busy 6274 must never expose an unrelated local service.
  let ready = false;
  const bridge = createServer((client) => {
    if (!ready) return client.destroy();
    const server = connect(port, host);
    client.on("error", () => server.destroy());
    server.on("error", () => client.destroy());
    client.on("close", () => server.destroy());
    server.on("close", () => client.destroy());
    client.pipe(server).pipe(client);
  });
  async function tunnel() {
    const url = "http://" + host + ":" + bridge.address().port;
    const child = start("cloudflared", ["tunnel", "--url", url], {
      stdio: ["ignore", "ignore", "pipe"],
      env: { PATH: process.env.PATH, HOME: homedir() },
    });
    const lines = createInterface({ input: child.stderr });
    return new Promise((done) => {
      lines.on("line", (line) => {
        const match = line.match(
          /https:\/\/[a-z0-9-]+\.trycloudflare\.com(?=\s|$)/,
        );
        if (match) done(match[0]);
      });
    });
  }
  const timer = setTimeout(
    () => abort.abort(new Error("Demo startup timed out")),
    120000,
  );
  async function run() {
    bridge.listen(bridgePort, host);
    await once(bridge, "listening");
    if (await probe("http://localhost")) throw new Error("Port 6274 is in use");
    const [app, sandbox] = fixed
      ? [fixed.app, fixed.sandbox]
      : await Promise.all([tunnel(), tunnel()]);
    const token = randomBytes(32).toString("hex");
    const g2o = join(homedir(), ".mcpjam/g2o.env");
    if (existsSync(g2o)) process.loadEnvFile(g2o);
    await refreshSecretsOnce(secrets);
    const env = {
      ...process.env,
      ...demoEnvironment(app, sandbox, configData, {
        fixed: Boolean(fixed),
        publicDemo,
        browser,
      }),
    };
    start(process.execPath, ["dist/server/index.js"], {
      stdio: "inherit",
      env: {
        ...env,
        MCPJAM_SESSION_TOKEN: token,
        MCPJAM_INSPECTOR_PARENT_PID: String(process.pid),
      },
    });
    while (!(await probe(app))) await delay(400, undefined, { signal });
    if (
      (await probe(app)) !== (publicDemo ? 200 : 401) ||
      (await probe(app, token)) !== 200 ||
      (await probe(sandbox)) !== 404
    )
      throw new Error("Demo access checks failed");
    if (existsSync(secrets))
      start(
        process.execPath,
        ["scripts/local-oauth.mjs", "refresh", "--loop", "20"],
        { stdio: "inherit" },
      );
    clearTimeout(timer);
    ready = true;
    console.log(
      publicDemo
        ? "Public demo, no link needed (Ctrl+C to stop): " + app
        : "Private demo link (Ctrl+C to stop): " + app + "/#token=" + token,
    );
  }
  try {
    const stopped = new Promise((_, reject) =>
      signal.addEventListener("abort", () => reject(signal.reason), {
        once: true,
      }),
    );
    await Promise.race([run().then(() => stopped), stopped]);
  } catch (error) {
    if (error !== shutdown) throw error;
  } finally {
    ready = false;
    clearTimeout(timer);
    bridge.close();
    for (const child of children) child.kill();
    setTimeout(() => {
      for (const child of children) child.kill("SIGKILL");
    }, 5000).unref();
  }
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
