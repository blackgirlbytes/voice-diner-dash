"""Summarize saved results without contacting providers."""

import json
import math
from collections import Counter
from statistics import median

from benchmark import cases
from run_eval import HERE, normalize

suite = {c["id"]: c for c in cases()}


def read(name):
    file = HERE / (name + ".jsonl")
    if file.exists():
        return [json.loads(line) for line in file.read_text().splitlines()]
    return []


def timings(values):
    return f"{median(values):.1f} / {sorted(values)[math.ceil(len(values) * 0.95) - 1]:.1f} ms"


def report(name):
    rows = read(name)
    if not rows:
        return
    assert len({r["id"] for r in rows}) == len(rows)
    print(f"\n## {name}\n")
    print(
        f"Exact ordered actions {sum(r['ok'] for r in rows)}/{len(rows)}. Unhandled {sum(r['deferred'] for r in rows)}."
    )
    calls = [r for r in rows if r["called"]]
    if calls:
        print(
            f"\nModel route {sum(r['ok'] for r in calls)}/{len(calls)} correct. Median / p95 {timings([r['ms'] for r in calls])}."
        )
    if name.startswith("jev"):
        tokens = sum(r["usage"]["usage"]["input_tokens"] for r in calls)
        rate = 0.042 if name == "jev" else 0.021
        cost = tokens * rate / 1e6
        print(
            f"\n{tokens} input tokens. Estimated inference cost ${cost:.5f} or ${cost * 1000 / len(rows):.3f} per 1,000 commands at this mix. [TypeSafe pricing](https://help.typesafe.ai/articles/5187202169-how-much-does-jev-cost) as of Dec 18, 2026. Jev 1.16 introductory pricing ends Dec 31 UTC."
        )
    if name.startswith("clef"):
        if name.endswith("-count"):
            print(
                "\nExploratory rerun on the same cases with an extra question limiting the number of actions. No held-out validation."
            )
            name = name.removesuffix("-count")
        tokens = sum(r["usage"]["usage"]["input_tokens"] for r in calls)
        rate = 0.038 if name == "clef-flash" else 0.24
        cost = tokens * rate / 1e6
        print(
            f"\n{tokens} input tokens. Estimated list cost ${cost:.5f} or ${cost * 1000 / len(rows):.3f} per 1,000 commands at this mix before allowances. [Cloudflare pricing](https://developers.cloudflare.com/workers-ai/models/{name}/)"
        )
    if calls:
        first = 0
        single = 0
        for r in calls:
            state = suite[r["id"]]["state"]
            if len(r["expect"][0]) == 1:
                single += 1
                first += normalize(r["got"][:1], state) == normalize(
                    r["expect"][0], state
                )
        print(
            f"\nFirst action correct on {first}/{single} single-action model requests, ignoring extra steps for this diagnostic."
        )
        duplicates = 0
        for r in calls:
            if r["ok"]:
                continue
            state = suite[r["id"]]["state"]
            got = normalize(r["got"], state)
            compact = [v for i, v in enumerate(got) if not i or v != got[i - 1]]
            if any(compact == normalize(answer, state) for answer in r["expect"]):
                duplicates += 1
        print(
            f"\n{duplicates} model misses differed only by adjacent duplicate actions after normalization. Diagnostic only. No duplicates removed from scoring."
        )
    if name == "astra":
        totals = Counter()
        for r in calls:
            u = r["usage"]
            totals.update(
                input=u["prompt_tokens"],
                output=u["completion_tokens"],
                cached=u["prompt_tokens_details"]["cached_tokens"],
                writes=u["prompt_tokens_details"].get("cache_write_tokens", 0),
            )
        cost = (
            8 * totals["input"]
            - 7.6 * totals["cached"]
            + 2 * totals["writes"]
            + 40 * totals["output"]
        ) / 1e6
        print(
            f"\nTokens {dict(totals)}. Estimated inference cost ${cost:.4f} or ${cost * 1000 / len(rows):.2f} per 1,000 commands at this mix."
        )
    print("\n| Category | Correct | Total |\n|---|---:|---:|")
    for tag in sorted(set(r["tag"] for r in rows)):
        group = [r for r in rows if r["tag"] == tag]
        print(f"| {tag} | {sum(r['ok'] for r in group)} | {len(group)} |")
    guest = []
    table = []
    for r in rows:
        c = suite[r["id"]]
        assert r["said"] == c["said"] and r["expect"] == c["expect"]
        actual = normalize(r["got"], c["state"])
        for i, (action, t, g) in enumerate(normalize(c["expect"][0], c["state"])):
            do, num, id_ = actual[i] if i < len(actual) else (None, None, None)
            if t:
                table.append(do == action and num == t)
            if g:
                guest.append(do == action and id_ == g)
    print(
        f"\nCorrect action and table {sum(table)}/{len(table)}. Correct action and guest for seating or redirect {sum(guest)}/{len(guest)}. Scored per expected step at the same position."
    )
    print("\nMismatches excluding unhandled commands\n")
    for r in rows:
        if not r["ok"] and not r["deferred"]:
            print(
                f"- {r['id']} ({'model' if r['called'] else 'shortcut'}) “{r['said']}” returned `{r['got']}`, expected `{r['expect'][0]}`."
            )


print("# Bite Blitz command benchmark\n")
print(
    "100 scripted transcripts, one pass per backend. All routes share the game shortcuts. The timer covers Waiter setup through the mocked socket response. Model route times include network and interpretation. Exact match scores requested actions before browser validation. No-action answers count only if interpreted. Synthetic cases overrepresent tricky commands.\n"
)
print(
    "Astra estimates use [standard pricing](https://developers.openai.com/api/docs/models/gpt-6.3-astra) at $8/M input, $0.40/M cached, $10/M cache writes, $40/M output. Excludes speech services, customer generation, and separate smoke tests. Missing backends have no results."
)
print(
    "\n## Transcript comparison\n\n| Backend | Exact matches | Model calls correct | Median / p95 per model call |\n|---|---:|---:|---:|"
)
for backend in [
    "astra",
    "jev",
    "jev-1.16",
    "clef-flash",
    "clef-2",
    "clef-flash-count",
    "clef-2-count",
]:
    rows = read(backend)
    calls = [r for r in rows if r["called"]]
    if calls:
        print(
            f"| {backend} | {sum(r['ok'] for r in rows)}/{len(rows)} | {sum(r['ok'] for r in calls)}/{len(calls)} | {timings([r['ms'] for r in calls])} |"
        )
print(
    "\nThe two count variants add a question about how many actions were requested. These reruns are exploratory and use the same test cases. Browser samples use the original adapters. Movement timing alone does not establish that the requested actions were correct."
)
astra = {r["id"]: r for r in read("astra")}
jev = read("jev-1.16")
if len(astra) == len(jev) == 100:
    fallback = [r for r in jev if r["called"] and not r["got"]]
    combined = [r for r in jev if r not in fallback] + [
        astra[r["id"]] for r in fallback
    ]
    print(
        f"\n## Offline routing simulation\n\nReusing saved answers, sending every empty Jev 1.16 model response to Astra would give {sum(r['ok'] for r in combined)}/100 correct with {len(fallback)} Astra calls. Includes intentional no-ops. This rule was chosen after seeing results and needs held-out validation."
    )
for label, file in [
    ("Astra", "audio"),
    ("Jev 1.16", "audio-jev-1.16"),
    ("Jev 1.14", "audio-jev"),
    ("Clef-flash", "audio-clef-flash"),
    ("Clef 2", "audio-clef-2"),
]:
    audio = read(file)
    if audio:
        print(
            "\n## Browser audio sample for "
            + label
            + "\n\nmacOS synthesized speech, Deepgram Nova-3, 2D game. Times in ms from last voiced sample to final transcript and first player tween update. Includes streamed silence for endpoint detection. No microphone, customer generation or speaker output. Separate from the text suite.\n"
        )
        print(
            "| Spoken command | Route | Transcript | Movement | Requested actions |\n|---|---|---:|---:|---|"
        )
        for r in audio:
            print(
                f"| {r['text']} | {label if 'thinking' in r else 'shortcut'} | {r['final'] - r['end']:.0f} | {round(r['movement'] - r['end']) if 'movement' in r else 'No movement'} | `{r.get('result', [])}` |"
            )
for name in [
    "astra",
    "rules",
    "clef-flash",
    "clef-2",
    "jev",
    "jev-1.16",
    "clef-flash-count",
    "clef-2-count",
]:
    report(name)
