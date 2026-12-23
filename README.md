# Operation Secret Santa

A Christmas gift game for about 50 people, in Vietnamese. A static website on **GitHub Pages** with a free **Supabase** database:

| Page | Address | Who |
|---|---|---|
| **Sign-up** | `https://<you>.github.io/<repo>/` (the QR code on the gift table) | Guests confirm they take part and keep or change their 3 suggested emojis |
| **MC screen** | `…/mc.html` (needs the MC password) | The MC runs the game on the projector at 12:30 |
| **Demo** | `…/demo.html` | Anyone can try everything first, with a step-by-step guide. Invented names only; nothing is saved. |

## How the day works

1. From 8:00, people bring their gift to the shared table and scan the QR code.
2. They type their full name (accents optional; a nickname like "Leo" also works). The app shows their 3 suggested emojis and the riddle behind them.
3. They keep the emojis or change them, then press **Xác nhận tham gia**. Only confirmed people are in the game. They get a secret codename to screenshot.
4. At 12:30 the MC opens the MC screen, crosses out anyone absent and presses **Quay chọn người mở màn**.

People not on the list can still join with their own name and emojis. The MC can add a late guest with **Thêm người đến muộn**.

## Set up (once, about 15 minutes)

### 1. The database (Supabase)

1. Go to supabase.com, **Sign in with GitHub**, and create a new project (free plan; pick the Singapore region; save the database password somewhere, you will not need it here).
2. Open **SQL Editor → New query**, paste the whole of `supabase/setup.sql`, and press **Run**. Run it again after every update of this project: it keeps sign-ups, the list and the password.
3. New query again: paste `supabase/danh-sach.sql` (your list, made from `data/danh-sach.tsv`) and **Run**. For a rehearsal you can use `supabase/danh-sach-mau.sql` (12 invented people) instead.
4. Set the MC password: new query, paste this line with your own password, and **Run**:

   ```sql
   update settings set mc_hash = extensions.crypt('your-password', extensions.gen_salt('bf')) where id = 1;
   ```

5. **Find your keys** (see below) and keep the Project URL and the public key for the next part.

#### Find your keys

- **Project URL:** in your project, press **Connect** at the top, or open **Project Settings → Data API**. It looks like `https://abcdefgh.supabase.co`.
- **Public key:** open **Project Settings → API Keys**. Copy the **Publishable key** (starts with `sb_publishable_`). If you only see the **Legacy API keys** tab, copy the **anon public** key (starts with `eyJ`). Either works.
- **Never** use the **Secret key** (`sb_secret_…`) or the **service_role** key on the website: they skip every protection.

### 2. The website (GitHub Pages)

1. Put this folder in a GitHub repository (it must be public for free GitHub Pages; your real list is not in it, see below).
2. On GitHub, open `docs/config.js`, press the pencil, paste your Project URL and anon key, and commit.
3. **Settings → Pages → Build and deployment → Deploy from a branch → Branch: main, folder: /docs → Save.** After a minute the site is at `https://<you>.github.io/<repo>/`.
4. Open `…/mc.html`, enter the password, press **Mã QR** in the top bar, and print it (or screenshot it). It holds two codes: sign-up, and the demo.
5. Share the demo link `…/demo.html` in the company chat before the day.
6. **Test** with your own phone. To remove test sign-ups, in Supabase **Table Editor → registrations**, delete the rows. If you started a test game, press **Chơi lại từ đầu** twice on the MC screen.

To change the list later, edit `data/danh-sach.tsv`, run `node tools/list-to-sql.js data/danh-sach.tsv > supabase/danh-sach.sql`, and run that file in the SQL Editor. Confirmations are kept.

## At 12:30 (MC)

- Open `…/mc.html` on the projector laptop and press F11. The lobby, "Trụ sở Đặc vụ Santa", shows Agent Santa, the count, the sign-up QR code ("Mật lệnh"), everyone who has confirmed (as agent ID badges, gliding slowly when there are more than fit) and who on the list has not. It updates the moment someone confirms, with a "Chào mừng … đã gia nhập!" greeting.
- Someone absent or confirmed by mistake: click their name and confirm. They go back to "Chưa xác nhận" and can scan again to rejoin.
- Press **Bắt đầu trò chơi**. A 6-step walkthrough plays one example turn with "Hiếu Thứ Hai" so you can explain the rules to the room (→ and ← keys also work). Then choose who opens: **Quay ngẫu nhiên**, or click a name.
- Each turn: the player picks a button (or **Chọn ngẫu nhiên**) → **Mở 3 emoji và đếm 10 giây** → at 5 seconds left the department hint appears by itself → **Đoán đúng** or **Chưa đúng** → the reveal shows the Santa and decodes the emoji riddle → the Santa hands over the gift → next.
- Someone busy with a customer when it's their turn? Press **Đổi người chơi**, search the name of someone else who hasn't played yet (accents optional) and click it. That person plays now; the one who was busy is shown as "Chờ đến lượt ngay sau" and plays right after. Nobody can draw their own gift, and the last gift is never the last player's own.
- **Quay lại** undoes one step. **Chơi lại từ đầu** (press twice) clears the game but keeps every confirmation.
- Every step is saved in the database. If the laptop or browser restarts, open the MC screen again: it resumes on the same turn. Keep only one MC screen open; a second one is refused if it is out of date.

The lobby shows names only. Codenames and emojis appear only during a turn.

## Good to know

- **Internet is needed** on the MC laptop and on guests' phones. Have a phone hotspot ready.
- **Instant lobby updates** use Supabase Realtime (public broadcast channel `oss-lobby`, which carries no names). It is on by default. If the lobby only updates once a minute, check **Project Settings → Realtime** and allow public access.
- **Supabase pauses free projects after a week without use.** Open your project in Supabase the day before the event (and run a test sign-up) to wake it.
- **Suggested emojis can be peeked:** someone who types a colleague's full name before that colleague confirms will see their suggestion. Ask people to type only their own name.
- **What the public can and cannot do:** the website's key only allows the six game functions. Guests cannot read the list or other people's sign-ups. The MC functions need the password. The game rules run in the MC's browser, so the MC laptop holds the answers: do not open its developer tools on the projector.
- **Your real list stays private:** `data/danh-sach.tsv` and `supabase/danh-sach.sql` are in `.gitignore`, so they never go to GitHub. They live only on your computer and in Supabase.
- **Windows** shows some emojis differently and country flags as two letters. Check the MC laptop before the day.
- Sign-up closes automatically when the MC starts the game. After that, add people from the MC screen (reset first).

## For developers

```bash
node build.js                     # src/ -> docs/ (index.html, mc.html, demo.html; config.js is never overwritten)
npm install                       # only for the tests (the pg client)
node --test tests/*.test.js       # game rules, plus the SQL on a local PostgreSQL (skipped if none)
node tests/e2e/serve.js 8790      # local preview with a local PostgreSQL (MC password: thu)
node tests/e2e/walk.js            # click through everything in a browser (needs Playwright)
```

The database tests and the preview use `OSS_PG` (an admin connection URL to a local PostgreSQL 14+).

| Path | What |
|---|---|
| `supabase/setup.sql` | Tables and the five functions the website may call |
| `tools/list-to-sql.js` | Turns the organiser's tab-separated list into `supabase/danh-sach.sql` |
| `src/game.js` | Game rules and name matching, used by the MC screen and the demo |
| `src/guest.html`, `guest-ui.js`, `guest.css` | Sign-up page |
| `src/mc.html`, `mc-ui.js`, `mc.css` | MC screen |
| `src/demo.html`, `demo-ui.js`, `demo.css` | Demo with guide |
| `src/shared.js` | Characters, icons, emoji list, sounds, database calls |
| `src/vendor/qrcode.js` | QR code generator (Kazuhiko Arase, MIT) |
| `docs/` | The built website that GitHub Pages serves |
| `data/danh-sach-mau.tsv` | An invented 12-person list for rehearsals |
| `reference/` | The original prototype, Apps Script and first handoff |

The chain rule: the Santa who just gave plays next, so the first player's gift must come out last. If someone picks it early, the app silently swaps that number with another available one. The naughty elf swaps a pick 5 times in a 46-person game (fewer in small groups).
