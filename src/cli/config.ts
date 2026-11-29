import { chmodSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { Corvo, type CorvoOptions } from "../client";

export interface CorvoConfigFile {
	apiKey?: string;
	baseUrl?: string;
}

export function configPath(): string {
	return process.env.CORVO_CONFIG_PATH ?? join(homedir(), ".config", "corvo", "config.json");
}

export function readConfig(): CorvoConfigFile {
	try {
		return JSON.parse(readFileSync(configPath(), "utf8")) as CorvoConfigFile;
	} catch {
		return {};
	}
}

export function writeConfig(patch: CorvoConfigFile): CorvoConfigFile {
	const next: CorvoConfigFile = { ...readConfig(), ...patch };
	const path = configPath();
	const created = mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
	// `mode` only applies to what is created: tighten a directory we just made and an existing file.
	if (created) chmodSync(created, 0o700);
	writeFileSync(path, `${JSON.stringify(next, null, 2)}\n`, { mode: 0o600 });
	chmodSync(path, 0o600);
	return next;
}

export interface ClientFlags {
	apiKey?: string;
	baseUrl?: string;
}

/** `corvo_test_abcd...` -> `corvo_test_…abcd`. */
export function maskKey(key: string): string {
	const prefix = /^corvo_(test|live)_/.exec(key)?.[0] ?? "";
	return `${prefix}…${key.slice(-4)}`;
}

export const DEFAULT_BASE_URL = "https://api.corvo.tech";

export function buildClient(flags: ClientFlags): Corvo {
	const config = readConfig();
	const options: CorvoOptions = {
		apiKey: flags.apiKey || process.env.CORVO_API_KEY || config.apiKey,
		baseUrl: flags.baseUrl || process.env.CORVO_BASE_URL || config.baseUrl,
	};
	return new Corvo(options);
}

/** What `buildClient` would use: the base URL and where it came from, and the masked API key. */
export function effectiveConfig(flags: ClientFlags): {
	baseUrl: string;
	baseUrlSource: "flag" | "env" | "file" | "default";
	apiKey: string | null;
	environment: "test" | "live" | null;
} {
	const config = readConfig();
	const [baseUrl, baseUrlSource] = flags.baseUrl
		? ([flags.baseUrl, "flag"] as const)
		: process.env.CORVO_BASE_URL
			? ([process.env.CORVO_BASE_URL, "env"] as const)
			: config.baseUrl
				? ([config.baseUrl, "file"] as const)
				: ([DEFAULT_BASE_URL, "default"] as const);
	const key = flags.apiKey || process.env.CORVO_API_KEY || config.apiKey;
	return {
		baseUrl,
		baseUrlSource,
		apiKey: key ? `${key.slice(0, 14)}...` : null,
		environment: key?.startsWith("corvo_live_")
			? "live"
			: key?.startsWith("corvo_test_")
				? "test"
				: null,
	};
}
