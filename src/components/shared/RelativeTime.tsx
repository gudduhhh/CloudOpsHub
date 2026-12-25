import { formatDayTime, formatRelative } from "@/lib/formatters";

/** "4 min ago" style time with the exact time as a tooltip. */
export function RelativeTime({ iso, className }: { iso: string | null; className?: string }) {
  if (!iso) return <span className={className}>—</span>;
  return (
    <time dateTime={iso} title={formatDayTime(iso)} className={className} suppressHydrationWarning>
      {formatRelative(iso, Date.now())}
    </time>
  );
}
