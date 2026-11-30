import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ReportRecognition } from "../utils/reportMedia";
import { VoiceReport } from "./VoiceReport";

let recognition: ReportRecognition;
const stopTrack = vi.fn();
const getUserMedia = vi.fn();
const drawImage = vi.fn();
const photoUrl = "data:image/jpeg;base64,AAAA";

beforeEach(() => {
  recognition = {
    lang: "",
    continuous: false,
    interimResults: false,
    onstart: null,
    onend: null,
    onerror: null,
    onresult: null,
    start: vi.fn(() => recognition.onstart?.()),
    abort: vi.fn(),
  };
  vi.stubGlobal("SpeechRecognition", class { constructor() { return recognition; } });
  vi.stubGlobal("navigator", Object.create(navigator, { mediaDevices: { value: { getUserMedia } } }));
  getUserMedia.mockResolvedValue({ getTracks: () => [{ stop: stopTrack }] });
  vi.spyOn(HTMLVideoElement.prototype, "videoWidth", "get").mockReturnValue(1280);
  vi.spyOn(HTMLVideoElement.prototype, "videoHeight", "get").mockReturnValue(720);
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage } as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue(photoUrl);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

function say(transcript: string, isFinal = true) {
  act(() => recognition.onresult?.({ resultIndex: 0, results: [{ isFinal, 0: { transcript } }] }));
}

it("keeps speech before the wake phrase out of the textbox and captures a still after the final report", async () => {
  render(<VoiceReport />);
  fireEvent.click(screen.getByRole("button", { name: "Enable Hey Rovo" }));
  const textbox = screen.getByRole("textbox", { name: "Report transcript" });
  say("Can you hear me?");
  expect(textbox).toHaveValue("");
  expect(getUserMedia).not.toHaveBeenCalled();

  say("Hey Rovo");
  say("यहाँ बड़ा", false);
  expect(textbox).toHaveValue("यहाँ बड़ा");
  expect(getUserMedia).not.toHaveBeenCalled();

  say("यहाँ बड़ा गड्ढा है।");
  expect(textbox).toHaveValue("यहाँ बड़ा गड्ढा है।");
  expect(await screen.findByRole("img", { name: /still image captured/i })).toHaveAttribute("src", photoUrl);
  expect(drawImage).toHaveBeenCalledOnce();
  expect(stopTrack).toHaveBeenCalledOnce();
  expect(recognition.abort).toHaveBeenCalledOnce();
});

it("keeps a single-utterance report when the camera is denied, then lets the user retry", async () => {
  getUserMedia.mockRejectedValueOnce(new DOMException("Denied", "NotAllowedError"));
  render(<VoiceReport />);
  fireEvent.click(screen.getByRole("button", { name: "Enable Hey Rovo" }));
  say("हे रोवो, यहाँ बड़ा गड्ढा है।");
  expect(screen.getByRole("textbox")).toHaveValue("यहाँ बड़ा गड्ढा है।");
  expect(await screen.findByRole("alert")).toHaveTextContent("Allow camera access");

  fireEvent.click(screen.getByRole("button", { name: "Capture photo" }));
  expect(await screen.findByRole("img", { name: /still image captured/i })).toBeInTheDocument();
});

it("releases the wake microphone, focuses the textbox for Flow, and captures on pasted dictation", async () => {
  render(<VoiceReport />);
  fireEvent.change(screen.getByRole("combobox", { name: "Dictation" }), { target: { value: "wispr" } });
  fireEvent.click(screen.getByRole("button", { name: "Enable Hey Rovo" }));
  say("Hey Rovo");

  const textbox = screen.getByRole("textbox");
  expect(textbox).toHaveFocus();
  expect(recognition.abort).toHaveBeenCalledOnce();
  expect(getUserMedia).not.toHaveBeenCalled();

  fireEvent.paste(textbox, { clipboardData: { getData: () => "Yahan bada khadda hai." } });
  expect(textbox).toHaveValue("Yahan bada khadda hai.");
  expect(await screen.findByRole("img", { name: /still image captured/i })).toBeInTheDocument();
});

it("releases a late camera stream when the user resets while permission is pending", async () => {
  let grantCamera!: (stream: { getTracks: () => { stop: () => void }[] }) => void;
  getUserMedia.mockReturnValueOnce(new Promise((resolve) => { grantCamera = resolve; }));
  render(<VoiceReport />);
  fireEvent.click(screen.getByRole("button", { name: "Capture photo" }));
  fireEvent.click(screen.getByRole("button", { name: "Reset report" }));
  grantCamera({ getTracks: () => [{ stop: stopTrack }] });

  await waitFor(() => expect(stopTrack).toHaveBeenCalledOnce());
  expect(drawImage).not.toHaveBeenCalled();
});
