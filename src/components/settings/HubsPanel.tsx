import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MapPin, Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { SettingsPanel } from "@/components/settings/shared";
import { EmptyState } from "@/components/shared/EmptyState";
import { Pill } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useApp } from "@/hooks/use-app";
import { CITIES, saveHub } from "@/lib/api";
import type { Hub } from "@/types";

type Draft = Omit<Hub, "id"> & { id?: string };
const BLANK: Draft = { name: "", city: "", address: "", manager: "", hours: "", active: true };
type Errors = Partial<Record<"name" | "city" | "address" | "manager" | "hours", string>>;

export function HubsPanel() {
  const { hubs } = useApp();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [errors, setErrors] = useState<Errors>({});

  const save = useMutation({
    mutationFn: (hub: Draft) =>
      saveHub({ ...hub, name: hub.name.trim(), address: hub.address.trim(), manager: hub.manager.trim(), hours: hub.hours.trim() }),
    onSuccess: async (_, hub) => {
      await queryClient.invalidateQueries({ queryKey: ["hubs"] });
      toast.success(hub.id ? `${hub.name.trim()} saved` : `${hub.name.trim()} added`);
      setDraft(null);
    },
    onError: () => toast.error("The hub could not be saved. Try again."),
  });

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((current) => (current ? { ...current, [key]: value } : current));

  const submit = () => {
    if (!draft) return;
    const found: Errors = {};
    if (draft.name.trim().length < 2 || draft.name.trim().length > 60) found.name = "Enter a hub name of 2 to 60 characters.";
    if (!draft.city) found.city = "Choose the city.";
    if (draft.address.trim().length < 5 || draft.address.trim().length > 200) found.address = "Enter the hub address.";
    if (draft.manager.trim().length < 2 || draft.manager.trim().length > 80) found.manager = "Enter the hub manager's name.";
    if (draft.hours.trim().length < 2 || draft.hours.trim().length > 40) found.hours = "Enter the operating hours, for example 06:00 to 22:00.";
    setErrors(found);
    if (Object.keys(found).length === 0) save.mutate(draft);
  };

  return (
    <SettingsPanel
      title="Hubs & locations"
      description="Distribution hubs that dispatch and receive shipments."
      action={
        <Button
          onClick={() => {
            setErrors({});
            setDraft(BLANK);
          }}
          className="h-11 shrink-0 px-5 font-semibold hover:bg-primary-hover"
        >
          <Plus aria-hidden="true" />
          Add hub
        </Button>
      }
    >
      {hubs.length === 0 ? (
        <EmptyState icon={MapPin} title="No hubs yet" description="Add your first distribution hub." />
      ) : (
        <ul className="divide-y rounded-lg border">
          {hubs.map((hub) => (
            <li key={hub.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-4 py-3.5">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 font-semibold">
                  {hub.name}
                  <Pill tone={hub.active ? "success" : "neutral"} dot>
                    {hub.active ? "Active" : "Inactive"}
                  </Pill>
                </p>
                <p className="truncate text-sm text-muted-foreground">{hub.address}</p>
                <p className="text-sm text-muted-foreground">
                  {hub.manager} · {hub.hours}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="h-9 text-sm"
                onClick={() => {
                  setErrors({});
                  setDraft(hub);
                }}
              >
                <Pencil aria-hidden="true" />
                Edit
              </Button>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={draft !== null} onOpenChange={(open) => !open && setDraft(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{draft?.id ? "Edit hub" : "Add distribution hub"}</DialogTitle>
            <DialogDescription>Inactive hubs stay in reports but are hidden from the hub selector.</DialogDescription>
          </DialogHeader>
          {draft ? (
            <form
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                submit();
              }}
              className="grid gap-4 sm:grid-cols-2"
            >
              <div className="space-y-1.5">
                <Label htmlFor="hub-name">Hub name</Label>
                <Input id="hub-name" value={draft.name} maxLength={60} onChange={(event) => set("name", event.target.value)} placeholder="Nagpur Hub" aria-invalid={!!errors.name} />
                {errors.name ? <p className="text-[13px] text-critical">{errors.name}</p> : null}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="hub-city">City</Label>
                <Select value={draft.city} onValueChange={(value) => set("city", value)}>
                  <SelectTrigger id="hub-city" aria-invalid={!!errors.city}>
                    <SelectValue placeholder="Choose a city" />
                  </SelectTrigger>
                  <SelectContent>
                    {CITIES.map((city) => (
                      <SelectItem key={city} value={city}>
                        {city}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.city ? <p className="text-[13px] text-critical">{errors.city}</p> : null}
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="hub-address">Address</Label>
                <Input id="hub-address" value={draft.address} maxLength={200} onChange={(event) => set("address", event.target.value)} aria-invalid={!!errors.address} />
                {errors.address ? <p className="text-[13px] text-critical">{errors.address}</p> : null}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="hub-manager">Hub manager</Label>
                <Input id="hub-manager" value={draft.manager} maxLength={80} onChange={(event) => set("manager", event.target.value)} aria-invalid={!!errors.manager} />
                {errors.manager ? <p className="text-[13px] text-critical">{errors.manager}</p> : null}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="hub-hours">Operating hours</Label>
                <Input id="hub-hours" value={draft.hours} maxLength={40} onChange={(event) => set("hours", event.target.value)} placeholder="06:00 to 22:00" aria-invalid={!!errors.hours} />
                {errors.hours ? <p className="text-[13px] text-critical">{errors.hours}</p> : null}
              </div>
              <div className="flex items-center justify-between gap-3 rounded-lg border px-4 py-3 sm:col-span-2">
                <Label htmlFor="hub-active" className="cursor-pointer">
                  Hub is active
                </Label>
                <Switch id="hub-active" checked={draft.active} onCheckedChange={(checked) => set("active", checked)} />
              </div>
              <DialogFooter className="sm:col-span-2">
                <Button type="button" variant="outline" onClick={() => setDraft(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={save.isPending} className="hover:bg-primary-hover">
                  {save.isPending ? "Saving…" : draft.id ? "Save hub" : "Add hub"}
                </Button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </SettingsPanel>
  );
}
