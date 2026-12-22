"""Speech-to-text for places that can't stream: each phrase is sent once it ends.

The Fly connector for Deepgram accepts recordings but not live audio.
"""

from pipecat.audio.vad.silero import SileroVADAnalyzer
from pipecat.audio.vad.vad_analyzer import VADParams
from pipecat.frames.frames import ErrorFrame, TranscriptionFrame
from pipecat.processors.audio.vad_processor import VADProcessor
from pipecat.services.settings import STTSettings
from pipecat.services.stt_service import SegmentedSTTService
from pipecat.utils.time import time_now_iso8601


def endpointing():
    """Finds where each phrase starts and stops."""
    return VADProcessor(vad_analyzer=SileroVADAnalyzer(params=VADParams(stop_secs=0.35)))


class RecordedSTT(SegmentedSTTService):
    def __init__(self, *, base_url, api_key, session, terms):
        super().__init__(settings=STTSettings(model="nova-3", language=None))
        self.url = base_url.rstrip("/") + "/v1/listen"
        self.headers = {"Content-Type": "audio/wav"}
        # A connector adds the key itself.
        if api_key:
            self.headers["Authorization"] = "Token " + api_key
        self.session = session
        self.params = [("model", "nova-3"), ("smart_format", "true"), *(("keyterm", t) for t in terms)]

    async def run_stt(self, audio):
        async with self.session.post(self.url, headers=self.headers, params=self.params, data=audio) as res:
            if res.status != 200:
                yield ErrorFrame(f"Speech recognition returned HTTP {res.status}")
                return
            data = await res.json()
        channels = data["results"]["channels"]
        text = channels[0]["alternatives"][0]["transcript"].strip() if channels else ""
        if text:
            yield TranscriptionFrame(text, "", time_now_iso8601())
