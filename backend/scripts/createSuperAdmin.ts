import { input } from "@inquirer/prompts";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";
import { MySqlAuthRepository, DuplicateSuperAdminError } from "../auth/authRepository";
import {
	createSuperAdminInputSchema,
	fullNameSchema,
	validatePassword,
	validatePasswordConfirmation,
	validateSuperAdminEmail,
} from "../auth/validation";
import { pool, verifyDatabaseConnection } from "../config/db";
import {
	promptSuperAdminSetup,
} from "./maskedPasswordPrompt";

dotenv.config({ quiet: true });

export const isPromptCancellation = (error: unknown): boolean =>
	error instanceof Error && error.name === "ExitPromptError";

export const run = async (): Promise<void> => {
	let databaseReady = false;

	try {
		const repository = new MySqlAuthRepository(pool);

		console.log("\n========================================");
		console.log("       CUROVOX — SUPER ADMIN SETUP");
		console.log("========================================\n");
		await verifyDatabaseConnection();
		console.log("  Database connection: verified");
		await repository.verifySchema();
		console.log("  Database schema: verified\n");
		console.log("----------------------------------------");
		console.log("Enter the Super Admin account details.");
		console.log("----------------------------------------\n");
		databaseReady = true;

		const name = await input({
			message: "Full name:",
			validate: (value) => {
				const result = fullNameSchema.safeParse(value);
				return result.success ? true : "Full name is required and must be 2–100 characters.";
			},
		});
		const email = await input({
			message: "Email:",
			validate: async (value) => {
				const validationResult = validateSuperAdminEmail(value);
				if (validationResult !== true) return validationResult;
				const normalizedEmail = value.trim().toLowerCase();

				try {
					if (await repository.superAdminEmailExists(normalizedEmail)) {
						return "User already exists with this email address. Please enter a different email address.";
					}
				} catch {
					return "Unable to verify email availability. Please try again.";
				}

				return true;
			},
		});

		console.log("\nPassword requirements:");
		console.log("  • Minimum 12 characters");
		console.log("  • Maximum 72 UTF-8 bytes");
		console.log("  • Spaces and special characters are allowed");
		console.log("  • Common or easily guessed passwords are rejected\n");

		const normalizedName = name.trim();
		const normalizedEmail = email.trim().toLowerCase();
		const accountSummary = [
			"----------------------------------------",
			"Account summary",
			"----------------------------------------",
			`  Full name:       ${normalizedName}`,
			`  Email:           ${normalizedEmail}`,
			"  Role:            Super Admin",
			"  Status:          Active",
			"  Reset permission: Allowed",
			"----------------------------------------",
		].join("\n");
		const { password: enteredPassword, confirmation: confirmPassword, shouldCreate } =
			await promptSuperAdminSetup(
				validatePassword,
				(value, originalPassword) =>
					validatePasswordConfirmation(value, originalPassword),
				accountSummary
			);

		if (!shouldCreate) {
			console.log("\nNo account was created. Setup cancelled by user.");
			return;
		}

		const validated = createSuperAdminInputSchema.parse({
			name: normalizedName,
			email: normalizedEmail,
			password: enteredPassword,
			confirmPassword,
		});
		const passwordHash = await bcrypt.hash(validated.password, 12);

		await repository.createSuperAdmin({
			name: validated.name,
			email: validated.email.toLowerCase(),
			passwordHash,
		});

		console.log("\nSuper Admin account created successfully.");
	} catch (error) {
		if (isPromptCancellation(error)) {
			console.log("\nSuper Admin setup cancelled. No account was created.");
			return;
		}

		if (error instanceof DuplicateSuperAdminError) {
			console.error("\nA Super Admin account with this email already exists.");
			process.exitCode = 1;
			return;
		}

		if (!databaseReady) {
			console.error("\nSuper Admin setup could not verify the local database connection/schema.");
			process.exitCode = 1;
			return;
		}

		if (error instanceof Error) {
			console.error("\nSuper Admin setup failed. No account was created.");
			process.exitCode = 1;
			return;
		}

		console.error("\nSuper Admin setup failed.");
		process.exitCode = 1;
	} finally {
		await pool.end().catch(() => undefined);
	}
};

if (require.main === module) {
	void run();
}
