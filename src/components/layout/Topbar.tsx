import { CircleHelp, Menu } from "lucide-react";

import { GlobalSearch } from "@/components/layout/GlobalSearch";
import { HelpContent } from "@/components/layout/HelpContent";
import { HubSelect } from "@/components/layout/HubSelect";
import { NotificationsMenu } from "@/components/layout/NotificationsMenu";
import { ProfileMenu } from "@/components/layout/ProfileMenu";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export function Topbar({ onOpenMenu }: { onOpenMenu: () => void }) {
  return (
    <header className="sticky top-0 z-30 flex h-[76px] items-center gap-2 bg-background/90 px-4 backdrop-blur-sm sm:gap-3 sm:px-6">
      <Button
        variant="ghost"
        size="icon-lg"
        className="-ml-2 shrink-0 lg:hidden [&_svg]:size-[22px]"
        onClick={onOpenMenu}
        aria-label="Open navigation"
      >
        <Menu className="size-[22px]" />
      </Button>

      <div className="flex min-w-0 flex-1">
        <GlobalSearch />
      </div>

      <HubSelect className="hidden w-[200px] shrink-0 md:flex" />

      <div className="flex shrink-0 items-center">
        <NotificationsMenu />
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="ghost" size="icon-lg" className="hidden rounded-lg sm:inline-flex [&_svg]:size-[22px]" aria-label="Help">
              <CircleHelp className="size-[22px]" strokeWidth={1.75} />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-80 p-4">
            <HelpContent />
          </PopoverContent>
        </Popover>
        <ProfileMenu />
      </div>
    </header>
  );
}
