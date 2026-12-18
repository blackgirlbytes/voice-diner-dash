import asyncio
import json
import unittest
from unittest.mock import AsyncMock, patch

from decide import HINTS, STEPS, TOO_LONG, decision, questions, tidy
from waiter import ACTIONS, Waiter

LEVEL = {"menu": [["Ramen"], ["Matcha"]]}
STATE = {"tables": [{"table": 1, "status": "empty"}], "line": [{"id": 21, "looks": "green cap"}]}


def answers(*steps):
    """Fake Jev answers: steps of (action, table, guest), padded with none."""
    out = {"count": f"n{len(steps)}", "reason": "valid"}
    for i in range(1, STEPS + 1):
        do, table, guest = steps[i - 1] if i <= len(steps) else ("none", 0, 0)
        out[f"action{i}"] = {"choice": do, "confidence": 0.9}
        out[f"table{i}"] = {"probabilities": {f"t{table}": 0.8, "t9": 0.2}}
        out[f"guest{i}"] = {"choice": f"g{guest}"}
    return out


class DecideTest(unittest.IsolatedAsyncioTestCase):
    def test_questions_offer_state_guests_and_none(self):
        asked = questions(ACTIONS, STATE)
        self.assertIn("none", asked["action1"]["criteria"])
        self.assertIn("g21", asked["guest3"]["criteria"])
        self.assertEqual(len(asked), 3 * STEPS + 2)

    def test_prompt_defaults_are_real_choices(self):
        for state in (STATE, {"tables": [], "line": []}):
            asked = questions(ACTIONS, state)
            for key, question in asked.items():
                self.assertNotRegex(question["instructions"], r"[{}]", key)
            for step in range(1, STEPS + 1):
                for field, default in (("action", "none"), ("table", "t0"), ("guest", "g0")):
                    if field == "guest" and not state["line"]:
                        self.assertNotIn(f"guest{step}", asked)
                        continue
                    q = asked[f"{field}{step}"]
                    self.assertIn(default, q["criteria"])
                    self.assertIn(f"choose {default}.", q["instructions"])

    def test_decode_stops_at_none_and_reads_probabilities(self):
        steps, _ = decision(answers(("seat", 4, 21)), ACTIONS)
        self.assertEqual(steps, [{"do": "seat", "table": 4, "guest": 21}])
        with self.assertRaises(ValueError):
            decision(answers(("dance", 1, 0)), ACTIONS)

    def test_tidy_drops_redundant_steps(self):
        seat = {"do": "seat", "table": 4, "guest": 21}
        visit = {"do": "take_order", "table": 4, "guest": 0}
        send = {"do": "send_to_chef", "table": 0, "guest": 0}
        self.assertEqual(tidy([seat, visit]), [seat])
        self.assertEqual(tidy([seat, seat, send]), [seat, send])
        other = {"do": "take_order", "table": 1, "guest": 0}
        self.assertEqual(tidy([seat, other]), [seat, other])

    async def test_waiter_uses_jev_first_and_llm_when_it_fails(self):
        llm = AsyncMock()
        llm.run_inference.return_value = json.dumps(
            {"actions": [{"do": "pick_up", "table": 0, "guest": 0}], "reply": ""}
        )
        jev = AsyncMock()
        jev.decide.return_value = ([{"do": "seat", "table": 4, "guest": 21}], "")
        socket = AsyncMock()
        waiter = Waiter(socket, LEVEL, llm, jev)
        waiter.state = STATE
        await waiter.understand("go ahead and show our next guest to table four")
        self.assertEqual(waiter.history[-1]["requested"], [{"do": "seat", "table": 4, "guest": 21}])
        llm.run_inference.assert_not_called()

        jev.decide.side_effect = TimeoutError()
        await waiter.understand("the food's ready, grab it from the pass")
        self.assertEqual(waiter.history[-1]["requested"][0]["do"], "pick_up")
        llm.run_inference.assert_called_once()

    def test_long_request_and_limit(self):
        steps = [
            ("seat", 1, 20),
            ("seat", 2, 21),
            ("seat", 3, 22),
            ("take_order", 4, 23),
            ("send_to_chef", 0, 0),
            ("pick_up", 0, 0),
        ]
        for n in (4, 5, 6):
            result, hint = decision(answers(*steps[:n]), ACTIONS)
            self.assertEqual([(s["do"], s["table"], s["guest"]) for s in result], steps[:n])
            self.assertFalse(hint)
        self.assertEqual(decision({"count": "overflow"}, ACTIONS), ([], TOO_LONG))
        partial = answers(*steps[:3]) | {"count": "n4"}
        self.assertEqual(decision(partial, ACTIONS)[0], [])

    def test_count_distinguishes_repeats_from_padding(self):
        seat = ("seat", 0, 0)
        data = answers(seat, seat)
        self.assertEqual(len(decision(data, ACTIONS)[0]), 2)
        data["count"] = "n1"
        self.assertEqual(len(decision(data, ACTIONS)[0]), 1)

    async def test_empty_decision_feedback_skips_astra(self):
        llm, jev, socket = AsyncMock(), AsyncMock(), AsyncMock()
        waiter = Waiter(socket, LEVEL, llm, jev)
        for reason, hint in HINTS.items():
            jev.decide.return_value = decision(answers() | {"reason": reason}, ACTIONS)
            await waiter.understand("don't pick that up yet")
            message = json.loads(socket.send.call_args.args[0])
            self.assertEqual(message["actions"], [])
            self.assertEqual(message["reply"], hint)
        llm.run_inference.assert_not_called()

    async def test_deadline_cancels_slow_request_before_fallback(self):
        llm, jev = AsyncMock(), AsyncMock()
        llm.run_inference.return_value = '{"actions": [], "reply": "Try again"}'
        cancelled = asyncio.Event()

        async def slow(*args):
            try:
                await asyncio.sleep(10)
            finally:
                cancelled.set()

        jev.decide.side_effect = slow
        waiter = Waiter(AsyncMock(), LEVEL, llm, jev)
        with patch("waiter.DECISION_DEADLINE", 0.02):
            await asyncio.wait_for(waiter.understand("Go get the food from the pass"), 1)
        self.assertTrue(cancelled.is_set())
        llm.run_inference.assert_awaited_once()
        self.assertEqual(len(waiter.history), 1)

    async def test_shortcuts_skip_jev(self):
        jev = AsyncMock()
        waiter = Waiter(AsyncMock(), LEVEL, None, jev)
        waiter.state = STATE
        await waiter.understand("Seat table one")
        jev.decide.assert_not_called()


if __name__ == "__main__":
    unittest.main()
