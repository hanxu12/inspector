"""Build dataset v1 from standard benchmarks only: WorkBench-PM and MCPMark.

    python3 build_index.py

Inputs:  data/workbench/tasks.jsonl, data/mcpmark/tasks.jsonl
Outputs: data/dataset_v1/goals.jsonl   one row per goal, common fields
         data/dataset_v1/tasks.jsonl   one row per goal x server
         data/dataset_v1/summary.md
"""
import json, os, collections

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..")
OUT = os.path.join(ROOT, "data", "dataset_v1")
SERVERS = {"workbench:issues": ["linear_wb", "jira", "github"]}
COMMON = ["goal_id", "source", "family", "type", "mutates", "turns", "context", "initial_state", "reset",
          "ground_truth", "verifier", "expected_outcome"]


def load(p):
    return [json.loads(l) for l in open(p)]


def main():
    os.makedirs(OUT, exist_ok=True)
    goals = []
    goals += load(os.path.join(ROOT, "data", "workbench", "tasks_50.jsonl"))  # 50-task subset, see subset_50.md
    goals += load(os.path.join(ROOT, "data", "mcpmark", "tasks.jsonl"))
    tasks = []
    for g in goals:
        b = g["source"]["benchmark"]
        if b == "MCPMark":
            servers = [g["source"]["service"]]
        else:
            servers = SERVERS["workbench:" + g["family"]]
        for s in servers:
            tasks.append({"task_id": f"{g['goal_id']}@{s}", "goal_id": g["goal_id"], "server": s,
                          "benchmark": b, "mutates": g["mutates"]})
    with open(os.path.join(OUT, "goals.jsonl"), "w") as f:
        for g in goals:
            f.write(json.dumps({k: g.get(k) for k in COMMON}, ensure_ascii=False) + "\n")
    with open(os.path.join(OUT, "tasks.jsonl"), "w") as f:
        for t in tasks:
            f.write(json.dumps(t) + "\n")
    gc = collections.Counter(g["source"]["benchmark"] for g in goals)
    tc = collections.Counter((t["benchmark"], t["server"]) for t in tasks)
    md = ["# G2O dataset v1", "", f"{len(goals)} goals, {len(tasks)} goal x server tasks.", "",
          "| Source | Goals | Mutates state | Servers | Tasks |", "|---|---|---|---|---|"]
    for b in gc:
        srv = sorted({t["server"] for t in tasks if t["benchmark"] == b})
        mut = sum(1 for g in goals if g["source"]["benchmark"] == b and g["mutates"])
        md.append(f"| {b} | {gc[b]} | {mut} | {', '.join(srv)} | {sum(v for k, v in tc.items() if k[0] == b)} |")
    md += ["", "Per server:", ""] + [f"- {k[0]} @ {k[1]}: {v}" for k, v in sorted(tc.items())]
    open(os.path.join(OUT, "summary.md"), "w").write("\n".join(md) + "\n")
    print("\n".join(md))


if __name__ == "__main__":
    main()
