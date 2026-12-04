import { inviteLanding } from "@/lib/invite-landing";

export async function GET(_request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  return inviteLanding(token);
}
