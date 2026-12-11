"""Index MCPMark's Notion and GitHub tasks as G2O tasks (no copying of verifiers).

    python3 build_mcpmark.py --mcpmark <path to a clone of eval-sys/mcpmark>

MCPMark (Apache-2.0, arXiv:2509.24002) runs on real Notion and GitHub.
Each task has description.md, meta.json and verify.py; verify.py reads the
final state through the service API. We keep MCPMark's own verifier and its
initial-state templates (Notion public pages, GitHub repo snapshots from its
CDN), and only record where they live so a runner can reset -> run in MCPJam
-> call verify.py.

Writes data/mcpmark/tasks.jsonl and data/mcpmark/summary.txt.
"""
import argparse, glob, json, os, collections

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "data", "mcpmark")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--mcpmark", required=True, help="clone of https://github.com/eval-sys/mcpmark")
    ap.add_argument("--services", default="notion,github")
    a = ap.parse_args()
    os.makedirs(OUT, exist_ok=True)
    out = []
    for svc in a.services.split(","):
        for meta_path in sorted(glob.glob(os.path.join(a.mcpmark, "tasks", svc, "*", "*", "*", "meta.json"))):
            d = os.path.dirname(meta_path)
            level, state, task = os.path.relpath(d, os.path.join(a.mcpmark, "tasks", svc)).split(os.sep)
            meta = json.load(open(meta_path))
            desc = open(os.path.join(d, "description.md")).read().strip()
            md = meta.get("meta_data") or {}
            out.append({
                "goal_id": f"mcpmark-{svc}-{level}-{state}-{task}",
                "source": {"benchmark": "MCPMark", "license": "Apache-2.0", "service": svc, "level": level,
                           "initial_state": state, "task_id": task, "difficulty": meta.get("difficulty"),
                           "tags": meta.get("tags", []), "author": meta.get("author"),
                           "repo_path": os.path.relpath(d, a.mcpmark)},
                "family": {"notion": "docs", "github": "repo"}.get(svc, svc),
                "type": "mutate",
                "mutates": True,
                "turns": [desc],
                "initial_state": {"type": md.get("stateType"), "url": md.get("stateUrl"),
                                  "original": md.get("stateOriginalUrl"), "name": state},
                "reset": "MCPMark state manager: duplicate the template into the eval hub (Notion) or recreate the repo from the CDN snapshot (GitHub)",
                "verifier": {"kind": "external_script", "path": os.path.join(os.path.relpath(d, a.mcpmark), "verify.py")},
                "expected_outcome": "The final service state passes MCPMark's verify.py for this task.",
            })
    with open(os.path.join(OUT, "tasks.jsonl"), "w") as f:
        for r in out:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    c = collections.Counter((r["source"]["service"], r["source"]["level"]) for r in out)
    states = collections.Counter((r["source"]["service"], r["source"]["initial_state"]) for r in out)
    lines = [f"{len(out)} tasks"] + [f"{k[0]}/{k[1]}: {v}" for k, v in sorted(c.items())]
    lines += ["initial states:"] + [f"  {k[0]}/{k[1]}: {v} tasks" for k, v in sorted(states.items())]
    open(os.path.join(OUT, "summary.txt"), "w").write("\n".join(lines) + "\n")
    print("\n".join(lines))


if __name__ == "__main__":
    main()
