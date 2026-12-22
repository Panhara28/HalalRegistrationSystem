import { Bank, BANKS } from "../../models/payment.model";
import { aba } from "./aba";
import { acleda } from "./acleda";
import { BankProvider } from "./provider";

export const providers: Record<Bank, BankProvider> = { ACLEDA: acleda, ABA: aba };

export const isBank = (value: unknown): value is Bank => BANKS.includes(value as Bank);

// The banks the applicant chooses from. One without credentials can't be used.
export const bankOptions = () => BANKS.map((code) => ({ code, ready: providers[code].ready() }));

// Fees are collected through the banks.
export const paymentGateway = (): "BANK" => "BANK";
