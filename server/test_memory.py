import json
import unittest
from unittest.mock import AsyncMock
from waiter import Waiter, quick


class MemoryTest(unittest.IsolatedAsyncioTestCase):
    async def test_shift(self):
        model = AsyncMock()
        model.run_inference.return_value = json.dumps({"actions": [], "reply": "Which guest?"})
        level = {"menu": [["Bagel"]]}
        waiter = Waiter(AsyncMock(), level, model)
        waiter.state = {"line": [{"id": 17}]}
        await waiter.understand("Seat table two")
        self.assertEqual(waiter.history[0]["requested"][0]["guest"], 17)
        waiter.state = {"escort": {"id": 17, "table": 2}}
        await waiter.understand("Actually, put her at table four")
        self.assertEqual(waiter.history[-1]["requested"], [{"do":"redirect","table":4,"guest":17}])
        model.run_inference.assert_not_called()
        resumed = Waiter(AsyncMock(), level, model)
        resumed.restore(waiter.history)
        waiter = resumed
        waiter.state = {"tables": [{"table":4,"id":17}]}
        await waiter.understand("What was her order?")
        messages = waiter.context.get_messages()
        self.assertEqual(messages[0]["content"], "Seat table two")
        self.assertIn("redirect", messages[3]["content"])
        self.assertEqual(json.loads(messages[-1]["content"])["state"], waiter.state)
        for _ in range(8):
            await waiter.understand("Pick up")
        self.assertEqual(len(waiter.history), 6)
        self.assertEqual(Waiter(AsyncMock(), level, model).history, [])
        self.assertIsNone(quick("Don't send it to chef"))
        self.assertIsNone(quick("Repeat her order"))

if __name__ == "__main__":
    unittest.main()
