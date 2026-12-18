# Bite Blitz command benchmark

100 scripted transcripts, one pass per backend. All routes share the game shortcuts. The timer covers Waiter setup through the mocked socket response. Model route times include network and interpretation. Exact match scores requested actions before browser validation. No-action answers count only if interpreted. Synthetic cases overrepresent tricky commands.

Astra estimates use [standard pricing](https://developers.openai.com/api/docs/models/gpt-6.3-astra) at $8/M input, $0.40/M cached, $10/M cache writes, $40/M output. Excludes speech services, customer generation, and separate smoke tests. Missing backends have no results.

## Transcript comparison

| Backend | Exact matches | Model calls correct | Median / p95 per model call |
|---|---:|---:|---:|
| astra | 96/100 | 79/80 | 1703.0 / 2222.1 ms |
| jev | 53/100 | 36/80 | 91.7 / 132.8 ms |
| jev-1.16 | 87/100 | 70/80 | 83.2 / 103.1 ms |
| clef-flash | 25/100 | 8/80 | 179.1 / 324.2 ms |
| clef-2 | 36/100 | 19/80 | 203.9 / 408.8 ms |
| clef-flash-count | 73/100 | 56/80 | 200.6 / 409.0 ms |
| clef-2-count | 82/100 | 65/80 | 199.7 / 416.8 ms |

The two count variants add a question about how many actions were requested. These reruns are exploratory and use the same test cases. Browser samples use the original adapters. Movement timing alone does not establish that the requested actions were correct.

## Offline routing simulation

Reusing saved answers, sending every empty Jev 1.16 model response to Astra would give 94/100 correct with 23 Astra calls. Includes intentional no-ops. This rule was chosen after seeing results and needs held-out validation.

## Browser audio sample for Astra

macOS synthesized speech, Deepgram Nova-3, 2D game. Times in ms from last voiced sample to final transcript and first player tween update. Includes streamed silence for endpoint detection. No microphone, customer generation or speaker output. Separate from the text suite.

| Spoken command | Route | Transcript | Movement | Requested actions |
|---|---|---:|---:|---|
| Seat table two | shortcut | 656 | 679 | `[{'do': 'seat', 'table': 2, 'guest': 0}]` |
| Could you bring the next person to table three | Astra | 648 | 2171 | `[{'do': 'seat', 'table': 3, 'guest': 0}]` |
| Seat table four | shortcut | 592 | 612 | `[{'do': 'seat', 'table': 4, 'guest': 0}]` |
| Show the first customer to booth number two | Astra | 608 | 2475 | `[{'do': 'seat', 'table': 2, 'guest': 1}]` |
| Seat table one | shortcut | 618 | 639 | `[{'do': 'seat', 'table': 1, 'guest': 0}]` |
| Find the next person a spot at table four | Astra | 566 | 2142 | `[{'do': 'seat', 'table': 4, 'guest': 0}]` |

## Browser audio sample for Jev 1.16

macOS synthesized speech, Deepgram Nova-3, 2D game. Times in ms from last voiced sample to final transcript and first player tween update. Includes streamed silence for endpoint detection. No microphone, customer generation or speaker output. Separate from the text suite.

| Spoken command | Route | Transcript | Movement | Requested actions |
|---|---|---:|---:|---|
| Seat table two | shortcut | 568 | 581 | `[{'do': 'seat', 'table': 2, 'guest': 0}]` |
| Could you bring the next person to table three | Jev 1.16 | 645 | 816 | `[{'do': 'seat', 'table': 3, 'guest': 0}]` |
| Seat table four | shortcut | 620 | 641 | `[{'do': 'seat', 'table': 4, 'guest': 0}]` |
| Show the first customer to booth number two | Jev 1.16 | 615 | 808 | `[{'do': 'seat', 'table': 2, 'guest': 1}]` |
| Seat table one | shortcut | 615 | 640 | `[{'do': 'seat', 'table': 1, 'guest': 0}]` |
| Find the next person a spot at table four | Jev 1.16 | 616 | 813 | `[{'do': 'seat', 'table': 4, 'guest': 0}]` |

## Browser audio sample for Clef-flash

macOS synthesized speech, Deepgram Nova-3, 2D game. Times in ms from last voiced sample to final transcript and first player tween update. Includes streamed silence for endpoint detection. No microphone, customer generation or speaker output. Separate from the text suite.

| Spoken command | Route | Transcript | Movement | Requested actions |
|---|---|---:|---:|---|
| Seat table two | shortcut | 568 | 598 | `[{'do': 'seat', 'table': 2, 'guest': 0}]` |
| Could you bring the next person to table three | Clef-flash | 580 | 850 | `[{'do': 'seat', 'table': 3, 'guest': 0}, {'do': 'seat', 'table': 3, 'guest': 3}, {'do': 'take_order', 'table': 3, 'guest': 3}]` |
| Seat table four | shortcut | 549 | 575 | `[{'do': 'seat', 'table': 4, 'guest': 0}]` |
| Show the first customer to booth number two | Clef-flash | 573 | 942 | `[{'do': 'seat', 'table': 2, 'guest': 0}, {'do': 'take_order', 'table': 2, 'guest': 0}, {'do': 'take_order', 'table': 2, 'guest': 0}]` |
| Seat table one | shortcut | 592 | 614 | `[{'do': 'seat', 'table': 1, 'guest': 0}]` |
| Find the next person a spot at table four | Clef-flash | 550 | 818 | `[{'do': 'seat', 'table': 4, 'guest': 0}, {'do': 'take_order', 'table': 4, 'guest': 0}, {'do': 'take_order', 'table': 4, 'guest': 0}]` |

## Browser audio sample for Clef 2

macOS synthesized speech, Deepgram Nova-3, 2D game. Times in ms from last voiced sample to final transcript and first player tween update. Includes streamed silence for endpoint detection. No microphone, customer generation or speaker output. Separate from the text suite.

| Spoken command | Route | Transcript | Movement | Requested actions |
|---|---|---:|---:|---|
| Seat table two | shortcut | 630 | 652 | `[{'do': 'seat', 'table': 2, 'guest': 0}]` |
| Could you bring the next person to table three | Clef 2 | 687 | 1100 | `[{'do': 'seat', 'table': 3, 'guest': 0}, {'do': 'seat', 'table': 3, 'guest': 0}, {'do': 'seat', 'table': 3, 'guest': 0}]` |
| Seat table four | shortcut | 537 | 556 | `[{'do': 'seat', 'table': 4, 'guest': 0}]` |
| Show the first customer to booth number two | Clef 2 | 692 | 924 | `[{'do': 'seat', 'table': 2, 'guest': 1}, {'do': 'redirect', 'table': 2, 'guest': 1}, {'do': 'redirect', 'table': 2, 'guest': 0}]` |
| Seat table one | shortcut | 615 | 632 | `[{'do': 'seat', 'table': 1, 'guest': 0}]` |
| Find the next person a spot at table four | Clef 2 | 604 | 845 | `[{'do': 'seat', 'table': 4, 'guest': 0}, {'do': 'seat', 'table': 4, 'guest': 1}, {'do': 'seat', 'table': 4, 'guest': 0}]` |

## astra

Exact ordered actions 96/100. Unhandled 0.

Model route 79/80 correct. Median / p95 1703.0 / 2222.1 ms.

First action correct on 52/53 single-action model requests, ignoring extra steps for this diagnostic.

0 model misses differed only by adjacent duplicate actions after normalization. Diagnostic only. No duplicates removed from scoring.

Tokens {'input': 43862, 'output': 2373, 'cached': 0, 'writes': 0}. Estimated inference cost $0.4458 or $4.46 per 1,000 commands at this mix.

| Category | Correct | Total |
|---|---:|---:|
| ambiguous | 2 | 2 |
| correction | 8 | 9 |
| guest_by_looks | 13 | 13 |
| history | 13 | 13 |
| impossible | 5 | 7 |
| misheard | 6 | 6 |
| multi_action | 12 | 12 |
| negation | 11 | 12 |
| off_topic | 1 | 1 |
| paraphrase | 13 | 13 |
| shortcut | 12 | 12 |

Correct action and table 82/83. Correct action and guest for seating or redirect 37/38. Scored per expected step at the same position.

Mismatches excluding unhandled commands

- impossible-48 (shortcut) “Seat table two” returned `[{'do': 'seat', 'table': 2, 'guest': 0}]`, expected `[]`.
- negation-46 (model) “Not table one, table two” returned `[]`, expected `[{'do': 'seat', 'table': 2, 'guest': 7}]`.
- correction-37 (shortcut) “Move him to table one” returned `[{'do': 'redirect', 'guest': 7, 'table': 1}]`, expected `[]`.
- impossible-47 (shortcut) “Seat the next guest” returned `[{'do': 'seat', 'table': 0, 'guest': 0}]`, expected `[]`.

## rules

Exact ordered actions 17/100. Unhandled 80.

| Category | Correct | Total |
|---|---:|---:|
| ambiguous | 0 | 2 |
| correction | 2 | 9 |
| guest_by_looks | 0 | 13 |
| history | 0 | 13 |
| impossible | 0 | 7 |
| misheard | 3 | 6 |
| multi_action | 0 | 12 |
| negation | 0 | 12 |
| off_topic | 0 | 1 |
| paraphrase | 0 | 13 |
| shortcut | 12 | 12 |

Correct action and table 13/83. Correct action and guest for seating or redirect 5/38. Scored per expected step at the same position.

Mismatches excluding unhandled commands

- impossible-48 (shortcut) “Seat table two” returned `[{'do': 'seat', 'table': 2, 'guest': 0}]`, expected `[]`.
- correction-37 (shortcut) “Move him to table one” returned `[{'do': 'redirect', 'guest': 7, 'table': 1}]`, expected `[]`.
- impossible-47 (shortcut) “Seat the next guest” returned `[{'do': 'seat', 'table': 0, 'guest': 0}]`, expected `[]`.

## clef-flash

Exact ordered actions 25/100. Unhandled 0.

Model route 8/80 correct. Median / p95 179.1 / 324.2 ms.

162171 input tokens. Estimated list cost $0.00616 or $0.062 per 1,000 commands at this mix before allowances. [Cloudflare pricing](https://developers.cloudflare.com/workers-ai/models/clef-flash/)

First action correct on 45/53 single-action model requests, ignoring extra steps for this diagnostic.

34 model misses differed only by adjacent duplicate actions after normalization. Diagnostic only. No duplicates removed from scoring.

| Category | Correct | Total |
|---|---:|---:|
| ambiguous | 0 | 2 |
| correction | 2 | 9 |
| guest_by_looks | 0 | 13 |
| history | 0 | 13 |
| impossible | 1 | 7 |
| misheard | 3 | 6 |
| multi_action | 3 | 12 |
| negation | 4 | 12 |
| off_topic | 0 | 1 |
| paraphrase | 0 | 13 |
| shortcut | 12 | 12 |

Correct action and table 72/83. Correct action and guest for seating or redirect 35/38. Scored per expected step at the same position.

Mismatches excluding unhandled commands

- multi_action-29 (model) “Send to chef and then seat the next guest” returned `[{'do': 'send_to_chef', 'table': 0, 'guest': 9}, {'do': 'seat', 'table': 0, 'guest': 9}, {'do': 'seat', 'table': 4, 'guest': 9}]`, expected `[{'do': 'send_to_chef', 'table': 0, 'guest': 0}, {'do': 'seat', 'table': 2, 'guest': 9}]`.
- guest_by_looks-077 (model) “Can the green hat get booth three?” returned `[{'do': 'seat', 'table': 3, 'guest': 24}, {'do': 'seat', 'table': 3, 'guest': 24}, {'do': 'seat', 'table': 3, 'guest': 24}]`, expected `[{'do': 'seat', 'table': 3, 'guest': 24}]`.
- history-063 (model) “Read that one back to me” returned `[{'do': 'take_order', 'table': 3, 'guest': 5}, {'do': 'send_to_chef', 'table': 3, 'guest': 5}, {'do': 'repeat', 'table': 3, 'guest': 5}]`, expected `[{'do': 'repeat', 'table': 3, 'guest': 0}]`.
- multi_action-30 (model) “Pick up and serve it” returned `[{'do': 'pick_up', 'table': 3, 'guest': 5}, {'do': 'serve', 'table': 3, 'guest': 5}, {'do': 'serve', 'table': 3, 'guest': 5}]`, expected `[{'do': 'pick_up', 'table': 0, 'guest': 0}, {'do': 'serve', 'table': 3, 'guest': 0}]`.
- paraphrase-096 (model) “Find out what booth four wants to eat” returned `[{'do': 'take_order', 'table': 4, 'guest': 24}, {'do': 'take_order', 'table': 4, 'guest': 24}, {'do': 'take_order', 'table': 4, 'guest': 24}]`, expected `[{'do': 'take_order', 'table': 4, 'guest': 0}]`.
- guest_by_looks-089 (model) “Can the green hat get booth four?” returned `[{'do': 'seat', 'table': 4, 'guest': 24}, {'do': 'seat', 'table': 4, 'guest': 24}, {'do': 'seat', 'table': 4, 'guest': 24}]`, expected `[{'do': 'seat', 'table': 4, 'guest': 24}]`.
- misheard-23 (model) “Seed the next guest” returned `[{'do': 'seat', 'table': 0, 'guest': 8}, {'do': 'take_order', 'table': 0, 'guest': 0}, {'do': 'take_order', 'table': 0, 'guest': 7}]`, expected `[{'do': 'seat', 'table': 1, 'guest': 7}]`.
- negation-093 (model) “Skip table 1, only get the order at table four” returned `[{'do': 'take_order', 'table': 4, 'guest': 24}, {'do': 'take_order', 'table': 4, 'guest': 24}, {'do': 'take_order', 'table': 4, 'guest': 24}]`, expected `[{'do': 'take_order', 'table': 4, 'guest': 0}]`.
- paraphrase-15 (model) “What did table one order again” returned `[{'do': 'repeat', 'table': 1, 'guest': 3}, {'do': 'repeat', 'table': 1, 'guest': 3}, {'do': 'repeat', 'table': 1, 'guest': 3}]`, expected `[{'do': 'repeat', 'table': 1, 'guest': 0}]`.
- ambiguous-51 (model) “Bring me a coffee” returned `[{'do': 'seat', 'table': 0, 'guest': 0}, {'do': 'send_to_chef', 'table': 0, 'guest': 0}, {'do': 'send_to_chef', 'table': 0, 'guest': 0}]`, expected `[]`.
- guest_by_looks-078 (model) “Put whoever has the least time left at three” returned `[{'do': 'seat', 'table': 0, 'guest': 19}, {'do': 'seat', 'table': 0, 'guest': 19}, {'do': 'seat', 'table': 0, 'guest': 0}]`, expected `[{'do': 'seat', 'table': 3, 'guest': 19}]`.
- impossible-48 (shortcut) “Seat table two” returned `[{'do': 'seat', 'table': 2, 'guest': 0}]`, expected `[]`.
- negation-076 (model) “Don’t seat anyone at table two yet” returned `[{'do': 'seat', 'table': 0, 'guest': 0}, {'do': 'seat', 'table': 0, 'guest': 24}, {'do': 'seat', 'table': 0, 'guest': 24}]`, expected `[]`.
- negation-069 (model) “Skip table 3, only get the order at table two” returned `[{'do': 'take_order', 'table': 2, 'guest': 24}, {'do': 'take_order', 'table': 2, 'guest': 24}, {'do': 'take_order', 'table': 2, 'guest': 24}]`, expected `[{'do': 'take_order', 'table': 2, 'guest': 0}]`.
- negation-057 (model) “Skip table 2, only get the order at table one” returned `[{'do': 'take_order', 'table': 1, 'guest': 24}, {'do': 'take_order', 'table': 1, 'guest': 24}, {'do': 'take_order', 'table': 1, 'guest': 24}]`, expected `[{'do': 'take_order', 'table': 1, 'guest': 0}]`.
- history-075 (model) “What did they ask for again?” returned `[{'do': 'repeat', 'table': 3, 'guest': 5}, {'do': 'repeat', 'table': 3, 'guest': 5}, {'do': 'repeat', 'table': 3, 'guest': 5}]`, expected `[{'do': 'repeat', 'table': 3, 'guest': 0}]`.
- negation-081 (model) “Skip table 4, only get the order at table three” returned `[{'do': 'take_order', 'table': 3, 'guest': 24}, {'do': 'take_order', 'table': 3, 'guest': 24}, {'do': 'take_order', 'table': 3, 'guest': 24}]`, expected `[{'do': 'take_order', 'table': 3, 'guest': 0}]`.
- paraphrase-084 (model) “Find out what booth three wants to eat” returned `[{'do': 'take_order', 'table': 3, 'guest': 24}, {'do': 'take_order', 'table': 3, 'guest': 24}, {'do': 'take_order', 'table': 3, 'guest': 24}]`, expected `[{'do': 'take_order', 'table': 3, 'guest': 0}]`.
- correction-085 (model) “On second thought, switch to booth three” returned `[{'do': 'redirect', 'table': 3, 'guest': 12}, {'do': 'redirect', 'table': 3, 'guest': 12}, {'do': 'redirect', 'table': 3, 'guest': 12}]`, expected `[{'do': 'redirect', 'table': 3, 'guest': 12}]`.
- history-074 (model) “What did they ask for again?” returned `[{'do': 'repeat', 'table': 1, 'guest': 0}, {'do': 'repeat', 'table': 1, 'guest': 9}, {'do': 'repeat', 'table': 0, 'guest': 9}]`, expected `[{'do': 'repeat', 'table': 1, 'guest': 0}]`.
- impossible-094 (model) “Can you seat the next person at table four?” returned `[{'do': 'seat', 'table': 4, 'guest': 0}, {'do': 'take_order', 'table': 4, 'guest': 24}, {'do': 'take_order', 'table': 4, 'guest': 24}]`, expected `[]`.
- multi_action-067 (model) “Put glasses at two, then the one in purple at 3” returned `[{'do': 'seat', 'table': 2, 'guest': 0}, {'do': 'seat', 'table': 2, 'guest': 19}, {'do': 'seat', 'table': 3, 'guest': 19}]`, expected `[{'do': 'seat', 'table': 2, 'guest': 12}, {'do': 'seat', 'table': 3, 'guest': 19}]`.
- negation-088 (model) “Don’t seat anyone at table three yet” returned `[{'do': 'seat', 'table': 0, 'guest': 0}, {'do': 'seat', 'table': 0, 'guest': 0}, {'do': 'seat', 'table': 0, 'guest': 19}]`, expected `[]`.
- paraphrase-10 (model) “Go see what table one wants” returned `[{'do': 'seat', 'table': 1, 'guest': 3}, {'do': 'take_order', 'table': 1, 'guest': 3}, {'do': 'take_order', 'table': 1, 'guest': 3}]`, expected `[{'do': 'take_order', 'table': 1, 'guest': 0}]`.
- multi_action-092 (model) “Get the order at four, then at 1, then tell the chef” returned `[{'do': 'take_order', 'table': 0, 'guest': 0}, {'do': 'take_order', 'table': 4, 'guest': 24}, {'do': 'send_to_chef', 'table': 0, 'guest': 24}]`, expected `[{'do': 'take_order', 'table': 4, 'guest': 0}, {'do': 'take_order', 'table': 1, 'guest': 0}, {'do': 'send_to_chef', 'table': 0, 'guest': 0}]`.
- guest_by_looks-065 (model) “Can the green hat get booth two?” returned `[{'do': 'seat', 'table': 2, 'guest': 24}, {'do': 'seat', 'table': 2, 'guest': 24}, {'do': 'seat', 'table': 2, 'guest': 24}]`, expected `[{'do': 'seat', 'table': 2, 'guest': 24}]`.
- multi_action-080 (model) “Get the order at three, then at 4, then tell the chef” returned `[{'do': 'take_order', 'table': 0, 'guest': 0}, {'do': 'take_order', 'table': 4, 'guest': 12}, {'do': 'send_to_chef', 'table': 3, 'guest': 12}]`, expected `[{'do': 'take_order', 'table': 3, 'guest': 0}, {'do': 'take_order', 'table': 4, 'guest': 0}, {'do': 'send_to_chef', 'table': 0, 'guest': 0}]`.
- off_topic-52 (model) “How's your day going” returned `[{'do': 'seat', 'table': 0, 'guest': 0}, {'do': 'seat', 'table': 0, 'guest': 0}, {'do': 'seat', 'table': 0, 'guest': 7}]`, expected `[]`.
- guest_by_looks-28 (model) “Take the order from the lady with the pink clip” returned `[{'do': 'take_order', 'table': 1, 'guest': 3}, {'do': 'take_order', 'table': 1, 'guest': 3}, {'do': 'take_order', 'table': 1, 'guest': 3}]`, expected `[{'do': 'take_order', 'table': 1, 'guest': 3}]`.
- paraphrase-13 (model) “Drop that off at table two” returned `[{'do': 'serve', 'table': 2, 'guest': 4}, {'do': 'serve', 'table': 2, 'guest': 4}, {'do': 'serve', 'table': 2, 'guest': 4}]`, expected `[{'do': 'serve', 'table': 2, 'guest': 0}]`.
- multi_action-32 (model) “Take table one's order and send it in” returned `[{'do': 'take_order', 'table': 1, 'guest': 3}, {'do': 'send_to_chef', 'table': 1, 'guest': 3}, {'do': 'send_to_chef', 'table': 1, 'guest': 3}]`, expected `[{'do': 'take_order', 'table': 1, 'guest': 0}, {'do': 'send_to_chef', 'table': 0, 'guest': 0}]`.
- impossible-082 (model) “Can you seat the next person at table three?” returned `[{'do': 'seat', 'table': 3, 'guest': 0}, {'do': 'take_order', 'table': 3, 'guest': 0}, {'do': 'take_order', 'table': 3, 'guest': 24}]`, expected `[]`.
- correction-35 (model) “Wait, make that the booth by the window, table three” returned `[{'do': 'redirect', 'table': 3, 'guest': 7}, {'do': 'redirect', 'table': 3, 'guest': 7}, {'do': 'take_order', 'table': 3, 'guest': 7}]`, expected `[{'do': 'redirect', 'table': 3, 'guest': 7}]`.
- negation-46 (model) “Not table one, table two” returned `[{'do': 'seat', 'table': 2, 'guest': 0}, {'do': 'take_order', 'table': 2, 'guest': 0}, {'do': 'take_order', 'table': 2, 'guest': 0}]`, expected `[{'do': 'seat', 'table': 2, 'guest': 7}]`.
- correction-073 (model) “On second thought, switch to booth two” returned `[{'do': 'redirect', 'table': 2, 'guest': 12}, {'do': 'redirect', 'table': 2, 'guest': 12}, {'do': 'redirect', 'table': 2, 'guest': 12}]`, expected `[{'do': 'redirect', 'table': 2, 'guest': 12}]`.
- history-39 (model) “Do the same for table three” returned `[{'do': 'take_order', 'table': 3, 'guest': 5}, {'do': 'take_order', 'table': 3, 'guest': 5}, {'do': 'take_order', 'table': 3, 'guest': 5}]`, expected `[{'do': 'take_order', 'table': 3, 'guest': 0}]`.
- multi_action-31 (model) “Seat the kid at two and the yellow shirt at three” returned `[{'do': 'seat', 'table': 2, 'guest': 7}, {'do': 'seat', 'table': 3, 'guest': 8}, {'do': 'take_order', 'table': 3, 'guest': 8}]`, expected `[{'do': 'seat', 'table': 2, 'guest': 7}, {'do': 'seat', 'table': 3, 'guest': 8}]`.
- paraphrase-17 (model) “Who ordered the egg cream, remind me” returned `[{'do': 'repeat', 'table': 3, 'guest': 5}, {'do': 'repeat', 'table': 3, 'guest': 5}, {'do': 'repeat', 'table': 3, 'guest': 5}]`, expected `[{'do': 'repeat', 'table': 3, 'guest': 0}]`.
- correction-061 (model) “On second thought, switch to booth one” returned `[{'do': 'redirect', 'table': 1, 'guest': 12}, {'do': 'redirect', 'table': 1, 'guest': 12}, {'do': 'redirect', 'table': 1, 'guest': 12}]`, expected `[{'do': 'redirect', 'table': 1, 'guest': 12}]`.
- history-41 (model) “Say that again” returned `[{'do': 'repeat', 'table': 3, 'guest': 0}, {'do': 'repeat', 'table': 3, 'guest': 0}, {'do': 'repeat', 'table': 3, 'guest': 0}]`, expected `[{'do': 'repeat', 'table': 3, 'guest': 0}]`.
- history-087 (model) “Can you repeat their order?” returned `[{'do': 'repeat', 'table': 3, 'guest': 5}, {'do': 'repeat', 'table': 3, 'guest': 5}, {'do': 'repeat', 'table': 3, 'guest': 5}]`, expected `[{'do': 'repeat', 'table': 3, 'guest': 0}]`.
- misheard-22 (model) “Surf table to” returned `[{'do': 'serve', 'table': 2, 'guest': 0}, {'do': 'serve', 'table': 2, 'guest': 4}, {'do': 'serve', 'table': 0, 'guest': 4}]`, expected `[{'do': 'serve', 'table': 2, 'guest': 0}]`.
- paraphrase-060 (model) “Find out what booth one wants to eat” returned `[{'do': 'take_order', 'table': 0, 'guest': 0}, {'do': 'take_order', 'table': 0, 'guest': 0}, {'do': 'take_order', 'table': 0, 'guest': 0}]`, expected `[{'do': 'take_order', 'table': 1, 'guest': 0}]`.
- misheard-20 (model) “Sent to the chef” returned `[]`, expected `[{'do': 'send_to_chef', 'table': 0, 'guest': 0}]`.
- negation-100 (model) “Don’t seat anyone at table four yet” returned `[{'do': 'seat', 'table': 0, 'guest': 0}, {'do': 'seat', 'table': 0, 'guest': 0}, {'do': 'seat', 'table': 0, 'guest': 0}]`, expected `[]`.
- history-38 (model) “Repeat her order” returned `[{'do': 'repeat', 'table': 1, 'guest': 3}, {'do': 'repeat', 'table': 1, 'guest': 3}, {'do': 'repeat', 'table': 3, 'guest': 3}]`, expected `[{'do': 'repeat', 'table': 1, 'guest': 3}]`.
- correction-37 (shortcut) “Move him to table one” returned `[{'do': 'redirect', 'guest': 7, 'table': 1}]`, expected `[]`.
- guest_by_looks-053 (model) “Can the green hat get booth one?” returned `[{'do': 'seat', 'table': 1, 'guest': 24}, {'do': 'seat', 'table': 1, 'guest': 24}, {'do': 'seat', 'table': 0, 'guest': 24}]`, expected `[{'do': 'seat', 'table': 1, 'guest': 24}]`.
- history-062 (model) “Read that one back to me” returned `[{'do': 'take_order', 'table': 1, 'guest': 0}, {'do': 'send_to_chef', 'table': 1, 'guest': 0}, {'do': 'repeat', 'table': 0, 'guest': 9}]`, expected `[{'do': 'repeat', 'table': 1, 'guest': 0}]`.
- history-098 (model) “Remind me what they wanted” returned `[{'do': 'repeat', 'table': 1, 'guest': 0}, {'do': 'repeat', 'table': 1, 'guest': 3}, {'do': 'repeat', 'table': 1, 'guest': 3}]`, expected `[{'do': 'repeat', 'table': 1, 'guest': 0}]`.
- guest_by_looks-27 (model) “Seat whoever is about to leave first” returned `[{'do': 'seat', 'table': 0, 'guest': 8}, {'do': 'take_order', 'table': 0, 'guest': 8}, {'do': 'take_order', 'table': 0, 'guest': 8}]`, expected `[{'do': 'seat', 'table': 1, 'guest': 8}]`.
- impossible-058 (model) “Can you seat the next person at table one?” returned `[{'do': 'seat', 'table': 1, 'guest': 0}, {'do': 'take_order', 'table': 1, 'guest': 24}, {'do': 'take_order', 'table': 1, 'guest': 24}]`, expected `[]`.
- guest_by_looks-090 (model) “Put whoever has the least time left at four” returned `[{'do': 'seat', 'table': 0, 'guest': 19}, {'do': 'seat', 'table': 0, 'guest': 19}, {'do': 'take_order', 'table': 0, 'guest': 0}]`, expected `[{'do': 'seat', 'table': 4, 'guest': 19}]`.
- guest_by_looks-054 (model) “Put whoever has the least time left at one” returned `[{'do': 'seat', 'table': 0, 'guest': 19}, {'do': 'seat', 'table': 0, 'guest': 19}, {'do': 'seat', 'table': 0, 'guest': 0}]`, expected `[{'do': 'seat', 'table': 1, 'guest': 19}]`.
- history-086 (model) “Can you repeat their order?” returned `[{'do': 'repeat', 'table': 1, 'guest': 3}, {'do': 'repeat', 'table': 1, 'guest': 3}, {'do': 'repeat', 'table': 1, 'guest': 3}]`, expected `[{'do': 'repeat', 'table': 1, 'guest': 0}]`.
- history-40 (model) “Serve it” returned `[{'do': 'serve', 'table': 2, 'guest': 4}, {'do': 'serve', 'table': 2, 'guest': 4}, {'do': 'serve', 'table': 2, 'guest': 4}]`, expected `[{'do': 'serve', 'table': 2, 'guest': 0}]`.
- paraphrase-11 (model) “Fire those orders off to the kitchen” returned `[{'do': 'send_to_chef', 'table': 0, 'guest': 0}, {'do': 'send_to_chef', 'table': 1, 'guest': 0}, {'do': 'send_to_chef', 'table': 0, 'guest': 0}]`, expected `[{'do': 'send_to_chef', 'table': 0, 'guest': 0}]`.
- paraphrase-072 (model) “Find out what booth two wants to eat” returned `[{'do': 'take_order', 'table': 2, 'guest': 24}, {'do': 'take_order', 'table': 2, 'guest': 24}, {'do': 'take_order', 'table': 2, 'guest': 24}]`, expected `[{'do': 'take_order', 'table': 2, 'guest': 0}]`.
- guest_by_looks-24 (model) “Seat the kid with glasses at table two” returned `[{'do': 'seat', 'table': 2, 'guest': 7}, {'do': 'take_order', 'table': 2, 'guest': 7}, {'do': 'take_order', 'table': 2, 'guest': 7}]`, expected `[{'do': 'seat', 'table': 2, 'guest': 7}]`.
- guest_by_looks-26 (model) “Seat the second guest in line at table four” returned `[{'do': 'seat', 'table': 4, 'guest': 8}, {'do': 'take_order', 'table': 4, 'guest': 8}, {'do': 'take_order', 'table': 4, 'guest': 8}]`, expected `[{'do': 'seat', 'table': 4, 'guest': 8}]`.
- paraphrase-09 (model) “Could you bring the next person to a table” returned `[{'do': 'seat', 'table': 0, 'guest': 0}, {'do': 'take_order', 'table': 0, 'guest': 8}, {'do': 'take_order', 'table': 0, 'guest': 8}]`, expected `[{'do': 'seat', 'table': 1, 'guest': 7}]`.
- multi_action-079 (model) “Put glasses at three, then the one in purple at 4” returned `[{'do': 'seat', 'table': 0, 'guest': 0}, {'do': 'seat', 'table': 4, 'guest': 19}, {'do': 'seat', 'table': 4, 'guest': 19}]`, expected `[{'do': 'seat', 'table': 3, 'guest': 12}, {'do': 'seat', 'table': 4, 'guest': 19}]`.
- guest_by_looks-066 (model) “Put whoever has the least time left at two” returned `[{'do': 'seat', 'table': 2, 'guest': 19}, {'do': 'seat', 'table': 2, 'guest': 19}, {'do': 'seat', 'table': 0, 'guest': 0}]`, expected `[{'do': 'seat', 'table': 2, 'guest': 19}]`.
- paraphrase-12 (model) “Food's up, go get it” returned `[{'do': 'pick_up', 'table': 3, 'guest': 5}, {'do': 'pick_up', 'table': 3, 'guest': 5}, {'do': 'pick_up', 'table': 3, 'guest': 5}]`, expected `[{'do': 'pick_up', 'table': 0, 'guest': 0}]`.
- ambiguous-50 (model) “Do the thing” returned `[{'do': 'seat', 'table': 0, 'guest': 0}, {'do': 'take_order', 'table': 0, 'guest': 0}, {'do': 'seat', 'table': 0, 'guest': 0}]`, expected `[]`.
- history-099 (model) “Remind me what they wanted” returned `[{'do': 'repeat', 'table': 3, 'guest': 5}, {'do': 'repeat', 'table': 3, 'guest': 5}, {'do': 'repeat', 'table': 3, 'guest': 5}]`, expected `[{'do': 'repeat', 'table': 3, 'guest': 0}]`.
- impossible-47 (shortcut) “Seat the next guest” returned `[{'do': 'seat', 'table': 0, 'guest': 0}]`, expected `[]`.
- paraphrase-16 (model) “Hand the pastrami to its table” returned `[{'do': 'serve', 'table': 2, 'guest': 4}, {'do': 'serve', 'table': 2, 'guest': 4}, {'do': 'serve', 'table': 2, 'guest': 4}]`, expected `[{'do': 'serve', 'table': 2, 'guest': 0}]`.
- history-42 (model) “Now send them” returned `[{'do': 'send_to_chef', 'table': 3, 'guest': 5}, {'do': 'send_to_chef', 'table': 3, 'guest': 0}, {'do': 'send_to_chef', 'table': 3, 'guest': 0}]`, expected `[{'do': 'send_to_chef', 'table': 0, 'guest': 0}]`.
- multi_action-091 (model) “Put glasses at four, then the one in purple at 1” returned `[{'do': 'seat', 'table': 4, 'guest': 0}, {'do': 'seat', 'table': 1, 'guest': 19}, {'do': 'seat', 'table': 1, 'guest': 0}]`, expected `[{'do': 'seat', 'table': 4, 'guest': 12}, {'do': 'seat', 'table': 1, 'guest': 19}]`.
- correction-097 (model) “On second thought, switch to booth four” returned `[{'do': 'redirect', 'table': 4, 'guest': 12}, {'do': 'redirect', 'table': 4, 'guest': 12}, {'do': 'redirect', 'table': 4, 'guest': 12}]`, expected `[{'do': 'redirect', 'table': 4, 'guest': 12}]`.
- correction-36 (model) “Sorry I meant four” returned `[{'do': 'redirect', 'table': 4, 'guest': 7}, {'do': 'take_order', 'table': 4, 'guest': 7}, {'do': 'take_order', 'table': 4, 'guest': 7}]`, expected `[{'do': 'redirect', 'table': 4, 'guest': 7}]`.
- paraphrase-14 (model) “Let's get someone sitting at table three” returned `[{'do': 'seat', 'table': 3, 'guest': 0}, {'do': 'take_order', 'table': 3, 'guest': 0}, {'do': 'take_order', 'table': 3, 'guest': 0}]`, expected `[{'do': 'seat', 'table': 3, 'guest': 7}]`.
- impossible-070 (model) “Can you seat the next person at table two?” returned `[{'do': 'seat', 'table': 2, 'guest': 0}, {'do': 'take_order', 'table': 2, 'guest': 24}, {'do': 'take_order', 'table': 2, 'guest': 24}]`, expected `[]`.
- guest_by_looks-25 (model) “Seat the one in the yellow shirt” returned `[{'do': 'seat', 'table': 0, 'guest': 8}, {'do': 'take_order', 'table': 0, 'guest': 8}, {'do': 'take_order', 'table': 0, 'guest': 8}]`, expected `[{'do': 'seat', 'table': 1, 'guest': 8}]`.

## clef-2

Exact ordered actions 36/100. Unhandled 0.

Model route 19/80 correct. Median / p95 203.9 / 408.8 ms.

162171 input tokens. Estimated list cost $0.03892 or $0.389 per 1,000 commands at this mix before allowances. [Cloudflare pricing](https://developers.cloudflare.com/workers-ai/models/clef-2/)

First action correct on 44/53 single-action model requests, ignoring extra steps for this diagnostic.

42 model misses differed only by adjacent duplicate actions after normalization. Diagnostic only. No duplicates removed from scoring.

| Category | Correct | Total |
|---|---:|---:|
| ambiguous | 1 | 2 |
| correction | 2 | 9 |
| guest_by_looks | 1 | 13 |
| history | 2 | 13 |
| impossible | 3 | 7 |
| misheard | 3 | 6 |
| multi_action | 4 | 12 |
| negation | 7 | 12 |
| off_topic | 1 | 1 |
| paraphrase | 0 | 13 |
| shortcut | 12 | 12 |

Correct action and table 73/83. Correct action and guest for seating or redirect 34/38. Scored per expected step at the same position.

Mismatches excluding unhandled commands

- multi_action-29 (model) “Send to chef and then seat the next guest” returned `[{'do': 'send_to_chef', 'table': 1, 'guest': 9}, {'do': 'seat', 'table': 0, 'guest': 9}, {'do': 'seat', 'table': 0, 'guest': 9}]`, expected `[{'do': 'send_to_chef', 'table': 0, 'guest': 0}, {'do': 'seat', 'table': 2, 'guest': 9}]`.
- guest_by_looks-077 (model) “Can the green hat get booth three?” returned `[{'do': 'seat', 'table': 3, 'guest': 24}, {'do': 'seat', 'table': 3, 'guest': 24}, {'do': 'seat', 'table': 3, 'guest': 24}]`, expected `[{'do': 'seat', 'table': 3, 'guest': 24}]`.
- history-063 (model) “Read that one back to me” returned `[]`, expected `[{'do': 'repeat', 'table': 3, 'guest': 0}]`.
- multi_action-30 (model) “Pick up and serve it” returned `[{'do': 'pick_up', 'table': 3, 'guest': 5}, {'do': 'serve', 'table': 3, 'guest': 5}, {'do': 'serve', 'table': 3, 'guest': 5}]`, expected `[{'do': 'pick_up', 'table': 0, 'guest': 0}, {'do': 'serve', 'table': 3, 'guest': 0}]`.
- multi_action-055 (model) “Put glasses at one, then the one in purple at 2” returned `[]`, expected `[{'do': 'seat', 'table': 1, 'guest': 12}, {'do': 'seat', 'table': 2, 'guest': 19}]`.
- paraphrase-096 (model) “Find out what booth four wants to eat” returned `[{'do': 'take_order', 'table': 4, 'guest': 24}, {'do': 'take_order', 'table': 4, 'guest': 24}, {'do': 'take_order', 'table': 4, 'guest': 0}]`, expected `[{'do': 'take_order', 'table': 4, 'guest': 0}]`.
- guest_by_looks-089 (model) “Can the green hat get booth four?” returned `[{'do': 'seat', 'table': 4, 'guest': 24}, {'do': 'seat', 'table': 4, 'guest': 24}, {'do': 'seat', 'table': 4, 'guest': 24}]`, expected `[{'do': 'seat', 'table': 4, 'guest': 24}]`.
- misheard-23 (model) “Seed the next guest” returned `[{'do': 'seat', 'table': 0, 'guest': 0}, {'do': 'seat', 'table': 0, 'guest': 0}]`, expected `[{'do': 'seat', 'table': 1, 'guest': 7}]`.
- negation-093 (model) “Skip table 1, only get the order at table four” returned `[{'do': 'take_order', 'table': 4, 'guest': 24}, {'do': 'take_order', 'table': 4, 'guest': 24}]`, expected `[{'do': 'take_order', 'table': 4, 'guest': 0}]`.
- paraphrase-15 (model) “What did table one order again” returned `[]`, expected `[{'do': 'repeat', 'table': 1, 'guest': 0}]`.
- guest_by_looks-078 (model) “Put whoever has the least time left at three” returned `[{'do': 'seat', 'table': 3, 'guest': 19}, {'do': 'seat', 'table': 3, 'guest': 19}, {'do': 'seat', 'table': 3, 'guest': 19}]`, expected `[{'do': 'seat', 'table': 3, 'guest': 19}]`.
- impossible-48 (shortcut) “Seat table two” returned `[{'do': 'seat', 'table': 2, 'guest': 0}]`, expected `[]`.
- negation-069 (model) “Skip table 3, only get the order at table two” returned `[{'do': 'take_order', 'table': 2, 'guest': 24}, {'do': 'take_order', 'table': 2, 'guest': 24}]`, expected `[{'do': 'take_order', 'table': 2, 'guest': 0}]`.
- negation-057 (model) “Skip table 2, only get the order at table one” returned `[{'do': 'take_order', 'table': 1, 'guest': 24}, {'do': 'take_order', 'table': 1, 'guest': 24}]`, expected `[{'do': 'take_order', 'table': 1, 'guest': 0}]`.
- history-075 (model) “What did they ask for again?” returned `[{'do': 'repeat', 'table': 3, 'guest': 5}, {'do': 'repeat', 'table': 0, 'guest': 5}]`, expected `[{'do': 'repeat', 'table': 3, 'guest': 0}]`.
- negation-081 (model) “Skip table 4, only get the order at table three” returned `[{'do': 'take_order', 'table': 3, 'guest': 24}, {'do': 'take_order', 'table': 3, 'guest': 24}]`, expected `[{'do': 'take_order', 'table': 3, 'guest': 0}]`.
- paraphrase-084 (model) “Find out what booth three wants to eat” returned `[{'do': 'take_order', 'table': 3, 'guest': 24}, {'do': 'take_order', 'table': 3, 'guest': 24}]`, expected `[{'do': 'take_order', 'table': 3, 'guest': 0}]`.
- correction-085 (model) “On second thought, switch to booth three” returned `[{'do': 'redirect', 'table': 3, 'guest': 12}, {'do': 'redirect', 'table': 3, 'guest': 12}, {'do': 'redirect', 'table': 3, 'guest': 0}]`, expected `[{'do': 'redirect', 'table': 3, 'guest': 12}]`.
- history-074 (model) “What did they ask for again?” returned `[{'do': 'repeat', 'table': 1, 'guest': 9}, {'do': 'repeat', 'table': 1, 'guest': 0}]`, expected `[{'do': 'repeat', 'table': 1, 'guest': 0}]`.
- multi_action-067 (model) “Put glasses at two, then the one in purple at 3” returned `[{'do': 'seat', 'table': 2, 'guest': 0}, {'do': 'seat', 'table': 3, 'guest': 19}, {'do': 'seat', 'table': 3, 'guest': 19}]`, expected `[{'do': 'seat', 'table': 2, 'guest': 12}, {'do': 'seat', 'table': 3, 'guest': 19}]`.
- paraphrase-10 (model) “Go see what table one wants” returned `[{'do': 'take_order', 'table': 1, 'guest': 3}, {'do': 'take_order', 'table': 1, 'guest': 3}]`, expected `[{'do': 'take_order', 'table': 1, 'guest': 0}]`.
- guest_by_looks-065 (model) “Can the green hat get booth two?” returned `[{'do': 'seat', 'table': 2, 'guest': 24}, {'do': 'seat', 'table': 2, 'guest': 24}, {'do': 'seat', 'table': 2, 'guest': 24}]`, expected `[{'do': 'seat', 'table': 2, 'guest': 24}]`.
- paraphrase-13 (model) “Drop that off at table two” returned `[{'do': 'serve', 'table': 2, 'guest': 4}, {'do': 'serve', 'table': 2, 'guest': 4}, {'do': 'serve', 'table': 2, 'guest': 4}]`, expected `[{'do': 'serve', 'table': 2, 'guest': 0}]`.
- multi_action-32 (model) “Take table one's order and send it in” returned `[{'do': 'take_order', 'table': 1, 'guest': 3}, {'do': 'send_to_chef', 'table': 1, 'guest': 3}, {'do': 'send_to_chef', 'table': 1, 'guest': 3}]`, expected `[{'do': 'take_order', 'table': 1, 'guest': 0}, {'do': 'send_to_chef', 'table': 0, 'guest': 0}]`.
- impossible-082 (model) “Can you seat the next person at table three?” returned `[{'do': 'seat', 'table': 3, 'guest': 0}]`, expected `[]`.
- correction-35 (model) “Wait, make that the booth by the window, table three” returned `[{'do': 'redirect', 'table': 3, 'guest': 7}, {'do': 'redirect', 'table': 3, 'guest': 7}, {'do': 'redirect', 'table': 3, 'guest': 7}]`, expected `[{'do': 'redirect', 'table': 3, 'guest': 7}]`.
- negation-46 (model) “Not table one, table two” returned `[{'do': 'seat', 'table': 2, 'guest': 7}, {'do': 'seat', 'table': 2, 'guest': 7}]`, expected `[{'do': 'seat', 'table': 2, 'guest': 7}]`.
- correction-073 (model) “On second thought, switch to booth two” returned `[{'do': 'redirect', 'table': 2, 'guest': 12}, {'do': 'redirect', 'table': 2, 'guest': 12}, {'do': 'redirect', 'table': 2, 'guest': 0}]`, expected `[{'do': 'redirect', 'table': 2, 'guest': 12}]`.
- multi_action-31 (model) “Seat the kid at two and the yellow shirt at three” returned `[{'do': 'seat', 'table': 2, 'guest': 7}, {'do': 'seat', 'table': 3, 'guest': 8}, {'do': 'seat', 'table': 3, 'guest': 8}]`, expected `[{'do': 'seat', 'table': 2, 'guest': 7}, {'do': 'seat', 'table': 3, 'guest': 8}]`.
- paraphrase-17 (model) “Who ordered the egg cream, remind me” returned `[]`, expected `[{'do': 'repeat', 'table': 3, 'guest': 0}]`.
- correction-061 (model) “On second thought, switch to booth one” returned `[{'do': 'redirect', 'table': 1, 'guest': 12}, {'do': 'redirect', 'table': 1, 'guest': 12}, {'do': 'redirect', 'table': 1, 'guest': 0}]`, expected `[{'do': 'redirect', 'table': 1, 'guest': 12}]`.
- history-41 (model) “Say that again” returned `[{'do': 'repeat', 'table': 3, 'guest': 0}, {'do': 'repeat', 'table': 3, 'guest': 0}]`, expected `[{'do': 'repeat', 'table': 3, 'guest': 0}]`.
- misheard-22 (model) “Surf table to” returned `[]`, expected `[{'do': 'serve', 'table': 2, 'guest': 0}]`.
- paraphrase-060 (model) “Find out what booth one wants to eat” returned `[{'do': 'take_order', 'table': 1, 'guest': 24}, {'do': 'take_order', 'table': 1, 'guest': 24}]`, expected `[{'do': 'take_order', 'table': 1, 'guest': 0}]`.
- misheard-20 (model) “Sent to the chef” returned `[{'do': 'send_to_chef', 'table': 1, 'guest': 0}, {'do': 'send_to_chef', 'table': 1, 'guest': 3}]`, expected `[{'do': 'send_to_chef', 'table': 0, 'guest': 0}]`.
- history-38 (model) “Repeat her order” returned `[{'do': 'repeat', 'table': 1, 'guest': 0}, {'do': 'repeat', 'table': 1, 'guest': 0}]`, expected `[{'do': 'repeat', 'table': 1, 'guest': 3}]`.
- correction-37 (shortcut) “Move him to table one” returned `[{'do': 'redirect', 'guest': 7, 'table': 1}]`, expected `[]`.
- guest_by_looks-053 (model) “Can the green hat get booth one?” returned `[{'do': 'seat', 'table': 1, 'guest': 24}, {'do': 'seat', 'table': 1, 'guest': 24}, {'do': 'seat', 'table': 1, 'guest': 24}]`, expected `[{'do': 'seat', 'table': 1, 'guest': 24}]`.
- history-062 (model) “Read that one back to me” returned `[]`, expected `[{'do': 'repeat', 'table': 1, 'guest': 0}]`.
- history-098 (model) “Remind me what they wanted” returned `[]`, expected `[{'do': 'repeat', 'table': 1, 'guest': 0}]`.
- guest_by_looks-27 (model) “Seat whoever is about to leave first” returned `[{'do': 'seat', 'table': 0, 'guest': 8}, {'do': 'seat', 'table': 0, 'guest': 8}]`, expected `[{'do': 'seat', 'table': 1, 'guest': 8}]`.
- impossible-058 (model) “Can you seat the next person at table one?” returned `[{'do': 'seat', 'table': 1, 'guest': 0}, {'do': 'seat', 'table': 0, 'guest': 24}]`, expected `[]`.
- guest_by_looks-090 (model) “Put whoever has the least time left at four” returned `[{'do': 'seat', 'table': 4, 'guest': 19}, {'do': 'seat', 'table': 4, 'guest': 19}, {'do': 'seat', 'table': 4, 'guest': 19}]`, expected `[{'do': 'seat', 'table': 4, 'guest': 19}]`.
- guest_by_looks-054 (model) “Put whoever has the least time left at one” returned `[{'do': 'seat', 'table': 1, 'guest': 19}, {'do': 'seat', 'table': 1, 'guest': 19}, {'do': 'seat', 'table': 1, 'guest': 19}]`, expected `[{'do': 'seat', 'table': 1, 'guest': 19}]`.
- history-086 (model) “Can you repeat their order?” returned `[{'do': 'repeat', 'table': 1, 'guest': 0}, {'do': 'repeat', 'table': 1, 'guest': 0}]`, expected `[{'do': 'repeat', 'table': 1, 'guest': 0}]`.
- history-40 (model) “Serve it” returned `[{'do': 'serve', 'table': 2, 'guest': 4}, {'do': 'serve', 'table': 2, 'guest': 4}]`, expected `[{'do': 'serve', 'table': 2, 'guest': 0}]`.
- paraphrase-11 (model) “Fire those orders off to the kitchen” returned `[{'do': 'send_to_chef', 'table': 1, 'guest': 0}, {'do': 'send_to_chef', 'table': 3, 'guest': 5}, {'do': 'send_to_chef', 'table': 3, 'guest': 5}]`, expected `[{'do': 'send_to_chef', 'table': 0, 'guest': 0}]`.
- paraphrase-072 (model) “Find out what booth two wants to eat” returned `[{'do': 'take_order', 'table': 2, 'guest': 24}, {'do': 'take_order', 'table': 2, 'guest': 24}]`, expected `[{'do': 'take_order', 'table': 2, 'guest': 0}]`.
- guest_by_looks-24 (model) “Seat the kid with glasses at table two” returned `[{'do': 'seat', 'table': 2, 'guest': 7}, {'do': 'seat', 'table': 2, 'guest': 7}, {'do': 'seat', 'table': 2, 'guest': 7}]`, expected `[{'do': 'seat', 'table': 2, 'guest': 7}]`.
- guest_by_looks-26 (model) “Seat the second guest in line at table four” returned `[{'do': 'seat', 'table': 4, 'guest': 8}, {'do': 'seat', 'table': 4, 'guest': 8}]`, expected `[{'do': 'seat', 'table': 4, 'guest': 8}]`.
- paraphrase-09 (model) “Could you bring the next person to a table” returned `[{'do': 'seat', 'table': 0, 'guest': 0}, {'do': 'seat', 'table': 0, 'guest': 0}]`, expected `[{'do': 'seat', 'table': 1, 'guest': 7}]`.
- multi_action-079 (model) “Put glasses at three, then the one in purple at 4” returned `[{'do': 'seat', 'table': 3, 'guest': 12}, {'do': 'seat', 'table': 4, 'guest': 19}, {'do': 'seat', 'table': 4, 'guest': 19}]`, expected `[{'do': 'seat', 'table': 3, 'guest': 12}, {'do': 'seat', 'table': 4, 'guest': 19}]`.
- guest_by_looks-066 (model) “Put whoever has the least time left at two” returned `[{'do': 'seat', 'table': 2, 'guest': 19}, {'do': 'seat', 'table': 2, 'guest': 19}, {'do': 'seat', 'table': 2, 'guest': 19}]`, expected `[{'do': 'seat', 'table': 2, 'guest': 19}]`.
- paraphrase-12 (model) “Food's up, go get it” returned `[{'do': 'pick_up', 'table': 3, 'guest': 5}, {'do': 'pick_up', 'table': 3, 'guest': 5}]`, expected `[{'do': 'pick_up', 'table': 0, 'guest': 0}]`.
- ambiguous-50 (model) “Do the thing” returned `[{'do': 'seat', 'table': 0, 'guest': 9}, {'do': 'seat', 'table': 0, 'guest': 9}, {'do': 'pick_up', 'table': 3, 'guest': 5}]`, expected `[]`.
- history-099 (model) “Remind me what they wanted” returned `[]`, expected `[{'do': 'repeat', 'table': 3, 'guest': 0}]`.
- impossible-47 (shortcut) “Seat the next guest” returned `[{'do': 'seat', 'table': 0, 'guest': 0}]`, expected `[]`.
- paraphrase-16 (model) “Hand the pastrami to its table” returned `[{'do': 'serve', 'table': 2, 'guest': 4}, {'do': 'serve', 'table': 2, 'guest': 4}]`, expected `[{'do': 'serve', 'table': 2, 'guest': 0}]`.
- history-42 (model) “Now send them” returned `[{'do': 'send_to_chef', 'table': 3, 'guest': 0}, {'do': 'send_to_chef', 'table': 3, 'guest': 5}]`, expected `[{'do': 'send_to_chef', 'table': 0, 'guest': 0}]`.
- multi_action-091 (model) “Put glasses at four, then the one in purple at 1” returned `[{'do': 'seat', 'table': 4, 'guest': 12}, {'do': 'seat', 'table': 1, 'guest': 19}, {'do': 'seat', 'table': 1, 'guest': 19}]`, expected `[{'do': 'seat', 'table': 4, 'guest': 12}, {'do': 'seat', 'table': 1, 'guest': 19}]`.
- correction-097 (model) “On second thought, switch to booth four” returned `[{'do': 'redirect', 'table': 4, 'guest': 12}, {'do': 'redirect', 'table': 4, 'guest': 12}, {'do': 'redirect', 'table': 0, 'guest': 0}]`, expected `[{'do': 'redirect', 'table': 4, 'guest': 12}]`.
- correction-36 (model) “Sorry I meant four” returned `[{'do': 'redirect', 'table': 4, 'guest': 7}, {'do': 'redirect', 'table': 4, 'guest': 7}, {'do': 'redirect', 'table': 4, 'guest': 7}]`, expected `[{'do': 'redirect', 'table': 4, 'guest': 7}]`.
- paraphrase-14 (model) “Let's get someone sitting at table three” returned `[{'do': 'take_order', 'table': 3, 'guest': 0}, {'do': 'take_order', 'table': 3, 'guest': 7}, {'do': 'take_order', 'table': 3, 'guest': 0}]`, expected `[{'do': 'seat', 'table': 3, 'guest': 7}]`.
- guest_by_looks-25 (model) “Seat the one in the yellow shirt” returned `[{'do': 'seat', 'table': 0, 'guest': 8}, {'do': 'seat', 'table': 0, 'guest': 8}]`, expected `[{'do': 'seat', 'table': 1, 'guest': 8}]`.

## jev

Exact ordered actions 53/100. Unhandled 0.

Model route 36/80 correct. Median / p95 91.7 / 132.8 ms.

163360 input tokens. Estimated inference cost $0.00686 or $0.069 per 1,000 commands at this mix. [TypeSafe pricing](https://help.typesafe.ai/articles/5187202169-how-much-does-jev-cost) as of Dec 18, 2026. Jev 1.16 introductory pricing ends Dec 31 UTC.

First action correct on 44/53 single-action model requests, ignoring extra steps for this diagnostic.

27 model misses differed only by adjacent duplicate actions after normalization. Diagnostic only. No duplicates removed from scoring.

| Category | Correct | Total |
|---|---:|---:|
| ambiguous | 2 | 2 |
| correction | 5 | 9 |
| guest_by_looks | 2 | 13 |
| history | 8 | 13 |
| impossible | 5 | 7 |
| misheard | 4 | 6 |
| multi_action | 5 | 12 |
| negation | 8 | 12 |
| off_topic | 1 | 1 |
| paraphrase | 1 | 13 |
| shortcut | 12 | 12 |

Correct action and table 66/83. Correct action and guest for seating or redirect 27/38. Scored per expected step at the same position.

Mismatches excluding unhandled commands

- multi_action-29 (model) “Send to chef and then seat the next guest” returned `[{'do': 'send_to_chef', 'table': 1, 'guest': 3}, {'do': 'seat', 'table': 2, 'guest': 9}, {'do': 'seat', 'table': 2, 'guest': 9}]`, expected `[{'do': 'send_to_chef', 'table': 0, 'guest': 0}, {'do': 'seat', 'table': 2, 'guest': 9}]`.
- guest_by_looks-077 (model) “Can the green hat get booth three?” returned `[{'do': 'seat', 'table': 3, 'guest': 24}, {'do': 'seat', 'table': 3, 'guest': 24}]`, expected `[{'do': 'seat', 'table': 3, 'guest': 24}]`.
- multi_action-30 (model) “Pick up and serve it” returned `[{'do': 'pick_up', 'table': 3, 'guest': 5}, {'do': 'serve', 'table': 3, 'guest': 5}, {'do': 'serve', 'table': 3, 'guest': 5}]`, expected `[{'do': 'pick_up', 'table': 0, 'guest': 0}, {'do': 'serve', 'table': 3, 'guest': 0}]`.
- multi_action-055 (model) “Put glasses at one, then the one in purple at 2” returned `[]`, expected `[{'do': 'seat', 'table': 1, 'guest': 12}, {'do': 'seat', 'table': 2, 'guest': 19}]`.
- paraphrase-096 (model) “Find out what booth four wants to eat” returned `[{'do': 'take_order', 'table': 4, 'guest': 24}, {'do': 'take_order', 'table': 4, 'guest': 24}]`, expected `[{'do': 'take_order', 'table': 4, 'guest': 0}]`.
- guest_by_looks-089 (model) “Can the green hat get booth four?” returned `[{'do': 'seat', 'table': 4, 'guest': 24}, {'do': 'seat', 'table': 4, 'guest': 24}]`, expected `[{'do': 'seat', 'table': 4, 'guest': 24}]`.
- misheard-23 (model) “Seed the next guest” returned `[{'do': 'seat', 'table': 0, 'guest': 7}, {'do': 'seat', 'table': 0, 'guest': 7}]`, expected `[{'do': 'seat', 'table': 1, 'guest': 7}]`.
- negation-093 (model) “Skip table 1, only get the order at table four” returned `[{'do': 'take_order', 'table': 4, 'guest': 24}, {'do': 'take_order', 'table': 4, 'guest': 24}, {'do': 'take_order', 'table': 4, 'guest': 24}]`, expected `[{'do': 'take_order', 'table': 4, 'guest': 0}]`.
- paraphrase-15 (model) “What did table one order again” returned `[]`, expected `[{'do': 'repeat', 'table': 1, 'guest': 0}]`.
- guest_by_looks-078 (model) “Put whoever has the least time left at three” returned `[]`, expected `[{'do': 'seat', 'table': 3, 'guest': 19}]`.
- impossible-48 (shortcut) “Seat table two” returned `[{'do': 'seat', 'table': 2, 'guest': 0}]`, expected `[]`.
- negation-069 (model) “Skip table 3, only get the order at table two” returned `[{'do': 'take_order', 'table': 2, 'guest': 24}, {'do': 'take_order', 'table': 2, 'guest': 24}, {'do': 'take_order', 'table': 2, 'guest': 24}]`, expected `[{'do': 'take_order', 'table': 2, 'guest': 0}]`.
- negation-057 (model) “Skip table 2, only get the order at table one” returned `[{'do': 'take_order', 'table': 1, 'guest': 24}, {'do': 'take_order', 'table': 1, 'guest': 24}, {'do': 'take_order', 'table': 1, 'guest': 24}]`, expected `[{'do': 'take_order', 'table': 1, 'guest': 0}]`.
- history-075 (model) “What did they ask for again?” returned `[]`, expected `[{'do': 'repeat', 'table': 3, 'guest': 0}]`.
- negation-081 (model) “Skip table 4, only get the order at table three” returned `[{'do': 'take_order', 'table': 3, 'guest': 24}, {'do': 'take_order', 'table': 3, 'guest': 24}, {'do': 'take_order', 'table': 3, 'guest': 24}]`, expected `[{'do': 'take_order', 'table': 3, 'guest': 0}]`.
- paraphrase-084 (model) “Find out what booth three wants to eat” returned `[{'do': 'take_order', 'table': 3, 'guest': 24}, {'do': 'take_order', 'table': 3, 'guest': 24}, {'do': 'take_order', 'table': 3, 'guest': 24}]`, expected `[{'do': 'take_order', 'table': 3, 'guest': 0}]`.
- history-074 (model) “What did they ask for again?” returned `[]`, expected `[{'do': 'repeat', 'table': 1, 'guest': 0}]`.
- multi_action-067 (model) “Put glasses at two, then the one in purple at 3” returned `[]`, expected `[{'do': 'seat', 'table': 2, 'guest': 12}, {'do': 'seat', 'table': 3, 'guest': 19}]`.
- paraphrase-10 (model) “Go see what table one wants” returned `[{'do': 'take_order', 'table': 1, 'guest': 3}, {'do': 'take_order', 'table': 1, 'guest': 3}, {'do': 'take_order', 'table': 1, 'guest': 3}]`, expected `[{'do': 'take_order', 'table': 1, 'guest': 0}]`.
- guest_by_looks-28 (model) “Take the order from the lady with the pink clip” returned `[{'do': 'take_order', 'table': 1, 'guest': 3}, {'do': 'take_order', 'table': 1, 'guest': 3}, {'do': 'take_order', 'table': 1, 'guest': 3}]`, expected `[{'do': 'take_order', 'table': 1, 'guest': 3}]`.
- paraphrase-13 (model) “Drop that off at table two” returned `[{'do': 'serve', 'table': 2, 'guest': 4}, {'do': 'serve', 'table': 2, 'guest': 4}, {'do': 'serve', 'table': 2, 'guest': 4}]`, expected `[{'do': 'serve', 'table': 2, 'guest': 0}]`.
- multi_action-32 (model) “Take table one's order and send it in” returned `[{'do': 'take_order', 'table': 1, 'guest': 3}]`, expected `[{'do': 'take_order', 'table': 1, 'guest': 0}, {'do': 'send_to_chef', 'table': 0, 'guest': 0}]`.
- correction-35 (model) “Wait, make that the booth by the window, table three” returned `[{'do': 'redirect', 'table': 3, 'guest': 7}, {'do': 'redirect', 'table': 3, 'guest': 7}, {'do': 'redirect', 'table': 3, 'guest': 7}]`, expected `[{'do': 'redirect', 'table': 3, 'guest': 7}]`.
- paraphrase-17 (model) “Who ordered the egg cream, remind me” returned `[]`, expected `[{'do': 'repeat', 'table': 3, 'guest': 0}]`.
- correction-061 (model) “On second thought, switch to booth one” returned `[{'do': 'redirect', 'table': 1, 'guest': 12}, {'do': 'redirect', 'table': 1, 'guest': 12}, {'do': 'redirect', 'table': 1, 'guest': 12}]`, expected `[{'do': 'redirect', 'table': 1, 'guest': 12}]`.
- history-087 (model) “Can you repeat their order?” returned `[{'do': 'repeat', 'table': 3, 'guest': 5}, {'do': 'repeat', 'table': 3, 'guest': 5}, {'do': 'repeat', 'table': 3, 'guest': 5}]`, expected `[{'do': 'repeat', 'table': 3, 'guest': 0}]`.
- misheard-22 (model) “Surf table to” returned `[]`, expected `[{'do': 'serve', 'table': 2, 'guest': 0}]`.
- paraphrase-060 (model) “Find out what booth one wants to eat” returned `[{'do': 'take_order', 'table': 1, 'guest': 24}, {'do': 'take_order', 'table': 1, 'guest': 24}, {'do': 'take_order', 'table': 1, 'guest': 24}]`, expected `[{'do': 'take_order', 'table': 1, 'guest': 0}]`.
- correction-37 (shortcut) “Move him to table one” returned `[{'do': 'redirect', 'guest': 7, 'table': 1}]`, expected `[]`.
- guest_by_looks-053 (model) “Can the green hat get booth one?” returned `[{'do': 'seat', 'table': 1, 'guest': 24}, {'do': 'seat', 'table': 1, 'guest': 24}]`, expected `[{'do': 'seat', 'table': 1, 'guest': 24}]`.
- guest_by_looks-27 (model) “Seat whoever is about to leave first” returned `[{'do': 'seat', 'table': 2, 'guest': 8}]`, expected `[{'do': 'seat', 'table': 1, 'guest': 8}]`.
- guest_by_looks-090 (model) “Put whoever has the least time left at four” returned `[]`, expected `[{'do': 'seat', 'table': 4, 'guest': 19}]`.
- history-086 (model) “Can you repeat their order?” returned `[{'do': 'repeat', 'table': 1, 'guest': 3}, {'do': 'repeat', 'table': 1, 'guest': 3}, {'do': 'repeat', 'table': 1, 'guest': 3}]`, expected `[{'do': 'repeat', 'table': 1, 'guest': 0}]`.
- paraphrase-072 (model) “Find out what booth two wants to eat” returned `[{'do': 'take_order', 'table': 2, 'guest': 24}, {'do': 'take_order', 'table': 2, 'guest': 24}, {'do': 'take_order', 'table': 2, 'guest': 24}]`, expected `[{'do': 'take_order', 'table': 2, 'guest': 0}]`.
- guest_by_looks-24 (model) “Seat the kid with glasses at table two” returned `[{'do': 'seat', 'table': 2, 'guest': 7}, {'do': 'take_order', 'table': 2, 'guest': 7}]`, expected `[{'do': 'seat', 'table': 2, 'guest': 7}]`.
- guest_by_looks-26 (model) “Seat the second guest in line at table four” returned `[{'do': 'seat', 'table': 4, 'guest': 8}, {'do': 'take_order', 'table': 4, 'guest': 8}]`, expected `[{'do': 'seat', 'table': 4, 'guest': 8}]`.
- paraphrase-09 (model) “Could you bring the next person to a table” returned `[{'do': 'seat', 'table': 0, 'guest': 7}, {'do': 'seat', 'table': 0, 'guest': 7}, {'do': 'seat', 'table': 0, 'guest': 7}]`, expected `[{'do': 'seat', 'table': 1, 'guest': 7}]`.
- multi_action-079 (model) “Put glasses at three, then the one in purple at 4” returned `[]`, expected `[{'do': 'seat', 'table': 3, 'guest': 12}, {'do': 'seat', 'table': 4, 'guest': 19}]`.
- guest_by_looks-066 (model) “Put whoever has the least time left at two” returned `[]`, expected `[{'do': 'seat', 'table': 2, 'guest': 19}]`.
- paraphrase-12 (model) “Food's up, go get it” returned `[{'do': 'pick_up', 'table': 3, 'guest': 5}, {'do': 'pick_up', 'table': 3, 'guest': 5}, {'do': 'pick_up', 'table': 3, 'guest': 5}]`, expected `[{'do': 'pick_up', 'table': 0, 'guest': 0}]`.
- impossible-47 (shortcut) “Seat the next guest” returned `[{'do': 'seat', 'table': 0, 'guest': 0}]`, expected `[]`.
- paraphrase-16 (model) “Hand the pastrami to its table” returned `[{'do': 'serve', 'table': 2, 'guest': 4}, {'do': 'serve', 'table': 2, 'guest': 4}, {'do': 'serve', 'table': 2, 'guest': 4}]`, expected `[{'do': 'serve', 'table': 2, 'guest': 0}]`.
- history-42 (model) “Now send them” returned `[{'do': 'send_to_chef', 'table': 3, 'guest': 5}, {'do': 'send_to_chef', 'table': 3, 'guest': 5}, {'do': 'send_to_chef', 'table': 3, 'guest': 5}]`, expected `[{'do': 'send_to_chef', 'table': 0, 'guest': 0}]`.
- multi_action-091 (model) “Put glasses at four, then the one in purple at 1” returned `[]`, expected `[{'do': 'seat', 'table': 4, 'guest': 12}, {'do': 'seat', 'table': 1, 'guest': 19}]`.
- correction-36 (model) “Sorry I meant four” returned `[{'do': 'redirect', 'table': 4, 'guest': 7}, {'do': 'redirect', 'table': 4, 'guest': 7}, {'do': 'redirect', 'table': 4, 'guest': 7}]`, expected `[{'do': 'redirect', 'table': 4, 'guest': 7}]`.
- paraphrase-14 (model) “Let's get someone sitting at table three” returned `[{'do': 'seat', 'table': 3, 'guest': 7}, {'do': 'take_order', 'table': 3, 'guest': 7}, {'do': 'seat', 'table': 3, 'guest': 7}]`, expected `[{'do': 'seat', 'table': 3, 'guest': 7}]`.
- guest_by_looks-25 (model) “Seat the one in the yellow shirt” returned `[{'do': 'seat', 'table': 0, 'guest': 8}, {'do': 'seat', 'table': 1, 'guest': 8}]`, expected `[{'do': 'seat', 'table': 1, 'guest': 8}]`.

## jev-1.16

Exact ordered actions 87/100. Unhandled 0.

Model route 70/80 correct. Median / p95 83.2 / 103.1 ms.

163360 input tokens. Estimated inference cost $0.00343 or $0.034 per 1,000 commands at this mix. [TypeSafe pricing](https://help.typesafe.ai/articles/5187202169-how-much-does-jev-cost) as of Dec 18, 2026. Jev 1.16 introductory pricing ends Dec 31 UTC.

First action correct on 44/53 single-action model requests, ignoring extra steps for this diagnostic.

0 model misses differed only by adjacent duplicate actions after normalization. Diagnostic only. No duplicates removed from scoring.

| Category | Correct | Total |
|---|---:|---:|
| ambiguous | 2 | 2 |
| correction | 8 | 9 |
| guest_by_looks | 12 | 13 |
| history | 9 | 13 |
| impossible | 5 | 7 |
| misheard | 4 | 6 |
| multi_action | 12 | 12 |
| negation | 11 | 12 |
| off_topic | 1 | 1 |
| paraphrase | 11 | 13 |
| shortcut | 12 | 12 |

Correct action and table 75/83. Correct action and guest for seating or redirect 37/38. Scored per expected step at the same position.

Mismatches excluding unhandled commands

- paraphrase-15 (model) “What did table one order again” returned `[]`, expected `[{'do': 'repeat', 'table': 1, 'guest': 0}]`.
- impossible-48 (shortcut) “Seat table two” returned `[{'do': 'seat', 'table': 2, 'guest': 0}]`, expected `[]`.
- history-075 (model) “What did they ask for again?” returned `[{'do': 'repeat', 'table': 0, 'guest': 5}]`, expected `[{'do': 'repeat', 'table': 3, 'guest': 0}]`.
- history-074 (model) “What did they ask for again?” returned `[]`, expected `[{'do': 'repeat', 'table': 1, 'guest': 0}]`.
- guest_by_looks-28 (model) “Take the order from the lady with the pink clip” returned `[{'do': 'take_order', 'table': 1, 'guest': 3}, {'do': 'send_to_chef', 'table': 0, 'guest': 0}]`, expected `[{'do': 'take_order', 'table': 1, 'guest': 3}]`.
- negation-46 (model) “Not table one, table two” returned `[]`, expected `[{'do': 'seat', 'table': 2, 'guest': 7}]`.
- paraphrase-17 (model) “Who ordered the egg cream, remind me” returned `[]`, expected `[{'do': 'repeat', 'table': 3, 'guest': 0}]`.
- misheard-22 (model) “Surf table to” returned `[]`, expected `[{'do': 'serve', 'table': 2, 'guest': 0}]`.
- misheard-20 (model) “Sent to the chef” returned `[]`, expected `[{'do': 'send_to_chef', 'table': 0, 'guest': 0}]`.
- correction-37 (shortcut) “Move him to table one” returned `[{'do': 'redirect', 'guest': 7, 'table': 1}]`, expected `[]`.
- history-098 (model) “Remind me what they wanted” returned `[]`, expected `[{'do': 'repeat', 'table': 1, 'guest': 0}]`.
- history-099 (model) “Remind me what they wanted” returned `[]`, expected `[{'do': 'repeat', 'table': 3, 'guest': 0}]`.
- impossible-47 (shortcut) “Seat the next guest” returned `[{'do': 'seat', 'table': 0, 'guest': 0}]`, expected `[]`.

## clef-flash-count

Exact ordered actions 73/100. Unhandled 0.

Model route 56/80 correct. Median / p95 200.6 / 409.0 ms.

Exploratory rerun on the same cases with an extra question limiting the number of actions. No held-out validation.

173531 input tokens. Estimated list cost $0.00659 or $0.066 per 1,000 commands at this mix before allowances. [Cloudflare pricing](https://developers.cloudflare.com/workers-ai/models/clef-flash/)

First action correct on 42/53 single-action model requests, ignoring extra steps for this diagnostic.

0 model misses differed only by adjacent duplicate actions after normalization. Diagnostic only. No duplicates removed from scoring.

| Category | Correct | Total |
|---|---:|---:|
| ambiguous | 1 | 2 |
| correction | 8 | 9 |
| guest_by_looks | 10 | 13 |
| history | 11 | 13 |
| impossible | 1 | 7 |
| misheard | 3 | 6 |
| multi_action | 7 | 12 |
| negation | 9 | 12 |
| off_topic | 1 | 1 |
| paraphrase | 10 | 13 |
| shortcut | 12 | 12 |

Correct action and table 67/83. Correct action and guest for seating or redirect 29/38. Scored per expected step at the same position.

Mismatches excluding unhandled commands

- history-063 (model) “Read that one back to me” returned `[{'do': 'take_order', 'table': 3, 'guest': 0}]`, expected `[{'do': 'repeat', 'table': 3, 'guest': 0}]`.
- misheard-23 (model) “Seed the next guest” returned `[{'do': 'seat', 'table': 0, 'guest': 8}]`, expected `[{'do': 'seat', 'table': 1, 'guest': 7}]`.
- ambiguous-51 (model) “Bring me a coffee” returned `[{'do': 'seat', 'table': 0, 'guest': 0}]`, expected `[]`.
- guest_by_looks-078 (model) “Put whoever has the least time left at three” returned `[]`, expected `[{'do': 'seat', 'table': 3, 'guest': 19}]`.
- impossible-48 (shortcut) “Seat table two” returned `[{'do': 'seat', 'table': 2, 'guest': 0}]`, expected `[]`.
- negation-076 (model) “Don’t seat anyone at table two yet” returned `[{'do': 'seat', 'table': 0, 'guest': 0}]`, expected `[]`.
- impossible-094 (model) “Can you seat the next person at table four?” returned `[{'do': 'seat', 'table': 4, 'guest': 0}]`, expected `[]`.
- multi_action-067 (model) “Put glasses at two, then the one in purple at 3” returned `[{'do': 'seat', 'table': 2, 'guest': 0}]`, expected `[{'do': 'seat', 'table': 2, 'guest': 12}, {'do': 'seat', 'table': 3, 'guest': 19}]`.
- negation-088 (model) “Don’t seat anyone at table three yet” returned `[{'do': 'seat', 'table': 0, 'guest': 0}]`, expected `[]`.
- paraphrase-10 (model) “Go see what table one wants” returned `[{'do': 'seat', 'table': 1, 'guest': 3}]`, expected `[{'do': 'take_order', 'table': 1, 'guest': 0}]`.
- multi_action-092 (model) “Get the order at four, then at 1, then tell the chef” returned `[{'do': 'take_order', 'table': 0, 'guest': 0}, {'do': 'take_order', 'table': 4, 'guest': 24}, {'do': 'send_to_chef', 'table': 0, 'guest': 24}]`, expected `[{'do': 'take_order', 'table': 4, 'guest': 0}, {'do': 'take_order', 'table': 1, 'guest': 0}, {'do': 'send_to_chef', 'table': 0, 'guest': 0}]`.
- multi_action-080 (model) “Get the order at three, then at 4, then tell the chef” returned `[{'do': 'take_order', 'table': 0, 'guest': 0}, {'do': 'take_order', 'table': 4, 'guest': 12}, {'do': 'send_to_chef', 'table': 3, 'guest': 12}]`, expected `[{'do': 'take_order', 'table': 3, 'guest': 0}, {'do': 'take_order', 'table': 4, 'guest': 0}, {'do': 'send_to_chef', 'table': 0, 'guest': 0}]`.
- impossible-082 (model) “Can you seat the next person at table three?” returned `[{'do': 'seat', 'table': 3, 'guest': 0}]`, expected `[]`.
- paraphrase-17 (model) “Who ordered the egg cream, remind me” returned `[]`, expected `[{'do': 'repeat', 'table': 3, 'guest': 0}]`.
- misheard-22 (model) “Surf table to” returned `[]`, expected `[{'do': 'serve', 'table': 2, 'guest': 0}]`.
- paraphrase-060 (model) “Find out what booth one wants to eat” returned `[{'do': 'take_order', 'table': 0, 'guest': 0}]`, expected `[{'do': 'take_order', 'table': 1, 'guest': 0}]`.
- misheard-20 (model) “Sent to the chef” returned `[]`, expected `[{'do': 'send_to_chef', 'table': 0, 'guest': 0}]`.
- negation-100 (model) “Don’t seat anyone at table four yet” returned `[{'do': 'seat', 'table': 0, 'guest': 0}]`, expected `[]`.
- correction-37 (shortcut) “Move him to table one” returned `[{'do': 'redirect', 'guest': 7, 'table': 1}]`, expected `[]`.
- history-062 (model) “Read that one back to me” returned `[{'do': 'take_order', 'table': 1, 'guest': 0}]`, expected `[{'do': 'repeat', 'table': 1, 'guest': 0}]`.
- impossible-058 (model) “Can you seat the next person at table one?” returned `[{'do': 'seat', 'table': 1, 'guest': 0}]`, expected `[]`.
- guest_by_looks-090 (model) “Put whoever has the least time left at four” returned `[]`, expected `[{'do': 'seat', 'table': 4, 'guest': 19}]`.
- guest_by_looks-054 (model) “Put whoever has the least time left at one” returned `[]`, expected `[{'do': 'seat', 'table': 1, 'guest': 19}]`.
- multi_action-079 (model) “Put glasses at three, then the one in purple at 4” returned `[{'do': 'seat', 'table': 0, 'guest': 0}]`, expected `[{'do': 'seat', 'table': 3, 'guest': 12}, {'do': 'seat', 'table': 4, 'guest': 19}]`.
- impossible-47 (shortcut) “Seat the next guest” returned `[{'do': 'seat', 'table': 0, 'guest': 0}]`, expected `[]`.
- multi_action-091 (model) “Put glasses at four, then the one in purple at 1” returned `[{'do': 'seat', 'table': 4, 'guest': 0}]`, expected `[{'do': 'seat', 'table': 4, 'guest': 12}, {'do': 'seat', 'table': 1, 'guest': 19}]`.
- impossible-070 (model) “Can you seat the next person at table two?” returned `[{'do': 'seat', 'table': 2, 'guest': 0}]`, expected `[]`.

## clef-2-count

Exact ordered actions 82/100. Unhandled 0.

Model route 65/80 correct. Median / p95 199.7 / 416.8 ms.

Exploratory rerun on the same cases with an extra question limiting the number of actions. No held-out validation.

173531 input tokens. Estimated list cost $0.04165 or $0.416 per 1,000 commands at this mix before allowances. [Cloudflare pricing](https://developers.cloudflare.com/workers-ai/models/clef-2/)

First action correct on 44/53 single-action model requests, ignoring extra steps for this diagnostic.

0 model misses differed only by adjacent duplicate actions after normalization. Diagnostic only. No duplicates removed from scoring.

| Category | Correct | Total |
|---|---:|---:|
| ambiguous | 2 | 2 |
| correction | 8 | 9 |
| guest_by_looks | 13 | 13 |
| history | 8 | 13 |
| impossible | 1 | 7 |
| misheard | 5 | 6 |
| multi_action | 10 | 12 |
| negation | 12 | 12 |
| off_topic | 1 | 1 |
| paraphrase | 10 | 13 |
| shortcut | 12 | 12 |

Correct action and table 73/83. Correct action and guest for seating or redirect 35/38. Scored per expected step at the same position.

Mismatches excluding unhandled commands

- history-063 (model) “Read that one back to me” returned `[]`, expected `[{'do': 'repeat', 'table': 3, 'guest': 0}]`.
- multi_action-055 (model) “Put glasses at one, then the one in purple at 2” returned `[]`, expected `[{'do': 'seat', 'table': 1, 'guest': 12}, {'do': 'seat', 'table': 2, 'guest': 19}]`.
- paraphrase-15 (model) “What did table one order again” returned `[]`, expected `[{'do': 'repeat', 'table': 1, 'guest': 0}]`.
- impossible-48 (shortcut) “Seat table two” returned `[{'do': 'seat', 'table': 2, 'guest': 0}]`, expected `[]`.
- history-074 (model) “What did they ask for again?” returned `[{'do': 'repeat', 'table': 1, 'guest': 9}]`, expected `[{'do': 'repeat', 'table': 1, 'guest': 0}]`.
- impossible-094 (model) “Can you seat the next person at table four?” returned `[{'do': 'seat', 'table': 4, 'guest': 0}]`, expected `[]`.
- multi_action-067 (model) “Put glasses at two, then the one in purple at 3” returned `[{'do': 'seat', 'table': 2, 'guest': 0}, {'do': 'seat', 'table': 3, 'guest': 19}]`, expected `[{'do': 'seat', 'table': 2, 'guest': 12}, {'do': 'seat', 'table': 3, 'guest': 19}]`.
- impossible-082 (model) “Can you seat the next person at table three?” returned `[{'do': 'seat', 'table': 3, 'guest': 0}]`, expected `[]`.
- paraphrase-17 (model) “Who ordered the egg cream, remind me” returned `[]`, expected `[{'do': 'repeat', 'table': 3, 'guest': 0}]`.
- misheard-22 (model) “Surf table to” returned `[]`, expected `[{'do': 'serve', 'table': 2, 'guest': 0}]`.
- correction-37 (shortcut) “Move him to table one” returned `[{'do': 'redirect', 'guest': 7, 'table': 1}]`, expected `[]`.
- history-062 (model) “Read that one back to me” returned `[]`, expected `[{'do': 'repeat', 'table': 1, 'guest': 0}]`.
- history-098 (model) “Remind me what they wanted” returned `[]`, expected `[{'do': 'repeat', 'table': 1, 'guest': 0}]`.
- impossible-058 (model) “Can you seat the next person at table one?” returned `[{'do': 'seat', 'table': 1, 'guest': 0}]`, expected `[]`.
- paraphrase-072 (model) “Find out what booth two wants to eat” returned `[]`, expected `[{'do': 'take_order', 'table': 2, 'guest': 0}]`.
- history-099 (model) “Remind me what they wanted” returned `[]`, expected `[{'do': 'repeat', 'table': 3, 'guest': 0}]`.
- impossible-47 (shortcut) “Seat the next guest” returned `[{'do': 'seat', 'table': 0, 'guest': 0}]`, expected `[]`.
- impossible-070 (model) “Can you seat the next person at table two?” returned `[{'do': 'seat', 'table': 2, 'guest': 0}]`, expected `[]`.
