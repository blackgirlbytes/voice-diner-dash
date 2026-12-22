"""Two-player matches: room codes, one shared clock, scores and the opponent view.

The server owns the clock and the result. Each browser runs its own diner,
reports its takings and sends small pictures that are passed to the opponent.
"""

import asyncio
import json
import os
import secrets
import time
import sqlite3
from pathlib import Path
from urllib.parse import urlsplit

from websockets.asyncio.server import serve
from websockets.exceptions import ConnectionClosed

HOST = os.getenv("BITE_BLITZ_MATCH_HOST", "127.0.0.1")
PORT = int(os.getenv("BITE_BLITZ_MATCH_PORT", "8767"))
SECONDS = float(os.getenv("BITE_BLITZ_MATCH_SECONDS", "180"))
COUNTDOWN = 3
GRACE = 20  # How long a dropped player can take to come back.
IDLE = 30 * 60
MAX_ROOMS = 50
MAX_FRAME = 200_000
# No letters or digits that are easy to mix up when read aloud.
LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"

# On Fly, each player gets one of these Sprites. Empty when running locally.
PLAYERS = os.getenv("BITE_BLITZ_PLAYERS", "").split()

chapters = json.loads((Path(__file__).resolve().parents[1] / "chapters.json").read_text())
ROUTE = [name.lower() for stops in chapters.values() for name in stops]
tours = sqlite3.connect(os.getenv("BITE_BLITZ_TOURS", str(Path.home() / ".bite-blitz-tours.sqlite3")))
tours.execute("""CREATE TABLE IF NOT EXISTS tours (
    pair TEXT PRIMARY KEY, completed INTEGER, wins0 INTEGER, wins1 INTEGER
)""")

rooms = {}
free = list(PLAYERS)
on_seat = None


class Player:
    def __init__(self, name, profile):
        self.profile = profile
        self.advance = False
        self.wins = 0
        self.name = name
        self.token = secrets.token_urlsafe(16)
        self.socket = None
        self.gone = time.monotonic()
        self.ready = False
        self.large = False
        self.score = self.walkouts = 0
        self.sprite = free.pop(0) if free else None
        if self.sprite and on_seat:
            on_seat(self.sprite)

    def release(self):
        if self.sprite:
            free.append(self.sprite)
            self.sprite = None


def full():
    """Every open match keeps a Sprite back for the friend who hasn't joined."""
    waiting = sum(len(r.players) < 2 for r in rooms.values())
    return len(rooms) >= MAX_ROOMS or (PLAYERS and len(free) - waiting < 2)


class Room:
    def __init__(self, code):
        self.code = code
        self.stop = self.completed = 0
        self.players = {}
        self.phase = "waiting"
        self.until = 0
        self.round = 0
        self.seed = ""
        self.result = None
        self.touched = time.monotonic()

    @property
    def level(self):
        return ROUTE[self.stop]

    def pair(self):
        return sorted(self.players.values(), key=lambda p: p.profile)

    def add(self, name, profile):
        slot = 0 if 0 not in self.players else 1
        self.players[slot] = Player(name, profile)
        if len(self.players) == 2:
            first, second = self.pair()
            self.key = json.dumps([first.profile, second.profile])
            saved = tours.execute("SELECT completed, wins0, wins1 FROM tours WHERE pair=?", (self.key,)).fetchone()
            self.completed, first.wins, second.wins = saved or (0, 0, 0)
            self.stop = min(self.completed, len(ROUTE) - 1)
            self.wait()
        return slot

    def wait(self):
        self.phase, self.result = "waiting", None
        for player in self.players.values():
            player.ready = player.advance = False
            player.score = player.walkouts = 0

    def choose(self, player, advance):
        if len(self.players) != 2 or self.phase not in ("waiting", "over"):
            return
        if advance and (self.phase != "over" or self.stop + 1 >= len(ROUTE)):
            return
        player.ready, player.advance = True, advance
        if all(p.ready and p.socket and p.advance == advance for p in self.players.values()):
            if advance:
                self.stop += 1
                self.wait()
            else:
                self.start()

    def view(self, slot):
        left = max(0, self.until - time.monotonic()) if self.phase in ("countdown", "playing") else 0
        return json.dumps({
            "type": "state", "phase": self.phase, "you": slot, "code": self.code, "level": self.level,
            "completed": self.completed, "stop": self.stop,
            "round": self.round, "seed": self.seed, "left": round(left * 1000), "result": self.result,
            "large": any(p.large for s, p in self.players.items() if s != slot),
            "players": {s: {"name": p.name, "ready": p.ready, "advance": p.advance, "wins": p.wins, "here": p.socket is not None,
                            "score": p.score, "walkouts": p.walkouts, "sprite": p.sprite}
                        for s, p in self.players.items()},
        })

    async def tell(self):
        for slot, player in list(self.players.items()):
            await send(player.socket, self.view(slot))

    def start(self):
        self.phase, self.result = "countdown", None
        self.until = time.monotonic() + COUNTDOWN
        self.round += 1
        self.seed = secrets.token_hex(8)
        for player in self.players.values():
            player.score = player.walkouts = 0

    def end(self, quitter=None):
        scores = {s: p.score for s, p in self.players.items()}
        if quitter is not None:
            winner = 1 - quitter
        else:
            winner = None if scores.get(0) == scores.get(1) else max(scores, key=scores.get)
        if quitter is None:
            self.completed = max(self.completed, self.stop + 1)
            first, second = self.pair()
            # A rematch counts as a win but never skips a restaurant.
            with tours:
                tours.execute("""INSERT INTO tours VALUES (?, ?, ?, ?)
                    ON CONFLICT(pair) DO UPDATE SET
                    completed=max(completed, excluded.completed),
                    wins0=wins0+excluded.wins0, wins1=wins1+excluded.wins1""",
                    (self.key, self.completed, self.players.get(winner) is first,
                     self.players.get(winner) is second))
                _, first.wins, second.wins = tours.execute(
                    "SELECT completed, wins0, wins1 FROM tours WHERE pair=?", (self.key,)).fetchone()
        self.result = {
            "winner": winner, "quit": quitter is not None,
            "players": {s: {"name": p.name, "score": p.score, "walkouts": p.walkouts}
                        for s, p in self.players.items()},
        }
        self.phase = "over"
        for player in self.players.values():
            player.ready = False

    def remove(self, slot):
        if self.phase == "playing":
            self.end(slot)
        elif self.phase == "countdown":
            self.phase = "waiting"
        for player in self.players.values():
            player.ready = False
        self.players.pop(slot).release()
        if not self.players:
            rooms.pop(self.code, None)


async def send(socket, data):
    if socket:
        try:
            await asyncio.wait_for(socket.send(data), 2)
        except (ConnectionClosed, TimeoutError):
            pass


def clean(name):
    name = " ".join("".join(c for c in str(name or "") if c.isprintable()).split())
    return name[:16] or "Player"


async def tick():
    """Moves matches along and drops players who never came back."""
    while True:
        await asyncio.sleep(0.1)
        now = time.monotonic()
        for room in list(rooms.values()):
            changed = False
            if room.phase == "countdown" and now >= room.until:
                room.phase, room.until, changed = "playing", now + SECONDS, True
            elif room.phase == "playing" and now >= room.until:
                room.end()
                changed = True
            for slot, player in list(room.players.items()):
                if player.socket is None and now - player.gone > GRACE:
                    room.remove(slot)
                    changed = True
            if now - room.touched > IDLE:
                rooms.pop(room.code, None)
                for player in room.players.values():
                    player.release()
                    if player.socket:
                        asyncio.create_task(player.socket.close(4004, "Match expired"))
            elif changed:
                asyncio.create_task(room.tell())


async def enter(socket):
    """Creates, joins or returns to a match. Returns the room and slot, or None."""
    for _ in range(8):  # A few mistyped codes, but not a guessing game.
        message = json.loads(await asyncio.wait_for(socket.recv(), 600))
        kind = message.get("type")
        code = str(message.get("code", "")).strip().upper()
        room = rooms.get(code)
        if kind == "resume":
            for slot, player in (room.players if room else {}).items():
                if secrets.compare_digest(player.token, str(message.get("token", ""))):
                    old, player.socket = player.socket, socket
                    if old:
                        asyncio.create_task(old.close(4001, "Opened in another tab"))
                    return room, slot
            await socket.close(4004, "Match not found")
            return None
        if kind == "create":
            if full():
                await send(socket, '{"type":"error","text":"All tables are full. Try again in a few minutes."}')
                continue
            while (code := "".join(secrets.choice(LETTERS) for _ in range(4))) in rooms:
                pass
            room = rooms[code] = Room(code)
        elif kind != "join":
            await socket.close(1008, "Invalid message")
            return None
        elif not room:
            await send(socket, '{"type":"error","text":"No match has that code. Check it with your friend."}')
            continue
        elif PLAYERS and not free:
            await send(socket, '{"type":"error","text":"Every kitchen is busy. Try again in a minute."}')
            continue
        elif len(room.players) > 1:
            await send(socket, '{"type":"error","text":"That match already has two players."}')
            continue
        profile = str(message.get("profile", ""))[:64] or secrets.token_hex(16)
        if any(p.profile == profile for p in room.players.values()):
            await send(socket, '{"type":"error","text":"Use a different player name on this browser."}')
            continue
        slot = room.add(clean(message.get("name")), profile)
        await send(socket, json.dumps({
            "type": "joined", "code": code, "level": room.level, "token": room.players[slot].token,
        }))
        await room.tell()
        # The page now opens the restaurant and comes back with its token.
        return None
    await socket.close(1008, "Too many tries")
    return None


async def session(socket):
    try:
        entered = await enter(socket)
    except (ConnectionClosed, TimeoutError, ValueError, AttributeError):
        return
    if not entered:
        return
    room, slot = entered
    player = room.players[slot]
    try:
        await room.tell()
        async for data in socket:
            if player.socket is not socket or room.players.get(slot) is not player:
                break
            room.touched = time.monotonic()
            if isinstance(data, bytes):
                rival = room.players.get(1 - slot)
                # Skip pictures for a slow connection rather than queueing old ones.
                if rival and rival.socket and rival.socket.transport.get_write_buffer_size() < MAX_FRAME:
                    await send(rival.socket, data)
                continue
            message = json.loads(data)
            kind = message.get("type")
            if kind == "score" and room.phase == "playing" and message.get("round") == room.round:
                player.score = min(9999, max(0, int(message.get("score", 0))))
                player.walkouts = min(999, max(0, int(message.get("walkouts", 0))))
            elif kind in ("ready", "next") and message.get("round") == room.round and message.get("level") == room.level:
                room.choose(player, kind == "next")
            elif kind == "large":
                player.large = bool(message.get("on"))
            elif kind == "leave":
                room.remove(slot)
                await room.tell()
                break
            else:
                continue
            await room.tell()
    except (ConnectionClosed, ValueError, TypeError, AttributeError):
        pass
    finally:
        if player.socket is socket:
            player.socket, player.gone, player.large = None, time.monotonic(), False
            if room.phase in ("waiting", "over"):
                player.ready = player.advance = False
            await room.tell()


def same_site(connection, request):
    """Only pages served from this address may connect."""
    origin = urlsplit(request.headers.get("Origin", "")).netloc
    if not origin or origin != request.headers.get("Host"):
        return connection.respond(403, "Open the game to join a match.\n")


async def main():
    async with serve(session, HOST, PORT, process_request=same_site, max_size=MAX_FRAME, compression=None):
        print(f"Matches ready on {HOST}:{PORT}", flush=True)
        await tick()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        pass
