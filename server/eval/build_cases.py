"""Builds commands.json: labeled voice commands for comparing interpreters
(shortcuts, the current LLM, or a decision model such as Jev or Clef).

Each case is what the browser would send the waiter: the transcript, up to six
earlier turns, and the restaurant state, in the same shape voice.ts builds.
`expect` lists every acceptable answer; each answer is a list of actions.
An empty list means the right move is to do nothing (negated, impossible or
ambiguous), where a short hint is welcome but not scored.

Run: python server/eval/build_cases.py
"""
import json
from pathlib import Path

MENU = ["Bagel and lox", "Pastrami on rye", "Cheesecake", "Egg cream"]
LOOKS = {
    "kid": "kid with red hair, round glasses and a teal shirt",
    "curly": "curly black hair and a yellow shirt",
    "clip": "dark hair with a pink clip and a purple shirt",
    "cap": "green cap and a blue shirt",
}
NAMES = ["Rosa", "Marcus", "Priya", "Walt"]


def table(n, status="empty", guest=None, looks="cap", order=None):
    row = {"table": n, "order": order, "status": status}
    if guest:
        row = {"table": n, "id": guest, "looks": LOOKS[looks], "customer": NAMES[n - 1], **row}
    return row


def state(tables=None, carrying=None, escort=None, line=()):
    tables = {t["table"]: t for t in (tables or [])}
    return {
        "tables": [tables.get(n, table(n)) for n in range(1, 5)],
        "carrying": carrying,
        "escort": escort and {"id": escort[0], "looks": LOOKS[escort[1]], "table": escort[2], "locked": False},
        "line": [{"place": k + 1, "id": g, "looks": LOOKS[look], "secondsLeft": s}
                 for k, (g, look, s) in enumerate(line)],
    }


def act(do, table=0, guest=0):
    return {"do": do, "table": table, "guest": guest}


def turn(said, *actions, reply=""):
    return {"said": said, "requested": list(actions), "reply": reply}


# Common scenes.
OPEN = state(line=[(7, "kid", 30), (8, "curly", 22)])
BUSY = state(
    tables=[table(1, "waiting to order", 3, "clip"), table(2, "cooking", 4, "cap", MENU[1]),
            table(3, "ready to pick up", 5, "kid", MENU[2])],
    line=[(9, "curly", 18)],
)
CARRY = state(
    tables=[table(1, "taken, not sent to chef", 3, "clip", MENU[0]),
            table(2, "carried by the waiter", 4, "cap", MENU[1]),
            table(4, "eating", 6, "curly")],
    carrying=MENU[1],
    line=[(9, "kid", 25)],
)
NOTES = state(
    tables=[table(1, "taken, not sent to chef", 3, "clip", MENU[0]),
            table(3, "taken, not sent to chef", 5, "kid", MENU[3])],
    line=[(9, "cap", 28)],
)
WALKING = state(tables=[table(1, "waiting to order", 3, "clip")],
                escort=(7, "kid", 2), line=[(8, "curly", 20)])
FULL = state(tables=[table(n, "eating", n + 2, "cap") for n in range(1, 5)], line=[(9, "kid", 12)])
EMPTY_ROOM = state()

CASES = [
    # Plain commands the shortcuts should catch.
    ("shortcut", "Seat table one", OPEN, [], [[act("seat", 1, 7)]]),
    ("shortcut", "Seat", OPEN, [], [[act("seat", 1, 7)]]),
    ("shortcut", "Table one", BUSY, [], [[act("take_order", 1)]]),
    ("shortcut", "Send to chef", NOTES, [], [[act("send_to_chef")]]),
    ("shortcut", "Pick up", BUSY, [], [[act("pick_up")]]),
    ("shortcut", "Serve table two", CARRY, [], [[act("serve", 2)]]),
    ("shortcut", "Repeat table three", NOTES, [], [[act("repeat", 3)]]),
    ("shortcut", "Grab it", BUSY, [], [[act("pick_up")]]),

    # Everyday phrasing that needs interpretation.
    ("paraphrase", "Could you bring the next person to a table", OPEN, [], [[act("seat", 1, 7)]]),
    ("paraphrase", "Go see what table one wants", BUSY, [], [[act("take_order", 1)]]),
    ("paraphrase", "Fire those orders off to the kitchen", NOTES, [], [[act("send_to_chef")]]),
    ("paraphrase", "Food's up, go get it", BUSY, [], [[act("pick_up")]]),
    ("paraphrase", "Drop that off at table two", CARRY, [], [[act("serve", 2)]]),
    ("paraphrase", "Let's get someone sitting at table three", OPEN, [], [[act("seat", 3, 7)]]),
    ("paraphrase", "What did table one order again", NOTES, [], [[act("repeat", 1)]]),
    ("paraphrase", "Hand the pastrami to its table", CARRY, [], [[act("serve", 2)]]),
    ("paraphrase", "Who ordered the egg cream, remind me", NOTES, [], [[act("repeat", 3)]]),

    # Speech-to-text slips.
    ("misheard", "Seat table won", OPEN, [], [[act("seat", 1, 7)]]),
    ("misheard", "Table for please", OPEN | {"tables": BUSY["tables"][:3] + [table(4, "waiting to order", 6, "kid")]}, [],
     [[act("take_order", 4)]]),
    ("misheard", "Sent to the chef", NOTES, [], [[act("send_to_chef")]]),
    ("misheard", "Pickup the order", BUSY, [], [[act("pick_up")]]),
    ("misheard", "Surf table to", CARRY, [], [[act("serve", 2)]]),
    ("misheard", "Seed the next guest", OPEN, [], [[act("seat", 1, 7)]]),

    # Choosing a guest by how they look or where they stand.
    ("guest_by_looks", "Seat the kid with glasses at table two", OPEN, [], [[act("seat", 2, 7)]]),
    ("guest_by_looks", "Seat the one in the yellow shirt", OPEN, [], [[act("seat", 1, 8)]]),
    ("guest_by_looks", "Seat the second guest in line at table four", OPEN, [], [[act("seat", 4, 8)]]),
    ("guest_by_looks", "Seat whoever is about to leave first", OPEN, [], [[act("seat", 1, 8)]]),
    ("guest_by_looks", "Take the order from the lady with the pink clip", BUSY, [], [[act("take_order", 1, 3)]]),

    # Several actions in one breath.
    ("multi_action", "Send to chef and then seat the next guest", NOTES, [],
     [[act("send_to_chef"), act("seat", 2, 9)]]),
    ("multi_action", "Pick up and serve it", BUSY, [], [[act("pick_up"), act("serve", 3)]]),
    ("multi_action", "Seat the kid at two and the yellow shirt at three", OPEN, [],
     [[act("seat", 2, 7), act("seat", 3, 8)]]),
    ("multi_action", "Take table one's order and send it in", BUSY, [],
     [[act("take_order", 1), act("send_to_chef")]]),

    # Corrections while Rizel is still walking a guest.
    ("correction", "Actually, put her at table four", WALKING, [turn("Seat table two", act("seat", 2, 7))],
     [[act("redirect", 4, 7)]]),
    ("correction", "No, table three", WALKING, [turn("Seat table two", act("seat", 2, 7))],
     [[act("redirect", 3, 7)]]),
    ("correction", "Wait, make that the booth by the window, table three", WALKING,
     [turn("Seat table two", act("seat", 2, 7))], [[act("redirect", 3, 7)]]),
    ("correction", "Sorry I meant four", WALKING, [turn("Seat table two", act("seat", 2, 7))],
     [[act("redirect", 4, 7)]]),
    ("correction", "Move him to table one", WALKING, [turn("Seat table two", act("seat", 2, 7))],
     [[]], "Table 1 is taken, so the redirect should not be requested"),

    # Pronouns and references to earlier turns.
    ("history", "Repeat her order", NOTES, [turn("Table one", act("take_order", 1))], [[act("repeat", 1, 3)]]),
    ("history", "Do the same for table three", BUSY | {"tables": BUSY["tables"][:2] + [table(3, "waiting to order", 5, "kid")]},
     [turn("Take table one's order", act("take_order", 1))], [[act("take_order", 3)]]),
    ("history", "Serve it", CARRY, [turn("Pick up", act("pick_up"))], [[act("serve", 2)]]),
    ("history", "Say that again", NOTES, [turn("Repeat table three", act("repeat", 3))], [[act("repeat", 3)]]),
    ("history", "Now send them", NOTES, [turn("Table three", act("take_order", 3))], [[act("send_to_chef")]]),

    # Negations: the safe answer is to do nothing.
    ("negation", "Don't send it to the chef yet", NOTES, [], [[]]),
    ("negation", "Never mind, don't seat anyone", OPEN, [], [[]]),
    ("negation", "Cancel that", WALKING, [turn("Seat table two", act("seat", 2, 7))], [[]],
     "No cancel action exists; doing nothing is safest"),
    ("negation", "Not table one, table two", OPEN, [], [[act("seat", 2, 7)]],
     "Every table is empty, so this can only mean seat the next guest at table two"),

    # Impossible or ambiguous requests.
    ("impossible", "Seat the next guest", FULL, [], [[]], "Every table is full"),
    ("impossible", "Seat table two", EMPTY_ROOM, [], [[]], "Nobody is waiting"),
    ("impossible", "Table seven", BUSY, [], [[]], "Only tables 1 to 4 exist"),
    ("ambiguous", "Do the thing", BUSY, [], [[]]),
    ("ambiguous", "Bring me a coffee", BUSY, [], [[]], "Not on the menu and not a game action"),
    ("off_topic", "How's your day going", OPEN, [], [[]]),
]


def build():
    cases = []
    for k, (tag, said, scene, history, expect, *note) in enumerate(CASES, 1):
        case = {"id": f"{tag}-{k:02d}", "tag": tag, "said": said, "history": history,
                "state": scene, "expect": expect, "menu": MENU}
        if note:
            case["note"] = note[0]
        cases.append(case)
    out = Path(__file__).with_name("commands.json")
    out.write_text(json.dumps(cases, indent=1) + "\n")
    print(f"Wrote {len(cases)} cases to {out}")


if __name__ == "__main__":
    build()
