# REUNITE Sprint 2: test cases and results (R-29)

Two runs, both automated browser and API tests by Claude Code:

- **Local, 4 Dec 2026**: production build of `fix/audit-4-des` (commit 6602cd1), local database, payment simulator, widths 1200 px and 375 px.
- **Preview, 7 Dec 2026**: https://reunite-git-fix-audit-4-des-lorelds-projects.vercel.app (build reunite-riaef5n7k, commit 5fe0fbc) on the **live cloud database**. Only read-only checks were run there, plus one test report (RN-24113, "[UJI COBA] Midtrans Sprint 2") for the Midtrans payment. Cases that would create, close, block or refund live rows were not repeated on the preview.

The QA owner still has to confirm these by hand, ideally on a real phone. Admin pages are desktop-only by design.

| ID | Card | Steps | Expected | Local 4 Dec | Preview 7 Dec |
|---|---|---|---|---|---|
| 18-1 | R-18 | Choose Midtrans with a key the gateway refuses, press Bayar Tanda Kasih | Readable error; payment recorded as failed | Pass | Not run (would need a refused key) |
| 18-2 | R-18 | Send a notification with a wrong signature | Refused (401) | Pass | Pass (HTTP 401) |
| 18-3 | R-18 | Send a notification with a wrong amount | Refused (400), payment unchanged | Pass | Pass (HTTP 401: amount is part of the signature) |
| 18-4 | R-18 | Send "pending", then a challenged card capture | Payment unchanged | Pass | Not run on preview |
| 18-5 | R-18 | Send "settlement" twice | Paid, gift active, report queued; second one ignored | Pass | Not run on preview |
| 18-6 | R-18 | Send "expire" | Payment failed | Pass | Not run on preview |
| 18-7 | R-18 | Return from the checkout while unpaid | "Menunggu pembayaran" banner | Pass | Not run on preview |
| 18-8 | R-18 | Reject a report whose refund the gateway cannot do | Reporter told it needs a manual transfer | Pass (failed before commit 5f5a959) | Not run on preview |
| 18-9 | R-18 | Pay a real sandbox transaction on Midtrans | Notification arrives, report queued | **Not run: needs sandbox key and a public URL** | **Partly**: sandbox BCA VA payment on RN-24113 settled at Midtrans; Midtrans's own notification not yet received (preview is behind Vercel login, no notification URL set); replaying its status payload was refused, see note |
| 19-1 | R-19 | Family marks a published case resolved | Status resolved | Pass | Not run on preview |
| 19-2 | R-19 | Family withdraws a published case | Status archived | Pass | Not run on preview |
| 19-3 | R-19 | After 19-1 and 19-2, query the public API | Person not returned | Pass | Pass (anon API returns no closed or unpublished case) |
| 19-4 | R-19 | Open the old public photo address | No longer loads | Pass | Not run on preview |
| 19-5 | R-19 | Open the case page and search the directory | Closed notice, no name, not listed | Pass | Pass at 1200 and 375 (RN-24108, name hidden) |
| 20-1 | R-20 | Finder sends a tip; open Klaim before the family confirms | No claim shown | Pass | Not run on preview |
| 20-2 | R-20 | Family closes the case and picks the finder | Finder sees a claim banner in Laporan Saya | Pass | Not run on preview |
| 20-3 | R-20 | Finder submits bank details | Claim submitted | Pass | Not run on preview |
| 20-4 | R-20 | Admin marks it transferred | Claim paid; finder sees it | Pass | Pass for access only (normal account gets 404 on /admin/pencairan) |
| 20-5 | R-20 | Read the message the family gets after closing | Does not claim the finder was notified | Pass (failed before commit 6602cd1) | Not run on preview |
| 21-1 | R-21 | Visitor flags a published case | Appears on the anti-hoax page | Pass | Not run on preview |
| 21-2 | R-21 | Admin takes it down and blocks the reporter | Report rejected as hoax | Pass | Not run on preview |
| 21-3 | R-21 | Blocked account files again | Refused | Pass | Not run on preview |
| 21-4 | R-21 | Another account files with the blocked number | Refused | Pass | Not run on preview |
| 21-5 | R-21 | Send a tip with the blocked number as contact | Refused | Pass | Not run on preview |
| 21-6 | R-21 | Admin unblocks the number | Removed from the list | Pass | Not run on preview |
| 21-7 | R-21 | Normal account opens the anti-hoax page | Not shown | Pass | Pass (normal account gets 404 on /admin/anti-hoax) |
| 22-1 | R-22 | Admin rejects a report with a paid gift | Whole payment refunded | Pass | Not run on preview |
| 22-2 | R-22 | Reporter opens Laporan Saya | Sees the refund amount and the reason | Pass | Not run on preview |
| 22-3 | R-22 | Withdraw a report with a paid gift | Gift refunded, commission kept | Pass | Not run on preview |
| 22-4 | R-22 | Pay on a checkout that was skipped | Refunded in full | Pass | Not run on preview |
| 23-1 | R-23 | Tap the map in the report form | Pin placed and saved | Pass | Not run on preview |
| 23-2 | R-23 | Open the published case at both widths | Map shows the exact pin | Pass | Pass at 1200 and 375 (map shown, no sideways scroll) |
| 23-3 | R-23 | Open the location step at 375 px | No sideways scroll | Pass | Not run on preview |
| 24-1 | R-24 | File a found report with blur on | Blurred copy and private original stored | Pass | Not run on preview |
| 24-2 | R-24 | Open the public file and the original's address | Only the blurred copy is public | Pass | Pass (RN-24109 public photo is the blurred copy) |
| 24-3 | R-24 | Press Lihat foto asli on the case page | Original opens through a temporary link | Pass | Not run on preview |
| 25-1 | R-25 | Open the guide at both widths | No sideways scroll | Pass | Pass at 1200 and 375 |
| 25-2 | R-25 | Check the emergency numbers | 110, 112, 113, 115, 119, 129 are tappable | Pass | Pass at 1200 and 375 |
| 25-3 | R-25 | Read the content | First-day steps and scam warning present | Pass | Pass (content unchanged since 4 Dec) |
| 33-1 | #33 | Missing report with a 12-megapixel photo and a 3 MB PDF | Upload under 4.5 MB | Pass (4.05 MB) | Not run on preview |
| 33-2 | #33 | Blurred found report with the same files | Upload under 4.5 MB | Pass (4.05 MB) | Not run on preview |
| P-1 | R-11/R-12 | Read contact phone, ID card path, private photo path, gift amount and reporter account with the public key | All refused, public columns still readable | — | Pass (`scripts/check-anon-privacy.mjs` against the cloud) |
| P-2 | DoD | Open Laporan Saya, Klaim, Kotak Masuk and Panduan at 375 px | No sideways scroll | Pass | Pass |
| P-3 | all | Watch the browser console during every preview check | No uncaught errors | Pass | Pass |

## Notes for QA
- R-24: the blurred copy is made in the reporter's browser, then stored on the server. If the
  card means the server itself must produce the blur, it does not.
- R-24: anyone can open the original without signing in. This is how the card was built.
- R-20: nothing notifies the finder. The family has to tell them.
- R-18: no admin screen lists refunds that must be transferred by hand.
- R-28 (Figma screens) and R-30 (UAT bookings) have nothing to test here.
- R-18 (7 Dec): the signature in Midtrans's Get Status response for RN-24113 does not match SHA512(order_id + status_code + gross_amount + server key) with our key, so the webhook refused it. Whether real Midtrans notifications pass our check is still unproven. It needs a notification URL Midtrans can reach (the preview is behind Vercel login), then one more sandbox payment.
- R-18: the commission is still added on top of the gift (Rp100.000 gift + Rp10.000 = Rp110.000 charged). The decision on 5 Dec was that it comes out of the gift.
