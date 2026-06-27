import Link from "next/link";
import { ArrowRight, Database, FileText, MessageSquareText } from "lucide-react";
import { UploadPanel } from "@/components/UploadPanel";

export default function HomePage() {
  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 lg:grid-cols-[1.05fr_0.95fr]">
      <section className="py-5">
        <p className="eyebrow">Agentic paper analysis</p>
        <h1 className="mt-4 max-w-3xl text-4xl font-semibold leading-tight text-ink md:text-6xl">
          ResearchPilot AI turns dense PDFs into cited technical intelligence.
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-8 text-muted">
          Upload a paper, index its sections with ChromaDB, generate a structured analysis, then chat with the paper using retrieved citations by page and section.
        </p>
        <div className="mt-8 grid gap-3 sm:grid-cols-3">
          {[
            { icon: FileText, text: "PDF extraction with page-aware chunks" },
            { icon: Database, text: "Large embeddings and Chroma retrieval" },
            { icon: MessageSquareText, text: "RAG answers with citations" }
          ].map((item) => (
            <div key={item.text} className="surface p-4 transition hover:border-accent/45 hover:bg-panel2/80">
              <item.icon className="h-5 w-5 text-gold" aria-hidden />
              <p className="mt-3 text-sm leading-6 text-ink">{item.text}</p>
            </div>
          ))}
        </div>
        <Link className="secondary-button mt-8 px-4 py-3" href="/papers">
          Open dashboard
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </section>
      <UploadPanel />
    </div>
  );
}
