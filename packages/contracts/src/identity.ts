import { z } from 'zod';
import { timezoneSchema } from './common.js';
import { userSettingsSchema } from './settings.js';

/** Minimum password length. The API configures Better Auth with the same value. */
export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 128;

export const displayNameSchema = z.string().trim().min(1, 'Enter your name').max(80);
export const emailSchema = z.email('Enter a valid email address').max(254);
export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters`)
  .max(PASSWORD_MAX_LENGTH);

/** Sign-up form. Submitted to Better Auth (`POST /api/auth/sign-up/email`). */
export const signUpSchema = z.object({
  name: displayNameSchema,
  email: emailSchema,
  password: passwordSchema,
});
export type SignUpInput = z.infer<typeof signUpSchema>;

/** Sign-in form. Submitted to Better Auth (`POST /api/auth/sign-in/email`). */
export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Enter your password').max(PASSWORD_MAX_LENGTH),
});
export type SignInInput = z.infer<typeof signInSchema>;

/**
 * The signed-in user as returned by the API.
 * `timezone` is null until the user confirms it during onboarding.
 */
export const userSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  email: z.string(),
  timezone: z.string().nullable(),
  createdAt: z.iso.datetime(),
});
export type User = z.infer<typeof userSchema>;

/** GET /api/v1/me */
export const meResponseSchema = z.object({
  user: userSchema,
  settings: userSettingsSchema,
});
export type MeResponse = z.infer<typeof meResponseSchema>;

/**
 * PATCH /api/v1/me — profile fields the user may change.
 * There is deliberately no `id` or `userId` here: identity comes from the session.
 */
export const updateProfileSchema = z
  .object({
    name: displayNameSchema.optional(),
    timezone: timezoneSchema.optional(),
  })
  .strict()
  .refine((value) => value.name !== undefined || value.timezone !== undefined, {
    message: 'Provide at least one field to update',
  });
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
