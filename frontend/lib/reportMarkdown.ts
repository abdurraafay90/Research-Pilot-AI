import type { ResearchReport } from "./types";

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
  limitations_stated: "Limitations Stated",
  limitations_inferred: "Limitations Inferred",
  future_work_stated: "Future Work Stated",
  future_work_suggested: "Future Work Suggested",
  related_papers_or_references: "Related Papers or References",
  implementation_notes: "Implementation Notes",
  relevance_to_robotics_embodied_ai_edge_ai: "Relevance to Robotics, Embodied AI, and Edge AI",
  overall_relevance_score_out_of_10: "Overall Relevance Score",
  quality_assessment: "Report Quality Assessment",
  source_hints: "Source Hints and Citations"
};

function humanizeKey(key: string): string {
  return key
    .replace(/_/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function valueToMarkdown(value: unknown, indent = 0): string {
  const prefix = "  ".repeat(indent);
  if (value === null || value === undefined || value === "") {
    return "Not clearly specified in the paper.";
  }
  if (Array.isArray(value)) {
    if (value.length === 0) {
      return "Not clearly specified in the paper.";
    }
    return value
      .map((item) => {
        if (item && typeof item === "object" && !Array.isArray(item)) {
          const details = Object.entries(item)
            .map(([key, nestedValue]) => `${prefix}  - ${humanizeKey(key)}: ${valueToMarkdown(nestedValue, indent + 2)}`)
            .join("\n");
          return `${prefix}- ${details.replace(/^\s+- /, "")}`;
        }
        return `${prefix}- ${valueToMarkdown(item, indent + 1)}`;
      })
      .join("\n");
  }
  if (typeof value === "object") {
    return Object.entries(value)
      .map(([key, nestedValue]) => `${prefix}- ${humanizeKey(key)}: ${valueToMarkdown(nestedValue, indent + 1)}`)
      .join("\n");
  }
  return String(value);
}

export function reportToMarkdown(report: ResearchReport): string {
  const lines = ["# ResearchPilot AI Report", ""];
  for (const [key, label] of Object.entries(labels)) {
    lines.push(`## ${label}`, valueToMarkdown(report[key]), "");
  }
  return lines.join("\n");
}
