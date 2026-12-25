import { initialsOf } from "@/lib/formatters";
import { cn } from "@/lib/utils";

interface UserAvatarProps {
  name: string;
  src: string | null;
  className?: string;
}

/** The person's photo, or their initials when they have not added one. */
export function UserAvatar({ name, src, className }: UserAvatarProps) {
  if (src) {
    return <img src={src} alt="" className={cn("size-10 shrink-0 rounded-full object-cover", className)} />;
  }
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-sm font-semibold text-primary",
        className,
      )}
    >
      {initialsOf(name)}
    </span>
  );
}
