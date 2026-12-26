import type {
	CalculateItem,
	CalculateRecipient,
	CancelNfe,
	ConfirmDpsNumbering,
	DpsNumberingCheck as DpsNumberingCheckSchema,
	IgnoreOperation,
	IntegrationOperationDetail as IntegrationOperationDetailSchema,
	IntegrationOperationResolved as IntegrationOperationResolvedSchema,
	InvoiceSummary as InvoiceSummarySchema,
	NfceCard,
	NfceInvoiceRequest,
	NfceOfflineAccepted as NfceOfflineAcceptedSchema,
	NfcePayment,
	NfceRecipient,
	NfeAccepted as NfeAcceptedSchema,
	NfeAddress,
	NfeEvent as NfeEventSchema,
	NfeIntermediary as NfeIntermediarySchema,
	NfeInutilization as NfeInutilizationSchema,
	NfeInvoiceRequest,
	NfeItem,
	NfeItemTax,
	NfeMarketplace as NfeMarketplaceSchema,
	NfeNumberGap as NfeNumberGapSchema,
	NfePayment,
	NfeReadiness,
	NfeRecipient,
	Nfe as NfeSchema,
	NfeSettings as NfeSettingsSchema,
	NfeTimelineEntry as NfeTimelineEntrySchema,
	NfeValidation as NfeValidationSchema,
	ProductCalculateRequest,
	ProductCalculation as ProductCalculationSchema,
	ResolveOperation,
	SaveNfeMarketplace,
	UpdateCompanyNfeSettings,
} from "./openapi";

/** An NF-e (model 55) or NFC-e (model 65); tell them apart by `type`. */
export type Nfe = NfeSchema;
/** Body of `invoices.create` for an NF-e (`type: "nfe"`). */
export type NfeCreateParams = NfeInvoiceRequest;
/** Body of `invoices.create` for an NFC-e (`type: "nfce"`). */
export type NfceCreateParams = NfceInvoiceRequest;
/** Body of `invoices.validate`: the same as the issue body, NF-e or NFC-e. */
export type NfeValidateParams = NfeInvoiceRequest | NfceInvoiceRequest;
/** Body of `invoices.resubmit`: the issue body of a rejected NF-e. */
export type NfeResubmitParams = NfeInvoiceRequest;
/** Body of `invoices.calculate` for products (`type` `nfe` or `nfce`). */
export type ProductCalculateParams = ProductCalculateRequest;
/** Answer of `invoices.calculate` for products: per-item `icmsSn` and approximate taxes, plus totals. */
export type ProductCalculation = ProductCalculationSchema;
export type NfeCalculateItem = CalculateItem;
export type NfeCalculateRecipient = CalculateRecipient;

export type NfeItemInput = NfeItem;
export type NfeItemTaxInput = NfeItemTax;
export type NfeRecipientInput = NfeRecipient;
export type NfeAddressInput = NfeAddress;
export type NfePaymentInput = NfePayment;
export type NfceRecipientInput = NfceRecipient;
export type NfcePaymentInput = NfcePayment;
export type NfceCardInput = NfceCard;

/** Answer of an NF-e or NFC-e issue (`200` replayed or `202` queued). */
export type NfeAccepted = NfeAcceptedSchema;
/** Answer of an NFC-e issued off-line (`201`). */
export type NfceOfflineAccepted = NfceOfflineAcceptedSchema;
export type NfeValidation = NfeValidationSchema;
export type NfeTimelineEntry = NfeTimelineEntrySchema;
/** Cancellation or correction letter (CC-e) of an NF-e. */
export type NfeEvent = NfeEventSchema;
export type NfeInutilization = NfeInutilizationSchema;
export type NfeNumberGap = NfeNumberGapSchema;
export type NfeSettings = NfeSettingsSchema;
export type NfeSettingsUpdateParams = UpdateCompanyNfeSettings;
export type NfeReadinessInfo = NfeReadiness;
export type InvoiceSummary = InvoiceSummarySchema;

/** Justification of 15 to 255 characters. */
export type NfeCancelParams = CancelNfe;

/** Letter of correction (CC-e) of an authorized NF-e: 15 to 1000 characters. */
export interface NfeCorrectionParams {
	correction: string;
}

/** `nfe` is model 55, `nfce` is model 65. */
export type NfeDocumentType = "nfe" | "nfce";

export interface NfeInutilizeParams {
	type: NfeDocumentType;
	companyId: string;
	series: number;
	/** First number of the range (1 to 999999999). */
	start: number;
	/** Last number of the range, at most 1000 numbers after `start`. */
	end: number;
	/** 15 to 255 characters. */
	justification: string;
}

export interface NfeInutilizationListParams {
	type: NfeDocumentType;
	companyId?: string;
	status?: NfeInutilization["status"];
	limit?: number;
	cursor?: string;
}

export interface NfeNumberGapsParams {
	type: NfeDocumentType;
	companyId?: string;
}

export type DpsNumberingCheck = DpsNumberingCheckSchema;
export type DpsConfirmParams = ConfirmDpsNumbering;

export type IntegrationOperationDetail = IntegrationOperationDetailSchema;
export type IntegrationOperationResolved = IntegrationOperationResolvedSchema;
export type IntegrationOperationIgnoreParams = IgnoreOperation;
export type IntegrationOperationResolveParams = ResolveOperation;

/** Marketplace of a sale made on a third-party platform (`intermediary` of the NF-e). */
export type NfeIntermediaryInput = NfeIntermediarySchema;
export type NfeMarketplace = NfeMarketplaceSchema;
export type NfeMarketplaceSaveParams = SaveNfeMarketplace;
