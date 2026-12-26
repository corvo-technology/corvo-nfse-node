import type {
	AccountantSend,
	AccountantSendResult,
	AccountantSettings,
	AccountantSettingsUpdate,
	CompanyAddress,
	CompanyBatchItem as CompanyBatchItemSchema,
	CompanyBatchResult as CompanyBatchResultSchema,
	Company as CompanySchema,
	CreateCompaniesBatch,
	CreateCompany,
	CreateServiceFavorite,
	CreateServiceTaxProfile,
	DpsSequence as DpsSequenceSchema,
	FiscalProfile as FiscalProfileSchema,
	MeiLimit as MeiLimitSchema,
	SendAccountantPackage,
	ServiceFavorite as ServiceFavoriteSchema,
	ServiceTaxProfile as ServiceTaxProfileSchema,
	SetDpsSequence,
	SetMeiManualRevenue,
	UpdateAccountantPackage,
	UpdateCompany,
	UpdateServiceTaxProfile,
	UpsertFiscalProfile,
} from "./openapi";

export type TaxRegime = CreateCompany["taxRegime"];

export type CompanyAddressInput = CompanyAddress;
export type CompanyCreateParams = CreateCompany;
export type CompanyUpdateParams = UpdateCompany;

/** Optional fields are absent from the JSON when they have no value. */
export type Company = CompanySchema;

export type AccountantSettingsResult = AccountantSettings;
export type AccountantSettingsUpdateResult = AccountantSettingsUpdate;
export type AccountantUpdateParams = UpdateAccountantPackage;
export type AccountantSendParams = SendAccountantPackage;
export type AccountantSendOutcome = AccountantSendResult;
export type AccountantSendRecord = AccountantSend;

export type DpsSequence = DpsSequenceSchema;
export type DpsSequenceSetParams = SetDpsSequence;

export type FiscalProfile = FiscalProfileSchema;
export type FiscalProfileUpsertParams = UpsertFiscalProfile;

export type ServiceTaxProfile = ServiceTaxProfileSchema;
export type ServiceTaxProfileCreateParams = CreateServiceTaxProfile;
export type ServiceTaxProfileUpdateParams = UpdateServiceTaxProfile;

export type ServiceFavorite = ServiceFavoriteSchema;
export type ServiceFavoriteCreateParams = CreateServiceFavorite;

export type CompanyProxyStatus = CompanySchema["proxyStatus"];
export type CompanyBatchItem = CompanyBatchItemSchema;
export type CompanyBatchParams = CreateCompaniesBatch;
export type CompanyBatchResult = CompanyBatchResultSchema;

export type MeiLimit = MeiLimitSchema;
export type MeiManualRevenueParams = SetMeiManualRevenue;
