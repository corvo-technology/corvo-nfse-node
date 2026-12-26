import type { Result } from "../error";
import { type HttpTransport, type Query, mapPlain } from "../transport";
import type { CallOptions, Paginated } from "../types/common";
import type {
	Webhook,
	WebhookCreateParams,
	WebhookDelivery,
	WebhookDeliveryListParams,
	WebhookDeliveryStats,
	WebhookListParams,
	WebhookTestResult,
	WebhookWithSecret,
} from "../types/webhook";

class DeliveriesResource {
	constructor(private readonly http: HttpTransport) {}

	list(
		params: WebhookDeliveryListParams = {},
		options: CallOptions = {},
	): Promise<Result<Paginated<WebhookDelivery>>> {
		return this.http.list<WebhookDelivery>(
			"/webhooks/deliveries",
			this.query(params),
			mapPlain,
			options.workspaceId,
		);
	}

	iterate(
		params: WebhookDeliveryListParams = {},
		options: CallOptions = {},
	): AsyncGenerator<WebhookDelivery, void, undefined> {
		return this.http.iterate<WebhookDelivery>(
			"/webhooks/deliveries",
			this.query(params),
			mapPlain,
			options.workspaceId,
		);
	}

	stats(
		params: { hours?: number; environment?: "test" | "live" } = {},
		options: CallOptions = {},
	): Promise<Result<WebhookDeliveryStats>> {
		return this.http.request<WebhookDeliveryStats>({
			method: "GET",
			path: "/webhooks/deliveries/stats",
			query: { hours: params.hours, environment: params.environment },
			workspaceId: options.workspaceId,
		});
	}

	retry(deliveryId: string, options: CallOptions = {}): Promise<Result<{ retried: true }>> {
		return this.http.request<{ retried: true }>({
			method: "POST",
			path: `/webhooks/deliveries/${encodeURIComponent(deliveryId)}/retry`,
			workspaceId: options.workspaceId,
		});
	}

	private query(params: WebhookDeliveryListParams): Query {
		return {
			hours: params.hours,
			environment: params.environment,
			invoice_id: params.invoiceId,
			document_id: params.documentId,
			event_type: params.eventType,
			status: params.status,
			limit: params.limit,
			cursor: params.cursor,
		};
	}
}

export class WebhooksResource {
	readonly deliveries: DeliveriesResource;

	constructor(private readonly http: HttpTransport) {
		this.deliveries = new DeliveriesResource(http);
	}

	list(
		params: WebhookListParams = {},
		options: CallOptions = {},
	): Promise<Result<Paginated<Webhook>>> {
		return this.http.list<Webhook>(
			"/webhooks",
			{ limit: params.limit, cursor: params.cursor },
			mapPlain,
			options.workspaceId,
		);
	}

	iterate(
		params: WebhookListParams = {},
		options: CallOptions = {},
	): AsyncGenerator<Webhook, void, undefined> {
		return this.http.iterate<Webhook>(
			"/webhooks",
			{ limit: params.limit, cursor: params.cursor },
			mapPlain,
			options.workspaceId,
		);
	}

	create(
		params: WebhookCreateParams,
		options: CallOptions = {},
	): Promise<Result<WebhookWithSecret>> {
		return this.http.request<WebhookWithSecret>({
			method: "POST",
			path: "/webhooks",
			body: params,
			workspaceId: options.workspaceId,
		});
	}

	remove(id: string, options: CallOptions = {}): Promise<Result<{ deleted: true }>> {
		return this.http.request<{ deleted: true }>({
			method: "DELETE",
			path: `/webhooks/${encodeURIComponent(id)}`,
			workspaceId: options.workspaceId,
		});
	}

	/** `data.sent` is `false` (with `error` and `statusCode`) when your endpoint did not accept the event. */
	test(id: string, options: CallOptions = {}): Promise<Result<WebhookTestResult>> {
		return this.http.request<WebhookTestResult>({
			method: "POST",
			path: `/webhooks/${encodeURIComponent(id)}/test`,
			workspaceId: options.workspaceId,
		});
	}
}
