import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "./auth";
import { getDb } from "./db";
import { user } from "./schema";

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  city: string | null;
  image: string | null;
  icsToken: string | null;
};

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const [row] = await getDb()
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      city: user.city,
      image: user.image,
      icsToken: user.icsToken,
    })
    .from(user)
    .where(eq(user.id, session.user.id))
    .limit(1);
  return row ?? null;
});

export async function requireUser() {
  const current = await getCurrentUser();
  if (!current) redirect("/sign-in");
  return current;
}

export async function pathname() {
  return (await headers()).get("x-pathname") ?? "";
}
