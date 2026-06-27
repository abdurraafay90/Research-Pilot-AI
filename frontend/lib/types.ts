export type PaperListItem = {
  id: string;
  title?: string | null;
  file_name: string;
  upload_time: string;
  analysis_status: string;
};

export type PaperDetail = PaperListItem & {
  authors?: string | null;
  abstract?: string | null;
  page_count: number;
  chunk_count: number;
  latest_report?: ResearchReport | null;
};

export type UploadResponse = {
  paper_id: string;
  title?: string | null;
  abstract?: string | null;
  file_name: string;
  page_count: number;
  chunk_count: number;
  analysis_status: string;
};

export type Citation = {
  page_number: number;
  section_name?: string | null;
  chunk_index: number;
  quote_snippet: string;
};

export type ChatResponse = {
  answer: string;
  citations: Citation[];
};

export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

export type ResearchReport = Record<string, JsonValue | undefined>;

export type ComparisonRow = {
  paper?: string;
  problem?: string;
  method?: string;
  dataset?: string;
  metrics?: string;
  main_results?: string;
  limitations?: string;
  best_use_case?: string;
};

export type ComparisonResponse = {
  comparison: {
    comparison_table?: ComparisonRow[];
    cross_paper_takeaways?: JsonValue;
    [key: string]: JsonValue | ComparisonRow[] | undefined;
  };
};

export type LiteratureReviewResponse = {
  literature_review: {
    related_work_paragraph?: string;
    research_gap?: string;
    possible_future_research_direction?: string;
    supporting_citations?: JsonValue;
    [key: string]: JsonValue | undefined;
  };
};
