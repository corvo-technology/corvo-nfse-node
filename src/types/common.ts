export interface Pagination {
	limit: number;
	hasMore: boolean;
	nextCursor: string | null;
}

export interface Paginated<T> {
	data: T[];
	pagination: Pagination;
}

/** Per-call options, accepted by every operation that can act on a workspace. */
export interface CallOptions {
	/**
	 * Id of a workspace that uses your plan: sent as the `Corvo-Workspace` header, so the call is about
	 * that workspace. Overrides the client's `workspaceId`. Needs a `full_access` key.
	 */
	workspaceId?: string;
}
