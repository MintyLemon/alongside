"use client";

import { setInterest, setRsvp } from "@/lib/actions";
import type { InterestStatus, RsvpStatus } from "@/lib/types";
import { useState, useTransition } from "react";

const rsvpOptions: { status: RsvpStatus; label: string }[] = [
  { status: "in", label: "I'm in" },
  { status: "interested", label: "Interested" },
  { status: "out", label: "Can't" },
];

const interestOptions: { status: InterestStatus; label: string }[] = [
  { status: "in", label: "I'm in" },
  { status: "interested", label: "Interested" },
  { status: "pass", label: "Can't this time" },
];

function Choice({
  pressed,
  label,
  pending,
  onClick,
}: {
  pressed: boolean;
  label: string;
  pending: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      disabled={pending}
      onClick={onClick}
      className={`h-9 rounded-full border px-3 text-sm font-medium transition-colors disabled:opacity-60 ${
        pressed
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-card hover:bg-paper-deep"
      }`}
    >
      {label}
    </button>
  );
}

export function RsvpControls({ eventId, current }: { eventId: string; current: RsvpStatus | null }) {
  const [status, setStatus] = useState(current);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap gap-2">
      {rsvpOptions.map((option) => (
        <Choice
          key={option.status}
          label={option.label}
          pressed={status === option.status}
          pending={pending}
          onClick={() => {
            const previous = status;
            setStatus(option.status);
            start(async () => {
              const result = await setRsvp(eventId, option.status);
              if (result?.error) setStatus(previous);
            });
          }}
        />
      ))}
    </div>
  );
}

export function InterestControls({
  tripId,
  current,
}: {
  tripId: string;
  current: InterestStatus | null;
}) {
  const [status, setStatus] = useState(current);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap gap-2">
      {interestOptions.map((option) => (
        <Choice
          key={option.status}
          label={option.label}
          pressed={status === option.status}
          pending={pending}
          onClick={() => {
            const previous = status;
            setStatus(option.status);
            start(async () => {
              const result = await setInterest(tripId, option.status);
              if (result?.error) setStatus(previous);
            });
          }}
        />
      ))}
    </div>
  );
}
