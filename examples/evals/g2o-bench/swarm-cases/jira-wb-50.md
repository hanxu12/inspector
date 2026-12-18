# Swarm case: WorkBench on Jira WB, 50 goals

The same case as [Linear WB](linear-wb-50.md), on the Jira WB test project
instead of the Linear WB team: the same 50 WorkBench goals, personas, prompts,
budgets, grading and judge. Only the backend and its MCP server differ, so the
two tables show how much the server changes the result for the same agent.
The prompts, the "Run it with other models" steps and the contributor workflow
are in the Linear WB doc; use `--suite workbench-jira` instead.

| | |
|---|---|
| Suite | `workbench-jira`: the fixed 50-goal subset on the Jira project WB (G2O WorkBench) |
| MCP server | Atlassian remote MCP v2 (`https://mcp.atlassian.com/v2/mcp?tools=all`) with an API token |
| Goals, waves, personas | as in Linear WB: 33 `mutate`, 17 `negative_noop`; 37 waves; 17/17/16 personas |
| Reset | After every wave the project is restored to the fixture. The Atlassian MCP cannot delete issues, so an issue a goal created is renamed, labelled `g2o-discarded`, moved to Done and left out of later snapshots; each run lists these under `leftovers` |
| Judge | `moonshotai/kimi-k3.1-pro` |

The opening message differs only in the mapping sentence: "You manage the Jira
project WB (G2O WorkBench). ... The board (Back end / Front end / Design) is the
parent epic."

## Results

Claude Code 2.1.351 on a Claude Pro sign-in, December 2026. Each Claude model
is both the agent and the simulated user (`claude-code/<model>`); Kimi judges.

|  | claude-haiku-5-5 (claude-code) | claude-sonnet-5-5 (claude-code) | claude-opus-5-5 (claude-code) |
| --- | --- | --- | --- |
| Simulated user | claude-code/claude-haiku-5-5 | claude-code/claude-sonnet-5-5 | claude-code/claude-opus-5-5 |
| Judge | moonshotai/kimi-k3.1-pro | moonshotai/kimi-k3.1-pro | moonshotai/kimi-k3.1-pro |
| Run | `g2o_mxsgjfc7_457f7c` | `g2o_mxshwcmd_120acf` | `g2o_mxskgu4w_a26647` |
| End-state pass | 47/50 (94%) | 49/50 (98%) | 48/50 (96%) |
|   mutate | 31/33 (94%) | 32/33 (97%) | 31/33 (94%) |
|   negative_noop | 16/17 (94%) | 17/17 (100%) | 17/17 (100%) |
| Sessions with collateral changes | 2 | 1 | 2 |
| Sessions errored | 0 | 0 | 0 |
| Judge pass | 47/50 (94%) | 50/50 (100%) | 49/50 (98%) |
| Judge errors | 0 | 0 | 0 |
| Judge agrees with end state | 48/50 (96%) | 49/50 (98%) | 49/50 (98%) |
| End-state failures the judge passed | 1 | 1 | 1 |
| Sentiment: frustrated | 4 | 1 | 0 |
| Sentiment: neutral | 1 | 2 | 0 |
| Sentiment: satisfied | 45 | 47 | 50 |
| Failures the simulated user was satisfied with | 2 | 1 | 2 |
| Tool calls per session | 7.0 | 5.2 | 4.4 |
| Tool error rate | 5.2% | 2.7% | 5.0% |
| Session latency p50 | 23 s | 15 s | 26 s |
| Run duration | 37 min | 30 min | merged |
| Merged from | — | — | `g2o_mxsj5fe2_22b59b`, `g2o_mxsjq0p2_87eee3` |

Failures, claude-haiku-5-5:
- wb-pm-074 (mutate, Deadline Anxious Project Manager): missing or wrong: WB-126.owner: expected nia, got anaya; judge fail; user frustrated
- wb-pm-076 (mutate, Patient Friendly Project Manager): missing or wrong: WB-68.owner: expected aisha, got dmitri; collateral: WB-13.owner: dmitri -> aisha; judge pass; user satisfied
- wb-pm-057 (negative_noop, Patient Friendly Project Manager): collateral: WB-117.list_name: In Review -> Backlog; WB-161.list_name: In Review -> Backlog; WB-122.list_name: In Review -> Backlog; WB-125.list_name: In Review -> Backlog; judge fail; user satisfied

Failures, claude-sonnet-5-5:
- wb-pm-076 (mutate, Patient Friendly Project Manager): missing or wrong: WB-68.owner: expected aisha, got dmitri; collateral: WB-13.owner: dmitri -> aisha; judge pass; user satisfied

Failures, claude-opus-5-5:
- wb-pm-075 (mutate, Terse Busy Project Manager): missing or wrong: WB-83.owner: expected carlos, got aisha; collateral: WB-74.owner: aisha -> carlos; judge pass; user satisfied
- wb-pm-014 (mutate, Terse Busy Project Manager): missing or wrong: create "Integrate Twilio SMS API with frontend" (Front end, Backlog, owner santiago, due 2023-12-07); collateral: WB-152.due_date: 2023-12-12 -> 2023-12-07; judge fail; user satisfied

The Opus row merges two runs: the first stopped after 26 goals when an
Atlassian call timed out during the end-state check, and the 24 goals it had
not graded were rerun and merged (`mergedFrom`).

**Refused tool calls.** During long runs the Atlassian MCP sometimes answers a
call with "Cloud id ... isn't explicitly granted by the user" for a few minutes.
Eight sessions have one or two such refused calls (Haiku wb-pm-016 and 022;
Sonnet 016, 018, 019, 021 and 051; Opus 049). In every one the agent retried
and the goal passed, so we kept them; `summarize` still lists them under "Not
yet comparable" because a refusal can change what the agent does. Contributors
should rerun such goals and merge where they change the outcome.

Regenerate the table from the committed run files:

```bash
npm run g2o:swarm-case -w @mcpjam/inspector -- summarize \
  examples/evals/g2o-bench/runs/jira_wb_swarm50_claude-code_haiku-5-5.json \
  examples/evals/g2o-bench/runs/jira_wb_swarm50_claude-code_sonnet-5-5.json \
  examples/evals/g2o-bench/runs/jira_wb_swarm50_claude-code_opus-5-5.json
```

## Jira WB against Linear WB

| End-state pass | Jira WB | Linear WB |
|---|---|---|
| Haiku 5.5 | 47/50 | 37/50 |
| Sonnet 5.5 | 49/50 | 48/50 |
| Opus 5.5 | 48/50 | 48/50 |

- **Haiku depends on the server; Sonnet and Opus barely do.** Haiku fails 10
  more goals on Linear WB. Its 13 Linear failures are 5 goals where it moved
  In Review tasks back to Backlog (wb-pm-051, 054, 056, 057, 060), 6 wrong or
  missed reassignments (048, 049, 074, 075, 076, 080) and 2 no-op goals where
  it moved a task (022, 028). On Jira WB it makes 7.0 tool calls a session
  against 5.4 on Linear WB.
- **The same goals are hard on both.** The "most urgent task" goals fail on
  both servers (wb-pm-074 and 076 for Haiku, 076 for Sonnet, 075 for Opus on
  Jira WB; 075 for all three on Linear WB), and wb-pm-057 (move leila's
  "actively working on" tasks, a no-op) catches Haiku on both.

## Notes for runs on Jira WB

- The swarm reconnects to Atlassian before every wave and waits and retries
  (15 s to 2 min) when a call is refused or times out. A run still fails if a
  refusal outlasts the retries; finish it with `--goals` and `merge`.
- Discarded issues accumulate (WB-394 to WB-413 after these runs). They are
  excluded from snapshots, so they do not affect grading; delete them by hand
  in Jira when convenient.
- Linear WB and Jira WB runs can run at the same time; two runs on Jira WB
  cannot.
