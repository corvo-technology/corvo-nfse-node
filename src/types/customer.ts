import type {
	CnpjProfile as CnpjProfileSchema,
	SavedCustomer,
	SavedForeignCustomer,
	UpdateCustomer,
} from "./openapi";

/** A customer abroad has `taxId: null` and `foreign`; address it by `id`. */
export type Customer = SavedCustomer;
export type CustomerForeignData = SavedForeignCustomer;
export type CustomerUpdateParams = UpdateCustomer;
export type CnpjProfile = CnpjProfileSchema;

export interface CustomerSearchParams {
	/** Part of the name or e-mail, or the start of the CPF/CNPJ (punctuation is ignored) or NIF. Up to 100 characters. */
	search?: string;
	limit?: number;
	/** Opaque: the offset of the next page. Pass it back untouched. */
	cursor?: string;
}
