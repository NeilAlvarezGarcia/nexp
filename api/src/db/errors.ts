type DriverError = { code?: string; rawCode?: number; cause?: unknown };

/** Drizzle wraps the driver's error, so walk the causes. */
function hasCode(error: unknown, code: string, rawCode: number): boolean {
  for (
    let e = error as DriverError | undefined;
    e;
    e = e.cause as DriverError | undefined
  ) {
    if (e.code === code || e.rawCode === rawCode) return true;
  }
  return false;
}

export function isUniqueViolation(error: unknown): boolean {
  return hasCode(error, 'SQLITE_CONSTRAINT_UNIQUE', 2067);
}

export function isForeignKeyViolation(error: unknown): boolean {
  return hasCode(error, 'SQLITE_CONSTRAINT_FOREIGNKEY', 787);
}
