import type { Result } from "../error";
import type { HttpTransport } from "../transport";
import type { CallOptions } from "../types/common";
import type { FiscalProfile, FiscalProfileUpsertParams } from "../types/company";

/** Fiscal profile history of a company (`/companies/{id}/fiscal-profile`). */
export class FiscalProfilesResource {
	constructor(private readonly http: HttpTransport) {}

	list(companyId: string, options: CallOptions = {}): Promise<Result<FiscalProfile[]>> {
		return this.http.request<FiscalProfile[]>({
			method: "GET",
			path: `/companies/${encodeURIComponent(companyId)}/fiscal-profile`,
			workspaceId: options.workspaceId,
		});
	}

	/** Create a validity period (idempotent for an identical desired state). */
	upsert(
		companyId: string,
		params: FiscalProfileUpsertParams,
		options: CallOptions = {},
	): Promise<Result<FiscalProfile>> {
		return this.http.request<FiscalProfile>({
			method: "PUT",
			path: `/companies/${encodeURIComponent(companyId)}/fiscal-profile`,
			body: params,
			workspaceId: options.workspaceId,
		});
	}

	approve(
		companyId: string,
		profileId: string,
		options: CallOptions = {},
	): Promise<Result<FiscalProfile>> {
		return this.http.request<FiscalProfile>({
			method: "POST",
			path: `/companies/${encodeURIComponent(companyId)}/fiscal-profile/${encodeURIComponent(profileId)}/approve`,
			workspaceId: options.workspaceId,
		});
	}
}
