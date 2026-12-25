import { Link } from "@tanstack/react-router";
import { ShieldAlert } from "lucide-react";

import { Button } from "@/components/ui/button";

/** Shown when a role opens a page or section it may not use. */
export function Unauthorized({ what = "this page" }: { what?: string }) {
  return (
    <div className="panel flex flex-col items-center px-6 py-16 text-center">
      <span className="flex size-12 items-center justify-center rounded-xl bg-warning-soft text-warning">
        <ShieldAlert aria-hidden="true" className="size-6" />
      </span>
      <h1 className="mt-4 text-xl font-bold">You don't have access to {what}</h1>
      <p className="mt-1.5 max-w-md text-muted-foreground">
        Your role doesn't include it. Ask an Operations Admin if you need this access.
      </p>
      <Button asChild className="mt-5">
        <Link to="/dashboard">Back to overview</Link>
      </Button>
    </div>
  );
}
