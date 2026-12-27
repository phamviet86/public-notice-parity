# Benchmark

This file is written by `npm run bench`. Do not edit it by hand.

**Read this first.** The same author wrote the tool, the notices and the errors planted in them. Real notices are messier, so expect more misses and more false alarms than the numbers below. No real notice was used.

- **Caught:** the changed fact appears in a row marked as a mismatch, and the changed version is among those named.
- **False alarm:** a mismatch row, or a weekday warning, that is not about the planted error.
- **Digits only:** what a check that just compares groups of digits would do with the same clean notices.

## Hand-written notices

Realistic notices with invented organisations, each in three or four languages. Held-out notices were written after the reader was last changed because of a case, and the reader has not been changed because of them.

| Set | Notices | Errors caught | False alarms, of all fact rows | Clean notices wrongly flagged | The same with digits only |
|---|---|---|---|---|---|
| Development | 20 | 9 of 9 | 0 of 224 (0.0%) | 0 of 11 | 10 of 11 |
| **Held out** | 8 | 4 of 4 | 6 of 93 (6.5%) | 1 of 4 | 4 of 4 |

How the development set came about: the first 16 notices were written before the reader was tuned. On its first run it caught 8 of 8 planted errors and raised 16 false alarms in 178 rows. Eight of those 16 notices were kept apart; after tuning on the rest and on 4 new ones, they still gave 7 false alarms in 94 rows. They were then opened, used for tuning, and replaced by the 8 held-out notices above.

### Every false alarm and miss

- `asylum-advice` (held-out): weekday: en Thursday, fr jeudi, ar none; number: en none, fr deux, ar none
- `winter-shelter` (held-out): time: en none, es 11, zh 11点, vi 11 giờ; number: en 11, es none, zh none, vi none; time: en none, es 8 de la mañana, zh 早上8点, vi 8 giờ sáng; number: en 8, es none, zh none, vi none

### All cases

| Case | Set | Languages | Planted error | Result | False alarms |
|---|---|---|---|---|---|
| asylum-advice | held-out | en, fr, ar | time (ar) | caught | 2 |
| blood-donation | development | en, fr, es, hi | number (hi) | caught | 0 |
| bus-route-change | development | en, fr, es, hi | date (hi) | caught | 0 |
| child-vaccines | development | en, fr, hi | number (hi) | caught | 0 |
| clinic-flu-vaccine | development | en, es, fr, ar | time (fr) | caught | 0 |
| clinic-moving | development | en, ar, hi, zh | none | clean | 0 |
| community-garden | development | en, fr, hi, vi | none | clean | 0 |
| council-tax-deadline | development | en, es, fr | amount (fr) | caught | 0 |
| dental-checks | development | en, es, fr, ar | none | clean | 0 |
| evening-classes | development | en, vi, zh, es | weekday (vi) | caught | 0 |
| fire-drill | development | en, es, fr, ar | none | clean | 0 |
| food-bank-hours | development | en, es, fr | phone (es) | caught | 0 |
| heat-warning | development | en, es, zh | none | clean | 0 |
| job-fair | development | en, es, zh, vi | none | clean | 0 |
| library-story-hour | development | en, fr, ar | none | clean | 0 |
| market-stalls | held-out | en, es, fr | none | clean | 0 |
| park-concert | held-out | en, fr, zh, hi | none | clean | 0 |
| polling-station | development | en, es, fr, ar | date (fr) | caught | 0 |
| recycling-days | development | en, fr, vi | none | clean | 0 |
| rent-help | development | en, es, zh | none | clean | 0 |
| school-lunch | held-out | en, es, vi | url (vi) | caught | 0 |
| school-parents-evening | development | en, es, fr, vi | none | clean | 0 |
| summer-camp | development | en, es, vi | percent (es) | caught | 0 |
| swimming-pool | held-out | en, es, fr | none | clean | 0 |
| tenants-meeting | held-out | en, es, hi | amount (es) | caught | 0 |
| vaccination-second-dose | held-out | en, vi, ar | date (vi) | caught | 0 |
| water-shutoff | development | en, es, zh, vi | none | clean | 0 |
| winter-shelter | held-out | en, es, zh, vi | none | clean | 4 |

## Generated notices

1260 clean notices and 1260 with one planted error, each in three languages, built from structured facts by code kept apart from the reader (`bench/generate.ts`, seed 20270101). They cover number words, native digits, 12 and 24-hour times, shared ranges such as "9 to 11:30 a.m." and all-number dates, but every notice follows one template. These numbers show that the formats are read correctly. They say little about free text.

Clean notices wrongly flagged: 0 of 1260. With digits only: 1256 of 1260.

| Language | Errors caught | False alarms, of facts written |
|---|---|---|
| English | 180 of 180 (100.0%) | 0 of 5962 |
| Spanish | 180 of 180 (100.0%) | 0 of 5852 |
| French | 180 of 180 (100.0%) | 0 of 5588 |
| Chinese | 180 of 180 (100.0%) | 0 of 6072 |
| Arabic | 180 of 180 (100.0%) | 0 of 5797 |
| Vietnamese | 180 of 180 (100.0%) | 0 of 6083 |
| Hindi | 180 of 180 (100.0%) | 0 of 6226 |
| All | 1260 of 1260 (100.0%) | 0 of 41580 |

| Fact type | Errors caught | False alarms, of facts written |
|---|---|---|
| date | 140 of 140 (100.0%) | 0 of 2520 |
| weekday | 140 of 140 (100.0%) | 0 of 1260 |
| time | 140 of 140 (100.0%) | 0 of 2520 |
| phone | 140 of 140 (100.0%) | 0 of 1260 |
| amount | 140 of 140 (100.0%) | 0 of 1260 |
| percent | 140 of 140 (100.0%) | 0 of 1260 |
| number | 140 of 140 (100.0%) | 0 of 1260 |
| url | 140 of 140 (100.0%) | 0 of 1260 |
| email | 140 of 140 (100.0%) | 0 of 1260 |

Errors caught by language and fact type, of 20 each:

| Language | date | weekday | time | phone | amount | percent | number | url | email |
|---|---|---|---|---|---|---|---|---|---|
| English | 20 | 20 | 20 | 20 | 20 | 20 | 20 | 20 | 20 |
| Spanish | 20 | 20 | 20 | 20 | 20 | 20 | 20 | 20 | 20 |
| French | 20 | 20 | 20 | 20 | 20 | 20 | 20 | 20 | 20 |
| Chinese | 20 | 20 | 20 | 20 | 20 | 20 | 20 | 20 | 20 |
| Arabic | 20 | 20 | 20 | 20 | 20 | 20 | 20 | 20 | 20 |
| Vietnamese | 20 | 20 | 20 | 20 | 20 | 20 | 20 | 20 | 20 |
| Hindi | 20 | 20 | 20 | 20 | 20 | 20 | 20 | 20 | 20 |
