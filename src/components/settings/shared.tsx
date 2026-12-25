import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";

export function SettingsPanel({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby="settings-panel-title" className="panel min-w-0 p-5 sm:p-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 id="settings-panel-title" className="text-2xl font-bold tracking-tight">
            {title}
          </h2>
          <p className="mt-1 text-[15px] text-muted-foreground">{description}</p>
        </div>
        {action}
      </div>
      <div className="mt-6">{children}</div>
    </section>
  );
}

/** Label on the left, control on the right; stacked on phones. */
export function FormRow({
  label,
  htmlFor,
  hint,
  error,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  error?: string | undefined;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-1.5 sm:grid-cols-[200px_minmax(0,1fr)] sm:items-start sm:gap-6">
      <label htmlFor={htmlFor} className="text-[15px] font-medium sm:pt-2.5">
        {label}
      </label>
      <div className="min-w-0 space-y-1.5">
        {children}
        {hint && !error ? <p className="text-[13px] text-muted-foreground">{hint}</p> : null}
        {error ? (
          <p role="alert" className="text-[13px] text-critical">
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function SaveBar({
  dirty,
  saving,
  onCancel,
}: {
  dirty: boolean;
  saving: boolean;
  onCancel: () => void;
}) {
  return (
    <div className="mt-8 flex justify-end gap-3 border-t pt-6">
      <Button type="button" variant="outline" className="h-11 px-6" disabled={!dirty || saving} onClick={onCancel}>
        Cancel
      </Button>
      <Button type="submit" className="h-11 px-6 font-semibold hover:bg-primary-hover" disabled={!dirty || saving}>
        {saving ? "Saving…" : "Save changes"}
      </Button>
    </div>
  );
}

export const INPUT_CLASS = "h-11 rounded-lg bg-card text-[15px]";
