import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useApp } from "@/hooks/use-app";
import { cn } from "@/lib/utils";

/** Narrows every page to one distribution hub, or shows the whole network. */
export function HubSelect({ className }: { className?: string }) {
  const { hubs, hubChoice, setHubChoice } = useApp();
  return (
    <Select value={hubChoice} onValueChange={setHubChoice}>
      <SelectTrigger aria-label="Hub" className={cn("h-11 rounded-lg bg-card px-3.5 text-[15px] font-medium", className)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent align="end">
        <SelectItem value="all">All hubs</SelectItem>
        {hubs
          .filter((hub) => hub.active)
          .map((hub) => (
            <SelectItem key={hub.id} value={hub.id}>
              {hub.name}
            </SelectItem>
          ))}
      </SelectContent>
    </Select>
  );
}
