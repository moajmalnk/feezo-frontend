# Data safety / App Privacy (align both stores)

Feezo has parent, office and staff logins. Do **not** declare “No data collected.”

## Data collected (typical)

| Data type | Collected | Purpose | Linked to user | Shared |
|-----------|-----------|---------|----------------|--------|
| Name | Yes | Account / student / staff profiles | Yes | No (not sold) |
| Email | Yes | Login, support, school admin | Yes | No |
| Phone number | Yes | Parent login, follow-up, support | Yes | No |
| Fee / payment records | Yes | Fee collection, receipts, dues, reporting | Yes | Shared with payment processor (Cashfree) as needed to complete checkout |
| Photos / school branding assets | Yes (optional) | Logos, seals, signatures on receipts | May be linked to school account | No |
| Approximate location (IP) | May be processed by hosting / analytics | Security, approximate region | Not precise GPS | Per provider |

## Encryption

- Data encrypted **in transit** (HTTPS / TLS): **Yes**

## Account deletion

- URL: https://www.feezo.app/data-deletion
- Also linked from Privacy Policy

## Location

- App does **not** use device GPS / “Shares Location”
- Re-answer Play content rating: does not share the user’s location
- Confirm wrapper AndroidManifest / Info.plist has no unused location permissions (native wrapper is outside this monorepo)

## Payment note

- Parent online pay uses Cashfree (INR). UPI checkout is **India-only**.
