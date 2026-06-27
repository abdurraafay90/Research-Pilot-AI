import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { FlaskConical, GitCompareArrows, LibraryBig } from "lucide-react";
import "./globals.css";

export const metadata: Metadata = {
  title: "ResearchPilot AI",
  description: "Agentic research paper summarizer and analyzer"
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen">
        <header className="sticky top-0 z-20 border-b border-line/80 bg-void/78 backdrop-blur-xl">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
            <Link href="/" className="flex items-center gap-3 font-semibold tracking-normal text-ink">
              <span className="grid h-9 w-9 place-items-center rounded border border-accent/30 bg-accent/15 text-accent shadow-glow">
                <FlaskConical className="h-5 w-5" aria-hidden />
              </span>
              ResearchPilot AI
            </Link>
            <nav className="flex items-center gap-2 text-sm">
              <Link className="secondary-button" href="/papers">
                <LibraryBig className="h-4 w-4" aria-hidden />
                Papers
              </Link>
              <Link className="secondary-button" href="/compare">
                <GitCompareArrows className="h-4 w-4" aria-hidden />
                Compare
              </Link>
            </nav>
          </div>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
