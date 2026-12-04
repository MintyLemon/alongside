import { randomBytes } from "node:crypto";

export function generateIcsToken() {
  return randomBytes(24).toString("hex");
}
