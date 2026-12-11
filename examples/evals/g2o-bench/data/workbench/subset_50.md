# WorkBench-PM 50-task subset

Selection rule (fixed, not hand-picked): keep every task whose request does not name
amir, jinsoo, kofi, luis, olga and whose reference outcome does not touch WorkBench IDs
00000271-00000299 (rows the Linear Free plan could not hold), then drop the last
create-task item (wb-pm-020) to reach 50.

Per template: {'wb-pm-t01': 6, 'wb-pm-t02': 7, 'wb-pm-t03': 7, 'wb-pm-t04': 6, 'wb-pm-t05': 7, 'wb-pm-t06': 9, 'wb-pm-t07': 3, 'wb-pm-t08': 5}
No-op tasks (correct answer: change nothing): 17
Create-task tasks (need one free Linear slot; reset deletes the created issue): 7
