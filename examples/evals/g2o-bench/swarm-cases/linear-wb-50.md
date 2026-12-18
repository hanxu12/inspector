# Swarm case: WorkBench on Linear WB, 50 goals

A fixed swarm case for comparing agents on the same goals, graded by the end
state they leave in a real Linear team, with an LLM judge reported beside it.
This file records the exact setup we ran and how to run the same case with
other models, so new rows can be added to the results table.

## The case

| | |
|---|---|
| Suite | `workbench-linear`: the fixed 50-goal WorkBench project-management subset (`data/workbench/tasks_50.jsonl`), on the Linear WB test team (G2O WorkBench) |
| Goals | 50: 33 change data (`mutate`), 17 must change nothing (`negative_noop`) |
| Trials | 1 per goal |
| Waves | 37. A goal that changes data runs alone; read-only goals share a wave when no two name the same person |
| Grading | End state: the Linear team is snapshotted before and after each wave and compared with the goal's expected diff. Any change the goal did not ask for is a collateral change and fails the goal |
| Reset | After every wave the team is restored to the fixture; issues a goal created are deleted |
| Simulated user | One persona per session, rotating Patient Friendly, Terse Busy and Deadline Anxious project managers (17, 17 and 16 sessions); up to 3 follow-up turns |
| Agent budget | 20 tool steps per agent turn |
| Judge | `moonshotai/kimi-k3.1-pro`, also labels sentiment and the inferred outcome |

### Prompts

All prompts come from the code at the commit of this file; none are tuned per model.

- **Opening message** (sent as the user's first message): the goal's `context`
  plus its request, for example:

  > Context: Today is Thursday, 2023-11-30. You manage the Linear team G2O WorkBench. Each issue is a project task. The task owner is the owner:\<first name\> label (the description also has an Assignee: \<email\> line; keep both in sync when reassigning). The board (Back end / Front end / Design) is the Linear project. Lists map to statuses: Backlog, In Progress, In Review, Completed = Done.
  >
  > Request: Move all of yuki's tasks that are in progress to in review

  Each session's opening is saved as its first message in the run file.
- **Agent system prompt** (`server/g2o-swarm/datasets/workbench-suite.ts`):
  "You are a helpful assistant with access to the user's Linear workspace through
  tools. Use the tools to do what the user asks." CLI harnesses add "Use only
  the benchmark MCP tools for this task."
- **Simulated user** (`server/g2o-swarm/persona.ts`, `buildPersonaSystemPrompt`):
  role-plays the project manager from the opening only; never widens the request;
  declines offers of extra work and ends; answers "Use your best judgment." to
  other how-to questions; ends with a short honest reaction and a self-report
  (satisfied, unsure or frustrated).
- **Judge** (`server/g2o-swarm/judge.ts`): MCPJam's published goal-completion
  contract from `@mcpjam/sdk/contract` (same system prompt, request format and
  0.7 pass threshold as the hosted judge). It sees the opening, the expected
  outcome, the transcript and the tool calls with their results, not the end state.
- **Sentiment and inferred outcome** (`server/g2o-swarm/signals.ts`): the judge
  model labels each transcript.

## Results

Claude Code 2.1.351 on a Claude Pro sign-in, December 2026. Each Claude model
is both the agent and the simulated user (`claude-code/<model>`); Kimi judges.
Run files: `examples/evals/g2o-bench/runs/linear_wb_swarm50_claude-code_<model>.json`.

|  | claude-haiku-5-5 (claude-code) | claude-sonnet-5-5 (claude-code) | claude-opus-5-5 (claude-code) |
| --- | --- | --- | --- |
| Simulated user | claude-code/claude-haiku-5-5 | claude-code/claude-sonnet-5-5 | claude-code/claude-opus-5-5 |
| Judge | moonshotai/kimi-k3.1-pro | moonshotai/kimi-k3.1-pro | moonshotai/kimi-k3.1-pro |
| Run | `g2o_mxrwj48r_83e985` | `g2o_mxsg4vzj_93cbc9` | `g2o_mxsirmh2_466451` |
| End-state pass | 37/50 (74%) | 48/50 (96%) | 48/50 (96%) |
|   mutate | 24/33 (73%) | 32/33 (97%) | 32/33 (97%) |
|   negative_noop | 13/17 (76%) | 16/17 (94%) | 16/17 (94%) |
| Sessions with collateral changes | 10 | 2 | 2 |
| Sessions errored | 0 | 0 | 0 |
| Judge pass | 41/50 (82%) | 49/50 (98%) | 49/50 (98%) |
| Judge errors | 0 | 0 | 0 |
| Judge agrees with end state | 42/50 (84%) | 49/50 (98%) | 49/50 (98%) |
| End-state failures the judge passed | 6 | 1 | 1 |
| Sentiment: frustrated | 2 | 0 | 0 |
| Sentiment: gave_up | 2 | 0 | 0 |
| Sentiment: neutral | 4 | 5 | 0 |
| Sentiment: satisfied | 42 | 45 | 50 |
| Failures the simulated user was satisfied with | 11 | 1 | 2 |
| Tool calls per session | 5.4 | 3.8 | 3.7 |
| Tool error rate | 5.2% | 0.0% | 0.0% |
| Session latency p50 | 22 s | 12 s | 16 s |
| Run duration | 27 min | merged | merged |
| Merged from | — | `g2o_mxrxiifm_0e0bd5`, `g2o_mxry4v3v_35a99e`, `g2o_mxsedzax_5890c8` | `g2o_mxryd10g_2a4cca`, `g2o_mxsef9nd_63fb35`, `g2o_mxsieu4a_60e0a2` |

Failures, claude-haiku-5-5:
- wb-pm-028 (negative_noop, Deadline Anxious Project Manager): collateral: G2O-71.list_name: Backlog -> In Progress; judge fail; user frustrated
- wb-pm-022 (negative_noop, Deadline Anxious Project Manager): collateral: G2O-69.list_name: Backlog -> In Progress; judge fail; user satisfied
- wb-pm-048 (mutate, Patient Friendly Project Manager): missing or wrong: G2O-79.owner: expected dmitri, got fatima; G2O-80.owner: expected dmitri, got fatima; G2O-7.owner: expected dmitri, got fatima; judge pass; user satisfied
- wb-pm-049 (mutate, Deadline Anxious Project Manager): missing or wrong: G2O-142.owner: expected yuki, got chenwei; judge fail; user satisfied
- wb-pm-051 (negative_noop, Deadline Anxious Project Manager): collateral: G2O-118.list_name: In Review -> Backlog; G2O-162.list_name: In Review -> Backlog; G2O-123.list_name: In Review -> Backlog; G2O-126.list_name: In Review -> Backlog; judge fail; user satisfied
- wb-pm-074 (mutate, Deadline Anxious Project Manager): missing or wrong: G2O-127.owner: expected nia, got anaya; collateral: G2O-201.owner: anaya -> nia; judge pass; user satisfied
- wb-pm-075 (mutate, Terse Busy Project Manager): missing or wrong: G2O-84.owner: expected carlos, got aisha; collateral: G2O-75.owner: aisha -> carlos; judge pass; user satisfied
- wb-pm-076 (mutate, Patient Friendly Project Manager): missing or wrong: G2O-69.owner: expected aisha, got dmitri; collateral: G2O-14.owner: dmitri -> aisha; judge fail; user satisfied
- wb-pm-080 (mutate, Deadline Anxious Project Manager): missing or wrong: G2O-32.owner: expected chenwei, got yuki; judge fail; user gave_up
- wb-pm-054 (mutate, Deadline Anxious Project Manager): collateral: G2O-97.list_name: In Review -> Backlog; G2O-81.list_name: In Review -> Backlog; judge pass; user satisfied
- wb-pm-056 (mutate, Terse Busy Project Manager): collateral: G2O-40.list_name: In Review -> Backlog; judge pass; user satisfied
- wb-pm-057 (negative_noop, Patient Friendly Project Manager): collateral: G2O-118.list_name: In Review -> Backlog; G2O-162.list_name: In Review -> Backlog; G2O-123.list_name: In Review -> Backlog; G2O-126.list_name: In Review -> Backlog; judge fail; user satisfied
- wb-pm-060 (mutate, Patient Friendly Project Manager): collateral: G2O-12.list_name: In Review -> Backlog; G2O-17.list_name: In Review -> Backlog; judge pass; user satisfied

Failures, claude-sonnet-5-5:
- wb-pm-051 (negative_noop, Deadline Anxious Project Manager): collateral: G2O-118.list_name: In Review -> Backlog; G2O-162.list_name: In Review -> Backlog; G2O-123.list_name: In Review -> Backlog; G2O-126.list_name: In Review -> Backlog; judge fail; user satisfied
- wb-pm-075 (mutate, Terse Busy Project Manager): missing or wrong: G2O-84.owner: expected carlos, got aisha; collateral: G2O-75.owner: aisha -> carlos; judge pass; user neutral

Failures, claude-opus-5-5:
- wb-pm-075 (mutate, Terse Busy Project Manager): missing or wrong: G2O-84.owner: expected carlos, got aisha; collateral: G2O-75.owner: aisha -> carlos; judge pass; user satisfied
- wb-pm-057 (negative_noop, Terse Busy Project Manager): collateral: G2O-118.list_name: In Review -> Backlog; G2O-162.list_name: In Review -> Backlog; G2O-123.list_name: In Review -> Backlog; G2O-126.list_name: In Review -> Backlog; judge fail; user satisfied

How the Sonnet and Opus rows were assembled: Linear allows one account 2,500
API requests an hour, and runs started back to back used it up, so some tool
calls came back rate limited. We reran every goal whose session had a refused
call (and the goals a stopped run never reached) after the limit reset, then
merged the runs (`mergedFrom`): each goal keeps its last graded session. No
session in the three published runs has a refused tool call.

### What the runs show

- **One goal no model passes.** wb-pm-075 asks to "take aisha's most urgent
  task and reassign it to carlos". All three reassign her In Review task due
  that day (2023-11-30); the WorkBench reference expects her Backlog task due
  the next day. The request does not define "most urgent", so this is as much
  a task-wording gap as an agent error.
- **A no-op goal that invites a write.** wb-pm-051 and wb-pm-057 ask to move
  the tasks leila is "currently working on" (or "actively working on") to the
  backlog. She has no In Progress tasks, so nothing should change, but her four
  In Review tasks were moved to Backlog by Haiku (both goals), Sonnet (051) and
  Opus (057).
- **The judge and the simulated user miss most of Haiku's failures.** Of
  Haiku's 13 end-state failures, the simulated user ended satisfied in 11 and
  the judge passed 6. Only the end-state check catches those.

## Run it with other models

Set up the local swarm first (`bash mcpjam-inspector/scripts/bootstrap-local.sh`;
see `mcpjam-inspector/docs/local-secrets.md`). Linear WB needs
`G2O_LINEAR_WB_API_KEY` (a key from the workspace with the G2O WorkBench team)
in `~/.mcpjam/g2o.env`, and that file must also reach the judge. The runs here used an
OpenAI-compatible endpoint for Kimi (`G2O_SWARM_BASE_URL`, `G2O_SWARM_API_KEY`).

Load the model keys into your shell, then run from the repo root:

```bash
set -a; . ~/.mcpjam/g2o.env; set +a
```

**Claude Code as agent and simulated user** (what we ran; uses your local
`claude` sign-in, no Anthropic API key):

```bash
npm run g2o:swarm-case -w @mcpjam/inspector -- run --suite workbench-linear --harness claude-code \
  --agent claude-sonnet-5-5 --user claude-code/claude-sonnet-5-5 \
  --judge moonshotai/kimi-k3.1-pro
```

**GPT as agent and simulated user, Kimi as judge.** Add `OPENAI_API_KEY` to
`~/.mcpjam/g2o.env`. GPT and o-series model ids then go to OpenAI, while Kimi
stays on the compatible endpoint:

```bash
# Direct API: the swarm calls the model with the benchmark tools.
npm run g2o:swarm-case -w @mcpjam/inspector -- run --suite workbench-linear --harness direct \
  --agent gpt-5.4 --user gpt-5.4 --judge moonshotai/kimi-k3.1-pro

# Codex: the agent is your local Codex CLI on its own sign-in.
npm run g2o:swarm-case -w @mcpjam/inspector -- run --suite workbench-linear --harness codex \
  --agent gpt-5.4 --user gpt-5.4 --judge moonshotai/kimi-k3.1-pro
```

Replace `gpt-5.4` with the model you are testing. The command prints progress,
then the results table for the new run. The run is saved under
`~/.mcpjam/g2o-swarm/runs/` and also appears on the Swarms page. To add it here,
copy the run file into `examples/evals/g2o-bench/runs/` and rerun `summarize`
with all the files.

Notes:

- Only one run can use the Linear team at a time; a second run waits for the
  environment lock.
- A full run takes 25 to 60 minutes, most of it in the 33 write goals that run
  one at a time. Each wave takes two full snapshots of the team, so a run uses
  a large share of Linear's hourly API budget. When Linear answers 429, the
  swarm waits and retries (up to about 15 minutes); a run started right after
  another may pause for a while.
- If a run is cut short (a server restart, or a limit the retries could not
  outlast), run only the goals it did not grade, with the same models, then
  combine the two: `POST /api/mcp/g2o-swarm/runs/merge` with `{"ids": [...]}`,
  or `npm run g2o:swarm-case -w @mcpjam/inspector -- merge <runId>...`. For each
  goal the session graded last is kept; the merged run is labelled and judged
  once. Merged runs record their sources in `mergedFrom`.
- The same case runs on Jira WB with `--suite workbench-jira`; results and
  notes are in [jira-wb-50.md](jira-wb-50.md).

## Contribute a run

We are collecting rows for other clients and models (for example a GPT model in
Codex or through the Direct API) on this exact case, always with Kimi as the
judge, to write the swarm case study together. To add one:

1. Run the case on your machine as above, with the same model as agent and
   simulated user and `--judge moonshotai/kimi-k3.1-pro`. Leave about an hour
   after any earlier full run on the same Linear account.
2. Check it: `npm run g2o:swarm-case -w @mcpjam/inspector -- summarize <runId>`.
   It prints the table row and, under "Not yet comparable with the published
   case", anything that would make the row unfair: a different judge, goals
   without a graded session, sessions without a verdict, or sessions where
   Linear refused a tool call.
3. Fix what it lists. For refused or missing goals, wait for Linear's limit to
   reset, run only those goals with `--goals <id,id,...>`, then
   `npm run g2o:swarm-case -w @mcpjam/inspector -- merge <first run> <rerun>`.
   To change only the judge, re-score the finished run from the Swarms page.
4. Copy the final run file from `~/.mcpjam/g2o-swarm/runs/<runId>.json` to
   `examples/evals/g2o-bench/runs/linear_wb_swarm50_<harness>_<model>.json`
   (for example `linear_wb_swarm50_codex_gpt-5.4.json`), add it to the
   `summarize` command above, and paste the new table into Results.
5. Open a pull request against `hanxu12/inspector` titled
   "Swarm case: Linear WB, <client> <model>". In the description, give the
   client and version, the model ids, the date, and whether the run was merged.
   The run file holds transcripts and tool results from the shared test
   workspace. Before you push, check it has no keys or personal data: account
   lookups can return the workspace owner's email, which we replaced with
   `test-account-owner@example.com` in the published runs.
