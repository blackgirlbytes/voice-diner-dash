"""Fixed synthetic validation cases. Keep labels frozen after the first live run."""

from build_cases import act, scene, table, turn

menu = ["Poutine", "Tourtière", "Butter tart", "Nanaimo bar"]
line = [(84, "clip", 17), (61, "curly", 6), (97, "kid", 22)]
wait = "waiting to order"
notes = "taken, not sent to chef"
queue = scene("montreal", [table(4, wait, 52, "cap")], line=line)[1]
orders = scene(
    "montreal",
    [
        table(1, notes, 84, "clip", menu[2]),
        table(2, notes, 61, "curly", menu[0]),
        table(3, "ready to pick up", 97, "kid", menu[3]),
        table(4, wait, 52, "cap"),
    ],
)[1]
tray = scene(
    "montreal",
    [table(2, "carried by the waiter", 61, "curly", menu[0]), table(4, wait, 52, "cap")],
    carrying=menu[0],
    line=line[:2],
)[1]
walk = scene("montreal", [table(4, wait, 52, "cap")], escort=(97, "kid", 1), line=line[:2])[1]
past = [turn("Bring the kid to booth one", act("seat", 1, 97))]
a, b, c = act("seat", 1, 84), act("seat", 2, 61), act("seat", 3, 97)
visit, send, grab, serve = act("take_order", 4, 52), act("send_to_chef"), act("pick_up"), act("serve", 2)
rows = []


def add(tag, state, text, *expected, history=()):
    rows.append(
        dict(
            id=f"v{len(rows) + 1:02}-{tag}",
            tag=tag,
            restaurant="Canadian diner",
            place="Montréal",
            menu=menu,
            state=state,
            said=text,
            history=list(history),
            expect=[list(expected)],
        )
    )


add("guest", queue, "Can we get the person in purple settled at one?", a)
add("guest", queue, "Yellow looks impatient. Give them booth two.", b)
add("guest", queue, "Third in line gets the third booth please", c)
add("guest", queue, "Whoever's closest to walking out gets the first table", act("seat", 1, 61))
add("guest", queue, "Would you see what the blue shirt wants?", visit)
add("guest", queue, "Save booth one for later and sit the kid at the second one", act("seat", 2, 97))
add("sequence", queue, "Seat two people in line order at the first two open tables", a, b)
add("sequence", queue, "Give the first person a spot, then do it again for the next one", a, b)
add("sequence", queue, "Seat the three waiting customers in line order, starting at table one", a, b, c)
add(
    "sequence", queue, "Purple at one, yellow at two, glasses at three, then get four's order", a, b, c, visit
)
add(
    "sequence",
    queue,
    "Check what four wants, seat purple at one and yellow at two, then send all tickets",
    visit,
    a,
    b,
    send,
)
add(
    "sequence",
    queue,
    "Seat the first three at one, two and three respectively, check on four's order and send all four tickets",
    a,
    b,
    c,
    visit,
    send,
)
add(
    "sequence",
    orders,
    "Ask four what they'd like, send our tickets, collect the ready dish and serve it to three",
    visit,
    send,
    grab,
    act("serve", 3),
)
add(
    "sequence",
    orders,
    "Read back one, then two, then one again",
    act("repeat", 1),
    act("repeat", 2),
    act("repeat", 1),
)
add("sequence", orders, "Repeat the order at table two twice", act("repeat", 2), act("repeat", 2))
add(
    "sequence",
    tray,
    "Drop off the poutine, take four's order, send it and seat purple at one",
    serve,
    visit,
    send,
    a,
)
add(
    "sequence",
    tray,
    "Serve two, sit the first guest at one and the second at three",
    serve,
    a,
    act("seat", 3, 61),
)
add(
    "sequence",
    orders,
    "Repeat one, repeat two, repeat three, take four's order, send the tickets, then pick up",
    act("repeat", 1),
    act("repeat", 2),
    act("repeat", 3),
    visit,
    send,
    grab,
)
for i in (1, 2):
    prior = [turn(f"Read back table {i}", act("repeat", i))]
    add("history", orders, "I missed that last bit. What were they having?", act("repeat", i), history=prior)
    add(
        "history", orders, "And the other one of the two unsent tickets?", act("repeat", 3 - i), history=prior
    )
add(
    "history",
    walk,
    "I've changed my mind. Same kid but use booth three.",
    act("redirect", 3, 97),
    history=past,
)
add(
    "history",
    walk,
    "Wait, take that guest to number two instead please",
    act("redirect", 2, 97),
    history=past,
)
add("history", tray, "Get that to whoever ordered it", serve, history=[turn("Collect the poutine", grab)])
add("speech", orders, "Um could you run those tickets back to the cook?", send)
add("speech", orders, "There's a dish at the pass, mind grabbing it?", grab)
add("speech", tray, "That plate you're holding goes to number too", serve)
add("speech", orders, "Who asked for the butter tart again?", act("repeat", 1))
add("speech", queue, "Forget the line for a sec, take the cap's order", visit)
add("abstain", orders, "Leave those tickets where they are for now")
add("abstain", tray, "Actually I don't want you delivering that yet")
add("abstain", walk, "Switch the kid to booth four instead", history=past)
add("abstain", queue, "Seat the woman with the pink clip at the occupied table")
add("abstain", orders, "Can you turn down the music in here?")
add("abstain", orders, "Take an order from booth nine")
