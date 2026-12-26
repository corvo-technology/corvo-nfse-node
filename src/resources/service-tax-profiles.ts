import type { Result } from "../error";
import type { HttpTransport } from "../transport";
import type { CallOptions } from "../types/common";
import type {
	ServiceTaxProfile,
	ServiceTaxProfileCreateParams,
	ServiceTaxProfileUpdateParams,
} from "../types/company";

/** Service tax profiles of a company catalog (`/companies/{id}/service-tax-profiles`). */
export class ServiceTaxProfilesResource {
	constructor(private readonly http: HttpTransport) {}

	/** Profiles effective on `date` (`YYYY-MM-DD`, default today). */
	list(
		companyId: string,
		params: { date?: string } = {},
		options: CallOptions = {},
	): Promise<Result<ServiceTaxProfile[]>> {
		return this.http.request<ServiceTaxProfile[]>({
			method: "GET",
			path: `/companies/${encodeURIComponent(companyId)}/service-tax-profiles`,
			query: { date: params.date },
			workspaceId: options.workspaceId,
		});
	}

	create(
		companyId: string,
		params: ServiceTaxProfileCreateParams,
		options: CallOptions = {},
	): Promise<Result<ServiceTaxProfile>> {
		return this.http.request<ServiceTaxProfile>({
			method: "POST",
			path: `/companies/${encodeURIComponent(companyId)}/service-tax-profiles`,
			body: params,
			workspaceId: options.workspaceId,
		});
	}

	update(
		companyId: string,
		serviceId: string,
		params: ServiceTaxProfileUpdateParams,
		options: CallOptions = {},
	): Promise<Result<ServiceTaxProfile>> {
		return this.http.request<ServiceTaxProfile>({
			method: "PATCH",
			path: `/companies/${encodeURIComponent(companyId)}/service-tax-profiles/${encodeURIComponent(serviceId)}`,
			body: params,
			workspaceId: options.workspaceId,
		});
	}

	/** Delete an expired, not yet approved profile. */
	remove(
		companyId: string,
		serviceId: string,
		options: CallOptions = {},
	): Promise<Result<Record<string, unknown> | null>> {
		return this.http.request<Record<string, unknown> | null>({
			method: "DELETE",
			path: `/companies/${encodeURIComponent(companyId)}/service-tax-profiles/${encodeURIComponent(serviceId)}`,
			workspaceId: options.workspaceId,
		});
	}

	approve(
		companyId: string,
		serviceId: string,
		options: CallOptions = {},
	): Promise<Result<ServiceTaxProfile>> {
		return this.http.request<ServiceTaxProfile>({
			method: "POST",
			path: `/companies/${encodeURIComponent(companyId)}/service-tax-profiles/${encodeURIComponent(serviceId)}/approve`,
			workspaceId: options.workspaceId,
		});
	}
}
