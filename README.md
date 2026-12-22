# Bite Blitz

Run from a terminal with DEEPGRAM_API_KEY exported. Export TYPESAFE_API_KEY for voice commands and OPENAI_API_KEY for customer personalities. The browser never needs the keys.

```sh
npm ci
uv venv --python 3.12
uv pip install -r server/requirements.txt
npm run voice
```

In another terminal run `npm run dev -- --host 127.0.0.1 --strictPort` and open http://127.0.0.1:5173. The Python service accepts local game origins on port 5173 only.

## Playing

Guests wait in line at the door. Tap an empty table and Rizel leads the next guest there. They read the menu for four to seven seconds, then a **Ready!** badge appears above the dish picture and name. The bell still rings. Tap the table again to take the order. Take several orders if you like, then click **Send to chef** to hand in all tickets. The chef prepares one dish every five seconds. Rizel has two hands, each holding one dish or one table's dirty plates. Click **Pick up** to grab as many ready dishes as she has free hands, then tap the matching tables to earn $25 each. She stays where she finishes, so you can chain errands. Guests eat for eight seconds, then leave a dirty plate and a tip behind. The tip depends on their mood when served: $10 happy, $5 impatient, nothing when angry. Tap the table to bus it. Rizel collects the tip and holds the plates in a free hand. They go in the dish tub on her next kitchen trip, or click **Drop dishes**. The table can't seat anyone until it's cleared. Rizel pauses briefly at each stop. A walkout cancels that customer's ticket, including a dish on the tray.

With voice enabled, try “Seat table one”, “Table one” (once they're ready), “Send to chef”, “Pick up”, “Serve table one”, “Clear table one” and “Drop the dishes”. After pickup you can also say “Serve the pastrami” if it matches the dish. Patience starts with the first visit and continues until delivery is dispatched.

While voice is enabled, microphone audio streams to the local Pipecat worker and Deepgram Nova-3. Taking an order leaves the mic open. Ask “Repeat table one” to hear an order you’ve taken. The browser suspends audio transmission during the requested playback. Click **Mic on** to disconnect. Pausing or ending the shift also disconnects. Re-enable voice after resuming.

## Your character

Before your first game you pick one of eight named characters, then change their face, hair, clothes and extras. The browser remembers it, and an opponent sees it in the live view of your diner. **Change your look** on the title screen or the invite card brings the choices back. `look.ts` holds every option and how it's drawn.

## Guest saves

Single Player opens the map on your first visit. After you start playing, **Continue game** returns to the active restaurant or the next unlocked stop. The 2D game saves one active shift per site and browser profile. Starting play at a different restaurant replaces it. The browser autosaves locally every half second and sends a copy to the lobby when available. Voice stays off until you enable it again.

**Restart** resets the current shift. **Save & quit** keeps it. **Quit without saving** discards that shift. Revisit stamped restaurants from the world map to improve your personal bests. **New game** asks before clearing solo stamps and the active shift. Personal bests and multiplayer tours survive. Browser storage holds the anonymous IDs needed to find saves. There is no sign-in or cross-device recovery.

## Playing a friend

Run `npm run match` in another terminal and choose **Challenge a Friend** on the title screen. Create a match and share the four-character code or invite link. Each new pair starts in Brooklyn. Both players see the same tour map. The match begins when both players press **I'm ready**, lasts three minutes and goes to whoever makes the most money. Your friend's diner shows in the corner. Click it to compare both diners side by side.

Finishing a round together unlocks the next restaurant, even on a tie. Both players choose **Next stop** to advance or **Rematch** to play again. Each completed win counts toward your rivalry score. Leaving early forfeits the round without changing the saved tour. To resume together, use the same names and browser profiles on the same site. Either player can host. Clearing browser storage starts a new identity. The server saves each pair’s progress in `~/.bite-blitz-tours.sqlite3` by default. Set `BITE_BLITZ_TOURS` to choose a different database path.

The match server (`server/match.py`) keeps the clock and decides the winner. Both players get the same guests and 75 seconds of patience, with or without voice. Choose **Pause match** to stop both diners and the clock. Both players must agree to resume, restart the shift or save and quit. A disconnect pauses play for up to 20 seconds. After that the lobby saves the match and releases both player Sprites. To continue, choose the rivalry under **Challenge a Friend** and send a fresh invite. The lobby restores the clock and each player's diner when both are ready. Matches don't earn stamps. Takings are reported by each browser, so this is for friends rather than prizes.

Locally, both players need to be on this computer. The dev server listens on localhost only.

## Running on Fly Sprites

`mcp-bite-blitz` is the lobby. It serves the built game and runs matches (`server/lobby.py`). `mcp-bite-blitz-p1` to `-p4` are player Sprites running `server/voice.py`. Each player in a match gets one, so two matches fit at once. Solo players borrow a spare while their mic is on.

- **No keys on any Sprite.** Fly connectors for Deepgram, OpenAI and TypeSafe add them. The connectors only accept Sprites named `mcp-bite-blitz*`.
- **Only the lobby needs a public address.** The `bite-blitz-lobby-to-voice` service grant lets it reach the players' `voice` service.
- **Voice is recorded, then sent.** The Deepgram connector can't stream, so setting `DEEPGRAM_BASE_URL` switches `voice.py` to `server/recorded.py`, which sends each phrase when it ends.

To update the lobby, run `npm run build`, copy `dist`, `server` and `chapters.json` into `~/bite-blitz` on it, then run `sprite-env services restart http` there. For voice changes, update the four player Sprites and restart `voice`. Test a running lobby with `SITE=<address> npm run test:match`. The lobby needs `BITE_BLITZ_MATCH_SECONDS=32` for that test.

## Checks

`npm run test:match` plays a short match between two browsers on its own ports and verifies recovery with reversed hosts. Run `npm run test:saves` with the dev server running to test solo recovery.


With the game running, use `npm test` for click controls and resizing. With both services running, use `npm run test:voice` for a live Deepgram test using synthesized microphone input. This uses billable API calls and needs macOS say, ffmpeg and Chrome. Run `npm run build` to check types and build the frontend.

## Patience

The patience meter shows seconds left to send a delivery. Tables 1–4 wait 40, 46, 34 and 52 seconds respectively, or 75 seconds with the mic on. The meters only drain while the guest is waiting on you, so they hold while guests read the menu. Taking the order gives back a quarter of the meter. The meters freeze on pause and clear when you dispatch a delivery. At zero the guest leaves without paying. A new guest arrives three seconds later. The shift summary counts walkouts.

## Switching views

Run both frontends on ports 5173 and 5174. Use the 2D / 3D selector by the clock. Changing views starts a fresh shift. During a shift, choose Resume to stay in the current game. Voice needs to be enabled separately in each view.

## World Tour

Select Start on the world map to hear a featured dish story. Select another dish to hear its story, or Start shift to enter the restaurant. The local voice server reads stories with Deepgram Flux Sienna at expressivity +1. Synthesis is billable, with estimated word highlighting and replays cached until the page reloads. If the service is unavailable, the browser tries its system reader. Neither path opens the microphone.

Brooklyn opens first. Stamps unlock the next unvisited restaurant in tour order. You can revisit stamped stops via the map or the LV button.  Each delivery earns $25. Reach the goal within three minutes to finish the level and move to the next uncleared restaurant. Each chapter starts at $100 and adds $25 per stop. Earn a passport stamp for each restaurant. Finish the remaining restaurants in a chapter to advance to the next unfinished region. Cleared restaurants are saved in a browser cookie shared across ports on the same hostname. Switching views retains the restaurant and starts a fresh shift.

Edit the route in `chapters.json`. Keep restaurant indices stable by appending new entries, since progress and voice IDs use those indices. Each menu has four dishes. The menu and palette come from `levels.json`. Keep both editions in sync and restart the voice servers after menu changes. With both frontends running, use `npm run test:levels` from the 2D folder to check progression and restaurant selection across views.


### Shift memory

While Rizel is walking a guest to a table, try “Actually, put her at table four.” Corrections must arrive before the guest starts sitting. After the order, try “Repeat her order.”

The game keeps up to six recent command transcripts and requested actions in memory. When a command needs interpretation, the server sends that history and the current restaurant state to Jev 1.16, TypeSafe AI's decision model, if TYPESAFE_API_KEY is configured. Jev picks up to six ordered actions in one request. A separate count distinguishes intentional repeats like “seat the next customer, then seat another one” from extra predictions. If Jev reports more than six steps, the game asks you to split the command. If Jev returns no action, a reason code selects a short hint. If Jev fails, exceeds its 500 ms deadline or has no key, OpenAI interprets the command when OPENAI_API_KEY is configured. OpenAI still writes the customers. Simple shortcuts and common seating corrections work without either model. See server/eval_claude for the comparison. Pause disconnects the mic. Re-enable it to restore recent turns. Restarting, reloading or switching stops clears the history.
