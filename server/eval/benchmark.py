"""Run from repo root with .venv/bin/python server/eval/benchmark.py BACKEND."""

import argparse
import asyncio
import json
import random
import time

from build_cases import (
    MENU,
    NOTES,
    act,
    state,
    table,
    turn,
)
from run_eval import HERE, correct, waiter_backend


def cases():
    rows = json.loads((HERE / "commands.json").read_text())

    def add(tag, scene, text, *actions, history=()):
        rows.append(
            dict(
                id=f"{tag}-{len(rows) + 1:03}",
                tag=tag,
                said=text,
                state=scene,
                history=list(history),
                menu=MENU,
                expect=[list(actions)],
            )
        )

    for n, word in enumerate(["one", "two", "three", "four"], 1):
        other = n % 4 + 1
        line = [(24, "cap", 17), (19, "clip", 9), (12, "kid", 23)]
        if n % 2:
            line.reverse()
        queue = state(line=line)
        add(
            "guest_by_looks",
            queue,
            f"Can the green hat get booth {word}?",
            act("seat", n, 24),
        )
        add(
            "guest_by_looks",
            queue,
            f"Put whoever has the least time left at {word}",
            act("seat", n, 19),
        )
        add(
            "multi_action",
            queue,
            f"Put glasses at {word}, then the one in purple at {other}",
            act("seat", n, 12),
            act("seat", other, 19),
        )
        booked = state(
            [
                table(n, "waiting to order", 24, "cap"),
                table(other, "waiting to order", 12, "kid"),
            ]
        )
        add(
            "multi_action",
            booked,
            f"Get the order at {word}, then at {other}, then tell the chef",
            act("take_order", n),
            act("take_order", other),
            act("send_to_chef"),
        )
        add(
            "negation",
            booked,
            f"Skip table {other}, only get the order at table {word}",
            act("take_order", n),
        )
        add("impossible", booked, f"Can you seat the next person at table {word}?")
        add("shortcut", booked, f"Take order table {word}", act("take_order", n))
        add(
            "paraphrase",
            booked,
            f"Find out what booth {word} wants to eat",
            act("take_order", n),
        )
        add(
            "correction",
            state(escort=(12, "kid", other)),
            f"On second thought, switch to booth {word}",
            act("redirect", n, 12),
            history=[turn(f"Seat the kid at {other}", act("seat", other, 12))],
        )
        for target in (n, other):
            add(
                "history",
                NOTES,
                [
                    "Read that one back to me",
                    "What did they ask for again?",
                    "Can you repeat their order?",
                    "Remind me what they wanted",
                ][n - 1],
                act("repeat", 1 if target == n else 3),
                history=[
                    turn(
                        f"Get the order at table {1 if target == n else 3}",
                        act("take_order", 1 if target == n else 3),
                    )
                ],
            )
        add("negation", queue, f"Don’t seat anyone at table {word} yet")
    return rows


async def run(name, limit):
    data = cases()
    random.Random(87).shuffle(data)
    path = HERE / f"{name}.jsonl"
    done = (
        {r["id"] for r in map(json.loads, path.read_text().splitlines())}
        if path.exists()
        else set()
    )
    usage = {}
    llm = None
    if name == "astra":
        from waiter import MODEL, brain

        assert MODEL == "gpt-6.3-astra"
        llm = brain()
        create = llm._client.chat.completions.create

        async def measured(**kwargs):
            res = await create(**kwargs)
            usage.update(res.usage.model_dump(), model=res.model)
            return res

        llm._client.chat.completions.create = measured
    elif name != "rules":
        from decision import Decision

        llm = Decision(name, usage)
    interpret = waiter_backend(llm)

    async def one(c):
        usage.clear()
        start = time.perf_counter()
        actions, deferred, called = await interpret(c)
        ms = round((time.perf_counter() - start) * 1000, 2)
        if called and deferred and not usage:
            raise RuntimeError("Provider failed, stopping. Re-run to resume.")
        r = dict(
            id=c["id"],
            said=c["said"],
            tag=c["tag"],
            ok=not deferred and correct(actions, c),
            ms=ms,
            called=called,
            deferred=deferred,
            got=actions,
            expect=c["expect"],
            usage=usage.copy(),
        )
        with path.open("a") as f:
            print(json.dumps(r), file=f)
        print(c["id"], ms, r["ok"], flush=True)

    for c in [c for c in data if c["id"] not in done][:limit]:
        await one(c)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument(
        "backend",
        choices=[
            "astra",
            "rules",
            "clef-flash",
            "clef-2",
            "jev",
            "jev-1.16",
            "clef-flash-count",
            "clef-2-count",
        ],
    )
    p.add_argument("--limit", type=int, default=100)
    a = p.parse_args()
    asyncio.run(run(a.backend, a.limit))
