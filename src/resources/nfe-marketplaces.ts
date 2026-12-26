import type { Result } from "../error";
import type { HttpTransport } from "../transport";
import type { CallOptions } from "../types/common";
import type { NfeMarketplace, NfeMarketplaceSaveParams } from "../types/nfe";

/** Marketplaces a company sells on (`/companies/{companyId}/nfe-marketplaces`). */
export class NfeMarketplacesResource {
	constructor(private readonly http: HttpTransport) {}

	list(companyId: string, options: CallOptions = {}): Promise<Result<NfeMarketplace[]>> {
		return this.http.request<NfeMarketplace[]>({
			method: "GET",
			path: `/companies/${encodeURIComponent(companyId)}/nfe-marketplaces`,
			workspaceId: options.workspaceId,
		});
	}

	/** The same CNPJ updates the saved marketplace. Up to 30 per company. */
	save(
		companyId: string,
		params: NfeMarketplaceSaveParams,
		options: CallOptions = {},
	): Promise<Result<NfeMarketplace>> {
		return this.http.request<NfeMarketplace>({
			method: "POST",
			path: `/companies/${encodeURIComponent(companyId)}/nfe-marketplaces`,
			body: params,
			workspaceId: options.workspaceId,
		});
	}

	/** Issued NF-e keep their intermediary. */
	remove(
		companyId: string,
		marketplaceId: string,
		options: CallOptions = {},
	): Promise<Result<{ deleted: true }>> {
		return this.http.request<{ deleted: true }>({
			method: "DELETE",
			path: `/companies/${encodeURIComponent(companyId)}/nfe-marketplaces/${encodeURIComponent(marketplaceId)}`,
			workspaceId: options.workspaceId,
		});
	}
}
