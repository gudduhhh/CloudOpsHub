import { SignOutButton } from "@lovable.dev/lovable-auth-js";
import { Link, useRouter } from "@tanstack/react-router";
import { CircleHelp, LogOut, Settings, User } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { HelpContent } from "@/components/layout/HelpContent";
import { UserAvatar } from "@/components/shared/UserAvatar";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useApp } from "@/hooks/use-app";
import { logoutLocal } from "@/lib/local-auth";
import { ROLE_LABEL } from "@/lib/permissions";

export function ProfileMenu() {
  const { me, role } = useApp();
  const router = useRouter();
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" aria-label="Account menu" className="ml-1 cursor-pointer rounded-full">
            <UserAvatar name={me.name} src={me.avatarUrl} className="size-10" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-[min(18rem,calc(100vw-1.5rem))] max-w-[calc(100vw-1.5rem)] p-2">
          <DropdownMenuLabel className="flex items-center gap-3 p-2 font-normal">
            <UserAvatar name={me.name} src={me.avatarUrl} className="size-12" />
            <div className="min-w-0">
              <p className="truncate text-[15px] font-semibold">{me.name}</p>
              <p className="truncate text-[13px] text-muted-foreground">{me.email}</p>
              <p className="mt-0.5 flex items-center gap-1.5 text-[13px] text-muted-foreground">
                <span aria-hidden="true" className="size-2 rounded-full bg-success" />
                {ROLE_LABEL[role]}
              </p>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild className="cursor-pointer gap-3 py-2 text-[15px]">
            <Link to="/settings" search={{ section: "profile" }}>
              <User aria-hidden="true" />
              Profile
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild className="cursor-pointer gap-3 py-2 text-[15px]">
            <Link to="/settings">
              <Settings aria-hidden="true" />
              Settings
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem className="cursor-pointer gap-3 py-2 text-[15px]" onSelect={() => setHelpOpen(true)}>
            <CircleHelp aria-hidden="true" />
            Help and support
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem className="cursor-pointer gap-3 py-2 text-[15px]" onSelect={() => setLogoutOpen(true)}>
            <LogOut aria-hidden="true" />
            Log out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
        <DialogContent className="max-h-[85vh] w-[calc(100%-2rem)] max-w-md overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Help and support</DialogTitle>
            <DialogDescription>Shortcuts and what your role can do.</DialogDescription>
          </DialogHeader>
          <HelpContent />
        </DialogContent>
      </Dialog>

      <AlertDialog open={logoutOpen} onOpenChange={setLogoutOpen}>
        <AlertDialogContent className="w-[calc(100%-2rem)] max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle>Log out?</AlertDialogTitle>
            <AlertDialogDescription>
              You will need to sign in again to access ColdChain Guardian.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col-reverse gap-2 sm:flex-row">
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <Button
              variant="outline"
              className="border-critical/30 bg-critical-soft text-critical hover:bg-critical-soft/70 hover:text-critical"
              onClick={() => {
                logoutLocal();
                window.location.href = "/login";
              }}
            >
              Log out
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
