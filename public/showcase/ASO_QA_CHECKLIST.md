# ASO QA checklist (17 Dec 2026)

## Confirmed product facts (done in repo)

- [x] UPI checkout is **India-only** (Cashfree INR Parent Pay) — stated in Play paste text + download FAQ
- [x] Play publisher stays **MAC ADZ** (shared account — renaming would affect other apps)
- [x] App Store publisher stays **Mabrook Abdulla**
- [x] Store support email target: **support@feezo.app** (site sales can remain info@feezo.app)
- [x] Soft in-app review prompt shipped in web/PWA after fee paid / receipt created
- [x] `/data-deletion` and `/contact` exist on feezo.app
- [x] Paste-ready listing copy in this folder (`STORE_LISTING_*.md`, `STORE_DATA_SAFETY.md`)
- [x] Screenshot upload-order pack for slots 2/4/5/6; gaps listed in `upload-order/MISSING.txt`

## Console paste (account owner — not automatable from this monorepo)

Live Play still shows BZOLE School copy, Shares Location, No data collected, and `macadzinfo@gmail.com`.
Live App Store still uses Education primary and embeds Support/Privacy/Email in the description body.

### Play

- [ ] Paste name / short / full description from STORE_LISTING_PLAY.md
- [ ] Support email → support@feezo.app
- [ ] Category Finance; financial features declaration done
- [ ] Content rating: no location sharing; permissions checked (wrapper repo if needed)
- [ ] Data safety from STORE_DATA_SAFETY.md
- [ ] Feature graphic 1024×500 uploaded
- [ ] Screenshots from `upload-order/` (+ capture MISSING.txt frames)
- [ ] Availability: IN + UAE, SA, QA, KW, OM, BH

### App Store

- [ ] Paste fields from STORE_LISTING_APP_STORE.md
- [ ] Support URL https://www.feezo.app/contact
- [ ] Categories Finance / Education
- [ ] Privacy label matches Data safety (add fee/payment records)
- [ ] Screenshots reordered; splash/login not first; iPad set present
- [ ] Availability: IN + six GCC

### Both

- [ ] Fresh What’s New published (examples in listing docs)
- [ ] In-app review prompt tested after a successful parent payment / receipt
- [ ] Reply plan for reviews; ask existing schools to install and rate
