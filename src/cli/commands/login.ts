import type { Command } from "commander";
import { Corvo } from "../../client";
import { DEFAULT_BASE_URL, configPath, maskKey, readConfig, writeConfig } from "../config";
import { failFatal } from "../output";

/** Reads one line from the terminal; with `hidden` the typed characters are not echoed. */
export async function prompt(question: string, hidden = false): Promise<string> {
	const { createInterface } = await import("node:readline");
	const stdin = process.stdin;
	const rl = createInterface({
		input: stdin,
		output: process.stderr,
		terminal: Boolean(stdin.isTTY),
	});
	if (hidden && stdin.isTTY) {
		const rlAny = rl as unknown as { _writeToOutput: (text: string) => void };
		rlAny._writeToOutput = (text: string) => {
			// Keep the question visible, swallow what the user types.
			if (text.startsWith(question)) process.stderr.write(text);
		};
	}
	return new Promise((resolve) => {
		rl.question(question, (answer) => {
			rl.close();
			if (hidden && stdin.isTTY) process.stderr.write("\n");
			resolve(answer.trim());
		});
	});
}

export function registerLogin(program: Command): void {
	program
		.command("login")
		.description("Save the base URL and API key after checking them against the API")
		.option("--base-url <url>", `API base URL (default ${DEFAULT_BASE_URL})`)
		.option("--api-key <key>", "API key (corvo_test_... or corvo_live_...)")
		.action(async function (this: Command) {
			const opts = this.opts() as { baseUrl?: string; apiKey?: string };
			const current = readConfig();
			const baseUrl =
				opts.baseUrl ||
				(await prompt(`Base URL [${current.baseUrl ?? DEFAULT_BASE_URL}]: `)) ||
				current.baseUrl ||
				DEFAULT_BASE_URL;
			const apiKey = opts.apiKey || (await prompt("API key (hidden): ", true));
			if (!/^corvo_(test|live)_/.test(apiKey)) {
				failFatal("The API key must start with corvo_test_ or corvo_live_");
			}
			let client: Corvo;
			try {
				client = new Corvo({ apiKey, baseUrl });
			} catch (error) {
				return failFatal(error instanceof Error ? error.message : String(error));
			}
			const result = await client.companies.list({ limit: 1 });
			if (result.error) {
				failFatal(
					`Could not log in at ${baseUrl}: ${result.error.code} - ${result.error.message}. Nothing was saved.`,
				);
			}
			writeConfig({ apiKey, baseUrl });
			const environment = apiKey.startsWith("corvo_live_") ? "live" : "test";
			process.stdout.write(
				`Logged in at ${baseUrl} (${environment} environment, key ${maskKey(apiKey)}).\nSaved to ${configPath()}\n`,
			);
		});
}
