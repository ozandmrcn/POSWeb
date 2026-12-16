/*
 * Auth form schemas (Web PLAN 3.3). The limits mirror the backend DTOs in
 * the OpenAPI snapshot exactly — register name 2-80 (backend trims),
 * email max 254 (backend trims, lowercases and IsEmail-checks), password
 * 8-128 with NO trimming and NO complexity rule — so users get instant
 * feedback while the server stays the authority. There is deliberately
 * no letter/digit/symbol rule: the backend has none, and inventing one
 * client-side would reject passwords the API would accept. Messages are
 * injected translated strings from the forms; this module stays
 * UI-framework-free and unit-testable.
 */
import { z } from "zod";

export const NAME_MIN_LENGTH = 2;
export const NAME_MAX_LENGTH = 80;
export const EMAIL_MAX_LENGTH = 254;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

export interface AuthValidationMessages {
  nameTooShort: string;
  nameTooLong: string;
  emailInvalid: string;
  emailTooLong: string;
  passwordTooShort: string;
  passwordTooLong: string;
}

function emailField(messages: AuthValidationMessages) {
  // Trim before measuring/checking like the backend Transform does; the
  // length cap is checked before the format so an over-long address gets
  // the length message, anything malformed gets the format message.
  return z
    .string()
    .trim()
    .min(1, { message: messages.emailInvalid })
    .max(EMAIL_MAX_LENGTH, { message: messages.emailTooLong })
    .pipe(z.email({ message: messages.emailInvalid }));
}

function passwordField(messages: AuthValidationMessages) {
  return z
    .string()
    .min(PASSWORD_MIN_LENGTH, { message: messages.passwordTooShort })
    .max(PASSWORD_MAX_LENGTH, { message: messages.passwordTooLong });
}

export function createRegisterSchema(messages: AuthValidationMessages) {
  return z.object({
    name: z
      .string()
      .trim()
      .min(NAME_MIN_LENGTH, { message: messages.nameTooShort })
      .max(NAME_MAX_LENGTH, { message: messages.nameTooLong }),
    email: emailField(messages),
    password: passwordField(messages),
  });
}

export function createLoginSchema(messages: AuthValidationMessages) {
  return z.object({
    email: emailField(messages),
    password: passwordField(messages),
  });
}

export function createForgotPasswordSchema(messages: AuthValidationMessages) {
  return z.object({ email: emailField(messages) });
}

export function createResetPasswordSchema(
  messages: AuthValidationMessages,
  codeInvalid: string,
) {
  return z.object({
    email: emailField(messages),
    code: z.string().regex(/^\d{6}$/, { message: codeInvalid }),
    newPassword: passwordField(messages),
  });
}

export function createChangePasswordSchema(messages: AuthValidationMessages) {
  return z.object({
    currentPassword: z
      .string()
      .max(PASSWORD_MAX_LENGTH, { message: messages.passwordTooLong }),
    newPassword: passwordField(messages),
  });
}

export type RegisterValues = z.infer<ReturnType<typeof createRegisterSchema>>;
export type LoginValues = z.infer<ReturnType<typeof createLoginSchema>>;
export type ForgotPasswordValues = z.infer<
  ReturnType<typeof createForgotPasswordSchema>
>;
export type ResetPasswordValues = z.infer<
  ReturnType<typeof createResetPasswordSchema>
>;
export type ChangePasswordValues = z.infer<
  ReturnType<typeof createChangePasswordSchema>
>;
