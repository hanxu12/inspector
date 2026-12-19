# Fix 1 reruns (#146 / #159): turn timeouts on arXiv, Hugging Face and Paddle

Antigravity Gemini 4 Hydrogen and Neon, medium thought level. Items 1-13 of the #159 rerun queue. Item 14 (Neon, workbench-linear, trial 1) is not included.

| Item | Model | Suite | Trial | Scored | Passed | Still timed out | Run IDs |
|---|---|---|---|---|---|---|---|
| 1 | gemini-4-hydrogen | litsearch-arxiv | 1 | 7 | 2 | 0 | g2o_mxtkwp3n_543667 |
| 2 | gemini-4-hydrogen | litsearch-arxiv | 2 | 7 | 5 | 0 | g2o_mxtw6uxm_46654b, g2o_mxty1alx_b11514 |
| 3 | gemini-4-hydrogen | litsearch-arxiv | 3 | 6 | 3 | 0 | g2o_mxtxomax_71ae8c, g2o_mxty8nm7_f4c2b9 |
| 4 | gemini-4-hydrogen | litsearch-huggingface | 1 | 11 | 2 | 0 | g2o_mxtn42rf_8ed2f8 |
| 5 | gemini-4-hydrogen | litsearch-huggingface | 3 | 1 | 0 | 0 | g2o_mxtpe6ho_ab7ab1 |
| 6 | gemini-4-neon | litsearch-arxiv | 1 | 36 | 26 | 0 | g2o_mxtkwpia_502826 |
| 7 | gemini-4-neon | litsearch-arxiv | 2 | 21 | 9 | 0 | g2o_mxtrm848_110eb5, g2o_mxtyag85_b0da89 |
| 8 | gemini-4-neon | litsearch-arxiv | 3 | 48 | 7 | 0 | g2o_mxtrx8mg_014c21, g2o_mxtzjky2_2b70ea |
| 9 | gemini-4-neon | litsearch-huggingface | 1 | 8 | 3 | 0 | g2o_mxtphf57_282e2e |
| 10 | gemini-4-neon | litsearch-huggingface | 2 | 8 | 1 | 0 | g2o_mxtrrwiw_157591 |
| 11 | gemini-4-neon | litsearch-huggingface | 3 | 11 | 0 | 0 | g2o_mxtwecvd_1eda0a |
| 12 | gemini-4-neon | workbench-finance-paddle | 1 | 17 | 14 | 0 | g2o_mxtzm1o5_502a52 |
| 13 | gemini-4-neon | workbench-finance-paddle | 3 | 1 | 0 | 0 | g2o_mxu02v18_d2d3a7 |

| Model | Suite | Scored | Passed | Pass rate | Median latency (s) |
|---|---|---|---|---|---|
| gemini-4-hydrogen | litsearch-arxiv | 20 | 10 | 50.0% | 56 |
| gemini-4-hydrogen | litsearch-huggingface | 12 | 2 | 16.7% | 74 |
| gemini-4-neon | litsearch-arxiv | 105 | 42 | 40.0% | 86 |
| gemini-4-neon | litsearch-huggingface | 27 | 4 | 14.8% | 216 |
| gemini-4-neon | workbench-finance-paddle | 18 | 14 | 77.8% | 56 |

`fix1-rows.jsonl` has one row per goal per run, produced by `carbon-triage.jq` `row()`. `final: true` marks the scored row for each goal; a clean row replaces an earlier setup-labelled one.
