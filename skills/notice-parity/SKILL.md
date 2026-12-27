---
name: notice-parity
description: Checks that dates, times, phone numbers, amounts and links are the same in every language version of one notice, using the notice-parity command. Use after translating or editing a notice, letter, poster or announcement in two or more languages, or when asked to compare its versions.
---

# Notice parity

The command compares facts, not meaning. A match never proves that a translation is right.

## Run it

1. Save each version as its own UTF-8 text file, named by language: `en.txt`, `es.txt`. Keep the wording exactly as it will be published.
2. Run the check. If one version is the approved original, name it with `--source`. If you know roughly when the event is, add `--date`.

   ```sh
   notice-parity check en.txt es.txt fr.txt --source en.txt --date 2027-03-01 --json
   ```

   If the command is missing, clone `https://github.com/phamviet86/public-notice-parity`, run `npm ci`, and use `node dist/cli.js` in its place.
3. Read `status` and the exit code: 0 match, 1 mismatch, 2 the check could not run. Exit 0 can still come with `status: "ambiguous"`; read those rows.

Supported languages: `notice-parity languages`. Set `--lang en,es,fr` when `langCertain` is false in the report. For any other language, say that you could not check it.

## Act on the result

Go through `rows` with status `mismatch` or `ambiguous`, then `warnings`.

1. Open the text at `start` and compare it with the other versions. Decide whether it is a real difference or a false alarm. Common false alarms: a bare hour with no word such as "at" before it, converted units, and a number that one language needs and another leaves out.
2. For a real difference, when a source version was named and that version is clear, correct the other version. Write the fact the way that language writes it, not as the raw `expected` value.
3. For an ambiguous date in English, write the month as a word, but only when the source or the person confirms which day it is.
4. For `reason: "year-missing"`, add the year when the source gives it.
5. Run the check again. Repeat until only false alarms remain. Do not reword a correct translation just to silence one.

## Ask a person

Stop and ask, quoting both texts, when:

- no version was named as the original and the versions disagree;
- the source itself looks wrong, for example a weekday that does not fit its date;
- an ambiguous date or time is not settled by any version;
- the fix would change a date, time, place, phone number or amount in the approved original.

Never pick the majority value on your own. Several versions translated from one wrong draft agree with each other.

## Report

Tell the person what you changed (old text, new text, language), which flags you judged to be false alarms and why, and what is still open. Say that meaning was not checked and that someone who reads each language should look before it is published.
