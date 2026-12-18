"""Scores a command interpreter against commands.json.

  .venv/bin/python server/eval/run_eval.py                  # shortcuts only, free
  .venv/bin/python server/eval/run_eval.py --backend llm    # shortcuts + current LLM, billable
  .venv/bin/python server/eval/run_eval.py --adapter my.py  # any other interpreter

An adapter file defines `async def interpret(case) -> list[dict]` and gets the
whole case (said, history, state, menu). Use it to try Jev, Clef or anything else.

Answers are compared the way the game would carry them out: seat with table 0
or guest 0 means the first free table and the front of the line, a guest id on
take_order, serve or repeat only has to match whoever sits there, and
send_to_chef and pick_up ignore table and guest.
"""
import argparse
import asyncio
import importlib.util
import json
import statistics
import sys
import time
from collections import defaultdict
from pathlib import Path
from unittest.mock import AsyncMock

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE.parent))


def normalize(actions, state):
    tables = {t["table"]: t for t in state.get("tables", [])}
    free = next((t["table"] for t in state.get("tables", []) if t["status"] == "empty"), 0)
    line = state.get("line") or []
    out = []
    for a in actions:
        do, table, guest = a.get("do"), a.get("table", 0), a.get("guest", 0)
        if do in ("send_to_chef", "pick_up"):
            table = guest = 0
        elif do == "seat":
            table = table or free
            guest = guest or (line[0]["id"] if line else 0)
        elif do in ("take_order", "serve", "repeat"):
            if do == "serve" and not table:
                table = next((n for n, t in tables.items() if t["status"] == "carried by the waiter"), 0)
            if guest and tables.get(table, {}).get("id") == guest:
                guest = 0
        out.append((do, table, guest))
    return out


def correct(actions, case):
    got = normalize(actions, case["state"])
    return any(got == normalize(answer, case["state"]) for answer in case["expect"])


def waiter_backend(llm):
    from waiter import Waiter

    async def interpret(case):
        level = {"menu": [[d] for d in case["menu"]], "restaurant": "New York Deli", "place": "Brooklyn"}
        socket = AsyncMock()
        waiter = Waiter(socket, level, llm)
        waiter.restore(case["history"])
        waiter.state = case["state"]
        await waiter.understand(case["said"])
        sent = [json.loads(c.args[0]) for c in socket.send.call_args_list]
        result = next(m for m in sent if m["type"] == "actions")
        # The game's own fallback when nobody could interpret the words.
        deferred = not result["actions"] and result["reply"] == "Say a table number"
        return result["actions"], deferred, any(m["type"] == "thinking" for m in sent)

    return interpret


def adapter_backend(path):
    spec = importlib.util.spec_from_file_location("adapter", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)

    async def interpret(case):
        return await module.interpret(case), False, True

    return interpret


async def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--backend", choices=["shortcuts", "llm"], default="shortcuts")
    parser.add_argument("--adapter", help="Python file defining async interpret(case)")
    parser.add_argument("--only", help="Run only cases whose id or tag contains this")
    parser.add_argument("--out", help="Write per-case results to this JSON file")
    args = parser.parse_args()

    cases = json.loads((HERE / "commands.json").read_text())
    if args.only:
        cases = [c for c in cases if args.only in c["id"]]
    if args.adapter:
        interpret, name = adapter_backend(args.adapter), Path(args.adapter).stem
    elif args.backend == "llm":
        from waiter import brain
        llm = brain()
        if not llm:
            sys.exit("OPENAI_API_KEY is not set")
        interpret, name = waiter_backend(llm), "shortcuts + LLM"
    else:
        interpret, name = waiter_backend(None), "shortcuts"

    results, by_tag = [], defaultdict(lambda: [0, 0, 0])
    for case in cases:
        start = time.perf_counter()
        try:
            actions, deferred, used_model = await interpret(case)
            error = None
        except Exception as exc:
            actions, deferred, used_model, error = [], False, False, f"{type(exc).__name__}: {exc}"
        ms = (time.perf_counter() - start) * 1000
        ok = not deferred and not error and correct(actions, case)
        results.append({"id": case["id"], "said": case["said"], "ok": ok, "deferred": deferred,
                        "used_model": used_model, "ms": round(ms, 1), "got": actions,
                        "expect": case["expect"], "error": error})
        tally = by_tag[case["tag"]]
        tally[0] += ok
        tally[1] += deferred
        tally[2] += 1

    print(f"\n{name}: {sum(r['ok'] for r in results)}/{len(results)} correct, "
          f"{sum(r['deferred'] for r in results)} not handled\n")
    print(f"{'tag':<16}{'correct':>9}{'not handled':>13}")
    for tag, (ok, deferred, total) in by_tag.items():
        print(f"{tag:<16}{f'{ok}/{total}':>9}{deferred:>13}")
    timed = [r["ms"] for r in results if r["used_model"]]
    if timed:
        p95 = sorted(timed)[max(0, round(len(timed) * 0.95) - 1)]
        print(f"\nModel calls: {len(timed)}, median {statistics.median(timed):.0f} ms, p95 {p95:.0f} ms")
    wrong = [r for r in results if not r["ok"] and not r["deferred"]]
    if wrong:
        print("\nWrong answers:")
        for r in wrong:
            print(f"  {r['id']}: \"{r['said']}\" -> {r['error'] or r['got']}, expected {r['expect']}")
    if args.out:
        Path(args.out).write_text(json.dumps(results, indent=1) + "\n")


if __name__ == "__main__":
    asyncio.run(main())
