import { chmodSync, mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildCodexCliEnv, resolveCodexCliBin } from "../codex-cli.js";
import { checkCodex } from "../codex.js";

const client = vi.hoisted(() => ({
  request: vi.fn(),
  notify: vi.fn(),
  kill: vi.fn(),
  exited: new Promise<never>(() => {}),
}));
vi.mock(
  "../../utils/harness/codex-appserver/bridge/app-server-client.js",
  () => ({
    spawnAppServerClient: () => client,
    AppServerExitedError: class extends Error {},
  }),
);

const signal = new AbortController().signal;
const terra = "gpt-6.1-terra";
function page(model: string, reasoningEffort: string) {
  return {
    data: [{ model, supportedReasoningEfforts: [{ reasoningEffort }] }],
  };
}

describe("G2O Codex preflight", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    client.request.mockReset().mockResolvedValueOnce({});
  });

  it("checks the signed-in account before requesting models", async () => {
    client.request.mockResolvedValueOnce({ account: null });
    await expect(checkCodex(terra, signal)).rejects.toThrow("codex login");
    expect(client.request).toHaveBeenCalledTimes(2);
    expect(client.kill).toHaveBeenCalledOnce();
  });

  it("looks for an exact model match across pages", async () => {
    client.request
      .mockResolvedValueOnce({ account: {} })
      .mockResolvedValueOnce({
        ...page("gpt-6-luna", "medium"),
        nextCursor: "next",
      })
      .mockResolvedValueOnce(page(terra, "medium"));
    await checkCodex(terra, signal);
    expect(client.request).toHaveBeenLastCalledWith("model/list", {
      cursor: "next",
    });
    expect(client.kill).toHaveBeenCalledOnce();
  });

  it("does not silently substitute GPT-6 Luna for GPT-6.1 Luna", async () => {
    client.request
      .mockResolvedValueOnce({ account: {} })
      .mockResolvedValueOnce(page("gpt-6-luna", "medium"));
    await expect(checkCodex("gpt-6.1-luna", signal)).rejects.toThrow(
      "does not list",
    );
  });

  it("refuses a model that would change the requested reasoning effort", async () => {
    client.request
      .mockResolvedValueOnce({ account: {} })
      .mockResolvedValueOnce(page(terra, "high"));
    await expect(checkCodex(terra, signal)).rejects.toThrow("medium reasoning");
  });

  it("shuts down a stuck CLI on stop", async () => {
    const controller = new AbortController();
    client.request.mockReset().mockReturnValue(new Promise<never>(() => {}));
    const pending = checkCodex(terra, controller.signal);
    controller.abort(new Error("Stopped"));
    await expect(pending).rejects.toThrow("Stopped");
    expect(client.kill).toHaveBeenCalledOnce();
  });
});

describe("G2O Codex CLI resolution and demo home", () => {
  it("falls back to the codex binary bundled inside codex-acp when codex is not on PATH", () => {
    const root = mkdtempSync(join(tmpdir(), "mcpjam-g2o-codex-"));
    try {
      const binDir = join(root, "bin");
      const pkgDir = join(
        root,
        "lib",
        "node_modules",
        "@agentclientprotocol",
        "codex-acp",
      );
      mkdirSync(binDir, { recursive: true });
      mkdirSync(join(pkgDir, "dist"), { recursive: true });
      mkdirSync(join(pkgDir, "node_modules", ".bin"), { recursive: true });
      const acpEntry = join(pkgDir, "dist", "index.js");
      const bundledCodex = join(pkgDir, "node_modules", ".bin", "codex");
      writeFileSync(acpEntry, "#!/usr/bin/env node\n");
      chmodSync(acpEntry, 0o755);
      writeFileSync(bundledCodex, "#!/bin/sh\n");
      chmodSync(bundledCodex, 0o755);
      symlinkSync(acpEntry, join(binDir, "codex-acp"));

      expect(resolveCodexCliBin({ PATH: binDir })).toBe(
        realpathSync(bundledCodex),
      );
      expect(
        resolveCodexCliBin({ PATH: binDir, G2O_CODEX_BIN: "/custom/codex" }),
      ).toBe("/custom/codex");

      const directCodex = join(binDir, "codex");
      writeFileSync(directCodex, "#!/bin/sh\n");
      chmodSync(directCodex, 0o755);
      expect(resolveCodexCliBin({ PATH: binDir })).toBe(directCodex);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("applies MCPJAM_DEMO_AGENT_HOME in demo mode", () => {
    expect(
      buildCodexCliEnv({
        HOME: "/home/operator",
        MCPJAM_LOCAL_DEMO: "true",
        MCPJAM_DEMO_AGENT_HOME: "/srv/demo-agent-home",
      }).HOME,
    ).toBe("/srv/demo-agent-home");
    expect(
      buildCodexCliEnv({
        HOME: "/home/operator",
        MCPJAM_DEMO_AGENT_HOME: "/srv/demo-agent-home",
      }).HOME,
    ).toBe("/home/operator");
  });
});
