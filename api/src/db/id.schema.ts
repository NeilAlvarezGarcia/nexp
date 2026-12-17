import { z } from 'zod';

/** A numeric id from the path. */
export const idSchema = z.coerce.number().int().positive();
