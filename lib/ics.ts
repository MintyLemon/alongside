export type CalendarEvent = {
  id: string;
  title: string;
  description: string;
  location?: string | null;
  startsAt: Date;
  endsAt: Date;
  allDay?: boolean;
  allDayStart?: string;
  allDayEndExclusive?: string;
};

function escapeText(value: string) {
  return value
    .replaceAll("\\", "\\\\")
    .replaceAll("\n", "\\n")
    .replaceAll(",", "\\,")
    .replaceAll(";", "\\;");
}

function fold(line: string) {
  if (line.length <= 73) return line;
  let output = "";
  let rest = line;
  while (rest.length > 73) {
    const take = output.length === 0 ? 73 : 72;
    output += `${rest.slice(0, take)}\r\n `;
    rest = rest.slice(take);
  }
  return output + rest;
}

function formatStamp(date: Date) {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

export function buildCalendar(name: string, events: CalendarEvent[]) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Alongside//Calendar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(name)}`,
    "X-PUBLISHED-TTL:PT1H",
  ];
  const stamped = formatStamp(new Date());
  for (const event of events) {
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${event.id}@alongside`);
    lines.push(`DTSTAMP:${stamped}`);
    if (event.allDay && event.allDayStart && event.allDayEndExclusive) {
      lines.push(`DTSTART;VALUE=DATE:${event.allDayStart.replaceAll("-", "")}`);
      lines.push(`DTEND;VALUE=DATE:${event.allDayEndExclusive.replaceAll("-", "")}`);
    } else {
      lines.push(`DTSTART:${formatStamp(event.startsAt)}`);
      lines.push(`DTEND:${formatStamp(event.endsAt)}`);
    }
    lines.push(`SUMMARY:${escapeText(event.title)}`);
    if (event.location) lines.push(`LOCATION:${escapeText(event.location)}`);
    if (event.description) lines.push(`DESCRIPTION:${escapeText(event.description)}`);
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
