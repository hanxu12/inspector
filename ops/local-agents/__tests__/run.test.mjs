import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { options, publishLogin } from "../run.mjs";

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), "inspector-launch-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test("requires explicit providers and a single valid local port", () => {
  assert.throws(() => options([]));
  assert.throws(() => options(["constructor"]));
  assert.throws(() => options(["codex", "--port", "0.0.0.0:6286"]));
  assert.throws(() => options(["codex", "--port", "65536"]));
  assert.deepEqual(options(["codex", "codex", "antigravity"]), {
    agents: ["codex", "antigravity"],
    port: 6286,
  });
});

test("rejects symlinks, empty files and permissions that expose a login", (t) => {
  const home = fixture(t);
  const file = join(home, "auth");
  const dest = join(home, "staged");
  writeFileSync(file, "", { mode: 0o600 });
  assert.throws(() => publishLogin(file, dest));
  writeFileSync(file, "fixture");
  symlinkSync(file, file + ".link");
  assert.throws(() => publishLogin(file + ".link", dest));
  chmodSync(file, 0o644);
  assert.throws(() => publishLogin(file, dest));
  assert.equal(existsSync(dest), false);
});

async function until(predicate) {
  for (let i = 0; i < 100; i++) {
    if (predicate()) return;
    await delay(50);
  }
  assert.fail("timed out waiting for launcher");
}

test(
  "isolates the selected login, tracks replacement and stops on logout",
  {
    skip: process.platform !== "linux" || process.getuid() === 0,
  },
  async (t) => {
    const home = fixture(t);
    const login = join(home, ".claude/.credentials.json");
    const argsFile = join(home, "args");
    const adapter = join(home, "@agentclientprotocol/claude-agent-acp/dist");
    mkdirSync(adapter, { recursive: true });
    writeFileSync(join(adapter, "index.js"), "");
    mkdirSync(join(home, ".claude"));
    writeFileSync(login, "first-fixture", { mode: 0o600 });
    writeFileSync(join(home, "npm"), '#!/bin/sh\necho "$HOME"\n', {
      mode: 0o700,
    });
    writeFileSync(
      join(home, "docker"),
      `#!/usr/bin/env node
require("node:fs").writeFileSync(process.env.HOME + "/args", JSON.stringify(process.argv.slice(2)));
setInterval(() => {}, 1000);
`,
      { mode: 0o700 },
    );
    const child = spawn(
      process.execPath,
      [
        join(import.meta.dirname, "../run.mjs"),
        "claude-code",
        "--port",
        "16280",
      ],
      {
        env: { HOME: home, PATH: home + ":" + process.env.PATH },
        stdio: "ignore",
      },
    );
    t.after(() => child.kill());
    const stopped = once(child, "exit");
    await until(() => existsSync(argsFile));
    const args = JSON.parse(readFileSync(argsFile, "utf8"));
    assert.equal(args[args.indexOf("--publish") + 1], "127.0.0.1:16280:16280");
    assert.ok(args.includes("--read-only"));
    assert.ok(
      args.every(
        (arg) =>
          !arg.includes("first-fixture") &&
          !arg.includes(login) &&
          !arg.includes(".codex"),
      ),
    );
    const binds = args.filter((arg) => arg.startsWith("type=bind,"));
    assert.ok(
      binds.every(
        (arg) =>
          arg.endsWith(",readonly") && !arg.includes("src=" + home + ","),
      ),
    );
    const stage = binds
      .find((arg) => arg.includes("dst=/run/inspector,"))
      .split(",")[1]
      .slice(4);
    const copy = join(stage, "claude-agent-acp.json");
    assert.equal(statSync(copy).mode & 0o777, 0o600);
    assert.equal(readFileSync(copy, "utf8"), "first-fixture");
    writeFileSync(login + ".next", "rotated-fixture", { mode: 0o600 });
    renameSync(login + ".next", login);
    await until(() => readFileSync(copy, "utf8") === "rotated-fixture");
    unlinkSync(login);
    await until(() => child.exitCode !== null);
    assert.notEqual((await stopped)[0], 0);
    assert.equal(existsSync(stage), false);
  },
);
