# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Part A: one Google Apps Script file (`registration/Code.gs`) serving an HTML page, data in a Google Sheet. Part B: Python 3.10+ standard library server bound to 127.0.0.1, plain HTML/CSS/JS, no packages. Event laptop is Windows. (From handoff.md, confirmed by the owner.)

## Users

- **Guests (about 50, staff at a garment company):** open the registration page on their own phone from a QR code shortly before the party, sign up in under a minute, and keep their codename secret.
- **MC/host:** runs the event app on a Windows laptop connected to a projector, clicking the buttons themselves while reading the rules aloud to the room.
- **The room:** everyone watches the projector; anything on screen is public.

## Product Purpose

A Vietnamese Christmas gift game. Each guest is a Secret Santa known only by a codename and three emojis they chose. At the party, players pick numbered buttons, see a codename and three emoji clues, get ten seconds and one guess at who their Secret Santa is, then that Santa hands over the gift and plays next. Success: the whole room plays through about 50 turns with no stalls, no leaked secrets and lots of laughter.

## Positioning

The codename and emojis come from each guest at sign-up, so clues are personal. The chain rule (the Santa who just gave plays next) and the naughty elf's swaps keep everyone involved until the last gift.

## Operating Context

- Registration happens right before the event, on phones, often on mobile data, with no sign-in.
- The event runs offline on the laptop; the host imports a CSV downloaded from the Google Sheet.
- Projector at 1280×720 in a party room; the MC is also the operator, so buttons must be large and obvious and every main action must fit on one screen without scrolling.

## Capabilities and Constraints

- All guest-facing text is Vietnamese. Title "Operation Secret Santa" stays English.
- 64 codenames: `Điệp viên <shape> <mood>`, shape = c // 8, mood = c % 8; list order identical in both parts.
- Guests never see numbers, other guests' data or the sheet. The projector start screen shows names only.
- Part B must work with no internet: fonts bundled, sounds generated with Web Audio.
- The guest page briefly explains, just before the event, why they enter a name and three emojis and what the codename is for (owner's request).

## Brand Commitments

Theme "Bí mật ở Xưởng May Giáng Sinh" (Secrets of the Christmas Sewing Workshop): a party in a toy-like sewing room, never talk of work, targets or productivity. Colours felt red `#a81c2b`, dark red `#7d101d`, green `#0f4a3c`, gold `#ffc94a`, warm white `#fffaf2`, text `#34110f`. Baloo 2 headings, Be Vietnam Pro text. Shirt-button number board, the eight sewing-notion characters (button, spool, mitten, beanie, yarn ball, tape measure, bow, sock) and the naughty elf from `reference/prototype.html`.

## Evidence on Hand

`reference/prototype.html` (working game and guest page), `reference/Operation Secret Santa - Code.txt` (Apps Script), `handoff.md` (full spec). Sample names are invented for rehearsal only.

## Product Principles

1. Never leak a secret: no screen or response reveals who is whose Santa before the reveal.
2. The MC never gets stuck: every turn is one obvious button, undo exists, and nothing breaks if the app restarts.
3. Joyful and personal over clever: the guests' own emojis and codenames are the show.
4. Works on the night: offline, standard library, nothing to install.

## Accessibility & Inclusion

Large type readable from the back of a room, keyboard-operable host controls, visible focus, `prefers-reduced-motion` respected, contrast at least WCAG AA.
