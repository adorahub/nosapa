# NOSAPA
Local movie library and catalogue prototype. Use Node.js 24 and npm. In the extracted NOSAPA directory run

    node setup.mjs
    npm ci
    npm run build
    npm start

Open http://127.0.0.1:3000 on the same computer. The server only listens locally. Use Ctrl+C to stop. To restart run npm start.

## Add a film
Open .env.local in your editor (Ctrl+H shows hidden files in Ubuntu). Copy the value after ADMIN_KEY= into Manage library at the bottom of the site. Upload public/test.mp4 to try it. Choose a browser-compatible H.264/AAC MP4 under 5 GB, ideally fast-start. Use a portrait HTTPS poster you may display. Only publish licensed content. Downloads are optional. Disabling the button does not provide DRM. The first upload or feed result replaces the fictional demo catalogue. Delete your test listing after checking playback. Watchlist and resume positions stay in the same browser. Closing the page ends the admin session.

## Optional release listings
Set TMDB_TOKEN in .env.local to a TMDB API Read Access Token, restart and reload. The server requests the first page of Nigeria now-playing films at most hourly on catalogue access, retries failures after a minute and keeps the feed in memory. These are listings only. The API needs internet access. TV episodes can be uploaded individually with season and episode in the title. There is no supplier integration or automatic video licensing. Confirm commercial terms and add required TMDB branding before public use.

## Deployment limits
The Next.js API uses local media/ storage. Back up that folder. Keep .env.local out of source control. This is a private test installation, not designed for public uploads or serverless deployment. Before public release add persistent object storage and backups, robust authentication, rate limits, file validation and transcoding, territorial rights enforcement, HTTPS, privacy and copyright processes. No ad network, analytics, social publishing, cloud database or payments are connected.

## DownloadWella
In Manage library choose + DownloadWella for a new title, or Link beside a TMDB result. Paste an authorized HTTPS download page, verify it manually and save. The external button opens that page in another tab. Edit or delete the listing to change or remove the link. The host check does not verify file availability or rights. No automated source discovery or provider account is included.

## YouTube
Choose Manage library → + YouTube. Enter the title, format, year and YouTube share URL, confirm permission and save. Leave the poster blank for the YouTube thumbnail. You can also select Link on an imported listing and change Source to YouTube. Cards and featured links go directly to YouTube. No video is copied. Check the video is available to viewers before publishing.

## Vercel preview
Import adorahub/nosapa with the Next.js preset, repository root and default output. Use npm run build. No environment variables are required for the demo catalogue. Leave ADMIN_KEY unset on Vercel until durable storage is connected. Both uploaded videos and external link records currently need a writable persistent filesystem. TMDB_TOKEN is optional for cinema listings and must stay server-side.

## Supabase movie listings
NOSAPA uses a private nosapa schema in a shared Supabase project. The public catalogue endpoint is configured by default. SUPABASE_URL overrides it for another deployment. Use the Edge Functions secret TMDB_TOKEN for the TMDB API Read Access Token. Never put it in the repository. The cache refreshes on demand. Failed requests fall back to saved or demo titles.

For a fresh project apply only the NOSAPA migration, then deploy catalogue with the included function configuration. Avoid resetting a shared database. Only published nosapa.movie_links records matching a TMDB movie ID are displayed. YouTube takes priority if both links exist. Admin edits still use local storage.
