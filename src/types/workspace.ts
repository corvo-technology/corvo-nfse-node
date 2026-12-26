import type {
	CreateWorkspace,
	UpdateWorkspace,
	Workspace as WorkspaceSchema,
	WorkspaceUsageReport as WorkspaceUsageReportSchema,
	WorkspaceUsageRow as WorkspaceUsageRowSchema,
} from "./openapi";

/** A workspace that uses your plan. Send its `id` as `workspaceId` to act on it. */
export type Workspace = WorkspaceSchema;

/** `monthlyLimit`: notes per billing period; absent or `null` means no limit. */
export type WorkspaceCreateParams = CreateWorkspace;

export interface WorkspaceCreateOptions {
	/** The same value again answers with the workspace it already created. */
	idempotencyKey?: string;
}

/** An absent field is unchanged. `monthlyLimit: null` removes the limit. */
export type WorkspaceUpdateParams = UpdateWorkspace;

export interface WorkspaceListParams {
	/** Only the workspace with this reference. */
	externalId?: string;
	limit?: number;
	cursor?: string;
}

/** Notes used in the billing period: the totals of the plan and one row per workspace. */
export type WorkspaceUsageReport = WorkspaceUsageReportSchema;
export type WorkspaceUsageRow = WorkspaceUsageRowSchema;
