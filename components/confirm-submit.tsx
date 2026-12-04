"use client";

import { Button } from "@/components/ui/button";

export function ConfirmSubmit({
  action,
  id,
  label,
  message,
}: {
  action: (formData: FormData) => void | Promise<void>;
  id: string;
  label: string;
  message: string;
}) {
  return (
    <form
      action={action}
      onSubmit={(event) => {
        if (!window.confirm(message)) event.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant="destructive" className="h-9">
        {label}
      </Button>
    </form>
  );
}
