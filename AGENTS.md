# Working on this repository

Notice Parity compares the facts in several language versions of one notice. One core, three fronts: page, command, skill.

## Commands

```sh
npm ci               # installs and builds; needs Node 22.18 or later, which runs .ts files directly
npm run build        # dist/index.html, dist/cli.js, dist/core.js
npm run page         # build, and update docs/index.html, the committed copy of the page
npm test             # type check, build, unit tests, page test
npm run test:unit    # needs a build first, for the command tests
npm run test:page    # needs Playwright with Chromium; skipped when it is not installed
npm run bench        # measures, and rewrites BENCHMARK.md and bench/results.json
```

## Layout

| Path | What it holds |
|---|---|
| `src/core/text.ts` | Folding (digits, dashes, case, accents) with a map back to the original offsets |
| `src/core/lang/*.ts` | One language pack each; `pack.ts` defines the shape |
| `src/core/extract.ts` | Finds facts in one text. Order matters: each step blanks out what it claims |
| `src/core/compare.ts` | Lines up facts, finds the odd one out, checks weekdays, writes fixes |
| `src/core/messages.ts` | Every English sentence built from a report |
| `src/cli.ts`, `src/web/` | Command and page |
| `bench/cases/*.json` | Hand-written notices, for development or held out |
| `bench/independent.json` | A reviewer's 42 pairs. Seen since, so no longer a measure of unseen text |
| `docs/index.html` | The built page, for people who download it. Never edit it by hand |
| `bench/generate.ts` | Notice generator. It must not import from `src/core` |
| `skills/notice-parity/` | Instructions for AI agents that use the command |

## Rules

- No runtime dependencies, and no network requests from the page.
- Never guess. If a text has two readings, keep both in `readings`. If a word is unreliable, make it weak (`soft`).
- Do not change the reader because of a held-out case. If you must open one, move it to `development` and write a new held-out notice first.
- Do not loosen the limits in `test/benchmark.test.ts` without a line in `CHANGELOG.md`.
- Use invented organisations, `example` domains and phone numbers reserved for fiction in every case.
- Fields in `docs/json-report.md` are public. Change them only with a new schema name.
- After a change to `src/core` or `src/web`, run `npm run page` and commit `docs/index.html`. A test fails when it is out of date.
- State on the page is never shown by colour alone. Run the page test after any style change.
- Files are written in English. Other languages appear only as language data, test text and sample notices.
