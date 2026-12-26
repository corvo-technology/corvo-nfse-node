import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Corvo } from "../../src/client";
import type { CallOptions } from "../../src/types/common";
import type { NfeCreateParams } from "../../src/types/nfe";
import { WEBHOOK_EVENTS } from "../../src/types/webhook";
import { API_KEY, BASE_URL } from "../helpers";

interface Operation {
	parameters?: Array<{ $ref?: string; name?: string; in?: string; required?: boolean }>;
	operationId: string;
	responses: Record<string, unknown>;
}

interface Spec {
	info: { version: string };
	paths: Record<string, Record<string, Operation>>;
	components: {
		parameters: Record<string, { name: string; in: string; required?: boolean }>;
		schemas: Record<string, { enum?: string[] }>;
	};
}

const spec = JSON.parse(
	readFileSync(new URL("../../spec/openapi.json", import.meta.url), "utf8"),
) as Spec;

interface SpecOperation {
	id: string;
	method: string;
	path: string;
	status: number;
	requiredQuery: string[];
	query: string[];
	/** The contract lists the `Corvo-Workspace` header on this operation. */
	workspaceHeader: boolean;
}

const operations: SpecOperation[] = [];
for (const [path, item] of Object.entries(spec.paths)) {
	for (const [method, op] of Object.entries(item)) {
		if (!op.operationId) continue;
		const params = (op.parameters ?? []).map((p) =>
			p.$ref ? spec.components.parameters[p.$ref.split("/").pop() as string] : p,
		);
		const ok = Object.keys(op.responses)
			.filter((code) => code.startsWith("2"))
			.sort()[0];
		operations.push({
			workspaceHeader: params.some((p) => p?.in === "header" && p.name === "Corvo-Workspace"),
			id: op.operationId,
			method: method.toUpperCase(),
			path,
			status: Number(ok),
			query: params.filter((p) => p?.in === "query").map((p) => p?.name ?? ""),
			requiredQuery: params
				.filter((p) => p?.in === "query" && p.required)
				.map((p) => p?.name ?? ""),
		});
	}
}

const P = "00000000-0000-4000-8000-000000000001";
const nfeBody = {
	type: "nfe",
	companyId: P,
	items: [],
	payments: [],
	recipient: { taxId: "12345678909", name: "Ana" },
} as unknown as NfeCreateParams;
const file = Buffer.from("a,b\n1,2\n");

type Call = (c: Corvo, o?: CallOptions) => unknown;

const CLIENT_WORKSPACE = "00000000-0000-4000-8000-00000000000a";
const CALL_WORKSPACE = "00000000-0000-4000-8000-00000000000b";

/**
 * operationId -> the SDK method that implements it. Every operation of the contract must be here:
 * when the API gains one, `spec/openapi.json` is refreshed and this test fails until it is mapped.
 */
const IMPLEMENTATIONS: Record<string, { call: Call; params?: Record<string, string> }> = {
	certificates_listOffice: {
		call: (c, o) => c.certificates.listOffice({ limit: 2, cursor: "c" }, o),
	},
	certificates_uploadOffice: {
		call: (c, o) => c.certificates.uploadOffice({ file, password: "x" }, o),
	},
	certificates_replaceOffice: {
		call: (c, o) => c.certificates.replaceOffice(P, { file, password: "x" }, o),
		params: { id: P },
	},
	certificates_removeOffice: {
		call: (c, o) => c.certificates.removeOffice(P, o),
		params: { id: P },
	},
	companies_createBatch: {
		call: (c, o) => c.companies.createBatch({ items: [{ cnpj: "11222333000181" }] }, o),
	},
	meiLimit_get: {
		call: (c, o) => c.companies.meiLimit.get(P, { ...o, year: 2026 }),
		params: { id: P },
	},
	meiLimit_setManualRevenue: {
		call: (c, o) => c.companies.meiLimit.setManualRevenue(P, { year: 2026, amount: 1000 }, o),
		params: { id: P },
	},
	nfeMarketplaces_list: {
		call: (c, o) => c.companies.nfeMarketplaces.list(P, o),
		params: { companyId: P },
	},
	nfeMarketplaces_save: {
		call: (c, o) =>
			c.companies.nfeMarketplaces.save(
				P,
				{
					name: "Loja Exemplo",
					cnpj: "11222333000181",
					storeId: "loja-1",
				},
				o,
			),
		params: { companyId: P },
	},
	nfeMarketplaces_delete: {
		call: (c, o) => c.companies.nfeMarketplaces.remove(P, "mkt-1", o),
		params: { companyId: P, marketplaceId: "mkt-1" },
	},
	settings_get: { call: (c, o) => c.settings.get(o) },
	settings_update: { call: (c, o) => c.settings.update({ proxyMode: true }, o) },
	dpsSequence_check: { call: (c, o) => c.companies.dpsSequence.check(P, o), params: { id: P } },
	dpsSequence_confirm: {
		call: (c, o) => c.companies.dpsSequence.confirm(P, { lastNumber: 10 }, o),
		params: { id: P },
	},
	companies_getNfeSettings: {
		call: (c, o) => c.companies.nfeSettings.get(P, { ...o, check: "sefaz" }),
		params: { id: P },
	},
	companies_updateNfeSettings: {
		call: (c, o) => c.companies.nfeSettings.update(P, { defaultCsosn: "102" }, o),
		params: { id: P },
	},
	integrationOperations_listPending: {
		call: (c, o) => c.integrations.operations.list({ environment: "test", limit: 2 }, o),
	},
	integrationOperations_get: {
		call: (c, o) => c.integrations.operations.get(P, o),
		params: { id: P },
	},
	integrationOperations_ignore: {
		call: (c, o) => c.integrations.operations.ignore(P, { reason: "duplicated" }, o),
		params: { id: P },
	},
	integrationOperations_resolve: {
		call: (c, o) => c.integrations.operations.resolve(P, { sendEmail: false }, o),
		params: { id: P },
	},
	invoices_resubmit: {
		call: (c, o) => c.invoices.resubmit(P, nfeBody, o),
		params: { id: P },
	},
	invoices_correct: {
		call: (c, o) => c.invoices.correct(P, { correction: "Corrigir o endereco de entrega" }, o),
		params: { id: P },
	},
	invoices_discard: { call: (c, o) => c.invoices.discard(P, o), params: { id: P } },
	invoices_sync: { call: (c, o) => c.invoices.sync(P, o), params: { id: P } },
	invoices_getByExternalId: {
		call: (c, o) => c.invoices.getByExternalId("pedido-1", o),
		params: { externalId: "pedido-1" },
	},
	invoices_listInutilizations: {
		call: (c, o) =>
			c.invoices.listInutilizations(
				{
					type: "nfe",
					companyId: P,
					status: "homologada",
					limit: 2,
					cursor: "c",
				},
				o,
			),
	},
	invoices_createInutilization: {
		call: (c, o) =>
			c.invoices.createInutilization(
				{
					type: "nfe",
					companyId: P,
					series: 1,
					start: 10,
					end: 12,
					justification: "Numeracao pulada por falha do sistema",
				},
				o,
			),
	},
	invoices_numberGaps: { call: (c, o) => c.invoices.numberGaps({ type: "nfe", companyId: P }, o) },
	invoices_validate: { call: (c, o) => c.invoices.validate(nfeBody, { ...o, includeXml: true }) },
	accountantPackage_get: {
		call: (c, o) => c.companies.accountantPackage.get(P, o),
		params: { companyId: P },
	},
	accountantPackage_listSends: {
		call: (c, o) => c.companies.accountantPackage.listSends(P, o),
		params: { companyId: P },
	},
	accountantPackage_send: {
		call: (c, o) => c.companies.accountantPackage.send(P, { month: "2026-10" }, o),
		params: { companyId: P },
	},
	accountantPackage_update: {
		call: (c, o) => c.companies.accountantPackage.update(P, { accountantEmail: "a@b.com" }, o),
		params: { companyId: P },
	},
	billing_getPlan: { call: (c, o) => c.billing.plan(o) },
	billing_getUsage: { call: (c, o) => c.billing.usage(o) },
	certificates_list: {
		call: (c, o) => c.certificates.list(P, { limit: 2, cursor: "c" }, o),
		params: { companyId: P },
	},
	certificates_revoke: {
		call: (c, o) => c.certificates.remove(P, "cert-1", o),
		params: { companyId: P, certId: "cert-1" },
	},
	certificates_upload: {
		call: (c, o) => c.certificates.upload(P, { file, password: "x" }, o),
		params: { companyId: P },
	},
	cnpj_lookup: {
		call: (c, o) => c.cnpj.lookup("12345678000199", o),
		params: { cnpj: "12345678000199" },
	},
	companies_create: {
		call: (c, o) =>
			c.companies.create(
				{
					legalName: "A",
					taxId: "1",
					taxRegime: "MEI",
					municipalityCode: "3550308",
				},
				o,
			),
	},
	companies_delete: { call: (c, o) => c.companies.remove(P, o), params: { id: P } },
	companies_get: { call: (c, o) => c.companies.get(P, o), params: { id: P } },
	companies_list: {
		call: (c, o) => c.companies.list({ limit: 2, cursor: "c", proxyStatus: "ok" }, o),
	},
	companies_update: {
		call: (c, o) => c.companies.update(P, { tradeName: "B" }, o),
		params: { id: P },
	},
	credits_getBalance: { call: (c, o) => c.credits.balance(o) },
	credits_listHistory: { call: (c, o) => c.credits.history({ limit: 2, cursor: "c" }, o) },
	credits_listPlans: { call: (c, o) => c.credits.plans({ limit: 2, cursor: "c" }, o) },
	credits_previewPurchase: { call: (c, o) => c.credits.previewPurchase(10, o) },
	customers_delete: {
		call: (c, o) => c.customers.remove("12345678909", o),
		params: { taxId: "12345678909" },
	},
	customers_get: {
		call: (c, o) => c.customers.get("12345678909", o),
		params: { taxId: "12345678909" },
	},
	customers_search: {
		call: (c, o) => c.customers.search({ search: "ana", limit: 2, cursor: "c" }, o),
	},
	customers_update: {
		call: (c, o) => c.customers.update("12345678909", { name: "Ana" }, o),
		params: { taxId: "12345678909" },
	},
	dpsSequence_get: { call: (c, o) => c.companies.dpsSequence.get(P, o), params: { id: P } },
	dpsSequence_set: {
		call: (c, o) => c.companies.dpsSequence.set(P, { lastNumber: 10 }, o),
		params: { id: P },
	},
	fiscalPortal_status: { call: (c, o) => c.fiscalPortal.status(o) },
	fiscalProfiles_approve: {
		call: (c, o) => c.companies.fiscalProfiles.approve(P, "prof-1", o),
		params: { id: P, profileId: "prof-1" },
	},
	fiscalProfiles_list: { call: (c, o) => c.companies.fiscalProfiles.list(P, o), params: { id: P } },
	fiscalProfiles_upsert: {
		call: (c, o) => c.companies.fiscalProfiles.upsert(P, { taxRegime: "MEI" }, o),
		params: { id: P },
	},
	health_live: { call: (c) => c.health.live() },
	imports_discard: { call: (c, o) => c.imports.discard(P, o), params: { id: P } },
	imports_downloadErrors: { call: (c, o) => c.imports.downloadErrors(P, o), params: { id: P } },
	imports_downloadTemplate: { call: (c, o) => c.imports.downloadTemplate(o) },
	imports_emit: { call: (c, o) => c.imports.emit(P, { sendEmail: true }, o), params: { id: P } },
	imports_get: { call: (c, o) => c.imports.get(P, o), params: { id: P } },
	imports_list: { call: (c, o) => c.imports.list({ limit: 2 }, o) },
	imports_listRows: {
		call: (c, o) => c.imports.listRows(P, { status: "valid", limit: 2, cursor: "c" }, o),
		params: { id: P },
	},
	imports_start: { call: (c, o) => c.imports.start({ file, fileName: "x.csv" }, o) },
	imports_updateRow: {
		call: (c, o) => c.imports.updateRow(P, 3, { item: { amount: 1 } }, o),
		params: { id: P, line: "3" },
	},
	integrationConnections_activate: {
		call: (c, o) => c.integrations.connections.activate(P, o),
		params: { id: P },
	},
	integrationConnections_create: {
		call: (c, o) =>
			c.integrations.connections.create(
				{
					companyId: P,
					provider: "stripe",
					credentials: { k: "v" },
				},
				o,
			),
	},
	integrationConnections_disconnect: {
		call: (c, o) => c.integrations.connections.disconnect(P, o),
		params: { id: P },
	},
	integrationConnections_get: {
		call: (c, o) => c.integrations.connections.get(P, o),
		params: { id: P },
	},
	integrationConnections_list: { call: (c, o) => c.integrations.connections.list(o) },
	integrationConnections_listEvents: {
		call: (c, o) => c.integrations.connections.listEvents(P, { limit: 2 }, o),
		params: { id: P },
	},
	integrationConnections_listOperations: {
		call: (c, o) => c.integrations.connections.listOperations(P, { limit: 2 }, o),
		params: { id: P },
	},
	integrationConnections_listRules: {
		call: (c, o) => c.integrations.connections.listRules(P, o),
		params: { id: P },
	},
	integrationConnections_pause: {
		call: (c, o) => c.integrations.connections.pause(P, o),
		params: { id: P },
	},
	integrationConnections_replaceRules: {
		call: (c, o) => c.integrations.connections.replaceRules(P, [], o),
		params: { id: P },
	},
	integrationConnections_updateCredentials: {
		call: (c, o) => c.integrations.connections.updateCredentials(P, { k: "v" }, o),
		params: { id: P },
	},
	integrationConnections_validate: {
		call: (c, o) => c.integrations.connections.validate(P, o),
		params: { id: P },
	},
	integrationOperations_completeCustomer: {
		call: (c, o) => c.integrations.operations.completeCustomer(P, { taxId: "12345678909" }, o),
		params: { id: P },
	},
	integrationOperations_retry: {
		call: (c, o) => c.integrations.operations.retry(P, o),
		params: { id: P },
	},
	integrations_listProviders: { call: (c, o) => c.integrations.listProviders(o) },
	invoicePackage_download: {
		call: (c, o) =>
			c.companies.invoicePackage.download(P, { month: "2026-10", include: ["xml"] }, o),
		params: { companyId: P },
	},
	invoicePackage_summary: {
		call: (c, o) => c.companies.invoicePackage.summary(P, "2026-10", o),
		params: { companyId: P },
	},
	invoices_calculate: {
		call: (c, o) =>
			c.invoices.calculate(
				{
					amount: 1,
					competenceDate: "2026-10-01",
					service: { code: "100901" },
				},
				o,
			),
	},
	invoices_cancel: {
		call: (c, o) => c.invoices.cancel(P, { reason: "other" }, o),
		params: { id: P },
	},
	invoices_create: {
		call: (c, o) =>
			c.invoices.create(
				{ amount: 1, competenceDate: "2026-10-01", service: { code: "100901" } },
				o,
			),
	},
	invoices_createBatch: { call: (c, o) => c.invoices.createBatch([], o) },
	invoices_createDownloadUrl: {
		call: (c, o) => c.invoices.downloadUrl(P, "pdf", o),
		params: { id: P },
	},
	invoices_downloadPdf: {
		call: (c, o) => c.invoices.pdf(P, { ...o, layout: "a4" }),
		params: { id: P },
	},
	invoices_downloadXml: { call: (c, o) => c.invoices.xml(P, o), params: { id: P } },
	invoices_get: { call: (c, o) => c.invoices.get(P, o), params: { id: P } },
	invoices_list: {
		call: (c, o) =>
			c.invoices.list(
				{
					type: "all",
					origin: "api",
					companyId: P,
					status: "authorized",
					from: "2026-10-01",
					to: "2026-10-31",
					externalId: "pedido-1",
					customerTaxId: "12345678909",
					limit: 2,
					cursor: "c",
				},
				o,
			),
	},
	invoices_listEvents: {
		call: (c, o) => c.invoices.events(P, { limit: 2, cursor: "c" }, o),
		params: { id: P },
	},
	invoices_overview: { call: (c, o) => c.invoices.overview({ period: "30d" }, o) },
	invoices_review: { call: (c, o) => c.invoices.review({ action: "retry", invoiceIds: [P] }, o) },
	invoices_sendEmail: {
		call: (c, o) => c.invoices.sendEmail(P, { ...o, email: "x@y.com" }),
		params: { id: P },
	},
	invoices_substitute: {
		call: (c, o) => c.invoices.substitute(P, { description: "corrigir descricao do servico" }, o),
		params: { id: P },
	},
	schedules_cancel: { call: (c, o) => c.schedules.cancel(P, o), params: { id: P } },
	schedules_get: { call: (c, o) => c.schedules.get(P, o), params: { id: P } },
	schedules_list: {
		call: (c, o) =>
			c.schedules.list({ status: "active", companyId: P, type: "nfe", limit: 2, cursor: "c" }, o),
	},
	schedules_listRuns: {
		call: (c, o) => c.schedules.listRuns(P, { type: "nfe", limit: 2, cursor: "c" }, o),
		params: { id: P },
	},
	schedules_pause: { call: (c, o) => c.schedules.pause(P, o), params: { id: P } },
	schedules_resume: { call: (c, o) => c.schedules.resume(P, o), params: { id: P } },
	schedules_update: {
		call: (c, o) => c.schedules.update(P, { anchorOn: "2026-12-01" }, o),
		params: { id: P },
	},
	serviceFavorites_create: {
		call: (c, o) =>
			c.companies.serviceFavorites.create(
				P,
				{
					label: "L",
					serviceCode: "100901",
					description: "D",
				},
				o,
			),
		params: { companyId: P },
	},
	serviceFavorites_delete: {
		call: (c, o) => c.companies.serviceFavorites.remove(P, "fav-1", o),
		params: { companyId: P, favoriteId: "fav-1" },
	},
	serviceFavorites_list: {
		call: (c, o) => c.companies.serviceFavorites.list(P, { kind: "product" }, o),
		params: { companyId: P },
	},
	serviceTaxProfiles_approve: {
		call: (c, o) => c.companies.serviceTaxProfiles.approve(P, "svc-1", o),
		params: { id: P, serviceId: "svc-1" },
	},
	serviceTaxProfiles_create: {
		call: (c, o) =>
			c.companies.serviceTaxProfiles.create(
				P,
				{
					name: "N",
					serviceCode: "100901",
					effectiveFrom: "2026-01-01",
				},
				o,
			),
		params: { id: P },
	},
	serviceTaxProfiles_delete: {
		call: (c, o) => c.companies.serviceTaxProfiles.remove(P, "svc-1", o),
		params: { id: P, serviceId: "svc-1" },
	},
	plans_get: { call: (c) => c.plans.get("solo", { cycle: "annual" }), params: { slug: "solo" } },
	plans_list: { call: (c) => c.plans.list({ limit: 2, cursor: "c", cycle: "annual" }) },
	serviceTaxProfiles_list: {
		call: (c, o) => c.companies.serviceTaxProfiles.list(P, { date: "2026-10-01" }, o),
		params: { id: P },
	},
	serviceTaxProfiles_update: {
		call: (c, o) => c.companies.serviceTaxProfiles.update(P, "svc-1", { name: "N2" }, o),
		params: { id: P, serviceId: "svc-1" },
	},
	webhookDeliveries_list: {
		call: (c, o) =>
			c.webhooks.deliveries.list(
				{
					hours: 24,
					environment: "test",
					invoiceId: P,
					documentId: P,
					eventType: "nfse.invoice.authorized",
					status: "failed",
					limit: 2,
					cursor: "c",
				},
				o,
			),
	},
	webhookDeliveries_retry: { call: (c, o) => c.webhooks.deliveries.retry(P, o), params: { id: P } },
	webhookDeliveries_stats: {
		call: (c, o) => c.webhooks.deliveries.stats({ hours: 24, environment: "test" }, o),
	},
	workspaces_create: { call: (c) => c.workspaces.create({ name: "Cliente Exemplo" }) },
	workspaces_list: {
		call: (c) => c.workspaces.list({ externalId: "cliente-1", limit: 2, cursor: "c" }),
	},
	workspaces_get: { call: (c) => c.workspaces.get(P), params: { id: P } },
	workspaces_update: {
		call: (c) => c.workspaces.update(P, { monthlyLimit: null }),
		params: { id: P },
	},
	workspaces_usage: { call: (c) => c.workspaces.usage() },
	webhooks_create: {
		call: (c, o) =>
			c.webhooks.create({ url: "https://x.com/h", events: ["nfse.invoice.authorized"] }, o),
	},
	webhooks_delete: { call: (c, o) => c.webhooks.remove(P, o), params: { id: P } },
	webhooks_list: { call: (c, o) => c.webhooks.list({ limit: 2, cursor: "c" }, o) },
	webhooks_test: { call: (c, o) => c.webhooks.test(P, o), params: { id: P } },
};

describe("contract coverage", () => {
	it("targets the contract 0.7.0 with 128 operations", () => {
		expect(spec.info.version).toBe("0.7.0");
		expect(operations).toHaveLength(128);
		expect(operations.filter((o) => o.workspaceHeader)).toHaveLength(120);
	});

	it("maps every operationId of the contract, and nothing else", () => {
		const ids = operations.map((o) => o.id).sort();
		expect(Object.keys(IMPLEMENTATIONS).sort()).toEqual(ids);
	});

	it.each(operations.map((o) => [o.id, o] as const))(
		"%s sends the method, path and every query parameter of the contract",
		async (id, op) => {
			const impl = IMPLEMENTATIONS[id];
			expect(impl, `${id} is not implemented`).toBeDefined();
			const seen: Array<{ url: URL; init: RequestInit }> = [];
			const corvo = new Corvo({
				apiKey: API_KEY,
				baseUrl: BASE_URL,
				fetch: async (url, init) => {
					seen.push({ url: new URL(url), init: init ?? {} });
					if (op.status === 204) return new Response(null, { status: 204 });
					return new Response(
						JSON.stringify({
							data: [],
							pagination: { limit: 50, hasMore: false, nextCursor: null },
						}),
						{
							status: op.status,
							headers: { "content-type": "application/json" },
						},
					);
				},
			});
			await impl.call(corvo);
			expect(seen).toHaveLength(1);
			const expectedPath = op.path.replace(/\{(\w+)\}/g, (_m, name: string) => {
				const value = impl.params?.[name];
				expect(value, `${id}: no value for {${name}}`).toBeDefined();
				return encodeURIComponent(value as string);
			});
			expect(seen[0].init.method).toBe(op.method);
			expect(seen[0].url.pathname).toBe(`/v1${expectedPath}`);
			for (const name of op.requiredQuery) {
				expect(seen[0].url.searchParams.has(name), `${id}: query ${name}`).toBe(true);
			}
			// Each entry passes every optional filter, so a parameter the SDK cannot send shows up here.
			expect([...seen[0].url.searchParams.keys()].sort()).toEqual([...op.query].sort());
			const headers = seen[0].init.headers as Record<string, string>;
			expect(headers["X-API-Key"]).toBe(API_KEY);
		},
	);

	it.each(operations.map((o) => [o.id, o] as const))(
		"%s sends Corvo-Workspace only if the contract lists it",
		async (id, op) => {
			const impl = IMPLEMENTATIONS[id];
			const sent: Array<string | undefined> = [];
			const client = (workspaceId?: string) =>
				new Corvo({
					apiKey: API_KEY,
					baseUrl: BASE_URL,
					workspaceId,
					fetch: async (_url, init) => {
						sent.push((init?.headers as Record<string, string>)["Corvo-Workspace"]);
						if (op.status === 204) return new Response(null, { status: 204 });
						return new Response(
							JSON.stringify({
								data: [],
								pagination: { limit: 50, hasMore: false, nextCursor: null },
							}),
							{ status: op.status },
						);
					},
				});
			const expected = (value: string) => (op.workspaceHeader ? value : undefined);
			await impl.call(client());
			await impl.call(client(CLIENT_WORKSPACE));
			await impl.call(client(), { workspaceId: CALL_WORKSPACE });
			await impl.call(client(CLIENT_WORKSPACE), { workspaceId: CALL_WORKSPACE });
			await impl.call(client().withWorkspace(CLIENT_WORKSPACE));
			expect(sent).toEqual([
				undefined,
				expected(CLIENT_WORKSPACE),
				expected(CALL_WORKSPACE),
				expected(CALL_WORKSPACE),
				expected(CLIENT_WORKSPACE),
			]);
		},
	);

	it("WEBHOOK_EVENTS equals the WebhookEventType enum of the contract", () => {
		const contract = spec.components.schemas.WebhookEventType.enum ?? [];
		expect([...WEBHOOK_EVENTS].sort()).toEqual([...contract].sort());
		expect(contract).toHaveLength(42);
	});
});
