import { useApp } from "@/hooks/use-app";
import { ROLE_DESCRIPTION, ROLE_LABEL } from "@/lib/permissions";

const SHORTCUTS = [
  { label: "Search shipments", keys: "/" },
  { label: "Move through results", keys: "↑ ↓" },
  { label: "Open the selected shipment", keys: "Enter" },
];

export function HelpContent() {
  const { role } = useApp();
  return (
    <div className="space-y-4 text-sm">
      <div>
        <p className="font-semibold">Keyboard shortcuts</p>
        <dl className="mt-2 space-y-2 text-muted-foreground">
          {SHORTCUTS.map((shortcut) => (
            <div key={shortcut.label} className="flex items-center justify-between gap-4">
              <dt>{shortcut.label}</dt>
              <dd>
                <kbd className="rounded-md border bg-muted px-1.5 py-0.5 text-xs text-foreground">{shortcut.keys}</kbd>
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="border-t pt-3">
        <p className="font-semibold">Your access</p>
        <p className="mt-1 text-muted-foreground">
          You are signed in as {ROLE_LABEL[role]}. {ROLE_DESCRIPTION[role]} An Operations Admin can change your role
          in Settings, under Team &amp; roles.
        </p>
      </div>
    </div>
  );
}
