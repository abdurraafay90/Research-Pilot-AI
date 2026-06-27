"use client";

import { useEffect, useMemo, useState } from "react";
import { BookOpenText, GitCompareArrows, Loader2, Sparkles } from "lucide-react";
import { comparePapers, generateLiteratureReview, listPapers } from "@/lib/api";
import type { ComparisonResponse, JsonValue, LiteratureReviewResponse, PaperListItem } from "@/lib/types";
import { StatusBadge } from "@/components/StatusBadge";

function renderValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "Not clearly specified.";
  if (Array.isArray(value)) return value.map(renderValue).join("; ");
  if (typeof value === "object") {
    return Object.entries(value)
      .map(([key, nestedValue]) => `${key.replace(/_/g, " ")}: ${renderValue(nestedValue)}`)
      .join("; ");
  }
  return String(value);
}

function JsonPanel({ title, value }: { title: string; value: JsonValue | undefined }) {
  return (
    <section className="surface p-5">
      <h2 className="text-lg font-semibold text-ink">{title}</h2>
      <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-muted">{renderValue(value)}</p>
    </section>
  );
}

export default function ComparePage() {
  const [papers, setPapers] = useState<PaperListItem[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState<"compare" | "review" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [comparison, setComparison] = useState<ComparisonResponse["comparison"] | null>(null);
  const [review, setReview] = useState<LiteratureReviewResponse["literature_review"] | null>(null);

  const selectedCount = selected.length;
  const canRun = selectedCount >= 2 && !working;

  const selectedTitles = useMemo(
    () => papers.filter((paper) => selected.includes(paper.id)).map((paper) => paper.title || paper.file_name),
    [papers, selected]
  );

  useEffect(() => {
    listPapers()
      .then(setPapers)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load papers."))
      .finally(() => setLoading(false));
  }, []);

  function toggle(id: string) {
    setSelected((items) => (items.includes(id) ? items.filter((item) => item !== id) : [...items, id]));
  }

  async function runComparison() {
    if (!canRun) return;
    setWorking("compare");
    setError(null);
    try {
      const response = await comparePapers(selected);
      setComparison(response.comparison);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Comparison failed.");
    } finally {
      setWorking(null);
    }
  }

  async function runLiteratureReview() {
    if (!canRun) return;
    setWorking("review");
    setError(null);
    try {
      const response = await generateLiteratureReview(selected);
      setReview(response.literature_review);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Literature review failed.");
    } finally {
      setWorking(null);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="surface mb-6 p-5">
        <p className="eyebrow">Synthesis workspace</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold text-ink">Compare papers</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
              Select two or more indexed papers to generate an agentic comparison table and a literature review synthesis.
            </p>
          </div>
          <span className="meta-pill">{selectedCount} selected</span>
        </div>
      </div>

      {error && <p className="mb-5 rounded border border-coral/30 bg-coral/10 px-3 py-2 text-sm text-coral">{error}</p>}

      <section className="surface overflow-hidden">
        {loading ? (
          <p className="p-5 text-sm text-muted">Loading papers...</p>
        ) : papers.length < 2 ? (
          <div className="p-5 text-sm leading-6 text-muted">
            Upload and analyze at least two papers before using comparison mode.
          </div>
        ) : (
          <div className="divide-y divide-line/70">
            {papers.map((paper) => (
              <label key={paper.id} className="grid cursor-pointer gap-4 p-5 transition hover:bg-white/[0.035] md:grid-cols-[auto_1fr_auto]">
                <input
                  className="mt-1 h-4 w-4 accent-accent"
                  type="checkbox"
                  checked={selected.includes(paper.id)}
                  onChange={() => toggle(paper.id)}
                />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-semibold text-ink">{paper.title || paper.file_name}</h2>
                    <StatusBadge status={paper.analysis_status} />
                  </div>
                  <p className="mt-1 text-sm text-muted">{paper.file_name}</p>
                </div>
                <p className="text-xs text-muted">{new Date(paper.upload_time).toLocaleString()}</p>
              </label>
            ))}
          </div>
        )}
      </section>

      <div className="mt-5 flex flex-wrap gap-2">
        <button className="primary-button px-4 py-2 text-sm" disabled={!canRun} onClick={runComparison}>
          {working === "compare" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <GitCompareArrows className="h-4 w-4" aria-hidden />}
          Generate comparison
        </button>
        <button className="secondary-button" disabled={!canRun} onClick={runLiteratureReview}>
          {working === "review" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <BookOpenText className="h-4 w-4" aria-hidden />}
          Literature review
        </button>
      </div>

      {selectedTitles.length > 0 && (
        <p className="mt-3 text-xs text-muted">Selected: {selectedTitles.join(" | ")}</p>
      )}

      {comparison && (
        <section className="surface mt-8 overflow-hidden">
          <div className="flex items-center gap-2 border-b border-line/70 p-5">
            <Sparkles className="h-5 w-5 text-accent" aria-hidden />
            <h2 className="text-lg font-semibold text-ink">Comparison table</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] text-left text-sm">
              <thead className="bg-white/[0.035] text-xs uppercase tracking-normal text-muted">
                <tr>
                  {["Paper", "Problem", "Method", "Dataset", "Metrics", "Main Results", "Limitations", "Best Use Case"].map((header) => (
                    <th key={header} className="border-b border-line/70 px-4 py-3 font-semibold">{header}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line/70">
                {(comparison.comparison_table || []).map((row, index) => (
                  <tr key={index} className="align-top">
                    <td className="px-4 py-3 font-medium text-ink">{renderValue(row.paper)}</td>
                    <td className="px-4 py-3 text-muted">{renderValue(row.problem)}</td>
                    <td className="px-4 py-3 text-muted">{renderValue(row.method)}</td>
                    <td className="px-4 py-3 text-muted">{renderValue(row.dataset)}</td>
                    <td className="px-4 py-3 text-muted">{renderValue(row.metrics)}</td>
                    <td className="px-4 py-3 text-muted">{renderValue(row.main_results)}</td>
                    <td className="px-4 py-3 text-muted">{renderValue(row.limitations)}</td>
                    <td className="px-4 py-3 text-muted">{renderValue(row.best_use_case)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {comparison.cross_paper_takeaways && (
            <div className="border-t border-line/70 p-5">
              <h3 className="text-sm font-semibold text-ink">Cross-paper takeaways</h3>
              <p className="mt-2 text-sm leading-6 text-muted">{renderValue(comparison.cross_paper_takeaways)}</p>
            </div>
          )}
        </section>
      )}

      {review && (
        <div className="mt-8 grid gap-5 lg:grid-cols-3">
          <JsonPanel title="Related Work Paragraph" value={review.related_work_paragraph} />
          <JsonPanel title="Research Gap" value={review.research_gap} />
          <JsonPanel title="Future Direction" value={review.possible_future_research_direction} />
          <div className="lg:col-span-3">
            <JsonPanel title="Supporting Citations" value={review.supporting_citations} />
          </div>
        </div>
      )}
    </div>
  );
}
