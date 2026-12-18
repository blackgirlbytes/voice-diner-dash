"""Build the comparison offline from the saved traces."""

import json
import math
import statistics
import sys
from pathlib import Path

rows = list(map(json.loads, Path(sys.argv[1]).read_text().splitlines()))
audio = list(map(json.loads, Path(sys.argv[2]).read_text().splitlines()))


def percentile(values, fraction):
    return sorted(values)[math.ceil(len(values) * fraction) - 1]


print("""# Bite Blitz voice validation · 18 December 2026

The regression set has been used to tune the prompt. The new synthetic set was written before running the fixed prompt. Both passes use the same commands. The session pass reuses a Jev client and the fresh pass creates one per command. Each case gets its own supplied history. Scores check the full ordered action list before browser validation. A shortcut can issue an impossible request that the browser subsequently rejects.

| Suite | Pass | Exact | Jev route correct | Timeouts | Astra calls |
|---|---|---:|---:|---:|---:|""")
groups = {}
for suite, n in (("regression", 63), ("validation", 36)):
    for mode in ("warm", "cold"):
        group = [r for r in rows if r["mode"] == mode and r["suite"] == suite]
        assert len(group) == len(set(r["id"] for r in group)) == n
        calls = [r for r in group if r["model_called"]]
        for i, call in enumerate(calls):
            assert call["connection"] == ("cold" if mode == "cold" or i == 0 else "warm")
        assert len({r["suite_sha256"] for r in rows if r["suite"] == suite}) == 1
        groups[suite, mode] = calls
        print(
            f"| {suite} | {'session' if mode == 'warm' else 'fresh'} | {sum(r['ok'] for r in group)}/{n} | {sum(r['ok'] for r in calls)}/{len(calls)} | {sum(r['timeout'] for r in calls)} | {sum(r['fallback'] for r in calls)} |"
        )
print("""
## Jev timing

First calls include connection setup, including the first model call of each session. Times include HTTP and response decoding. Nearest-rank tail percentiles are sensitive to individual requests here. A timeout caps observed latency.

| Connection | Calls | Median ms | p95 ms | p99 ms | Over 500 ms |
|---|---:|---:|---:|---:|---:|""")
for connection in ("cold", "warm"):
    times = [r["jev_ms"] for r in rows if r["connection"] == connection]
    print(
        f"| {connection} | {len(times)} | {statistics.median(times):.1f} | {percentile(times, 0.95):.1f} | {percentile(times, 0.99):.1f} | {sum(t > 500 for t in times)} |"
    )
print("""
## Count diagnostics

Under and over compare predicted counts to the range of accepted lengths for actionable commands only. Partial rejections are nonempty sequences discarded because fewer steps survived decoding than predicted. The last column counts rejected sequences that would have matched an accepted answer.

| Suite | Pass | Actionable | Under | Over | Partial rejections | Correct discarded |
|---|---|---:|---:|---:|---:|---:|""")
for (suite, mode), calls in groups.items():
    counts = [
        (
            7 if r["count"] == "overflow" else int(r["count"][1:]),
            min(map(len, r["expected"])),
            max(map(len, r["expected"])),
        )
        for r in calls
        if "count" in r and all(r["expected"])
    ]
    print(
        f"| {suite} | {mode} | {len(counts)} | {sum(x < lo for x, lo, hi in counts)} | {sum(x > hi for x, lo, hi in counts)} | {sum(bool(r.get('partial_rejected')) for r in calls)} | {sum(bool(r.get('discarded_correct')) for r in calls)} |"
    )
print("""
## Browser timing

Six synthesized macOS utterances streamed to Deepgram through the game server. Times start at the end of the trimmed audio. Movement means the first Phaser player tween update. Each trial starts a fresh voice session. This measures seating only, without a physical microphone or customer dialogue generation.

| Command | Route | Final transcript ms | First movement ms |
|---|---|---:|---:|""")
for r in audio:
    print(
        f"| {r['text']} | {'model' if 'thinking' in r else 'shortcut'} | {r['final'] - r['end']:.0f} | {r['movement'] - r['end']:.0f} |"
    )
print("\n## Misses by command\n")
for key in dict.fromkeys(r["id"] for r in rows if not r["ok"]):
    misses = [r for r in rows if r["id"] == key and not r["ok"]]
    print(f"- {key} ({', '.join(r['mode'] for r in misses)}) “{misses[0]['said']}”")
