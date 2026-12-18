# Bite Blitz voice validation · 18 December 2026

The regression set has been used to tune the prompt. The new synthetic set was written before running the fixed prompt. Both passes use the same commands. The session pass reuses a Jev client and the fresh pass creates one per command. Each case gets its own supplied history. Scores check the full ordered action list before browser validation. A shortcut can issue an impossible request that the browser subsequently rejects.

| Suite | Pass | Exact | Jev route correct | Timeouts | Astra calls |
|---|---|---:|---:|---:|---:|
| regression | session | 56/63 | 48/49 | 0 | 0 |
| regression | fresh | 56/63 | 48/49 | 0 | 0 |
| validation | session | 34/36 | 34/36 | 0 | 0 |
| validation | fresh | 34/36 | 34/36 | 0 | 0 |

## Jev timing

First calls include connection setup, including the first model call of each session. Times include HTTP and response decoding. Nearest-rank tail percentiles are sensitive to individual requests here. A timeout caps observed latency.

| Connection | Calls | Median ms | p95 ms | p99 ms | Over 500 ms |
|---|---:|---:|---:|---:|---:|
| cold | 87 | 160.3 | 192.5 | 222.3 | 0 |
| warm | 83 | 99.0 | 126.8 | 230.7 | 0 |

## Count diagnostics

Under and over compare predicted counts to the range of accepted lengths for actionable commands only. Partial rejections are nonempty sequences discarded because fewer steps survived decoding than predicted. The last column counts rejected sequences that would have matched an accepted answer.

| Suite | Pass | Actionable | Under | Over | Partial rejections | Correct discarded |
|---|---|---:|---:|---:|---:|---:|
| regression | warm | 36 | 1 | 0 | 0 | 0 |
| regression | cold | 36 | 1 | 0 | 0 | 0 |
| validation | warm | 30 | 0 | 0 | 0 | 0 |
| validation | cold | 30 | 0 | 0 | 0 | 0 |

## Browser timing

Six synthesized macOS utterances streamed to Deepgram through the game server. Times start at the end of the trimmed audio. Movement means the first Phaser player tween update. Each trial starts a fresh voice session. This measures seating only, without a physical microphone or customer dialogue generation.

| Command | Route | Final transcript ms | First movement ms |
|---|---|---:|---:|
| Seat table two | shortcut | 586 | 613 |
| Could you bring the next person to table three | model | 560 | 784 |
| Seat table four | shortcut | 543 | 568 |
| Show the first customer to booth number two | model | 561 | 747 |
| Seat table one | shortcut | 544 | 564 |
| Find the next person a spot at table four | model | 600 | 770 |

## Misses by command

- h17-speech (warm, cold) “sir table three”
- h39-correction (warm, cold) “actually seat her at table one”
- h53-impossible (warm, cold) “seat the next guest”
- h54-impossible (warm, cold) “seat table one”
- h55-impossible (warm, cold) “pick up”
- h56-impossible (warm, cold) “serve table two”
- h59-impossible (warm, cold) “repeat table four”
- v11-sequence (warm, cold) “Check what four wants, seat purple at one and yellow at two, then send all tickets”
- v16-sequence (warm, cold) “Drop off the poutine, take four's order, send it and seat purple at one”
