import { describe, expect, it } from "vitest";
import { Corvo } from "../../src/client";
import type { NfeCreateParams } from "../../src/index";
import { API_KEY, BASE_URL, jsonResponse } from "../helpers";

const ID = "f0add80b-5026-4a11-8f00-5fa03be98b5b";
const COMPANY = "09947127-2702-4f6d-9da8-cb463608d812";

type Call = { url: URL; init: RequestInit };

function client(respond: (call: Call) => Response): { corvo: Corvo; calls: Call[] } {
	const calls: Call[] = [];
	const corvo = new Corvo({
		apiKey: API_KEY,
		baseUrl: BASE_URL,
		fetch: async (url, init) => {
			const call = { url: new URL(url), init: init ?? {} };
			calls.push(call);
			return respond(call);
		},
	});
	return { corvo, calls };
}

const nfeBody: NfeCreateParams = {
	type: "nfe",
	companyId: COMPANY,
	externalId: "pedido-1",
	items: [
		{
			code: "A1",
			description: "Camiseta",
			ncm: "61091000",
			cfop: "5102",
			unit: "UN",
			quantity: 2,
			unitPrice: 50,
			discount: 5,
			freight: 3,
			tax: { csosn: "101", pCredSN: 1.5 },
		},
	],
	recipient: {
		taxId: "52998224725",
		name: "Ana",
		indIeDest: 9,
		address: {
			street: "Rua A",
			number: "1",
			district: "Centro",
			cityCode: "3550308",
			city: "Sao Paulo",
			state: "SP",
			zip: "01001000",
		},
	},
	payments: [{ tPag: "01", amount: 98 }],
} as unknown as NfeCreateParams;

describe("NF-e / NFC-e on invoices", () => {
	it("issues an NF-e with an idempotency key", async () => {
		const { corvo, calls } = client(() =>
			jsonResponse({ data: { id: ID, type: "nfe", status: "queued" } }, { status: 202 }),
		);
		const res = await corvo.invoices.create(nfeBody, { idempotencyKey: "k1" });
		expect(res.data?.id).toBe(ID);
		expect(calls[0].url.pathname).toBe("/v1/invoices");
		expect(JSON.parse(String(calls[0].init.body)).type).toBe("nfe");
		expect((calls[0].init.headers as Record<string, string>)["Idempotency-Key"]).toBe("k1");
	});

	it("calculates taxes of products", async () => {
		const { corvo, calls } = client(() => jsonResponse({ data: { status: "ok" } }));
		await corvo.invoices.calculate({
			type: "nfce",
			companyId: COMPANY,
			items: [],
		} as never);
		expect(calls[0].url.pathname).toBe("/v1/invoices/calculate");
		expect(JSON.parse(String(calls[0].init.body)).type).toBe("nfce");
	});

	it("returns the product calculation as is", async () => {
		const calc = {
			items: [
				{
					nItem: 1,
					vProd: "10.00",
					vTotTrib: null,
					icmsSn: { csosn: "101", pCredSN: "1.25", vCredICMSSN: "0.13" },
					approximateTaxes: null,
					ibsCbs: null,
					warnings: [],
				},
			],
			totals: {
				vProd: "10.00",
				vTotTrib: null,
				vTotTribPercent: null,
				vCredICMSSN: "0.13",
				ibsCbs: null,
			},
			warnings: [{ code: "X", message: "y" }],
		};
		const { corvo } = client(() => jsonResponse({ data: calc }));
		const res = await corvo.invoices.calculate({ type: "nfe", companyId: COMPANY, items: [] });
		expect(res.data?.items[0].icmsSn.csosn).toBe("101");
		expect(res.data?.totals.vCredICMSSN).toBe("0.13");
	});

	it("validates with includeXml", async () => {
		const { corvo, calls } = client(() =>
			jsonResponse({ data: { valid: true, accessKeyPreview: "35".padEnd(44, "0") } }),
		);
		const res = await corvo.invoices.validate(nfeBody, { includeXml: true });
		expect(res.data?.valid).toBe(true);
		expect(calls[0].url.searchParams.get("includeXml")).toBe("true");
		const off = client(() => jsonResponse({ data: { valid: true } }));
		await off.corvo.invoices.validate(nfeBody);
		expect(off.calls[0].url.searchParams.has("includeXml")).toBe(false);
	});

	it("lists NF-e with type and iterates pages", async () => {
		let page = 0;
		const { corvo, calls } = client(() => {
			page += 1;
			return jsonResponse({
				data: [{ id: `n${page}`, type: "nfe" }],
				pagination: { limit: 1, hasMore: page < 2, nextCursor: page < 2 ? "c1" : null },
			});
		});
		const ids: string[] = [];
		for await (const doc of corvo.invoices.iterate({ type: "nfe", externalId: "pedido-1" })) {
			ids.push(doc.id);
		}
		expect(ids).toEqual(["n1", "n2"]);
		expect(calls[0].url.searchParams.get("type")).toBe("nfe");
		expect(calls[0].url.searchParams.get("externalId")).toBe("pedido-1");
		expect(calls[1].url.searchParams.get("cursor")).toBe("c1");
	});

	it("finds a note by externalId, URL-encoded", async () => {
		const { corvo, calls } = client(() => jsonResponse({ data: { id: ID, type: "nfe" } }));
		const res = await corvo.invoices.getByExternalId("ped/1 a");
		expect(res.data?.id).toBe(ID);
		expect(calls[0].url.pathname).toBe("/v1/invoices/external/ped%2F1%20a");
	});

	it("returns the 409 EXTERNAL_ID_AMBIGUOUS error", async () => {
		const { corvo } = client(() =>
			jsonResponse(
				{ statusCode: 409, code: "EXTERNAL_ID_AMBIGUOUS", message: "more than one" },
				{ status: 409 },
			),
		);
		const res = await corvo.invoices.getByExternalId("x");
		expect(res.error?.code).toBe("EXTERNAL_ID_AMBIGUOUS");
		expect(res.error?.status).toBe(409);
	});

	it("exposes the matches of EXTERNAL_ID_AMBIGUOUS in error.details", async () => {
		const matches = [
			{ id: "a1", type: "nfe", status: "authorized", createdAt: "2026-11-01T10:00:00.000Z" },
			{ id: "a2", type: "nfce", status: "rejected", createdAt: "2026-11-02T10:00:00.000Z" },
		];
		const { corvo } = client(() =>
			jsonResponse(
				{
					statusCode: 409,
					code: "EXTERNAL_ID_AMBIGUOUS",
					message: "more than one",
					details: matches,
				},
				{ status: 409 },
			),
		);
		const res = await corvo.invoices.getByExternalId("x");
		expect(res.error?.details).toEqual(matches);
	});

	it("cancels an NF-e with a justification", async () => {
		const { corvo, calls } = client(() =>
			jsonResponse({ data: { id: ID, type: "nfe", status: "cancelling" } }, { status: 202 }),
		);
		const res = await corvo.invoices.cancel(ID, { justification: "Pedido cancelado pelo cliente" });
		expect(res.data?.status).toBe("cancelling");
		expect(JSON.parse(String(calls[0].init.body))).toEqual({
			justification: "Pedido cancelado pelo cliente",
		});
	});

	it("sends a correction letter, resubmits, discards and syncs", async () => {
		const { corvo, calls } = client(() => jsonResponse({ data: { id: ID } }, { status: 202 }));
		await corvo.invoices.correct(ID, { correction: "Corrigir o endereco de entrega" });
		await corvo.invoices.resubmit(ID, nfeBody, { idempotencyKey: "r1" });
		await corvo.invoices.discard(ID);
		await corvo.invoices.sync(ID);
		expect(calls.map((c) => `${c.init.method} ${c.url.pathname}`)).toEqual([
			`POST /v1/invoices/${ID}/corrections`,
			`PUT /v1/invoices/${ID}`,
			`POST /v1/invoices/${ID}/discard`,
			`POST /v1/invoices/${ID}/sync`,
		]);
		expect(JSON.parse(String(calls[0].init.body)).correction).toContain("endereco");
	});

	it("reads the timeline of a note", async () => {
		const { corvo, calls } = client(() =>
			jsonResponse({ data: [{ kind: "status", status: "authorized" }] }),
		);
		const res = await corvo.invoices.timeline(ID);
		expect(res.data?.[0].status).toBe("authorized");
		expect(calls[0].url.pathname).toBe(`/v1/invoices/${ID}/events`);
	});

	it("inutilizes numbers, lists them and finds gaps", async () => {
		const { corvo, calls } = client((call) =>
			call.init.method === "POST"
				? jsonResponse({ data: { id: "i1", status: "pending" } }, { status: 202 })
				: call.url.pathname.endsWith("number-gaps")
					? jsonResponse({ data: [{ companyId: COMPANY, series: 1, start: 3, end: 4 }] })
					: jsonResponse({
							data: [{ id: "i1" }],
							pagination: { limit: 50, hasMore: false, nextCursor: null },
						}),
		);
		await corvo.invoices.createInutilization(
			{
				type: "nfce",
				companyId: COMPANY,
				series: 1,
				start: 10,
				end: 12,
				justification: "Numeracao pulada por falha",
			},
			{ idempotencyKey: "inut-1" },
		);
		const list = await corvo.invoices.listInutilizations({ type: "nfce", status: "pending" });
		const gaps = await corvo.invoices.numberGaps({ type: "nfce", companyId: COMPANY });
		expect(JSON.parse(String(calls[0].init.body)).type).toBe("nfce");
		expect((calls[0].init.headers as Record<string, string>)["Idempotency-Key"]).toBe("inut-1");
		expect(list.data?.data).toHaveLength(1);
		expect(calls[1].url.searchParams.get("type")).toBe("nfce");
		expect(calls[1].url.searchParams.get("status")).toBe("pending");
		expect(gaps.data?.[0].start).toBe(3);
		expect(calls[2].url.searchParams.get("companyId")).toBe(COMPANY);
	});
});

describe("NF-e settings, DPS check and integration operations", () => {
	it("gets and updates the NF-e settings", async () => {
		const { corvo, calls } = client(() =>
			jsonResponse({ data: { companyId: COMPANY, missing: [] } }),
		);
		await corvo.companies.nfeSettings.get(COMPANY);
		await corvo.companies.nfeSettings.get(COMPANY, { check: "sefaz" });
		await corvo.companies.nfeSettings.update(COMPANY, {
			defaultCsosn: "101",
			pCredSN: 1.5,
		} as never);
		expect(calls[0].url.pathname).toBe(`/v1/companies/${COMPANY}/nfe-settings`);
		expect(calls[0].url.searchParams.has("check")).toBe(false);
		expect(calls[1].url.searchParams.get("check")).toBe("sefaz");
		expect(calls[2].init.method).toBe("PUT");
		expect(JSON.parse(String(calls[2].init.body)).defaultCsosn).toBe("101");
	});

	it("checks and confirms the DPS numbering", async () => {
		const { corvo, calls } = client(() => jsonResponse({ data: {} }));
		await corvo.companies.dpsSequence.check(COMPANY);
		await corvo.companies.dpsSequence.confirm(COMPANY, { lastNumber: 20 });
		expect(calls[0].url.pathname).toBe(`/v1/companies/${COMPANY}/dps-sequence/check`);
		expect(JSON.parse(String(calls[1].init.body))).toEqual({ lastNumber: 20 });
	});

	it("lists, reads, ignores and resolves operations", async () => {
		const { corvo, calls } = client(() => jsonResponse({ data: [] }));
		await corvo.integrations.operations.list({ environment: "test", limit: 10 });
		await corvo.integrations.operations.get(ID);
		await corvo.integrations.operations.ignore(ID, { reason: "duplicada" });
		await corvo.integrations.operations.resolve(ID, { sendEmail: true });
		expect(calls[0].url.searchParams.get("environment")).toBe("test");
		expect(calls.map((c) => c.url.pathname.replace(ID, ":id"))).toEqual([
			"/v1/integrations/operations",
			"/v1/integrations/operations/:id",
			"/v1/integrations/operations/:id/ignore",
			"/v1/integrations/operations/:id/resolve",
		]);
	});
});
