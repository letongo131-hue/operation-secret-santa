# Registration page (Part A)

`Code.gs` is generated. Edit `guest.html` (the page) or `Code.src.gs` (the server code), then run:

    python registration/build.py

## Deploy

1. Create a Google Sheet. Open **Extensions → Apps Script**.
2. Delete everything in `Code.gs` there and paste the whole of `registration/Code.gs`. Save.
3. **Deploy → New deployment → Web app**. Execute as: **Me**. Who has access: **Anyone**. Deploy and approve the permissions.
4. Copy the URL ending in `/exec`. Make the QR code from that URL.
5. Test with 2 or 3 phones (one iPhone, one Android) without signing in. Each should get a codename, and rows should appear in the `DangKy` tab.
6. If you change the code later: **Deploy → Manage deployments → Edit → Version: New version**, so the `/exec` URL stays the same.

## Before the event

With the `DangKy` tab open: **File → Download → Comma-separated values (.csv)**. Do not open and re-save it in Excel.
