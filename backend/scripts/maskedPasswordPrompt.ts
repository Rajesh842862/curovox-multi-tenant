import readline from "readline";
import { Writable } from "stream";

export type PasswordValidation = (value: string) => true | string;

export interface SuperAdminPromptResult {
	password: string;
	confirmation: string;
	shouldCreate: boolean;
}

type RawModeInput = {
	setRawMode?: (mode: boolean) => unknown;
};

const maskedLength = (value: string): number => Array.from(value).length;

const createCancellationError = (): Error => {
	const error = new Error("User cancelled Super Admin setup.");
	error.name = "ExitPromptError";
	return error;
};

export const promptSuperAdminSetup = (
	validatePassword: PasswordValidation,
	validateConfirmation: (value: string, password: string) => true | string,
	accountSummary: string,
	input: NodeJS.ReadStream = process.stdin,
	output: Writable = process.stdout
): Promise<SuperAdminPromptResult> => {
	const rawModeInput = input as unknown as RawModeInput;

	if (!input.isTTY || typeof rawModeInput.setRawMode !== "function") {
		return Promise.reject(new Error("An interactive terminal is required for Super Admin setup."));
	}

	readline.emitKeypressEvents(input);
	rawModeInput.setRawMode(true);
	input.resume();

	return new Promise<SuperAdminPromptResult>((resolve, reject) => {
		let value = "";
		let originalPassword = "";
		let stage: "password" | "confirmation" | "account" = "password";
		let settled = false;

		const renderPrompt = (): void => {
			if (stage === "password") {
				output.write(`? Password: ${"*".repeat(maskedLength(value))}`);
			} else if (stage === "confirmation") {
				output.write(`? Confirm password: ${"*".repeat(maskedLength(value))}`);
			} else {
				output.write("? Create Super Admin account? (y/N) ");
			}
		};

		const cleanup = (): void => {
			if (settled) return;
			settled = true;
			input.removeListener("keypress", onKeypress);
			rawModeInput.setRawMode?.(false);
		};

		const cancel = (): void => {
			cleanup();
			output.write("\n");
			reject(createCancellationError());
		};

		const onKeypress = (character: string, key: readline.Key): void => {
			if (settled) return;

			if (key.ctrl && key.name === "c") {
				cancel();
				return;
			}

			if (key.name === "backspace") {
				if (value.length > 0) {
					value = Array.from(value).slice(0, -1).join("");
					output.write("\b \b");
				}
				return;
			}

			if (key.name === "return" || key.name === "enter") {
				// Enter is a submission key, not password content. On Windows
				// readline may provide the carriage return as `character`.
			} else if (stage === "account") {
				if (character === "y" || character === "Y") value = "y";
				if (character === "n" || character === "N") value = "n";
			} else if (!key.ctrl && !key.meta && character && character !== "\u001b") {
				value += character;
				output.write("*");
			}

			if (key.name !== "return" && key.name !== "enter") return;

			if (stage === "password" || stage === "confirmation") {
				const validationResult = stage === "password"
					? validatePassword(value)
					: validateConfirmation(value, originalPassword);

				if (validationResult !== true) {
					output.write(`\n> ${validationResult}\n`);
					value = "";
					renderPrompt();
					return;
				}

				if (stage === "password") {
					originalPassword = value;
					value = "";
					stage = "confirmation";
					output.write(`\r✔ Password: ${"*".repeat(maskedLength(originalPassword))}\n`);
					renderPrompt();
					return;
				}

				const confirmation = value;
				value = "";
				stage = "account";
				output.write(`\r✔ Confirm password: ${"*".repeat(maskedLength(confirmation))}\n`);
				output.write(`\n${accountSummary}\n`);
				renderPrompt();
				return;
			}

			if (value === "" || value === "n") {
				cleanup();
				output.write("n\n");
				resolve({ password: originalPassword, confirmation: "", shouldCreate: false });
				return;
			}

			if (value === "y") {
				cleanup();
				output.write("y\n");
				resolve({ password: originalPassword, confirmation: originalPassword, shouldCreate: true });
				return;
			}

			output.write("\n> Please answer y or n.\n");
			value = "";
			renderPrompt();
		};

		input.on("keypress", onKeypress);
		renderPrompt();
	});
};
