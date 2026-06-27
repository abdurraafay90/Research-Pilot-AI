"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { GitCompareArrows, MessageSquareText, RefreshCw, Trash2, FileText } from "lucide-react";
import { deletePaper, listPapers } from "@/lib/api";
import type { PaperListItem } from "@/lib/types";
import { StatusBadge } from "@/components/StatusBadge";

export default function PapersPage() {
  const [papers, setPapers] = useState<PaperListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    setLoading(true);
    setError(null);
    try {
      setPapers(await listPapers());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load papers.");
    } finally {
      setLoading(false);
    }
  }

  async function remove(id: string) {
    await deletePaper(id);
    setPapers((items) => items.filter((paper) => paper.id !== id));
  }

  useEffect(() => {
    refresh();
  }, []);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold text-ink">Papers</h1>
          <p className="mt-1 text-sm text-muted">Uploaded papers, generated reports, and paper chat sessions.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link className="secondary-button" href="/compare">
            <GitCompareArrows className="h-4 w-4" aria-hidden />
            Compare papers
          </Link>
          <button className="secondary-button" onClick={refresh}>
            <RefreshCw className="h-4 w-4" aria-hidden />
            Refresh
          </button>
        </div>
      </div>

      {error && <p className="mt-5 rounded border border-coral/30 bg-coral/10 px-3 py-2 text-sm text-coral">{error}</p>}
      <section className="surface mt-6 overflow-hidden">
        {loading ? (
          <p className="p-5 text-sm text-muted">Loading papers...</p>
        ) : papers.length === 0 ? (
          <p className="p-5 text-sm text-muted">No papers uploaded yet.</p>
        ) : (
          <div className="divide-y divide-line/70">
            {papers.map((paper) => (
              <article key={paper.id} className="grid gap-4 p-5 transition hover:bg-white/[0.035] lg:grid-cols-[1fr_auto]">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-semibold text-ink">{paper.title || paper.file_name}</h2>
                    <StatusBadge status={paper.analysis_status} />
                  </div>
                  <p className="mt-1 text-sm text-muted">{paper.file_name}</p>
                  <p className="mt-1 text-xs text-muted">{new Date(paper.upload_time).toLocaleString()}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Link className="secondary-button" href={`/papers/${paper.id}/report`}>
                    <FileText className="h-4 w-4" aria-hidden />
                    View report
                  </Link>
                  <Link className="secondary-button" href={`/papers/${paper.id}/chat`}>
                    <MessageSquareText className="h-4 w-4" aria-hidden />
                    Chat
                  </Link>
                  <button className="danger-button" onClick={() => remove(paper.id)}>
                    <Trash2 className="h-4 w-4" aria-hidden />
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
