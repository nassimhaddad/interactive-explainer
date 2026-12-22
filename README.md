# Interactive explainer

A [Claude Code](https://claude.com/claude-code) skill that turns a code repository into an interactive explainer: an animated diagram with a short text per chapter and, if you want, a voice. You get one HTML file that works offline.

[![A chapter of the example: blocks on an isometric board, with the text next to it](docs/example.png)](https://nassimhaddad.github.io/interactive-explainer/)

**[Open the example](https://nassimhaddad.github.io/interactive-explainer/)**: how [idea-to-build123d](https://github.com/nassimhaddad/idea-to-build123d) turns a one-line idea into a 3D-printed object. About 4 minutes, with sound.

- **Checked against the source.** Every chapter and block quotes the file it is based on, and readers can open those quotes. The build fails when a quote is no longer in the project.
- **Yours to steer.** Say what to focus on, for whom and in which tone.
- **You review the text** in one Markdown file before anything is recorded.

## Install

You need Claude Code, [Node.js](https://nodejs.org) 22 or newer, and git. In a terminal:

```bash
claude plugin marketplace add nassimhaddad/interactive-explainer
claude plugin install interactive-explainer@interactive-explainer
```

The first run installs npm packages (about 200 MB) and, if you have no Chrome, a headless one for the checks. Tested on Linux; the automatic tests also run on macOS. Not tested on Windows.

## Use

Open Claude Code in the project you want to explain:

```
/interactive-explainer:interactive-explainer
```

That explains the whole project to a technical product manager. Add instructions to change that:

```
/interactive-explainer:interactive-explainer focus on what happens to customer data, for the legal team, no jargon
/interactive-explainer:interactive-explainer only the payment flow, for new developers, max 6 chapters, dry tone
/interactive-explainer:interactive-explainer in Dutch, for volunteers without a technical background
```

You can also just ask: "make an interactive explainer of this project for our support staff".

What happens next:

1. **Brief.** Claude reads the project and turns your instructions into `brief.md`.
2. **Draft.** It writes and builds the explainer, and checks every claim and every screen.
3. **Your review.** It stops, and gives you the draft and `<name>.storyline.md` with all the text. Edit that file, or say what should change.
4. **Finish.** It applies your edits, checks them against the source, and records the voice if you want one.

Everything is saved in `explainers/` in your project:

| File | |
|---|---|
| `<name>.html` | The explainer |
| `<name>.storyline.md` | All its text, for you to edit |
| `brief.md` | Your instructions: audience, focus, tone, length. Later changes follow them too |
| `<name>.explainer.yaml` | The explainer itself: text, boards and sources ([format](skills/interactive-explainer/references/format.md)) |
| `notes.md` | Facts checked outside the project, if any |

When the project changes, ask Claude to update the explainer. It starts from the quotes that no longer match.

The example's [brief](examples/idea_to_part/brief.md), [storyline](examples/idea_to_part/idea_to_part.storyline.md) and [YAML](examples/idea_to_part/idea_to_part.explainer.yaml) show what these files look like.

### Colours

`theme: {primary: "#7a3b5d"}` in the YAML recolours the whole page. [More options](skills/interactive-explainer/references/format.md#theme)

## Voice, cost and privacy

- **The voice is optional.** It uses OpenAI's speech model with your own `OPENAI_API_KEY`, from the environment or your project's `.env`. OpenAI bills you for it. Only chapters whose text changed are recorded again.
- **What OpenAI gets:** the titles and paragraphs that are read aloud, and the voice instructions. No source code. Claude asks you first.
- **What Claude gets:** Claude Code reads your project, as it does for any other task.
- **The HTML contains quotes from your source.** Treat it as being as private as your project. Files ignored by git and `.env` files can't be quoted.
- The page itself loads nothing from the internet.

## Limits

- The build proves that a quote exists, not that the text follows from it. Claude checks that, and so should you.
- The page's buttons are in English, whatever language the text is in.
- The voice check compares words, so it needs a language that puts spaces between them.
- The diagram engine, [isostate](https://github.com/sebastianwessel/isostate), is young. Its version is pinned.

## Without Claude

The tools are plain Node scripts, and the YAML can be written by hand:

```bash
S=skills/interactive-explainer/scripts
node $S/setup.mjs                                      # once
node $S/build.mjs     path/to/name.explainer.yaml      # check the sources and build the HTML
node $S/shoot.mjs     path/to/name.explainer.yaml      # screenshots and layout checks
node $S/try.mjs       path/to/name.explainer.yaml      # use it as a reader would
node $S/storyline.mjs path/to/name.explainer.yaml      # write the text to review; --apply puts edits back
node $S/voice.mjs     path/to/name.explainer.yaml      # record the voice
```

`node tests/run.mjs` tests the tools themselves, without an API key.

## Licence

[MIT](LICENSE). Parts made by others are listed in [THIRD_PARTY.md](THIRD_PARTY.md).
