import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getSuite } from "../../../g2o-swarm/suites.js";
import { manifest } from "../batch.js";
import { opening, relayName, selectTools, supported } from "../execute.js";
import { routeTasks } from "../matrix.js";
import { inventory, parsePlan } from "../plan.js";
import { tinyfish } from "../tinyfish.js";

const defaults = {
  split: "main",
  goals: new Set<string>(),
  allServers: false,
  prefer: [],
};

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("TinyFish in Local Evaluate", () => {
  it("routes both web datasets, preserving the source goals and the published Swarm suite", () => {
    const published = getSuite("web-search-exa");
    const before = published.tasks().map((task) => structuredClone(task));
    const all = routeTasks(defaults);
    expect(all).toHaveLength(547);
    const web = all.filter(({ entry }) => entry.server === "tinyfish");
    expect(web).toHaveLength(100);
    expect(
      web.filter(({ entry }) => entry.benchmark === "SimpleQA"),
    ).toHaveLength(60);
    expect(
      web.filter(({ entry }) => entry.benchmark === "FRAMES"),
    ).toHaveLength(40);
    for (const { suite, task, entry } of web) {
      expect(suite.info.id).toBe("web-search-tinyfish");
      expect(entry.task_id).toBe(task.goal_id + "@tinyfish");
      expect(task).toEqual({
        ...published.task(task.goal_id),
        servers: ["tinyfish"],
      });
      expect(task.mutates).toBe(false);
    }
    expect(published.tasks()).toEqual(before);
    expect(inventory().map((row) => row.suite)).not.toContain("web-search-exa");
    expect(supported("web-search-exa")).toBe(false);
    expect(() => parsePlan(["--suite", "web-search-exa", "--dry-run"])).toThrow(
      /Unknown suite/,
    );
  });

  it("keeps Tavily optional without mixing either server into the other's run", () => {
    const both = routeTasks({
      ...defaults,
      allServers: true,
      dataset: "FRAMES",
    });
    expect(both).toHaveLength(80);
    expect(new Set(both.map(({ entry }) => entry.server))).toEqual(
      new Set(["tavily", "tinyfish"]),
    );
    const byServer = routeTasks({ ...defaults, server: "tinyfish" });
    expect(byServer).toHaveLength(100);
    const override = routeTasks({
      ...defaults,
      prefer: ["web-search-tavily"],
      dataset: "SimpleQA",
    });
    expect(override).toHaveLength(60);
    expect(override.every(({ entry }) => entry.server === "tavily")).toBe(true);
  });

  it("injects a separate relay even when the user's Codex already has a tinyfish server", () => {
    const p = parsePlan([
      "--suite",
      "web-search-tinyfish",
      "--model",
      "fixture",
      "--trials",
      "3",
    ]);
    if (p.kind !== "plan") throw new Error("Expected a single suite");
    expect(p.goals.length * p.trials).toBe(300);
    expect(p.writable).toBe(false);
    expect(p.effort).toBe("medium");
    expect(p.judge).toBeUndefined();
    expect(relayName(p)).toBe("g2o_tinyfish");
    expect(opening(p, p.goals[0])).toContain("g2o_tinyfish");
    expect(manifest(p).suite).toBe("web-search-tinyfish");
    expect(JSON.stringify(manifest(p))).not.toContain("ground_truth");
  });

  it("only forwards search and fetch_content", () => {
    const tool = { inputSchema: { type: "object" as const, properties: {} } };
    const allowed = selectTools("web-search-tinyfish", {
      search: tool,
      fetch_content: tool,
      run_web_automation: tool,
      get_search_usage: tool,
      create_dataset: tool,
    });
    expect(Object.keys(allowed)).toEqual(["search", "fetch_content"]);
    expect(() =>
      selectTools("web-search-tinyfish", { fetch_content: tool }),
    ).toThrow(/search/);
  });

  it("checks the local credential offline and never puts it in a plan", () => {
    const dir = mkdtempSync(join(tmpdir(), "tinyfish-readiness-"));
    try {
      const path = join(dir, "eval.env");
      vi.stubEnv("TINYFISH_API_KEY", undefined);
      vi.stubEnv("MCPJAM_EVAL_ENV", path);
      expect(tinyfish.readiness().join(" ")).toMatch(/TINYFISH_API_KEY/);
      writeFileSync(path, "TINYFISH_API_KEY=example-only-fixture\n", {
        mode: 0o600,
      });
      expect(tinyfish.readiness()).toEqual([]);
      const plan = parsePlan(["--suite", "web-search-tinyfish", "--check"]);
      expect(JSON.stringify(plan)).not.toContain("example-only-fixture");
    } finally {
      rmSync(dir, { force: true, recursive: true });
    }
  });
});
