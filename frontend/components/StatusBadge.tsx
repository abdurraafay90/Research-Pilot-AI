export function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    analyzed: "border-accent/35 bg-accent/10 text-accent",
    analyzing: "border-gold/35 bg-gold/10 text-gold",
    uploaded: "border-accent2/30 bg-accent2/10 text-accent2",
    error: "border-coral/35 bg-coral/10 text-coral"
  };
  return <span className={`rounded border px-2.5 py-1 text-xs font-medium ${styles[status] || styles.uploaded}`}>{status}</span>;
}
