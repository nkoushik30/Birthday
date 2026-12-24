# WishWithMe

WishWithMe turns your photos and birthday wishes into a gift someone can unwrap on their phone or computer. It includes twelve templates, a live RGB theme studio, an interactive gift, a photo gallery, a virtual cake, a personal letter, and a downloadable card. Each published surprise gets its own share link for 48 hours.

## Run locally

Use Node.js 22 or 24 and npm.

```bash
npm ci
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`. The landing page and template demos work immediately. Configure the creator password and session secret to open the creator. Connect a private Vercel Blob store to publish.

| Environment variable | Purpose |
| --- | --- |
| `BLOB_READ_WRITE_TOKEN` | Server-only read/write token from a **private** Blob store. Required locally unless OIDC is configured. Use a separate development store. |
| `ADMIN_PASSWORD` | Creator and management password, at least 12 characters. Use a long, unique password. |
| `SESSION_SECRET` | At least 32 characters of random data. Signs creator sessions and expiry claims. Keep it stable to preserve the HTTP 410 screen for existing expired links after cleanup. Rotating it invalidates sessions. |
| `CRON_SECRET` | At least 16 characters of random data, used as a bearer secret for cleanup. Workspaces can generate a separate 32-byte secret with `openssl rand -hex 32`. |
| `APP_ORIGIN` | Canonical HTTPS origin, such as `https://wishwithme.vercel.app`. Used for copy/share/QR links and origin validation. Loopback is inferred for local development. |
| `BLOB_STORE_ID` | Optional Vercel-managed variable. A connected Blob store can authenticate with Vercel OIDC on the deployed project in place of a read/write token. |

Leave secrets in `.env.local` or Vercel’s encrypted environment settings. Never use a `NEXT_PUBLIC_` prefix for these values. Use independent values for each deployment environment and avoid connecting preview deployments to production personal data.

## Deploy to Vercel

1. Commit the source and push it to a GitHub repository. For a new local repository, use `git init -b main`, `git add .`, and `git commit -m "Build WishWithMe"`. Add your empty GitHub repository as `origin` and push with `git push -u origin main`.
2. In Vercel, choose **Add New → Project**, import the GitHub repository, and choose **Next.js**. Use the repository root, the default install/build commands, and Node.js 22 or 24.
3. In the project’s **Storage** tab, create a **Blob** store and set its access to **Private**. Connect the store to the project. Use its generated OIDC configuration or set a private store’s `BLOB_READ_WRITE_TOKEN`. A public store cannot be used for this project.
4. In **Settings → Environment Variables**, configure the secrets above. Set `APP_ORIGIN` to the production domain. If the domain is assigned after the first deployment, set the variable and redeploy.
5. Deploy the project. Confirm recipients can open production links without Vercel Deployment Protection or a Vercel login. The application password continues to protect the creator and management routes.
6. In **Settings → Cron Jobs**, confirm Vercel registered `/api/cleanup`. The checked-in `vercel.json` schedules cleanup at 04:00 UTC daily. Vercel supplies the `CRON_SECRET` bearer header. Cron runs on production deployments. On Pro, you can change the expression to `0 * * * *` for hourly cleanup.

To manually verify the cleanup endpoint with an authorized deployment, load the environment variables locally and run:

```bash
curl --fail-with-body -H "Authorization: Bearer $CRON_SECRET" "$APP_ORIGIN/api/cleanup"
```

## Create and share a birthday

1. Open **Create a surprise** and sign in with the creator password.
2. Add a name, sender and message. Additional text, age, birthday and nickname are optional.
3. Add up to 10 photos total, counting the cover, gallery, gift photo and background. Browse or drag in JPEG, PNG, WebP or AVIF files. Choose an aspect ratio, zoom and reposition each crop. The app compresses photos to WebP and strips metadata. If you own or have permission to share background audio, choose an MP3 up to 4 MB.
4. Choose a template and wrapping. The RGB studio provides 19 independent colors plus opacity and atmosphere controls. Export or import a JSON theme, or save it as a preference in the current browser.
5. Try the interactive preview in the editor or open the full-screen live draft in a separate tab. Keep the creator tab open for the live draft.
6. Choose **Publish surprise**. Copy the link, send it using WhatsApp or the native share sheet, or download the QR code. Anyone with the link can view the surprise until expiry. Share it only with the intended audience.
7. Use **My surprises** to preview, copy, edit, duplicate or delete a surprise. Editing replaces the saved snapshot and keeps the original expiry. Duplicating opens a new draft with the existing configuration and photos. Publishing the duplicate creates a separately stored copy with a new identity and 48-hour window. Active surprises can be duplicated or edited before they expire.

## Storage and expiry

Published data exists in Vercel Blob. Each birthday folder uses the random part of its public ID as its storage key.

```text
birthdays/<random-key>/
  config.json
  cover.webp
  photo-01.webp
  gift-photo.webp
  background.webp
  music.mp3
  revisions/<random-revision>/…  # New or replaced media from edits
staging/<random-upload>/…       # Temporary validated uploads
```

`config.json` is a versioned snapshot containing text, dates, template, wrapping, all theme colors and properties, and private media paths. The server saves `createdAt` and `expiresAt` during publication using the server clock. Each share ID has a 144-bit random component and a signed publication timestamp, so the application can still identify a genuine expired link after its files have been removed. Birthdays and media are authorized with each request. Recipient responses use `no-store`. Images and audio are streamed through the app with no storage credentials or private Blob URLs sent to the client. The browser can keep copies of photos or cards it already received, including downloads made by a recipient.

Cleanup deletes expired configs and associated objects, abandoned staging uploads, and old unreferenced media. Config writes and deletes use ETags for concurrency safety. Uploads and edits use unique paths. If an upload or write is interrupted, an orphaned object can remain until cleanup. The 48-hour access boundary is independent of cleanup timing. Staging objects also have a one-day Blob TTL as a fallback. Published objects are removed by the cleanup job.

The in-process burst limit is a best-effort throttle per warm instance. It complements the single administrator password, same-origin checks and fixed per-request limits. For public landing traffic at higher volumes, configure Vercel Firewall policies and monitor Blob operations. People who already have an active link can share it onward.

## Plan limits

The checked-in configuration targets **Vercel Hobby** for personal use or **Pro** for commercial use or more usage. Hobby supports once-daily Cron within the scheduled UTC hour. Pro supports more frequent and more precise schedules. An expired link returns 410 at the access boundary even if daily cleanup has yet to run.

Vercel’s default request limit is 4.5 MB per function invocation. WishWithMe sends files individually and caps each request at 4,000,000 media bytes. Local crop inputs are capped at 35 MB and 40 megapixels, and WebP output is capped at 1,600 pixels on its longest side. The server independently validates and re-encodes public-facing images. Streamed responses use the application’s bandwidth and private Blob reads also consume Blob/CDN resources. The app declares up to 60 seconds for publication and 180 seconds for cleanup, within the documented 300-second Hobby Fluid Compute maximum. At higher volumes, review function concurrency and the cost of reading JSON configs and listing storage.

At verification time Hobby included 1 GB/month of Blob storage, 10 GB of Blob transfer, 10,000 simple operations and 2,000 advanced operations. Storage limits apply across the team’s usage as documented by Vercel. Uploads, copies and listings consume advanced operations. Blob becomes unavailable when Hobby limits are reached. Check the current limits and pricing before launch.

- [Vercel private Blob storage](https://vercel.com/docs/vercel-blob/private-storage)
- [Vercel Blob SDK reference](https://vercel.com/docs/vercel-blob/using-blob-sdk)
- [Vercel Blob usage and pricing](https://vercel.com/docs/vercel-blob/usage-and-pricing)
- [Vercel Function limits](https://vercel.com/docs/functions/limitations)
- [Vercel Cron usage and pricing](https://vercel.com/docs/cron-jobs/usage-and-pricing)

## Validate

```bash
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

The Playwright suite runs the production build against a local, test-only Blob HTTP fixture while using the official SDK in the application. It also advances a test clock to inspect the 410 response and verify physical cleanup. Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to use a system Chromium. Use a separate real private store for a Vercel smoke test after deployment. CI and the test fixture never need production secrets.

## Project map

- `app/` contains the public pages, creator and management pages, plus the API routes.
- `components/` contains the creator, theme studio, media editing, sharing, and the recipient journey.
- `data/templates.json` contains the twelve template defaults.
- `lib/storage.ts` implements private Blob storage, saves, edits, deletion, and cleanup.
- `proxy.ts` returns a styled 410 document for expired share URLs before rendering.
- `tests/` contains validation and browser tests, the isolated Blob fixture, and the test clock.
