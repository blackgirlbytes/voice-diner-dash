# Held-out command eval (Claude)

Separate from `server/eval/`, which is Codex's benchmark. Nothing here imports
from or writes to that folder.

63 commands written without looking at any model's answers, to check results
from the first set. It uses four restaurants the first set does not use
(Kyoto, Lagos, Seoul, Naples), different guest ids and scenes, and new
wording: spoken filler, speech-to-text slips, longer sentences and requests
that the current state rules out.

```sh
python server/eval_claude/build_cases.py                      # writes heldout.json
.venv/bin/python server/eval_claude/run_eval.py shortcuts     # free
.venv/bin/python server/eval_claude/run_eval.py astra         # OPENAI_API_KEY, billable
.venv/bin/python server/eval_claude/run_eval.py jev-1.16      # TYPESAFE_API_KEY or JEV_API_KEY
.venv/bin/python server/eval_claude/run_eval.py clef-flash    # CLOUDFLARE_ACCOUNT_ID + CLOUDFLARE_API_TOKEN
.venv/bin/python server/eval_claude/run_eval.py route:jev-1.16  # decision model, Astra when it returns nothing
.venv/bin/python server/eval_claude/run_eval.py astra --rescore # rescore saved answers after a label fix
```

Every backend runs inside the real `Waiter`, so the shortcuts and the seating
correction regex act first, as in the game. Results are saved per backend in
`results/`. Latency is the model call only, measured from this machine.

## Results so far (2026-12-18)

| Backend | Correct | Model called | Model right | Median / p95 ms |
|---|---:|---:|---:|---:|
| shortcuts | 8/63 | 0 | – | – |
| astra | 56/63 | 49 | 48 | 1850 / 2411 |
| jev-1.16 | 56/63 | 49 | 48 | 88 / 113 |
| clef-flash | 14/63 | 49 | 6 | 195 / 376 |
| clef-2 | 23/63 | 49 | 15 | 219 / 740 |
| Jev, Astra when Jev returns nothing (from saved answers) | 56/63 | 49 (13 to Astra) | 48 | – |

Astra's one wrong model answer: "not table three, seat them at table four"
returned nothing. The other six misses come before the model: shortcuts that
ignore state (seating when every table is full or nobody waits, pick up with
nothing cooking, serving with empty hands, repeating an empty table) and the
correction regex redirecting to an occupied table. The browser rejects all of
those with a message, so players see a hint rather than a wrong action.

Two labels (h41, h46) were corrected after the Astra run: table 1 had not
ordered yet, so doing nothing is as right as repeating.

Jev 1.16's one wrong model answer: "go ahead and show our next guest to table
four" seated guest 21 at table 4 and added a take_order there. Seating already
takes the order, so the extra step is likely redundant; not checked in the game.
Its confidence on that step was 0.55, but three correct answers scored 0.52 to
0.63, so a confidence cut-off would not have separated them on this set.

Jev returned nothing on 13 commands, all correctly. Routing those to Astra
changes no score here: 13 extra slow calls for no gain on this set.

Clef-flash and Clef 2 rarely choose "none" after the last step, so they add
extra actions (42 and 31 of their wrong answers). Their first step alone is
nearly as good as the others: right on 27 of 32 single-step commands, against
29 for Astra and 30 for Jev. Asking for the step count as its own question may
fix this; Codex's benchmark is testing that ("-count" variants). This adapter
asks no count question, so these Clef scores describe this question layout,
not Clef at its best.

## The game's setup (`game` backend)

The game now uses Jev 1.16 through `server/decide.py`, with Astra only if Jev
fails. It also drops a step that repeats the one before, and a take_order at
the table just seated, since seating already takes the order.

| Run | Correct | Model right | Fell back to Astra | Median / p95 ms |
|---|---:|---:|---:|---:|
| game, first run | 56/63 | 48/49 | 0 | 153 / 226 |
| game, second run | 56/63 | 48/49 | 0 | 149 / 171 |
| bare Jev adapter, rerun | 54/63 | 46/49 | – | 93 / 130 |

Jev's answers vary between runs on low-confidence cases: "what was table two
having again" was right in the first Jev run and wrong in all eight runs since;
"sir table three" flipped once. The cleanup step fixed both duplicated-step
misses ("show our next guest to table four", "seat the next guest at four and
the kid at three"). The `game` backend opens a new connection per command,
which adds about 60 ms; the game keeps one client per voice session.

## Six-step game validation · December 18

The 63 original examples now serve as regression tests. The [new suite](validation_cases.py) adds 36 synthetic examples labeled before this run. [Results](results/game-validation.md) include both passes and separate browser trials. The new examples are now known, so use new data for future independent validation.

Run from the repository root. The first command uses paid Jev requests and allows Astra fallback. It refuses to overwrite an existing file. The second rebuilds the saved report offline.

```sh
.venv/bin/python server/eval_claude/validate_game.py server/eval_claude/results/new-run.jsonl
.venv/bin/python server/eval_claude/validation_report.py server/eval_claude/results/game-validation.jsonl server/eval/audio-game.jsonl
```

For the browser trials follow the [audio instructions](../eval/README.md) using `game` on both commands. Archive the previous audio JSONL first because the browser script appends. No player recordings are included.

The validation runner calls the production Waiter with a mocked browser socket, independent supplied history and the live decision service. The scorer advances the line and removes occupied tables after each seat. Latency includes a response hook that records selected answers. Cold means first use of a new client, warm means subsequent use, regardless of transport reconnects. The fresh pass creates one client per example. An early reporting bug marked subsequent new clients warm. The saved connection labels were corrected from the run mode and are checked by the report. Timings and answers were unchanged.
