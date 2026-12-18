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

Guests wait in line at the door. Tap an empty table and Rizel leads the next guest there and takes their order. Guests leave after eating, which frees the table. With the mic on, every guest waits 60 seconds before leaving. Take several orders if you like, then click **Send to chef** to hand in all tickets. The chef prepares one dish every three seconds. Click **Pick up** and tap the matching table to earn $25. A walkout cancels that customer's ticket, including a dish on the tray.

With voice enabled, try “Seat table one”, “Table one”, “Send to chef”, “Pick up”, and “Serve table one”. After pickup you can also say “Serve the pastrami” if it matches the dish. Patience starts with the first visit and continues until delivery is dispatched.

While voice is enabled, microphone audio streams to the local Pipecat worker and Deepgram Nova-3. The browser suspends audio transmission during customer speech. Deepgram Flux Sienna (`flux-sienna-en`) reads the current restaurant’s orders. Click **Mic on** to disconnect. Pausing or ending the shift also disconnects. Re-enable voice after resuming.

## Checks

With the game running, use `npm test` for click controls and resizing. With both services running, use `npm run test:voice` for a live Deepgram test using synthesized microphone input. This uses billable API calls and needs macOS say, ffmpeg and Chrome. Run `npm run build` to check types and build the frontend.

## Patience

The patience meter shows seconds left to send a delivery. Tables 1–4 wait 30, 36, 24 and 42 seconds respectively. The meters start with the shift, freeze on pause and clear when you dispatch a delivery. At zero the guest leaves without paying. A new guest arrives three seconds later. The shift summary counts walkouts.

## Switching views

Run both frontends on ports 5173 and 5174. Use the 2D / 3D selector by the clock. Changing views starts a fresh shift. During a shift, choose Resume to stay in the current game. Voice needs to be enabled separately in each view.

## World Tour

Select Start on the world map to hear a featured dish story. Select another dish to hear its story, or Start shift to enter the restaurant. The local voice server reads stories with Deepgram Flux Sienna at expressivity +1. Synthesis is billable, with estimated word highlighting and replays cached until the page reloads. If the service is unavailable, the browser tries its system reader. Neither path opens the microphone.

Brooklyn opens first. Stamps unlock the next unvisited restaurant in tour order. You can revisit stamped stops via the map or the LV button.  Each delivery earns $25. Reach the goal within three minutes to finish the level and move to the next uncleared restaurant. Each chapter starts at $100 and adds $25 per stop. Earn a passport stamp for each restaurant. Finish the remaining restaurants in a chapter to advance to the next unfinished region. Cleared restaurants are saved in a browser cookie shared across ports on the same hostname. Switching views retains the restaurant and starts a fresh shift.

Edit the route in `chapters.json`. Keep restaurant indices stable by appending new entries, since progress and voice IDs use those indices. Each menu has four dishes. The menu and palette come from `levels.json`. Keep both editions in sync and restart the voice servers after menu changes. With both frontends running, use `npm run test:levels` from the 2D folder to check progression and restaurant selection across views.


### Shift memory

While Rizel is walking a guest to a table, try “Actually, put her at table four.” Corrections must arrive before the guest starts sitting. After the order, try “Repeat her order.”

The game keeps up to six recent command transcripts and requested actions in memory. When a command needs interpretation, the server sends that history and the current restaurant state to Jev 1.16, TypeSafe AI's decision model, if TYPESAFE_API_KEY is configured. Jev picks up to six ordered actions in one request. A separate count distinguishes intentional repeats like “seat the next customer, then seat another one” from extra predictions. If Jev reports more than six steps, the game asks you to split the command. If Jev returns no action, a reason code selects a short hint. If Jev fails, exceeds its 500 ms deadline or has no key, OpenAI interprets the command when OPENAI_API_KEY is configured. OpenAI still writes the customers. Simple shortcuts and common seating corrections work without either model. See server/eval_claude for the comparison. Pause disconnects the mic. Re-enable it to restore recent turns. Restarting, reloading or switching stops clears the history.
