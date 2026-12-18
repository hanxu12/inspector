import { describe, expect, it } from "vitest";
import { caseProblems, formatCaseTable, summarizeCase } from "../case-summary.js";
import type { RunRecord, SessionRecord } from "../types.js";

const persona = { id: "terse", name: "Terse", style: "terse" };

function session(goalId: string, patch: Partial<SessionRecord>): SessionRecord {
  return {
    id: `${goalId}-t1`,
    goalId,
    templateId: "t",
    wave: 1,
    trial: 1,
    persona,
    status: "done",
    messages: [],
    toolCalls: [],
    usage: { inputTokens: 0, outputTokens: 0 },
    latencyMs: 0,
    ...patch,
  };
}

const call = (ok: boolean) => ({ name: "editJiraIssue", args: {}, ok, ms: 1, resultPreview: "", wroteKeys: [] });
const verification = (pass: boolean, collateral: string[] = []) => ({
  pass,
  missingOrWrong: pass ? [] : ["WB-68 owner"],
  collateral,
  changed: {},
  created: [],
});
const graded = (passed: boolean) =>
  ({ status: "graded", score: passed ? 1 : 0, verdict: passed ? "pass" : "fail", passed, reason: "" }) as const;

const run: RunRecord = {
  id: "g2o_case",
  createdAt: 0,
  updatedAt: 30 * 60_000,
  status: "done",
  phase: "Done",
  config: {
    harness: "claude-code",
    suite: "workbench-jira",
    goalIds: ["a", "b", "c", "d"],
    trials: 1,
    maxPersonaTurns: 3,
    maxAgentSteps: 20,
    agentModel: "claude-haiku-5-5",
    personaModel: "claude-code/claude-haiku-5-5",
    judgeModel: "moonshotai/kimi-k3.1-pro",
  },
  waves: [["a"], ["b"], ["c"], ["d"]],
  sessions: [
    session("a", { verification: verification(true), judge: graded(true), toolCalls: [call(true), call(false)], latencyMs: 10_000, signals: { goal: "g", behaviorTags: [], primaryBehavior: null, outcome: "completed", sentiment: "satisfied" } }),
    session("b", { verification: verification(false, ["WB-13 owner"]), judge: graded(true), toolCalls: [call(true)], latencyMs: 30_000, signals: { goal: "g", behaviorTags: [], primaryBehavior: null, outcome: "unresolved", sentiment: "satisfied" } }),
    session("c", { verification: verification(true), judge: { status: "error", error: "timeout" }, latencyMs: 20_000 }),
    session("d", { status: "errored", latencyMs: 40_000 }),
  ],
  unattributed: [],
  leftovers: [],
};

describe("summarizeCase", () => {
  it("counts end state, judge agreement, sentiment and failures from the run record alone", () => {
    const summary = summarizeCase(run, (id) => (id === "b" ? "negative_noop" : "mutate"));
    expect(summary).toMatchObject({
      sessions: 4,
      verified: 3,
      passed: 2,
      byType: { mutate: { passed: 2, total: 2 }, negative_noop: { passed: 0, total: 1 } },
      errored: 1,
      collateralSessions: 1,
      judgeGraded: 2,
      judgeErrors: 1,
      judgePassed: 2,
      judgeAgrees: 1,
      judgePassedFailures: 1,
      satisfiedOnFailure: 1,
      toolCallsPerSession: 0.75,
      latencyP50Ms: 25_000,
      durationMin: 30,
    });
    expect(summary.toolErrorRate).toBeCloseTo(1 / 3);
    expect(summary.failures).toEqual([
      expect.objectContaining({ goalId: "b", collateral: ["WB-13 owner"], judge: "pass", sentiment: "satisfied" }),
    ]);
    const table = formatCaseTable([summary]);
    expect(table).toContain("| End-state pass | 2/3 (67%) |");
    expect(table).toContain("| Judge agrees with end state | 1/2 (50%) |");
    expect(table).toContain("- b (negative_noop, Terse): missing or wrong: WB-68 owner; collateral: WB-13 owner; judge pass; user satisfied");
  });

  it("lists what keeps a run from being a comparable row of the case", () => {
    const refused = structuredClone(run);
    refused.sessions[0].toolCalls.push({
      name: "list_issues",
      args: {},
      ok: false,
      ms: 1,
      resultPreview: '{"error":"rate_limited","message":"Rate limit exceeded."}',
      wroteKeys: [],
    });
    refused.config.judgeModel = "openai/gpt-5.4-mini";
    const problems = caseProblems(summarizeCase(refused, () => "mutate"), 4);
    expect(problems).toEqual([
      "judge is openai/gpt-5.4-mini; the case uses moonshotai/kimi-k3.1-pro",
      "3/4 goals have a graded session; run the rest and merge",
      "1 graded sessions have no judge verdict; re-score the run",
      "the server refused tool calls in a; rerun those goals once its limit resets and merge",
    ]);
    const clean = { ...summarizeCase(run, () => "mutate"), verified: 4, judgeGraded: 4 };
    expect(caseProblems(clean, 4)).toEqual([]);
  });
});
