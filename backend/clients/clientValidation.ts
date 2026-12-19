import { z } from "zod";

const optionalText = (maximum: number) =>
	z.string().trim().max(maximum).optional().nullable().transform((value) => value || null);

const optionalEmail = z.string().trim().max(255).optional().nullable()
	.refine((value) => !value || z.email().safeParse(value).success, "Enter a valid email address.")
	.transform((value) => value || null);

const clientFields = {
	clientName: z.string().trim().min(1, "Enter a client name.").max(150),
	email: optionalEmail,
	phoneNumber: optionalText(20),
	address: optionalText(65535).refine(
		(value) => value === null || Buffer.byteLength(value, "utf8") <= 65535,
		"Address is too long."
	),
};

export const createClientSchema = z.object({
	clientCode: z.string().trim().min(1, "Enter a client code.").max(50),
	...clientFields,
	status: z.enum(["active", "inactive"]).default("active"),
}).strict();

// Client codes and status cannot be changed through the edit endpoint.
export const editClientSchema = z.object(clientFields).strict();

export const clientStatusSchema = z.object({
	status: z.enum(["active", "inactive"]),
}).strict();
