/**
 * Run a G2O swarm case from the command line, or print the results table of
 * finished runs. The published WorkBench case is documented in
 * examples/evals/g2o-bench/swarm-cases/linear-wb-50.md.
 *
 * Usage:
 *   npm run g2o:swarm-case -w @mcpjam/inspector -- run --agent <id> --user <id> --judge <id>
 *       [--harness direct|codex|claude-code|antigravity] [--suite workbench-jira]
 *       [--goals <id,id,...>] [--trials <n>]
 *   npm run g2o:swarm-case -w @mcpjam/inspector -- merge <runId> <runId>...
 *   npm run g2o:swarm-case -w @mcpjam/inspector -- summarize <runId | run.json>...
 *
 * `merge` combines runs of the same suite and models (for example one cut
 * short and one of only the goals it did not grade), keeping each goal's last
 * graded session, then labels and judges the result as one run.
 * `run` needs the same environment as the local swarm (the model keys from
 * ~/.mcpjam/g2o.env and the benchmark server credential); it turns on local
 * secrets for the benchmark server. Runs are saved where the Swarms page lists them.
 */
import { readFileSync } from "node:fs";
import type { RunConfig, RunRecord } from "../server/g2o-swarm/types.js";

const args = process.argv.slice(2);
const command = args.shift();
const option = (name: string) => {
  const i = args.indexOf(name);
  if (i < 0) return undefined;
  const value = args[i + 1];
  args.splice(i, 2);
  return value;
};
const write = (line: string) => process.stdout.write(`${line}\n`);
const USAGE =
  "Usage: npm run g2o:swarm-case -w @mcpjam/inspector -- run --agent <id> --user <id> --judge <id> " +
  "[--harness direct|codex|claude-code|antigravity] [--suite workbench-jira] [--goals <ids>] [--trials <n>]\n" +
  "       npm run g2o:swarm-case -w @mcpjam/inspector -- merge <runId> <runId>...\n" +
  "       npm run g2o:swarm-case -w @mcpjam/inspector -- summarize <runId | run.json>...";

async function summarize(refs: string[]): Promise<number> {
  const { loadRun } = await import("../server/g2o-swarm/store.js");
  const { getSuite } = await import("../server/g2o-swarm/suites.js");
  const { caseProblems, formatCaseTable, summarizeCase } = await import("../server/g2o-swarm/case-summary.js");
  const rows = [];
  const problems: string[] = [];
  for (const ref of refs) {
    const run = ref.endsWith(".json") ? (JSON.parse(readFileSync(ref, "utf8")) as RunRecord) : loadRun(ref);
    if (!run) {
      write(`${ref}: run not found`);
      return 1;
    }
    const suite = getSuite(run.config.suite);
    const row = summarizeCase(run, (id) => suite.task(id)?.type ?? "unknown");
    rows.push(row);
    problems.push(...caseProblems(row, suite.tasks().length).map((p) => `${run.id} (${row.agentModel}): ${p}`));
  }
  write(formatCaseTable(rows));
  if (problems.length) {
    write("\nNot yet comparable with the published case:");
    for (const problem of problems) write(`- ${problem}`);
    return 1;
  }
  return 0;
}

/** Prints each new phase of a run until it ends; returns its final record. */
async function follow(id: string): Promise<RunRecord | null> {
  const { loadRun } = await import("../server/g2o-swarm/store.js");
  let last = "";
  for (;;) {
    await new Promise((resolve) => setTimeout(resolve, 5000));
    const current = loadRun(id);
    if (!current) continue;
    if (current.phase !== last) write(`${id}: ${current.phase}`);
    last = current.phase;
    if (current.status !== "running") {
      if (current.error) write(`${id}: ${current.status}: ${current.error}`);
      return current;
    }
  }
}

async function merge(ids: string[]): Promise<number> {
  const { mergeRuns } = await import("../server/g2o-swarm/runner.js");
  const merged = mergeRuns(ids);
  write(`${merged.id}: merging ${ids.join(", ")} (${merged.sessions.length} graded sessions)`);
  const done = await follow(merged.id);
  return done?.status === "done" ? summarize([merged.id]) : 1;
}

async function run(): Promise<number> {
  const agentModel = option("--agent");
  const personaModel = option("--user");
  const judgeModel = option("--judge");
  if (!agentModel || !personaModel || !judgeModel) {
    write(USAGE);
    return 2;
  }
  // The benchmark server's credential comes from the local secrets store, as in `npm run dev:eval`.
  process.env.MCPJAM_LOCAL_SECRETS ??= "1";
  const { startRun } = await import("../server/g2o-swarm/runner.js");
  const goals = option("--goals");
  const trials = option("--trials");
  const config: Partial<RunConfig> = {
    harness: (option("--harness") ?? "direct") as RunConfig["harness"],
    suite: option("--suite") ?? "workbench-jira",
    agentModel,
    personaModel,
    judgeModel,
    ...(goals ? { goalIds: goals.split(",").map((id) => id.trim()) } : {}),
    ...(trials ? { trials: Number(trials) } : {}),
  };
  const started = startRun(config);
  write(`${started.id}: started, ${started.config.goalIds.length} goals in ${started.waves.length} waves`);
  const done = await follow(started.id);
  return done?.status === "done" ? summarize([started.id]) : 1;
}

async function main(): Promise<number> {
  if (command === "run") return run();
  if (command === "merge" && args.length >= 2) return merge(args);
  if (command === "summarize" && args.length) return summarize(args);
  write(USAGE);
  return 2;
}

main().then(
  (code) => process.exit(code),
  (error: unknown) => {
    write(error instanceof Error ? error.message : String(error));
    process.exit(1);
  },
);
