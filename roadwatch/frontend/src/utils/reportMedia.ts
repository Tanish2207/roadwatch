interface RecognitionResult {
  isFinal: boolean;
  [index: number]: { transcript: string };
}

export interface ReportRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onresult: ((event: { resultIndex: number; results: ArrayLike<RecognitionResult> }) => void) | null;
  start(): void;
  abort(): void;
}

export function getRecognition() {
  const browser = window as Window & {
    SpeechRecognition?: new () => ReportRecognition;
    webkitSpeechRecognition?: new () => ReportRecognition;
  };
  const Recognition = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
  return Recognition ? new Recognition() : null;
}

export function textAfterWakePhrase(text: string): string | null {
  const wake = /(?:^|[^\p{L}\p{M}\p{N}])(?:hey[\s,.-]+(?:rovo|rowo|robo)|(?:हे|हेय)[\s,.-]+(?:रोवो|रोवॉ|रोबो))(?=$|[^\p{L}\p{M}\p{N}])/iu;
  const match = wake.exec(text);
  return match ? text.slice(match.index + match[0].length).replace(/^[\s,.:!?\-।…]+/u, "").trim() : null;
}

export function releaseRecognition(recognition: ReportRecognition) {
  recognition.onstart = null;
  recognition.onend = null;
  recognition.onerror = null;
  recognition.onresult = null;
  recognition.abort();
}

export function speechError(error: string) {
  switch (error) {
    case "not-allowed":
    case "service-not-allowed":
      return "Allow microphone access in your browser, then enable Hey Rovo again.";
    case "audio-capture":
      return "The browser couldn’t access a microphone. Check your audio input.";
    case "network":
      return "Browser speech recognition couldn’t connect. Check your connection or use the Wispr Flow shortcut.";
    default:
      return "Browser speech recognition stopped. Enable Hey Rovo to try again.";
  }
}

function waitForPlayback(video: HTMLVideoElement, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    function finish(error?: unknown) {
      window.clearTimeout(timeout);
      signal.removeEventListener("abort", cancel);
      if (error) reject(error);
      else resolve();
    }

    const cancel = () => finish(signal.reason);
    const timeout = window.setTimeout(() => finish(new Error("The camera did not produce a frame.")), 8000);
    signal.addEventListener("abort", cancel, { once: true });
    video.play().then(() => finish(), finish);
  });
}

export async function captureCameraPhoto(video: HTMLVideoElement, signal: AbortSignal): Promise<string> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error("Camera access requires localhost or an HTTPS page in a supported browser.");
  }

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } },
  });
  const stop = () => {
    stream.getTracks().forEach((track) => track.stop());
    if (video.srcObject === stream) video.srcObject = null;
  };

  try {
    signal.throwIfAborted();
    signal.addEventListener("abort", stop, { once: true });
    video.srcObject = stream;
    await waitForPlayback(video, signal);
    signal.throwIfAborted();

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context || !canvas.width || !canvas.height) throw new Error("The camera did not produce a frame.");
    context.drawImage(video, 0, 0);
    return canvas.toDataURL("image/jpeg", 0.9);
  } finally {
    signal.removeEventListener("abort", stop);
    stop();
  }
}

export function cameraError(error: unknown) {
  const knownError = error instanceof DOMException || error instanceof Error ? error : null;
  const name = knownError?.name;
  if (name === "NotAllowedError") return "Allow camera access, then select Capture photo to retry.";
  if (name === "NotFoundError") return "No camera was found. Connect one and try again.";
  if (name === "NotReadableError") return "The camera is unavailable. Close any other app using it and try again.";
  return knownError?.message || "Camera capture failed. Try again.";
}
