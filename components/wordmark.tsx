import { cn } from "cn";

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("font-display text-[1.35rem] leading-none tracking-tight text-foreground", className)}>
      Along
      <span className="italic text-primary">side</span>
    </span>
  );
}
