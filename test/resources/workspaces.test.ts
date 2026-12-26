import { describe, expect, it } from "vitest";
import { Corvo, type CorvoOptions } from "../../src/client";
import { CorvoApiError } from "../../src/error";
import type { WebhookDelivery, WebhookEventPayload } from "../../src/types/webhook";
import { API_KEY, BASE_URL, jsonResponse } from "../helpers";

const A = "00000000-0000-4000-8000-00000000000a";
const B = "00000000-0000-4000-8000-00000000000b";

const workspace = {
	id: A,
	name: "Cliente Exemplo",
	externalId: "cliente-1",
	monthlyLimit: 100,
	used: 0,
	remaining: 100,
	createdAt: "2026-12-25T12:00:00.000Z",
};

interface Seen {
	url: URL;
	method: string;
	headers: Record<string, string>;
	body: unknown;
}

function setup(
	options: CorvoOptions = {},
	respond: (seen: Seen) => Response | Promise<Response> = () => jsonResponse({ data: workspace }),
) {
	const calls: Seen[] = [];
	const corvo = new Corvo({
		apiKey: API_KEY,
		baseUrl: BASE_URL,
		fetch: async (url, init) => {
			const seen: Seen = {
				url: new URL(url),
				method: init?.method ?? "",
				headers: init?.headers as Record<string, string>,
				body: init?.body,
			};
			calls.push(seen);
			return respond(seen);
		},
		...options,
	});
	return { corvo, calls };
}

const page = (ids: string[], nextCursor: string | null) =>
	jsonResponse({
		data: ids.map((id) => ({ id })),
		pagination: { limit: 1, hasMore: nextCursor !== null, nextCursor },
	});

const sentWorkspaces = (calls: Seen[]) => calls.map((c) => c.headers["Corvo-Workspace"]);

describe("workspaces resource", () => {
	it("creates with a JSON body and returns the workspace (201 or 200)", async () => {
		for (const status of [201, 200]) {
			const { corvo, calls } = setup({}, () => jsonResponse({ data: workspace }, { status }));
			const result = await corvo.workspaces.create({
				name: "Cliente Exemplo",
				externalId: "cliente-1",
				monthlyLimit: 100,
			});
			expect(result.data).toEqual(workspace);
			expect(calls[0].method).toBe("POST");
			expect(calls[0].url.pathname).toBe("/v1/workspaces");
			expect(calls[0].headers["Content-Type"]).toBe("application/json");
			expect(calls[0].headers["Idempotency-Key"]).toBeUndefined();
			expect(JSON.parse(calls[0].body as string)).toEqual({
				name: "Cliente Exemplo",
				externalId: "cliente-1",
				monthlyLimit: 100,
			});
		}
	});

	it("sends the optional Idempotency-Key", async () => {
		const { corvo, calls } = setup();
		await corvo.workspaces.create({ name: "Cliente Exemplo" }, { idempotencyKey: "cliente-1" });
		expect(calls[0].headers["Idempotency-Key"]).toBe("cliente-1");
		expect(calls[0].body).toBe('{"name":"Cliente Exemplo"}');
	});

	it("lists, gets and reads usage", async () => {
		const { corvo, calls } = setup({}, () => page([A], null));
		await corvo.workspaces.list({ externalId: "cliente-1", cursor: "c", limit: 2 });
		await corvo.workspaces.get(A);
		await corvo.workspaces.usage();
		expect(calls.map((c) => `${c.method} ${c.url.pathname}${c.url.search}`)).toEqual([
			"GET /v1/workspaces?externalId=cliente-1&limit=2&cursor=c",
			`GET /v1/workspaces/${A}`,
			"GET /v1/workspaces/usage",
		]);
		expect(calls.every((c) => c.body === undefined)).toBe(true);
	});

	it.each([
		["absent leaves the limit unchanged", { name: "Novo nome" }, '{"name":"Novo nome"}'],
		["undefined is the same as absent", { monthlyLimit: undefined }, "{}"],
		["null removes the limit", { monthlyLimit: null }, '{"monthlyLimit":null}'],
		["a number sets the limit", { monthlyLimit: 50 }, '{"monthlyLimit":50}'],
	])("update: %s", async (_name, params, body) => {
		const { corvo, calls } = setup();
		await corvo.workspaces.update(A, params);
		expect(calls[0].method).toBe("PATCH");
		expect(calls[0].url.pathname).toBe(`/v1/workspaces/${A}`);
		expect(calls[0].body).toBe(body);
	});

	it("auto-paginates, never sending Corvo-Workspace, even on a bound client", async () => {
		const { corvo, calls } = setup({ workspaceId: A }, ({ url }) =>
			url.searchParams.get("cursor") ? page(["2"], null) : page(["1"], "next"),
		);
		const ids: string[] = [];
		for await (const item of corvo.withWorkspace(B).workspaces.iterate()) ids.push(item.id);
		expect(ids).toEqual(["1", "2"]);
		expect(sentWorkspaces(calls)).toEqual([undefined, undefined]);
	});

	it.each([
		[400, "ERROR_WORKSPACE_HEADER_NOT_ALLOWED"],
		[403, "ERROR_WORKSPACE_PLAN_REQUIRED"],
		[404, "ERROR_WORKSPACE_NOT_FOUND"],
		[409, "ERROR_WORKSPACE_EXTERNAL_ID_TAKEN"],
	])("returns %i %s like any API error", async (status, code) => {
		const { corvo } = setup({}, () =>
			jsonResponse({ statusCode: status, code, message: "nope", requestId: "req-1" }, { status }),
		);
		const { data, error } = await corvo.workspaces.create({ name: "Cliente Exemplo" });
		expect(data).toBeUndefined();
		expect(error).toBeInstanceOf(CorvoApiError);
		expect(error).toMatchObject({ status, code, requestId: "req-1" });
	});
});

describe("Corvo-Workspace", () => {
	it("is absent without a workspace: the request is as before", async () => {
		const { corvo, calls } = setup();
		await corvo.invoices.get("inv-1");
		expect(Object.keys(calls[0].headers).sort()).toEqual(["Accept", "User-Agent", "X-API-Key"]);
	});

	it("is kept on every page, with the client default, a per-call one and a bound client", async () => {
		const respond = ({ url }: Seen) =>
			url.searchParams.get("cursor") ? page(["2"], null) : page(["1"], "next");
		const { corvo, calls } = setup({ workspaceId: A }, respond);
		for await (const _ of corvo.invoices.iterate()) {
		}
		for await (const _ of corvo.invoices.iterate({}, { workspaceId: B })) {
		}
		for await (const _ of corvo.withWorkspace(B).schedules.iterateRuns("sch-1")) {
		}
		expect(sentWorkspaces(calls)).toEqual([A, A, B, B, B, B]);
	});

	it("keeps the workspace of an iteration even if the options object changes", async () => {
		const { corvo, calls } = setup({}, ({ url }) =>
			url.searchParams.get("cursor") ? page(["2"], null) : page(["1"], "next"),
		);
		const options = { workspaceId: A };
		for await (const _ of corvo.companies.iterate({}, options)) options.workspaceId = B;
		expect(sentWorkspaces(calls)).toEqual([A, A]);
	});

	it("is kept when the caller repeats a failed request, and on downloads", async () => {
		let attempts = 0;
		const { corvo, calls } = setup({ workspaceId: A }, () =>
			++attempts === 1
				? jsonResponse({ code: "ERROR_SERVER_BUSY" }, { status: 503 })
				: new Response("%PDF"),
		);
		expect((await corvo.invoices.pdf("inv-1")).error?.status).toBe(503);
		expect((await corvo.invoices.pdf("inv-1")).data?.buffer.toString()).toBe("%PDF");
		await corvo.invoices.xml("inv-1", { workspaceId: B });
		await corvo.imports.downloadTemplate();
		expect(sentWorkspaces(calls)).toEqual([A, A, B, A]);
	});

	it("goes with the other per-call options", async () => {
		const { corvo, calls } = setup();
		await corvo.invoices.create(
			{ amount: 1, competenceDate: "2026-12-25", service: { code: "100901" } },
			{ idempotencyKey: "pedido-1", workspaceId: A },
		);
		expect(calls[0].headers).toMatchObject({
			"Corvo-Workspace": A,
			"Idempotency-Key": "pedido-1",
		});
		expect(JSON.parse(calls[0].body as string)).not.toHaveProperty("workspaceId");
	});

	it("does not mix concurrent calls of different workspaces", async () => {
		const { corvo, calls } = setup({ workspaceId: A }, async ({ url, headers }) => {
			await new Promise((resolve) => setTimeout(resolve, url.pathname.endsWith("-a") ? 5 : 1));
			return url.searchParams.get("cursor")
				? page([headers["Corvo-Workspace"]], null)
				: page([headers["Corvo-Workspace"]], "next");
		});
		const bound = corvo.withWorkspace(B);
		const collect = async (client: Corvo) => {
			const ids: string[] = [];
			for await (const item of client.invoices.iterate()) ids.push(item.id);
			return ids;
		};
		const [first, second] = await Promise.all([collect(corvo), collect(bound)]);
		expect(first).toEqual([A, A]);
		expect(second).toEqual([B, B]);
		await Promise.all([
			corvo.invoices.get("x-a"),
			corvo.invoices.get("x-b", { workspaceId: B }),
			bound.invoices.get("y-a"),
			bound.invoices.get("y-b", { workspaceId: A }),
		]);
		const byPath = Object.fromEntries(
			calls.slice(4).map((c) => [c.url.pathname.split("/").pop(), c.headers["Corvo-Workspace"]]),
		);
		expect(byPath).toEqual({ "x-a": A, "x-b": B, "y-a": B, "y-b": A });
	});

	it("withWorkspace keeps the key and settings and leaves the client unchanged", async () => {
		const { corvo, calls } = setup({ prefix: "v2" });
		await corvo.withWorkspace(A).companies.get("c-1");
		await corvo.companies.get("c-1");
		expect(sentWorkspaces(calls)).toEqual([A, undefined]);
		expect(calls[0].url.pathname).toBe("/v2/companies/c-1");
		expect(calls[0].headers["X-API-Key"]).toBe(API_KEY);
	});

	it("refuses an empty id instead of silently using the workspace of the key", async () => {
		const { corvo, calls } = setup();
		expect(() => new Corvo({ apiKey: API_KEY, workspaceId: "" })).toThrow(/workspaceId/);
		expect(() => corvo.withWorkspace("")).toThrow(/workspaceId/);
		expect(() => corvo.withWorkspace(undefined as unknown as string)).toThrow(/workspaceId/);
		await expect(corvo.invoices.get("inv-1", { workspaceId: "" })).rejects.toThrow(/workspaceId/);
		expect(calls).toHaveLength(0);
	});
});

describe("webhook events", () => {
	it("types workspaceId on the event and on the delivery", () => {
		const event: WebhookEventPayload = {
			id: "evt_1",
			type: "nfse.invoice.authorized",
			environment: "test",
			createdAt: "2026-12-25T12:00:00.000Z",
			workspaceId: A,
			data: {},
		};
		const delivery = { workspaceId: A, payload: { ...event } } as WebhookDelivery;
		expect([delivery.workspaceId, delivery.payload?.workspaceId]).toEqual([A, A]);
	});
});
