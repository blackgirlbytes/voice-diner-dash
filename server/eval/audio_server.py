"""Isolated voice server for the browser benchmark."""

import asyncio
import sys
from run_eval import HERE
import voice
from decision import Decision


async def skip(self):
    pass


if __name__ == "__main__":
    voice.Waiter.meet_customers = skip
    if sys.argv[1:] != ["game"]:
        voice.decider = lambda: None
    if len(sys.argv) > 1 and sys.argv[1] != "game":
        assert sys.argv[1] in ("jev", "jev-1.16", "clef-flash", "clef-2")
        voice.brain = lambda: Decision(sys.argv[1], {})
    asyncio.run(voice.main())
