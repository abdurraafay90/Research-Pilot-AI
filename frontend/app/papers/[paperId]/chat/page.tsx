"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { FileText } from "lucide-react";
import { getPaper } from "@/lib/api";
import type { PaperDetail } from "@/lib/types";
import { ChatWindow } from "@/components/ChatWindow";
import { StatusBadge } from "@/components/StatusBadge";

export default function ChatPage({ params }: { params: Promise<{ paperId: string }> }) {
  const { paperId } = use(params);
  const [paper, setPaper] = useState<PaperDetail | null>(null);

  useEffect(() => {
    getPaper(paperId).then(setPaper).catch(() => setPaper(null));
  }, [paperId]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="surface mb-6 flex flex-wrap items-start justify-between gap-4 p-5">
        <div>
          <h1 className="text-3xl font-semibold text-ink">{paper?.title || paper?.file_name || "Paper chat"}</h1>
          {paper && (
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted">
              <StatusBadge status={paper.analysis_status} />
              <span className="meta-pill">{paper.chunk_count} indexed chunks</span>
            </div>
          )}
        </div>
        <Link className="secondary-button" href={`/papers/${paperId}/report`}>
          <FileText className="h-4 w-4" aria-hidden />
          View report
        </Link>
      </div>
      <ChatWindow paperId={paperId} />
    </div>
  );
}
