import type { ChatResponse, ComparisonResponse, LiteratureReviewResponse, PaperDetail, PaperListItem, UploadResponse } from "./types";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: init?.body instanceof FormData ? init.headers : { "Content-Type": "application/json", ...init?.headers },
    cache: "no-store"
  });
  if (!response.ok) {
    let detail = `Request failed with ${response.status}`;
    try {
      const body = await response.json();
      detail = body.detail || detail;
    } catch {
      // Keep the status based fallback.
    }
    throw new Error(detail);
  }
  return response.json();
}

export function uploadPaper(file: File): Promise<UploadResponse> {
  const formData = new FormData();
  formData.append("file", file);
  return request<UploadResponse>("/api/papers/upload", { method: "POST", body: formData });
}

export function analyzePaper(paperId: string): Promise<{ report: Record<string, unknown> }> {
  return request<{ report: Record<string, unknown> }>(`/api/papers/${paperId}/analyze`, { method: "POST" });
}

export function listPapers(): Promise<PaperListItem[]> {
  return request<PaperListItem[]>("/api/papers");
}

export function getPaper(paperId: string): Promise<PaperDetail> {
  return request<PaperDetail>(`/api/papers/${paperId}`);
}

export function askPaper(paperId: string, question: string): Promise<ChatResponse> {
  return request<ChatResponse>(`/api/papers/${paperId}/chat`, {
    method: "POST",
    body: JSON.stringify({ question, top_k: 5 })
  });
}

export function deletePaper(paperId: string): Promise<{ deleted: boolean }> {
  return request<{ deleted: boolean }>(`/api/papers/${paperId}`, { method: "DELETE" });
}

export function comparePapers(paperIds: string[]): Promise<ComparisonResponse> {
  return request<ComparisonResponse>("/api/papers/compare", {
    method: "POST",
    body: JSON.stringify({ paper_ids: paperIds })
  });
}

export function generateLiteratureReview(paperIds: string[]): Promise<LiteratureReviewResponse> {
  return request<LiteratureReviewResponse>("/api/papers/literature-review", {
    method: "POST",
    body: JSON.stringify({ paper_ids: paperIds })
  });
}
