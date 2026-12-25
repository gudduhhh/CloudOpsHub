import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ellipsis, Plus, Users } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { SettingsPanel } from "@/components/settings/shared";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { PanelSkeleton, QueryState } from "@/components/shared/QueryState";
import { Pill } from "@/components/shared/StatusBadge";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { hubName, useApp } from "@/hooks/use-app";
import {
  assignShipments,
  cancelInvitation,
  getActiveShipments,
  getInvitations,
  getTeam,
  createTeamMember,
  removeMember,
  setMemberRole,
  updateProfile,
} from "@/lib/api";
import { formatDate } from "@/lib/formatters";
import { ROLES, ROLE_DESCRIPTION, ROLE_LABEL } from "@/lib/permissions";
import type { Role, TeamMember } from "@/types";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function RoleSelect({ value, onChange, id, disabled }: { value: Role | ""; onChange: (role: Role) => void; id?: string; disabled?: boolean }) {
  return (
    <Select value={value} onValueChange={(next) => onChange(ROLES.find((role) => role === next) ?? "viewer")} {...(disabled ? { disabled } : {})}>
      <SelectTrigger {...(id ? { id } : {})} aria-label="Role" className="h-10 w-full min-w-[180px] rounded-lg bg-card">
        <SelectValue placeholder="Assign a role" />
      </SelectTrigger>
      <SelectContent>
        {ROLES.map((role) => (
          <SelectItem key={role} value={role}>
            {ROLE_LABEL[role]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function TeamPanel() {
  const { me, hubs } = useApp();
  const queryClient = useQueryClient();
  const teamQuery = useQuery({ queryKey: ["team"], queryFn: getTeam });
  const invitesQuery = useQuery({ queryKey: ["invitations"], queryFn: getInvitations });

  const [inviteOpen, setInviteOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>("field");
  const [hubId, setHubId] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [toRemove, setToRemove] = useState<TeamMember | null>(null);
  const [assigning, setAssigning] = useState<TeamMember | null>(null);
  const [picked, setPicked] = useState<string[]>([]);

  const shipmentsQuery = useQuery({
    queryKey: ["shipments", "active", "all"],
    queryFn: () => getActiveShipments(),
    enabled: assigning !== null,
  });

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["team"] }),
      queryClient.invalidateQueries({ queryKey: ["invitations"] }),
      queryClient.invalidateQueries({ queryKey: ["shipments"] }),
    ]);

  const invite = useMutation({
    mutationFn: () => createTeamMember({ name, email, password, role, hubId: hubId || null }),
    onSuccess: async () => {
      await refresh();
      toast.success(`${email.trim().toLowerCase()} can now sign in as ${ROLE_LABEL[role]}`);
      setInviteOpen(false);
      setName("");
      setEmail("");
      setPassword("");
      setHubId("");
    },
    onError: (error) => setEmailError(error instanceof Error ? error.message : "The invitation could not be saved."),
  });
  const changeRole = useMutation({
    mutationFn: (input: { member: TeamMember; role: Role }) => setMemberRole(input.member.userId, input.role),
    onSuccess: async (_, input) => {
      await refresh();
      toast.success(`${input.member.name} is now ${ROLE_LABEL[input.role]}`);
    },
    onError: () => toast.error("The role could not be changed. Try again."),
  });
  const changeHub = useMutation({
    mutationFn: (input: { member: TeamMember; hubId: string | null }) => updateProfile(input.member.userId, { hubId: input.hubId }),
    onSuccess: async (_, input) => {
      await refresh();
      toast.success(`${input.member.name} moved to ${hubName(hubs, input.hubId)}`);
    },
    onError: () => toast.error("The hub could not be changed. Try again."),
  });
  const remove = useMutation({
    mutationFn: (member: TeamMember) => removeMember(member.userId),
    onSuccess: async (_, member) => {
      await refresh();
      toast.success(`${member.name} no longer has access`);
    },
    onError: () => toast.error("The team member could not be removed. Try again."),
  });
  const cancel = useMutation({
    mutationFn: cancelInvitation,
    onSuccess: async () => {
      await refresh();
      toast.success("Invitation cancelled");
    },
    onError: () => toast.error("The invitation could not be cancelled. Try again."),
  });
  const assign = useMutation({
    mutationFn: (member: TeamMember) => assignShipments(member.userId, picked),
    onSuccess: async (_, member) => {
      await refresh();
      toast.success(`${picked.length} ${picked.length === 1 ? "shipment" : "shipments"} assigned to ${member.name}`);
      setAssigning(null);
    },
    onError: () => toast.error("The shipments could not be assigned. Try again."),
  });

  const invitations = invitesQuery.data ?? [];

  return (
    <SettingsPanel
      title="Team & roles"
      description="Decide who can use ColdChain Guardian and what each person can do."
      action={
        <Button onClick={() => setInviteOpen(true)} className="h-11 shrink-0 px-5 font-semibold hover:bg-primary-hover">
          <Plus aria-hidden="true" />
          Add team member
        </Button>
      }
    >
      <QueryState query={teamQuery} loading={<PanelSkeleton rows={3} />} errorTitle="The team could not be loaded">
        {(team) =>
          team.length === 0 ? (
            <EmptyState icon={Users} title="No team members yet" description="Add the first person to give them access." />
          ) : (
            <ul className="divide-y rounded-lg border">
              {team.map((member) => {
                const self = member.userId === me.userId;
                return (
                  <li key={member.userId} className="grid gap-3 px-4 py-3.5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-center">
                    <div className="flex min-w-0 items-center gap-3">
                      <UserAvatar name={member.name} src={member.avatarUrl} />
                      <div className="min-w-0">
                        <p className="truncate font-semibold">
                          {member.name}
                          {self ? <span className="font-normal text-muted-foreground"> (you)</span> : null}
                        </p>
                        <p className="truncate text-sm text-muted-foreground">{member.email || "No email on file"}</p>
                      </div>
                    </div>
                    <div className="min-w-0">
                      {self ? (
                        <Pill tone="primary">{member.role ? ROLE_LABEL[member.role] : "No role"}</Pill>
                      ) : (
                        <RoleSelect value={member.role ?? ""} disabled={changeRole.isPending} onChange={(next) => changeRole.mutate({ member, role: next })} />
                      )}
                      {!member.role ? <p className="mt-1 text-xs font-medium text-warning">Awaiting access</p> : null}
                    </div>
                    <Select
                      value={member.hubId ?? "none"}
                      disabled={changeHub.isPending}
                      onValueChange={(value) => changeHub.mutate({ member, hubId: value === "none" ? null : value })}
                    >
                      <SelectTrigger aria-label={`Hub for ${member.name}`} className="h-10 w-full rounded-lg bg-card">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">No hub</SelectItem>
                        {hubs.map((hub) => (
                          <SelectItem key={hub.id} value={hub.id}>
                            {hub.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <div className="flex items-center gap-2 lg:justify-end">
                      {member.role === "field" ? (
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-9 text-sm"
                          onClick={() => {
                            setPicked(member.assignedShipmentIds);
                            setAssigning(member);
                          }}
                        >
                          Shipments ({member.assignedShipmentIds.length})
                        </Button>
                      ) : null}
                      {!self && member.role ? (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" aria-label={`More actions for ${member.name}`}>
                              <Ellipsis />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem className="cursor-pointer text-critical focus:text-critical" onSelect={() => setToRemove(member)}>
                              Remove from team
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )
        }
      </QueryState>

      {invitations.length > 0 ? (
        <div className="mt-7">
          <h3 className="text-base font-bold">Waiting to sign in</h3>
          <p className="text-sm text-muted-foreground">These people get their role the first time they sign in with this email.</p>
          <ul className="mt-3 divide-y rounded-lg border">
            {invitations.map((invitation) => (
              <li key={invitation.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate font-medium">{invitation.email}</p>
                  <p className="text-sm text-muted-foreground">
                    {ROLE_LABEL[invitation.role]} · {hubName(hubs, invitation.hubId)} · added {formatDate(invitation.createdAt)}
                  </p>
                </div>
                <Button variant="ghost" size="sm" className="text-sm" disabled={cancel.isPending} onClick={() => cancel.mutate(invitation.id)}>
                  Cancel
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <Dialog
        open={inviteOpen}
        onOpenChange={(open) => {
          setInviteOpen(open);
          if (!open) setEmailError(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add team member</DialogTitle>
            <DialogDescription>
              They get access the first time they sign in with this email address. Let them know they have been added.
            </DialogDescription>
          </DialogHeader>
          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              if (!EMAIL_PATTERN.test(email.trim()) || email.trim().length > 255) return setEmailError("Enter a valid email address.");
              setEmailError(null);
              invite.mutate();
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="invite-name">Full name</Label>
              <Input
                id="invite-name"
                value={name}
                maxLength={120}
                onChange={(event) => setName(event.target.value)}
                placeholder="Employee name"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="invite-password">Temporary password</Label>
              <Input
                id="invite-password"
                type="password"
                value={password}
                minLength={8}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Minimum 8 characters"
              />
            </div>            <div className="space-y-1.5">
              <Label htmlFor="invite-email">Work email</Label>
              <Input
                id="invite-email"
                type="email"
                value={email}
                maxLength={255}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="name@company.com"
                aria-invalid={emailError !== null}
              />
              {emailError ? <p className="text-[13px] text-critical">{emailError}</p> : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="invite-role">Role</Label>
              <RoleSelect id="invite-role" value={role} onChange={setRole} />
              <p className="text-[13px] text-muted-foreground">{ROLE_DESCRIPTION[role]}</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="invite-hub">Hub</Label>
              <Select value={hubId || "none"} onValueChange={(value) => setHubId(value === "none" ? "" : value)}>
                <SelectTrigger id="invite-hub" className="h-10 rounded-lg bg-card">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No hub</SelectItem>
                  {hubs.map((hub) => (
                    <SelectItem key={hub.id} value={hub.id}>
                      {hub.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setInviteOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={invite.isPending} className="hover:bg-primary-hover">
                {invite.isPending ? "Adding…" : "Add team member"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={assigning !== null} onOpenChange={(open) => !open && setAssigning(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Assign shipments</DialogTitle>
            <DialogDescription>{assigning?.name} sees and updates only the shipments ticked here.</DialogDescription>
          </DialogHeader>
          <QueryState query={shipmentsQuery} loading={<PanelSkeleton rows={4} />} errorTitle="Shipments could not be loaded">
            {(shipments) =>
              shipments.length === 0 ? (
                <p className="py-6 text-center text-muted-foreground">There are no active shipments to assign.</p>
              ) : (
                <ul className="max-h-[320px] divide-y overflow-y-auto rounded-lg border">
                  {shipments.map((shipment) => {
                    const other = shipment.assignedTo !== null && shipment.assignedTo !== assigning?.userId;
                    return (
                      <li key={shipment.id}>
                        <label className="grid cursor-pointer grid-cols-[auto_minmax(0,1fr)] items-center gap-3 px-4 py-2.5">
                          <Checkbox
                            checked={picked.includes(shipment.id)}
                            onCheckedChange={(checked) =>
                              setPicked((current) =>
                                checked === true ? [...current, shipment.id] : current.filter((id) => id !== shipment.id),
                              )
                            }
                          />
                          <span className="min-w-0">
                            <span className="tabular font-semibold">{shipment.id}</span>
                            <span className="text-muted-foreground"> · {shipment.product}</span>
                            <span className="block truncate text-sm text-muted-foreground">
                              {shipment.origin} → {shipment.destination}
                              {other ? " · currently assigned to someone else" : ""}
                            </span>
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              )
            }
          </QueryState>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAssigning(null)}>
              Cancel
            </Button>
            <Button disabled={assign.isPending || !assigning} onClick={() => assigning && assign.mutate(assigning)} className="hover:bg-primary-hover">
              {assign.isPending ? "Saving…" : "Save assignments"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={toRemove !== null}
        onOpenChange={(open) => !open && setToRemove(null)}
        title={`Remove ${toRemove?.name ?? "this person"}?`}
        description="They lose access straight away and their assigned shipments are released. You can add them again later."
        confirmLabel="Remove from team"
        destructive
        onConfirm={() => {
          if (toRemove) remove.mutate(toRemove);
        }}
      />
    </SettingsPanel>
  );
}
