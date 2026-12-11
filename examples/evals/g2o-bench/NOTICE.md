# Third-party data

`data/workbench/` is derived from WorkBench (https://github.com/olly-styles/WorkBench):
the initial project-management table, the query text, and expected end states
computed from its reference function calls.
WorkBench is released under the MIT License, Copyright (c) 2024 Mindsdb.

`data/mcpmark/` indexes tasks from MCPMark (https://github.com/eval-sys/mcpmark):
task text, metadata and paths into the upstream repository.
MCPMark is released under the Apache License 2.0. No upstream verifier code is
copied here; use the upstream `verify.py` files.

Please cite both papers when using this data:

- Styles et al., 2024. WorkBench: a Benchmark Dataset for Agents in a Realistic Workplace Setting. arXiv:2405.00823.
- Wu et al., 2025. MCPMark: A Benchmark for Stress-Testing Realistic and Comprehensive MCP Use. arXiv:2509.24002.
