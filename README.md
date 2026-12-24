# WishWithMe

WishWithMe turns your photos and birthday wishes into a gift someone can unwrap on their phone or computer. It includes twelve templates, a live RGB theme studio, an interactive gift, a photo gallery, a virtual cake, a personal letter, and a downloadable card. Each published surprise gets its own share link for 48 hours.

## Run locally

Use Node.js 22 or 24 and npm.

```bash
npm ci
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`. The landing page and template demos work immediately. Configure the creator password and session secret to open the creator. Connect MongoDB Atlas to publish.

| Environment variable | Purpose |
| --- | --- |
| `MONGODB_URI` | Server-only Atlas connection string. Set it to the Drivers connection URI for your database user, including the database password. |
| `MONGODB_DATABASE` | Application database name. Defaults to `wishwithme`. Use a separate database name for preview deployments. |
| `ADMIN_PASSWORD` | Creator and management password, at least 12 characters. Use a long, unique password. |
| `SESSION_SECRET` | At least 32 characters of random data. Signs creator sessions and expiry claims. Keep it stable to preserve the HTTP 410 screen for existing expired links after cleanup. Rotating it invalidates sessions. |
| `CRON_SECRET` | At least 16 characters of random data, used as a bearer secret for cleanup. Workspaces can generate a separate 32-byte secret with `openssl rand -hex 32`. |
| `APP_ORIGIN` | Canonical HTTPS origin, such as `https://wishwithme.vercel.app`. Used for copy/share/QR links and origin validation. Loopback is inferred for local development. |

Leave secrets in `.env.local` or Vercel’s encrypted environment settings. Never use a `NEXT_PUBLIC_` prefix for these values. Use independent values for each deployment environment and avoid connecting preview deployments to production personal data.

## Connect MongoDB Atlas

1. In MongoDB Atlas, create or select a project. Open **Database → Create** and create a cluster. A Free cluster is suitable for small personal use. Pick a region close to the Vercel function region.
2. Under **Database & Network Access → Database Users**, create a database user with password authentication. Grant the built-in `readWrite` role scoped to the **`wishwithme`** database. This password is separate from the WishWithMe creator password. If you choose a different database name, use it consistently in the user’s role and `MONGODB_DATABASE`.
3. Under **Network Access → IP Access List**, allow the client IP for local testing or your deployment’s static egress IPs. Standard Vercel deployments may use dynamic egress. If you choose Atlas’s `0.0.0.0/0` entry for a dynamic deployment, it permits connections from any network and relies on Atlas authentication and TLS. Use a strong database password and the scoped role.
4. Return to the cluster and select **Connect → Drivers → Node.js**. Copy the `mongodb+srv://…` string. Substitute your database username and its password for any placeholders. URL-encode reserved characters in the password. The cluster host must come from the Atlas-provided URI.
5. Locally, put the full URI in **`.env.local`** as `MONGODB_URI` and set `MONGODB_DATABASE=wishwithme`. In Vercel, add the same two names under **Settings → Environment Variables** and redeploy. Editing `.env.example` does not configure either environment.
6. The application creates the `wishwithme` database, the `birthdays` and `birthday_media` collections, and their indexes on the first database connection. There is no need to create these manually. Sign in, open **My surprises**, and publish a test birthday to check the connection.

```dotenv
MONGODB_URI=mongodb+srv://YOUR_DB_USER:YOUR_ENCODED_DB_PASSWORD@YOUR_ATLAS_HOST/?retryWrites=true&w=majority
MONGODB_DATABASE=wishwithme
```

Keep the actual URI out of Git and chat. If you use a local MongoDB server for development, use a replica set. MongoDB transactions require a replica set or a sharded cluster.

## Deploy to Vercel

1. In Vercel, open your existing **Birthday** project. In **Settings → Git**, confirm the linked repository is `nkoushik30/Birthday` and the production branch is `main`. If you have no project yet, choose **Add New → Project** and import that repository as a Next.js project using the repository root and Node.js 22 or 24.
2. In Vercel **Settings → Environment Variables**, set the production values from the table above, including `MONGODB_URI`, `MONGODB_DATABASE`, `ADMIN_PASSWORD`, `SESSION_SECRET`, `CRON_SECRET`, and `APP_ORIGIN`. Use the intended production URL for `APP_ORIGIN`.
3. Create a Vercel access token with access to the team that owns the Birthday project. Obtain the project ID in **Project Settings → General** and the team ID in **Team Settings → General**. You can also link your local checkout with `npx vercel@69.10.0 link`, select the existing Birthday project, and read `projectId` and `orgId` from the generated `.vercel/project.json`.
4. In GitHub **Birthday → Settings → Secrets and variables → Actions**, create the following repository secrets. You can alternatively put the secrets in a GitHub environment named `production`.

   | GitHub Actions secret | Value |
   | --- | --- |
   | `VERCEL_TOKEN` | The Vercel access token |
   | `VERCEL_ORG_ID` | The Vercel team ID or the linked project’s `orgId` |
   | `VERCEL_PROJECT_ID` | The Birthday Vercel project ID |

5. In GitHub **Actions → Verify and deploy to Vercel**, choose **Run workflow** on `main`. Future pushes to `main` deploy after linting, type checks, unit tests, and the production build pass. Pull requests run the same checks with no deployment access. The production job links to the deployment it creates. The `git.deploymentEnabled` setting in `vercel.json` disables Vercel’s parallel Git-triggered deployments so GitHub Actions is the deployment source.
6. Check the production URL and confirm recipients can open share links without a Vercel login. In **Settings → Cron Jobs**, confirm Vercel registered `GET /api/cleanup`. The checked-in schedule runs daily at 04:00 UTC with the `CRON_SECRET` bearer header. On Pro, you can choose hourly cleanup with `0 * * * *`.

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

MongoDB Atlas is the only server storage. `birthdays` stores each versioned snapshot. `birthday_media` stores each image or audio file in a separate document with its own expiry. Each upload is capped at 4 MB, below MongoDB’s 16 MiB document limit. A transaction commits the settings and files together. Editing uses revision checks and preserves the original expiry. Deleting a birthday removes its settings and associated media in one transaction.

Each share ID has a 144-bit random component and a signed publication timestamp. The server saves `createdAt` and `expiresAt` in the birthday record and stops serving the page and media when its clock reaches the expiry. The signed timestamp lets the app keep returning HTTP 410 after the database deletes the record. Recipient responses use `no-store`. Only the server connects to Atlas. A recipient can keep any photos or cards they already downloaded.

The protected `GET /api/cleanup` API removes birthday records and associated media whose expiry is at or before the current server time. It also removes expired staged uploads. It returns the number of birthday and media records deleted during the call. MongoDB TTL indexes on both collections independently remove the same expired records in the background, so the API can report zero if Atlas has already cleaned them up. Physical cleanup can lag behind the access cutoff.

The in-process burst limit is a best-effort throttle per warm instance. It complements the single administrator password, same-origin checks and fixed per-request limits. For public traffic at higher volumes, configure Vercel Firewall policies and monitor Atlas usage.

A former Blob-based deployment needs a fresh publish to move an existing surprise to Atlas. This version does not read old Blob data.

## Plan limits

The checked-in configuration targets **Vercel Hobby** for personal use or **Pro** for commercial use or more usage. Hobby supports once-daily Cron within the scheduled UTC hour. Pro supports more frequent and more precise schedules. An expired link returns 410 at the access boundary even if daily cleanup has yet to run.

Vercel’s default request limit is 4.5 MB per function invocation. WishWithMe sends files individually and caps each request at 4,000,000 media bytes. Local crop inputs are capped at 35 MB and 40 megapixels, and WebP output is capped at 1,600 pixels on its longest side. The server independently validates and re-encodes public-facing images. Media responses use the application’s bandwidth. The Atlas cluster also has storage, connection and transfer limits. The app declares up to 60 seconds for publication and 180 seconds for cleanup, within the documented 300-second Hobby Fluid Compute maximum. At higher volumes, review function concurrency and the cost of reading JSON configs and listing storage.

Review Atlas’s limits for the selected cluster tier, especially total storage and concurrent connections. The Atlas Free tier is suitable for a small number of personal surprises.

- [Connect an application to Atlas](https://www.mongodb.com/docs/atlas/connect-your-application/)
- [Atlas Free cluster limits](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/)
- [MongoDB TTL indexes](https://www.mongodb.com/docs/manual/core/index-ttl/)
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

The Playwright suite uses the official MongoDB driver and starts a real, disposable, single-node MongoDB replica set on loopback for the production build. Install `mongod` (MongoDB 8.0 recommended), or point `MONGOD_BINARY` to its executable before running the suite. The test clock simulates 48 hours passing and the suite inspects the database after cleanup. Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to use system Chromium. A Vercel smoke test requires an Atlas database user and the Atlas network access configuration.

## Project map

- `app/` contains the public pages, creator and management pages, plus the API routes.
- `components/` contains the creator, theme studio, media editing, sharing, and the recipient journey.
- `data/templates.json` contains the twelve template defaults.
- `lib/storage.ts` implements MongoDB storage, saves, edits, deletion, and cleanup.
- `proxy.ts` returns a styled 410 document for expired share URLs before rendering.
- `tests/` contains validation and browser tests, the isolated MongoDB replica set, and the test clock.
