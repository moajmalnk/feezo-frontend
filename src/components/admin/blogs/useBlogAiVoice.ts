import { useCallback, useEffect, useRef, useState } from "react";

import { apiBlogAiTranscribe } from "@/lib/api/blog-ai";
import type { BlogAiLocale } from "@/lib/api/blog-ai";

const MAX_MS = 40_000;
const SILENCE_MS = 1_350;
const SPEECH_RMS = 0.018;

function pickRecorderMime(): string {
  const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
  return candidates.find((type) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(type)) ?? "";
}

function mixMono(buffer: AudioBuffer): Float32Array {
  if (buffer.numberOfChannels === 1) return buffer.getChannelData(0);
  const out = new Float32Array(buffer.length);
  for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < buffer.length; i += 1) out[i] += data[i] / buffer.numberOfChannels;
  }
  return out;
}

function resample(input: Float32Array, fromRate: number, toRate: number): Float32Array {
  if (fromRate === toRate) return input;
  const ratio = fromRate / toRate;
  const length = Math.max(1, Math.round(input.length / ratio));
  const out = new Float32Array(length);
  for (let i = 0; i < length; i += 1) {
    const src = i * ratio;
    const left = Math.floor(src);
    const right = Math.min(input.length - 1, left + 1);
    const frac = src - left;
    out[i] = input[left] * (1 - frac) + input[right] * frac;
  }
  return out;
}

function encodeWav(samples: Float32Array, sampleRate: number): ArrayBuffer {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const write = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i));
  };
  write(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  write(8, "WAVE");
  write(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  write(36, "data");
  view.setUint32(40, samples.length * 2, true);
  let offset = 44;
  for (let i = 0; i < samples.length; i += 1) {
    const sample = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
    offset += 2;
  }
  return buffer;
}

function bytesToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

async function blobToWavBase64(blob: Blob): Promise<string> {
  const ctx = new AudioContext();
  try {
    const decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
    const mono = mixMono(decoded);
    const samples = resample(mono, decoded.sampleRate, 16_000);
    return bytesToBase64(encodeWav(samples, 16_000));
  } finally {
    await ctx.close();
  }
}

export function useBlogAiVoice(opts: {
  locale: BlogAiLocale;
  enabled: boolean;
  onTranscript: (text: string) => void;
}) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const optsRef = useRef(opts);
  optsRef.current = opts;
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const startedAtRef = useRef(0);
  const lastVoiceAtRef = useRef(0);
  const heardSpeechRef = useRef(false);
  const stoppingRef = useRef(false);

  useEffect(() => {
    setSupported(typeof MediaRecorder !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia));
  }, []);

  const cleanupAudio = useCallback(() => {
    if (rafRef.current != null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    recorderRef.current = null;
    void audioCtxRef.current?.close();
    audioCtxRef.current = null;
  }, []);

  const finish = useCallback(
    async (blob: Blob | null, send: boolean) => {
      cleanupAudio();
      setListening(false);
      stoppingRef.current = false;
      if (!send || !blob || blob.size < 800 || !heardSpeechRef.current) {
        if (send && !heardSpeechRef.current) {
          setError(optsRef.current.locale === "ml" ? "ശബ്ദം കേട്ടില്ല. വീണ്ടും പറയുക." : "No speech detected. Try again.");
        }
        return;
      }
      setTranscribing(true);
      setError(null);
      try {
        const audioBase64 = await blobToWavBase64(blob);
        const result = await apiBlogAiTranscribe({
          audioBase64,
          mimeType: "audio/wav",
          locale: optsRef.current.locale,
        });
        const text = (result.text || "").trim();
        if (!text) {
          setError(optsRef.current.locale === "ml" ? "വാക്കുകൾ വ്യക്തമായില്ല. വീണ്ടും പറയുക." : "Could not hear a clear question. Try again.");
          return;
        }
        optsRef.current.onTranscript(text);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Voice transcription failed");
      } finally {
        setTranscribing(false);
      }
    },
    [cleanupAudio],
  );

  const stop = useCallback(
    (send = true) => {
      const recorder = recorderRef.current;
      if (!recorder || stoppingRef.current) {
        cleanupAudio();
        setListening(false);
        return;
      }
      stoppingRef.current = true;
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        chunksRef.current = [];
        void finish(blob, send);
      };
      try {
        recorder.stop();
      } catch {
        void finish(null, false);
      }
    },
    [cleanupAudio, finish],
  );

  const start = useCallback(async () => {
    if (!supported) {
      setError(
        optsRef.current.locale === "ml"
          ? "ഈ ബ്രൗസറിൽ വോയ്സ് റെക്കോർഡിങ് ലഭ്യമല്ല. Chrome ഉപയോഗിക്കുക."
          : "Voice recording is not supported in this browser. Use Chrome.",
      );
      return;
    }
    setError(null);
    stoppingRef.current = false;
    heardSpeechRef.current = false;
    chunksRef.current = [];
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      streamRef.current = stream;
      const mime = pickRecorderMime();
      const recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      recorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.start(250);

      const ctx = new AudioContext();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      source.connect(analyser);
      const data = new Uint8Array(analyser.fftSize);
      startedAtRef.current = Date.now();
      lastVoiceAtRef.current = Date.now();

      const tick = () => {
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i += 1) {
          const value = (data[i] - 128) / 128;
          sum += value * value;
        }
        const rms = Math.sqrt(sum / data.length);
        const now = Date.now();
        if (rms >= SPEECH_RMS) {
          heardSpeechRef.current = true;
          lastVoiceAtRef.current = now;
        }
        const elapsed = now - startedAtRef.current;
        const silentFor = now - lastVoiceAtRef.current;
        if (elapsed >= MAX_MS || (heardSpeechRef.current && silentFor >= SILENCE_MS)) {
          stop(true);
          return;
        }
        rafRef.current = window.requestAnimationFrame(tick);
      };
      rafRef.current = window.requestAnimationFrame(tick);
      setListening(true);
    } catch (err) {
      cleanupAudio();
      setListening(false);
      const denied = err instanceof DOMException && (err.name === "NotAllowedError" || err.name === "SecurityError");
      setError(
        denied
          ? optsRef.current.locale === "ml"
            ? "മൈക്രോഫോൺ അനുവാദം തടഞ്ഞിരിക്കുന്നു."
            : "Microphone permission is blocked. Allow the mic, then try again."
          : optsRef.current.locale === "ml"
            ? "മൈക്രോഫോൺ തുറക്കാനായില്ല."
            : "Could not start the microphone.",
      );
    }
  }, [cleanupAudio, stop, supported]);

  useEffect(() => {
    if (!opts.enabled && (listening || transcribing)) stop(false);
  }, [listening, opts.enabled, stop, transcribing]);

  useEffect(() => () => stop(false), [stop]);

  return { supported, listening, transcribing, error, start, stop };
}
