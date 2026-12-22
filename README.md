# Operation Secret Santa

A Christmas gift game for about 50 people, in Vietnamese. One online app (Google Apps Script + a Google Sheet) with three pages:

| Page | Address | Who |
|---|---|---|
| **Sign-up** | `…/exec` (the QR code on the gift table) | Guests confirm they take part and keep or change their 3 suggested emojis |
| **MC screen** | `…/exec?v=mc` (needs the MC password) | The MC runs the game on the projector at 12:30 |
| **Demo** | `…/exec?v=demo` | Anyone can try the whole thing first, with a step-by-step guide. Invented names only; nothing is saved. |

## How the day works

1. From 8:00, people bring their gift to the shared table and scan the QR code.
2. They type their full name. The app finds them in the list and shows their 3 suggested emojis (with the riddle behind them).
3. They keep the emojis or change them, then press **Xác nhận tham gia**. Only confirmed people are in the game. They get a secret codename to screenshot.
4. At 12:30 the MC opens the MC screen, crosses out anyone absent and presses **Quay chọn người mở màn**.

People not on the list can still join with their own name and emojis. The MC can add a late guest with **Thêm người đến muộn**; a listed person added by the MC gets their suggested emojis automatically.

## Set up (once, about 10 minutes)

1. **Create a Google Sheet.** Rename the first tab to `DanhSach`.
2. **Paste the list.** Open `data/danh-sach.tsv` (or your own table), select everything, copy, and paste into cell A1 of `DanhSach`. The first row must be the header: `#`, `Tên`, `Emoji`, `Giải thích`, `Bộ phận (gợi ý)`. Emojis go in one cell, 3 together.
3. **Add the code.** In the sheet: **Extensions → Apps Script**. Delete what is in `Code.gs`, paste the whole of `dist/Code.gs`, and save.
4. **Set the MC password.** In Apps Script: **Project Settings (gear) → Script properties → Add script property**. Property `MAT_KHAU_MC`, value: your password.
5. **Deploy.** **Deploy → New deployment → Web app**. Execute as: **Me**. Who has access: **Anyone**. Press Deploy and allow the permissions. Copy the URL ending in `/exec`.
6. **Make the QR codes.** Open `<url>?v=mc`, enter the password, press **Mã QR** in the top bar, and print it (or screenshot it). It holds two codes: sign-up, and the demo.
7. **Share the demo** link `<url>?v=demo` in the company chat before the day so people can try it.
8. **Test.** Sign up with your own phone, check the row in the `DangKy` tab, then delete that row. If you started a test game, press **Chơi lại từ đầu** twice.

When you change the code later: **Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy**. The URL stays the same.

## At 12:30 (MC)

- Open `<url>?v=mc` on the projector laptop, press F11 for full screen. The list of confirmed people updates every 15 seconds. **Chưa xác nhận** shows who on the list has not confirmed yet.
- Click a name to mark someone absent. Press **Quay chọn người mở màn**.
- Each turn: the player picks a button (or **Chọn ngẫu nhiên**) → **Mở 3 emoji và đếm 10 giây** → optional **Gợi ý bộ phận** → **Đoán đúng** or **Chưa đúng** → the reveal shows the Santa and decodes the emoji riddle → the Santa hands over the gift → next.
- **Quay lại** undoes one step. **Chơi lại từ đầu** (press twice) clears the game but keeps everyone's confirmation.
- The game is saved in the sheet after every step. If the laptop or browser restarts, open the MC page again: it resumes on the same turn.

The start screen shows names only. Codenames and emojis appear only during a turn.

## Good to know

- **Internet is needed** on the MC laptop and on guests' phones. Check the venue Wi-Fi or have a phone hotspot ready.
- **Suggested emojis are not secret from someone determined:** anyone who opens the sign-up page and types a colleague's full name before that colleague confirms will see their suggestion. Ask people to type only their own name.
- **Windows** shows some emojis differently and country flags as two letters. Check the MC laptop before the day.
- Sign-up closes automatically when the MC starts the game. After that, add people from the MC screen (reset first).
- The sheet tabs: `DanhSach` (your list), `DangKy` (confirmations, one row per person), `TranCo` (hidden, the saved game). Do not rename them.

## For developers

```bash
node build.js                     # src/ -> dist/Code.gs (pure ASCII, emojis escaped)
node --test tests/*.test.js       # game rules + server code against a fake Google Sheet
node tests/e2e/serve.js 8790      # local preview of all three pages (MC password: thu)
node tests/e2e/walk.js            # click through everything in a browser (needs Playwright)
```

| Path | What |
|---|---|
| `src/server.gs` | Apps Script server: pages, sign-up, MC actions, saving |
| `src/game.js` | Game rules, shared by the server and the demo |
| `src/guest.html`, `guest-ui.js`, `guest.css` | Sign-up page |
| `src/mc.html`, `mc-ui.js`, `mc.css` | MC screen |
| `src/demo.html`, `demo-ui.js`, `demo.css` | Demo with guide |
| `src/shared.js` | Characters, icons, emoji list, sounds |
| `src/vendor/qrcode.js` | QR code generator (Kazuhiko Arase, MIT) |
| `dist/Code.gs` | The built file to paste into Apps Script |
| `data/danh-sach-mau.tsv` | An invented 12-person list for rehearsals. The real list (`data/danh-sach.tsv`) is kept out of git. |
| `reference/` | The original prototype, Apps Script and first handoff |

The chain rule: the Santa who just gave plays next, so the first player's gift must come out last. If someone picks it early, the app silently swaps that number with another available one. The naughty elf swaps a pick 5 times in a 46-person game (fewer in small groups).
