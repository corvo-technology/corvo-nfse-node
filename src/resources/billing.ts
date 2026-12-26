import type { Result } from "../error";
import type { HttpTransport } from "../transport";
import type { BillingPlanResponse, QuotaStatus } from "../types/billing";
import type { CallOptions } from "../types/common";

export class BillingResource {
	constructor(private readonly http: HttpTransport) {}

	plan(options: CallOptions = {}): Promise<Result<BillingPlanResponse>> {
		return this.http.request<BillingPlanResponse>({
			method: "GET",
			path: "/billing/plan",
			workspaceId: options.workspaceId,
		});
	}

	usage(options: CallOptions = {}): Promise<Result<QuotaStatus>> {
		return this.http.request<QuotaStatus>({
			method: "GET",
			path: "/billing/usage",
			workspaceId: options.workspaceId,
		});
	}
}
