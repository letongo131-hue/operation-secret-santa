---
name: Operation Secret Santa
description: Bí mật ở Xưởng May Giáng Sinh, a felt-and-thread Christmas gift game for phones and a projector.
colors:
  felt-red: "#a81c2b"
  felt-red-deep: "#7d101d"
  felt-red-shadow: "#5e0c16"
  felt-green: "#0f4a3c"
  felt-green-deep: "#0b3a2f"
  thread-gold: "#ffc94a"
  warm-white: "#fffaf2"
  ink: "#34110f"
  blush: "#f6d9d3"
  mint: "#d6e7e1"
  cocoa: "#7b5753"
typography:
  display:
    fontFamily: "Baloo 2, Be Vietnam Pro, system-ui, sans-serif"
    fontSize: "clamp(36px, 6.4vh, 52px)"
    fontWeight: 800
    lineHeight: 1.05
  stage-name:
    fontFamily: "Baloo 2, Be Vietnam Pro, system-ui, sans-serif"
    fontSize: "clamp(56px, 13vh, 112px)"
    fontWeight: 800
    lineHeight: 1.05
  title:
    fontFamily: "Baloo 2, Be Vietnam Pro, system-ui, sans-serif"
    fontSize: "28px"
    fontWeight: 800
    lineHeight: 1.1
  body:
    fontFamily: "Be Vietnam Pro, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Be Vietnam Pro, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 600
    lineHeight: 1.4
rounded:
  control: "10px"
  button: "14px"
  card: "16px"
  tile: "22px"
  shirt-button: "50%"
spacing:
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "22px"
  xl: "30px"
components:
  button-primary:
    backgroundColor: "{colors.thread-gold}"
    textColor: "{colors.ink}"
    typography: "{typography.title}"
    rounded: "{rounded.button}"
    padding: "10px 30px"
    height: "60px"
  button-primary-light:
    backgroundColor: "{colors.warm-white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.button}"
    height: "60px"
  button-secondary:
    backgroundColor: "{colors.felt-red-deep}"
    textColor: "{colors.warm-white}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "8px 18px"
    height: "46px"
  felt-card:
    backgroundColor: "{colors.felt-green}"
    textColor: "{colors.warm-white}"
    rounded: "{rounded.card}"
  emoji-tile:
    backgroundColor: "{colors.warm-white}"
    rounded: "{rounded.tile}"
  input:
    backgroundColor: "{colors.warm-white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "14px 16px"
  host-bar:
    backgroundColor: "{colors.felt-red-deep}"
    textColor: "{colors.warm-white}"
    height: "52px"
---

# Design System: Operation Secret Santa

## Overview
**Creative North Star: "The Felt Workshop Stage"**

Everything is cut from felt and stitched with gold thread in Santa's sewing room: a red felt ground, green felt cards with a dashed stitch running inside their edge, and a gold thread line from which eight smiling sewing notions hang (button, spool, mitten, beanie, yarn ball, tape measure, bow, sock). It is a toy-like party, never a workplace: no talk of work, targets or productivity.

Each screen is a stage with one huge readable thing (a name, a board of shirt buttons, three emojis, a countdown) and one gold button. The projector screens are read from the back of a room; the phone page is read with one thumb minutes before the party.

**Key Characteristics:**
- Flat felt fields that reach the screen edges; colour carries regions, not accents.
- Rounded, chunky display type (Baloo 2) over a Vietnamese-first text face (Be Vietnam Pro).
- Dashed stitching as the only outline vocabulary.
- One primary gold action per screen.

## Colors
A committed felt palette: red is the room, green is the card, gold is the thread and the action.

### Primary
- **Felt Red** (#a81c2b): the page ground on every screen.
- **Felt Red Deep** (#7d101d): host bar, secondary buttons, emoji picker tray; **Felt Red Shadow** (#5e0c16) is the solid drop under gold buttons.

### Secondary
- **Felt Green** (#0f4a3c): cards (rules, codename, clue, reveal) and the elf's full-screen takeover; **Felt Green Deep** (#0b3a2f) for buttons inside cards.

### Tertiary
- **Thread Gold** (#ffc94a): primary buttons, the thread line, focus rings, numbers and names that matter in a sentence, errors on red.

### Neutral
- **Warm White** (#fffaf2): text on red and green, inputs, emoji tiles, name chips.
- **Ink** (#34110f): text on gold and warm white.
- **Blush** (#f6d9d3) and **Mint** (#d6e7e1): secondary text tinted from the red and green grounds. **Cocoa** (#7b5753): placeholders and muted text on warm white.
- Shirt-button and character colours: #ffc94a, #7cc6e8, #ff9eb5, #b9a5ee, #8fd6a4, #ffa765, #fffaf2, #f2685e (mood colours, indexed by codename % 8; board buttons by (n-1)*3 % 8).

### Named Rules
**The Tinted Secondary Rule.** Secondary text on red is Blush and on green is Mint; never grey.
**The One Gold Rule.** Gold marks the single primary action and the words that matter; a screen with two gold buttons is only allowed for the paired answer (Đoán đúng is gold, Chưa đúng is warm white).

## Typography
**Display Font:** Baloo 2 (700, 800), from Google Fonts. Rounded and friendly, with full Vietnamese diacritics.
**Body Font:** Be Vietnam Pro (400, 600, 700), from Google Fonts.

### Hierarchy
- **Stage name** (800, clamp(56px, 13vh, 112px), 1.05): the revealed Santa, the spinning first player.
- **Display** (800, clamp(36px, 6.4vh, 52px), 1.05): screen titles, the current player on the pick screen (up to 80px).
- **Title** (800, 22 to 28px): buttons, card headings, codenames on phones.
- **Body** (400, 17px, 1.5): instructions, rules; keep under 65ch.
- **Label** (600, 15px): host bar tools, hints, name chips.

Numbers that change (turn count, countdown, board) use tabular numerals.

## Layout
- MC screen: a 52px host bar, then a full-height stage (max 1240px wide, 20 to 40px gutters). Every primary button fits at 1280x720 without scrolling; only the name list and the end log scroll inside themselves.
- The number board computes its own column count and button size to fill the stage (36 to 130px buttons, 8 to 16px gaps).
- Phone pages (sign-up and demo): one column, max 560px, 20px gutters, fields 26px apart. The demo adds a warm-white guide card (step dots, step number, title, one paragraph) above the real sign-up screens.
- Sizes on the projector scale with viewport height (vh clamps) so 720p and 1080p both fill the screen.

## Elevation & Depth
Flat felt with one kind of lift: solid drops under pressable things.
- **Button drop** (`0 5px 0 #5e0c16`): gold buttons; shrinks to `0 2px 0` when pressed.
- **Shirt button** (`0 5px 0 #0004, inset 0 4px 0 #fff7`): board buttons and the numbered rule steps.
- **Dialog** (`0 20px 60px #0008`): the only soft shadow, for modal dialogs over a dimmed ink backdrop.

**The Stitch Not Border Rule.** Cards are outlined by a 2px dashed warm-white stitch inset 9 to 10px, never by a solid border.

## Shapes
Soft and toy-like: cards 16px, buttons 14px, controls 10 to 12px, emoji tiles 14 to 22px, shirt buttons and number steps are circles with an inner ring and four thread holes. Used or empty slots become dashed outlines of the same shape.

## Components
- **Gold button:** gold, ink text, Baloo 2 800, 60px tall (72px for the stage's main action), 14px radius, solid red drop; lifts 2px on hover, sinks 3px when pressed, 50% opacity when disabled.
- **Secondary button:** deep red with warm-white text, 46px; darkens on hover.
- **Host bar tools:** transparent 38px buttons with a 22px line icon; the reset tool turns gold when armed for its second click.
- **Felt card:** green, dashed inner stitch, 16px radius.
- **Shirt-button board:** circular buttons in the mood colours with an inner ring and thread holes; hover tilts -8deg; a given gift leaves a dashed circle.
- **Emoji tile:** warm-white rounded square; hidden tiles are dashed outlines with a "?".
- **Countdown:** big tabular number plus ten gold pips that empty, turning pink under 4 seconds.
- **Sewing-notion characters:** eight SVG characters hanging from a gold thread, gently swaying; shape is codename // 8, colour is codename % 8.
- **Naughty elf:** full-screen green takeover with the wobbling elf, the struck-through old number, an arrow and the new number.
- **Icons:** inline SVG line icons on a 24px grid, 2px stroke, round caps.

## Do's and Don'ts
### Do:
- **Do** keep one gold primary action per screen and focus it when the screen changes.
- **Do** escape every name and emoji before it enters HTML.
- **Do** keep codenames and emojis off the start screen; it may be on the projector.
- **Do** respect prefers-reduced-motion: swaying, flips and pops switch off.
### Don't:
- **Don't** use emoji as interface icons; emojis are the players' clues only.
- **Don't** add sound files; sounds are generated with Web Audio.
- **Don't** introduce grey text, solid borders on cards, gradients or glass.
