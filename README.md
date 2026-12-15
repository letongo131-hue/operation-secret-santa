# Operation Secret Santa

A Christmas gift game for about 50 people, in Vietnamese. Two separate parts:

| Part | Where | What |
|---|---|---|
| **A. Registration** | Google Apps Script web app, opened by QR code on phones | Guests enter a name and 3 emojis and get a secret codename |
| **B. Event app** | This folder, `python app.py` on the event laptop | The MC imports the list and runs the game on the projector. Works with no internet. |

The two parts never talk to each other: download a CSV from Part A and import it into Part B.

## Part A: registration

See [registration/README.md](registration/README.md) for the deployment steps. In short: paste `registration/Code.gs` into Apps Script, deploy it as a web app (execute as **Me**, access **Anyone**), and make the QR code from the `/exec` URL.

## Part B: event app

### Set up the laptop (once)

1. Install **Python 3.10 or newer** from python.org. On Windows, tick **Add python.exe to PATH** in the installer.
2. Copy this whole folder to the laptop.
3. Open the folder in VS Code (or a terminal) and run:

   ```
   python app.py
   ```

   (On Windows, `py app.py` also works.) The game opens in the browser at `http://127.0.0.1:8765/`. If that port is busy, the app picks the next free one and prints it.

There is nothing to install with pip. Fonts and sounds are built in.

### Rehearse

On the start screen, press **Dùng 50 tên mẫu để tập dượt** to load 50 invented names, then play a few turns. Press **Chơi lại từ đầu** twice to clear the game. To start a rehearsal from nothing, stop the app and delete `data/state.json`.

### On the event day

1. In the Google Sheet, open the `DangKy` tab and choose **File → Download → Comma-separated values (.csv)**. Do not open and re-save it in Excel, which can break emojis and Vietnamese accents.
2. Run `python app.py`. Press **Nhập danh sách CSV** (or **Nhập lại danh sách**) and choose the file. If a row has a problem, the app lists every error with its row number and imports nothing; fix the sheet, download again and re-import.
3. Check the emojis look right on this laptop. Windows shows country flags as two letters.
4. Click the names of anyone absent to cross them out. Add a late guest with **Thêm người đến muộn**; then show them their codename privately (not on the projector).
5. Connect the projector, press F11 for full screen, and press **Quay chọn người mở màn**.

Each turn: the player picks a button (or **Chọn ngẫu nhiên**) → press **Mở 3 emoji và đếm 10 giây** → press **Đoán đúng** or **Chưa đúng** → the Santa comes up with the gift → press the next button.

The start screen shows names only. Codenames and emojis appear only during a turn.

### If something goes wrong

- **Wrong button?** **Quay lại** in the top bar undoes one step.
- **Browser closed, laptop restarted, app stopped?** Run `python app.py` again. The game is saved after every step and resumes on the same turn. A running countdown starts again.
- **Start over?** **Chơi lại từ đầu**, then press it again to confirm. The player list and absences are kept.
- **Sound** can be muted with the speaker button in the top bar.

### Files

| Path | What |
|---|---|
| `app.py` | Local server (standard library only, listens on 127.0.0.1 only) |
| `game.py` | Game rules, no I/O |
| `importer.py` | CSV reading and checks |
| `static/` | The game screen: `index.html`, `style.css`, `app.js`, `fonts/` |
| `data/sample-players.csv` | 50 invented guests for rehearsals |
| `data/players.csv`, `data/state.json` | The real list and the saved game. They contain guests' names, so they are kept out of git. |
| `registration/` | Part A: `guest.html` and `Code.src.gs` are the sources, `build.py` makes `Code.gs` |
| `tests/` | `python -m unittest` runs every check (about 30 seconds) |
| `reference/` | The original prototype and Apps Script |

## How the game keeps the chain going

Every player after the first has just given their gift, so they cannot draw their own. Only the first player's gift could come out early and end the game, so it is always the last gift given: if someone picks its number earlier, the app silently swaps that number with another available one. Gifts have no number labels (the Santa brings the gift up in person), so nobody can notice.

The naughty elf appears exactly 5 times in a 50-person game (fewer in small groups), once in each fifth of turns 2 to N-2, and swaps the picked number for another available one.
