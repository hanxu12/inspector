# Gemini 4 Hydrogen and Neon: rerun status (Dec 19)

Cells show scored/planned trials and pass rates, as in the GPT tables. Each rerun replaces its #146 trial. Trials that were not rerun keep their #146 record. No regrade is applied.

- **Fix 1:** turn-timeout reruns, finished items only: Hydrogen items 1–5, Neon items 6, 7, 9, 10, 11 and 14 ([rerun-fix1-item14](rerun-fix1-item14/)). Neon items 8, 12 and 13 were still running and are not counted.
- **Fix 2:** Sheets trial 1, from #172.
- **Fix 3:** Exa rate-limit and service-error reruns, from #168 ([rerun-fix3](rerun-fix3/)).
- **Table 3:** a projection. Calendar and PostgreSQL are estimates until their reruns run, and Neon's arXiv and Paddle depend on the Fix 1 items still running.

**Table 1. Original (#146 as published)**

| Subset | MCP server | GPT-6.3 Astra | Gemini 4 Hydrogen | Gemini 4 Neon |
|---|---|---:|---:|---:|
| **Overall** | **All servers** | **1,401/1,458 · 87.1%** | **1,372/1,458 · 77.6%** | **1,178/1,458 · 69.7%** |
| LitSearch | arXiv | 174/180 · 75.9% | 180/180 · 56.7% | 180/180 · 29.4% |
| LitSearch | Hugging Face | 179/180 · 53.1% | 180/180 · 28.3% | 180/180 · 41.1% |
| WorkBench Issues | Linear WB | 145/150 · 89.0% | 149/150 · 91.3% | 143/150 · 87.4% |
| WorkBench Issues | Jira | 128/129 · 94.5% | 129/129 · 87.6% | 128/129 · 85.2% |
| WorkBench CRM | Google Sheets | 240/240 · 99.6% | 240/240 · 86.7% | 240/240 · 82.5% |
| WorkBench CRM | Paddle | 210/210 · 97.1% | 210/210 · 96.7% | 210/210 · 90.5% |
| WorkBench Calendar | Google Calendar | 27/27 · 100.0% | 27/27 · 66.7% | 27/27 · 74.1% |
| SimpleQA | Exa | 142/180 · 97.2% | 135/180 · 99.3% | 22/180 · 100.0% |
| FRAMES | Exa | 115/120 · 85.2% | 80/120 · 88.8% | 6/120 · 83.3% |
| MCPMark PostgreSQL | Neon | 41/42 · 90.2% | 42/42 · 69.0% | 42/42 · 59.5% |

**Table 2. Current (after Fixes 1, 2 and 3, merged)**

| Subset | MCP server | GPT-6.3 Astra | Gemini 4 Hydrogen | Gemini 4 Neon |
|---|---|---:|---:|---:|
| **Overall** | **All servers** | **1,401/1,458 · 87.1%** | **1,458/1,458 · 80.9%** | **1,458/1,458 · 80.0%** |
| LitSearch | arXiv | 174/180 · 75.9% | 180/180 · 62.2% | 180/180 · 48.9% |
| LitSearch | Hugging Face | 179/180 · 53.1% | 180/180 · 29.4% | 180/180 · 43.3% |
| WorkBench Issues | Linear WB | 145/150 · 89.0% | 150/150 · 91.3% | 150/150 · 90.0% |
| WorkBench Issues | Jira | 128/129 · 94.5% | 129/129 · 87.6% | 129/129 · 85.3% |
| WorkBench CRM | Google Sheets | 240/240 · 99.6% | 240/240 · 96.7% | 240/240 · 98.3% |
| WorkBench CRM | Paddle | 210/210 · 97.1% | 210/210 · 96.7% | 210/210 · 90.5% |
| WorkBench Calendar | Google Calendar | 27/27 · 100.0% | 27/27 · 66.7% | 27/27 · 74.1% |
| SimpleQA | Exa | 142/180 · 97.2% | 180/180 · 98.3% | 180/180 · 97.8% |
| FRAMES | Exa | 115/120 · 85.2% | 120/120 · 88.3% | 120/120 · 90.0% |
| MCPMark PostgreSQL | Neon | 41/42 · 90.2% | 42/42 · 69.0% | 42/42 · 59.5% |

**Table 3. Expected after all remaining fixes**

| Subset | MCP server | GPT-6.3 Astra | Gemini 4 Hydrogen | Gemini 4 Neon |
|---|---|---:|---:|---:|
| **Overall** | **All servers** | **1,401/1,458 · 87.1%** | **1,458/1,458 · 82.3%** | **1,458/1,458 · 83.7%** |
| LitSearch | arXiv | 174/180 · 75.9% | 180/180 · 62.2% | 180/180 · 56.1% |
| LitSearch | Hugging Face | 179/180 · 53.1% | 180/180 · 29.4% | 180/180 · 43.3% |
| WorkBench Issues | Linear WB | 145/150 · 89.0% | 150/150 · 91.3% | 150/150 · 90.0% |
| WorkBench Issues | Jira | 128/129 · 94.5% | 129/129 · 91.5% | 129/129 · 90.7% |
| WorkBench CRM | Google Sheets | 240/240 · 99.6% | 240/240 · 96.7% | 240/240 · 98.3% |
| WorkBench CRM | Paddle | 210/210 · 97.1% | 210/210 · 96.7% | 210/210 · 98.6% |
| WorkBench Calendar | Google Calendar | 27/27 · 100.0% | 27/27 · 96.3% | 27/27 · 96.3% |
| SimpleQA | Exa | 142/180 · 97.2% | 180/180 · 98.3% | 180/180 · 97.8% |
| FRAMES | Exa | 115/120 · 85.2% | 120/120 · 88.3% | 120/120 · 90.0% |
| MCPMark PostgreSQL | Neon | 41/42 · 90.2% | 42/42 · 85.7% | 42/42 · 85.7% |

