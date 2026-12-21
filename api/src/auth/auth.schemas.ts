import { z } from 'zod';

const email = z.string().trim().toLowerCase().pipe(z.email().max(254));
// Length only: what makes a password strong enough is the Supabase project's setting.
const password = z.string().min(1).max(256);

export const credentialsSchema = z.object({ email, password });
export type Credentials = z.infer<typeof credentialsSchema>;

export const emailSchema = z.object({ email });
export type EmailBody = z.infer<typeof emailSchema>;

export const refreshSchema = z.object({
  refreshToken: z.string().min(1).max(512),
});
export type RefreshBody = z.infer<typeof refreshSchema>;

export const passwordSchema = z.object({ password });
export type PasswordBody = z.infer<typeof passwordSchema>;

export const changePasswordSchema = z.object({
  currentPassword: password,
  password,
});
export type ChangePasswordBody = z.infer<typeof changePasswordSchema>;
