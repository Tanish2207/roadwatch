import {
  AudioLines,
  ChevronDown,
  Coffee,
  MapPin,
  MessageSquare,
  MoonStar,
  Pause,
  Play,
  RotateCcw,
  TriangleAlert,
} from "lucide-react";
import { useEffect, useState } from "react";
import { LANGUAGES, SCENARIOS, type DemoLanguage, type DemoScenario } from "./nightCompanionScript";
import "../styles/night-companion.css";

const SCENARIO_STYLES = {
  conversation: { icon: MessageSquare, color: "bg-accent-blue/35" },
  hazard: { icon: TriangleAlert, color: "bg-accent-yellow/50" },
  rest: { icon: Coffee, color: "bg-accent-coral/25" },
};
const SCENARIO_IDS = Object.keys(SCENARIO_STYLES) as DemoScenario[];
const REPLY_DELAY_MS = 900;

type Playback = "ready" | "running" | "paused";

const PLAYBACK_LABELS: Record<Playback, string> = {
  ready: "Script preview",
  running: "Demo active",
  paused: "Demo paused",
};

export function NightCompanion() {
  const [language, setLanguage] = useState<DemoLanguage>("en");
  const [scenario, setScenario] = useState<DemoScenario>("conversation");
  const [playback, setPlayback] = useState<Playback>("ready");
  const [replyPending, setReplyPending] = useState(false);

  const scene = SCENARIOS[scenario];
  const { driver, rovo } = scene.dialogue[language];
  const { icon: ScenarioIcon, color } = SCENARIO_STYLES[scenario];
  const playbackAction = {
    ready: "Start demo drive",
    running: "Pause demo",
    paused: "Resume demo",
  }[playback];

  useEffect(() => {
    if (playback !== "running" || !replyPending) return;
    const timer = window.setTimeout(() => setReplyPending(false), REPLY_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [playback, replyPending, scenario]);

  function togglePlayback() {
    if (playback === "ready") setReplyPending(true);
    setPlayback(playback === "running" ? "paused" : "running");
  }

  function selectScenario(id: DemoScenario) {
    if (id === scenario) return;
    setScenario(id);
    setReplyPending(playback !== "ready");
  }

  function reset() {
    setPlayback("ready");
    setScenario("conversation");
    setLanguage("en");
    setReplyPending(false);
  }

  return (
    <div className="mx-auto flex w-full max-w-[90rem] flex-col gap-6 pb-2">
      <header className="night-companion-hero nb-card flex min-h-80 flex-col justify-between gap-8 p-6 sm:p-9">
        <div className="max-w-lg">
          <p className="mb-3 flex items-center gap-2 font-mono text-sm font-bold uppercase tracking-widest text-accent-yellow">
            <MoonStar size={17} aria-hidden /> Rovo voice companion
          </p>
          <h1 className="text-[clamp(2.45rem,5vw,4.5rem)] leading-[0.98] tracking-[-0.055em]">
            Night driving<br />companion.
          </h1>
          <p className="mt-4 max-w-sm leading-relaxed text-slate-100">
            A voice companion for solo drivers on long night journeys.
          </p>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-x-5 gap-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              className="nb-btn"
              onClick={togglePlayback}
            >
              {playback === "running" ? <Pause size={17} aria-hidden /> : <Play size={17} aria-hidden />}
              {playbackAction}
            </button>
            <button
              type="button"
              className="nb-btn nb-btn--secondary"
              onClick={reset}
              disabled={playback === "ready" && scenario === "conversation" && language === "en"}
            >
              <RotateCcw size={16} aria-hidden /> Reset
            </button>
          </div>
          <div className="flex items-center gap-3 border border-white/30 bg-[#080d1e]/85 px-3 py-2.5">
            <MapPin size={19} className="shrink-0 text-accent-yellow" aria-hidden />
            <div>
              <p className="font-display text-sm font-bold">Mumbai to Pune</p>
              <p className="font-mono text-xs text-slate-200">Sample trip · 10:40 p.m.</p>
            </div>
          </div>
        </div>
      </header>

      <div className="grid items-stretch gap-6 lg:grid-cols-[minmax(16.5rem,0.86fr)_minmax(0,1.55fr)]">
        <section className="nb-card flex flex-col gap-4 p-4 sm:p-5" aria-labelledby="companion-controls">
          <h2 id="companion-controls" className="text-xl">Try a scenario</h2>

          <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-1" role="group" aria-label="Demo scenarios">
            {SCENARIO_IDS.map((id) => {
              const selected = id === scenario;
              const { icon: Icon, color: iconColor } = SCENARIO_STYLES[id];

              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => selectScenario(id)}
                  className={`flex min-w-0 items-center gap-3 rounded-nb border-2 border-ink p-2.5 text-left transition-colors sm:flex-col sm:items-start lg:flex-row lg:items-center ${
                    selected ? "bg-accent-yellow shadow-nb-sm" : "bg-canvas/65 hover:bg-canvas"
                  }`}
                >
                  <span className={`grid size-9 shrink-0 place-items-center rounded-nb border-2 border-ink ${selected ? "bg-surface" : iconColor}`}>
                    <Icon size={17} aria-hidden />
                  </span>
                  <span>
                    <span className="block font-display font-bold leading-tight">{SCENARIOS[id].title}</span>
                    <span className="mt-0.5 block text-sm leading-snug text-ink/75">{SCENARIOS[id].description}</span>
                  </span>
                </button>
              );
            })}
          </div>

          <label className="mt-auto block border-t-2 border-ink/15 pt-4">
            <span className="mb-1.5 block font-display text-sm font-bold">Conversation language</span>
            <span className="relative block">
              <select
                className="w-full appearance-none rounded-nb border-2 border-ink bg-surface py-2 pr-9 pl-3 text-base"
                value={language}
                onChange={(event) => setLanguage(event.target.value as DemoLanguage)}
              >
                {Object.entries(LANGUAGES).map(([id, label]) => (
                  <option key={id} value={id} lang={id}>{label}</option>
                ))}
              </select>
              <ChevronDown size={17} className="pointer-events-none absolute inset-y-0 right-3 my-auto" aria-hidden />
            </span>
          </label>
        </section>

        <section className="nb-card flex min-w-0 flex-col overflow-hidden" aria-labelledby="companion-preview">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b-[3px] border-ink bg-[#141b2d] px-4 py-3.5 text-white sm:px-5">
            <div className="flex items-center gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-nb bg-accent-yellow text-ink">
                <AudioLines size={21} aria-hidden />
              </span>
              <h2 id="companion-preview" className="text-xl">Conversation preview</h2>
            </div>
            <span className={`rounded-nb px-2.5 py-1 text-sm font-semibold text-ink ${
              playback === "running" ? "bg-accent-mint" : "bg-slate-100"
            }`} role="status">
              {PLAYBACK_LABELS[playback]}
            </span>
          </div>

          <div className={`flex flex-1 flex-col gap-4 bg-canvas/45 p-4 sm:px-5 sm:py-5 ${playback === "paused" ? "opacity-75" : ""}`} aria-live="polite" aria-atomic="true">
            <div className="self-end rounded-nb border-2 border-ink bg-surface px-3.5 py-2.5 sm:max-w-[85%]">
              <p className="font-mono text-xs font-bold uppercase tracking-wider text-ink/70">Amit · Driver</p>
              <p className="mt-1 leading-relaxed" lang={language}>{driver}</p>
            </div>
            {replyPending ? (
              <p className="flex items-center gap-2 self-start rounded-nb border-2 border-ink bg-surface px-3.5 py-2.5 text-sm">
                <AudioLines size={18} aria-hidden />
                {playback === "paused" ? "Reply paused" : "Rovo is about to reply…"}
              </p>
            ) : (
              <div className={`flex items-start gap-2.5 self-start rounded-nb border-2 border-ink px-3.5 py-2.5 sm:max-w-[90%] ${color}`}>
                <ScenarioIcon size={18} className="mt-0.5 shrink-0" aria-hidden />
                <div>
                  <p className="font-mono text-xs font-bold uppercase tracking-wider text-ink/70">
                    {scenario === "hazard" ? "Rovo · RoadWatch alert" : "Rovo"}
                  </p>
                  <p className="mt-1 leading-relaxed" lang={language}>{rovo}</p>
                </div>
              </div>
            )}
            <p className={`mt-auto border-t border-ink/20 pt-3 text-sm leading-relaxed text-ink/80 ${replyPending ? "invisible" : ""}`}>
              {scene.outcome}
            </p>
          </div>
          <p className="border-t-2 border-ink bg-surface px-4 py-2.5 text-sm text-ink/75 sm:px-5">
            Scripted dialogue. Microphone and location access are off.
          </p>
        </section>
      </div>
    </div>
  );
}
