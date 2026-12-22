import { voiceSocket } from "./match";
const recordings = new Map<string, AudioBuffer>();
let cancel: () => void = () => {};
export function stopReading() {
  cancel();
}
export function readStory(name: string, text: string) {
  stopReading();
  const control = document.querySelector<HTMLButtonElement>("#listen")!;
  const words = Array.from(
    document.querySelectorAll<HTMLElement>("#story span"),
  );
  const offsets = Array.from(text.matchAll(/\S+/g), (m) => m.index!);
  let current = -1;
  function mark(i: number) {
    if (i === current) return;
    words[current]?.classList.remove("spoken");
    words[i]?.classList.add("spoken");
    current = i;
  }
  let ended = false;
  let timeout = 0,
    frame = 0;
  let socket: WebSocket | undefined, context: AudioContext | undefined;
  const synth = window.speechSynthesis;
  let native: SpeechSynthesisUtterance | undefined;
  function done(error = false) {
    if (ended) return;
    ended = true;
    clearTimeout(timeout);
    cancelAnimationFrame(frame);
    socket?.close();
    void context?.close();
    if (native) synth.cancel();
    mark(-1);
    control.textContent = error ? "Audio unavailable · Retry" : "↻ Read again";
    control.onclick = () => readStory(name, text);
  }
  cancel = () => done();
  control.onclick = () => done();
  control.textContent = "■ Stop reading";
  function fallback() {
    if (ended || native) return;
    clearTimeout(timeout);
    socket?.close();
    void context?.close();
    context = undefined;
    if (!synth || !window.SpeechSynthesisUtterance) return done(true);
    control.textContent = "■ Stop reading · System voice";
    const utterance = (native = new SpeechSynthesisUtterance(text));
    utterance.lang = "en-US";
    utterance.rate = 0.95;
    utterance.onstart = () => {
      clearTimeout(timeout);
      mark(0);
    };
    utterance.onboundary = (e) => {
      if (ended || e.name === "sentence") return;
      let i = 0;
      while (i + 1 < offsets.length && offsets[i + 1] <= e.charIndex) i++;
      mark(i);
    };
    utterance.onend = () => done();
    utterance.onerror = () => done(true);
    timeout = window.setTimeout(() => done(true), 3500);
    synth.speak(utterance);
  }

  function play(ctx: AudioContext, audio: AudioBuffer) {
    const player = ctx.createBufferSource();
    player.buffer = audio;
    player.connect(ctx.destination);
    player.onended = () => done();
    const start = ctx.currentTime;
    player.start();
    // Flux sends PCM without word timings. Weight the highlight by word length.
    const weights = words.map(
      (w) =>
        3 + w.textContent!.length + (/[.!?]$/.test(w.textContent!) ? 5 : 0),
    );
    const total = weights.reduce((a, b) => a + b, 0);
    function track() {
      if (ended) return;
      let pos = ((ctx.currentTime - start) / audio.duration) * total;
      let i = 0;
      while (i < weights.length - 1 && pos > weights[i]) pos -= weights[i++];
      mark(i);
      frame = requestAnimationFrame(track);
    }
    track();
  }
  if (!window.AudioContext || !window.WebSocket) return fallback();
  try {
    const ctx = (context = new AudioContext());
    void ctx.resume().catch(fallback);
    const cached = recordings.get(name);
    if (cached) return play(ctx, cached);
    const pcm: Int16Array[] = [];
    const port =
      document.getElementById("switch-mode")!.dataset.port === "5174"
        ? 8765
        : 8766;
    const ws = (socket = voiceSocket("story", port));
    ws.binaryType = "arraybuffer";
    ws.onopen = () => ws.send(name);
    timeout = window.setTimeout(fallback, 12000);
    ws.onclose = () => {
      if (timeout && !native) fallback();
    };
    ws.onmessage = ({ data }) => {
      if (ended || native) return;
      if (data instanceof ArrayBuffer) {
        pcm.push(new Int16Array(data));
        return;
      }
      if (JSON.parse(data).type !== "done") return;
      if (!pcm.length) return fallback();
      clearTimeout(timeout);
      timeout = 0;
      ws.close();
      const audio = ctx.createBuffer(
        1,
        pcm.reduce((sum, c) => sum + c.length, 0),
        16000,
      );
      let offset = 0;
      for (const chunk of pcm) {
        audio.getChannelData(0).set(
          Float32Array.from(chunk, (v) => v / 32768),
          offset,
        );
        offset += chunk.length;
      }

      recordings.set(name, audio);
      play(ctx, audio);
    };
  } catch {
    fallback();
  }
}
window.speechSynthesis?.getVoices();
