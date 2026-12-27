/** The one account allowed to bypass the scoped co-admin permission system. */
export function primaryAdminEmail() {
  const configured = process.env.ADMIN_EMAIL ?? process.env.ADMIN_EMAILS ?? "";
  // Keep compatibility with earlier comma-separated configuration while
  // ensuring only the first address can ever become the primary admin.
  return configured.split(",")[0]?.trim().toLowerCase() ?? "";
}

export function isPrimaryAdminEmail(email: string | null | undefined) {
  return !!email && email.trim().toLowerCase() === primaryAdminEmail();
}
