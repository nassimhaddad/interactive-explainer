# Format of an explainer

One YAML file, `explainers/<name>.explainer.yaml`. The build writes `<name>.html` next to it. A complete example: `examples/idea_to_part/idea_to_part.explainer.yaml` in the repo at https://github.com/nassimhaddad/interactive-explainer.

```yaml
# Explainer: <what it covers>. Brief: brief.md
title: From Order to Doorstep
crumbs: [parcel-app, Product onboarding]     # small line above the title
subtitle: What happens between an order and a delivery.
version: 3f2c1ab                              # commit or release that is explained

metrics:                                      # optional figures, top left; a chapter shows those it sets
  - {id: when, label: When, icon: clock}

flows:                                        # what the moving dots are, and their colour; the legend shows those in use
  order: {color: accent, label: orders}
  status: {color: border, label: status}

nodes:                                        # every block used in any chapter
  shop:
    color: white
    sprite: architecture-browser
    label: "Shop\nweb page"                   # on the block: a name of up to 13 characters, and a second line of up to 11
    name: Shop                                # title of the details card, opened by a click
    about: The page where customers order. It never talks to the courier itself.
    sources: [{file: web/shop.js, quote: "post('/orders', cart)"}]

steps:                                        # 3 to 12 chapters
  - id: order                                 # stable: recordings are named after it
    nav: Ordering                             # short name in the chapter bar
    tag: During
    title: An order is saved before it is sent
    body:                                     # paragraphs; **bold**, *italic* and `code` work
      - The shop sends each order to the server, which **saves it first**.
      - "Text with a colon: put it in quotes."
    callout: {kind: key, text: "If the courier is down, no order is lost."}
    picture:                                  # optional: opens by itself, large, over the board
      file: docs/shop.png
      caption: The shop's order page.
      alt: An order page with a cart and a red Order button.
    metrics: {when: At checkout}
    nodes: {shop: [20, 32], server: [32, 32]}
    links:
      send: {route: [[22, 32], [28, 32]], arrows: end, out: {kind: order}}
    labels:
      - {on: server, side: bottom, text: saves first, icon: database}
    sources:
      - {file: server/orders.py, quote: "db.save(order)"}
```

## Top level

| Field | |
|---|---|
| `title`, `crumbs`, `subtitle`, `version` | required |
| `source` | path to the explained project, relative to this file. Default: the git repo around this file |
| `theme` | colours, see below |
| `language` | code for the page, such as `nl`. The buttons stay in English |
| `minutes` | shown in the header; worked out if absent |
| `voice` | see below; absent means silent |

## Sources

- Every step and node needs `sources`. A purely introductory step may have `framing: true` instead.
- `file` is relative to the explained project. `quote` is literal text; line breaks and spaces may differ, all else must match.
- Keep quotes short: the part that proves the claim. They are visible in the page.
- Files ignored by git and `.env` files are refused.
- Facts from elsewhere go in `explainers/notes.md`, shared by all explainers of the project. Quote it as `{file: explainers/notes.md, quote: ...}`. The build then only proves that *you wrote it down*, so give each note its proof: version, file and line or web address, and the literal excerpt where there is one.
- The same goes for something that is absent ("there is no login"): note where you looked.

## Blocks

- `color`: `white`, `tint`, `soft`, `mid`, `deep` (light to dark; `deep` for the one or two that matter most).
- `shape`: `block` (default, 4 cells), `cylinder`, or `tile` (flat, 6 cells, no text on it: name it with a label).
- `sprite`: an object on the block. `picture: {file, background, margin}` instead shows an image from the project, such as a screenshot or a render: `background` (hex without #) becomes transparent, `margin` in pixels is cut off all round. `spriteWidth` sets the size (about 190 suits a tile).

Sprites:

- **Everyday things:** `mobile-phone`, `thermostat`, `house`
- **Machines and storage:** `architecture-browser` (monitor with a page), `architecture-observability` (monitor with a chart), `architecture-service` (server), `architecture-database`, `architecture-cache` (chip), `architecture-cloud`, `architecture-storage` (box), `architecture-queue` (envelopes on a belt), `architecture-worker` (robot arm), `architecture-container`, `architecture-load-balancer`, `architecture-api-gateway` (portal)
- **Channels:** `channel-email`, `channel-phone` (desk phone), `channel-teams`, `channel-webform`, `channel-chat`, `channel-issue`, `channel-document` (clipboard), `channel-webhook`
- **Infrastructure:** `infra-secret-vault` (safe), `infra-knowledge-base` (books), `infra-object-storage`, `infra-api-tool` (arm with a wrench), `infra-vector-database`, `infra-redis-cache`, `infra-redis-stream`, `infra-redis-pubsub`
- **AI:** `ai-agent`, `ai-orchestrator`, `ai-planner`, `ai-researcher`, `ai-tool-runner`, `ai-reviewer`, `ai-memory`, `ai-knowledge`, `ai-rag`, `ai-embedding`, `ai-vector-search`, `ai-context`, `ai-prompt` (typewriter), `ai-evaluation`, `ai-guardrail`, `ai-model-router`
- **People:** `human-requester`, `human-operator`, `human-approver`, `human-expert`, `human-team`, `human-handoff`, `human-escalation`, `human-feedback`
- **Steps:** `workflow-start`, `workflow-end`, `workflow-task`, `workflow-decision`, `workflow-event`, `process-approval`, `process-document`, `process-scheduler`, `agent-schedule` (clock), `agent-trigger` (button), `agent-audit` (notebook), `agent-complete`, `agent-approval`, `agent-rejection`, `agent-escalation`, `agent-await-human`, `agent-workflow`, `agent-parallel`, `agent-router`, `agent-condition`, `agent-loop`, `agent-retry`, `agent-timeout`, `agent-error`

`icon` in labels and metrics: any [Lucide](https://lucide.dev/icons) name.

## Board

- Each chapter gives the **complete** board, not the difference. The build works out what moves.
- A position is `[x, y]` of a block's centre on a 64 x 64 grid. **+x goes down and to the right, +y goes down and to the left.** So a smaller y is up and to the right.
- The camera frames everything by itself. Stay between about 14 and 50, so that nothing falls off the grid. `zoom` (such as 1.1) and `align: left` adjust the frame.
- `nodes: {shop: {at: [20, 32], dim: true}}` shows a block faintly.

Layouts that fit, with blocks 11 or 12 cells apart:

| | Positions |
|---|---|
| Three, as a V | `a [22, 32]`, `b [34, 32]`, `c [34, 19]` |
| Four in a zigzag | `a [20, 32]`, `b [32, 32]`, `c [32, 20]`, `d [44, 20]` |
| Two into one, then on | `a [20, 32]`, `b [32, 20]`, `middle [32, 32]`, `d [44, 32]` |
| Centre with three around | `centre [29, 28]`, `up [29, 16]`, `right [41, 28]`, `down [29, 40]` |
| Four equal tiles | `[24, 24]`, `[24, 35]`, `[35, 24]`, `[35, 35]` |

## Links

- `route`: points on the grid, in straight horizontal or vertical (x or y) pieces. Leave the front of a block (the side with the larger x or y) at 2 cells from its centre, and stop 4 cells before the back of the next one. From `[20, 32]` to `[32, 32]`: `[[22, 32], [28, 32]]`. From `[32, 32]` up to `[32, 20]`: `[[32, 28], [32, 22]]`. For a tile: 3 cells at the front, 4 at the back.
- `arrows`: `end`, `start`, or both if absent.
- `out` and `back`: `{kind: <flow>}`, dots that travel along or against the route. Optional `ms` (duration) and `count`.
- `look`: `live` (default), `done` (dashed, past), `bad` (red dashed, broken), `hidden` (only the dots).

## Labels

`{on: <block>, side: top | bottom | left | right, text, icon, tone}` or `{at: [x, y], ...}`. `tone`: `good`, `warn`, `bad`, `quiet`. `dx` and `dy` move it in pixels. To name a link, put the label beside it: `{at: [32, 25], dx: 100, dy: 20, text: Wi-Fi}` for a link from `[32, 28]` to `[32, 22]`. `side: top` on a block with a tall sprite usually needs `dy: -20`.

## Pictures

A chapter can show one picture from the explained project, such as a diagram from its docs or a screenshot. It opens over the board **by itself**, a few seconds after the chapter starts, and stays until the reader closes it or moves on. A button brings it back.

| Field | |
|---|---|
| `file` | png, jpg, webp or gif (first frame only), relative to the explained project |
| `caption` | required: one line that says what to see in it, and where it comes from if others made it |
| `alt` | required: a description for people who can't see it |
| `crop` | `[x, y, width, height]` in pixels of the original |
| `after` | seconds until it opens, counted from the start of the chapter. Default 5 |
| `background` | hex without #, in quotes: fills the space beside a picture with another shape |

- The room is about 820 x 390 pixels on a small laptop. Crop to the part that the text is about, and check in the screenshots that its smallest words are readable. Tall pictures get small.
- `shoot.mjs` saves it as `step-<nr>-picture.png`, next to the board of that chapter.
- Pictures that others made may only be used if their licence allows it.

## Figures

`metrics: {when: At night}` or `{wait: {value: 3 s, tone: warn}}`. Tones: `good`, `warn`, `bad`.

## Callouts

`kind`: `key` ("Why it matters"), `good` ("Good to know"), `watch` ("Keep in mind").

## Theme

`theme: {primary: "#7a3b5d"}` recolours everything. Single colours can be set as well: `ink`, `border`, `tint`, `surface`, `line`, `field`, `mark`, `progress`, `heading`, `text`, `muted`, `accent`, `good`, `warn`, `bad`, and `blocks: {white: [top from, top to, left, right], ...}`. A path to a YAML file with these keys works too, to share one theme between explainers. A flow's `color` is one of these names, `light` (white) or a hex colour. `accent`, `border` and `light` are easy to tell apart; `accent` and `warn` are not.

## Animations instead of the board

For a subject that isn't made of parts that send each other things, such as a physical process, every chapter can have an animation of its own in place of the board. It is all or nothing: with `animations`, no chapter has `nodes`, `links`, `labels` or `metrics`. Text, callouts, pictures, sources and voice stay the same.

```yaml
animations: rain.scenes.js        # a JavaScript module next to the YAML
steps:
  - id: drops
    # nav, tag, title, body, callout, picture and sources as usual
    scene:
      name: drops                 # one of the functions it exports
      alt: Drops grow in a cloud until they fall.
      still: 8                    # the second that shows it best: for screenshots, and for readers who switched motion off
```

```js
export const scenes = {
  drops(stage) {                  // called each time the chapter opens
    const wind = stage.slider('Wind', {min: 0, max: 10, value: 0, format: v => `${v.toFixed(0)} km/h`});
    let size = 0;
    return {
      step(dt, t) { size += dt; if (t > 5) wind.set(6); },   // seconds since the last step, and since the start
      draw(ctx, t) { ctx.beginPath(); ctx.arc(400 + wind.value * 9, 200, size, 0, 7); ctx.fill(); stage.label('a drop', 400, 60); },
    };
  },
};
```

- The canvas is always 800 x 460 units, on every screen. The chapter's clock stops with Pause and starts again with Replay.
- `stage.label(text, x, y, {size, color, align, weight, box, alpha})` stays readable and inside on a phone. `stage.small` is true there: leave out or move what then overlaps.
- Below the canvas: `stage.toggle(text, value, onChange)`, `stage.choice(name, [[value, text], ...], value, onChange)`, `stage.slider(text, {min, max, step, value, format}, onChange)` and `stage.button(text, onClick)`. All but the last have a `value`, and a `set(v)` with which the scene plays by itself; once the reader has used the control, `set` does nothing.
- **It must explain without a click.** The controls are for playing.
- Change things in `step` only, never in `draw`. Don't use `document` outside the functions, `Math.random` (a replay should look the same) or anything from the network.
- Say in the page when something is slowed down or not to scale, and in `notes.md` what is calculated and what is only drawn. An animation is a claim, just as an arrow is: check directions, order and relative sizes.
- `shoot.mjs --at 3,10,20` also takes screenshots at those seconds. Try `--size 400x850` for a phone.

## Voice

```yaml
voice:
  model: gpt-realtime-2.1
  name: marin
  instructions: >-
    You are a text-to-speech voice, not an assistant. When you receive text, read it aloud exactly as written, word for word:
    add nothing, leave nothing out, never answer or comment on it.
    Style: a clear, friendly expert explaining a project to a new colleague. Natural, unhurried pace. The first sentence is
    the chapter title: pause briefly after it. Calm and concrete, never salesy.
  say: {"06:30": "half past six", "1.2 mm": "one point two millimeters"}
```

- Keep the first two lines of `instructions`. Change the style to fit the brief, and add how names are pronounced.
- `say` replaces, in the spoken text only, what reads badly or what the transcript would spell differently: numbers with units, times, abbreviations.
- The voice reads each chapter's title and `body`. Recordings are kept in `explainers/narration/`; changing a chapter's text or the voice settings makes its recording out of date.
- With a voice, the next chapter opens 4 seconds after the last word. Without one, the reader moves on by hand.
- The word check works for languages that put spaces between words.
