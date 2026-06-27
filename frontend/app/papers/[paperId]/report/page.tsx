"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { MessageSquareText, WandSparkles } from "lucide-react";
import { analyzePaper, getPaper } from "@/lib/api";
import type { PaperDetail, ResearchReport } from "@/lib/types";
import { ReportDisplay } from "@/components/ReportDisplay";
import { StatusBadge } from "@/components/StatusBadge";

export default function ReportPage({ params }: { params: Promise<{ paperId: string }> }) {
  const { paperId } = use(params);
  const [paper, setPaper] = useState<PaperDetail | null>(null);
  const [report, setReport] = useState<ResearchReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const detail = await getPaper(paperId);
      setPaper(detail);
      setReport(detail.latest_report || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load report.");
    } finally {
      setLoading(false);
    }
  }

  async function runAnalysis() {
    setAnalyzing(true);
    setError(null);
    try {
      const response = await analyzePaper(paperId);
      setReport(response.report as ResearchReport);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Analysis failed.");
    } finally {
      setAnalyzing(false);
    }
  }

  useEffect(() => {
    load();
  }, [paperId]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="surface mb-6 flex flex-wrap items-start justify-between gap-4 p-5">
        <div>
          <h1 className="text-3xl font-semibold text-ink">{paper?.title || paper?.file_name || "Report"}</h1>
          {paper && (
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted">
              <StatusBadge status={paper.analysis_status} />
              <span className="meta-pill">{paper.page_count} pages</span>
              <span className="meta-pill">{paper.chunk_count} chunks</span>
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="primary-button px-3 py-2 text-sm" onClick={runAnalysis} disabled={analyzing}>
            <WandSparkles className="h-4 w-4" aria-hidden />
            {analyzing ? "Analyzing" : report ? "Regenerate" : "Analyze"}
          </button>
          <Link className="secondary-button" href={`/papers/${paperId}/chat`}>
            <MessageSquareText className="h-4 w-4" aria-hidden />
            Chat
          </Link>
        </div>
      </div>
      {error && <p className="mb-5 rounded border border-coral/30 bg-coral/10 px-3 py-2 text-sm text-coral">{error}</p>}
      {loading ? <p className="text-sm text-muted">Loading report...</p> : report ? <ReportDisplay report={report} /> : <p className="surface p-5 text-sm text-muted">No report generated yet.</p>}
    </div>
  );
}
