"""The public front door on Fly: serves the game, runs matches and gives each
player a Sprite of their own for voice.

Player Sprites have no public address. The lobby reaches them over Fly's
internal network and passes audio both ways.
"""

import asyncio
import gzip
import json
import mimetypes
import os
from pathlib import Path
from urllib.parse import unquote, urlsplit

from websockets.asyncio.client import connect
from websockets.asyncio.server import serve
from websockets.datastructures import Headers
from websockets.exceptions import ConnectionClosed, WebSocketException
from websockets.http11 import Response

import match

SITE = Path(__file__).resolve().parents[1] / "dist"
PORT = int(os.getenv("PORT", "8080"))
# Where a player Sprite's voice service answers.
VOICE = os.getenv("BITE_BLITZ_VOICE_URL", "ws://voice--{}.sprite.internal")
files = {}


def load():
    for path in SITE.rglob("*"):
        if not path.is_file():
            continue
        name = "/" + path.relative_to(SITE).as_posix()
        kind = mimetypes.guess_type(name)[0] or "application/octet-stream"
        body = path.read_bytes()
        headers = {"Content-Type": kind, "X-Content-Type-Options": "nosniff"}
        # Built files carry a hash in their name, so browsers can keep them.
        headers["Cache-Control"] = "max-age=31536000, immutable" if "/assets/" in name else "no-cache"
        if kind.startswith("text/") or kind.endswith(("javascript", "json", "xml")):
            body = gzip.compress(body)
            headers["Content-Encoding"] = "gzip"
        headers["Content-Length"] = str(len(body))
        files[name] = headers, body
    files["/"] = files["/index.html"]


def respond(connection, request):
    path = unquote(urlsplit(request.path).path)
    if path.startswith("/ws/"):
        return match.same_site(connection, request)
    if path not in files:
        return connection.respond(404, "Not found\n")
    headers, body = files[path]
    return Response(200, "OK", Headers(headers), body)


async def wake(sprite):
    """Players' Sprites sleep between matches. Start one as soon as it's assigned."""
    try:
        async with asyncio.timeout(30):
            async with connect(VOICE.format(sprite) + "/wake", open_timeout=30):
                pass
    except (OSError, TimeoutError, WebSocketException) as error:
        print("Could not wake", sprite, type(error).__name__, flush=True)


async def voice(socket, path):
    hello = json.loads(await asyncio.wait_for(socket.recv(), 10))
    room = match.rooms.get(str(hello.get("code", "")))
    sprite = next((p.sprite for p in (room.players.values() if room else ())
                   if p.token == hello.get("token")), None)
    # Outside a match, borrow a spare Sprite while the mic or a story is on.
    borrowed = None
    if not sprite and match.free:
        sprite = borrowed = match.free.pop()
    if not sprite:
        return await socket.close(1013, "Every kitchen is busy")
    try:
        async with connect(VOICE.format(sprite) + "/" + path, open_timeout=30, compression=None) as player:
            async def pump(source, target):
                async for data in source:
                    await target.send(data)
                await target.close()

            await asyncio.gather(pump(socket, player), pump(player, socket))
    except (OSError, TimeoutError, WebSocketException) as error:
        if not isinstance(error, ConnectionClosed):
            print("Voice error on", sprite, type(error).__name__, flush=True)
    finally:
        if borrowed:
            match.free.append(borrowed)
        await socket.close()


async def session(socket):
    path = urlsplit(socket.request.path).path
    if path == "/ws/match":
        await match.session(socket)
    elif path.startswith("/ws/voice/"):
        try:
            await voice(socket, path.removeprefix("/ws/voice/"))
        except (ConnectionClosed, TimeoutError, ValueError, AttributeError):
            pass
    else:
        await socket.close(1008, "Unknown address")


async def main():
    load()
    match.on_seat = lambda sprite: asyncio.create_task(wake(sprite))
    async with serve(session, "0.0.0.0", PORT, process_request=respond,
                     max_size=match.MAX_FRAME, compression=None):
        print(f"Lobby ready on {PORT} with {len(match.PLAYERS)} player Sprites", flush=True)
        await match.tick()


if __name__ == "__main__":
    asyncio.run(main())
