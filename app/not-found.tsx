import { Wordmark } from "@/components/wordmark";
import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-5">
      <Wordmark />
      <h1 className="mt-8 font-display text-5xl">That page isn&apos;t on the calendar.</h1>
      <p className="mt-3 text-muted-foreground">It may be private, or it may never have been a plan.</p>
      <Link href="/home" className="mt-6 text-sm font-medium text-primary">
        Back home
      </Link>
    </div>
  );
}
