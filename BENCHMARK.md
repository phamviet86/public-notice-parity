# Benchmark

This file is written by `npm run bench`. Do not edit it by hand.

**Read this first.** The same author wrote the tool, all notices except the independent pairs, and the errors planted in them. Real notices are messier, so expect more misses and more false alarms than the numbers below. No real notice was used.

- **Caught:** the changed fact is in a row marked as a mismatch. With three or more versions the changed one must also be named as the odd one out.
- **Sent to review:** the changed fact is only marked as unclear. This does not count as caught, and the command still exits 0 without `--strict`.
- **Missed:** nothing points at the changed fact, or the changed version is not named.
- **False alarm:** a mismatch row, or a weekday warning, that is not about the planted error. Notices without an error (clean) and with one (changed) are counted apart.
- **Digits only:** what a check that just compares groups of digits would do with the same clean notices.

## Hand-written notices

Notices with invented organisations.

| Set | Notices | Errors caught | Sent to review | Missed | Clean notices wrongly flagged | False alarms, of fact rows on clean notices | The same on changed notices | Clean notices flagged by digits only |
|---|---|---|---|---|---|---|---|---|
| Development | 29 | 13 of 13 | 0 | 0 | 0 of 16 | 0 of 182 | 2 of 138 | 14 of 16 |
| Independent, no longer unseen | 42 | 26 of 29 | 2 | 1 | 0 of 13 | 0 of 19 | 0 of 43 | 4 of 13 |
| **Held out** | 12 | 6 of 6 | 0 | 0 | 0 of 6 | 0 of 45 | 0 of 43 | 4 of 6 |

- **Held out:** 12 notices in varied styles (text message, door sign, minutes, timetable and so on), written after the independent review and before the changes it led to. The reader has not been changed because of them. Their author knew what the review had found, and some of them contain the same kinds of text. Before those changes the tool caught 5 of 6, flagged 2 of 6 clean notices, and gave 4 false alarms in 44 rows on clean notices and 2 in 44 on changed ones.
- **Change to the held-out set:** one of the first 12, `text-message-dentist`, showed two false alarms. It was opened, the reader was fixed because of it, and it now counts as development. `voicemail-script-surgery` was written in its place before that fix, and had no false alarm before or after it. The earlier figures in the line above are for the first 12.
- **Independent:** 42 short pairs that a reviewer wrote for this project before looking at the code. On first contact the tool caught 26 of 29 and wrongly flagged 2 of 13 clean pairs. It has since been changed because of them, so the numbers in the table no longer show how it does on unseen text.
- **Second independent set, 21 pairs, not included in the repository:** the same review was repeated with new pairs after the first round of fixes. The tool caught 14 of 14 errors and flagged 0 of 7 clean pairs. The reviewer reported this result; `npm run bench` does not reproduce it.
- **Development:** 29 notices used for tuning. The first 16 were written before any tuning. On its first run the tool caught 8 of 8 planted errors in them and raised 16 false alarms in 178 rows. Two earlier held-out sets of 8 were later opened and moved here; they had given 7 false alarms in 94 rows and 6 in 93. So was one notice of the present set, see above.

### Every false alarm and miss

- `asylum-advice` (development): weekday: en Thursday, fr jeudi, ar none; number: en none, fr deux, ar none
- `independent-12` (independent): missed: the planted time (hi)
- `independent-27` (independent): only sent to review: the planted date (zh)
- `independent-37` (independent): only sent to review: the planted amount (es)

### All cases

| Case | Set | Languages | Planted error | Result | False alarms |
|---|---|---|---|---|---|
| asylum-advice | development | en, fr, ar | time (ar) | caught | 2 |
| blood-donation | development | en, fr, es, hi | number (hi) | caught | 0 |
| bus-route-change | development | en, fr, es, hi | date (hi) | caught | 0 |
| child-vaccines | development | en, fr, hi | number (hi) | caught | 0 |
| clinic-flu-vaccine | development | en, es, fr, ar | time (fr) | caught | 0 |
| clinic-moving | development | en, ar, hi, zh | none | clean | 0 |
| community-garden | development | en, fr, hi, vi | none | clean | 0 |
| council-tax-deadline | development | en, es, fr | amount (fr) | caught | 0 |
| dental-checks | development | en, es, fr, ar | none | clean | 0 |
| door-sign-pharmacy | held-out | en, es, fr | time (es) | caught | 0 |
| email-volunteers | held-out | en, zh, hi | date (zh) | caught | 0 |
| evening-classes | development | en, vi, zh, es | weekday (vi) | caught | 0 |
| faq-library-cards | held-out | en, fr, hi | number (hi) | caught | 0 |
| fire-drill | development | en, es, fr, ar | none | clean | 0 |
| food-bank-hours | development | en, es, fr | phone (es) | caught | 0 |
| form-instructions | held-out | en, es, fr, vi | email (vi) | caught | 0 |
| frost-alert | held-out | en, fr, zh | number (zh) | caught | 0 |
| heat-warning | development | en, es, zh | none | clean | 0 |
| job-fair | development | en, es, zh, vi | none | clean | 0 |
| letter-nursery-fees | held-out | en, zh, ar | amount (zh) | caught | 0 |
| library-story-hour | development | en, fr, ar | none | clean | 0 |
| lift-repair | held-out | en, ar, zh | none | clean | 0 |
| market-stalls | development | en, es, fr | none | clean | 0 |
| minutes-allotments | held-out | en, hi, vi | none | clean | 0 |
| park-concert | development | en, fr, zh, hi | none | clean | 0 |
| polling-station | development | en, es, fr, ar | date (fr) | caught | 0 |
| poster-winter-sale | held-out | en, es, fr | none | clean | 0 |
| recycling-days | development | en, fr, vi | none | clean | 0 |
| rent-help | development | en, es, zh | none | clean | 0 |
| school-lunch | development | en, es, vi | url (vi) | caught | 0 |
| school-parents-evening | development | en, es, fr, vi | none | clean | 0 |
| social-post-bikes | held-out | en, es, vi | none | clean | 0 |
| summer-camp | development | en, es, vi | percent (es) | caught | 0 |
| swimming-pool | development | en, es, fr | none | clean | 0 |
| tenants-meeting | development | en, es, hi | amount (es) | caught | 0 |
| text-message-dentist | development | en, es, fr | none | clean | 0 |
| timetable-ferry | held-out | en, es, ar | none | clean | 0 |
| vaccination-second-dose | development | en, vi, ar | date (vi) | caught | 0 |
| voicemail-script-surgery | held-out | en, fr, ar | none | clean | 0 |
| water-shutoff | development | en, es, zh, vi | none | clean | 0 |
| winter-shelter | development | en, es, zh, vi | none | clean | 0 |
| independent-01 | independent | en, es | time (es) | caught | 0 |
| independent-02 | independent | en, fr | none | clean | 0 |
| independent-03 | independent | en, zh | time (zh) | caught | 0 |
| independent-04 | independent | en, ar | none | clean | 0 |
| independent-05 | independent | en, vi | time (vi) | caught | 0 |
| independent-06 | independent | en, hi | number (hi) | caught | 0 |
| independent-07 | independent | en, es | none | clean | 0 |
| independent-08 | independent | en, fr | amount (fr) | caught | 0 |
| independent-09 | independent | en, zh | date (zh) | caught | 0 |
| independent-10 | independent | en, ar | weekday (ar) | caught | 0 |
| independent-11 | independent | en, vi | none | clean | 0 |
| independent-12 | independent | en, hi | time (hi) | **missed** | 0 |
| independent-13 | independent | en, es | date (es) | caught | 0 |
| independent-14 | independent | en, fr | time (fr) | caught | 0 |
| independent-15 | independent | en, zh | none | clean | 0 |
| independent-16 | independent | en, ar | percent (ar) | caught | 0 |
| independent-17 | independent | en, vi | phone (vi) | caught | 0 |
| independent-18 | independent | en, hi | none | clean | 0 |
| independent-19 | independent | en, es | url (es) | caught | 0 |
| independent-20 | independent | en, fr | email (fr) | caught | 0 |
| independent-21 | independent | en, zh | time (zh) | caught | 0 |
| independent-22 | independent | en, ar | none | clean | 0 |
| independent-23 | independent | en, vi | amount (vi) | caught | 0 |
| independent-24 | independent | en, hi | date (hi) | caught | 0 |
| independent-25 | independent | en, es | none | clean | 0 |
| independent-26 | independent | en, fr | time (fr) | caught | 0 |
| independent-27 | independent | en, zh | date (zh) | **review** | 0 |
| independent-28 | independent | en, ar | number (ar) | caught | 0 |
| independent-29 | independent | en, vi | none | clean | 0 |
| independent-30 | independent | en, hi | amount (hi) | caught | 0 |
| independent-31 | independent | en, es | number (es) | caught | 0 |
| independent-32 | independent | en, fr | date (fr) | caught | 0 |
| independent-33 | independent | en, zh | none | clean | 0 |
| independent-34 | independent | en, ar | time (ar) | caught | 0 |
| independent-35 | independent | en, vi | url (vi) | caught | 0 |
| independent-36 | independent | en, hi | none | clean | 0 |
| independent-37 | independent | en, es | amount (es) | **review** | 0 |
| independent-38 | independent | en, fr | none | clean | 0 |
| independent-39 | independent | en, zh | time (zh) | caught | 0 |
| independent-40 | independent | en, ar | none | clean | 0 |
| independent-41 | independent | en, vi | number (vi) | caught | 0 |
| independent-42 | independent | en, hi | time (hi) | caught | 0 |

## Generated notices

1260 clean notices and 1260 with one planted error, each in three languages, built from structured facts by code kept apart from the reader (`bench/generate.ts`, seed 20270101). They cover number words, native digits, 12 and 24-hour times, shared ranges such as "9 to 11:30 a.m." and all-number dates, but every notice follows one template. These numbers show that the formats are read correctly. They say little about free text.

Clean notices wrongly flagged: 0 of 1260. With digits only: 1256 of 1260. On the notices with an error, 0 of 13862 fact rows were false alarms.

The false alarms in the tables below are counted on the 1260 clean notices.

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
