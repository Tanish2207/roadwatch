import { Activity, Cpu, FlaskConical, Menu, TriangleAlert, X } from "lucide-react";
import { usePoll } from "../hooks/usePoll";
import type { HealthResponse, Paginated, JobSummary } from "../types/api";

interface TopBarProps {
  onMenuToggle: () => void;
  menuOpen: boolean;
  demo?: boolean;
}

export function TopBar({ onMenuToggle, menuOpen, demo = false }: TopBarProps) {
  return (
    <header className="sticky top-0 z-20 flex flex-wrap items-center gap-3 border-b-[3px] border-ink bg-canvas px-4 py-3 md:px-8">
      <button
        className="nb-btn nb-btn--secondary !p-2 md:hidden"
        onClick={onMenuToggle}
        aria-label={menuOpen ? "Close menu" : "Open menu"}
      >
        {menuOpen ? <X size={18} /> : <Menu size={18} />}
      </button>

      {demo ? (
        <span className="nb-tag ml-auto bg-accent-blue">
          <FlaskConical size={12} aria-hidden /> Concept demo
        </span>
      ) : (
        <BackendStatus />
      )}
    </header>
  );
}

function BackendStatus() {
  const health = usePoll<HealthResponse>("/health", 5000);
  const jobs = usePoll<Paginated<JobSummary>>("/jobs?page=1&page_size=5", 8000);

  const model = health.data?.model;
  const activeJobs =
    jobs.data?.items.filter((j) => j.status === "queued" || j.status === "processing").length ?? 0;

  return (
    <>
      {health.data && (
        <span className="nb-tag bg-accent-mint">
          <Activity size={12} />
          {health.data.environment === "hosted" ? "SERVER INFERENCE" : "LOCAL INFERENCE"}
        </span>
      )}

      <div className="ml-auto flex flex-wrap items-center gap-2">
        {/* Backend status */}
        <span
          className={`nb-tag ${health.error || health.data?.status !== "ok" ? "bg-accent-coral" : "bg-accent-mint"}`}
        >
          <span
            className={`inline-block h-2 w-2 rounded-full ${
              health.error || health.data?.status !== "ok" ? "bg-ink" : "bg-ink"
            }`}
            aria-hidden
          />
          {health.error ? "BACKEND OFFLINE" : `API ${health.data?.status?.toUpperCase() ?? "…"}`}
        </span>

        {/* Model readiness */}
        {model?.ready && (
          <span className="nb-tag bg-accent-mint">
            <Cpu size={12} /> MODEL READY · {model.filename}
          </span>
        )}

        {/* Processing queue */}
        <span className="nb-tag bg-accent-blue">
          {activeJobs} IN QUEUE
        </span>
      </div>

      {model && !model.ready && (
        <p
          className="flex w-full items-start gap-2 border-[3px] border-ink bg-accent-yellow p-3 text-sm"
          role={model.downloading ? "status" : "alert"}
        >
          {model.downloading ? (
            <Cpu size={18} className="shrink-0" aria-hidden />
          ) : (
            <TriangleAlert size={18} className="shrink-0" aria-hidden />
          )}
          <span>
            {!model.downloading && <strong>Model setup required. </strong>}
            {model.hint}
          </span>
        </p>
      )}
    </>
  );
}
