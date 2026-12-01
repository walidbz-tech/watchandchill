import { useCallback, useEffect, useRef, useState } from "react";
import type { AudioDraft } from "./mediaComments";

export const MAX_AUDIO_SECONDS = 120;

const MIME_CANDIDATES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];

export const canRecord = () =>
  typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined";

// Enregistrement d'un message vocal avec le micro (MediaRecorder)
export function useRecorder() {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const chunks = useRef<Blob[]>([]);
  const timer = useRef<number | null>(null);
  const startedAt = useRef(0);
  const resolveStop = useRef<((a: AudioDraft | null) => void) | null>(null);

  const cleanup = useCallback(() => {
    if (timer.current) window.clearInterval(timer.current);
    timer.current = null;
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    setRecording(false);
  }, []);

  useEffect(() => cleanup, [cleanup]);

  const stop = useCallback((keep: boolean): Promise<AudioDraft | null> => {
    return new Promise((resolve) => {
      const r = recorder.current;
      if (!r || r.state === "inactive") return resolve(null);
      resolveStop.current = (a) => resolve(keep ? a : null);
      r.stop();
    });
  }, []);

  const start = useCallback(async () => {
    setError(null);
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setError("Microphone access was blocked. Allow it in your browser settings to record.");
      return;
    }
    const mimeType = MIME_CANDIDATES.find((m) => MediaRecorder.isTypeSupported(m));
    const r = new MediaRecorder(stream.current, mimeType ? { mimeType } : undefined);
    chunks.current = [];
    r.ondataavailable = (e) => e.data.size > 0 && chunks.current.push(e.data);
    r.onstop = () => {
      const duration = (Date.now() - startedAt.current) / 1000;
      const blob = new Blob(chunks.current, { type: r.mimeType || mimeType || "audio/webm" });
      cleanup();
      resolveStop.current?.(blob.size > 0 ? { blob, seconds: duration } : null);
      resolveStop.current = null;
    };
    recorder.current = r;
    startedAt.current = Date.now();
    setSeconds(0);
    r.start();
    setRecording(true);
    timer.current = window.setInterval(() => {
      setSeconds(Math.floor((Date.now() - startedAt.current) / 1000));
    }, 250);
  }, [cleanup, stop]);

  return { recording, seconds, error, start, finish: () => stop(true), cancel: () => stop(false) };
}
