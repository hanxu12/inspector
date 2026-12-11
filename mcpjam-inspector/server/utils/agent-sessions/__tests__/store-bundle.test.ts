import { it, expect } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";
import { build } from "tsup";
import serverConfig from "../../../tsup.config.js";

it("opens the agent database from a production bundle", async () => {
  if (typeof serverConfig === "function" || Array.isArray(serverConfig)) {
    throw new Error("Expected one server build configuration");
  }
  // Keep external dependency resolution identical to the installed server.
  const directory = mkdtempSync(join(
    fileURLToPath(new URL("../../../../../node_modules/", import.meta.url)),
    ".agent-store-bundle-",
  ));
  try {
    await build({
      ...serverConfig,
      entry: { store: fileURLToPath(new URL("../store.ts", import.meta.url)) },
      outDir: directory,
      onSuccess: undefined,
      sourcemap: false,
      silent: true,
    });
    const result = spawnSync(process.execPath, [
      "--input-type=module",
      "-e",
      "const { AgentSessionStore } = await import(process.argv[1]); " +
        "const store = await AgentSessionStore.open(':memory:'); store.close();",
      pathToFileURL(join(directory, "store.js")).href,
    ], { encoding: "utf8" });
    expect(result.status, result.stderr).toBe(0);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}, 15_000);
