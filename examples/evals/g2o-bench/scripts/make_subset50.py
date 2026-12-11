"""Select the fixed 50-task WorkBench subset from data/workbench/tasks.jsonl.

Rule: drop tasks whose request names a person with no rows in 00000000-00000270
(amir, jinsoo, kofi, luis, olga) or whose reference outcome touches ids
00000271-00000299 (the Linear Free plan held 271 rows), then drop the last
create-task item to reach 50. Writes data/workbench/tasks_50.jsonl.
"""
import json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
SKIP_NAMES = ("amir", "jinsoo", "kofi", "luis", "olga")


def touched(task):
    gt = task["ground_truth"]
    return set(gt["changed"]) | set(gt.get("deleted", []))


def keep(task):
    text = " ".join(task["turns"]).lower()
    if any(re.search(rf"\b{n}\b", text) for n in SKIP_NAMES):
        return False
    return all(int(i) <= 270 for i in touched(task))


def main():
    tasks = [json.loads(l) for l in open(ROOT / "data/workbench/tasks.jsonl")]
    kept = [t for t in tasks if keep(t)]
    creates = [t for t in kept if t["ground_truth"]["created"]]
    while len(kept) > 50 and creates:
        kept.remove(creates.pop())
    with open(ROOT / "data/workbench/tasks_50.jsonl", "w") as f:
        for t in kept:
            f.write(json.dumps(t) + "\n")
    print(len(kept), "tasks")


if __name__ == "__main__":
    main()
