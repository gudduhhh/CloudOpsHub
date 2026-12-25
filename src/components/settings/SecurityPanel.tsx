import { useQuery } from "@tanstack/react-query";
import { Clipboard, History, KeyRound } from "lucide-react";
import { toast } from "sonner";

import { SettingsPanel } from "@/components/settings/shared";
import { EmptyState } from "@/components/shared/EmptyState";
import { PanelSkeleton, QueryState } from "@/components/shared/QueryState";
import { RelativeTime } from "@/components/shared/RelativeTime";
import { Button } from "@/components/ui/button";
import { getAuditLog } from "@/lib/api";
import { getPasswordResetRequests } from "@/lib/local-auth";

export function SecurityPanel() {
  const audit = useQuery({
    queryKey: ["audit"],
    queryFn: getAuditLog,
  });

  const resetRequests = useQuery({
    queryKey: ["password-reset-requests"],
    queryFn: getPasswordResetRequests,
  });

  return (
    <SettingsPanel
      title="Security"
      description="Manage sign-in security and review important workspace activity."
    >
      <section className="rounded-xl border bg-card p-4">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
            <KeyRound className="size-5" />
          </span>
          <div>
            <h3 className="font-semibold">Password reset requests</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Share the active OTP with the requested team member. Codes expire automatically after 10 minutes.
            </p>
          </div>
        </div>

        <div className="mt-4">
          <QueryState
            query={resetRequests}
            loading={<PanelSkeleton rows={2} />}
            errorTitle="Password reset requests could not be loaded"
          >
            {(requests) =>
              requests.length === 0 ? (
                <div className="rounded-lg border">
                  <EmptyState
                    icon={KeyRound}
                    title="No pending reset requests"
                    description="New password reset requests will appear here."
                  />
                </div>
              ) : (
                <div className="space-y-2">
                  {requests.map((request) => (
                    <div
                      key={request.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-background px-4 py-3"
                    >
                      <div>
                        <p className="font-medium">{request.email}</p>
                        <p className="text-xs text-muted-foreground">
                          Expires {new Date(request.expires_at).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <code className="rounded-md bg-muted px-3 py-2 text-lg font-bold tracking-[0.25em]">
                          {request.otp_code}
                        </code>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            void navigator.clipboard.writeText(request.otp_code);
                            toast.success("OTP copied");
                          }}
                        >
                          <Clipboard className="size-4" />
                          Copy
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )
            }
          </QueryState>
        </div>
      </section>

      <h3 className="mt-8 text-base font-bold">Audit history</h3>
      <p className="text-sm text-muted-foreground">
        The 50 most recent changes to shipments, alerts, team and settings.
      </p>

      <div className="mt-3">
        <QueryState
          query={audit}
          loading={<PanelSkeleton rows={4} />}
          errorTitle="The audit history could not be loaded"
        >
          {(entries) =>
            entries.length === 0 ? (
              <div className="rounded-lg border">
                <EmptyState
                  icon={History}
                  title="No activity recorded yet"
                  description="Changes made from now on are listed here."
                />
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full min-w-[520px] text-left">
                  <thead>
                    <tr className="border-b text-[13px] text-muted-foreground">
                      <th className="px-4 py-2.5 font-semibold">Action</th>
                      <th className="py-2.5 pr-4 font-semibold">Item</th>
                      <th className="py-2.5 pr-4 font-semibold">By</th>
                      <th className="py-2.5 pr-4 font-semibold">When</th>
                    </tr>
                  </thead>
                  <tbody>
                    {entries.map((entry) => (
                      <tr key={entry.id} className="border-b last:border-b-0">
                        <td className="px-4 py-2.5 font-medium">{entry.action}</td>
                        <td className="max-w-[180px] truncate py-2.5 pr-4 text-muted-foreground">
                          {entry.entityId ?? "—"}
                        </td>
                        <td className="py-2.5 pr-4">{entry.actor}</td>
                        <td className="whitespace-nowrap py-2.5 pr-4 text-muted-foreground">
                          <RelativeTime iso={entry.createdAt} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          }
        </QueryState>
      </div>
    </SettingsPanel>
  );
}
