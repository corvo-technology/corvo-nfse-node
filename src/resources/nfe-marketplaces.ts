import type { Result } from "../error";
import type { HttpTransport } from "../transport";
import type { NfeMarketplace, NfeMarketplaceSaveParams } from "../types/nfe";

/** Marketplaces a company sells on (`/companies/{companyId}/nfe-marketplaces`). */
export class NfeMarketplacesResource {
	constructor(private readonly http: HttpTransport) {}

	list(companyId: string): Promise<Result<NfeMarketplace[]>> {
		return this.http.request<NfeMarketplace[]>({
			method: "GET",
			path: `/companies/${encodeURIComponent(companyId)}/nfe-marketplaces`,
		});
	}

	/** The same CNPJ updates the saved marketplace. Up to 30 per company. */
	save(companyId: string, params: NfeMarketplaceSaveParams): Promise<Result<NfeMarketplace>> {
		return this.http.request<NfeMarketplace>({
			method: "POST",
			path: `/companies/${encodeURIComponent(companyId)}/nfe-marketplaces`,
			body: params,
		});
	}

	/** Issued NF-e keep their intermediary. */
	remove(companyId: string, marketplaceId: string): Promise<Result<{ deleted: true }>> {
		return this.http.request<{ deleted: true }>({
			method: "DELETE",
			path: `/companies/${encodeURIComponent(companyId)}/nfe-marketplaces/${encodeURIComponent(marketplaceId)}`,
		});
	}
}
