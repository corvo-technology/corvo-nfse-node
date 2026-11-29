import { Command } from "commander";
import { VERSION } from "../index";
import { registerAccountantPackage } from "./commands/accountant-package";
import { registerBilling } from "./commands/billing";
import { registerCertificates } from "./commands/certificates";
import { registerCnpj } from "./commands/cnpj";
import { registerCompanies } from "./commands/companies";
import { registerCredits } from "./commands/credits";
import { registerCustomers } from "./commands/customers";
import { registerHealth } from "./commands/health";
import { registerImports } from "./commands/imports";
import { registerInvoices } from "./commands/invoices";
import { registerLogin } from "./commands/login";
import { registerSchedules } from "./commands/schedules";
import { registerWebhooks } from "./commands/webhooks";
import {
	buildClient,
	configPath,
	effectiveConfig,
	maskKey,
	readConfig,
	writeConfig,
} from "./config";
import type { CliOptions } from "./options";
import { failFatal, printJson } from "./output";

const CONFIG_EXAMPLES = [
	"corvo config set apiKey corvo_test_...",
	"corvo config set baseUrl https://api.seudominio.com",
	"corvo config set corvo_test_...        (a lone key or URL is recognized)",
];

const CONFIG_KEYS = ["apiKey", "baseUrl"] as const;
type ConfigKey = (typeof CONFIG_KEYS)[number];

function isConfigKey(key: string): key is ConfigKey {
	return (CONFIG_KEYS as readonly string[]).includes(key);
}

export function createProgram(): Command {
	const program = new Command();
	program.name("corvo").description("Corvo NFS-e API CLI").version(VERSION);

	const config = program.command("config").description("Manage CLI configuration");
	config
		.command("set")
		.description("Set a config value: corvo config set apiKey <key> | baseUrl <url>")
		.argument("[key]")
		.argument("[value]")
		.addHelpText("after", `\nExamples:\n${CONFIG_EXAMPLES.map((e) => `  ${e}`).join("\n")}\n`)
		.action((first?: string, second?: string) => {
			let key = first;
			let value = second;
			if (first !== undefined && second === undefined) {
				if (/^corvo_(test|live)_/.test(first)) [key, value] = ["apiKey", first];
				else if (/^https?:\/\//i.test(first)) [key, value] = ["baseUrl", first];
			}
			if (!key || !isConfigKey(key) || !value) {
				failFatal(
					`${
						key && !isConfigKey(key) ? `Unknown config key: ${key}` : "Missing key or value"
					}. Valid keys: ${CONFIG_KEYS.join(", ")}.\nExamples:\n${CONFIG_EXAMPLES.map((e) => `  ${e}`).join("\n")}`,
				);
			}
			writeConfig({ [key]: value });
			process.stdout.write(
				key === "apiKey"
					? `API key saved (${maskKey(value)}) to ${configPath()}\n`
					: `${key} saved to ${configPath()}\n`,
			);
		});

	config
		.command("get")
		.description("Print a config value")
		.argument("<key>")
		.action((key: string) => {
			if (!isConfigKey(key))
				failFatal(`Unknown config key: ${key} (expected ${CONFIG_KEYS.join(", ")})`);
			const value = readConfig()[key];
			process.stdout.write(`${value ?? ""}\n`);
		});

	config
		.command("list")
		.description("Print the effective configuration sources")
		.action(function (this: Command) {
			const opts = this.opts() as CliOptions;
			const file = readConfig();
			const masked = file.apiKey ? `${file.apiKey.slice(0, 14)}...` : undefined;
			printJson({
				configPath: configPath(),
				file: { apiKey: masked, baseUrl: file.baseUrl },
				env: {
					CORVO_API_KEY: process.env.CORVO_API_KEY ? "set" : "unset",
					CORVO_BASE_URL: process.env.CORVO_BASE_URL ?? "unset",
				},
				flags: { apiKey: opts.apiKey ? "set" : "unset", baseUrl: opts.baseUrl ?? "unset" },
			});
		});

	config
		.command("show")
		.description("Print the base URL and API key (masked) the CLI would use now")
		.action(function (this: Command) {
			const opts = this.opts() as CliOptions;
			printJson(effectiveConfig({ apiKey: opts.apiKey, baseUrl: opts.baseUrl }));
		});

	config
		.command("path")
		.description("Print the config file path")
		.action(() => {
			process.stdout.write(`${configPath()}\n`);
		});

	registerLogin(program);
	registerCompanies(program);
	registerCertificates(program);
	registerInvoices(program);
	registerWebhooks(program);
	registerCredits(program);
	registerBilling(program);
	registerHealth(program);
	registerCnpj(program);
	registerCustomers(program);
	registerSchedules(program);
	registerImports(program);
	registerAccountantPackage(program);

	return program;
}

export function main(): void {
	createProgram()
		.parseAsync(process.argv)
		.catch((error: unknown) => {
			const message = error instanceof Error ? error.message : String(error);
			process.stderr.write(`Error: ${message}\n`);
			process.exit(1);
		});
}

export { buildClient };
