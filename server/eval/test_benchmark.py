import json
import os
import unittest
from unittest.mock import patch

import httpx
from benchmark import cases
from decision import Decision
from run_eval import correct, waiter_backend


class BenchmarkTests(unittest.IsolatedAsyncioTestCase):
    def test_cases(self):
        suite = cases()
        self.assertEqual(len({r["id"] for r in suite}), 100)
        for case in suite:
            self.assertTrue(correct(case["expect"][0], case))

    async def test_decisions(self):
        case = next(c for c in cases() if c["id"] == "multi_action-31")

        def respond(request):
            body = json.loads(request.content)
            self.assertNotIn("expect", body["state"])
            self.assertEqual(body["state"]["said"], case["said"])
            answers = {}
            for i, (action, table, guest) in enumerate(
                [("seat", 2, 7), ("seat", 3, 8), ("stop", 0, 0)], 1
            ):
                for field, value in [
                    ("action", action),
                    ("table", f"t{table}"),
                    ("guest", f"g{guest}"),
                ]:
                    key = field + str(i)
                    self.assertIn(value, body["questions"][key]["criteria"])
                    answers[key] = {"choice": value}
            if "count" in body["questions"]:
                answers["count"] = {"choice": "n2"}
                answers["action3"] = {"choice": "seat"}
            result = {"answers": answers}
            return httpx.Response(
                200,
                json=result if body["model"].startswith("jev") else {"result": result},
            )

        with patch.dict(
            os.environ,
            CLOUDFLARE_ACCOUNT_ID="test",
            CLOUDFLARE_API_TOKEN="test",
            TYPESAFE_API_KEY="test",
        ):
            for model in (
                "clef-2",
                "clef-flash",
                "jev",
                "clef-flash-count",
                "clef-2-count",
            ):
                client = Decision(model, {})
                await client.client.aclose()
                async with httpx.AsyncClient(
                    transport=httpx.MockTransport(respond)
                ) as mock:
                    client.client = mock
                    actions, deferred, called = await waiter_backend(client)(case)
                    self.assertTrue(called and not deferred and correct(actions, case))
