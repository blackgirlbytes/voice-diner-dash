"""Jev 1.16, TypeSafe AI's decision model, reads voice commands the shortcuts miss.

Each request selects ordered steps, a count and a reason for an empty result.
"""

import os

import httpx

URL = os.getenv("TYPESAFE_BASE_URL", "https://api.typesafe.ai") + "/v1/systemone"
MODEL = os.getenv("BITE_BLITZ_DECIDER", "jev-1.16.0")
DECISION_DEADLINE = 0.5
STEPS = 6
TOO_LONG = "Please split that into groups of six steps or fewer."
HINTS = {
    "cancel": "Okay, skipping that.",
    "ambiguous": "Which guest or table did you mean?",
    "impossible": "That isn't possible right now. Check the tables and kitchen.",
    "unsupported": "Try seating a guest, taking an order, serving food, clearing a table or dropping dishes.",
    "missing": "I need more detail. Try naming a guest or table.",
    "unclear": "Could you rephrase that?",
}


def decider():
    """One Jev client per session, or None when no key is set."""
    key = os.getenv("TYPESAFE_API_KEY") or os.getenv("JEV_API_KEY")
    return Jev(key.strip()) if key else None


def questions(actions, state):
    choices = {a: a.replace("_", " ") for a in actions}
    choices["none"] = "Nothing more to do: the request is finished, negated, impossible or unclear"
    tables = {"t0": "No table named, or the first free table"} | {f"t{n}": f"Table {n}" for n in range(1, 5)}
    guests = {"g0": "No particular guest, or the next in line"}
    for row in [*state.get("line", []), *state.get("tables", []), state.get("escort") or {}]:
        if row.get("id"):
            guests[f"g{row['id']}"] = f"Guest {row['id']}, {row.get('looks', '')}"
    asked = {
        "count": {
            "type": "choice",
            "instructions": "Count only actions explicitly requested now, including intentional repeats. "
            "Seating includes taking the order as one action. Ignore history and negated steps.",
            "criteria": {f"n{i}": f"{i} actions" for i in range(STEPS + 1)}
            | {"overflow": f"More than {STEPS} actions"},
        },
        "reason": {
            "type": "choice",
            "instructions": "If no action is possible, why? Otherwise choose valid.",
            "criteria": {
                "valid": "Executable command",
                "cancel": "Canceled or negated",
                "ambiguous": "Multiple possible targets",
                "impossible": "Blocked by current game state",
                "unsupported": "Outside game commands",
                "missing": "Missing required details",
                "unclear": "Could not understand",
            },
        },
    }
    for step in range(1, STEPS + 1):
        for field, options in (("action", choices), ("table", tables), ("guest", guests)):
            if len(options) == 1:
                continue
            default = {"action": "none", "table": "t0", "guest": "g0"}[field]
            asked[f"{field}{step}"] = {
                "type": "choice",
                "criteria": options,
                "instructions": f"Follow the diner rules. Pick the {field} for step {step} of the latest "
                f"request, in the order it should happen. After the last step, choose {default}.",
            }
    return asked


def pick(answer):
    if isinstance(answer, str):
        return answer
    if isinstance(answer.get("choice"), str):
        return answer["choice"]
    probs = answer.get("probabilities") or {}
    if not probs:
        raise ValueError("Unrecognized answer")
    return max(probs, key=probs.get)


def decode(answers, actions, count):
    steps = []
    for step in range(1, count + 1):
        do = pick(answers[f"action{step}"])
        if do == "none":
            break
        if do not in actions:
            raise ValueError(f"Unknown action {do}")
        steps.append(
            {
                "do": do,
                "table": int(pick(answers[f"table{step}"])[1:]),
                "guest": int(pick(answers.get(f"guest{step}", "g0"))[1:]),
            }
        )
    return tidy(steps)


def tidy(steps):
    """A repeated untargeted seat consumes the next guest and free table each time."""
    out = []
    for step in steps:
        last = out[-1] if out else None
        if last == step:
            fixed_seat = step["do"] == "seat" and (step["guest"] or step["table"])
            if fixed_seat:
                continue
        if last and last["do"] == "seat" and step["do"] == "take_order":
            if step["table"] and step["table"] == last["table"]:
                continue
            if not step["table"] and (not step["guest"] or step["guest"] == last["guest"]):
                continue
        out.append(step)
    return out


def decision(answers, actions):
    size = pick(answers["count"])
    if size == "overflow":
        return [], TOO_LONG
    if size not in {f"n{i}" for i in range(STEPS + 1)}:
        raise ValueError("Invalid action count")
    count = int(size[1:])
    steps = decode(answers, actions, count)
    if not steps:
        return [], HINTS.get(pick(answers["reason"]), HINTS["unclear"])
    if len(steps) < count:
        return [], "I missed part of that. Try one step at a time."
    return steps, ""


class Jev:
    def __init__(self, key):
        self.client = httpx.AsyncClient(headers={"Authorization": f"Bearer {key}"}, timeout=DECISION_DEADLINE)

    async def decide(self, rules, history, said, state, actions):
        """Returns ordered steps and a player hint for the latest request. Raises on any failure."""
        rules += (
            " The transcript may contain filler words and speech recognition errors. "
            "Use the live state to resolve similar sounding actions. Sending orders needs no table. "
            "Questions about what a diner ordered mean repeat. "
            "For successive unnamed guests use guest 0 and table 0 for each unless specified. "
            "Return a reason code instead of writing a hint."
        )
        body = {
            "model": MODEL,
            "state": {"rules": rules, "history": history, "said": said, "state": state},
            "questions": questions(actions, state),
        }
        res = await self.client.post(URL, json=body)
        res.raise_for_status()
        data = res.json()
        return decision(data.get("result", data)["answers"], actions)
