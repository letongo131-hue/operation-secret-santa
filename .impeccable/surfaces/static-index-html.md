---
version: 1
slug: "static-index-html"
primary_target: "static/index.html"
related_targets: ["static/app.js","static/style.css"]
---

Scope: local event app (static/index.html, style.css, app.js) shown on a projector at 1280x720, driven by the MC on the laptop.
Mode: Operate (the MC runs ~50 turns live) with party moments at the reveal and the elf.
Audience: the MC operating; the whole room watching the projector from up to ~15 m away.
Job: run setup, spin, pick, clue, reveal, end with one obvious big button per screen; never show secrets on the start screen.
Constraints: offline, bundled fonts, Web Audio, everything main fits 1280x720 without scrolling, reduced motion respected.

## Direction contract

THESIS: A game-show stage made of felt: one huge readable thing per screen (a name, a board of shirt buttons, three emojis, a countdown) and one gold button. Refuses the admin-dashboard look of lists and small controls.
OWN-WORLD: Felt red ground, dark-red host bar, green felt cards with dashed stitching, gold thread line with hanging sewing-notion characters, shirt-button number board, warm-white emoji tiles.
STORY: MC imports the list and marks absentees; the spin names the first player; each turn the player picks a button, sees codename and emojis, guesses in 10 s, the Santa is revealed and comes up; the end screen celebrates and lists who gave to whom.
FIRST VIEWPORT: Thin host bar (title, turn count, undo, sound, restart). Below, per phase: setup title row with present count and gold spin button top right; pick = current player's name huge left, random button right, board filling the rest; clue/reveal centred card at projector scale.
FORM: Full-screen stage per phase, prototype flow. seed: none (pinned) "Reuse its CSS, SVG characters, elf, Vietnamese text and screen flow."
FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
