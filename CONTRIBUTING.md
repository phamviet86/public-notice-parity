# Contributing

## Report a wrong result

Open an issue with the shortest text in each language that shows the problem, what you expected, and what you got. Remove names, phone numbers and other personal details, or replace them with invented ones.

A real difference that was not marked matters most. False alarms are welcome too.

## Add a language

You should read the language well, or work with someone who does.

1. **Write the pack.** Copy the closest file in `src/core/lang/`, for example `es.ts` for a language with spaces between words, and fill in every field. The comments in `pack.ts` explain them. Patterns are matched against folded text: lower case, digits 0 to 9, number words already turned into digits.
2. **Register it** in `src/core/lang/index.ts`, and add words to `detect` that tell it apart from its neighbours.
3. **Mark doubtful words as weak.** Many languages use the word for "one" as an article, or have a number word with a second meaning. Weak words can confirm a fact but never raise a flag.
4. **Add unit tests** in `test/extract.test.ts` for all nine fact types. A test fails if one is missing. Include morning and evening times, a time range that says "a.m." only once, a date range, number words up to 100, and one text that should give nothing.
5. **Add it to the generator** in `bench/generate.ts`: number words, date, time and amount styles, and the notice text. Write these from your knowledge of the language, not by copying from the pack.
6. **Add hand-written notices** in `bench/cases/`: at least two for development and two held out, half of them with one planted error. Write the held-out ones before you run them, and do not tune on them.
7. Run `npm run page`, `npm test` and `npm run bench`, and commit the new `BENCHMARK.md` as it is, including the bad numbers.
8. Update the language lists in `README.md` and `CHANGELOG.md`.

Useful sources: [Unicode CLDR](https://cldr.unicode.org/) for month names, weekday names and spelled-out numbers, and [Intl.DateTimeFormat](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat) to see how a browser writes dates in a language.

## Change the code

Read [AGENTS.md](AGENTS.md) for the layout and the rules. Keep a pull request to one subject, with a test that fails without it.
