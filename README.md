# Notice Parity

Checks that one notice says the same dates, times, phone numbers, amounts and links in every language version.

Schools, clinics, councils and volunteer groups often publish a notice in several languages, translated by volunteers or by AI and not always checked. One wrong time in one version sends people to the wrong place. Notice Parity takes 2 to 10 versions, lines up the facts in a grid, and marks where a version lacks a fact or has a different one. You do not need to read the languages to see where to look.

**It checks facts, not meaning.** A match does not mean the translation is right. Ask a person who reads each language before you publish.

![The grid for a sample notice in English, Spanish, French and Arabic. The French time and the Arabic amount are boxed and marked "Different". The English date 04/10/2027 is marked "Two readings", settled by the other three.](docs/grid-desktop.png)

## What it reads

- **Facts:** dates, weekdays, clock times, phone numbers, amounts of money, percentages, other numbers, links and email addresses.
- **Languages:** English, Spanish, French, Chinese, Arabic, Vietnamese and Hindi. The language is detected, and you can set it yourself.
- **Local formats:** number words from 0 to 100, Arabic and Devanagari digits, `1.500,50` and `1,500.50`, `3:30 p.m.`, `15 h 30`, `下午3点半`, `الساعة الثامنة والنصف مساءً`, and ranges such as `9 to 11:30 a.m.`

What it does with them:

- With three or more versions it names the odd one out when more than half agree. With two it says only that they differ. You can also name one version to trust.
- An English date such as 03/04 can be 3 April or 4 March. It is marked as having two readings and never guessed. If another version writes the month as a word, the page says that this settles it. If the other version just has the same digits, it stays open.
- A date that has its year in one version and nowhere in another is marked for review. So is "1,000 euros" copied into Spanish, where the comma can also be a decimal mark.
- When a date has a year, or you give a day near the event, it checks that the weekday fits.
- A fact written twice in one version is expected twice in the others.

## Use the page

The page is one file. You do not need to install or build anything, and it works without a connection.

1. Open [docs/index.html on GitHub](https://github.com/phamviet86/public-notice-parity/blob/main/docs/index.html).
2. Press the download button above the code (its label is **Download raw file**).
3. Open the downloaded `index.html` with your browser, usually by double-clicking it.
4. Paste each version and press **Check the facts**. **Load a sample notice** shows how a result looks.

You can pass the file on, for example by email or on a USB stick.

<img src="docs/grid-phone-dark.png" width="300" alt="The same grid on a phone in dark mode. Each fact is a block with the versions under each other. A line runs beside the versions that agree and breaks at the French time.">

## Use the command line

Node 20 or later runs it. Building it needs Node 22.18 or later. The package is not on npm.

```sh
git clone https://github.com/phamviet86/public-notice-parity.git
cd public-notice-parity
npm ci            # also builds the dist folder
npm link          # makes the notice-parity command available
notice-parity check en.txt es.txt fr.txt
notice-parity check en.txt es.txt fr.txt --json
```

| Option | Meaning |
|---|---|
| `--json` | Print the full report as JSON, described in [docs/json-report.md](docs/json-report.md) |
| `--lang en,es,fr` | Languages in file order; `auto` detects one |
| `--source 1` | Treat this version as correct, by position, path or file name |
| `--date 2027-03-01` | Check weekdays of dates that have no year, using the year closest to this day |
| `--strict` | Also exit 1 when a fact stays ambiguous |

| Exit code | Meaning |
|---|---|
| 0 | The facts match. Ambiguous facts are still listed |
| 1 | At least one mismatch, or a weekday that does not fit its date |
| 2 | The check could not run, or no facts were found |

## Use it with an AI agent

[skills/notice-parity/SKILL.md](skills/notice-parity/SKILL.md) tells an agent how to run the command after translating a notice, what it may fix by itself, and when to ask a person. Copy the `notice-parity` folder to where your agent looks for skills.

## How well it works

Measured by `npm run bench`. All cases, false alarms and tables are in [BENCHMARK.md](BENCHMARK.md).

| Test set | Planted errors caught | Clean notices wrongly flagged | False alarms, of fact rows on clean notices |
|---|---|---|---|
| 12 hand-written notices held out from tuning | 6 of 6 | 0 of 6 | 0 of 45 |
| 42 short pairs by an independent reviewer, since used for tuning | 26 of 29, 2 more sent to review | 0 of 13 | 0 of 19 |
| 29 hand-written notices used for tuning | 13 of 13 | 0 of 16 | 0 of 182 |
| 2,520 generated notices, all from one template | 1,260 of 1,260 | 0 of 1,260 | 0 of 41,580 facts |

**The best guide to new text is the first contact.** When the reviewer's pairs were new to the tool, it caught 26 of 29 errors and wrongly flagged 2 of 13 clean pairs. After the first round of fixes the reviewer tried 21 new pairs, which are not in this repository, and reported 14 of 14 errors caught and 0 of 7 clean pairs flagged. The review also found cases where a real difference passed in silence; those are fixed and tested. The held-out set is small, one notice in it was replaced after it showed a fault, its author knew what the review had found, and no real notice was tested, so expect worse on real ones. A check that only compares groups of digits would have wrongly flagged 4 of the 6 clean notices held out.

## Limits

- It does not see a wrong name, address, instruction or a missing "not".
- It compares facts, not what they belong to. If two times are swapped, the grid shows a match.
- It does not convert: "90 minutes" and "an hour and a half", or miles and kilometres, are shown as different.
- A bare hour such as "doors lock at 11" stays a number that can also match a time, when a word such as "at", "by" or "until" stands before it. Without such a word it can cause a false alarm.
- The words "one" and "first", and a few that have a second meaning, are weak evidence. They can confirm a fact but never raise a flag, so an error in them can be missed when every other version also uses a weak word.
- A time without morning or evening matches both. "3:30" next to "15:30" is accepted.
- "-20%" and "20% off" count as the same. Elsewhere a lost minus sign is a mismatch. A hyphen at the start of a line that may be a list marker is marked for review, and a spaced hyphen between words ("Price - 5%") is read as a dash. Minus signs written as words are read only in the common forms.
- `$` matches US, Canadian, Australian and Mexican dollars and pesos.
- Only the Gregorian calendar is read. Time zones are ignored.
- Each version can have up to 20,000 characters of plain text.
- The page needs a browser from 2023 or later. It has been tested only in Chromium.

## Privacy

The page makes no network requests, and its content security policy blocks them. It has no tracking and stores nothing. The command reads the files you name and sends nothing.

## Related projects

These came first and are worth a look. Each compares one text with one translation or rewrite.

- [alertparity](https://github.com/wedo911/alertparity): emergency alerts, mainly English and Arabic
- [noticetwin-genhacks](https://github.com/Eren-dotcom/noticetwin-genhacks): notices in Indian formats
- [translation-facts](https://github.com/saimulft/translation-facts): software message files
- [keepfacts](https://github.com/MasakiNakao/keepfacts): AI rewrites in Chinese and English

[multilingual-public-info-accessibility](https://github.com/MHKhan50/multilingual-public-info-accessibility) read 227 flags from a number check by hand and found that only 18% were numbers really dropped or changed. Another 22% were numbers written as words or converted, and 9% were formats the check misread. That result is why this tool reads number words and local formats, and why it publishes its false alarms.

Notice Parity adds several versions at once, an explicit "two readings" state, and measured error rates. No code was taken from these projects. The Hindi number words were checked against the [Unicode CLDR](https://cldr.unicode.org/) spell-out rules.

## Contributing

[CONTRIBUTING.md](CONTRIBUTING.md) explains how to report a wrong result and how to add a language.

## Licence

[MIT](LICENSE)
