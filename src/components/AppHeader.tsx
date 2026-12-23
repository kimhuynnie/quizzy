import { Link } from "@tanstack/react-router";

import { APP_NAME } from "@/lib/brand";

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="18" className="fill-primary" />
      <path
        d="M32 49s-15-8.6-15-19.4c0-5 3.9-8.6 8.4-8.6 2.8 0 5.2 1.4 6.6 3.6 1.400-2.2 3.800-3.600 6.600-3.600 4.500 0 8.400 3.600 8.400 8.600C47 40.400 32 49 32 49z"
        className="fill-primary-foreground"
      />
      <path
        d="M25.500 31.500l4.500 4.500 8.500-8.500"
        fill="none"
        strokeWidth="3.600"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-primary"
      />
    </svg>
  );
}

export function AppHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-border/70 bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-2xl items-center px-4">
        <Link to="/" className="flex items-center gap-2 rounded-full pr-2">
          <BrandMark className="size-8 shrink-0" />
          <span className="font-display text-xl font-extrabold text-primary">{APP_NAME}</span>
        </Link>
      </div>
    </header>
  );
}
