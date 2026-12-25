import { ManageAccountButton } from "@lovable.dev/lovable-auth-js";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Camera, Eye, EyeOff, Lock } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { FormRow, INPUT_CLASS, SaveBar, SettingsPanel } from "@/components/settings/shared";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { hubName, useApp } from "@/hooks/use-app";
import { applyDensity, applyTheme } from "@/hooks/use-theme";
import { lovable } from "@/integrations/lovable-client";
import { savePreferences, updateProfile } from "@/lib/api";
import { changePassword } from "@/lib/local-auth";
import { ROLE_LABEL } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import type { AlertPreferences, AppearancePreferences } from "@/types";

/** Shrinks a chosen photo to a small square so it is quick to load everywhere. */
async function toAvatar(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const size = 160;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("no canvas");
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    context.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, size, size);
    return canvas.toDataURL("image/jpeg", 0.82);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function ProfilePanel() {
  const { me, role, hubs, can } = useApp();
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(me.name);
  const [phone, setPhone] = useState(me.phone);
  const [hubId, setHubId] = useState(me.hubId ?? "");
  const [avatar, setAvatar] = useState<string | null>(me.avatarUrl);
  const [errors, setErrors] = useState<{ name?: string; phone?: string }>({});
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);

  const dirty = name !== me.name || phone !== me.phone || hubId !== (me.hubId ?? "") || avatar !== me.avatarUrl;
  const reset = () => {
    setName(me.name);
    setPhone(me.phone);
    setHubId(me.hubId ?? "");
    setAvatar(me.avatarUrl);
    setErrors({});
  };

  const save = useMutation({
    mutationFn: () =>
      updateProfile(me.userId, {
        name: name.trim(),
        phone: phone.trim(),
        avatarUrl: avatar,
        ...(can.manageTeam ? { hubId: hubId || null } : {}),
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["me"] }),
        queryClient.invalidateQueries({ queryKey: ["team"] }),
      ]);
      toast.success("Profile saved");
    },
    onError: () => toast.error("Your profile could not be saved. Try again."),
  });

  const onPhoto = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return void toast.error("Choose an image file.");
    if (file.size > 8_000_000) return void toast.error("Choose an image smaller than 8 MB.");
    try {
      setAvatar(await toAvatar(file));
    } catch {
      toast.error("That image could not be read. Try another one.");
    }
  };

  return (
    <SettingsPanel title="Profile" description="Manage your personal information and account access.">
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          const next: { name?: string; phone?: string } = {};
          if (name.trim().length < 2) next.name = "Enter your full name.";
          else if (name.trim().length > 80) next.name = "Keep your name under 80 characters.";
          if (phone.trim() && !/^\+?[0-9 ()-]{7,20}$/.test(phone.trim())) next.phone = "Enter a valid phone number, for example +91 98765 43210.";
          setErrors(next);
          if (Object.keys(next).length === 0) save.mutate();
        }}
      >
        <div className="flex flex-wrap items-center gap-5">
          <UserAvatar name={name || me.name} src={avatar} className="size-24 text-2xl" />
          <div className="flex flex-wrap gap-3">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="sr-only"
              aria-label="Profile photo"
              onChange={(event) => {
                void onPhoto(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
            <Button type="button" variant="outline" className="h-11" onClick={() => fileRef.current?.click()}>
              <Camera aria-hidden="true" />
              Change photo
            </Button>
            {avatar ? (
              <Button type="button" variant="ghost" className="h-11" onClick={() => setAvatar(null)}>
                Remove
              </Button>
            ) : null}
          </div>
        </div>

        <div className="mt-7 space-y-5">
          <FormRow label="Full name" htmlFor="profile-name" error={errors.name}>
            <Input id="profile-name" value={name} maxLength={80} onChange={(event) => setName(event.target.value)} className={INPUT_CLASS} aria-invalid={!!errors.name} />
          </FormRow>
          <FormRow label="Email" htmlFor="profile-email" hint="This is your sign-in email. Change it from Change password and sign-in below.">
            <Input id="profile-email" value={me.email} readOnly className={cn(INPUT_CLASS, "bg-muted text-muted-foreground")} />
          </FormRow>
          <FormRow label="Phone number" htmlFor="profile-phone" error={errors.phone}>
            <Input
              id="profile-phone"
              type="tel"
              value={phone}
              maxLength={20}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="+91 98765 43210"
              className={INPUT_CLASS}
              aria-invalid={!!errors.phone}
            />
          </FormRow>
          <FormRow label="Role" htmlFor="profile-role" hint="Roles are assigned by an Operations Admin in Team & roles.">
            <Input id="profile-role" value={ROLE_LABEL[role]} readOnly className={cn(INPUT_CLASS, "bg-muted text-muted-foreground")} />
          </FormRow>
          <FormRow label="Assigned hub" htmlFor="profile-hub">
            {can.manageTeam ? (
              <Select value={hubId || "none"} onValueChange={(value) => setHubId(value === "none" ? "" : value)}>
                <SelectTrigger id="profile-hub" className={INPUT_CLASS}>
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
            ) : (
              <Input id="profile-hub" value={hubName(hubs, me.hubId)} readOnly className={cn(INPUT_CLASS, "bg-muted text-muted-foreground")} />
            )}
          </FormRow>
        </div>

        <div className="mt-6">
          <Button
            type="button"
            variant="outline"
            className="h-11"
            onClick={() => {
              setCurrentPassword("");
              setNewPassword("");
              setConfirmPassword("");
              setShowPasswords(false);
              setPasswordOpen(true);
            }}
          >
            <Lock aria-hidden="true" />
            Change password and sign-in
          </Button>
        </div>

        <Dialog open={passwordOpen} onOpenChange={setPasswordOpen}>
          <DialogContent className="w-[calc(100%-2rem)] max-w-md">
            <DialogHeader>
              <DialogTitle>Change password</DialogTitle>
              <DialogDescription>
                Use a strong password with at least 8 characters.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              {[
                ["Current password", currentPassword, setCurrentPassword],
                ["New password", newPassword, setNewPassword],
                ["Confirm new password", confirmPassword, setConfirmPassword],
              ].map(([label, value, setter]) => (
                <div key={label as string} className="space-y-1.5">
                  <label className="text-sm font-medium">{label as string}</label>
                  <div className="relative">
                    <Input
                      type={showPasswords ? "text" : "password"}
                      value={value as string}
                      onChange={(event) => (setter as React.Dispatch<React.SetStateAction<string>>)(event.target.value)}
                      className="pr-10"
                    />
                    <button
                      type="button"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                      onClick={() => setShowPasswords((visible) => !visible)}
                    >
                      {showPasswords ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </div>
                </div>
              ))}

              {newPassword && newPassword.length < 8 ? (
                <p className="text-sm text-critical">Password must contain at least 8 characters.</p>
              ) : null}

              {confirmPassword && newPassword !== confirmPassword ? (
                <p className="text-sm text-critical">Passwords do not match.</p>
              ) : null}
            </div>

            <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
              <Button variant="outline" onClick={() => setPasswordOpen(false)}>
                Cancel
              </Button>
              <Button
                disabled={
                  passwordSaving ||
                  !currentPassword ||
                  newPassword.length < 8 ||
                  newPassword !== confirmPassword
                }
                onClick={async () => {
                  setPasswordSaving(true);
                  try {
                    await changePassword(currentPassword, newPassword);
                    toast.success("Password changed successfully.");
                    setPasswordOpen(false);
                  } catch (error) {
                    toast.error(error instanceof Error ? error.message : "Could not change password.");
                  } finally {
                    setPasswordSaving(false);
                  }
                }}
              >
                {passwordSaving ? "Saving..." : "Change password"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <SaveBar dirty={dirty} saving={save.isPending} onCancel={reset} />
      </form>
    </SettingsPanel>
  );
}

const ALERT_TYPES: { key: keyof AlertPreferences; label: string; hint: string }[] = [
  { key: "criticalTemperature", label: "Critical temperature alerts", hint: "A shipment leaves its safe range." },
  { key: "sensorOffline", label: "Sensor offline alerts", hint: "A sensor stops sending readings." },
  { key: "lowBattery", label: "Low battery alerts", hint: "A sensor battery drops below the warning level." },
  { key: "delayedShipment", label: "Delayed shipment alerts", hint: "A shipment passes its expected delivery time." },
];
const CHANNELS: { key: keyof AlertPreferences; label: string }[] = [
  { key: "email", label: "Email notifications" },
  { key: "push", label: "Push notifications" },
  { key: "sms", label: "SMS notifications" },
];

export function AlertPreferencesPanel() {
  const { me, prefs } = useApp();
  const queryClient = useQueryClient();
  const [values, setValues] = useState(prefs.alerts);

  const save = useMutation({
    mutationFn: (next: AlertPreferences) => savePreferences(me.userId, { alerts: next }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["prefs"] });
      toast.success("Alert preferences saved");
    },
    onError: () => {
      setValues(prefs.alerts);
      toast.error("Your preferences could not be saved. Try again.");
    },
  });

  const toggle = (key: keyof AlertPreferences, checked: boolean) => {
    const next = { ...values, [key]: checked };
    setValues(next);
    save.mutate(next);
  };

  return (
    <SettingsPanel title="Alert preferences" description="Choose which alerts reach you and how.">
      <h3 className="text-base font-bold">Alerts in your notifications</h3>
      <ul className="mt-2 divide-y">
        {ALERT_TYPES.map((item) => (
          <li key={item.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-3.5">
            <label htmlFor={`pref-${item.key}`} className="min-w-0 cursor-pointer">
              <span className="block text-[15px] font-medium">{item.label}</span>
              <span className="block text-sm text-muted-foreground">{item.hint}</span>
            </label>
            <Switch id={`pref-${item.key}`} checked={values[item.key]} onCheckedChange={(checked) => toggle(item.key, checked)} />
          </li>
        ))}
      </ul>

      <h3 className="mt-7 text-base font-bold">Delivery channels</h3>
      <p className="text-sm text-muted-foreground">
        Your choices are saved. Messages start arriving on a channel once that messaging service is connected to your workspace.
      </p>
      <ul className="mt-2 divide-y">
        {CHANNELS.map((item) => (
          <li key={item.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-3.5">
            <label htmlFor={`pref-${item.key}`} className="cursor-pointer text-[15px] font-medium">
              {item.label}
            </label>
            <Switch id={`pref-${item.key}`} checked={values[item.key]} onCheckedChange={(checked) => toggle(item.key, checked)} />
          </li>
        ))}
      </ul>
    </SettingsPanel>
  );
}

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap gap-1 rounded-lg border bg-muted p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            "h-9 cursor-pointer rounded-md px-4 text-sm font-medium transition-colors",
            value === option.value ? "bg-card font-semibold text-primary shadow-panel" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function AppearancePanel() {
  const { me, prefs } = useApp();
  const queryClient = useQueryClient();
  const [values, setValues] = useState(prefs.appearance);

  const save = useMutation({
    mutationFn: (next: AppearancePreferences) => savePreferences(me.userId, { appearance: next }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["prefs"] }),
    onError: () => {
      setValues(prefs.appearance);
      applyTheme(prefs.appearance.theme);
      applyDensity(prefs.appearance.density);
      toast.error("Your appearance settings could not be saved. Try again.");
    },
  });

  const update = (patch: Partial<AppearancePreferences>) => {
    const next = { ...values, ...patch };
    setValues(next);
    applyTheme(next.theme);
    applyDensity(next.density);
    save.mutate(next);
  };

  return (
    <SettingsPanel title="Appearance" description="Changes apply straight away and follow you to other devices.">
      <div className="space-y-6">
        <FormRow label="Theme">
          <Segmented
            label="Theme"
            value={values.theme}
            onChange={(theme) => update({ theme })}
            options={[
              { value: "light", label: "Light" },
              { value: "dark", label: "Dark" },
              { value: "system", label: "System" },
            ]}
          />
        </FormRow>
        <FormRow label="Table density" hint="Compact fits more rows on screen.">
          <Segmented
            label="Table density"
            value={values.density}
            onChange={(density) => update({ density })}
            options={[
              { value: "comfortable", label: "Comfortable" },
              { value: "compact", label: "Compact" },
            ]}
          />
        </FormRow>
        <FormRow label="Date format">
          <Segmented
            label="Date format"
            value={values.dateFormat}
            onChange={(dateFormat) => update({ dateFormat })}
            options={[
              { value: "dmy", label: "24 Dec 2026" },
              { value: "mdy", label: "Dec 24, 2026" },
              { value: "iso", label: "2026-12-24" },
            ]}
          />
        </FormRow>
        <FormRow label="Time format">
          <Segmented
            label="Time format"
            value={values.timeFormat}
            onChange={(timeFormat) => update({ timeFormat })}
            options={[
              { value: "24h", label: "24-hour" },
              { value: "12h", label: "12-hour" },
            ]}
          />
        </FormRow>
      </div>
    </SettingsPanel>
  );
}
