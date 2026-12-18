# Feezo store screenshots

Tagline everywhere: **School accounts, simplified** (not “Unified Control”).
Do not lead with splash or sign-in — move those to the end or drop them.

## Upload order + captions (both stores)

| # | Caption | Suggested frame | Notes |
|---|---------|-----------------|-------|
| 1 | Collect School Fees in One App | Dashboard | Keep existing Play caption if it already fits |
| 2 | See Overdue Fees at a Glance | Student directory with overdue badges | Maps from current `02-students` |
| 3 | Follow Up by Call or WhatsApp | Student row / follow-up actions | **Capture if missing** |
| 4 | Installment-wise Fee Schedules | Fee schedule / dues | Maps from `01-fees` or `04-pending` |
| 5 | Digital Receipts with Your School Logo | Receipt preview | Maps from `03-payments` |
| 6 | Track Income, Expenses and Balances | Finance overview | Maps from `05-finances` |
| 7 | Parents: Check Dues and Pay Fees in the App | Parent family fees (logged in) | **New — required** |
| 8 | Staff Roles and Workspace Login | Staff / roles | **Capture if missing** |

Current folders still ship `01-fees` … `05-finances`. Prefer uploading from [`upload-order/`](./upload-order/) (slot-named copies of existing frames). Capture the missing slots listed in [`upload-order/MISSING.txt`](./upload-order/MISSING.txt) before a full 8-shot listing.

## Android (working)

| Folder | Size | Notes |
|--------|------|-------|
| `android/` | **1080 × 1920** | Google Play 9:16 |
| Feature graphic | **1024 × 500** | Upload in Play Console — **not in repo yet** |

## iOS — use the matching App Store Connect slot

| App Store Connect slot | Folder | Exact size |
|------------------------|--------|------------|
| **iPhone with Face ID (large display)** | `ios/` or `ios-face-id-1242x2688/` | **1242 × 2688** |
| iPhone with Face ID (large display) alt | `ios-face-id-1284x2778/` | **1284 × 2778** |
| **iPhone with Dynamic Island (large display)** | `ios-dynamic-island-1290x2796/` | **1290 × 2796** |
| iPad | Capture separately | App lists iPad — required |

> **Important:** `1290 × 2796` is only valid for the Dynamic Island slot.  
> For **Face ID (large display)** upload files from `ios/` (**1242 × 2688**).

Prefer **PNG** when uploading to App Store Connect.

## Files currently in each phone folder

- `01-fees`
- `02-students`
- `03-payments`
- `04-pending`
- `05-finances`

## Paste-ready listing copy

- [STORE_LISTING_PLAY.md](./STORE_LISTING_PLAY.md)
- [STORE_LISTING_APP_STORE.md](./STORE_LISTING_APP_STORE.md)
- [STORE_DATA_SAFETY.md](./STORE_DATA_SAFETY.md)
- [ASO_QA_CHECKLIST.md](./ASO_QA_CHECKLIST.md)
