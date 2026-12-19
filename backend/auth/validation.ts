import { z } from "zod";
import { LoginInput } from "./auth.types";

const emailSchema = z.string().trim().toLowerCase().email().max(255);
export const fullNameSchema = z.string().trim().min(2).max(100);
const COMMON_PASSWORDS = new Set([
  "123456789012345",
  "passwordpassword",
  "password1234567",
  "qwertyuiopasdfg",
  "adminadminadmin",
  "letmeinletmein!",
  "welcome12345678",
  "changeme123456",
]);

const passwordCharacterCount = (value: string): number => Array.from(value).length;

export const validatePassword = (value: string): true | string => {
  if (passwordCharacterCount(value) < 12) {
    return "Password must contain at least 12 characters.";
  }

  if (Buffer.byteLength(value, "utf8") > 72) {
    return "Password must not exceed 72 UTF-8 bytes.";
  }

  if (COMMON_PASSWORDS.has(value.toLowerCase())) {
    return "Choose a less common password.";
  }

  return true;
};

export const validatePasswordConfirmation = (value: string, originalPassword: string): true | string => {
  if (value.length === 0) {
    return "Please confirm your password.";
  }

  return value === originalPassword ? true : "Passwords do not match. Please try again.";
};

export const validateSuperAdminEmail = (value: string): true | string => {
  const trimmedValue = value.trim();

  if (trimmedValue !== trimmedValue.toLowerCase()) {
    return "Email address must be in lowercase. Please enter a valid lowercase email.";
  }

  return emailSchema.safeParse(trimmedValue).success
    ? true
    : "Enter a valid email address, for example admin@example.com.";
};

const passwordSchema = z.string().refine((value) => validatePassword(value) === true, {
  message: "Password does not meet the password policy.",
});

export const createSuperAdminInputSchema = z
  .object({
    name: fullNameSchema,
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .superRefine((input, context) => {
    if (input.password !== input.confirmPassword) {
      context.addIssue({
        code: "custom",
        path: ["confirmPassword"],
        message: "Passwords do not match",
      });
    }
  });

const superAdminLoginSchema = z.object({
  mode: z.literal("super_admin"),
  email: emailSchema,
  password: passwordSchema,
});

const clientLoginSchema = z.object({
  mode: z.literal("client"),
  clientCode: z.string().trim().min(1).max(50),
  email: emailSchema,
  password: passwordSchema,
});

export const loginInputSchema = z.discriminatedUnion("mode", [superAdminLoginSchema, clientLoginSchema]);

export type CreateSuperAdminInput = z.infer<typeof createSuperAdminInputSchema>;
export { emailSchema };

export const parseLoginInput = (value: unknown): LoginInput => loginInputSchema.parse(value) as LoginInput;
