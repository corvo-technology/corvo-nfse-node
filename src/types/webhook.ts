import type {
	CreateWebhookConfig,
	WebhookDelivery as WebhookDeliverySchema,
	WebhookEvent as WebhookEventSchema,
	WebhookEventType,
	Webhook as WebhookSchema,
	WebhookStats,
	WebhookTestResult as WebhookTestResultSchema,
	WebhookWithSecret as WebhookWithSecretSchema,
} from "./openapi";

/** The 42 event types of the contract. */
export const WEBHOOK_EVENTS = [
	"nfse.invoice.authorized",
	"nfse.invoice.rejected",
	"nfse.invoice.failed",
	"nfse.invoice.reconciliation_required",
	"nfse.invoice.manual_review",
	"nfse.invoice.documents_ready",
	"nfse.invoice.email_sent",
	"nfse.invoice.email_failed",
	"nfse.invoice.fiscal_discrepancy",
	"nfse.invoice.cancelled",
	"nfse.invoice.cancellation_rejected",
	"nfse.invoice.taker_rejected",
	"nfe.document.authorized",
	"nfe.document.rejected",
	"nfe.document.denied",
	"nfe.document.failed",
	"nfe.document.reconciliation_required",
	"nfe.document.manual_review",
	"nfe.document.documents_ready",
	"nfe.document.email_sent",
	"nfe.document.email_failed",
	"nfe.document.cancelled",
	"nfe.document.cancellation_rejected",
	"nfe.document.corrected",
	"nfe.inutilization.completed",
	"nfe.inutilization.rejected",
	"nfce.document.authorized",
	"nfce.document.rejected",
	"nfce.document.denied",
	"nfce.document.failed",
	"nfce.document.reconciliation_required",
	"nfce.document.manual_review",
	"nfce.document.documents_ready",
	"nfce.document.email_sent",
	"nfce.document.email_failed",
	"nfce.document.cancelled",
	"nfce.document.cancellation_rejected",
	"nfce.inutilization.completed",
	"nfce.inutilization.rejected",
	"nfce.contingency.deadline_near",
	"nfe.contingency.entered",
	"nfe.contingency.exited",
] as const satisfies readonly WebhookEventType[];

/** Events you can subscribe to. `webhook.test` is only sent by `webhooks.test()` and cannot be subscribed. */
export type WebhookEvent = WebhookEventType;

/**
 * `environment` is `test` or `live`: a webhook created with an API key is tied to that key's
 * environment and only receives its events (`null` for older ones).
 */
export type Webhook = WebhookSchema;
export type WebhookWithSecret = WebhookWithSecretSchema;
export type WebhookCreateParams = CreateWebhookConfig;
/**
 * The JSON body Corvo posts to your endpoint. `workspaceId` is the workspace where the event
 * happened (absent only on events stored before contract 0.7.0).
 */
export type WebhookEventPayload = WebhookEventSchema;

/** `workspaceId` is only set on a delivery for an event of a workspace that uses your plan. */
export type WebhookDelivery = Omit<WebhookDeliverySchema, "payload"> & {
	payload?: WebhookEventPayload & Record<string, unknown>;
};
export type WebhookDeliveryStats = WebhookStats;
export type WebhookTestResult = WebhookTestResultSchema;

export interface WebhookListParams {
	limit?: number;
	cursor?: string;
}

export interface WebhookDeliveryListParams {
	hours?: number;
	environment?: "test" | "live";
	/** Only deliveries about this invoice (`invoice_id`). */
	invoiceId?: string;
	/** Only deliveries about this NF-e (`document_id`). */
	documentId?: string;
	/** Only this event (`event_type`). */
	eventType?: WebhookEvent | (string & {});
	status?: WebhookDeliverySchema["status"];
	limit?: number;
	cursor?: string;
}
