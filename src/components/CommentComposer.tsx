import { FormEvent, useEffect, useRef, useState } from "react";
import { AudioDraft, Draft } from "../lib/mediaComments";
import { MAX_AUDIO_SECONDS, canRecord, useRecorder } from "../lib/useRecorder";

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

interface Props {
  onSubmit: (draft: Draft) => Promise<void>;
  placeholder?: string;
  submitLabel?: string;
  autoFocus?: boolean;
  onCancel?: () => void;
}

// Un message = du texte, une image ou un GIF, un message vocal, ou un mélange des trois.
export default function CommentComposer({ onSubmit, placeholder = "Write a comment…", submitLabel = "Post", autoFocus, onCancel }: Props) {
  const [text, setText] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [audio, setAudio] = useState<AudioDraft | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const rec = useRecorder();

  useEffect(() => {
    if (!image) return setImageUrl(null);
    const url = URL.createObjectURL(image);
    setImageUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);

  useEffect(() => {
    if (!audio) return setAudioUrl(null);
    const url = URL.createObjectURL(audio.blob);
    setAudioUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [audio]);

  // Limite de durée : l'enregistrement s'arrête tout seul
  useEffect(() => {
    if (rec.recording && rec.seconds >= MAX_AUDIO_SECONDS) void rec.finish().then((a) => a && setAudio(a));
  }, [rec]);

  const empty = text.trim() === "" && !image && !audio;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (empty || busy) return;
    setBusy(true);
    setError(null);
    try {
      await onSubmit({ body: text, image, audio });
      setText("");
      setImage(null);
      setAudio(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function pickFile(file: File | undefined) {
    if (!file) return;
    if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) return setError("Choose a JPG, PNG, WebP or GIF image.");
    if (file.size > MAX_FILE_BYTES) return setError("This file is too large. The limit is 10 MB.");
    setError(null);
    setImage(file);
  }

  return (
    <form className="composer" onSubmit={submit}>
      <textarea
        className="search"
        rows={2}
        maxLength={2000}
        placeholder={placeholder}
        aria-label={placeholder}
        autoFocus={autoFocus}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />

      {imageUrl && (
        <div className="attach">
          <img src={imageUrl} alt="Selected image preview" />
          <button type="button" className="link" onClick={() => setImage(null)}>Remove image</button>
        </div>
      )}
      {audioUrl && audio && (
        <div className="attach">
          <audio controls src={audioUrl} aria-label="Voice message preview" />
          <span className="meta">{clock(Math.round(audio.seconds))}</span>
          <button type="button" className="link" onClick={() => setAudio(null)}>Remove voice message</button>
        </div>
      )}
      {rec.recording && (
        <div className="recording" role="status">
          <span className="rec-dot" aria-hidden="true" />
          Recording {clock(rec.seconds)}
          <button type="button" className="btn" onClick={() => rec.finish().then((a) => a && setAudio(a))}>Stop</button>
          <button type="button" className="link" onClick={() => void rec.cancel()}>Cancel</button>
        </div>
      )}
      {(error || rec.error) && <p className="error" role="alert">{error ?? rec.error}</p>}

      <div className="composer-actions">
        <input
          ref={fileInput}
          type="file"
          hidden
          accept="image/jpeg,image/png,image/webp,image/gif"
          aria-label="Choose an image or GIF"
          onChange={(e) => {
            pickFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <button type="button" className="btn tool" onClick={() => fileInput.current?.click()} aria-label="Add an image or GIF">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="4" width="18" height="16" rx="3" /><circle cx="9" cy="10" r="1.6" /><path d="m21 16-5-5-8 9" />
          </svg>
          Photo / GIF
        </button>
        {canRecord() && !audio && !rec.recording && (
          <button type="button" className="btn tool" onClick={() => void rec.start()} aria-label="Record a voice message">
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
            </svg>
            Voice
          </button>
        )}
        <span className="spacer" />
        {onCancel && (
          <button type="button" className="link" onClick={onCancel}>Cancel</button>
        )}
        <button className="btn primary" disabled={empty || busy || rec.recording}>
          {busy ? "Sending…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
