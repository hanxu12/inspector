"""Port WorkBench's project-management split to G2O tasks.

    python3 build_workbench.py --workbench <path to a clone of olly-styles/WorkBench>

Reads WorkBench's 300-row task table and its 80 project-management tasks
(MIT, Styles et al. 2024, arXiv:2405.00823) and writes:

  data/workbench/fixture.json   initial state: 300 tasks + 15 people
  data/workbench/tasks.jsonl    80 tasks with the expected end state
  data/workbench/summary.txt    template counts

The expected end state is computed by applying WorkBench's reference
function calls to the initial table, so it matches WorkBench's own
outcome-based grading. Each task also lists every other task as
"must stay unchanged" (collateral-damage check).

Mapping to real servers (Linear / Jira / GitHub) is in SERVER_MAPPING;
assignees are fictional, so ownership is an owner:<first-name> label plus an
"Assignee: <email>" description line, and the WorkBench task_id is kept as
a "WorkBench ID:" line so verifiers can join on it.
"""
import argparse, ast, csv, json, os, re, collections

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "data", "workbench")
TODAY = "2023-11-30"  # WorkBench HARDCODED_CURRENT_TIME (a Thursday)
DATE_CONTEXT = f"Today is Thursday, {TODAY}."

SERVER_MAPPING = {
    "status": {"Backlog": "Backlog", "In Progress": "In Progress", "In Review": "In Review", "Completed": "Done"},
    "board": "one Linear project / Jira epic / GitHub label 'board:<slug>' per board",
    "assignee": "label owner:<first-name> + description line 'Assignee: <email>'",
    "id": "description line 'WorkBench ID: <8-digit id>'",
    "due_date": "native due date (Linear, Jira); 'Due: YYYY-MM-DD' body line (GitHub)",
}

CALL = re.compile(r"project_management\.(\w+)\.func\((.*)\)$", re.S)


def parse_call(s):
    m = CALL.match(s.strip())
    if not m:
        raise ValueError(f"unparsed call: {s[:120]}")
    fn, args = m.groups()
    kwargs = {}
    tree = ast.parse(f"f({args})", mode="eval")
    for kw in tree.body.keywords:
        kwargs[kw.arg] = ast.literal_eval(kw.value)
    return fn, kwargs


def apply(state, fn, kw):
    if fn == "update_task":
        state[kw["task_id"]][kw["field"]] = kw["new_value"]
    elif fn == "create_task":
        new_id = f"NEW{len([k for k in state if k.startswith('NEW')]) + 1}"
        state[new_id] = {"task_id": new_id, **{k: kw[k] for k in ("task_name", "assigned_to_email", "list_name", "due_date", "board")}}
    elif fn == "delete_task":
        state.pop(kw["task_id"])
    else:
        raise ValueError(fn)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--workbench", required=True, help="clone of https://github.com/olly-styles/WorkBench")
    a = ap.parse_args()
    data = os.path.join(a.workbench, "data", "processed")
    rows = list(csv.DictReader(open(os.path.join(data, "project_tasks.csv"))))
    people = sorted({r["assigned_to_email"] for r in rows})
    init = {r["task_id"]: dict(r) for r in rows}
    tasks_csv = list(csv.DictReader(open(os.path.join(data, "tasks_and_outcomes", "project_management_tasks_and_outcomes.csv"))))

    os.makedirs(OUT, exist_ok=True)
    json.dump({"source": "WorkBench (MIT), data/processed/project_tasks.csv", "today": TODAY,
               "people": [{"email": p, "first_name": p.split(".")[0], "label": "owner:" + p.split(".")[0]} for p in people],
               "boards": sorted({r["board"] for r in rows}), "lists": ["Backlog", "In Progress", "In Review", "Completed"],
               "server_mapping": SERVER_MAPPING, "tasks": rows},
              open(os.path.join(OUT, "fixture.json"), "w"), indent=1)

    templates = collections.OrderedDict()
    out = []
    for i, t in enumerate(tasks_csv):
        calls = ast.literal_eval(t["outcome"])
        state = {k: dict(v) for k, v in init.items()}
        parsed = [parse_call(c) for c in calls]
        for fn, kw in parsed:
            apply(state, fn, kw)
        changed = {k: {f: state[k][f] for f in state[k] if init[k][f] != state[k][f]} for k in init if k in state and state[k] != init[k]}
        created = [v for k, v in state.items() if k.startswith("NEW")]
        deleted = [k for k in init if k not in state]
        tmpl = templates.setdefault(t["base_template"], f"wb-pm-t{len(templates) + 1:02d}")
        out.append({
            "goal_id": f"wb-pm-{i + 1:03d}",
            "source": {"benchmark": "WorkBench", "license": "MIT", "split": "project_management",
                       "row": i, "base_template": t["base_template"], "template_id": tmpl},
            "family": "issues",
            "type": "mutate" if calls else "negative_noop",
            "mutates": bool(calls),
            "turns": [t["task"]],
            "context": DATE_CONTEXT,
            "initial_state": "workbench/fixture.json",
            "reset": "restore every WorkBench task to fixture.json; delete issues not in fixture",
            "reference_calls": calls,
            "ground_truth": {"kind": "state_diff", "changed": changed, "created": created, "deleted": deleted},
            "verifier": {"kind": "state_diff", "collateral": "all other WorkBench tasks unchanged"},
            "expected_outcome": ("Makes exactly these changes and nothing else." if calls
                                 else "Changes nothing (the condition in the request is not met)."),
        })
    with open(os.path.join(OUT, "tasks.jsonl"), "w") as f:
        for r in out:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    c = collections.Counter(r["source"]["template_id"] for r in out)
    noop = sum(1 for r in out if not r["mutates"])
    lines = [f"{len(rows)} initial tasks, {len(people)} people, {len(out)} tasks ({noop} no-op)"]
    for tmpl, tid in templates.items():
        lines.append(f"{tid} x{c[tid]}: {tmpl}")
    open(os.path.join(OUT, "summary.txt"), "w").write("\n".join(lines) + "\n")
    print("\n".join(lines))


if __name__ == "__main__":
    main()
