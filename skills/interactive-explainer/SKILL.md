---
name: interactive-explainer
description: Turn a code repository into an interactive, optionally narrated HTML explainer of how the project works, checked against its source. Use when the user asks for an explainer, walkthrough or onboarding page for a whole project or one topic in it, or wants to change or finish one in explainers/. Not for a question that a short answer settles.
argument-hint: "[what to focus on, for whom, tone, length...]"
allowed-tools: Bash(node ${CLAUDE_SKILL_DIR}/scripts/setup.mjs *) Bash(node ${CLAUDE_SKILL_DIR}/scripts/build.mjs *) Bash(node ${CLAUDE_SKILL_DIR}/scripts/shoot.mjs *) Bash(node ${CLAUDE_SKILL_DIR}/scripts/try.mjs *) Bash(node ${CLAUDE_SKILL_DIR}/scripts/storyline.mjs *)
---

# Interactive explainer

Make one self-contained HTML file that explains how a project is built: an isometric board that changes with each chapter, a short text next to it, and optionally a voice. For a subject that blocks and arrows don't suit, such as a physical process, each chapter can have its own animation instead: see "Animations instead of the board" in format.md.

The user's instructions: $ARGUMENTS

The tools are in `${CLAUDE_SKILL_DIR}/scripts`. Below, `T` stands for that folder and `X` for `explainers/<name>.explainer.yaml`.

## Where to start

- **No explainer yet, or a new one is wanted:** go through steps 1 to 5.
- **The user reviewed a draft, edited the storyline or asks for changes:** go to step 5.
- **The project changed since the explainer was made:** run `node T/build.mjs X --check`. It lists the quotes that are gone. Update those texts and `version`, then go to step 4.

## 1. Brief

1. Run `node T/setup.mjs --check`. If something is missing, say that it installs npm packages (about 200 MB) and maybe a headless Chrome in this skill's folder and `~/.cache/puppeteer`, then run it without `--check`.
2. Read the project: README and docs first, then decision records, configuration, entry points, and the code behind every claim you may want to make. Never open or quote secrets.
3. Write `explainers/brief.md` from the user's instructions. Fill what they left open with the defaults:

| | Default |
|---|---|
| Audience | Technical product managers who are new to the project |
| Focus | The whole project: what it is, its parts, what happens in use, what is easy or hard to change |
| Tone | Clear, friendly, concrete; explains, doesn't teach or sell |
| Length | 7 to 10 chapters, about 4 to 5 minutes |
| Language | English |
| Leave out | Whatever doesn't serve the focus; say what that was |
| Voice | Ask at the review |

Put the user's own words at the top of the brief, quoted, or "no instructions: all defaults". If a brief exists, keep what the new instructions don't change. Several explainers in one project: `brief.md` for the first, `<name>.brief.md` for others.

The brief decides audience, focus, tone, length, language and voice. It never overrides accuracy: every chapter and every block has a source quote that supports it.

Only ask the user a question if the instructions can be read in two ways that lead to different explainers. Otherwise decide, and mention it at the review.

## 2. Write

Read `${CLAUDE_SKILL_DIR}/references/writing.md` and `${CLAUDE_SKILL_DIR}/references/format.md` in full. Then:

1. List the candidate facts with file and quote. Choose the chapters that serve the brief.
2. Write `X`. Pick a short snake_case name that says what this explainer is about.
3. When behaviour comes from a dependency or a default rather than from this project, check it there (its code, its docs, or a run) and log it in `explainers/notes.md` with version, date and place. Quote that file. Also log what you did *not* check.

Don't run the project's code, install its dependencies or contact its services without the user's OK.

## 3. Build and look

1. `node T/build.mjs X` until it passes. It refuses missing or stale quotes, private files, unknown icons and too much text.
2. `node T/shoot.mjs X` and `node T/shoot.mjs X --size 1280x720`. Fix every reported problem.
3. **Look at the screenshots** in `explainers/.review/<name>/`: `all.png` has every chapter in one picture; open the single ones where something looks off. The scripts can't see that an arrow says something untrue, a head is hidden behind a block, or a picture doesn't fit its text.

## 4. Check the claims, then stop for review

1. Reread every title, paragraph, callout, label, figure and block description against its quote. The build proves that a quote exists, not that your wording follows from it. Look for: "always", "only", "never", numbers, causes, order in time, and what happens on failure. Correct or remove what isn't supported.
2. Build again, then `node T/storyline.mjs X`.
3. **End your turn here.** Give the user:
   - the draft, `explainers/<name>.html` (no voice yet), and the text to edit, `explainers/<name>.storyline.md`;
   - how you read the brief, in one or two lines, and what you left out;
   - anything you could not verify;
   - anything surprising you found in the project, such as docs that contradict the code;
   - the question whether they want a voice. Say that it sends the narration text (titles and paragraphs, nothing else) to OpenAI, needs their `OPENAI_API_KEY`, and is billed to them.

Don't record a voice or call the explainer finished before the user has answered. Skip this stop only if they explicitly said they don't want to review.

## 5. After the review

1. If they edited the storyline: `node T/storyline.mjs X --apply`. If they asked for changes in words: edit `X`, then `node T/storyline.mjs X`. It refuses if the user edited the storyline too: put those edits in first. Never use `--force` over the user's edits.
2. If they changed what the explainer should be about, for whom or in which tone, update the brief too.
3. Check every changed claim against its source, as in step 4. If an edit isn't supported by the source, tell the user and suggest wording; don't silently change it back.
4. If they want a voice and agreed to the above: add the `voice` block (see format.md), fit its style to the brief, run `node T/voice.mjs X --print` and fix what reads badly aloud with `say`. Then `node T/voice.mjs X`. It records only new or changed chapters.
5. `node T/build.mjs X`, both `shoot.mjs` commands and `node T/try.mjs X`. All must pass.
6. Report: the HTML file, what changed, and what is not verified. You can't hear the voice: ask the user to listen, and offer another take with `--only <chapter id>`.

Remind them that the HTML contains quotes from the source: it is as private as the project. Don't publish or commit it unless they ask.
