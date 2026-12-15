class Microphone extends AudioWorkletProcessor {
  buffer = new Int16Array(800);
  offset = 0;
  process(inputs) {
    const samples = inputs[0][0];
    if (samples)
      for (const sample of samples) {
        this.buffer[this.offset++] = Math.round(
          Math.max(-1, Math.min(1, sample)) * 32767,
        );
        if (this.offset === this.buffer.length) {
          this.port.postMessage(this.buffer);
          this.offset = 0;
        }
      }
    return true;
  }
}
registerProcessor("microphone", Microphone);
