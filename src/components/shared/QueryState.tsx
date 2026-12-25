import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { ErrorState } from "@/components/shared/ErrorState";
import { Skeleton } from "@/components/ui/skeleton";

interface QueryStateProps<T> {
  query: UseQueryResult<T>;
  children: (data: T) => ReactNode;
  loading?: ReactNode;
  errorTitle?: string;
}

export function QueryState<T>({ query, children, loading, errorTitle }: QueryStateProps<T>) {
  if (query.data !== undefined) return <>{children(query.data)}</>;

  if (query.isError) {
    return (
      <ErrorState
        {...(errorTitle ? { title: errorTitle } : {})}
        onRetry={() => void query.refetch()}
      />
    );
  }

  return <>{loading ?? <PanelSkeleton />}</>;
}

export function PanelSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading" className="panel divide-y overflow-hidden">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex min-h-[58px] items-center gap-4 px-5">
          <Skeleton className="h-8 w-8 rounded-full" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-3.5 w-32 max-w-[60%]" />
            <Skeleton className="h-3 w-48 max-w-[80%]" />
          </div>
          <Skeleton className="h-6 w-16 rounded-full" />
        </div>
      ))}
    </div>
  );
}
