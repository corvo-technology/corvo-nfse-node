import { describe, expect, it } from "vitest";
import { Corvo } from "../../src/client";
import { API_KEY, BASE_URL, jsonResponse } from "../helpers";

const PAGE = { limit: 2, hasMore: false, nextCursor: null };
const P = "00000000-0000-4000-8000-000000000001";
const FILE = Buffer.from("fake-p12");

function setup(respond: () => Response) {
	const calls: Array<{ url: URL; method: string; body: unknown }> = [];
	const corvo = new Corvo({
		apiKey: API_KEY,
		baseUrl: BASE_URL,
		fetch: async (url, init) => {
			const raw = init?.body;
			calls.push({
				url: new URL(url),
				method: String(init?.method),
				body: typeof raw === "string" ? JSON.parse(raw) : raw,
			});
			return respond();
		},
	});
	return { corvo, calls };
}

interface Case {
	name: string;
	call: (c: Corvo) => Promise<{ data?: unknown; error?: unknown }>;
	method: string;
	path: string;
	query?: Record<string, string>;
	body?: unknown;
	/** Fields of the multipart body. */
	form?: Record<string, string>;
	status?: number;
	/** Response body; `null` for `204`. */
	response: unknown;
	data: unknown;
	error: { status: number; code: string };
}

const one = (data: unknown) => ({ response: { data }, data });
const many = (data: unknown[]) => ({
	response: { data, pagination: PAGE },
	data: { data, pagination: PAGE },
});

const cases: Case[] = [
	{
		name: "certificates.listOffice",
		call: (c) => c.certificates.listOffice({ limit: 2, cursor: "c1" }),
		method: "GET",
		path: "/v1/certificates",
		query: { limit: "2", cursor: "c1" },
		...many([{ id: P, purpose: "proxy", companiesCount: 3 }]),
		error: { status: 403, code: "ERROR_PERMISSION_DENIED" },
	},
	{
		name: "certificates.uploadOffice",
		call: (c) => c.certificates.uploadOffice({ file: FILE, password: "senha-ficticia" }),
		method: "POST",
		path: "/v1/certificates",
		form: { password: "senha-ficticia" },
		status: 201,
		...one({ id: P, purpose: "proxy" }),
		error: { status: 409, code: "ERROR_CERTIFICATE_ALREADY_EXISTS" },
	},
	{
		name: "certificates.replaceOffice",
		call: (c) => c.certificates.replaceOffice(P, { file: FILE, password: "senha-ficticia" }),
		method: "POST",
		path: `/v1/certificates/${P}/replace`,
		form: { password: "senha-ficticia" },
		...one({ id: P, movedCompanies: 3, holderChanged: false }),
		error: { status: 422, code: "ERROR_PROXY_MODE_DISABLED" },
	},
	{
		name: "certificates.removeOffice",
		call: (c) => c.certificates.removeOffice(P),
		method: "DELETE",
		path: `/v1/certificates/${P}`,
		status: 204,
		response: null,
		data: null,
		error: { status: 409, code: "ERROR_CERTIFICATE_IN_USE" },
	},
	{
		name: "companies.createBatch",
		call: (c) =>
			c.companies.createBatch({
				certificateId: P,
				items: [{ cnpj: "11222333000181", regime: "MEI" }],
			}),
		method: "POST",
		path: "/v1/companies/batch",
		body: { certificateId: P, items: [{ cnpj: "11222333000181", regime: "MEI" }] },
		...one({
			created: 0,
			exists: 0,
			errors: 1,
			results: [{ cnpj: "11222333000181", status: "error", code: "A_NEW_CODE" }],
		}),
		error: { status: 422, code: "ERROR_BATCH_TOO_LARGE" },
	},
	{
		name: "companies.meiLimit.get",
		call: (c) => c.companies.meiLimit.get(P, { year: 2026 }),
		method: "GET",
		path: `/v1/companies/${P}/mei-limit`,
		query: { year: "2026" },
		...one({ applicable: true, year: 2026, status: "near" }),
		error: { status: 404, code: "ERROR_COMPANY_NOT_FOUND" },
	},
	{
		name: "companies.meiLimit.setManualRevenue",
		call: (c) => c.companies.meiLimit.setManualRevenue(P, { year: 2026, amount: 1500.5 }),
		method: "PUT",
		path: `/v1/companies/${P}/mei-limit/manual-revenue`,
		body: { year: 2026, amount: 1500.5 },
		...one({ applicable: true, year: 2026 }),
		error: { status: 400, code: "ERROR_VALIDATION" },
	},
	{
		name: "companies.nfeMarketplaces.list",
		call: (c) => c.companies.nfeMarketplaces.list(P),
		method: "GET",
		path: `/v1/companies/${P}/nfe-marketplaces`,
		...one([{ id: P, name: "Loja Exemplo" }]),
		error: { status: 404, code: "ERROR_COMPANY_NOT_FOUND" },
	},
	{
		name: "companies.nfeMarketplaces.save",
		call: (c) =>
			c.companies.nfeMarketplaces.save(P, {
				name: "Loja Exemplo",
				cnpj: "11222333000181",
				storeId: "loja-1",
			}),
		method: "POST",
		path: `/v1/companies/${P}/nfe-marketplaces`,
		body: { name: "Loja Exemplo", cnpj: "11222333000181", storeId: "loja-1" },
		status: 201,
		...one({ id: P }),
		error: { status: 409, code: "ERROR_MARKETPLACES_LIMIT" },
	},
	{
		name: "companies.nfeMarketplaces.remove",
		call: (c) => c.companies.nfeMarketplaces.remove(P, "a/b"),
		method: "DELETE",
		path: `/v1/companies/${P}/nfe-marketplaces/a%2Fb`,
		...one({ deleted: true }),
		error: { status: 404, code: "ERROR_MARKETPLACE_NOT_FOUND" },
	},
	{
		name: "settings.get",
		call: (c) => c.settings.get(),
		method: "GET",
		path: "/v1/settings",
		...one({ proxyMode: false, defaultDpsSeries: null }),
		error: { status: 403, code: "ERROR_PERMISSION_DENIED" },
	},
	{
		name: "settings.update",
		call: (c) => c.settings.update({ proxyMode: true, defaultDpsSeries: null }),
		method: "PATCH",
		path: "/v1/settings",
		body: { proxyMode: true, defaultDpsSeries: null },
		...one({ proxyMode: true }),
		error: { status: 409, code: "ERROR_PROXY_MODE_IN_USE" },
	},
];

describe.each(cases)("$name", (testCase) => {
	it("sends the request and reads the response", async () => {
		const { corvo, calls } = setup(() =>
			testCase.response === null
				? new Response(null, { status: 204 })
				: jsonResponse(testCase.response, { status: testCase.status ?? 200 }),
		);
		const res = await testCase.call(corvo);
		expect(res.error).toBeUndefined();
		expect(res.data).toEqual(testCase.data);
		expect(calls).toHaveLength(1);
		expect(calls[0].method).toBe(testCase.method);
		expect(calls[0].url.pathname).toBe(testCase.path);
		expect(Object.fromEntries(calls[0].url.searchParams)).toEqual(testCase.query ?? {});
		if (testCase.form) {
			const form = calls[0].body as FormData;
			for (const [key, value] of Object.entries(testCase.form)) {
				expect(form.get(key)).toBe(value);
			}
			expect(await (form.get("file") as Blob).text()).toBe("fake-p12");
		} else {
			expect(calls[0].body).toEqual(testCase.body);
		}
	});

	it("returns the API error", async () => {
		const { status, code } = testCase.error;
		const { corvo } = setup(() =>
			jsonResponse({ statusCode: status, code, message: "Falha" }, { status }),
		);
		const res = await testCase.call(corvo);
		expect(res.data).toBeUndefined();
		expect(res.error).toMatchObject({ status, code });
	});
});

describe("new parameters of existing methods", () => {
	it("invoices.sendEmail sends regenerateLink, and no body without options", async () => {
		const { corvo, calls } = setup(() => jsonResponse({ data: {} }, { status: 202 }));
		await corvo.invoices.sendEmail(P, { regenerateLink: true });
		await corvo.invoices.sendEmail(P);
		expect(calls[0].body).toEqual({ regenerateLink: true });
		expect(calls[1].body).toBeUndefined();
	});

	it("certificates.iterateOffice walks the pages", async () => {
		let n = 0;
		const { corvo, calls } = setup(() => {
			n += 1;
			return jsonResponse({
				data: [{ id: String(n) }],
				pagination: { limit: 1, hasMore: n < 2, nextCursor: n < 2 ? "c2" : null },
			});
		});
		const ids: string[] = [];
		for await (const certificate of corvo.certificates.iterateOffice({ limit: 1 })) {
			ids.push(certificate.id);
		}
		expect(ids).toEqual(["1", "2"]);
		expect(calls[1].url.searchParams.get("cursor")).toBe("c2");
	});

	it("customers.get accepts the id of a customer abroad", async () => {
		const { corvo, calls } = setup(() => jsonResponse({ data: { id: P, taxId: null } }));
		const res = await corvo.customers.get(P);
		expect(res.data?.taxId).toBeNull();
		expect(calls[0].url.pathname).toBe(`/v1/customers/${P}`);
	});
});
