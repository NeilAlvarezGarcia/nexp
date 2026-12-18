type DriverError = { code?: string; cause?: unknown };

/** Drizzle wraps the driver's error, so walk the causes. */
function hasCode(error: unknown, code: string): boolean {
  for (
    let e = error as DriverError | undefined;
    e;
    e = e.cause as DriverError | undefined
  ) {
    if (e.code === code) return true;
  }
  return false;
}

// Postgres error codes: https://www.postgresql.org/docs/current/errcodes-appendix.html

export function isUniqueViolation(error: unknown): boolean {
  return hasCode(error, '23505');
}

export function isForeignKeyViolation(error: unknown): boolean {
  return hasCode(error, '23503');
}
