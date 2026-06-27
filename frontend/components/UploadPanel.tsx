"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileUp, Loader2, WandSparkles } from "lucide-react";
import { analyzePaper, uploadPaper } from "@/lib/api";

const uploadPhases = ["Uploading", "Extracting text", "Chunking", "Embedding"];
const analysisPhases = ["Analyzing", "Checking report quality", "Regenerating weak sections", "Finalizing report"];

export function UploadPanel() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [phase, setPhase] = useState<string>("");

  async function handleUploadAndAnalyze() {
    if (!file) return;
    setLoading(true);
    setError(null);
    let timer: ReturnType<typeof setInterval> | null = null;
    try {
      let phaseIndex = 0;
      setPhase(uploadPhases[phaseIndex]);
      timer = setInterval(() => {
        phaseIndex = Math.min(phaseIndex + 1, uploadPhases.length - 1);
        setPhase(uploadPhases[phaseIndex]);
      }, 1300);
      const uploaded = await uploadPaper(file);
      if (timer) clearInterval(timer);

      phaseIndex = 0;
      setPhase(analysisPhases[phaseIndex]);
      timer = setInterval(() => {
        phaseIndex = Math.min(phaseIndex + 1, analysisPhases.length - 1);
        setPhase(analysisPhases[phaseIndex]);
      }, 1800);
      await analyzePaper(uploaded.paper_id);
      if (timer) clearInterval(timer);
      setPhase("Finalizing report");
      router.push(`/papers/${uploaded.paper_id}/report`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      if (timer) clearInterval(timer);
      setLoading(false);
    }
  }

  return (
    <section className="surface-strong p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <p className="eyebrow">Upload</p>
          <h2 className="mt-1 text-xl font-semibold text-ink">Start a paper run</h2>
        </div>
        <span className="meta-pill">PDF</span>
      </div>
      <label className="flex min-h-52 cursor-pointer flex-col items-center justify-center rounded border border-dashed border-accent/30 bg-void/45 px-4 text-center transition hover:border-accent hover:bg-accent/5">
        <FileUp className="mb-3 h-10 w-10 text-accent" aria-hidden />
        <span className="font-medium text-ink">{file ? file.name : "Choose a research paper PDF"}</span>
        <span className="mt-1 max-w-sm text-sm leading-6 text-muted">PDF text is extracted, chunked, embedded, and indexed for RAG.</span>
        <input
          className="sr-only"
          type="file"
          accept="application/pdf"
          onChange={(event) => setFile(event.target.files?.[0] ?? null)}
        />
      </label>
      <button
        className="primary-button mt-4 w-full"
        disabled={!file || loading}
        onClick={handleUploadAndAnalyze}
      >
        {loading ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : <WandSparkles className="h-5 w-5" aria-hidden />}
        {loading ? phase || "Working" : "Upload and analyze"}
      </button>
      {loading && (
        <div className="mt-4 grid grid-cols-2 gap-2 text-xs text-muted">
          {[...uploadPhases, ...analysisPhases].map((step) => (
            <span key={step} className={`rounded border px-2 py-1 ${step === phase ? "border-accent/50 bg-accent/10 text-accent" : "border-line/60 bg-white/5"}`}>
              {step}
            </span>
          ))}
        </div>
      )}
      {error && <p className="mt-3 rounded border border-coral/35 bg-coral/10 px-3 py-2 text-sm text-coral">{error}</p>}
    </section>
  );
}
