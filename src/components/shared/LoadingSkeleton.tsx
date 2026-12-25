import { PanelSkeleton } from "@/components/shared/QueryState";
import { Skeleton } from "@/components/ui/skeleton";

export function PageSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="space-y-5">
      <div className="space-y-2">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <Skeleton className="h-[84px] w-full rounded-xl" />
      <PanelSkeleton rows={6} />
    </div>
  );
}
