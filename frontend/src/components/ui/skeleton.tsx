// Phase 2: minimal Skeleton (mirrors shadcn API without adding new install).
// Usage: <Skeleton className="h-4 w-1/2" />

import { cn } from "@/lib/utils";

export function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden
      className={cn(
        "animate-pulse rounded-md bg-secondary",
        "motion-reduce:animate-none",
        className
      )}
      {...props}
    />
  );
}
