/* Messages to staff (backend Phase 33). */
export type MessageTarget =
  | { kind: "ALL" }
  | { kind: "ROLES"; roles: string[] }
  | { kind: "CUSTOM_ROLES"; customRoleIds: string[] }
  | { kind: "MEMBERS"; memberIds: string[] };

export interface MessageRecipients {
  members: {
    id: string;
    name: string;
    role: string;
    customRoleId: string | null;
  }[];
  customRoles: { id: string; name: string }[];
}

export interface SentMessage {
  id: string;
  title: string;
  body: string;
  recipientCount: number;
  readCount?: number;
  createdAt: string;
}

export interface SendMessageInput {
  title: string;
  body: string;
  target: MessageTarget;
}

export const TITLE_MAX = 80;
export const BODY_MAX = 500;

/** How many people the picker expects; the server's answer is the truth. */
export function countRecipients(
  recipients: MessageRecipients,
  target: MessageTarget,
): number {
  const { members } = recipients;
  if (target.kind === "ALL") return members.length;
  if (target.kind === "ROLES")
    return members.filter((member) => target.roles.includes(member.role))
      .length;
  if (target.kind === "CUSTOM_ROLES")
    return members.filter(
      (member) =>
        member.customRoleId &&
        target.customRoleIds.includes(member.customRoleId),
    ).length;
  return target.memberIds.length;
}
