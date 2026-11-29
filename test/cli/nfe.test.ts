import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createProgram } from "../../src/cli/program";
import { API_KEY, BASE_URL, jsonResponse } from "../helpers";

const ID = "f0add80b-5026-4a11-8f00-5fa03be98b5b";
const COMPANY = "09947127-2702-4f6d-9da8-cb463608d812";

let stdout: string[];
let stderr: string[];
let dir: string;
let calls: Array<{ url: URL; init: RequestInit }>;

beforeEach(() => {
	stdout = [];
	stderr = [];
	calls = [];
	dir = mkdtempSync(join(tmpdir(), "corvo-cli-nfe-"));
	vi.spyOn(process.stdout, "write").mockImplementation(((chunk: string | Uint8Array) => {
		stdout.push(String(chunk));
		return true;
	}) as typeof process.stdout.write);
	vi.spyOn(process.stderr, "write").mockImplementation(((chunk: string | Uint8Array) => {
		stderr.push(String(chunk));
		return true;
	}) as typeof process.stderr.write);
	vi.spyOn(process, "exit").mockImplementation(((code?: number) => {
		throw new Error(`exit:${code}`);
	}) as never);
	vi.stubEnv("CORVO_API_KEY", API_KEY);
	vi.stubEnv("CORVO_BASE_URL", BASE_URL);
	vi.stubEnv("CORVO_CONFIG_PATH", join(dir, "config.json"));
});

afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllEnvs();
	vi.unstubAllGlobals();
	rmSync(dir, { recursive: true, force: true });
});

function stubFetch(body: unknown = { data: { id: ID } }, status = 200): void {
	vi.stubGlobal(
		"fetch",
		vi.fn(async (url: string, init?: RequestInit) => {
			calls.push({ url: new URL(url), init: init ?? {} });
			return jsonResponse(body, { status });
		}),
	);
}

async function run(...args: string[]): Promise<void> {
	await createProgram().parseAsync(args, { from: "user" });
}

function payloadFile(payload: unknown): string {
	const file = join(dir, "p.json");
	writeFileSync(file, JSON.stringify(payload));
	return file;
}

const sent = (i = 0): Record<string, unknown> => JSON.parse(String(calls[i].init.body));

describe("cli NF-e / NFC-e", () => {
	it("issues an NF-e with --type and an idempotency key", async () => {
		stubFetch({ data: { id: ID, type: "nfe", status: "queued" } }, 202);
		await run(
			"invoices",
			"create",
			"--type",
			"nfe",
			"--file",
			payloadFile({ companyId: COMPANY, items: [], payments: [] }),
			"--idempotency-key",
			"k1",
			"--email",
		);
		expect(sent().type).toBe("nfe");
		expect(sent().sendEmail).toBe(true);
		expect((calls[0].init.headers as Record<string, string>)["Idempotency-Key"]).toBe("k1");
		expect(stdout.join("")).toContain(ID);
	});

	it("rejects an unknown --type", async () => {
		stubFetch();
		await expect(
			run("invoices", "create", "--type", "xyz", "--file", payloadFile({})),
		).rejects.toThrow("exit:1");
		expect(stderr.join("")).toContain("--type must be one of");
	});

	it("calculates for nfce", async () => {
		stubFetch({ data: { status: "ok" } });
		await run("invoices", "calculate", "--type", "nfce", "--file", payloadFile({ items: [] }));
		expect(calls[0].url.pathname).toBe("/v1/invoices/calculate");
		expect(sent().type).toBe("nfce");
	});

	it("lists NFC-e and filters by externalId", async () => {
		stubFetch({
			data: [{ id: ID, type: "nfce", status: "authorized", number: 7, createdAt: "2026-11-01" }],
			pagination: { limit: 50, hasMore: false, nextCursor: null },
		});
		await run("invoices", "list", "--type", "nfce", "--external-id", "pedido-1");
		expect(calls[0].url.searchParams.get("type")).toBe("nfce");
		expect(calls[0].url.searchParams.get("externalId")).toBe("pedido-1");
		expect(stdout.join("")).toContain("authorized");
	});

	it("looks a note up by externalId", async () => {
		stubFetch();
		await run("invoices", "by-external-id", "ped 1");
		expect(calls[0].url.pathname).toBe("/v1/invoices/external/ped%201");
	});

	it("cancels an NF-e with --justification and an NFS-e with --reason", async () => {
		stubFetch({ data: { id: ID, status: "cancelling" } }, 202);
		await run("invoices", "cancel", ID, "--justification", "Pedido cancelado pelo cliente");
		expect(sent()).toEqual({ justification: "Pedido cancelado pelo cliente" });
		await run("invoices", "cancel", ID, "--reason", "other");
		expect(sent(1).reason).toBe("other");
		await expect(run("invoices", "cancel", ID)).rejects.toThrow("exit:1");
	});

	it("validates with --include-xml and needs a type", async () => {
		stubFetch({ data: { valid: true } });
		await run(
			"invoices",
			"validate",
			"--type",
			"nfe",
			"--include-xml",
			"--file",
			payloadFile({ companyId: COMPANY }),
		);
		expect(calls[0].url.searchParams.get("includeXml")).toBe("true");
		expect(sent().type).toBe("nfe");
		await expect(
			run("invoices", "validate", "--file", payloadFile({ companyId: COMPANY })),
		).rejects.toThrow("exit:1");
	});

	it("sends a correction letter, resubmits, discards, syncs and shows the timeline", async () => {
		stubFetch();
		await run("invoices", "correct", ID, "--text", "Corrigir o endereco de entrega");
		await run("invoices", "resubmit", ID, "--file", payloadFile({ companyId: COMPANY }));
		await run("invoices", "discard", ID);
		await run("invoices", "sync", ID);
		await run("invoices", "timeline", ID);
		expect(calls.map((c) => `${c.init.method} ${c.url.pathname.replace(ID, ":id")}`)).toEqual([
			"POST /v1/invoices/:id/corrections",
			"PUT /v1/invoices/:id",
			"POST /v1/invoices/:id/discard",
			"POST /v1/invoices/:id/sync",
			"GET /v1/invoices/:id/events",
		]);
		expect(sent().correction).toBe("Corrigir o endereco de entrega");
		expect(sent(1).type).toBe("nfe");
	});

	it("inutilizes a range and lists inutilizations and gaps", async () => {
		stubFetch({
			data: [],
			pagination: { limit: 50, hasMore: false, nextCursor: null },
		});
		await run(
			"invoices",
			"inutilize",
			"--type",
			"nfe",
			"--company-id",
			COMPANY,
			"--series",
			"1",
			"--start",
			"10",
			"--end",
			"12",
			"--justification",
			"Numeracao pulada por falha",
		);
		expect(sent()).toMatchObject({
			type: "nfe",
			companyId: COMPANY,
			series: 1,
			start: 10,
			end: 12,
		});
		await run("invoices", "inutilizations", "--type", "nfe", "--status", "pending");
		expect(calls[1].url.searchParams.get("status")).toBe("pending");
		await run("invoices", "number-gaps", "--type", "nfce", "--company-id", COMPANY);
		expect(calls[2].url.pathname).toBe("/v1/invoices/number-gaps");
		expect(calls[2].url.searchParams.get("type")).toBe("nfce");
		await expect(run("invoices", "number-gaps", "--type", "nfse")).rejects.toThrow("exit:1");
	});

	it("gets and updates the NF-e settings of a company", async () => {
		stubFetch({ data: { companyId: COMPANY, missing: [] } });
		await run("companies", "nfe-settings", "get", COMPANY);
		await run(
			"companies",
			"nfe-settings",
			"update",
			COMPANY,
			"--file",
			payloadFile({ defaultCsosn: "101", pCredSN: 1.5 }),
		);
		expect(calls[0].url.pathname).toBe(`/v1/companies/${COMPANY}/nfe-settings`);
		expect(calls[1].init.method).toBe("PUT");
		expect(sent(1).defaultCsosn).toBe("101");
	});
});

describe("cli self-hosted base URL", () => {
	it("accepts http://localhost and a base URL with or without a trailing slash", async () => {
		stubFetch({ data: { status: "ok" } });
		for (const base of [
			"http://localhost:3000",
			"http://localhost:3000/",
			"https://api.exemplo.com/",
		]) {
			calls.length = 0;
			await run("health", "live", "--base-url", base);
			expect(calls[0].url.pathname).toBe(
				"/v1/health/live".replace("/health/live", calls[0].url.pathname.slice(3)),
			);
			expect(calls[0].url.pathname).toMatch(/^\/v1\/[^/]/);
			expect(calls[0].url.pathname.includes("//")).toBe(false);
			expect(calls[0].url.origin).toBe(new URL(base).origin);
		}
	});

	it("config show prints the base URL in use and masks the key", async () => {
		await run("config", "show");
		const out = JSON.parse(stdout.join(""));
		expect(out.baseUrl).toBe(BASE_URL);
		expect(out.baseUrlSource).toBe("env");
		expect(out.apiKey).toBe(`${API_KEY.slice(0, 14)}...`);
		expect(out.environment).toBe("test");
		expect(stdout.join("")).not.toContain(API_KEY);
	});
});
