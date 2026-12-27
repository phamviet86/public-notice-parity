# Changelog

## Unreleased

Changes after an independent review with 42 notice pairs.

Differences that used to pass in silence:

- A lost or changed minus sign, also for amounts and temperatures. "20% off" and "-20%" still match.
- Upper and lower case in the query of a link without a path, and a link to the wrong language version.
- Numbers of 16 or more digits that differ only at the end. Numbers are now compared exactly.
- A wrong weekday written after the date without punctuation.
- A year given in one version and nowhere in another, and "1,000" copied into Spanish. Both are sent to review.
- An all-number date copied in another script or without its zeros is no longer taken as settling the date.

Advice that could be wrong:

- An ambiguous date that fits two versions no longer takes a side, so the result does not depend on the file order.
- A majority is now more than half of the versions.
- When the trusted version itself has two readings, the report asks for a check and names no value.
- On the page, trust stays with the chosen version when another is removed. `--source` takes an exact path first, and refuses a file name that fits two files.

Other changes:

- A bare hour after a word such as "at", "by" or "until" can match a time. Arabic "عند الظهر" is read as noon.
- Section titles in the grid use `scope="rowgroup"`, as the HTML standard requires here.
- `--lang` refuses an empty item, and text with NUL characters (often UTF-16) is refused.
- New field `reason` on each row of the JSON report.
- The page is committed as `docs/index.html`, so it can be used without building.
- The benchmark counts an error as caught only when the changed version is named, and counts false alarms on changed notices too. It has a new held-out set and the reviewer's pairs. The limits in `test/benchmark.test.ts` follow the new sets: 2 false alarms for development, which now holds the old held-out notices, and 2 for the new held-out set.

## 0.1.0

First version.

- Compares 2 to 10 versions of a notice in English, Spanish, French, Chinese, Arabic, Vietnamese and Hindi.
- Reads dates, weekdays, times, phone numbers, amounts, percentages, numbers, links and email addresses.
- Offline page, command line tool with a JSON report, and a skill for AI agents.
- Benchmark with 28 hand-written and 2,520 generated notices.
