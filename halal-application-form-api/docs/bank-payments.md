# Bank payments: ACLEDA KHQR and ABA PayWay

Applicants pay Halal fees by choosing a bank and scanning its KHQR. Both banks run
through the same code.

## Flow

```
Applicant agrees to the terms, submits            request -> AWAITING_PAYMENT
Applicant app  -> POST /v1/requests/:id/payments  { bank, locale }
API            -> ACLEDA openSessionV2            (ACLEDA only)
Browser        -> ACLEDA: posts a form that opens the bank's page
                  ABA: AbaPayway.checkout() opens ABA's own window over our page
Applicant pays
Bank server    -> POST /v1/payments/<bank>/callback     a hint only
Browser        -> /<locale>/payments/<payment id>       asks our API for the result
API            -> ACLEDA getTxnStatus / ABA check-transaction-2
                  paid -> payment PAID -> request moves on, once
```

Only the last step marks anything paid. Callbacks, return addresses and the browser
are never trusted. `reconcileBankPayments` (every minute) does the same check for
payments whose callback was lost.

## The six payment types

The API works out which fee is due from the request, so the client sends neither the
type nor the amount. Amounts are the fee constants in `src/utils/constants.ts`.

| `request_type` | `fee` | When it is due | Then the request goes to |
|---|---|---|---|
| New or renewal | `APPLICATION` | On submission | Review |
| New or renewal | `RE_AUDIT` | The Halal Expert presses Re-Audit | The same expert |
| New or renewal | `CERTIFICATE` | The Halal Expert approves | Certificate sign-off |

The first audit is free.

## Payment states (`payments` collection, one per attempt)

```
PENDING -> PAID       the bank confirmed our number, amount and currency
        -> FAILED     the bank refused, couldn't open it, or its answer doesn't match
        -> EXPIRED    the time ran out
        -> CANCELLED  replaced by another attempt
```

- One `PENDING` attempt per request and fee (unique index).
- `EXPIRED`, `CANCELLED` and `FAILED` attempts are still checked for 15 minutes after
  they expire, and become `PAID` if the bank says so.
- `applied_at`: when the payment moved the request on.
- `review_reason`: money a person must look at. Admins get a notification.
  - `MISMATCH`: amount, currency or number differs from ours. Never counted as paid.
  - `NOT_DUE`: really paid, but no fee was due, e.g. paid with both banks. Refund it.

## Receipts

A payment that moved its request on gets a Public Service Fee Note, numbered
`HAL-RCP-<year>-0001` and up (`utils/payments/receipt.ts`). What it says is saved on the
payment and never changes. Payments held for review have none.

## Endpoints

| Endpoint | Who |
|---|---|
| `GET /v1/payments/:id/receipt`, `GET /v1/requests/:id/receipts` | Applicant: their receipts |
| `GET /v1/payments/config` | Applicant: which banks are available |
| `POST /v1/requests/:id/payments` | Applicant: start or reopen a payment |
| `GET /v1/payments/:id/status` | Applicant: result, checked with the bank |
| `POST /v1/payments/acleda/callback` | ACLEDA |
| `POST /v1/payments/aba/callback` | ABA |
| `GET /v1/admin/payments` | Admin. Filters: `status bank fee request_type request review=1 from to page limit` |

Compare `bank_reference` with the banks' portals: it is ACLEDA's `coreRefNum` and
ABA's `apv`.

## Which banks are offered

`PAYMENT_BANKS` lists the banks applicants can choose, first one on top. Default:
`ABA` only. Set `PAYMENT_BANKS=ABA,ACLEDA` to show ACLEDA as well. A bank that is left
out is hidden and the API refuses to start a payment with it; payments already made
with it are still checked.

## Setup

Environment variables are described in `.env.example`. Going to production changes
only those.

- `PAYMENT_RETURN_BASE_URL` must be the applicant app's public HTTPS address. On
  localhost payments still work through status checks, but callbacks can't arrive.
- ACLEDA: give them the callback address and the API server's outbound IP.
- ABA: whitelist the applicant app's domain and the API server's IP in PayWay.

## Troubleshooting

| Symptom | Look at |
|---|---|
| A bank shows as not available | One of its credentials is empty; restart the API after changing `.env` |
| "The bank is not available right now" | API log, `[payments]`. ACLEDA: IP not whitelisted, or a wrong secret key |
| ABA says "wrong domain" | Domain or IP not whitelisted in PayWay |
| ABA says "Payment currency is not allowed" | KHR isn't enabled on the PayWay profile; ask ABA |
| ABA's window shows JSON text | `payment_gate` must be `0` |
| ABA says "wrong hash" | `ABA_API_KEY`, or the field order in `src/utils/payments/aba.ts` |
| Paid but still waiting | `GET /v1/admin/payments?request=<number>`; reconcile runs every minute |

## UAT checklist

For ACLEDA and for ABA:

- [ ] Pay by KHQR in KHR; the result page shows Paid and the request moves on
- [ ] The callback arrives (`raw_callback` is saved on the payment)
- [ ] Close the bank's page without paying, then pay again
- [ ] Let the QR expire, then pay again
- [ ] Close the browser right after paying; the request still moves on within a minute or two
- [ ] Block the callback; same result
- [ ] Start with one bank, switch to the other, pay once
- [ ] Each of the six payment types
- [ ] The amount and reference match the bank's merchant portal
- [ ] USD, only if the ministry decides to charge in it

## Open questions

ACLEDA:

1. Is KHR enabled for our merchant? All Halal fees are in Riel; the samples are in USD.
2. `purchaseDate`: the table says a number, the sample sends `"08-08-2025"`. We send
   `DD-MM-YYYY` as in the sample. Is it day-month or month-day?
3. Is `purchaseDesc` limited to 16 characters? The table says both 256 and 16. We send 9.
4. The hash length is given as 88, but uppercase hex HMAC-SHA512 is 128 characters. We
   send 128, as in the sample.
5. What does `getTxnStatus` return for a payment that is unpaid, cancelled or expired?
   Until we know, anything but full success stays pending until it expires.
6. Can an open session be cancelled? Can callbacks be signed, or come from fixed IPs?
7. `transactionID` equals the invoice number in one sample and differs from `txid` in
   another. We use one number for all three.
8. Production addresses and credentials.

ABA:

1. KHR was enabled on the sandbox profile on 2026-12-21. The production profile needs it
   too; without it a purchase fails with code 12, "Payment currency is not allowed."
2. `payment_amount` and `payment_currency` are what left the payer's account, e.g. 37.50
   USD for a 150,000 KHR fee. When that currency isn't the fee's, `transaction-detail`
   gives `original_amount` and `original_currency`, which are compared with the fee.
