import { cn } from "@/lib/utils";

/** Outlined cube mark. The same drawing is used for public/favicon.svg. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={cn("size-8 text-primary", className)}>
      <path d="M16 3 27 9.2v13.6L16 29 5 22.8V9.2L16 3Z" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
      <path
        d="M5.5 9.5 16 15.5l10.5-6M16 15.5V28.5"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className="text-[17px] font-bold leading-[1.1] tracking-tight">
        ColdChain
        <br />
        Guardian
      </span>
    </span>
  );
}
