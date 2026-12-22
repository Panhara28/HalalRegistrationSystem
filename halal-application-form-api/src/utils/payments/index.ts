import { Bank, BANKS } from "../../models/payment.model";
import { aba } from "./aba";
import { acleda } from "./acleda";
import { BankProvider } from "./provider";

export const providers: Record<Bank, BankProvider> = { ACLEDA: acleda, ABA: aba };

export const isBank = (value: unknown): value is Bank => BANKS.includes(value as Bank);

// The banks offered to applicants, in the order of PAYMENT_BANKS (default: ABA
// only). A bank left out is hidden and can't be used to start a payment; its
// earlier payments are still checked with it.
export const enabledBanks = (): Bank[] => {
  const listed = (process.env.PAYMENT_BANKS ?? "ABA")
    .split(",")
    .map((code) => code.trim().toUpperCase())
    .filter((code, index, all): code is Bank => isBank(code) && all.indexOf(code) === index);
  return listed;
};

// The banks the applicant chooses from. One without credentials can't be used.
export const bankOptions = () =>
  enabledBanks().map((code) => ({ code, ready: providers[code].ready() }));

// Fees are collected through the banks.
export const paymentGateway = (): "BANK" => "BANK";
