"""The waiter's brain: turns what the player said into game actions, and gives
each customer a personality. Pipecat's OpenAI service runs every model call."""
import asyncio
import json
import os
import re

from pipecat.frames.frames import TranscriptionFrame
from pipecat.processors.aggregators.llm_context import LLMContext
from pipecat.processors.frame_processor import FrameProcessor
from pipecat.services.openai.llm import OpenAILLMService

MODEL = os.getenv("BITE_BLITZ_MODEL", "gpt-6.3-astra")
ACTIONS = ["seat", "take_order", "send_to_chef", "pick_up", "serve", "repeat"]
SEAT_WORDS = {"seat", "sit", "seated", "host", "table", "number", "the", "next", "guest", "customer",
              "them", "at", "a", "please", "someone", "one", "in", "line", "first"}
NUMBERS = {"one": 1, "won": 1, "two": 2, "to": 2, "too": 2, "three": 3,
           "four": 4, "for": 4, "1": 1, "2": 2, "3": 3, "4": 4}


def brain():
    """One OpenAI service per session, or None when no key is set."""
    key = os.getenv("OPENAI_API_KEY")
    if not key:
        return None
    return OpenAILLMService(
        api_key=key,
        settings=OpenAILLMService.Settings(model=MODEL, extra={"reasoning_effort": "low"}),
    )


def normalize(text):
    return re.sub(r"[^a-z0-9 ]", " ", text.lower()).split()


def quick(text):
    """Short, plain commands skip the model so they act at once."""
    words = normalize(text)
    if not words or len(words) > 5:
        return None
    joined = " ".join(words)
    table = None
    seat = re.search(r"\b(seat|sit|seated|host)\b", joined)
    m = re.search(r"\btable (?:number )?(one|won|two|to|too|three|four|for|[1-4])\b", joined)
    if m:
        table = NUMBERS[m.group(1)]
    elif "table" in words and not seat:
        return None
    # "Seat table two" or just "Seat": the front of the line, first free table.
    if seat:
        if set(words) <= SEAT_WORDS | set(NUMBERS):
            return [{"do": "seat", "table": table or 0, "guest": 0}]
        return None
    intents = [
        ("pick_up", r"\b(pick ?up|collect|grab it)\b"),
        ("send_to_chef", r"\b(send|chef|kitchen)\b"),
        ("serve", r"\b(serve|deliver)\b"),
        ("repeat", r"\b(repeat|again|say that)\b"),
    ]
    found = [name for name, pattern in intents if re.search(pattern, joined)]
    if len(found) > 1:
        return None
    if found:
        return [{"do": found[0], "table": table or 0, "guest": 0}]
    # "Table two" on its own, or with a few filler words.
    if table and set(words) <= {"table", "number", "go", "to", "take", "the", "order", "at", "please"} | set(NUMBERS):
        return [{"do": "take_order", "table": table, "guest": 0}]
    return None


ACTION_SCHEMA = {
    "type": "object",
    "properties": {
        "actions": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "do": {"type": "string", "enum": ACTIONS},
                    "table": {"type": "integer", "description": "1 to 4, or 0 when no table was named"},
                    "guest": {"type": "integer", "description": "For seat: the guest's place in line, 1 is the front; 0 when not described"},
                },
                "required": ["do", "table", "guest"],
                "additionalProperties": False,
            },
        },
        "reply": {"type": "string", "description": "A short hint when nothing can be done, else empty"},
    },
    "required": ["actions", "reply"],
    "additionalProperties": False,
}

CUSTOMER_SCHEMA = {
    "type": "object",
    "properties": {
        "customers": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "name": {"type": "string"},
                    "personality": {"type": "string"},
                    "lines": {"type": "array", "items": {"type": "string"}},
                },
                "required": ["name", "personality", "lines"],
                "additionalProperties": False,
            },
        }
    },
    "required": ["customers"],
    "additionalProperties": False,
}


class Waiter(FrameProcessor):
    """Sits after speech-to-text. Every final transcript becomes game actions,
    sent to the browser, which only carries them out."""

    def __init__(self, socket, level, llm):
        super().__init__()
        self.socket = socket
        self.level = level
        self.menu = [dish[0] for dish in level["menu"]]
        self.llm = llm
        self.state = {}
        self.customers = []
        self.lock = asyncio.Lock()

    async def send(self, message):
        try:
            await self.socket.send(json.dumps(message))
        except Exception:
            pass

    async def process_frame(self, frame, direction):
        await super().process_frame(frame, direction)
        if isinstance(frame, TranscriptionFrame) and frame.text.strip():
            asyncio.create_task(self.understand(frame.text))
        await self.push_frame(frame, direction)

    async def understand(self, text):
        async with self.lock:
            actions = quick(text)
            reply = ""
            if actions is None and self.llm:
                await self.send({"type": "thinking"})
                actions, reply = await self.ask(text)
            if actions is None:
                actions, reply = [], "Say a table number"
            await self.send({"type": "actions", "heard": text, "actions": actions, "reply": reply})

    async def ask(self, text):
        system = (
            "You run the waiter in a cozy diner game. Turn what the player said into game actions, in order.\n"
            "Actions: seat (show a guest waiting in line to an empty table; Rizel takes their order there), "
            "take_order (walk to a table and hear its order), send_to_chef (hand all taken orders to the chef), "
            "pick_up (collect the next ready dish), serve (bring the carried dish to its table), "
            "repeat (hear a table's order again).\n"
            f"Tables are 1 to 4. Menu: {', '.join(self.menu)}.\n"
            "Use the game state to fill in tables the player implies, such as the table that ordered a dish. "
            "The state lists the guests waiting in line with how they look. When the player describes a guest "
            "(for example 'the kid with glasses' or 'the one in purple'), seat that guest by setting guest to their "
            "place in line. Without a named table, seat at table 0 and the game picks a free one. "
            "Use table 0 when no table applies. If the request makes no sense in the game, return no actions "
            "and a reply of at most 8 words telling the player what they can say."
        )
        context = LLMContext(messages=[{"role": "user", "content": json.dumps({"said": text, "state": self.state})}])
        try:
            raw = await self.llm.run_inference(context, system_instruction=system, response_schema=ACTION_SCHEMA)
            data = json.loads(raw or "{}")
            actions = [a for a in data.get("actions", []) if a.get("do") in ACTIONS and 0 <= a.get("table", 0) <= 4]
            if actions:
                print("Waiter heard:", text, "->", actions, flush=True)
            return actions, str(data.get("reply", ""))[:80]
        except Exception as error:
            print("Waiter model error:", type(error).__name__, flush=True)
            return None, ""

    async def meet_customers(self):
        """Write four customers once per shift, so ordering never waits on the model."""
        if not self.llm:
            return
        system = (
            "You write customers for a friendly diner game played by all ages. Keep everything kind and family friendly. "
            f"The restaurant is the {self.level['restaurant']} in {self.level['place']}. "
            "Invent 4 different customers. Give each a first name and a personality of 2 to 4 words "
            "(for example: in a big hurry, shy, food critic, chatty grandpa, excited kid). "
            "For each customer write exactly one order line per menu item, in menu order. "
            "Each line is under 14 words, sounds like that customer, and names the dish exactly as written. "
            "Vary how lines start: do not open with the dish name, and do not reuse openings."
        )
        context = LLMContext(messages=[{"role": "user", "content": "Menu: " + ", ".join(self.menu)}])
        try:
            raw = await self.llm.run_inference(context, system_instruction=system, response_schema=CUSTOMER_SCHEMA)
            people = json.loads(raw or "{}").get("customers", [])
        except Exception as error:
            print("Customer model error:", type(error).__name__, flush=True)
            return
        good = [
            p for p in people[:4]
            if len(p.get("lines", [])) == len(self.menu)
            and all(dish.lower() in line.lower() for dish, line in zip(self.menu, p["lines"]))
        ]
        if len(good) == 4:
            self.customers = good
            await self.send({"type": "customers", "customers": [
                {"name": p["name"][:20], "personality": p["personality"][:40]} for p in good
            ]})

    def line(self, table, food, fallback):
        if 0 <= table < len(self.customers) and 0 <= food < len(self.menu):
            return self.customers[table]["lines"][food]
        return fallback
