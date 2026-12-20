import { execFileSync, spawn } from "node:child_process";
import {
  accessSync,
  closeSync,
  constants,
  fstatSync,
  mkdtempSync,
  openSync,
  readFileSync,
  renameSync,
  rmSync,
  watchFile,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";

const adapters = {
  "claude-code": ["claude-agent-acp", ".claude/.credentials.json"],
  codex: ["codex-acp", ".codex/auth.json"],
};

export function options(args) {
  const { values, positionals } = parseArgs({
    args,
    options: { port: { type: "string", default: "6286" } },
    allowPositionals: true,
  });
  const port = Number(values.port);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) {
    throw new Error("Choose a port between 1024 and 65535.");
  }
  const agents = [...new Set(positionals)];
  if (
    !agents.length ||
    agents.some((a) => a !== "antigravity" && !Object.hasOwn(adapters, a))
  ) {
    throw new Error("Select one or more agents: claude-code codex antigravity");
  }
  return { agents, port };
}

// Docker file mounts pin the old inode after an atomic login replacement.
// Publish only the selected login files through a private, read-only directory.
export function publishLogin(source, target) {
  const fd = openSync(
    source,
    constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
  );
  try {
    const stat = fstatSync(fd);
    if (
      !stat.isFile() ||
      stat.uid !== process.getuid() ||
      stat.mode & 0o077 ||
      !stat.size
    ) {
      throw new Error(
        `Expected a nonempty private login file owned by you at ${source} (mode 0600).`,
      );
    }
    writeFileSync(target + ".new", readFileSync(fd), { mode: 0o600 });
    renameSync(target + ".new", target);
  } finally {
    closeSync(fd);
  }
}

function mount(source, target) {
  if (source.includes(","))
    throw new Error("Docker bind paths cannot contain commas.");
  return ["--mount", `type=bind,src=${source},dst=${target},readonly`];
}

function run({ agents, port }) {
  const uid = process.getuid();
  const gid = process.getgid();
  if (!uid)
    throw new Error("Run as a non-root user with permission to use Docker.");
  const stage = mkdtempSync("/dev/shm/inspector-");
  const name = `inspector-local-${port}`;
  process.on("exit", () => rmSync(stage, { recursive: true, force: true }));
  const home = "/tmp/inspector";
  writeFileSync(
    join(stage, "passwd"),
    `root:x:0:0:root:/root:/bin/sh\ninspector:x:${uid}:${gid}:Inspector:${home}:/bin/sh\n`,
  );
  const args = [
    "run",
    "--rm",
    "--init",
    "--pull=never",
    "--log-driver=none",
    "--name",
    name,
    "--user",
    `${uid}:${gid}`,
    "--read-only",
    "--cap-drop=ALL",
    "--security-opt=no-new-privileges",
    "--pids-limit=256",
    "--memory=3g",
    "--cpus=2",
    "--tmpfs",
    "/tmp:rw,nosuid,nodev,exec,size=1g,mode=1777",
    "--publish",
    `127.0.0.1:${port}:${port}`,
    "--env",
    `HOME=${home}`,
    "--env",
    "USER=inspector",
    ...mount(stage, "/run/inspector"),
    ...mount(join(stage, "passwd"), "/etc/passwd"),
  ];
  const logins = new Map();
  let globalRoot;
  for (const agent of agents) {
    if (agent === "antigravity") {
      const agy = join(homedir(), ".local/bin/agy");
      accessSync(agy, constants.X_OK);
      args.push(...mount(agy, "/usr/local/bin/agy"));
      continue;
    }
    const [adapter, file] = adapters[agent];
    globalRoot ??= execFileSync("npm", ["root", "-g"], {
      encoding: "utf8",
    }).trim();
    const dir = join(globalRoot, "@agentclientprotocol", adapter);
    accessSync(join(dir, "dist/index.js"), constants.R_OK);
    args.push(
      ...mount(dir, `/opt/${adapter}`),
      ...mount(
        join(import.meta.dirname, "adapter.sh"),
        `/usr/local/bin/${adapter}`,
      ),
    );
    const source = join(homedir(), file);
    const target = join(stage, adapter + ".json");
    logins.set(source, target);
  }

  args.push(
    "--entrypoint",
    "sh",
    "inspector-local-agents:local",
    "-ec",
    'umask 077; mkdir -p "$HOME"; exec node bin/start.js --no-open --port "$1"',
    "sh",
    String(port),
  );
  let syncFailed = false;
  for (const [source, target] of logins) {
    watchFile(source, { interval: 1000, persistent: false }, () => {
      try {
        publishLogin(source, target);
      } catch (error) {
        syncFailed = true;
        rmSync(target, { force: true });
        process.stderr.write(
          `Login sync failed. Stopping private Inspector. ${error.message}\n`,
        );
        child.kill("SIGTERM");
      }
    });
    publishLogin(source, target);
  }
  const child = spawn("docker", args, { stdio: "inherit" });
  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.on(signal, () => child.kill("SIGTERM"));
  }
  child.on("exit", (code) => process.exit(syncFailed ? 1 : (code ?? 1)));
}

if (import.meta.main) run(options(process.argv.slice(2)));
