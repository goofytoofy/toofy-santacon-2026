# Toofy SantaCon

A small shared naughty/nice leaderboard for GitHub Pages, using Supabase for anonymous browser identities, shared storage, and live updates.

## Files

- `index.html` — page structure
- `styles.css` — festive responsive styling
- `app.js` — leaderboard, anonymous sign-in, and scoring behavior
- `config.js` — your Supabase project URL and anon/public key
- `supabase-schema.sql` — database setup script
- `workshop-background.png` — generated blank Santa's workshop / parchment background

## No local packages or build tools required

This is a static website. It uses Supabase JS v2 from jsDelivr, so you do not need Node.js, npm, React, or a bundler. A normal internet connection is needed to load Supabase JS and Google Fonts.

## Supabase setup

1. Create a free project at https://supabase.com/.
2. In the Supabase dashboard, enable **Anonymous Sign-Ins**. Depending on the dashboard layout, look under **Authentication → Providers** or **Authentication → Sign In / Providers**.
3. Open **SQL Editor**, create a new query, paste all of `supabase-schema.sql`, and run it.
4. Open **Project Settings → API** (sometimes shown as **Data API / API Keys**).
5. Copy the Project URL and the `anon` / publishable public key. Do not use a `service_role` or secret key.
6. Open `config.js` and replace the two placeholder strings:
   - `YOUR_SUPABASE_PROJECT_URL`
   - `YOUR_SUPABASE_ANON_PUBLIC_KEY`

## Publish on GitHub Pages

1. Create a public GitHub repository, e.g. `toofy-santacon`.
2. Upload all six files from this folder to the repository's root (not inside another nested folder).
3. In GitHub, open **Settings → Pages**.
4. Under **Build and deployment**, select **Deploy from a branch**.
5. Select branch `main` and folder `/ (root)`, then save.
6. Wait for GitHub Pages to publish. Share the resulting `https://YOUR-USERNAME.github.io/toofy-santacon/` link.

## How it behaves

- The first visit to a browser silently creates an anonymous Supabase identity.
- The identity is retained in that browser's site storage.
- Each identity can create one participant row at a time.
- Names are 1–15 characters and unique without regard to capitalization.
- A participant can remove their own name; rejoining starts at zero.
- The action buttons appear only while that browser has a participant row.
- Scores are never printed in the interface.
- The SQL function applies each action only to the currently signed-in identity.
- The leaderboard is sorted and positioned from highest score (top) to lowest (bottom), with vertical distance mapped linearly to score differences.
- Supabase Realtime updates all open copies of the site.

## Important notes

- If someone clears browser storage, switches browsers, or switches devices, Supabase will treat that as a new anonymous identity. They can join again, but the old participant entry may remain until removed from the original browser.
- This is designed for a friendly small-group game, not as a hardened public voting system. Scores are hidden in the interface, but the participant table is readable by site visitors so the shared leaderboard can work.
- Supabase's free tier may pause an inactive project. If the website stops connecting after a long period of inactivity, check the Supabase project dashboard and resume it if prompted.
- Do not publish your Supabase service-role/secret key. Only the anon/publishable key belongs in `config.js`.
