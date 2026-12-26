import type { Result } from "../error";
import { type HttpTransport, type Query, mapPlain } from "../transport";
import type { Paginated } from "../types/common";
import type {
	Workspace,
	WorkspaceCreateOptions,
	WorkspaceCreateParams,
	WorkspaceListParams,
	WorkspaceUpdateParams,
	WorkspaceUsageReport,
} from "../types/workspace";

function listQuery(params: WorkspaceListParams): Query {
	return { externalId: params.externalId, limit: params.limit, cursor: params.cursor };
}

/**
 * Workspaces that use your plan (`/workspaces`): one for each company or client of your system.
 * These calls are about your plan, so the `Corvo-Workspace` header is never sent with them, even on a
 * client bound to a workspace. They need a `full_access` key.
 */
export class WorkspacesResource {
	constructor(private readonly http: HttpTransport) {}

	/**
	 * Create a workspace (`POST /workspaces`). Needs an active paid plan, with a test key too. The
	 * same `externalId` or `idempotencyKey` again answers with the existing workspace, unchanged. No
	 * API key is created: keep using yours, with `workspaceId`.
	 */
	create(
		params: WorkspaceCreateParams,
		options: WorkspaceCreateOptions = {},
	): Promise<Result<Workspace>> {
		return this.http.request<Workspace>({
			method: "POST",
			path: "/workspaces",
			body: params,
			idempotencyKey: options.idempotencyKey,
		});
	}

	/** Newest first. The workspace of the plan itself is not listed. */
	list(params: WorkspaceListParams = {}): Promise<Result<Paginated<Workspace>>> {
		return this.http.list<Workspace>("/workspaces", listQuery(params), mapPlain);
	}

	iterate(params: WorkspaceListParams = {}): AsyncGenerator<Workspace, void, undefined> {
		return this.http.iterate<Workspace>("/workspaces", listQuery(params), mapPlain);
	}

	get(id: string): Promise<Result<Workspace>> {
		return this.http.request<Workspace>({
			method: "GET",
			path: `/workspaces/${encodeURIComponent(id)}`,
		});
	}

	/** Change the name, the `externalId` or the monthly limit (`null` removes the limit). */
	update(id: string, params: WorkspaceUpdateParams): Promise<Result<Workspace>> {
		return this.http.request<Workspace>({
			method: "PATCH",
			path: `/workspaces/${encodeURIComponent(id)}`,
			body: params,
		});
	}

	/** Notes used in the billing period, for the plan and for each workspace. */
	usage(): Promise<Result<WorkspaceUsageReport>> {
		return this.http.request<WorkspaceUsageReport>({ method: "GET", path: "/workspaces/usage" });
	}
}
