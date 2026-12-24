export const roles = ["CUSTOMER", "PROVIDER", "ADMIN"] as const;
export type Role = (typeof roles)[number];

export function verifiedRoles(groups: unknown): Role[] {
  return Array.isArray(groups)
    ? roles.filter((role) => groups.includes(role))
    : [];
}

// activeRole is a preference, not authorization; Cognito groups are authoritative.
export function selectRole(groups: Role[], preference: unknown): Role | null {
  if (groups.includes("ADMIN")) return "ADMIN";
  if (preference === "CUSTOMER" || preference === "PROVIDER") {
    if (groups.includes(preference)) return preference;
  }
  return groups.includes("PROVIDER")
    ? "PROVIDER"
    : groups.includes("CUSTOMER")
      ? "CUSTOMER"
      : null;
}
