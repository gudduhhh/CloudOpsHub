import { TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";

interface ErrorStateProps {
  title?: string;
  description?: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = "This could not be loaded",
  description = "The data did not arrive. Check your connection and try again.",
  onRetry,
}: ErrorStateProps) {
  return (
    <div role="alert" className="panel flex min-h-[220px] flex-col items-center justify-center px-6 py-12 text-center">
      <span className="flex size-14 items-center justify-center rounded-2xl border border-critical/20 bg-critical-soft text-critical">
        <TriangleAlert aria-hidden="true" className="size-6" />
      </span>
      <p className="mt-4 text-base font-semibold">{title}</p>
      <p className="mt-1 max-w-sm text-sm leading-6 text-muted-foreground">{description}</p>
      {onRetry ? (
        <Button variant="outline" className="mt-5 h-10" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </div>
  );
}
