import type { Result } from "../error";
import { type HttpTransport, type Query, mapPlain } from "../transport";
import type { Paginated } from "../types/common";
import type {
	Company,
	CompanyBatchParams,
	CompanyBatchResult,
	CompanyCreateParams,
	CompanyProxyStatus,
	CompanyUpdateParams,
} from "../types/company";
import { AccountantPackageResource } from "./accountant-package";
import { DpsSequenceResource } from "./dps-sequence";
import { FiscalProfilesResource } from "./fiscal-profiles";
import { InvoicePackageResource } from "./invoice-package";
import { MeiLimitResource } from "./mei-limit";
import { NfeMarketplacesResource } from "./nfe-marketplaces";
import { NfeSettingsResource } from "./nfe-settings";
import { ServiceFavoritesResource } from "./service-favorites";
import { ServiceTaxProfilesResource } from "./service-tax-profiles";

export interface CompanyListParams {
	/** Only companies whose office power of attorney is in this state (office mode). */
	proxyStatus?: CompanyProxyStatus;
	limit?: number;
	cursor?: string;
}

function listQuery(params: CompanyListParams): Query {
	return { limit: params.limit, cursor: params.cursor, proxyStatus: params.proxyStatus };
}

export class CompaniesResource {
	readonly accountantPackage: AccountantPackageResource;
	readonly dpsSequence: DpsSequenceResource;
	readonly fiscalProfiles: FiscalProfilesResource;
	readonly invoicePackage: InvoicePackageResource;
	readonly meiLimit: MeiLimitResource;
	readonly nfeMarketplaces: NfeMarketplacesResource;
	readonly nfeSettings: NfeSettingsResource;
	readonly serviceFavorites: ServiceFavoritesResource;
	readonly serviceTaxProfiles: ServiceTaxProfilesResource;

	constructor(private readonly http: HttpTransport) {
		this.accountantPackage = new AccountantPackageResource(http);
		this.dpsSequence = new DpsSequenceResource(http);
		this.fiscalProfiles = new FiscalProfilesResource(http);
		this.invoicePackage = new InvoicePackageResource(http);
		this.meiLimit = new MeiLimitResource(http);
		this.nfeMarketplaces = new NfeMarketplacesResource(http);
		this.nfeSettings = new NfeSettingsResource(http);
		this.serviceFavorites = new ServiceFavoritesResource(http);
		this.serviceTaxProfiles = new ServiceTaxProfilesResource(http);
	}

	create(params: CompanyCreateParams): Promise<Result<Company>> {
		return this.http.request<Company>({ method: "POST", path: "/companies", body: params });
	}

	/**
	 * Register 1 to 100 companies from their CNPJ (`POST /companies/batch`, office mode). Each row
	 * is answered on its own, in order: check `results[].status`. The CNPJ lookups take a while, so
	 * consider a larger `timeoutMs` for big batches.
	 */
	createBatch(params: CompanyBatchParams): Promise<Result<CompanyBatchResult>> {
		return this.http.request<CompanyBatchResult>({
			method: "POST",
			path: "/companies/batch",
			body: params,
		});
	}

	list(params: CompanyListParams = {}): Promise<Result<Paginated<Company>>> {
		return this.http.list<Company>("/companies", listQuery(params), mapPlain);
	}

	iterate(params: CompanyListParams = {}): AsyncGenerator<Company, void, undefined> {
		return this.http.iterate<Company>("/companies", listQuery(params), mapPlain);
	}

	get(id: string): Promise<Result<Company>> {
		return this.http.request<Company>({
			method: "GET",
			path: `/companies/${encodeURIComponent(id)}`,
		});
	}

	update(id: string, params: CompanyUpdateParams): Promise<Result<Company>> {
		return this.http.request<Company>({
			method: "PATCH",
			path: `/companies/${encodeURIComponent(id)}`,
			body: params,
		});
	}

	remove(id: string): Promise<Result<Record<string, unknown> | null>> {
		return this.http.request<Record<string, unknown> | null>({
			method: "DELETE",
			path: `/companies/${encodeURIComponent(id)}`,
		});
	}
}
