/**
 * A deleted account keeps its row, so tips and paid bookings stay on file
 * and nobody else can take the handle. The row is marked with this role and
 * left out of every public page.
 */
export const DELETED_ROLE = "deleted";

/** Supabase `.or()` filter that leaves deleted accounts out. */
export const LIVE_CHEFS = `role.is.null,role.neq.${DELETED_ROLE}`;

export function isDeletedChef(chef: { role?: unknown } | null | undefined): boolean {
  return chef?.role === DELETED_ROLE;
}
