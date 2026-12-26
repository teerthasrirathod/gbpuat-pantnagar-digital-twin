# Study guides: from an outline to a finished course

A student gives the course outline in the app (`#learn/give`, table `study_papers`, files in the private bucket `study`). To see what is waiting: `select code, count(*) from study_papers where kind = 'outline' group by code`. This is what happens next, always in this order.

1. **Read the outline.** Photo, scan or PDF. Copy the course code, title, lecture table, practical list and suggested books. If a page is missing, say which one. Never invent topics that are not on the page.
2. **Match the course** to the exam list (`exams.js`): code, name, date. If the printed code differs, note it and ask.
3. **Order the work by exam date.** The nearest exam is written first.
4. **Collect sources.** Check every number that changes or that can be looked up (laws, standards, prices, doses, temperatures) against an official or university page. Two sources that disagree: give the range, or say so.
5. **Write `CODE.txt`** in the format below. Each lecture topic gets one short page.
6. **Run `node tools/guides.mjs`**, then `node --test tools/app.test.mjs`. The mind map, day plan, flashcards, practice test and links are all made from this one file.
7. **Open it on a phone-sized screen**, read three topics, take one test, then publish.
8. **Add the code to its class and year** in `A.CLASSES` (`learn.js`). Papers that students add themselves are in the table `class_papers`; move the right ones here.
9. **Ask a teacher or a topper to proofread it** (the button is under each course). Approvals show with names. Suggested changes come as messages in the app: check each one against a source, correct `CODE.txt`, publish, and answer the person.

## What a topic page must do

- Start with the idea in plain words, then the detail an examiner expects.
- Give the reason, not only the fact. One worked number wherever there is a formula.
- One line to remember (`!`), one example from India or the campus (`>`), one question that asks why (`Q:` and `A:`).
- No copied text from books or notes.

## Format

| Line starts with | Meaning |
| --- | --- |
| `# CODE \| Title` | the course |
| `@` | where the outline came from |
| `##` | unit (a branch of the mind map) |
| `###` | topic, at most 90 letters, no repeats |
| `-` / `1.` | list / steps |
| `\| a \| b \|` | table row, the first is the heading |
| `---` | between two tables or lists that follow each other |
| `!` `>` | line to remember, example |
| `Q:` `A:` | question with hidden answer |
| `%% CARDS` | question \| answer \| why \| trap |
| `%% QUIZ` | question \| right \| wrong \| wrong \| wrong \| why |
| `=1` | inside QUIZ: the questions below belong to unit 1 |
| `%% LINKS` | group \| name \| address \| note |
