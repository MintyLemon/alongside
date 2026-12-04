import { inviteLanding } from "@/lib/invite-landing";

export async function GET() {
  return inviteLanding(null);
}
