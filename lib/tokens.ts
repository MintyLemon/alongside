import { randomBytes } from "node:crypto";

export function generateIcsToken() {
  return randomBytes(24).toString("hex");
}

export function generateInviteToken() {
  return randomBytes(32).toString("base64url");
}
