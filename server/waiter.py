"""The waiter's brain: turns what the player said into game actions, and gives
each customer a personality. Jev 1.16 reads commands the shortcuts miss;
Pipecat's OpenAI service writes customers and stands in when Jev fails."""
import asyncio
import json
import os
import re

from pipecat.frames.frames import TranscriptionFrame
from pipecat.processors.aggregators.llm_context import LLMContext
from pipecat.processors.frame_processor import FrameProcessor
from pipecat.services.openai.llm import OpenAILLMService

from decide import DECISION_DEADLINE

MODEL = os.getenv("BITE_BLITZ_MODEL", "gpt-6.3-astra")
ACTIONS = ["seat", "redirect", "take_order", "send_to_chef", "pick_up", "serve", "repeat", "clear", "drop_dishes"]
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
    if not words or len(words) > 10:
        return None
    if words in (["grab", "it"], ["say", "that"]):
        return [{"do": "pick_up" if words[0] == "grab" else "repeat", "table": 0, "guest": 0}]
    # Corrections, references and negations need the conversation.
    if set(words) & {"actually", "instead", "her", "him", "them", "that", "there", "same",
                     "his", "their", "it", "no", "not", "don", "dont", "never", "stop", "cancel", "except"}:
        return None
    joined = " ".join(words)
    cleanup = busing(words, joined)
    if cleanup is not None:
        return cleanup
    if len(words) > 5:
        return None
    table = None
    seat = re.search(r"\b(seat|sit|seated|host)\b", joined)
    m = re.search(r"\btable (?:number )?(one|won|two|to|too|three|four|for|[1-4])\b", joined)
    if m:
        table = NUMBERS[m.group(1)]
    elif "table" in words and not seat:
        return None
    # "Seat table two" or just "Seat": the front of the line, first free table.
    if seat:
        if (table or not set(words) & (set(NUMBERS) - {"one"})) and set(words) <= SEAT_WORDS | set(NUMBERS):
            return [{"do": "seat", "table": table or 0, "guest": 0}]
        return None
    intents = [
        ("pick_up", r"\b(pick ?up|collect)\b"),
        ("send_to_chef", r"\b(send|chef|kitchen)\b"),
        ("serve", r"\b(serve|deliver)\b"),
        ("repeat", r"\b(repeat|again)\b"),
        ("clear", r"\b(clear|clean|bus|wipe)\b"),
        ("drop_dishes", r"\b(wash|tub|sink|drop)\b"),
    ]
    found = [name for name, pattern in intents if re.search(pattern, joined)]
    if len(found) > 1:
        return None
    if found and set(words) <= set(NUMBERS) | {
        "pick", "up", "pickup", "collect", "send", "chef", "kitchen", "serve", "deliver",
        "repeat", "again", "table", "number", "the", "please", "orders", "order", "food",
        "clear", "clean", "bus", "wipe", "plates", "dishes", "off",
        "wash", "tub", "sink", "drop", "in",
    }:
        return [{"do": found[0], "table": table or 0, "guest": 0}]
    # "Table two" on its own, or with a few filler words.
    if table and set(words) <= {"table", "number", "go", "to", "take", "the", "order", "at", "please"} | set(NUMBERS):
        return [{"do": "take_order", "table": table, "guest": 0}]
    return None


def busing(words, joined):
    """Clearing a table, however it's phrased: "clean up the table from the plates",
    "bus table two", "pick up the plates". "Wash the dishes" means the tub."""
    said = set(words)
    if said & {"seat", "sit", "serve", "deliver", "order", "chef", "kitchen"}:
        return None
    plates = said & {"plate", "plates", "dish", "dishes", "mess"}
    if said & {"wash", "tub", "sink", "drop"}:
        return [{"do": "drop_dishes", "table": 0, "guest": 0}] if plates or len(words) <= 3 else None
    if not (said & {"clean", "clear", "bus", "wipe", "tidy"}
            or (plates and said & {"pick", "take", "grab", "collect", "get", "remove"})):
        return None
    m = re.search(r"\btable (?:number )?(one|won|two|to|too|three|four|for|[1-4])\b", joined)
    return [{"do": "clear", "table": NUMBERS[m.group(1)] if m else 0, "guest": 0}]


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
                    "guest": {"type": "integer", "description": "Stable guest id from state, never line position. 0 for no specific guest."},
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

    def __init__(self, socket, level, llm, decider=None):
        super().__init__()
        self.decider = decider
        self.socket = socket
        self.level = level
        self.menu = [dish[0] for dish in level["menu"]]
        self.llm = llm
        self.state = {}
        self.context = LLMContext()
        self.history = []
        self.customers = []
        self.lock = asyncio.Lock()

    def restore(self, turns):
        if self.history or not isinstance(turns, list):
            return
        self.history = [t for t in turns[-6:] if isinstance(t, dict)
                        and isinstance(t.get("said"), str)
                        and isinstance(t.get("requested"), list)
                        and isinstance(t.get("reply"), str)]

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
            state = self.state
            actions = quick(text)
            escort = state.get("escort")
            correction = re.fullmatch(
                r"(?:actually |no )?(?:(?:put|take|seat|bring|move) (?:her|him|them) (?:at |to )?)?table (\w+)(?: instead)?",
                " ".join(normalize(text)),
            )
            if escort and correction and actions is None and correction[1] in NUMBERS:
                actions = [{"do": "redirect", "guest": escort["id"], "table": NUMBERS[correction[1]]}]
            reply = ""
            if actions is None and (self.decider or self.llm):
                await self.send({"type": "thinking"})
                actions, reply = await self.interpret(text, state)
            if actions is None:
                actions, reply = [], "Say a table number"
            # Include shortcuts too. These are requests, not proof of execution.
            requested = [dict(action) for action in actions[:6]]
            if len(requested) == 1 and requested[0]["do"] == "seat":
                seat = requested[0]
                if not seat["guest"] and state.get("line"):
                    seat["guest"] = state["line"][0]["id"]
                if not seat["table"]:
                    seat["table"] = next((t["table"] for t in state.get("tables", [])
                                          if t["status"] == "empty"), 0)
            self.history.append({"said": text[:240], "requested": requested, "reply": reply})
            self.history = self.history[-6:]
            await self.send({"type": "actions", "heard": text, "actions": actions, "reply": reply,
                             "turn": self.history[-1]})

    async def interpret(self, text, state):
        """Jev first; the LLM only if Jev is missing or fails."""
        if self.decider:
            try:
                steps, hint = await asyncio.wait_for(
                    self.decider.decide(self.rules(), self.messages(), text, state, ACTIONS),
                    timeout=DECISION_DEADLINE,
                )
                if any(not 0 <= a["table"] <= 4 for a in steps):
                    raise ValueError("Invalid table")
                return steps, hint
            except Exception as error:
                print("Decision model error:", type(error).__name__, flush=True)
        if self.llm:
            return await self.ask(text, state)
        return None, ""

    def rules(self):
        return (
            "Interpret only the latest request in this diner game. Prior requests may have failed. "
            "Use history to resolve pronouns and corrections, but current state overrides history. "
            "Never replay old actions or execute a negated command. "
            f"Tables 1-4. Menu: {', '.join(self.menu)}. "
            "seat leads a waiting guest to an empty table. Use table 0 for first free. "
            "Seated guests read the menu, then status becomes ready to order. "
            "Use guest 0 for next in line, otherwise copy the stable id from line based on looks, place or secondsLeft. "
            "redirect changes only the current escort's destination; use their id and the new table. "
            "Never seat another guest as a correction. Seated guests cannot move. "
            "take_order visits a table that is ready to order, send_to_chef sends all notes, "
            "The waiter has two hands; each holds one dish or one table's dirty plates. "
            "pick_up collects ready dishes into free hands, serve delivers one carried dish to its table, "
            "repeat repeats a seated guest's order, clear buses a table guests left, taking plates and tip into a free hand, "
            "drop_dishes empties plates into the wash tub (kitchen trips also do this). "
            "Use their table and id. "
            "Use 0 for irrelevant fields. If ambiguous or impossible, return no actions and a short hint."
        )

    def messages(self):
        """Earlier turns as chat messages, oldest first."""
        messages = []
        for turn in self.history:
            messages.extend([
                {"role": "user", "content": turn["said"]},
                {"role": "assistant", "content": json.dumps({"actions": turn["requested"], "reply": turn["reply"]})},
            ])
        return messages

    async def ask(self, text, state):
        system = self.rules()
        messages = self.messages()
        messages.append({"role": "user", "content": json.dumps({"said": text, "state": state})})
        self.context.set_messages(messages)
        try:
            raw = await self.llm.run_inference(self.context, system_instruction=system, response_schema=ACTION_SCHEMA)
            data = json.loads(raw or "{}")
            actions = [a for a in data.get("actions", []) if a.get("do") in ACTIONS and 0 <= a.get("table", 0) <= 4]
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
