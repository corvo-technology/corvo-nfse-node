import { BillingResource } from "./resources/billing";
import { CertificatesResource } from "./resources/certificates";
import { CnpjResource } from "./resources/cnpj";
import { CompaniesResource } from "./resources/companies";
import { CreditsResource } from "./resources/credits";
import { CustomersResource } from "./resources/customers";
import { FiscalPortalResource } from "./resources/fiscal-portal";
import { HealthResource } from "./resources/health";
import { ImportsResource } from "./resources/imports";
import { IntegrationsResource } from "./resources/integrations";
import { InvoicesResource } from "./resources/invoices";
import { PlansResource } from "./resources/plans";
import { SchedulesResource } from "./resources/schedules";
import { SettingsResource } from "./resources/settings";
import { WebhooksResource } from "./resources/webhooks";
import { WorkspacesResource } from "./resources/workspaces";
import { type FetchLike, HttpTransport } from "./transport";

export interface CorvoOptions {
	apiKey?: string;
	baseUrl?: string;
	prefix?: string;
	timeoutMs?: number;
	fetch?: FetchLike;
	allowInsecureHttp?: boolean;
	/**
	 * Workspace that uses your plan, sent as `Corvo-Workspace` in every call that accepts it. Without
	 * it the workspace of the key is used. A per-call `workspaceId` overrides it.
	 */
	workspaceId?: string;
}

const DEFAULT_BASE_URL = "https://api.corvo.tech";

export class Corvo {
	readonly billing: BillingResource;
	readonly certificates: CertificatesResource;
	readonly companies: CompaniesResource;
	readonly cnpj: CnpjResource;
	readonly credits: CreditsResource;
	readonly customers: CustomersResource;
	readonly fiscalPortal: FiscalPortalResource;
	readonly health: HealthResource;
	readonly imports: ImportsResource;
	readonly integrations: IntegrationsResource;
	readonly invoices: InvoicesResource;
	readonly plans: PlansResource;
	readonly schedules: SchedulesResource;
	readonly settings: SettingsResource;
	readonly webhooks: WebhooksResource;
	readonly workspaces: WorkspacesResource;
	readonly #options: CorvoOptions;

	constructor(options: CorvoOptions = {}) {
		const apiKey = options.apiKey || process.env.CORVO_API_KEY;
		if (!apiKey) {
			throw new Error("Corvo: apiKey is required — pass apiKey or set CORVO_API_KEY");
		}
		if (typeof globalThis.fetch !== "function" && options.fetch === undefined) {
			throw new Error("Corvo: Node.js 18+ is required (global fetch missing)");
		}
		const baseUrl = options.baseUrl || process.env.CORVO_BASE_URL || DEFAULT_BASE_URL;
		this.#options = { ...options, apiKey, baseUrl };
		const http = new HttpTransport({
			apiKey,
			workspaceId: options.workspaceId,
			baseUrl,
			prefix: options.prefix,
			timeoutMs: options.timeoutMs,
			fetch: options.fetch,
			allowInsecureHttp: options.allowInsecureHttp,
		});
		this.billing = new BillingResource(http);
		this.certificates = new CertificatesResource(http);
		this.cnpj = new CnpjResource(http);
		this.credits = new CreditsResource(http);
		this.customers = new CustomersResource(http);
		this.fiscalPortal = new FiscalPortalResource(http);
		this.imports = new ImportsResource(http);
		this.integrations = new IntegrationsResource(http);
		this.schedules = new SchedulesResource(http);
		this.settings = new SettingsResource(http);
		this.companies = new CompaniesResource(http);
		this.health = new HealthResource(http);
		this.webhooks = new WebhooksResource(http);
		this.invoices = new InvoicesResource(http);
		this.plans = new PlansResource(http);
		this.workspaces = new WorkspacesResource(http);
	}

	/**
	 * A client bound to one workspace, with the same key and settings. This client is not changed, so
	 * clients of different workspaces can be used at the same time.
	 */
	withWorkspace(workspaceId: string): Corvo {
		if (workspaceId === undefined) {
			throw new Error("Corvo: workspaceId must be a non-empty string");
		}
		return new Corvo({ ...this.#options, workspaceId });
	}
}
