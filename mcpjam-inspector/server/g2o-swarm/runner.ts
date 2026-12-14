/**
 * Orchestrates a G2O swarm run for one suite (dataset × environment): put the
 * environment at its initial state, run each wave's sessions concurrently,
 * verify the end state, reset, then label, judge and report. Runs in the local
 * inspector server; state lives in `store.ts`.
 */
import { randomUUID } from "node:crypto";
import type { ModelMessage, ToolSet } from "ai";
import { runAgentTurn } from "./agent.js";
import { judgeSession } from "./judge.js";
import { DEFAULT_MODEL, modelSetupProblem } from "./llm.js";
import { nextPersonaTurn, personaFor } from "./persona.js";
import { buildReport, summarize } from "./report.js";
import { behaviorTags, classifySession, groundTruthOutcome, primaryBehavior } from "./signals.js";
import { listRuns, loadRun, saveRun } from "./store.js";
import type { Suite, SuiteSession } from "./suite.js";
import { getSuite } from "./suites.js";
import { logger } from "../utils/logger.js";
import type { RunConfig, RunRecord, SessionRecord } from "./types.js";

type RunHandle = { stop: boolean; controller: AbortController };

const active = new Map<string, RunHandle>();

const INTERRUPTED = "The inspector server stopped while this run was in progress.";
/** How long a reset after a stop or failure may take before the run gives up on it. */
const RESET_AFTER_FAILURE_MS = 120_000;

/** Rejects once the run is stopped, so a call that hangs cannot hold the run open. */
function untilStopped<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) return Promise.reject(new Error("Stopped."));
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(new Error("Stopped."));
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener("abort", onAbort);
        resolve(value);
      },
      (error: unknown) => {
        signal.removeEventListener("abort", onAbort);
        reject(error);
      },
    );
  });
}

function withTimeout<T>(promise: Promise<T>, ms: number, what: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${what} took longer than ${ms / 1000}s.`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/** Marks a saved run that no live process owns as stopped. */
function markInterrupted(id: string): boolean {
  const run = loadRun(id);
  if (!run || run.status !== "running") return false;
  run.status = "stopped";
  run.phase = "Stopped";
  run.error = INTERRUPTED;
  saveRun(run);
  return true;
}

let recovered = false;

/**
 * Runs saved as running when this server started belong to a process that is
 * gone (a restart mid-run); marks them stopped. Only the first call does work.
 */
export function recoverInterruptedRuns(): void {
  if (recovered) return;
  recovered = true;
  for (const run of listRuns()) {
    if (run.status === "running" && !active.has(run.id)) markInterrupted(run.id);
  }
}

export function readiness(suite: Suite): { ready: boolean; reasons: string[] } {
  const reasons = [...suite.readiness()];
  const modelProblem = modelSetupProblem();
  if (modelProblem) reasons.push(modelProblem);
  return { ready: reasons.length === 0, reasons };
}

export function defaultConfig(partial: Partial<RunConfig>): RunConfig {
  const suite = getSuite(partial.suite);
  const goalIds = (partial.goalIds?.length ? partial.goalIds : suite.tasks().map((t) => t.goal_id)).filter(
    (id) => suite.task(id) !== undefined,
  );
  return {
    suite: suite.info.id,
    goalIds,
    trials: Math.min(Math.max(partial.trials ?? 1, 1), 5),
    maxPersonaTurns: Math.min(Math.max(partial.maxPersonaTurns ?? 3, 1), 6),
    maxAgentSteps: Math.min(Math.max(partial.maxAgentSteps ?? 20, 4), 40),
    agentModel: partial.agentModel || DEFAULT_MODEL,
    personaModel: partial.personaModel || DEFAULT_MODEL,
    judgeModel: partial.judgeModel || DEFAULT_MODEL,
  };
}

export function startRun(partial: Partial<RunConfig>): RunRecord {
  const suite = getSuite(partial.suite);
  const check = readiness(suite);
  if (!check.ready) throw new Error(check.reasons.join(" "));
  if ([...active.values()].some((a) => !a.stop)) throw new Error("A G2O swarm run is already in progress.");
  const config = defaultConfig(partial);
  if (!config.goalIds.length) throw new Error("Pick at least one goal.");
  const run: RunRecord = {
    id: `g2o_${Date.now().toString(36)}_${randomUUID().slice(0, 6)}`,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    status: "running",
    phase: `Connecting to ${suite.info.environment.label}`,
    config,
    waves: suite.planWaves(config.goalIds.map((id) => suite.task(id)!)),
    sessions: [],
    unattributed: [],
    leftovers: [],
  };
  saveRun(run);
  const handle: RunHandle = { stop: false, controller: new AbortController() };
  active.set(run.id, handle);
  void execute(run, suite, handle).finally(() => active.delete(run.id));
  return run;
}

/** Stops a live run at once, or marks a run left over from an earlier server as stopped. */
export function stopRun(id: string): boolean {
  const handle = active.get(id);
  if (!handle) return markInterrupted(id);
  handle.stop = true;
  handle.controller.abort();
  return true;
}

async function resetEnvironment(env: SuiteSession, run: RunRecord): Promise<void> {
  const leftovers = await env.reset();
  run.leftovers = [...new Set([...run.leftovers, ...leftovers])];
}

type SessionContext = {
  suite: Suite;
  env: SuiteSession;
  tools: ToolSet;
  config: RunConfig;
  save: () => void;
  signal: AbortSignal;
};

async function runSession(session: SessionRecord, opening: string, ctx: SessionContext): Promise<void> {
  const { suite, env, tools, config, save, signal } = ctx;
  const startedAt = Date.now();
  session.status = "running";
  session.messages.push({ role: "user", text: opening, at: Date.now() });
  const history: ModelMessage[] = [{ role: "user", content: opening }];
  try {
    for (let turn = 0; turn <= config.maxPersonaTurns; turn++) {
      const agent = await runAgentTurn({
        model: config.agentModel,
        systemPrompt: suite.agentSystemPrompt,
        writtenKeys: env.writtenKeys,
        tools,
        history,
        maxSteps: config.maxAgentSteps,
        abortSignal: signal,
      });
      session.toolCalls.push(...agent.toolCalls);
      session.usage.inputTokens += agent.usage.inputTokens;
      session.usage.outputTokens += agent.usage.outputTokens;
      session.messages.push({ role: "assistant", text: agent.text || "(no reply)", at: Date.now() });
      history.push(...agent.responseMessages);
      save();
      let persona: Awaited<ReturnType<typeof nextPersonaTurn>>;
      try {
        persona = await nextPersonaTurn({
          model: config.personaModel,
          persona: session.persona,
          world: { userRole: suite.info.userRole, product: suite.info.product },
          opening,
          messages: session.messages,
          forceEnd: turn === config.maxPersonaTurns,
        });
      } catch (error) {
        // The simulated user failed, not the agent: keep the session gradeable.
        session.endReason = "persona_error";
        session.error = `Simulated user failed: ${error instanceof Error ? error.message : String(error)}`;
        break;
      }
      session.messages.push({ role: "user", text: persona.message, at: Date.now() });
      if (persona.action === "end") {
        session.selfReport = persona.selfReport;
        session.endReason = turn === config.maxPersonaTurns ? "max_turns" : "persona_ended";
        break;
      }
      history.push({ role: "user", content: persona.message });
    }
    session.status = "done";
  } catch (error) {
    session.status = "errored";
    session.endReason = "agent_error";
    session.error = error instanceof Error ? error.message : String(error);
  }
  session.latencyMs = Date.now() - startedAt;
  save();
}

async function mapLimit<T>(items: T[], limit: number, fn: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) await fn(items[next++]);
    }),
  );
}

async function execute(run: RunRecord, suite: Suite, handle: RunHandle): Promise<void> {
  const save = () => saveRun(run);
  const signal = handle.controller.signal;
  const step = <T>(promise: Promise<T>) => untilStopped(promise, signal);
  let env: SuiteSession | null = null;
  try {
    env = await step(suite.open());
    const tools = await step(env.tools());
    run.phase = "Checking the environment matches its initial state";
    save();
    await step(env.prepare());
    const ctx: SessionContext = { suite, env, tools, config: run.config, save, signal };

    let personaIndex = 0;
    for (let trial = 1; trial <= run.config.trials; trial++) {
      for (let w = 0; w < run.waves.length; w++) {
        if (handle.stop) throw new Error("Stopped.");
        run.phase = `Trial ${trial}/${run.config.trials}, wave ${w + 1}/${run.waves.length}`;
        const sessions = run.waves[w].map((goalId) => {
          const task = suite.task(goalId)!;
          const session: SessionRecord = {
            id: `${goalId}-t${trial}`,
            goalId,
            templateId: suite.group(task).id,
            wave: w + 1,
            trial,
            persona: personaFor(personaIndex++),
            status: "queued",
            messages: [],
            toolCalls: [],
            usage: { inputTokens: 0, outputTokens: 0 },
            latencyMs: 0,
          };
          run.sessions.push(session);
          return session;
        });
        save();
        await step(
          Promise.all(sessions.map((s) => runSession(s, suite.openingMessage(suite.task(s.goalId)!), ctx))),
        );
        run.phase = `${run.phase}: verifying and resetting`;
        save();
        // A session that errored before touching any tool never attempted the
        // goal; grading its end state would count no-op goals as passes.
        const graded = sessions.filter((s) => !(s.status === "errored" && s.toolCalls.length === 0));
        const { verifications, unattributed } = await step(env.verifyWave(
          graded.map((s) => ({
            task: suite.task(s.goalId)!,
            wroteKeys: new Set(s.toolCalls.flatMap((c) => c.wroteKeys)),
            answer: s.messages
              .filter((m) => m.role === "assistant")
              .map((m) => m.text)
              .join("\n\n"),
          })),
          { judgeModel: run.config.judgeModel },
        ));
        graded.forEach((s, i) => {
          s.verification = verifications[i];
        });
        if (unattributed.length) run.unattributed.push({ wave: w + 1, trial, keys: unattributed });
        await step(resetEnvironment(env, run));
        save();
      }
    }

    run.phase = "Labelling sessions and running the judge";
    save();
    await step(mapLimit(run.sessions, 3, async (s) => {
      if (signal.aborted) return;
      const task = suite.task(s.goalId)!;
      const tags = behaviorTags(s);
      s.signals = {
        goal: suite.group(task).label,
        behaviorTags: tags,
        primaryBehavior: primaryBehavior(tags),
        outcome: groundTruthOutcome(task, s),
      };
      if (s.messages.length) {
        try {
          Object.assign(
            s.signals,
            await classifySession({ model: run.config.judgeModel, product: suite.info.product, session: s }),
          );
        } catch (error) {
          s.signals.sentimentReason = `classifier failed: ${error instanceof Error ? error.message : String(error)}`;
        }
        s.judge = await judgeSession({
          model: run.config.judgeModel,
          task,
          session: s,
          opening: suite.openingMessage(task),
        });
      }
      save();
    }));

    run.phase = "Writing the report";
    save();
    const report = buildReport(run);
    run.report = { ...report, summary: await step(summarize(run.config.judgeModel, report)) };
    run.status = "done";
    run.phase = "Done";
  } catch (error) {
    run.status = handle.stop ? "stopped" : "errored";
    run.error = error instanceof Error ? error.message : String(error);
    run.phase = run.status === "stopped" ? "Stopped" : "Failed";
    if (env) {
      save();
      try {
        await withTimeout(resetEnvironment(env, run), RESET_AFTER_FAILURE_MS, "Resetting the environment");
      } catch (resetError) {
        run.error += ` Reset after the failure also failed: ${
          resetError instanceof Error ? resetError.message : String(resetError)
        }`;
      }
    }
  } finally {
    save();
    await env?.close().catch((error: unknown) => {
      logger.warn("[g2o-swarm] disconnect failed", { error: String(error) });
    });
  }
}
