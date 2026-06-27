"use client";

import { FormEvent, useState } from "react";
import { Loader2, SendHorizontal } from "lucide-react";
import { askPaper } from "@/lib/api";
import type { Citation } from "@/lib/types";

type Message = {
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
};

export function ChatWindow({ paperId }: { paperId: string }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!question.trim() || loading) return;
    const currentQuestion = question.trim();
    setMessages((items) => [...items, { role: "user", content: currentQuestion }]);
    setQuestion("");
    setLoading(true);
    setError(null);
    try {
      const response = await askPaper(paperId, currentQuestion);
      setMessages((items) => [...items, { role: "assistant", content: response.answer, citations: response.citations }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Chat request failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="surface overflow-hidden">
      <div className="max-h-[62vh] min-h-[380px] space-y-4 overflow-y-auto p-4">
        {messages.length === 0 && (
          <div className="rounded border border-line/80 bg-void/35 p-4 text-sm text-muted">
            Ask about claims, methods, datasets, metrics, limitations, or implementation details.
          </div>
        )}
        {messages.map((message, index) => (
          <div key={index} className={message.role === "user" ? "ml-auto max-w-3xl" : "mr-auto max-w-3xl"}>
            <div className={`rounded p-4 shadow-soft ${message.role === "user" ? "bg-accent text-void" : "border border-line/80 bg-void/45 text-ink"}`}>
              <p className="whitespace-pre-wrap text-sm leading-6">{message.content}</p>
            </div>
            {message.citations && message.citations.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {message.citations.map((citation) => (
                  <span key={`${citation.chunk_index}-${citation.page_number}`} className="rounded border border-line/80 bg-white/5 px-2 py-1 text-xs text-muted">
                    p. {citation.page_number} - {citation.section_name || "Unknown"} - chunk {citation.chunk_index}
                  </span>
                ))}
              </div>
            )}
          </div>
        ))}
        {loading && (
          <div className="inline-flex items-center gap-2 rounded border border-line/80 bg-white/5 px-3 py-2 text-sm text-muted">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            Retrieving evidence
          </div>
        )}
      </div>
      <form onSubmit={submit} className="border-t border-line/80 bg-void/25 p-4">
        {error && <p className="mb-3 rounded border border-coral/30 bg-coral/10 px-3 py-2 text-sm text-coral">{error}</p>}
        <div className="flex gap-2">
          <textarea
            className="input-dark min-h-12 flex-1 resize-none"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder="Ask a question about this paper"
          />
          <button className="primary-button h-12 w-12 px-0 py-0" disabled={loading}>
            {loading ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : <SendHorizontal className="h-5 w-5" aria-hidden />}
          </button>
        </div>
      </form>
    </section>
  );
}
