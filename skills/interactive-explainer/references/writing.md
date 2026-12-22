# Writing an explainer

These are the defaults. The brief can change the audience, focus, tone and length; the section on accuracy always holds.

## What it is

- **It explains, it doesn't teach.** No "you will learn", no quiz, no homework, no lesson learned.
- **Engaging, not childish.** Interest comes from a clear picture that changes and from concrete facts. No cartoon characters, jokes in every line, or exclamation marks.
- **Not a sales page.** Say what the project does and what it doesn't. Weak spots belong in it.
- **Not a tour of the folders.** Explain what the parts do for each other. File names belong in the sources.

## Chapters

An order that works for a whole project:

1. **The product:** what it is, for whom, and how far it goes (a personal tool? in production?).
2. **The parts:** four or five blocks and what each one does for the others.
3. **What happens over time:** before, during and after use, one chapter for each stage that matters.
4. **When things go wrong:** if the project deals with connections, money, data or devices.
5. **What is easy, moderate and hard to change,** and why.

For a narrower focus, start with just enough context to place it, then spend the chapters on the focus. The user should recognise their instructions in the list of chapters.

- One idea per chapter. If the title needs "and", consider two chapters.
- The title says the point: "Checks come before saving", not "Validation".
- Two or three short paragraphs, 40 to 90 words in all. The build refuses more than 125 with the callout.
- The callout adds a consequence, a limit or a surprise. It never repeats the text.
- `tag` groups chapters by stage, for example Overview, Before, During, After, Outlook.

## Words

- Short sentences, everyday words, active voice. Explain a technical term once, in the sentence where it first appears, then keep using that same word.
- Call the person who uses the product by what they are ("the learner", "the customer"), because the reader is someone else.
- Use a number when it helps to picture something, with its unit, and "about" if it is rounded.
- The voice reads titles and paragraphs, so they must make sense without the board. Avoid symbols, paths and code in them.
- Labels on the board: one to four words.

## The board

- The board shows what the text says, at the same time. When the text says that a link is down, the link looks down.
- Keep a block in the same place as long as the board stays the same kind of picture. When the layout has to change, the most important block should move least.
- Three to five blocks in a chapter. Show only what the chapter is about; use `dim` for a block that is there but not involved.
- An arrow is a claim: something really goes from here to there, in that direction. A dot moving back is a claim too.
- A picture from the project (see format.md) shows what the board can't: the real screen, or the project's own diagram. The board comes first and must make sense without it. Use one only where it explains something.
- Colours other than the theme's mean something: green is good, amber is caution, red is bad. Don't use them as decoration.

## Accuracy

- Write from the source, not from what such projects usually do. If you can't find a quote for it, leave it out or say that it isn't known.
- Pick the quote that proves the claim: the code or setting that does it, rather than a heading that mentions it. Code beats docs when they disagree. Tell the user about the disagreement.
- **Defaults and dependencies count.** Much behaviour isn't in the project but in what it uses: timeouts, retries, restarts, what is sent on failure. Look it up in the version the project uses, and log it in `notes.md`. If the project pins none, read the latest release and say so in the notes and at the review. Keep downloaded code outside the project, in a temporary folder. Don't rely on memory.
- **Follow failures to the end.** "The value is cleared" and "the user sees an empty value" are two claims. Check the second one as well.
- Separate what the code does from what was tried. "Untested" is a useful word.
- Reread the finished text claim by claim, labels and block descriptions included. Expect to find something.
