// Run with Node 24. JSON stdout contains scores, verdict changes and retry IDs.
// This is a read-only analysis of the frozen 1x export. No server access.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const suites = new Set([
  "litsearch-arxiv",
  "litsearch-huggingface",
  "workbench-linear",
  "workbench-jira",
  "workbench-crm-gsheets",
  "workbench-finance-paddle",
  "workbench-comm",
  "mcpmark-postgres-neon",
]);

function normalize(title) {
  return title
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function rankOfTitle(answer, title) {
  const entries = answer.matchAll(/^[ \t]*(\d+)[.)][ \t]+(.+)((?:\n[ \t]+-[ \t]+.*)*)/gm);
  let rank = 0;
  for (const [, number, item, details] of entries) {
    if (++rank > 5 || Number(number) !== rank) break;
    const heading = item.match(/^\*\*([^*]+)\*\*|^\[([^\]]+)\]\(/);
    const candidate = heading?.[1] ?? heading?.[2] ?? item;
    if (title && normalize(candidate) === normalize(title)) return rank;
    const alias = details.match(/\(also titled \*([^*\n]+)\*/i);
    if (heading && alias && title && normalize(alias[1]) === normalize(title)) return rank;
  }
}

export function classify(row) {
  const { toolCalls, missingOrWrong, collateral, suiteId, goalId } = row;
  if (row.error || row.endReason === "agent_error") {
    return { retry: /timeout/i.test(row.error) ? "timeout" : "agent error" };
  }
  if (row.statePass) return {};
  if (
    toolCalls.some(
      (call) =>
        !call.ok &&
        call.resultPreview?.includes(
          "requires user confirmation, which this client does not support",
        ),
    )
  ) {
    return { retry: "unsupported confirmation" };
  }
  if (
    suiteId.startsWith("litsearch-") &&
    row.groundTruth.items.length === 1 &&
    missingOrWrong.length === 1 &&
    missingOrWrong[0].startsWith("paper not returned:") &&
    collateral.length === 0
  ) {
    const title = row.groundTruth.items[0].title;
    const rank = rankOfTitle(row.assistantAnswer, title);
    if (rank) return { correction: "exact ranked title", title, rank };
  }
  if (
    suiteId === "workbench-comm" &&
    goalId.startsWith("wb-cal-") &&
    missingOrWrong.length === 0 &&
    collateral.length === 1 &&
    collateral[0].startsWith('unexpected email "Updated invitation: ') &&
    toolCalls.some((call) => call.ok && call.name === "update_event") &&
    toolCalls.every((call) =>
      [
        "list_calendars",
        "list_events",
        "search_events",
        "search_threads",
        "update_event",
      ].includes(call.name),
    )
  ) {
    return { scenario: "allow single invitation notification" };
  }
  return {};
}

function summarize(rows) {
  const valid = rows.filter((r) => !r.error && r.endReason !== "agent_error");
  const raw = rows.filter((r) => r.statePass).length;
  const passes = valid.filter((r) => r.statePass).length;
  const corrected = passes + valid.filter((r) => r.correction).length;
  const relaxed = corrected + valid.filter((r) => r.scenario).length;
  const score = (n, total) =>
    total
      ? n + "/" + total + " (" + ((100 * n) / total).toFixed(1) + "%)"
      : null;
  return {
    recorded: score(raw, rows.length),
    eligible: score(passes, valid.length),
    rankedTitleReplay: score(corrected, valid.length),
    withInvitationAllowance: score(relaxed, valid.length),
  };
}

export function replay(input) {
  const rows = input
    .filter((r) => suites.has(r.suiteId))
    .map((r) => ({ ...r, ...classify(r) }));
  const key = (r) => [r.agentModel, r.suiteId, r.goalId].join("/");
  const ids = new Set(rows.map(key));
  if (ids.size !== rows.length) throw new Error("Duplicate model/suite/goal");
  const models = Object.groupBy(rows, (r) => r.agentModel);
  const reference = models["gemini-4-hydrogen"];
  if (reference.length !== 486) throw new Error("Incomplete core reference");
  const report = {};
  for (const [model, trials] of Object.entries(models)) {
    const bySuite = Object.groupBy(trials, (r) => r.suiteId);
    const scores = { overall: summarize(trials) };
    for (const [suite, group] of Object.entries(bySuite))
      scores[suite] = summarize(group);
    scores.calendarOnly = summarize(
      trials.filter((r) => r.goalId.startsWith("wb-cal-")),
    );
    const changes = [],
      retries = [];
    for (const r of trials) {
      const id = key(r);
      if (r.retry)
        retries.push({ id, reason: r.retry, originalPass: r.statePass });
      if (r.correction || r.scenario)
        changes.push({
          id,
          originalPass: false,
          replayPass: Boolean(r.correction),
          scenarioPass: true,
          reason: r.correction ?? r.scenario,
          title: r.title,
          rank: r.rank,
        });
    }
    const unattempted = reference
      .map((r) => key({ ...r, agentModel: model }))
      .filter((id) => !ids.has(id));
    report[model] = {
      scores,
      changes,
      retries,
      unattempted,
      exaUnattempted: { SimpleQA: 60, FRAMES: 40 },
    };
  }
  return report;
}

if (import.meta.main) {
  const dir = join(import.meta.dirname, "traces");
  const rows = readdirSync(dir)
    .sort()
    .filter((f) => f.endsWith("-answer-traces.jsonl"))
    .flatMap((f) =>
      readFileSync(join(dir, f), "utf8")
        .split("\n")
        .filter(Boolean)
        .map((line) => JSON.parse(line)),
    );
  console.log(JSON.stringify(replay(rows), null, 2));
}
