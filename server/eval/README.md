# Bite Blitz voice command benchmark

Run from the repo root with the existing game environment. The live backends incur provider charges. Results append to one JSONL per backend, skipping completed IDs. Move the old file before starting a fresh run or changing fixtures. Use --limit 1 for a smoke test.

```sh
.venv/bin/python server/eval/benchmark.py rules
.venv/bin/python server/eval/benchmark.py astra
.venv/bin/python server/eval/benchmark.py clef-flash
.venv/bin/python server/eval/benchmark.py clef-2
.venv/bin/python server/eval/benchmark.py jev
.venv/bin/python server/eval/benchmark.py jev-1.16
.venv/bin/python server/eval/report.py > server/eval/results.md
(cd server/eval && ../../.venv/bin/python -m unittest test_benchmark)
```

Astra uses OPENAI_API_KEY. Clef requires CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN for Workers AI. Jev uses TYPESAFE_API_KEY or JEV_API_KEY. Jev 1.14, Jev 1.16, Clef-flash and Clef 2 were tested live. Offline tests supply mock responses. Confirm the provider response schema with one request before the full run.

The shared suite loads the 52 commands in commands.json and adds 48 generated cases including matched follow-ups with different histories. These are controlled variations, not independent user observations. The Waiter gets only the transcript, game state, menu and history. Decision models answer up to three ordered action, guest and table questions in one request, with a stop option. Scores measure requested actions, not successful execution or quality of spoken responses. No model can change errors that bypass it.

For the separate macOS browser test, start the 2D Vite app on port 5173 and the voice server on 8765. The baseline skipped customer generation to isolate command latency. To reproduce that setting, run from the repo root in a separate terminal:

```sh
.venv/bin/python server/eval/audio_server.py
```

For a decision model, append the same backend name (jev, jev-1.16, clef-flash or clef-2) to both the server and browser commands. Restart the benchmark server between runs.

Run `node server/eval/audio.mjs` from the repo root. It uses macOS say, a synthetic mic stream in Chrome and the live voice pipeline. Browser timestamps measure from the end of the trimmed audio stream to the first player tween update, not display scanout. The browser receives the final transcript and action as separate events, sometimes in reverse order for shortcuts. Only six seating commands were sampled. This is a timing check, not a speech accuracy benchmark.

The optional text backends `clef-flash-count` and `clef-2-count` add a question asking how many actions are explicit in the latest request. The decoder truncates the returned list to that length. These exploratory runs use the original suite again, so treat results as in-sample. The audio tests use the original adapters throughout.
