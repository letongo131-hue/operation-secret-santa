# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

A static website on GitHub Pages (built from `src/` into `docs/` by `node build.js`) with a Supabase (PostgreSQL) database. Three pages: sign-up (`index.html`), MC screen (`mc.html`, password stored as a bcrypt hash in the database), demo (`demo.html`, no database). The website may only call five database functions (find_guest, confirm_guest, mc_load, mc_save, mc_add); tables are closed to it. Game rules run in the MC's browser and each step is saved with a version check. Online only. History: an offline Python app (removed 2026-12-22), then Google Apps Script (replaced the same day at the owner's request: no Apps Script; GitHub or Claude hosting). Claude-hosted pages were ruled out for sign-up because their database only accepts writes from signed-in members of the owner's organization.

## Users

- **Guests (about 46 people on the organiser's list, staff at a garment company):** from 8:00 they put their gift on the shared table, scan the QR code there, type their full name, and confirm taking part with their suggested 3 emojis or their own.
- **MC/host:** has the MC password; runs the MC screen on a laptop connected to a projector, clicking the buttons while reading the rules aloud. The game starts at 12:30.
- **The room:** everyone watches the projector; anything on screen is public.
- **Anyone curious beforehand:** opens the demo page to try the whole flow with a Vietnamese step-by-step guide.

## Product Purpose

A Vietnamese Christmas gift game. Each guest is a Secret Santa known only by a codename and three emojis they chose. At the party, players pick numbered buttons, see a codename and three emoji clues, get ten seconds and one guess at who their Secret Santa is, then that Santa hands over the gift and plays next. Success: the whole room plays through about 50 turns with no stalls, no leaked secrets and lots of laughter.

## Positioning

The codename and emojis come from each guest at sign-up, so clues are personal. The chain rule (the Santa who just gave plays next) and the naughty elf's swaps keep everyone involved until the last gift.

## Operating Context

- Sign-up happens on phones at the gift table between 8:00 and 12:30, often on mobile data, with no sign-in.
- The organiser keeps a list with each person's full name, 3 suggested emojis that encode their name as a riddle, the riddle's explanation, and a department hint. Only people who confirm are in the game; people not on the list can still join.
- The MC screen runs online on the projector laptop at 1280×720; the MC is also the operator, so buttons must be large and obvious and every main action must fit on one screen without scrolling.

## Capabilities and Constraints

- All guest-facing text is Vietnamese. Title "Operation Secret Santa" stays English.
- 64 codenames: `Điệp viên <shape> <mood>`, shape = c // 8, mood = c % 8; one list in `src/game.js` used everywhere.
- Guests never see numbers, other guests' data or the sheet. The projector start screen shows names only.
- Internet is required for every page. Sounds are generated with Web Audio; fonts load from Google Fonts. The free Supabase project pauses after a week without use, so it must be opened the day before.
- The demo is separate from the event: invented people only, never calls the server, never shows the real list.
- The sign-up page explains the 3 steps briefly; suggested emojis show their riddle ("Giải mã"); the reveal on the projector decodes it again when the guest kept the suggestion.

## Brand Commitments

Theme "Bí mật ở Xưởng May Giáng Sinh" (Secrets of the Christmas Sewing Workshop): a party in a toy-like sewing room, never talk of work, targets or productivity. Colours felt red `#a81c2b`, dark red `#7d101d`, green `#0f4a3c`, gold `#ffc94a`, warm white `#fffaf2`, text `#34110f`. Baloo 2 headings, Be Vietnam Pro text. Shirt-button number board, the eight sewing-notion characters (button, spool, mitten, beanie, yarn ball, tape measure, bow, sock) and the naughty elf from `reference/prototype.html`.

## Evidence on Hand

`reference/prototype.html` (working game and guest page), `reference/Operation Secret Santa - Code.txt` (Apps Script), `reference/handoff-v1.md` (first spec, partly superseded). `data/danh-sach.tsv` is the organiser's real list (kept out of git); `data/danh-sach-mau.tsv` and the demo use invented names only.

## Product Principles

1. Never leak a secret: no screen or response reveals who is whose Santa before the reveal.
2. The MC never gets stuck: every turn is one obvious button, undo exists, and nothing breaks if the app restarts.
3. Joyful and personal over clever: the guests' own emojis and codenames are the show.
4. Nothing to install: one link, one sheet, one password.

## Accessibility & Inclusion

Large type readable from the back of a room, keyboard-operable host controls, visible focus, `prefers-reduced-motion` respected, contrast at least WCAG AA.
