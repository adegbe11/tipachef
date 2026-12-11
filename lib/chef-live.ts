/**
 * A deleted account keeps its row, so tips and paid bookings stay on file
 * and nobody else can take the handle. The row is marked with this role and
 * left out of every public page.
 */
export const DELETED_ROLE = "deleted";

export function isDeletedChef(chef: { role?: unknown } | null | undefined): boolean {
  return chef?.role === DELETED_ROLE;
}

/** SQL condition that leaves deleted accounts out (chefs table, no alias). */
export const LIVE_CHEF_SQL = `(role is null or role <> '${DELETED_ROLE}')`;
