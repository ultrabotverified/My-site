# Run City Exchange on Netlify with Supabase

This deployment serves the NISER homepage, City Exchange, History, and Admin from the same Netlify domain. The Netlify Function writes match results to Supabase when players choose to share them. A saved match does not create a Git commit or trigger a Netlify build. History and admin API traffic uses Netlify Functions and your plan's usage limits.

## 1. Configure Supabase

1. Create a Free project in [Supabase](https://supabase.com/dashboard).
2. Open **SQL Editor**, create a query, paste all of [supabase/schema.sql](supabase/schema.sql), and click **Run**.
3. Find your **Project URL** and generate a **secret API key** under **Settings → API Keys**. Use the server-side key that starts with `sb_secret_`.

The schema keeps all three tables and both functions inaccessible to anonymous and authenticated Data API users. The Netlify Function handles validation and admin sign-in.

## 2. Configure Netlify

In your existing NISER Netlify project's environment variables, add the following values for the production deploy. Limit secrets to Functions if your plan offers that scope.

| Environment variable | Value |
| --- | --- |
| `SUPABASE_URL` | The Project URL, such as `https://your-project.supabase.co` |
| `SUPABASE_SECRET_KEY` | Your project's server-side secret API key |
| `ADMIN_SETUP_TOKEN` | A private, random one-time setup code |
| `ADMIN_SESSION_SECRET` | A different random secret for signing login sessions |

Generate each admin secret separately in a password manager, or run `openssl rand -hex 32` twice. Enter the values directly in Netlify. Keep them out of GitHub and the browser code.

## 3. Deploy and verify

1. Add these source files to the GitHub branch connected to the Netlify project. Merge any existing site changes you need to preserve. Remove any older `/games/business` redirects from a tracked `_redirects` file or from Netlify redirect configuration if you previously added them.
2. Deploy from GitHub. The included `netlify.toml` builds the production files into `dist/netlify` and deploys the history function. A static drag-and-drop upload of the files does not run the function.
3. Open `https://niser.online/games/business/`, then open **History**. It should report that there are no shared matches in a new database.
4. Open **Admin** from the NISER homepage (`/admin/`), enter your `ADMIN_SETUP_TOKEN`, and choose a password of at least 12 characters. After setup, sign in with your password.
5. Finish and share a match, confirm it appears in History, and verify that hiding it in Admin removes it from the public view. **Remove match** permanently deletes the record. Player names are read-only in Admin.

The existing ChatGPT-hosted game continues to use its own D1 database. It had no saved match records when checked on December 4, 2026. If new matches are shared there before your switch, export and import those results separately. Admin setup is new on this deployment.

## Photo gallery

Before deploying the homepage update, run [supabase/gallery.sql](supabase/gallery.sql) in the same Supabase project. It creates a private Storage bucket and a table for photo captions and references. The existing Netlify environment variables and Admin credentials are reused.

Use **NISER homepage → Admin → Photo upload** to select a photo, add a caption, and publish it. The browser resizes and converts the image to JPEG. **Remove photo** deletes the uploaded object and removes it from the homepage. The gallery starts empty until you upload a photo.

Publishing or removing a photo changes Supabase only. It does not require a Git commit or Netlify deploy. The homepage reads the list through a Netlify Function and visitors' browsers download the photos directly from Supabase Storage.

## Homepage news

Before deploying the homepage update, also run [supabase/news.sql](supabase/news.sql) once. It seeds the two existing updates. In the homepage **Admin → News** panel you can add, edit, hide, or remove an update. Changes are saved in Supabase and appear on the homepage without a new deploy.

A news item can have up to four optional photos. Run the gallery migration before publishing news with photos, because both features use the same private Supabase Storage bucket. News photos can be added when creating or editing a post and removed individually in Admin.
