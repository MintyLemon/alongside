"use server";

import { revalidatePath } from "next/cache";
import { adoptGoogleLink, disconnectCalendar, saveGoogleSelection, saveIcsLink } from "./sync";
import { clean } from "../form";
import { requireUser } from "../session";
import type { ActionState } from "../types";

function refreshViews() {
  revalidatePath("/settings");
  revalidatePath("/home");
  revalidatePath("/calendar");
  revalidatePath("/calendar/from");
  revalidatePath("/availability");
  revalidatePath("/overlap");
  revalidatePath("/groups");
  revalidatePath("/trips");
}

export async function finishGoogleLink(): Promise<ActionState> {
  const current = await requireUser();
  const result = await adoptGoogleLink(current.id);
  refreshViews();
  if (!result.ok) return { error: result.error };
  return null;
}

export async function connectIcsFeed(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const current = await requireUser();
  const result = await saveIcsLink(current.id, clean(formData.get("feedUrl")));
  refreshViews();
  if (!result.ok) return { error: result.error };
  return null;
}

export async function updateGoogleCalendars(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const current = await requireUser();
  const ids = formData.getAll("calendarId").map(String);
  const result = await saveGoogleSelection(current.id, ids);
  refreshViews();
  if (!result.ok) return { error: result.error };
  return null;
}

export async function disconnectGoogleCalendar() {
  const current = await requireUser();
  await disconnectCalendar(current.id, "google");
  refreshViews();
}

export async function disconnectIcsFeed() {
  const current = await requireUser();
  await disconnectCalendar(current.id, "ics");
  refreshViews();
}
