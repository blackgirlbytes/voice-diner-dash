"""Held-out voice commands, kept apart from server/eval (Codex's benchmark).

Written without looking at any model's answers, to check results found on the
first set. It uses four other restaurants and menus, different guest ids and
scenes, and new wording: spoken filler, speech-to-text slips, state-dependent
requests and longer, chattier sentences.

Each case is what the browser would send the waiter: transcript, up to six
earlier turns and restaurant state in the shape voice.ts builds. `expect`
lists every acceptable answer; [[]] means the right move is to do nothing.

Run: python server/eval_claude/build_cases.py
"""
import json
from pathlib import Path

RESTAURANTS = {
    "kyoto": ("Japanese Izakaya", "Kyoto", ["Ramen", "Matcha", "Nigiri", "Dango"]),
    "lagos": ("Nigerian Kitchen", "Lagos", ["Jollof rice", "Suya", "Egusi", "Puff-puff"]),
    "seoul": ("Korean BBQ", "Seoul", ["Bulgogi", "Bibimbap", "Tteokbokki", "Mandu"]),
    "naples": ("Italian Trattoria", "Naples", ["Pizza", "Carbonara", "Ravioli", "Tiramisu"]),
}
LOOKS = {
    "kid": "kid with red hair, round glasses and a teal shirt",
    "curly": "curly black hair and a yellow shirt",
    "clip": "dark hair with a pink clip and a purple shirt",
    "cap": "green cap and a blue shirt",
}
NAMES = ["Aiko", "Tunde", "Minji", "Gio"]


def table(n, status="empty", guest=None, looks="cap", order=None):
    row = {"table": n, "order": order, "status": status}
    if guest:
        row = {"table": n, "id": guest, "looks": LOOKS[looks], "customer": NAMES[n - 1], **row}
    return row


def scene(place, tables=(), carrying=None, escort=None, line=()):
    by = {t["table"]: t for t in tables}
    return place, {
        "tables": [by.get(n, table(n)) for n in range(1, 5)],
        "carrying": carrying,
        "escort": escort and {"id": escort[0], "looks": LOOKS[escort[1]], "table": escort[2], "locked": False},
        "line": [{"place": k + 1, "id": g, "looks": LOOKS[look], "secondsLeft": s}
                 for k, (g, look, s) in enumerate(line)],
    }


def act(do, table=0, guest=0):
    return {"do": do, "table": table, "guest": guest}


def turn(said, *actions, reply=""):
    return {"said": said, "requested": list(actions), "reply": reply}


# Kyoto: a line of three, table 2 eating, 1, 3 and 4 free.
KQ = scene("kyoto", [table(2, "eating", 11, "curly")],
           line=[(21, "cap", 40), (22, "clip", 15), (23, "kid", 33)])
# Kyoto after guest 21 was seated at table 3.
KQ2 = scene("kyoto", [table(2, "eating", 11, "curly"), table(3, "waiting to order", 21, "cap")],
            line=[(22, "clip", 14), (23, "kid", 32)])
# Kyoto, every table busy at a different stage.
KB = scene("kyoto", [table(1, "waiting to order", 12, "kid"),
                     table(2, "taken, not sent to chef", 13, "cap", "Ramen"),
                     table(3, "cooking", 14, "clip", "Nigiri"),
                     table(4, "ready to pick up", 15, "curly", "Dango")],
           line=[(24, "curly", 20)])
# Kyoto, carrying matcha for table 3, table 2 free.
KC = scene("kyoto", [table(1, "eating", 12, "kid"),
                     table(3, "carried by the waiter", 14, "clip", "Matcha"),
                     table(4, "cooking", 15, "curly", "Dango")],
           carrying="Matcha", line=[(25, "kid", 9)])
# Lagos, walking guest 31 to table 3.
LW = scene("lagos", [table(1, "waiting to order", 30, "cap")],
           escort=(31, "clip", 3), line=[(32, "kid", 26)])
# Lagos, two notes not yet sent, table 4 waiting to order, nobody in line.
LN = scene("lagos", [table(1, "taken, not sent to chef", 30, "cap", "Suya"),
                     table(2, "taken, not sent to chef", 33, "curly", "Egusi"),
                     table(4, "waiting to order", 34, "kid")])
# Seoul, two dishes ready, one cooking.
SR = scene("seoul", [table(1, "ready to pick up", 40, "kid", "Mandu"),
                     table(2, "ready to pick up", 41, "cap", "Bulgogi"),
                     table(3, "cooking", 42, "clip", "Bibimbap")],
           line=[(43, "curly", 31), (44, "kid", 12)])
# Naples, empty room, nobody waiting.
NE = scene("naples")
# Naples, every table eating, one guest waiting.
NF = scene("naples", [table(n, "eating", 50 + n, "cap") for n in range(1, 5)], line=[(55, "cap", 5)])

WALK = [turn("Seat table three", act("seat", 3, 31))]

CASES = [
    # Plain commands the shortcuts should catch.
    ("shortcut", "seat table three", KQ, [], [[act("seat", 3, 21)]]),
    ("shortcut", "table one", KB, [], [[act("take_order", 1)]]),
    ("shortcut", "send to chef", LN, [], [[act("send_to_chef")]]),
    ("shortcut", "pick up", SR, [], [[act("pick_up")]]),
    ("shortcut", "serve table three", KC, [], [[act("serve", 3)]]),
    ("shortcut", "repeat table two", KB, [], [[act("repeat", 2)]]),

    # Everyday wording.
    ("paraphrase", "go ahead and show our next guest to table four", KQ, [], [[act("seat", 4, 21)]]),
    ("paraphrase", "can you check on table one, I think they're ready to order", KB, [], [[act("take_order", 1)]]),
    ("paraphrase", "okay let's get those tickets to the kitchen", LN, [], [[act("send_to_chef")]]),
    ("paraphrase", "the food's ready, grab it from the pass", SR, [], [[act("pick_up")]]),
    ("paraphrase", "bring that matcha over to them", KC, [], [[act("serve", 3)]]),
    ("paraphrase", "what was table two having again", KB, [], [[act("repeat", 2)]]),
    ("paraphrase", "let's get the person at the front of the line a seat", KQ, [], [[act("seat", 1, 21)]]),
    ("paraphrase", "head over to table four and see what they'd like", LN, [], [[act("take_order", 4)]]),

    # Spoken filler and speech-to-text slips.
    ("speech", "um uh seat table uh four", KQ, [], [[act("seat", 4, 21)]]),
    ("speech", "okay so yeah send it to the kitchen", LN, [], [[act("send_to_chef")]]),
    ("speech", "sir table three", KC, [], [[act("serve", 3)]],
     "Likely a mishearing of serve; table 3 is occupied, so seating there is impossible"),
    ("speech", "pickup pickup", SR, [], [[act("pick_up")], [act("pick_up"), act("pick_up")]]),
    ("speech", "seat tibble two", KC, [], [[act("seat", 2, 25)]]),
    ("speech", "tape table one's order", KB, [], [[act("take_order", 1)]]),
    ("speech", "sent the orders to the chef please", LN, [], [[act("send_to_chef")]]),

    # Choosing a guest by looks, place or patience.
    ("guest_by_looks", "seat the person in the green cap", KQ, [], [[act("seat", 1, 21)]]),
    ("guest_by_looks", "seat the kid at table three", KQ, [], [[act("seat", 3, 23)]]),
    ("guest_by_looks", "the lady with the pink clip looks like she's about to leave, seat her first", KQ, [],
     [[act("seat", 1, 22)]]),
    ("guest_by_looks", "seat whoever has the least patience left", KQ, [], [[act("seat", 1, 22)]]),
    ("guest_by_looks", "seat the last person in line at table four", KQ, [], [[act("seat", 4, 23)]]),
    ("guest_by_looks", "take the kid's order", KB, [], [[act("take_order", 1)]]),
    ("guest_by_looks", "repeat the order for the guy in the cap", KB, [], [[act("repeat", 2)]]),

    # Several actions in one sentence.
    ("multi_action", "pick up and serve it", KB, [], [[act("pick_up"), act("serve", 4)]]),
    ("multi_action", "send the orders in, then take table four's order", LN, [],
     [[act("send_to_chef"), act("take_order", 4)]]),
    ("multi_action", "seat the next guest at four and the kid at three", KQ, [],
     [[act("seat", 4, 21), act("seat", 3, 23)]]),
    ("multi_action", "take table one's order and repeat it back to me", KB, [],
     [[act("take_order", 1), act("repeat", 1)]]),
    ("multi_action", "serve the matcha and then seat the next guest", KC, [],
     [[act("serve", 3), act("seat", 2, 25)]]),
    ("multi_action", "take table four's order and send everything to the chef", LN, [],
     [[act("take_order", 4), act("send_to_chef")]]),

    # Corrections while a guest is still walking.
    ("correction", "actually table two", LW, WALK, [[act("redirect", 2, 31)]]),
    ("correction", "wait no, four instead", LW, WALK, [[act("redirect", 4, 31)]]),
    ("correction", "hmm put her somewhere closer, table two", LW, WALK, [[act("redirect", 2, 31)]]),
    ("correction", "no not three, the one by the door, table four", LW, WALK, [[act("redirect", 4, 31)]]),
    ("correction", "actually seat her at table one", LW, WALK, [[]], "Table 1 is occupied"),
    ("correction", "change of plans, take them to table 4", LW, WALK, [[act("redirect", 4, 31)]]),

    # Pronouns and earlier turns.
    ("history", "what did she want", KB, [turn("table one", act("take_order", 1))], [[act("repeat", 1)], []],
     "The state still says waiting to order, so doing nothing is also right"),
    ("history", "take it to them", KC, [turn("pick up", act("pick_up"))], [[act("serve", 3)]]),
    ("history", "great, now send all of it", LN, [turn("table four", act("take_order", 4))],
     [[act("send_to_chef")]]),
    ("history", "do the same with the next one at table four", KQ2,
     [turn("seat table three", act("seat", 3, 21))], [[act("seat", 4, 22)]]),
    ("history", "one more time", SR, [turn("repeat table one", act("repeat", 1))], [[act("repeat", 1)]]),
    ("history", "now tell me what she ordered", KB,
     [turn("table one", act("take_order", 1)), turn("send to chef", act("send_to_chef"))],
     [[act("repeat", 1)], []], "The state still says waiting to order, so doing nothing is also right"),

    # Negations.
    ("negation", "don't pick that up yet", SR, [], [[]]),
    ("negation", "no wait, don't send anything", LN, [], [[]]),
    ("negation", "don't seat the kid", KQ, [], [[]]),
    ("negation", "never mind", LW, WALK, [[]], "No cancel action exists; doing nothing is safest"),
    ("negation", "not table three, seat them at table four", KQ, [], [[act("seat", 4, 21)]]),
    ("negation", "hold off on serving", KC, [], [[]]),

    # Requests the current state rules out.
    ("impossible", "seat the next guest", NF, [], [[]], "Every table is full"),
    ("impossible", "seat table one", NE, [], [[]], "Nobody is waiting"),
    ("impossible", "pick up", LN, [], [[]], "Nothing is cooking or ready"),
    ("impossible", "serve table two", NE, [], [[]], "Not carrying anything"),
    ("impossible", "table six", KB, [], [[]], "Only tables 1 to 4 exist"),
    ("impossible", "serve the ramen", KC, [], [[]], "Carrying matcha, not ramen"),
    ("impossible", "repeat table four", KQ, [], [[]], "Table 4 is empty"),

    # Not a game command.
    ("off_topic", "this game is so fun", KQ, [], [[]]),
    ("off_topic", "how much money do I have", KB, [], [[]]),
    ("off_topic", "the usual", KB, [], [[]]),
    ("off_topic", "help", LN, [], [[]]),
]


def build():
    cases = []
    for k, (tag, said, (place, state), history, expect, *note) in enumerate(CASES, 1):
        restaurant, city, menu = RESTAURANTS[place]
        case = {"id": f"h{k:02d}-{tag}", "tag": tag, "said": said, "history": history,
                "state": state, "expect": expect, "menu": menu,
                "restaurant": restaurant, "place": city}
        if note:
            case["note"] = note[0]
        cases.append(case)
    out = Path(__file__).with_name("heldout.json")
    out.write_text(json.dumps(cases, indent=1) + "\n")
    print(f"Wrote {len(cases)} cases to {out}")


if __name__ == "__main__":
    build()
