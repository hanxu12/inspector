# Offline replay of the frozen Gemini 4 traces

Run `node examples/evals/g2o-bench/results/2026-12-17-agy-gemini4-medium/replay.mjs` from the repo root with Node 24 to reproduce [the report](replay-report.json). Run the adjacent replay.test.mjs with node --test.

| Model | Recorded | Excluding agent errors | Exact title replay | Also allow invitation email |
| --- | --- | --- | --- | --- |
| gemini-4-carbon | 6/11 (54.5%) | 6/10 (60.0%) | 6/10 (60.0%) | 6/10 (60.0%) |
| gemini-4-hydrogen | 271/486 (55.8%) | 269/459 (58.6%) | 303/459 (66.0%) | 312/459 (68.0%) |
| gemini-4-neon | 261/445 (58.7%) | 233/336 (69.3%) | 238/336 (70.8%) | 243/336 (72.3%) |

Hydrogen's first result on Hugging Face task litsearch-577 explicitly lists the expected alternate title under the ranked heading. Including it gives 20/49 (40.8%). Gmail forwards are unchanged because the saved results omit the delivered body and recipient needed to verify them after subject normalization.

The original statePass stays intact. The replay credits previously missed single-paper LitSearch answers with an exact normalized title in a sequentially numbered top five. This is a conservative recovery pass, not a semantic judge. Other failures remain unchanged. The final column separately models allowing a single updated invitation after a successful Calendar update with no other recorded discrepancy or non-calendar write. The original tasks require no extra changes, so this scenario needs policy approval.

The report lists changed trials, timeout and unsupported-confirmation retry candidates, and unattempted core IDs relative to Hydrogen. Exa has counts only. Retry candidates are diagnostic, not a launch file. Resolve the relevant blocker before retrying. Confirmation failures remain in the eligible denominator. The calendarOnly subset overlaps workbench-comm. No Sheets or database states were reconstructed. Coverage differs across models, so avoid ranking them.
