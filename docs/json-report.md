# JSON report

`notice-parity check … --json` prints one object. The fields below are stable for `schema: "notice-parity/1"`. New fields may be added; a change to these gets a new schema name.

## Report

| Field | Type | Meaning |
|---|---|---|
| `schema` | string | `notice-parity/1` |
| `status` | string | `match`, `ambiguous`, `mismatch`, `no-facts`, or `error` |
| `source` | number or null | Index of the trusted version |
| `versions` | array | One entry per file, in order |
| `summary` | object | Number of rows by status: `match`, `resolved`, `ambiguous`, `mismatch`, and `warnings` |
| `rows` | array | One entry per fact |
| `warnings` | array | Weekdays that do not fit their date |
| `fixes` | array | What to change or check |
| `disclaimer` | string | The limit of the check, in words |

`status` is `mismatch` when there is a mismatch row or a warning. All version numbers in the report start at 0. On an error the object has only `schema`, `status` and `error`.

## Version

`index`, `name` (the file name), `lang`, `langDetected`, `langCertain` (false when detection is a guess), `dir` (`ltr` or `rtl`), `facts` (how many were found).

## Row

| Field | Meaning |
|---|---|
| `id` | `r1`, `r2` and so on, in notice order. Not stable between runs |
| `type` | `date`, `weekday`, `time`, `phone`, `amount`, `percent`, `number`, `url` or `email` |
| `status` | `match`; `resolved`: one version is ambiguous and another settles it; `ambiguous`: nothing settles it, a version leaves out the year, or a dash may be a minus sign; `mismatch` |
| `value` | The agreed value, or null when none can be preferred |
| `count` | How often a matching fact occurs in each version |
| `cells` | One per version: `version`, `state`, `facts` |
| `odd` | Versions that differ from the majority (more than half of the versions), or from the source. Empty when there is neither |
| `resolvedBy` | Versions that settle an ambiguous fact |
| `reason` | `two-readings`: text that can mean two things; `year-missing`: some versions give the year and others give it nowhere; `sign-unclear`: a dash at the start of a line can be a minus sign or a list marker; otherwise null |
| `message` | The row in plain English |

`state` is `ok`, `different`, `missing`, `ambiguous`, or `absent` (rightly not there, because another version has an extra fact). Each entry in `facts` has `text` as written, `start` and `end` (UTF-16 offsets), `values` (all readings), `before` and `after` (nearby words).

## Values

| Type | Form | Example |
|---|---|---|
| `date` | `YYYY-MM-DD`; `--MM-DD` without a year; `YYYY-MM` or `--MM` without a day | `2027-04-10` |
| `weekday` | 1 for Monday to 7 for Sunday | `6` |
| `time` | `HH:MM`, 24-hour | `15:30` |
| `phone` | Digits, with `+` when written so | `2025550147` |
| `amount` | Currency and number. `$` and `DOLLAR` mean that the country is not given | `EUR:12.5` |
| `percent`, `number` | Decimal point, no grouping | `1500` |
| `url`, `email` | Without scheme, `www.` and final slash | `example.org/form` |

## Fix

`row`, `version`, `action` (`replace`, `add` or `check`), `type`, `found` (text now in the notice, or null), `expected` (a value, or null when the tool cannot tell), `example`, `message`.

`example` shows how a version that is right writes the fact. It is null or an object with `version` (index from 0, like all version numbers here) and `text`. With files that contain `12` and `13`, and `--source 1`:

```json
{
  "row": "r1", "version": 1, "action": "replace", "type": "number",
  "found": "13", "expected": "12",
  "example": { "version": 0, "text": "12" },
  "message": "b.txt: change “13” to 12. a.txt has “12”."
}
```

Note that `--source` on the command line counts from 1. An `example` can also come with `action: "check"`, when the text of that version has two readings or shows the missing year, or has no doubtful dash.

## Warning

`kind` (`weekday-date`), `version`, `dateText`, `weekdayText`, `date`, `written` and `actual` (weekday numbers), `message`.
