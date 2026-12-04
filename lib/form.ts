import { eachDay, isValidDate, parseWallTime } from "./dates";

export type FieldError = { ok: false; error: string };

function fail(error: string): FieldError {
  return { ok: false, error };
}

export function clean(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

export function checkedIds(formData: FormData, name: string) {
  return formData.getAll(name).map(String).filter(Boolean);
}

export function planFields(formData: FormData) {
  const title = clean(formData.get("title"));
  const description = clean(formData.get("description"));
  const groupIds = checkedIds(formData, "groupIds");
  if (title.length < 2) return fail("Give it a title of at least 2 characters.");
  if (title.length > 120) return fail("Keep the title under 120 characters.");
  if (description.length > 2000) return fail("Keep the description under 2,000 characters.");
  return {
    ok: true as const,
    title,
    description: description || null,
    visibility: groupIds.length > 0 ? ("groups" as const) : ("all_friends" as const),
    groupIds,
  };
}

export function eventFields(formData: FormData) {
  const shared = planFields(formData);
  if (!shared.ok) return shared;
  const location = clean(formData.get("location"));
  const joinNote = clean(formData.get("joinNote"));
  const startsAt = parseWallTime(clean(formData.get("startsAt")));
  const endsAt = parseWallTime(clean(formData.get("endsAt")));
  const deadline = clean(formData.get("rsvpDeadline"));
  if (location.length > 160) return fail("Keep the place under 160 characters.");
  if (joinNote.length > 500) return fail("Keep the come-join-me note under 500 characters.");
  if (!startsAt || !endsAt) return fail("Add a start and end time.");
  if (endsAt <= startsAt) return fail("The end needs to be after the start.");
  if (deadline && !isValidDate(deadline)) return fail("That deadline date doesn't look right.");
  return {
    ok: true as const,
    title: shared.title,
    description: shared.description,
    visibility: shared.visibility,
    groupIds: shared.groupIds,
    location: location || null,
    joinNote: joinNote || null,
    startsAt,
    endsAt,
    rsvpDeadline: deadline || null,
  };
}

export function tripFields(formData: FormData) {
  const shared = planFields(formData);
  if (!shared.ok) return shared;
  const destination = clean(formData.get("destination"));
  const windowStart = clean(formData.get("windowStart"));
  const windowEnd = clean(formData.get("windowEnd"));
  if (destination.length > 160) return fail("Keep the destination under 160 characters.");
  if (!isValidDate(windowStart) || !isValidDate(windowEnd)) {
    return fail("Add the rough start and end of the window.");
  }
  if (windowEnd < windowStart) return fail("The window end needs to be on or after the start.");
  if (eachDay(windowStart, windowEnd).length > 400) {
    return fail("Keep the window under about a year.");
  }
  return {
    ok: true as const,
    title: shared.title,
    description: shared.description,
    visibility: shared.visibility,
    groupIds: shared.groupIds,
    destination: destination || null,
    windowStart,
    windowEnd,
  };
}

export function rangeFields(formData: FormData) {
  const start = clean(formData.get("start"));
  const end = clean(formData.get("end"));
  const status = clean(formData.get("status"));
  const note = clean(formData.get("note"));
  if (!isValidDate(start) || !isValidDate(end)) return fail("Pick a start and end date.");
  if (end < start) return fail("The end date needs to be on or after the start.");
  const days = eachDay(start, end);
  if (days.length > 120) return fail("Mark up to 120 days at a time.");
  if (status !== "busy" && status !== "free") return fail("Mark the stretch busy or free.");
  if (note.length > 160) return fail("Keep the note short.");
  return { ok: true as const, start, end, days, status, note: note || null };
}
