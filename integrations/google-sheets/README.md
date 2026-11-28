# Google Sheets submission service

Destination: https://docs.google.com/spreadsheets/d/1-OSdygwUTMObMTOfxnHPzn_ePCi7zvcNBy_L7CajHqE/edit

Bound Apps Script project: https://script.google.com/home/projects/1v9xYfx3sG2eeVqMSZMetiC3tzCmc0D97TiKwzQkr8eNYzdYf1IIBx358/edit

`Sheet1` (sheet ID 0) contains Submitted at, Jersey name, Jersey number, Size, Phone number, a hidden Submission ID column (F), Sleeve (G), and Payment status (H). Phone and jersey numbers are text, preserving leading zeroes. The spreadsheet timezone is Asia/Dhaka.

`Code.gs` is installed in the bound project. The owner has authorized and deployed the Web app to execute as the owner, allowing Anyone to submit. The script always targets the fixed spreadsheet and sheet above; it exposes no player data through GET requests.

Configured deployment: `AKfycbzLZc2IYGtGJsYd8aS33lgepjJWndWy-ZKBDg7bIsMJT8-ioQYm1FpV9ynAMjRoAk0y`. Its public `/exec` URL is the default in `lib/submit-jersey.ts`, so local and hosted builds use the same endpoint. `NEXT_PUBLIC_GOOGLE_SCRIPT_URL` optionally overrides it; restart development or rebuild after an override. This is a public submission URL, not a credential. It grants no spreadsheet read access. Keep the spreadsheet itself private.

The frontend sends a simple POST and then checks a read-only, random-ID receipt. It never treats an opaque HTTP response as success. Retries within the current page reuse an in-memory random ID, and the script lock plus persisted ID check prevents duplicate rows. The service validates names, sizes, jersey and phone numbers; applies a short per-phone cooldown; and rejects the honeypot field.

Run `node --test integrations/google-sheets/*.test.mjs` to test validation, duplicate handling, leading zeroes, and receipt privacy. A live browser submission and a repeated request with the same ID have been verified against the actual Sheet. Both acknowledged one row, and phone and jersey numbers retained leading zeroes. Synthetic test rows are cleared after verification.

The player-facing Sites app is released with public URL access. Visitors receive only their own random-ID submission acknowledgement; the endpoint never returns player records.

Player details and pending receipts are never persisted in browser storage. A confirmed submission resets the form. Reloading starts a new form and a new retry context.

Form schema version 2 requires sleeve (`half`/`full`) and paymentStatus (`paid`/`unpaid`). Full sleeve is stored as `Full sleeve (+৳50)`; payment status is self-reported, not verified by a payment provider. Older forms without these fields remain compatible and leave the new cells blank. Existing rows are not backfilled with assumptions.

Resubmitting a matching Bangladesh phone number updates only G:H (Sleeve and Payment status); A:F remain untouched. Local, 880 and +880 formats share a normalized matching key. No bulk backfill runs: old rows remain blank until that player submits again. Multiple rows with the same phone produce an error instead of guessing. Unknown phones create a new row. Older forms that omit the new fields never clear already-saved choices.

The hidden `_Update receipts` tab stores random request IDs, SHA-256 request fingerprints and timestamps only, allowing durable acknowledgements and ensuring a stale retry cannot roll back a later update. It does not contain names or phone numbers. Receipt GETs are read-only. Phone matching is not OTP authentication, and payment remains self-reported.
