import type { Result } from "../error";
import { type HttpTransport, mapPlain } from "../transport";
import type { CallOptions, Paginated } from "../types/common";
import type {
	CreditBalance,
	CreditHistoryParams,
	CreditPlan,
	CreditPurchasePreview,
	CreditTransaction,
} from "../types/credits";

export class CreditsResource {
	constructor(private readonly http: HttpTransport) {}

	balance(options: CallOptions = {}): Promise<Result<CreditBalance>> {
		return this.http.request<CreditBalance>({
			method: "GET",
			path: "/credits",
			workspaceId: options.workspaceId,
		});
	}

	/** Price a one-off purchase of `units` notes (R$ 0,99 each, at least 3, whole numbers). */
	previewPurchase(
		units: number,
		options: CallOptions = {},
	): Promise<Result<CreditPurchasePreview>> {
		return this.http.request<CreditPurchasePreview>({
			method: "GET",
			path: "/credits/purchase/preview",
			query: { units },
			workspaceId: options.workspaceId,
		});
	}

	plans(
		params: { limit?: number; cursor?: string } = {},
		options: CallOptions = {},
	): Promise<Result<Paginated<CreditPlan>>> {
		return this.http.list<CreditPlan>(
			"/credits/plans",
			{ limit: params.limit, cursor: params.cursor },
			mapPlain,
			options.workspaceId,
		);
	}

	history(
		params: CreditHistoryParams = {},
		options: CallOptions = {},
	): Promise<Result<Paginated<CreditTransaction>>> {
		return this.http.list<CreditTransaction>(
			"/credits/history",
			{ limit: params.limit, cursor: params.cursor },
			mapPlain,
			options.workspaceId,
		);
	}

	iterateHistory(
		params: CreditHistoryParams = {},
		options: CallOptions = {},
	): AsyncGenerator<CreditTransaction, void, undefined> {
		return this.http.iterate<CreditTransaction>(
			"/credits/history",
			{ limit: params.limit, cursor: params.cursor },
			mapPlain,
			options.workspaceId,
		);
	}
}
