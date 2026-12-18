# Google Sheets trial 1: reported as excluded, not rerun

Trial 1 of Google Sheets came from #130 and ran on the harness from before the #129 grading fix. It failed mostly for setup reasons, so it can be set aside without a rerun. `sheets-trial1.jsonl` classifies all 160 trial-1 trials (80 per model). The classes come from #130's traces and the recovery audit's read-back check, and the counts were recounted from the traces.

| Class | What it is | Hydrogen | Neon |
|---|---|---:|---:|
| `pass` | Graded pass | 51 | 40 |
| `confirmation` | Delete blocked: "This action requires user confirmation, which this client does not support". Setup failure | 15 | 16 |
| `timeout` | Hit the 180 s turn limit. Setup failure. 1 Hydrogen and 8 Neon trials had already made the correct change | 5 | 16 |
| `create_confirmed_by_readback` | Create graded as missing, but the server's read-back shows the correct new row. Grading bug fixed in #129 the day after | 4 | 6 |
| `create_not_made` | Create never done; the model said the customer already exists. Model failure | 4 | 1 |
| `other_wrong` / `collateral` | Wrong field value, or an unexpected extra change. Model failure | 1 | 1 |

Only 5 Hydrogen and 2 Neon trial-1 failures are the model's own.

## Two ways to score it without a rerun

| | Hydrogen Sheets | Neon Sheets | Hydrogen overall | Neon overall |
|---|---:|---:|---:|---:|
| #146 with the LitSearch regrade | 208/240 · 86.7% | 198/240 · 82.5% | 1,071/1,372 · 78.1% | 832/1,178 · 70.6% |
| **A. Leave out trial 1** | 157/160 · 98.1% | 158/160 · 98.8% | 1,020/1,292 · 78.9% | 792/1,098 · 72.1% |
| B. Leave out the setup failures, credit the read-back creates | 212/220 · 96.4% | 204/208 · 98.1% | 1,075/1,352 · 79.5% | 838/1,146 · 73.1% |
| Rerun estimate (earlier plan) | 98.3% | 98.8% | | |

- **Report A.** It drops a whole trial that ran on a different harness, which cannot favour good results, and the Sheets cell is shown as 160 scored trials, the way the Exa cells already are.
- **B is a cross-check.** It leaves out the setup failures as #146 left out Exa rate-limit errors, and credits a create when the server's own read-back after the write shows the expected row. Collateral changes cannot be checked from the trace, so B is not the headline. It lands at the same 96–98%.
- **GPT comparison.** GPT-6.3 Astra has 240 Sheets trials, so Gemini's cell is 160 until trial 1 is rerun.
