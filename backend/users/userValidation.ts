import { z } from "zod";
import { emailSchema, fullNameSchema, validatePassword } from "../auth/validation";

const password = z.string().superRefine((value, context) => {
	const result = validatePassword(value);
	if (result !== true) context.addIssue({ code: "custom", message: result });
});
const permission = z.enum(["allowed", "blocked"]);
const status = z.enum(["active", "inactive"]);

export const createUserSchema = z.object({
	clientId: z.number().int().positive().safe(),
	name: fullNameSchema,
	email: emailSchema,
	password,
	confirmPassword: z.string(),
	resetPermission: z.literal("blocked").default("blocked"),
	status: status.default("active"),
}).strict().refine((value) => value.password === value.confirmPassword, {
	path: ["confirmPassword"], message: "Passwords do not match.",
});

// Client assignment and role are deliberately absent and rejected by strict().
export const editUserSchema = z.object({
	name: fullNameSchema,
	email: emailSchema,
	resetPermission: permission,
	status: status.optional(),
}).strict();

export const resetUserPasswordSchema = z.object({
	password,
	confirmPassword: z.string(),
}).strict().refine((value) => value.password === value.confirmPassword, {
	path: ["confirmPassword"], message: "Passwords do not match.",
});

export const userStatusSchema = z.object({ status }).strict();
