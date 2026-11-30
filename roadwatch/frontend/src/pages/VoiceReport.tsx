import { Camera, ChevronDown, Mic, MicOff, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ClipboardEvent } from "react";
import {
  cameraError,
  captureCameraPhoto,
  getRecognition,
  releaseRecognition,
  speechError,
  textAfterWakePhrase,
  type ReportRecognition,
} from "../utils/reportMedia";

type Mode = "browser" | "wispr";
type Phase = "idle" | "starting" | "wake" | "dictating" | "wispr";

const STATUS: Record<Phase, string> = {
  idle: "Microphone off",
  starting: "Starting microphone…",
  wake: "Listening for Hey Rovo…",
  dictating: "Listening to your report…",
  wispr: "Ready for Wispr Flow",
};

export function VoiceReport() {
  const [mode, setMode] = useState<Mode>("browser");
  const [language, setLanguage] = useState("hi-IN");
  const [phase, setPhase] = useState<Phase>("idle");
  const [transcript, setTranscript] = useState("");
  const [voiceError, setVoiceError] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [cameraBusy, setCameraBusy] = useState(false);
  const [photoError, setPhotoError] = useState("");

  const recognitionRef = useRef<ReportRecognition | null>(null);
  const captureRef = useRef<AbortController | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const microphoneActive = phase === "starting" || phase === "wake" || phase === "dictating";
  const busy = phase !== "idle" || cameraBusy;

  useEffect(() => {
    function stopInBackground() {
      if (document.hidden && recognitionRef.current) {
        stopRecognition();
        setPhase("idle");
      }
    }

    document.addEventListener("visibilitychange", stopInBackground);
    return () => {
      document.removeEventListener("visibilitychange", stopInBackground);
      stopRecognition();
      const capture = captureRef.current;
      captureRef.current = null;
      capture?.abort();
    };
  }, []);

  useEffect(() => {
    if (phase === "wispr") textareaRef.current?.focus({ preventScroll: true });
  }, [phase]);

  function stopRecognition() {
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    if (recognition) releaseRecognition(recognition);
  }

  async function takePhoto() {
    const video = videoRef.current;
    if (!video || captureRef.current) return;

    const capture = new AbortController();
    captureRef.current = capture;
    setCameraBusy(true);
    setPhotoError("");
    try {
      const still = await captureCameraPhoto(video, capture.signal);
      if (!capture.signal.aborted) setPhoto(still);
    } catch (error) {
      if (!capture.signal.aborted) setPhotoError(cameraError(error));
    } finally {
      if (captureRef.current === capture) {
        captureRef.current = null;
        setCameraBusy(false);
      }
    }
  }

  function finishReport(text: string) {
    stopRecognition();
    setPhase("idle");
    setTranscript(text);
    void takePhoto();
  }

  function clearDraft() {
    setTranscript("");
    setPhoto(null);
    setVoiceError("");
    setPhotoError("");
  }

  function resetReport() {
    const capture = captureRef.current;
    captureRef.current = null;
    capture?.abort();
    setCameraBusy(false);
    setPhase("idle");
    clearDraft();
  }

  function prepareWispr() {
    stopRecognition();
    setPhase("wispr");
  }

  function toggleListening() {
    if (!microphoneActive) {
      startListening();
      return;
    }
    stopRecognition();
    setPhase("idle");
  }

  function startListening() {
    if (recognitionRef.current || captureRef.current) return;
    const recognition = getRecognition();
    if (!recognition) {
      setVoiceError("This browser doesn’t support speech recognition. Open this page in Chrome or select Wispr Flow.");
      return;
    }

    clearDraft();
    recognitionRef.current = recognition;
    recognition.lang = language;
    recognition.continuous = true;
    recognition.interimResults = true;
    let heardWakePhrase = false;
    let previousWord = "";

    function handleError(message: string) {
      stopRecognition();
      setPhase("idle");
      setVoiceError(message);
    }

    function start() {
      try {
        recognition?.start();
      } catch {
        handleError("Couldn’t start the microphone. Enable Hey Rovo to try again.");
      }
    }

    recognition.onstart = () => setPhase("wake");
    recognition.onerror = ({ error }) => {
      if (error !== "no-speech") handleError(speechError(error));
    };
    recognition.onend = () => {
      if (!heardWakePhrase && !document.hidden) {
        previousWord = "";
        start();
      } else {
        handleError("Listening ended before a complete report was heard. Enable Hey Rovo to try again.");
      }
    };
    recognition.onresult = ({ resultIndex, results }) => {
      for (let index = resultIndex; index < results.length; index++) {
        const result = results[index];
        const text = result[0].transcript.trim();
        if (!text) continue;

        if (heardWakePhrase) {
          if (result.isFinal) {
            finishReport(text);
            return;
          }
          setTranscript(text);
          continue;
        }

        if (!result.isFinal) continue;
        const report = textAfterWakePhrase(`${previousWord} ${text}`);
        previousWord = text.split(/\s+/).at(-1) ?? "";
        if (report === null) continue;

        heardWakePhrase = true;
        if (mode === "wispr") {
          prepareWispr();
          return;
        }
        if (report) {
          finishReport(report);
          return;
        }
        setPhase("dictating");
      }
    };

    setPhase("starting");
    start();
  }

  function acceptWisprPaste(event: ClipboardEvent<HTMLTextAreaElement>) {
    if (phase !== "wispr") return;
    const text = event.clipboardData.getData("text/plain").trim();
    if (!text) return;
    event.preventDefault();
    finishReport(text);
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 pb-2">
      <header className="nb-card flex flex-col items-start gap-3 bg-[#141b2d] p-5 text-white sm:p-7">
        <h1 className="nb-page-title flex items-center gap-3">
          <Mic size={28} className="shrink-0 text-accent-yellow" aria-hidden /> Voice Report
        </h1>
        <p className="max-w-2xl leading-relaxed text-slate-100">
          Say <strong>“Hey Rovo”</strong>, then describe the pothole. The demo fills in your report and takes one photo with your camera.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.16fr)_minmax(0,1fr)]">
        <section className="nb-card flex min-w-0 flex-col gap-4 p-4 sm:p-5" aria-labelledby="report-title">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <h2 id="report-title" className="text-xl">Spoken report</h2>
            <span role="status" className={`nb-tag ${microphoneActive ? "bg-accent-mint" : "bg-canvas"}`}>
              {microphoneActive ? <Mic size={13} aria-hidden /> : <MicOff size={13} aria-hidden />}
              {STATUS[phase]}
            </span>
          </div>

          <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2 disabled:opacity-65">
            <label className="flex min-w-0 flex-col gap-1.5">
              <span className="font-display text-sm font-bold">Dictation</span>
              <span className="relative">
                <select className="w-full appearance-none rounded-nb border-2 border-ink bg-surface py-2 pr-9 pl-3" value={mode} onChange={(event) => setMode(event.target.value as Mode)}>
                  <option value="browser">Browser speech</option>
                  <option value="wispr">Wispr Flow desktop</option>
                </select>
                <ChevronDown size={17} className="pointer-events-none absolute inset-y-0 right-3 my-auto" aria-hidden />
              </span>
            </label>
            <label className="flex min-w-0 flex-col gap-1.5">
              <span className="font-display text-sm font-bold">{mode === "wispr" ? "Wake phrase language" : "Speech language"}</span>
              <span className="relative">
                <select className="w-full appearance-none rounded-nb border-2 border-ink bg-surface py-2 pr-9 pl-3" value={language} onChange={(event) => setLanguage(event.target.value)}>
                  <option value="hi-IN" lang="hi">हिन्दी</option>
                  <option value="en-IN">English (India)</option>
                </select>
                <ChevronDown size={17} className="pointer-events-none absolute inset-y-0 right-3 my-auto" aria-hidden />
              </span>
            </label>
          </fieldset>

          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className="nb-btn" disabled={cameraBusy || phase === "wispr"} onClick={toggleListening}>
              {microphoneActive ? <MicOff size={17} aria-hidden /> : <Mic size={17} aria-hidden />}
              {microphoneActive ? "Stop listening" : "Enable Hey Rovo"}
            </button>
            {mode === "wispr" && phase === "idle" && (
              <button type="button" className="nb-btn nb-btn--secondary" disabled={cameraBusy} onClick={() => { clearDraft(); prepareWispr(); }}>
                Focus for Wispr Flow
              </button>
            )}
          </div>

          {mode === "wispr" && (
            <p className="rounded-nb border-2 border-ink bg-accent-blue/20 p-3 text-sm leading-relaxed">
              With Wispr Flow running on Windows, press <kbd className="font-mono font-bold">Ctrl + Win + Space</kbd> once the report box is focused. Speak after Flow’s chime, then press the shortcut again to insert the transcript.
            </p>
          )}
          {voiceError && <p role="alert" className="rounded-nb border-2 border-ink bg-accent-coral/20 p-3 text-sm">{voiceError}</p>}

          <label className="flex flex-col gap-1.5">
            <span className="font-display text-sm font-bold">Report transcript</span>
            <textarea
              ref={textareaRef}
              rows={3}
              className="w-full resize-y rounded-nb border-2 border-ink bg-canvas/50 p-3 leading-relaxed"
              placeholder="Example: यहाँ बड़ा गड्ढा है।"
              value={transcript}
              readOnly={microphoneActive}
              onChange={(event) => setTranscript(event.target.value)}
              onPaste={acceptWisprPaste}
            />
          </label>

          <button type="button" className="nb-btn nb-btn--secondary w-fit" disabled={microphoneActive || (!busy && !transcript && !photo && !voiceError && !photoError)} onClick={resetReport}>
            <RotateCcw size={16} aria-hidden /> Reset report
          </button>
        </section>

        <section className="nb-card flex min-w-0 flex-col gap-4 p-4 sm:p-5" aria-labelledby="photo-title">
          <h2 id="photo-title" className="flex items-center gap-2 text-xl"><Camera size={22} aria-hidden /> Camera photo</h2>
          <div className="relative grid aspect-video place-items-center overflow-hidden rounded-nb border-2 border-ink bg-[#141b2d] text-center text-white">
            <video ref={videoRef} autoPlay playsInline muted className={`absolute inset-0 size-full object-contain ${cameraBusy ? "" : "invisible"}`} aria-hidden />
            {photo && !cameraBusy ? (
              <img src={photo} alt="Still image captured for this report" className="size-full object-contain" />
            ) : (
              <p role="status" className="relative m-3 rounded-nb bg-[#141b2d]/90 px-3 py-2 text-sm">
                {cameraBusy ? "Opening camera and taking a photo…" : "A photo will appear here after dictation."}
              </p>
            )}
          </div>
          {photo && !cameraBusy && !photoError && <p role="status" className="text-sm font-semibold">Photo captured</p>}
          {photoError && <p role="alert" className="text-sm">{photoError}</p>}
          <button type="button" className="nb-btn nb-btn--secondary w-fit" disabled={microphoneActive || cameraBusy} onClick={() => void takePhoto()}>
            <Camera size={17} aria-hidden /> {photo ? "Retake photo" : "Capture photo"}
          </button>
          <p className="text-sm leading-relaxed text-ink/75">
            The photo stays in this tab. Browser speech recognition may send audio to your browser’s speech service.
          </p>
        </section>
      </div>
    </div>
  );
}
