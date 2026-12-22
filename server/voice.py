"""Local voice bridge for Bite Blitz. Pipecat runs speech-to-text, the waiter's
model (commands and customer personalities) and text-to-speech."""
import asyncio
import json
import os
from pathlib import Path
import aiohttp
from loguru import logger
from websockets.asyncio.server import serve
from websockets.exceptions import ConnectionClosed

logger.remove()
from pipecat.frames.frames import (
    InputAudioRawFrame, InterimTranscriptionFrame, TranscriptionFrame,
    TTSAudioRawFrame, TTSSpeakFrame, TTSStoppedFrame, VADUserStartedSpeakingFrame,
)
from pipecat.pipeline.pipeline import Pipeline
from pipecat.pipeline.worker import PipelineParams, PipelineWorker
from pipecat.processors.frame_processor import FrameProcessor
from pipecat.services.deepgram.stt import DeepgramSTTService
from pipecat.services.deepgram.flux.tts import DeepgramFluxHttpTTSService
from pipecat.workers.runner import WorkerRunner
from decide import decider
from waiter import Waiter, brain

KEY = os.getenv("DEEPGRAM_API_KEY", "")
# On a Sprite, a Fly connector stands in for Deepgram and holds the key.
CONNECTOR = os.getenv("DEEPGRAM_BASE_URL")
HOST = os.getenv("BITE_BLITZ_VOICE_HOST", "127.0.0.1")
PORT = int(os.getenv("BITE_BLITZ_VOICE_PORT", "8765"))
if not KEY and not CONNECTOR:
    raise SystemExit("Export DEEPGRAM_API_KEY before starting the voice server.")
RATE = 16000

STORIES = json.loads((Path(__file__).resolve().parents[1] / "stories.json").read_text())
LEVELS = json.loads((Path(__file__).resolve().parents[1] / "levels.json").read_text())
DISHES = [dish[0] for level in LEVELS for dish in level["menu"]]
ORDERS = [("Could I have the {} today?", "I'd like to order the {}, please.", "{} for me, thanks!", "Can I get the {}?")[i % 4].format(name) for i, name in enumerate(DISHES)]
ORDER_IDS = {str(i) for i in range(len(ORDERS))}


class Browser(FrameProcessor):
    def __init__(self, socket):
        super().__init__()
        self.socket = socket

    async def process_frame(self, frame, direction):
        await super().process_frame(frame, direction)
        try:
            if isinstance(frame, (InterimTranscriptionFrame, TranscriptionFrame)):
                final = isinstance(frame, TranscriptionFrame)
                await self.socket.send(json.dumps({"type": "final" if final else "partial", "text": frame.text}))
            elif isinstance(frame, VADUserStartedSpeakingFrame):
                await self.socket.send('{"type":"partial","text":"Listening…"}')
            elif isinstance(frame, TTSAudioRawFrame):
                await self.socket.send(frame.audio)
            elif isinstance(frame, TTSStoppedFrame):
                await self.socket.send('{"type":"done"}')
        except ConnectionClosed:
            pass
        await self.push_frame(frame, direction)


async def session(socket):
    # Only boost the four names currently on the menu.
    menu = socket.request.path.strip("/") or "0"
    if menu == "wake":
        return
    story = menu == "story"
    if not story and menu not in {str(i) for i in range(len(LEVELS))}:
        await socket.close(1008, "Unknown restaurant")
        return
    async with aiohttp.ClientSession() as http:
        processors = []
        waiter = None
        if not story:
            terms = [dish[0] for dish in LEVELS[int(menu)]["menu"]]
            if CONNECTOR:
                from recorded import RecordedSTT, endpointing
                processors += [endpointing(), RecordedSTT(
                    base_url=CONNECTOR, api_key=KEY, session=http, terms=terms)]
            else:
                processors.append(DeepgramSTTService(api_key=KEY, settings=DeepgramSTTService.Settings(
                    model="nova-3", keyterm=terms, endpointing=350, interim_results=True, smart_format=True,
                )))
            waiter = Waiter(socket, LEVELS[int(menu)], brain(), decider())
            processors.append(waiter)
        tts = DeepgramFluxHttpTTSService(api_key=KEY or "connector", aiohttp_session=http,
            base_url=CONNECTOR or "https://api.deepgram.com",
            settings=DeepgramFluxHttpTTSService.Settings(
                voice="flux-sienna-en", expressivity=1 if story else 0,
            ))
        worker = PipelineWorker(
            Pipeline([*processors, tts, Browser(socket)]),
            params=PipelineParams(audio_in_sample_rate=RATE, audio_out_sample_rate=RATE),
            enable_rtvi=False, idle_timeout_secs=None,
        )

        @worker.event_handler("on_pipeline_started")
        async def started(worker, frame):
            await socket.send(json.dumps({"type": "ready", "managed": waiter is not None}))
            if waiter:
                asyncio.create_task(waiter.meet_customers())

        @worker.event_handler("on_pipeline_error")
        async def error(worker, frame):
            print("Voice service error:", type(frame.processor).__name__, flush=True)
            await socket.close(1011, "Speech service unavailable")

        runner = WorkerRunner(handle_sigint=False)
        task = asyncio.create_task(runner.run(worker))
        task.add_done_callback(lambda _: asyncio.create_task(socket.close()))
        try:
            async for data in socket:
                if story:
                    if not isinstance(data, str) or data not in STORIES:
                        await socket.close(1008, "Unknown dish")
                        break
                    await worker.queue_frame(TTSSpeakFrame(STORIES[data]))
                elif isinstance(data, bytes) and len(data) % 2 == 0:
                    await worker.queue_frame(InputAudioRawFrame(data, RATE, 1))
                elif isinstance(data, str) and data in ORDER_IDS:
                    await worker.queue_frame(TTSSpeakFrame(ORDERS[int(data)]))
                elif isinstance(data, str) and waiter and data.startswith("{"):
                    try:
                        message = json.loads(data)
                    except ValueError:
                        message = {}
                    kind = message.get("type") if isinstance(message, dict) else None
                    if kind == "state" and isinstance(message.get("state"), dict):
                        waiter.state = message["state"]
                    elif kind == "resume":
                        waiter.restore(message.get("turns"))
                    elif kind == "order" and str(message.get("id")) in ORDER_IDS:
                        i = int(message["id"])
                        food = i - int(menu) * len(waiter.menu)
                        line = waiter.line(int(message.get("table", -1)), food, ORDERS[i])
                        await worker.queue_frame(TTSSpeakFrame(line))
                    else:
                        await socket.close(1008, "Invalid message")
                else:
                    await socket.close(1008, "Invalid message")
        finally:
            await worker.cancel()
            if waiter and waiter.decider:
                await waiter.decider.client.aclose()
            await task


async def main():
    origins = ["http://127.0.0.1:5173", "http://localhost:5173"]
    if HOST != "127.0.0.1":
        origins = None  # Only the lobby can reach a player's Sprite.
    async with serve(session, HOST, PORT, origins=origins, max_size=16384):
        print(f"Voice ready on {HOST}:{PORT}", flush=True)
        await asyncio.Future()


if __name__ == "__main__":
    asyncio.run(main())
