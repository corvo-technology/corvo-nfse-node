import type { Result } from "../error";
import type { HttpTransport } from "../transport";
import type { CallOptions } from "../types/common";
import type {
	IntegrationCompleteCustomerParams,
	IntegrationConnection,
	IntegrationConnectionCreateParams,
	IntegrationConnectionCreated,
	IntegrationEvent,
	IntegrationOperation,
	IntegrationOperationRetry,
	IntegrationProvider,
	IntegrationRule,
	IntegrationRuleInput,
} from "../types/integration";
import type {
	IntegrationOperationDetail,
	IntegrationOperationIgnoreParams,
	IntegrationOperationResolveParams,
	IntegrationOperationResolved,
} from "../types/nfe";

const connectionPath = (id: string): string =>
	`/integrations/connections/${encodeURIComponent(id)}`;

/** Payment-platform connections (`/integrations/connections`). */
class ConnectionsResource {
	constructor(private readonly http: HttpTransport) {}

	list(options: CallOptions = {}): Promise<Result<IntegrationConnection[]>> {
		return this.http.request<IntegrationConnection[]>({
			method: "GET",
			path: "/integrations/connections",
			workspaceId: options.workspaceId,
		});
	}

	/** `secrets` come back only here, once. */
	create(
		params: IntegrationConnectionCreateParams,
		options: CallOptions = {},
	): Promise<Result<IntegrationConnectionCreated>> {
		return this.http.request<IntegrationConnectionCreated>({
			method: "POST",
			path: "/integrations/connections",
			body: params,
			workspaceId: options.workspaceId,
		});
	}

	get(id: string, options: CallOptions = {}): Promise<Result<IntegrationConnection>> {
		return this.http.request<IntegrationConnection>({
			method: "GET",
			path: connectionPath(id),
			workspaceId: options.workspaceId,
		});
	}

	/** Check the credentials and identify the external account. */
	validate(id: string, options: CallOptions = {}): Promise<Result<IntegrationConnection>> {
		return this.http.request<IntegrationConnection>({
			method: "POST",
			path: `${connectionPath(id)}/validate`,
			workspaceId: options.workspaceId,
		});
	}

	/** Replace credentials (for example a rotated API key). */
	updateCredentials(
		id: string,
		credentials: Record<string, string>,
		options: CallOptions = {},
	): Promise<Result<IntegrationConnection>> {
		return this.http.request<IntegrationConnection>({
			method: "PUT",
			path: `${connectionPath(id)}/credentials`,
			body: { credentials },
			workspaceId: options.workspaceId,
		});
	}

	/** Start issuing invoices automatically. */
	activate(id: string, options: CallOptions = {}): Promise<Result<IntegrationConnection>> {
		return this.http.request<IntegrationConnection>({
			method: "POST",
			path: `${connectionPath(id)}/activate`,
			workspaceId: options.workspaceId,
		});
	}

	/** Stop issuing; events are still recorded. */
	pause(id: string, options: CallOptions = {}): Promise<Result<IntegrationConnection>> {
		return this.http.request<IntegrationConnection>({
			method: "POST",
			path: `${connectionPath(id)}/pause`,
			workspaceId: options.workspaceId,
		});
	}

	/** Disconnect for good. */
	disconnect(id: string, options: CallOptions = {}): Promise<Result<IntegrationConnection>> {
		return this.http.request<IntegrationConnection>({
			method: "POST",
			path: `${connectionPath(id)}/disconnect`,
			workspaceId: options.workspaceId,
		});
	}

	listRules(id: string, options: CallOptions = {}): Promise<Result<IntegrationRule[]>> {
		return this.http.request<IntegrationRule[]>({
			method: "GET",
			path: `${connectionPath(id)}/rules`,
			workspaceId: options.workspaceId,
		});
	}

	replaceRules(
		id: string,
		rules: IntegrationRuleInput[],
		options: CallOptions = {},
	): Promise<Result<IntegrationRule[]>> {
		return this.http.request<IntegrationRule[]>({
			method: "PUT",
			path: `${connectionPath(id)}/rules`,
			body: { rules },
			workspaceId: options.workspaceId,
		});
	}

	/** Recent events received for the connection. */
	listEvents(
		id: string,
		params: { limit?: number } = {},
		options: CallOptions = {},
	): Promise<Result<IntegrationEvent[]>> {
		return this.http.request<IntegrationEvent[]>({
			method: "GET",
			path: `${connectionPath(id)}/events`,
			query: { limit: params.limit },
			workspaceId: options.workspaceId,
		});
	}

	/** Recent operations (sales) and their invoice status. */
	listOperations(
		id: string,
		params: { limit?: number } = {},
		options: CallOptions = {},
	): Promise<Result<IntegrationOperation[]>> {
		return this.http.request<IntegrationOperation[]>({
			method: "GET",
			path: `${connectionPath(id)}/operations`,
			query: { limit: params.limit },
			workspaceId: options.workspaceId,
		});
	}
}

/** Operations of a connection (`/integrations/operations`). */
class OperationsResource {
	constructor(private readonly http: HttpTransport) {}

	/** Sales of all connections that wait for you (`GET /integrations/operations`). */
	list(
		params: { environment?: "test" | "live"; limit?: number } = {},
		options: CallOptions = {},
	): Promise<Result<IntegrationOperation[]>> {
		return this.http.request<IntegrationOperation[]>({
			method: "GET",
			path: "/integrations/operations",
			query: { environment: params.environment, limit: params.limit },
			workspaceId: options.workspaceId,
		});
	}

	/** One sale, with the service its invoice would describe. */
	get(id: string, options: CallOptions = {}): Promise<Result<IntegrationOperationDetail>> {
		return this.http.request<IntegrationOperationDetail>({
			method: "GET",
			path: `/integrations/operations/${encodeURIComponent(id)}`,
			workspaceId: options.workspaceId,
		});
	}

	/** Mark a sale as one that needs no invoice. */
	ignore(
		id: string,
		params: IntegrationOperationIgnoreParams,
		options: CallOptions = {},
	): Promise<Result<IntegrationOperation>> {
		return this.http.request<IntegrationOperation>({
			method: "POST",
			path: `/integrations/operations/${encodeURIComponent(id)}/ignore`,
			body: params,
			workspaceId: options.workspaceId,
		});
	}

	/** Complete the data of a sale (customer, service) and issue its invoice. */
	resolve(
		id: string,
		params: IntegrationOperationResolveParams,
		options: CallOptions = {},
	): Promise<Result<IntegrationOperationResolved>> {
		return this.http.request<IntegrationOperationResolved>({
			method: "POST",
			path: `/integrations/operations/${encodeURIComponent(id)}/resolve`,
			body: params,
			workspaceId: options.workspaceId,
		});
	}

	/** Fill in the customer of an operation waiting for it. */
	completeCustomer(
		id: string,
		params: IntegrationCompleteCustomerParams,
		options: CallOptions = {},
	): Promise<Result<IntegrationOperation>> {
		return this.http.request<IntegrationOperation>({
			method: "PATCH",
			path: `/integrations/operations/${encodeURIComponent(id)}/customer`,
			body: params,
			workspaceId: options.workspaceId,
		});
	}

	/** Try to issue the invoice of an operation again. */
	retry(id: string, options: CallOptions = {}): Promise<Result<IntegrationOperationRetry>> {
		return this.http.request<IntegrationOperationRetry>({
			method: "POST",
			path: `/integrations/operations/${encodeURIComponent(id)}/retry`,
			workspaceId: options.workspaceId,
		});
	}
}

export class IntegrationsResource {
	readonly connections: ConnectionsResource;
	readonly operations: OperationsResource;

	constructor(private readonly http: HttpTransport) {
		this.connections = new ConnectionsResource(http);
		this.operations = new OperationsResource(http);
	}

	/** The payment platforms Corvo can connect to. */
	listProviders(options: CallOptions = {}): Promise<Result<IntegrationProvider[]>> {
		return this.http.request<IntegrationProvider[]>({
			method: "GET",
			path: "/integrations/providers",
			workspaceId: options.workspaceId,
		});
	}
}
