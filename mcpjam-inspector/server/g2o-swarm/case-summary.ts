/**
 * Results of a finished swarm case, computed only from the saved run record,
 * so a published table can be regenerated from the committed run files.
 */
import type { RunRecord, SessionRecord } from "./types.js";

export type CaseFailure = {
  goalId: string;
  type: string;
  persona: string;
  missingOrWrong: string[];
  collateral: string[];
  judge: "pass" | "fail" | "error" | "none";
  sentiment: string;
};

export type CaseSummary = {
  runId: string;
  harness: string;
  agentModel: string;
  personaModel: string;
  judgeModel: string;
  sessions: number;
  /** Sessions with an end-state check (an error before any tool call has none). */
  verified: number;
  passed: number;
  byType: Record<string, { passed: number; total: number }>;
  errored: number;
  collateralSessions: number;
  judgeGraded: number;
  judgeErrors: number;
  judgePassed: number;
  /** Graded sessions where the judge and the end state agree. */
  judgeAgrees: number;
  /** End-state failures the judge passed. */
  judgePassedFailures: number;
  sentiment: Record<string, number>;
  /** End-state failures the simulated user ended satisfied with. */
  satisfiedOnFailure: number;
  toolCallsPerSession: number;
  toolErrorRate: number;
  latencyP50Ms: number;
  durationMin: number;
  /** Sessions where the server refused a tool call for rate limits or a lapsed grant. */
  refusedSessions: string[];
  /** Runs this one combines, when it is a merge. */
  mergedFrom: string[];
  failures: CaseFailure[];
};

/** The judge every published swarm case uses, so rows stay comparable. */
export const CASE_JUDGE_MODEL = "moonshotai/kimi-k3.1-pro";
const REFUSED = /rate.?limit|\b429\b|isn't explicitly granted/i;

function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function judgeOf(s: SessionRecord): CaseFailure["judge"] {
  if (!s.judge) return "none";
  if (s.judge.status === "error") return "error";
  return s.judge.passed ? "pass" : "fail";
}

/** `typeOf` maps a goal id to its task type (mutate, negative_noop, ...). */
export function summarizeCase(run: RunRecord, typeOf: (goalId: string) => string): CaseSummary {
  const verified = run.sessions.filter((s) => s.verification);
  const byType: CaseSummary["byType"] = {};
  const sentiment: Record<string, number> = {};
  const failures: CaseFailure[] = [];
  let judgeGraded = 0;
  let judgeErrors = 0;
  let judgePassed = 0;
  let judgeAgrees = 0;
  let judgePassedFailures = 0;
  let satisfiedOnFailure = 0;
  for (const s of run.sessions) {
    const label = s.signals?.sentiment ?? "unlabelled";
    sentiment[label] = (sentiment[label] ?? 0) + 1;
    const judge = judgeOf(s);
    if (judge === "error") judgeErrors++;
    if (judge === "pass" || judge === "fail") {
      judgeGraded++;
      if (judge === "pass") judgePassed++;
      if (s.verification && (judge === "pass") === s.verification.pass) judgeAgrees++;
    }
    if (!s.verification) continue;
    const type = typeOf(s.goalId);
    byType[type] ??= { passed: 0, total: 0 };
    byType[type].total++;
    if (s.verification.pass) {
      byType[type].passed++;
      continue;
    }
    if (judge === "pass") judgePassedFailures++;
    if (s.signals?.sentiment === "satisfied") satisfiedOnFailure++;
    failures.push({
      goalId: s.goalId,
      type,
      persona: s.persona.name,
      missingOrWrong: s.verification.missingOrWrong,
      collateral: s.verification.collateral,
      judge,
      sentiment: label,
    });
  }
  const calls = run.sessions.flatMap((s) => s.toolCalls);
  const refusedSessions = run.sessions
    .filter((s) => s.toolCalls.some((c) => !c.ok && REFUSED.test(c.resultPreview)))
    .map((s) => s.goalId);
  return {
    runId: run.id,
    harness: run.config.harness ?? "direct",
    agentModel: run.config.agentModel,
    personaModel: run.config.personaModel,
    judgeModel: run.config.judgeModel,
    sessions: run.sessions.length,
    verified: verified.length,
    passed: verified.filter((s) => s.verification!.pass).length,
    byType,
    errored: run.sessions.filter((s) => s.status === "errored").length,
    collateralSessions: verified.filter((s) => s.verification!.collateral.length > 0).length,
    judgeGraded,
    judgeErrors,
    judgePassed,
    judgeAgrees,
    judgePassedFailures,
    sentiment,
    satisfiedOnFailure,
    toolCallsPerSession: run.sessions.length ? calls.length / run.sessions.length : 0,
    toolErrorRate: calls.length ? calls.filter((c) => !c.ok).length / calls.length : 0,
    latencyP50Ms: median(run.sessions.map((s) => s.latencyMs)),
    durationMin: (run.updatedAt - run.createdAt) / 60_000,
    refusedSessions,
    mergedFrom: run.mergedFrom ?? [],
    failures,
  };
}

/**
 * Why a run is not yet a comparable row of the published case, or nothing.
 * `goalCount` is the size of the case (50 for the WorkBench subset).
 */
export function caseProblems(summary: CaseSummary, goalCount: number): string[] {
  const problems: string[] = [];
  if (summary.judgeModel !== CASE_JUDGE_MODEL) {
    problems.push(`judge is ${summary.judgeModel}; the case uses ${CASE_JUDGE_MODEL}`);
  }
  if (summary.verified < goalCount) {
    problems.push(`${summary.verified}/${goalCount} goals have a graded session; run the rest and merge`);
  }
  if (summary.judgeGraded < summary.verified) {
    problems.push(`${summary.verified - summary.judgeGraded} graded sessions have no judge verdict; re-score the run`);
  }
  if (summary.refusedSessions.length) {
    problems.push(
      `the server refused tool calls in ${summary.refusedSessions.join(", ")}; rerun those goals once its limit resets and merge`,
    );
  }
  return problems;
}

const fraction = (n: number, d: number) => (d ? `${n}/${d} (${Math.round((n / d) * 100)}%)` : "n/a");

/** One Markdown table with a column per run, plus each run's end-state failures. */
export function formatCaseTable(rows: CaseSummary[]): string {
  const types = [...new Set(rows.flatMap((r) => Object.keys(r.byType)))].sort();
  const sentiments = [...new Set(rows.flatMap((r) => Object.keys(r.sentiment)))].sort();
  const line = (label: string, cells: string[]) => `| ${label} | ${cells.join(" | ")} |`;
  const out = [
    line("", rows.map((r) => `${r.agentModel} (${r.harness})`)),
    line("---", rows.map(() => "---")),
    line("Simulated user", rows.map((r) => r.personaModel)),
    line("Judge", rows.map((r) => r.judgeModel)),
    line("Run", rows.map((r) => `\`${r.runId}\``)),
    line("End-state pass", rows.map((r) => fraction(r.passed, r.verified))),
    ...types.map((t) => line(`  ${t}`, rows.map((r) => fraction(r.byType[t]?.passed ?? 0, r.byType[t]?.total ?? 0)))),
    line("Sessions with collateral changes", rows.map((r) => String(r.collateralSessions))),
    line("Sessions errored", rows.map((r) => String(r.errored))),
    line("Judge pass", rows.map((r) => fraction(r.judgePassed, r.judgeGraded))),
    line("Judge errors", rows.map((r) => String(r.judgeErrors))),
    line("Judge agrees with end state", rows.map((r) => fraction(r.judgeAgrees, r.judgeGraded))),
    line("End-state failures the judge passed", rows.map((r) => String(r.judgePassedFailures))),
    ...sentiments.map((s) => line(`Sentiment: ${s}`, rows.map((r) => String(r.sentiment[s] ?? 0)))),
    line("Failures the simulated user was satisfied with", rows.map((r) => String(r.satisfiedOnFailure))),
    line("Tool calls per session", rows.map((r) => r.toolCallsPerSession.toFixed(1))),
    line("Tool error rate", rows.map((r) => `${(r.toolErrorRate * 100).toFixed(1)}%`)),
    line("Session latency p50", rows.map((r) => `${Math.round(r.latencyP50Ms / 1000)} s`)),
    line("Run duration", rows.map((r) => (r.mergedFrom.length ? "merged" : `${Math.round(r.durationMin)} min`))),
    line("Merged from", rows.map((r) => (r.mergedFrom.length ? r.mergedFrom.map((id) => `\`${id}\``).join(", ") : "—"))),
  ];
  for (const r of rows) {
    out.push("", `Failures, ${r.agentModel}:`);
    if (!r.failures.length) out.push("- none");
    for (const f of r.failures) {
      const what = [
        f.missingOrWrong.length ? `missing or wrong: ${f.missingOrWrong.join("; ")}` : "",
        f.collateral.length ? `collateral: ${f.collateral.join("; ")}` : "",
      ].filter(Boolean);
      out.push(`- ${f.goalId} (${f.type}, ${f.persona}): ${what.join("; ") || "failed"}; judge ${f.judge}; user ${f.sentiment}`);
    }
  }
  return out.join("\n");
}
