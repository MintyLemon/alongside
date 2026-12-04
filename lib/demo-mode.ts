/**
 * One-click demo accounts on the sign-in page.
 *
 * `NEXT_PUBLIC_DEMO_MODE=true` shows them even on a production build.
 * `NEXT_PUBLIC_DEMO_MODE=false` hides them even in local dev.
 * When the flag is unset, they show only outside production, so the live site stays quiet.
 */
export function isDemoMode() {
  const flag = process.env.NEXT_PUBLIC_DEMO_MODE?.trim().toLowerCase();
  if (flag === "true") return true;
  if (flag === "false") return false;
  return process.env.NODE_ENV !== "production";
}
