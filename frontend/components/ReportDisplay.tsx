"use client";

import { Clipboard, Download } from "lucide-react";
import type { ResearchReport } from "@/lib/types";
import { reportToMarkdown } from "@/lib/reportMarkdown";

const groups = [
  { title: "Metadata", keys: ["title", "authors", "year", "venue"] },
  { title: "Summary", keys: ["one_line_summary", "abstract_summary", "plain_english_summary", "technical_summary"] },
  { title: "Problem", keys: ["problem_statement", "key_contributions"] },
  { title: "Methodology", keys: ["methodology", "system_architecture_or_algorithm"] },
  { title: "Experiments", keys: ["datasets", "experiments", "metrics"] },
  { title: "Results", keys: ["main_results"] },
  { title: "Limitations", keys: ["limitations_stated", "limitations_inferred"] },
  { title: "Future Work", keys: ["future_work_stated", "future_work_suggested"] },
  { title: "Related Papers", keys: ["related_papers_or_references"] },
  { title: "Implementation Notes", keys: ["implementation_notes"] },
  { title: "Relevance Score", keys: ["relevance_to_robotics_embodied_ai_edge_ai", "overall_relevance_score_out_of_10"] },
  { title: "Quality Check", keys: ["quality_assessment"] },
  { title: "Source Hints", keys: ["source_hints"] }
];

const labels: Record<string, string> = {
  title: "Title",
  authors: "Authors",
  year: "Year",
  venue: "Venue",
  abstract_summary: "Abstract Summary",
  one_line_summary: "One Line Summary",
  plain_english_summary: "Plain English Summary",
  technical_summary: "Technical Summary",
  problem_statement: "Problem Statement",
  key_contributions: "Key Contributions",
  methodology: "Methodology",
  system_architecture_or_algorithm: "System Architecture or Algorithm",
  datasets: "Datasets",
  experiments: "Experiments",
  metrics: "Metrics",
  main_results: "Main Results",
  limitations_stated: "Stated by the Paper",
  limitations_inferred: "Inferred by the Agent",
  future_work_stated: "Stated Future Work",
  future_work_suggested: "Suggested Future Work",
  related_papers_or_references: "References and Related Work",
  implementation_notes: "Implementation Notes",
  relevance_to_robotics_embodied_ai_edge_ai: "Relevance",
  overall_relevance_score_out_of_10: "Score out of 10",
  quality_assessment: "Report Quality Assessment",
  source_hints: "Source Sections and Pages"
};

function humanizeKey(key: string): string {
  return key
    .replace(/_/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function PrimitiveValue({ value }: { value: string | number | boolean }) {
  return <span>{String(value)}</span>;
}

function Value({ value }: { value: unknown }) {
  if (value === null || value === undefined || value === "") {
    return <p className="mt-1 text-sm text-muted">Not clearly specified in the paper.</p>;
  }

  if (Array.isArray(value)) {
    return value.length ? (
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 text-ink">
        {value.map((item, index) => (
          <li key={index}>
            <Value value={item} />
          </li>
        ))}
      </ul>
    ) : (
      <p className="mt-1 text-sm text-muted">Not clearly specified in the paper.</p>
    );
  }

  if (typeof value === "object") {
    return (
      <dl className="mt-2 space-y-2 text-sm leading-6 text-ink">
        {Object.entries(value).map(([key, nestedValue]) => (
          <div key={key}>
            <dt className="font-medium text-muted">{humanizeKey(key)}</dt>
            <dd className="whitespace-pre-wrap">
              <Value value={nestedValue} />
            </dd>
          </div>
        ))}
      </dl>
    );
  }

  return (
    <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-ink">
      <PrimitiveValue value={value as string | number | boolean} />
    </p>
  );
}

export function ReportDisplay({ report }: { report: ResearchReport }) {
  const markdown = reportToMarkdown(report);

  function exportMarkdown() {
    const blob = new Blob([markdown], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "researchpilot-report.md";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <button
          className="secondary-button"
          onClick={() => navigator.clipboard.writeText(markdown)}
        >
          <Clipboard className="h-4 w-4" aria-hidden />
          Copy markdown
        </button>
        <button
          className="secondary-button"
          onClick={exportMarkdown}
        >
          <Download className="h-4 w-4" aria-hidden />
          Export .md
        </button>
      </div>
      {groups.map((group) => (
        <section key={group.title} className="surface p-5 transition hover:border-accent/30">
          <div className="flex items-center gap-3">
            <span className="h-2 w-2 rounded bg-accent shadow-glow" />
            <h2 className="text-lg font-semibold text-ink">{group.title}</h2>
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {group.keys.map((key) => (
              <div key={key} className={`border-l border-accent/25 pl-4 ${key.includes("summary") || key.includes("methodology") ? "md:col-span-2" : ""}`}>
                <h3 className="text-xs font-semibold uppercase tracking-normal text-accent/85">{labels[key] || key}</h3>
                <Value value={report[key]} />
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
