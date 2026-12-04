import type { GroupItem } from "./types";

export function circleChoices(groups: GroupItem[]) {
  return groups.map((group) => ({
    id: group.id,
    name: group.name,
    members: group.members.map((member) => member.name).join(", "),
  }));
}
