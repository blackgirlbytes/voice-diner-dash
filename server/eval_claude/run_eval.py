"""Scores command interpreters on the held-out set (heldout.json).
Independent of server/eval, which is Codex's benchmark.

Every backend runs inside the real Waiter, so shortcuts and the seating
correction regex act first, exactly as in the game. Only the model differs.

  .venv/bin/python server/eval_claude/run_eval.py shortcuts   # free
  .venv/bin/python server/eval_claude/run_eval.py astra       # OPENAI_API_KEY, billable
  .venv/bin/python server/eval_claude/run_eval.py jev-1.16    # TYPESAFE_API_KEY or JEV_API_KEY
  .venv/bin/python server/eval_claude/run_eval.py clef-flash  # CLOUDFLARE_ACCOUNT_ID + CLOUDFLARE_API_TOKEN
  .venv/bin/python server/eval_claude/run_eval.py game        # the game's own setup: Jev, Astra as backup
  .venv/bin/python server/eval_claude/run_eval.py route:jev-1.16
      # decision model first, Astra only when it returns no action

Results go to results/<backend>.json. Answers are compared the way the game
would carry them out: seat with table 0 or guest 0 means the first free table
and the front of the line; a guest id on take_order, serve or repeat only has
to match whoever sits there; send_to_chef and pick_up ignore table and guest.
"""
import argparse
import asyncio
import json
import statistics
import sys
import time
from collections import defaultdict
from pathlib import Path
from unittest.mock import AsyncMock

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE.parent))
sys.path.insert(0, str(HERE))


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


class Counted:
    """Wraps a model so we know whether, and how long, it was called."""

    def __init__(self, inner, name):
        self.inner, self.name = inner, name
        self.calls, self.ms, self.detail = 0, 0.0, {}

    async def run_inference(self, context, system_instruction, response_schema):
        self.calls += 1
        start = time.perf_counter()
        try:
            return await self.inner.run_inference(context, system_instruction=system_instruction, response_schema=response_schema)
        except Exception as exc:
            print(f"\n{self.name} error: {type(exc).__name__}: {str(exc)[:300]}", flush=True)
            raise
        finally:
            self.ms += (time.perf_counter() - start) * 1000
            self.detail = getattr(self.inner, "detail", {})


class CountedDecider:
    """Times the game's own decision client."""

    def __init__(self, inner):
        self.inner, self.calls, self.ms, self.detail = inner, 0, 0.0, {}

    async def decide(self, *args):
        self.calls += 1
        start = time.perf_counter()
        try:
            return await self.inner.decide(*args)
        except Exception as exc:
            self.detail = {"decider_error": f"{type(exc).__name__}: {str(exc)[:200]}"}
            raise
        finally:
            self.ms += (time.perf_counter() - start) * 1000


class Route:
    """Decision model first; Astra only when the decision model returns no action."""

    def __init__(self, first, fallback):
        self.first, self.fallback, self.detail = first, fallback, {}

    async def run_inference(self, context, system_instruction, response_schema):
        raw = await self.first.run_inference(context, system_instruction=system_instruction, response_schema=response_schema)
        self.detail = {"decision": json.loads(raw)["actions"]}
        if json.loads(raw)["actions"]:
            return raw
        self.detail["fallback"] = True
        return await self.fallback.run_inference(context, system_instruction=system_instruction, response_schema=response_schema)


def make_model(name):
    if name == "shortcuts":
        return None
    if name == "game":
        from decide import decider
        if not decider():
            sys.exit("game needs TYPESAFE_API_KEY or JEV_API_KEY")
        return "game"
    if name == "astra":
        from waiter import brain
        llm = brain()
        if not llm:
            sys.exit("OPENAI_API_KEY is not set")
        return llm
    if name.startswith("route:"):
        return Route(make_model(name[6:]), make_model("astra"))
    from decision import Decision
    return Decision(name)


async def run_case(case, model):
    from waiter import Waiter
    level = {"menu": [[d] for d in case["menu"]], "restaurant": case["restaurant"], "place": case["place"]}
    socket = AsyncMock()
    if model == "game":
        from decide import decider
        from waiter import brain
        jev = CountedDecider(decider())
        fallback = Counted(brain(), "astra")
        waiter = Waiter(socket, level, fallback, jev)
        waiter.restore(case["history"])
        waiter.state = case["state"]
        await waiter.understand(case["said"])
        sent = [json.loads(c.args[0]) for c in socket.send.call_args_list]
        result = next(m for m in sent if m["type"] == "actions")
        return {
            "actions": result["actions"], "reply": result["reply"],
            "deferred": not result["actions"] and result["reply"] == "Say a table number",
            "model_called": bool(jev.calls), "model_ms": round(jev.ms + fallback.ms, 1),
            "total_ms": round(jev.ms + fallback.ms, 1),
            "detail": {**jev.detail, "fallback": bool(fallback.calls)},
        }
    counted = model and Counted(model, "model")
    waiter = Waiter(socket, level, counted)
    waiter.restore(case["history"])
    waiter.state = case["state"]
    start = time.perf_counter()
    await waiter.understand(case["said"])
    total = (time.perf_counter() - start) * 1000
    sent = [json.loads(c.args[0]) for c in socket.send.call_args_list]
    result = next(m for m in sent if m["type"] == "actions")
    deferred = not result["actions"] and result["reply"] == "Say a table number"
    return {
        "actions": result["actions"], "reply": result["reply"], "deferred": deferred,
        "model_called": bool(counted and counted.calls), "model_ms": round(counted.ms, 1) if counted else 0,
        "total_ms": round(total, 1), "detail": counted.detail if counted else {},
    }


async def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("backend", help="shortcuts, astra, jev, jev-1.16, clef-flash, clef-2 or route:<decision>")
    parser.add_argument("--only", help="Run only cases whose id contains this")
    parser.add_argument("--limit", type=int, help="Run only the first N cases (smoke test)")
    parser.add_argument("--rescore", action="store_true", help="Score saved answers again after label fixes")
    args = parser.parse_args()
    partial = "" if args.rescore or not (args.only or args.limit) else "-partial"
    out = HERE / "results" / f"{args.backend.replace(':', '_')}{partial}.json"

    cases = json.loads((HERE / "heldout.json").read_text())
    if args.only:
        cases = [c for c in cases if args.only in c["id"]]
    cases = cases[: args.limit]
    saved = {r["id"]: r for r in json.loads(out.read_text())} if args.rescore else {}
    model = None if args.rescore else make_model(args.backend)

    results, by_tag = [], defaultdict(lambda: [0, 0])
    for case in cases:
        try:
            r = saved[case["id"]] if args.rescore else await run_case(case, model)
            r["error"] = None
        except Exception as exc:
            r = {"actions": [], "deferred": False, "model_called": False, "model_ms": 0, "total_ms": 0,
                 "detail": {}, "error": f"{type(exc).__name__}: {exc}"}
        r["ok"] = not r["deferred"] and not r["error"] and correct(r["actions"], case)
        results.append({"id": case["id"], "tag": case["tag"], "said": case["said"],
                        "expect": case["expect"], **r})
        by_tag[case["tag"]][0] += r["ok"]
        by_tag[case["tag"]][1] += 1
        print("." if r["ok"] else "x", end="", flush=True)

    called = [r for r in results if r["model_called"]]
    print(f"\n\n{args.backend}: {sum(r['ok'] for r in results)}/{len(results)} correct; "
          f"model called on {len(called)}, right on {sum(r['ok'] for r in called)}")
    print(f"\n{'tag':<16}{'correct':>9}")
    for tag, (ok, total) in by_tag.items():
        print(f"{tag:<16}{f'{ok}/{total}':>9}")
    if called:
        ms = sorted(r["model_ms"] for r in called)
        print(f"\nModel latency: median {statistics.median(ms):.0f} ms, "
              f"p95 {ms[max(0, round(len(ms) * 0.95) - 1)]:.0f} ms")
    fallbacks = sum(1 for r in called if r["detail"].get("fallback"))
    if args.backend.startswith("route:") or args.backend == "game":
        print(f"Fell back to Astra on {fallbacks} of {len(called)} model calls")
    for r in results:
        if not r["ok"]:
            print(f"  {r['id']}: \"{r['said']}\" -> {r['error'] or r['actions']}, expected {r['expect']}")
    out.parent.mkdir(exist_ok=True)
    out.write_text(json.dumps(results, indent=1) + "\n")


if __name__ == "__main__":
    asyncio.run(main())
