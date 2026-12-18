"""Replay the live game, keeping cold and reused connections separate."""

import argparse
import asyncio
import hashlib
import json
import os
from pathlib import Path
from unittest.mock import AsyncMock
from run_eval import HERE, Counted, CountedDecider, normalize
from validation_cases import rows
from decide import decider, pick, MODEL, DECISION_DEADLINE, decode
from waiter import Waiter, ACTIONS, brain


def normalized(actions, state):
    # Advance the queue after each seating, as the browser does.
    local = dict(state, line=list(state["line"]), tables=list(state["tables"]))
    out = []
    for action in actions:
        item = normalize([action], local)[0]
        out.append(item)
        if item[0] == "seat":
            _, t, g = item
            local["line"] = [r for r in local["line"] if r["id"] != g]
            local["tables"] = [
                dict(r, status="seated", id=g) if r["table"] == t else r for r in local["tables"]
            ]
    return out


async def run_case(case, client, llm):
    details = {}

    async def capture(response):
        if response.is_success:
            await response.aread()
            data = response.json()
            answers = data.get("result", data)["answers"]
            details["count"] = pick(answers["count"])
            details["reason"] = pick(answers["reason"])
            details["choices"] = {k: pick(v) for k, v in answers.items()}

    jev = CountedDecider(client)
    backup = Counted(llm, "astra")
    socket = AsyncMock()
    w = Waiter(socket, {"menu": [[d] for d in case["menu"]]}, backup, jev)
    w.state = case["state"]
    w.restore(case["history"])
    hooks = client.client.event_hooks["response"]
    hooks.append(capture)
    try:
        await w.understand(case["said"])
    finally:
        hooks.remove(capture)
    msg = json.loads(socket.send.call_args.args[0])
    got = normalized(msg["actions"], case["state"])
    expected = [normalized(e, case["state"]) for e in case["expect"]]
    ok = got in expected and msg["reply"] != "Say a table number"
    timeout = bool(
        backup.calls and ("decider_error" not in jev.detail or "Timeout" in jev.detail["decider_error"])
    )
    if "count" in details and not backup.calls:
        count = details["count"]
        n = int(count[1:]) if count != "overflow" else 7
        if all(expected):
            details["count_check"] = (
                "under" if n < len(expected[0]) else "over" if n > len(expected[0]) else "equal"
            )
        if n <= 6:
            steps = decode(details["choices"], ACTIONS, n)
            details["partial_rejected"] = bool(steps and len(steps) < n)
            details["discarded_correct"] = (
                details["partial_rejected"] and normalized(steps, case["state"]) in expected
            )
    return dict(
        id=case["id"],
        said=case["said"],
        expected=case["expect"],
        actions=msg["actions"],
        reply=msg["reply"],
        ok=ok,
        model_called=bool(jev.calls),
        jev_ms=round(jev.ms, 2),
        fallback=bool(backup.calls),
        timeout=timeout,
        fallback_ms=round(backup.ms, 2),
        **details,
    )


async def main(path):
    llm = brain()
    if not llm or not (os.getenv("TYPESAFE_API_KEY") or os.getenv("JEV_API_KEY")):
        raise SystemExit("Both Jev and Astra credentials required")
    suites = {"regression": json.loads((HERE / "heldout.json").read_text()), "validation": rows}
    with path.open("x") as out:
        for name, cases in suites.items():
            digest = hashlib.sha256(json.dumps(cases, sort_keys=True).encode()).hexdigest()
            for mode in ("warm", "cold"):
                client = None
                used = False
                try:
                    for case in cases:
                        if client is None:
                            used = False
                            client = decider()
                        r = await run_case(case, client, llm)
                        r.update(
                            suite=name,
                            suite_sha256=digest,
                            mode=mode,
                            model=MODEL,
                            deadline=DECISION_DEADLINE,
                            connection=("warm" if used else "cold") if r["model_called"] else "shortcut",
                        )
                        print(json.dumps(r), file=out, flush=True)
                        used |= r["model_called"]
                        if mode == "cold":
                            await client.client.aclose()
                            client = None
                    print(name, mode, "complete", flush=True)
                finally:
                    if client:
                        await client.client.aclose()


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("output", type=Path)
    asyncio.run(main(p.parse_args().output))
