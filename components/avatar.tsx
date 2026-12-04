import { cn } from "cn";

const tones = ["bg-[#f3d5c6]", "bg-[#ead9b4]", "bg-[#d5e4d6]", "bg-[#e5d5ea]", "bg-[#d6e0ee]", "bg-[#f0dcc8]"];

export function Avatar({ name, className }: { name: string; className?: string }) {
  const index = [...name].reduce((sum, char) => sum + char.charCodeAt(0), 0) % tones.length;
  return (
    <span
      className={cn(
        "inline-flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-foreground",
        tones[index],
        className,
      )}
      aria-hidden
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}
