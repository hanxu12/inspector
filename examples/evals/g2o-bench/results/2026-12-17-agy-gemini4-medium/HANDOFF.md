# G2O-Bench: local Antigravity × Gemini 4, medium reasoning (partial run)

Stopped on 2026-12-17 because the Gemini quota ran out. Everything needed to resume is in this folder.

## Setup

- Agent: local Antigravity CLI (`agy acp`), models `gemini-4-hydrogen`, `gemini-4-neon`, `gemini-4-carbon`
- `thoughtLevel: medium`, `maxAgentSteps: 20`, `maxPersonaTurns: 0`, `skipJudgeAndClassifier: true`
- Scoring: deterministic verifier only (`statePass`). The full answer and messages are saved in `traces/` so an
  LLM judge (planned: Kimi K3.1 Pro, high reasoning) can grade non-deterministic tasks offline later, without rerunning.
- One trial per goal × server (`1×`). The Codex/Claude reference tables use `3×`.
- Plan per model: 486 core tasks + 100 Exa = 586.

| Suite id | Subset | Server | Tasks | Lane |
|---|---|---|---:|---|
| litsearch-arxiv | LitSearch | arXiv | 60 | b |
| litsearch-huggingface | LitSearch | Hugging Face | 60 | b |
| workbench-linear | WorkBench Issues | Linear WB | 50 | c |
| workbench-jira | WorkBench Issues | Jira | 50 | a |
| workbench-crm-gsheets | WorkBench CRM | Google Sheets | 80 | a |
| workbench-finance-paddle | WorkBench CRM | Paddle | 80 | b |
| workbench-comm | WorkBench Comm | Gmail / Calendar (27 email, 33 calendar, 15 both) | 75 | c |
| mcpmark-postgres-neon | MCPMark PostgreSQL | Neon | 31 | a |
| web-search-exa | SimpleQA (60) + FRAMES (40) | Exa | 100 | b |

Lanes use separate servers, so up to 3 workers can run without fixture collisions.

## Progress at stop

See `progress-report.md` for the last per-suite table.

The progress report counts recorded trials, including timeouts. Its percentages use all recorded trials, even when the verifier found a passing state after a timeout.

| Model | Core trials recorded | Timed out | Without timeout | Unattempted core trials |
|---|---:|---:|---:|---:|
| Hydrogen | 486/486 | 27 | 459 | 0 |
| Neon | 445/486 | 109 | 336 | 41 (Hugging Face) |

Hydrogen recorded 271 state passes (55.8% of all recorded core trials).

- Carbon: started (lanes a and c partly done, lane b not started).
- Exa: 0/300 for all models. Upstream `mcp.exa.ai` returned HTTP 429; set `EXA_API_KEY` in `~/.mcpjam/eval.env` to run it.

## Files

- `traces/<run>-answer-traces.jsonl`: one row per task with `assistantAnswer`, `assistantMessages`, tool calls.
- `manifests/<run>-manifest.json`: resume state. `results[suiteId][goalId]` holds `statePass`, latency, tokens, tool calls.
  The runner skips any goal already present, so resuming never repeats finished tasks.
- Runner scripts are NOT in this PR (they fail the repo hygiene and slop checks). Copies live at `~/.gemini/antigravity-cli/brain/aef3428b-ec3a-4192-b800-93948dc2f384/scratch/` on the original machine:
  - `g2o-3model-supervisor.mjs`: runs lanes a/b/c as three pipelines, Hydrogen → Neon → Carbon, and writes the report.
  - `g2o-full-eval.mjs`: one lane worker. Resource guards (disk/RAM/swap) park extra workers instead of dropping tasks;
    Exa 429s are retried every 15 minutes between other tasks.
  - `g2o-batch-worker.mjs`, `g2o-build-bundle.mjs`, `g2o-export-traces.mjs`, `pr88-overlay/` (PR #88 D1 env locks and fixes).

## How to resume

For timeout diagnostics, set `G2O_AGY_TURN_TIMEOUT_SEC=600` and `G2O_TIMEOUT_PER_TASK_SEC=660` in the worker environment and rebuild the runner bundle. The first controls each AGY turn (default 180 seconds). The second sizes the external batch watchdog. The original local supervisor forced 210 seconds per task, so ensure it forwards both overrides. The updated local supervisor defaults to 600/660. Use 180/210 to reproduce the original supervisor settings. Keep diagnostic results in separate run tags and record both budgets. Changing the timeout does not requeue saved errors.

Resuming skips goals already in the manifest, including recorded timeouts. To retry timeouts, use separate run tags and preserve the original manifests and traces. Track retries by model, suite, and goal so they do not count as additional independent trials.

1. Credentials: `~/.mcpjam/eval.env` and `~/.mcpjam/g2o.env` (see `docs/local-secrets.md`), then
   `npm run eval:setup -w @mcpjam/inspector`. Google needs the shared test account.
2. Copy `scripts/` and `manifests/` into one working directory. The scripts read and write manifests next to themselves
   (`SCRATCH_DIR` in `g2o-build-bundle.mjs`), so point it at that directory.
3. Clear stale locks: `rm -f ~/.mcpjam/g2o-swarm/locks/*.lock`, and delete D1 rows in `g2o_env_locks` whose
   `holder` is your own holder name.
4. Run `NODE_OPTIONS="--max-old-space-size=128" node g2o-3model-supervisor.mjs`.
5. For `3×` parity with the reference tables, run two more trials per goal into new run tags.

## Known issues

- The disk filled up from `agy acp` session folders under `~/.gemini/antigravity-cli/{brain,conversations}`.
  Prune finished trial sessions during long runs; the answers are already in `traces/`.
- 7 early smoke results for non-core suites (github, stripe, supabase, crm-neon, crm-supabase) are in the
  Hydrogen manifests but are not counted in the 486-task score.
