# Operation Secret Santa: handoff for Claude Code

## 1. Goal

A Christmas gift game for about 50 people at a garment company. Everything guests see is in **Vietnamese**. It has two separate parts:

| Part | Where it runs | Who uses it | Job |
|---|---|---|---|
| **A. Registration** | Public, opened by QR code | Guests, on phones, before the event | Enter name + 3 emojis, receive a secret codename |
| **B. Event app** | Local, `python app.py` from VS Code | Host, on a laptop with a projector | Import the collected data and run the game |

The parts never talk to each other. The host downloads a CSV from part A and imports it into part B. **Part B must work with no internet.**

## 2. Reference files

Put these in `reference/`. They are a working prototype, not the final structure.

- `prototype.html`: the full single-file game and guest page. Reuse its CSS, SVG characters, elf, Vietnamese text and screen flow. Run it in a browser to see the expected behaviour.
- `Operation Secret Santa - Code.txt`: Google Apps Script with registration **and** an online host screen. Only the registration half is still needed.

Status: the prototype's game logic passed simulated games of 2 to 64 players, and a full 50-turn game was clicked through in a browser. The Apps Script was tested only against mocked Google services, **never on a real Google deployment**.

## 3. Target structure

```
operation-secret-santa/
  handoff.md
  README.md               setup and event-day steps
  app.py                  local server, opens the browser
  game.py                 pure game rules, no I/O
  importer.py             CSV parsing and validation
  static/                 index.html, style.css, app.js, fonts/
  data/                   players.csv, state.json (git-ignored)
  tests/                  test_game.py, test_importer.py
  registration/Code.gs    Apps Script, guest page only
  reference/              the two files above
```

Suggested stack: Python 3.10+, standard library only (`http.server`, `csv`, `json`, `unittest`), plain HTML/CSS/JS. With no packages to install, less can fail on event day. Bind to `127.0.0.1` only.

## 4. Part A: registration

Start from the reference script and remove everything for the host: the `?host=` view, `MA_HOST`, `layDanhSach`, `luuTranCo`, `taiTranCo`, the `TranCo` sheet, and the demo and host code in the embedded page.

Keep this behaviour:

- The guest enters a name (max 40 characters) and exactly 3 emojis, from the grid or the phone keyboard. Obvious emojis are allowed.
- The guest gets a random unused codename and is told to take a screenshot and keep it secret.
- A duplicate name is refused, with a message asking the guest to add their family name.
- `LockService` protects against simultaneous sign-ups. Leading `= + - @` is stripped from names so they cannot become sheet formulas.
- Guests never see a number, another guest's data or the sheet.
- Emojis inside the embedded HTML stay as `\u{...}` escapes, as a precaution against Apps Script mangling them.

Deploy as a web app: execute as **Me**, access **Anyone**. Make the QR code from the `/exec` URL.

Sheet `DangKy`, with this exact header:

```csv
Thời gian,Tên,Mã mật danh,Emoji 1,Emoji 2,Emoji 3
15/12/2026 10:00:00,Lan Anh,0,😀,🌸,🧋
```

Export with **File → Download → Comma-separated values** while the `DangKy` tab is open.

## 5. Codenames

`Mã mật danh` is an integer from 0 to 63. **The order of these lists must be identical in both parts**, or guests will see a different codename at the event.

```python
SHAPES = ["Cúc Áo", "Cuộn Chỉ", "Găng Tay", "Mũ Len", "Cuộn Len", "Thước Dây", "Chiếc Nơ", "Chiếc Vớ"]
MOODS  = ["Nhí Nhảnh", "Bí Ẩn", "Hảo Ngọt", "Mơ Mộng", "Lém Lỉnh", "Ngủ Nướng", "Hay Cười", "Tinh Nghịch"]

def codename(c):
    return f"Điệp viên {SHAPES[c // 8]} {MOODS[c % 8]}"
```

The shape also selects the SVG character, and the mood selects its colour. See `ART` and `COL` in the prototype.

## 6. Part B: import

- Import through a button on the start screen. Keep a copy as `data/players.csv`.
- Read with `encoding="utf-8-sig"` and match columns by header name, not position.
- Check each row: name present, 3 emojis, codename 0 to 63, no duplicate names or codenames. Show errors in Vietnamese with the row number, and import nothing until they are fixed.
- Let the host add a late guest by hand: name + 3 emojis, with an unused codename assigned.
- Let the host tap names to mark people absent before starting.
- The start screen may be on the projector: **show names only, never codenames or emojis**.
- Include a sample CSV with 50 invented names for rehearsals.

## 7. Game rules

1. At the start, each present player gets a secret number from 1 to N, shuffled.
2. The system picks the first player at random, with a short name-spinning animation. This is the only random player selection.
3. The current player picks an available number or presses **Chọn ngẫu nhiên**.
4. The screen shows the number, codename and 3 hidden emojis. The host presses one button to reveal the emojis and start a **10-second** countdown.
5. The player gets one guess. The host presses **Đoán đúng** or **Chưa đúng**, also possible before time runs out.
6. The Secret Santa's name is revealed, and they come up and hand over the gift **in both cases**. A correct guess also wins a small gift.
7. That Secret Santa is the next player.
8. The game ends when all N gifts have been given.

### The chain must not close early

Every player after the first has just given their gift, so they cannot pick their own. The only problem is the **first player's gift**: if it came out early, play would return to someone who has already played and the game would stop.

- The first player's gift must always be the last one given.
- If someone picks its number earlier, **silently swap that number** with another available player's number, then continue. Show nothing: a rejection would reveal whose gift it is.
- This also stops the first player from getting their own gift.

Gifts carry no number labels, because the Secret Santa brings the gift up in person. That is why the silent swap is safe.

### Naughty elf

- Appears **exactly 5 times** in a 50-person game, spread out and unpredictable. Divide turns 2 to N-2 into 5 equal sections and pick one random turn in each.
- For small groups, use `min(5, max(0, (N - 2) // 3))` appearances.
- It swaps the picked number for another available one and shows both. It never lands on the first player's gift.

### Reference logic

```python
def choose(g, num=None):
    left = [i for i, p in enumerate(g.players) if not p.done]
    ok = [i for i in left if i != g.first] if len(left) > 1 else left
    if num is None:
        num = g.players[random.choice(ok)].num
    target = next(i for i in left if g.players[i].num == num)  # reject unavailable numbers
    others = [i for i in ok if i != target]
    g.swapped_from = None
    if g.turn in g.elf_turns and others:
        g.swapped_from = num
        target = random.choice(others)
    elif target not in ok:                                     # first player's gift
        other = random.choice(ok)
        a, b = g.players[other], g.players[target]
        a.num, b.num = b.num, a.num
        target = other
    g.target = target
    g.phase = "clue"
```

Phases: `setup → pick → clue → reveal → pick … → end`

## 8. Server and state

- Python owns the game state. The browser displays it and sends actions.
- Send the browser only what the current screen needs. Never send the number-to-person mapping, the elf turns or the first player's special status.
- Save `data/state.json` after every action: write a temporary file, then `os.replace`. Restarting the app or refreshing the browser must resume the same turn. A countdown may restart.
- Reject actions that do not match the current phase, so a double click cannot skip a turn.
- Suggested endpoints: `GET /api/state`, and `POST` for `/api/import`, `/api/player`, `/api/attendance`, `/api/start`, `/api/choose`, `/api/answer`, `/api/next`, `/api/undo`, `/api/reset`.
- **Undo** goes back one step. **Reset** needs a second click and keeps the player list.

## 9. Look and sound

Theme: **Bí mật ở Xưởng May Giáng Sinh** (Secrets of the Christmas Sewing Workshop). Keep the title "Operation Secret Santa" in English. It should feel like a party in a toy-like sewing room, with no talk of work, targets or productivity.

- Colours: felt red `#a81c2b`, dark red `#7d101d`, green `#0f4a3c`, gold `#ffc94a`, warm white `#fffaf2`, text `#34110f`.
- The number board is a grid of coloured shirt buttons. A used button leaves a dashed outline.
- Fonts: Baloo 2 for headings, Be Vietnam Pro for text. **Bundle them in `static/fonts/`**, since the prototype loads them from Google.
- Sounds are generated with Web Audio, so there are no audio files. Include a mute button.
- The main buttons on every screen must fit at 1280×720 without scrolling. Respect `prefers-reduced-motion`.
- Keep the collapsible MC rules and the "Những ai còn trong vòng nghi vấn?" list of remaining names. Keep the end screen showing who gave to whom.

## 10. Watch out for

- Windows does not display country-flag emojis as flags; they appear as two letters. Check the imported emojis on the actual event laptop.
- Opening and re-saving the CSV in Excel can damage emojis or Vietnamese accents. Import the file straight from Google Sheets.
- Treat names and emojis as text and escape them before putting them in HTML.
- Use `encoding="utf-8"` for every file operation; the Windows default may differ.
- `players.csv` and `state.json` contain guests' names. Keep them out of git.

## 11. Done when

- [ ] 1,000+ simulated games for N = 2, 3, 12, 50 and 64, including one that always picks the first player's number: everyone plays once, every gift is given once, nobody gets their own, and the first player's gift is last.
- [ ] The elf appears exactly 5 times in every 50-player game.
- [ ] Import tests cover a good file, a BOM, missing emojis, duplicates, a bad codename and reordered columns.
- [ ] Stopping and restarting the app mid-game resumes the same turn.
- [ ] A full 50-player game works in the browser with Wi-Fi off.
- [ ] No API response reveals an upcoming Secret Santa.
- [ ] Registration works on a real iPhone and a real Android phone without signing in, and its CSV imports with matching codenames.

## 12. Build order

1. `registration/Code.gs`, because guests need it first. The owner deploys it and tests it with 2 or 3 phones.
2. `game.py` and its tests.
3. `importer.py`, its tests and the sample CSV.
4. `app.py` with saving and resuming.
5. `static/`, ported from the prototype.
6. `README.md`, then a full offline rehearsal on the event laptop.

## 13. Open questions for the owner

- What is the event date, and when does registration close?
- Is the event laptop Windows or Mac, and which Python version does it have?

## 14. First prompt for Claude Code

> Read handoff.md and the files in reference/. Build the project in the order in section 12. Start with registration/Code.gs, then stop so I can deploy and test it. After that, build the local event app and run every check in section 11 that you can run here.
