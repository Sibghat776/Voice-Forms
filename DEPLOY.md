# Deploying Voice Forms

This app needs exactly two environment variables:

- `MONGODB_URI` — the MongoDB Atlas connection string.
- `ADMIN_PASSWORD` — the password used at `/admin/login`.

The production domain is `https://voice-forms.vercel.app`. No other service, key, or domain is required.

## 1. Push the project to GitHub

From the project folder:

```bash
git status
git check-ignore .env .env.local
git add .
git commit -m "Prepare Voice Forms for deployment"
git remote add origin https://github.com/your-account/voice-forms.git
git push -u origin main
```

Stop and check if `git check-ignore .env .env.local` prints nothing. If it prints nothing, stop: those files must be ignored before pushing. Never commit `.env`, `.env.local`, or a real connection string.

## 2. Create the MongoDB Atlas database

1. Create a free Atlas project and cluster.
2. Under **Database Access**, create a database user with a strong password.
3. Under **Network Access**, add an IP access entry for `0.0.0.0/0`. Vercel functions use changing IP addresses, so this is the practical option for a small deployment.
4. Click **Connect** on the cluster, choose **Drivers**, and copy the connection string. Replace its password placeholder with the database user's password. The app selects the database name itself (`voice_forms` in production), so the database path in the string is optional.

The app creates its collections and initial event/form on first admin sign-in. No manual schema setup is needed.

## 3. Import the project into Vercel

1. In Vercel, choose **Add New → Project**.
2. Import the GitHub repository.
3. Leave the framework preset at **Next.js**. The build command is `npm run build`; the output is handled by Next.js.
4. Under **Environment Variables**, add `MONGODB_URI` and `ADMIN_PASSWORD` for **Production**, **Preview**, and **Development**.
5. Click **Deploy**.

Node.js is pinned to `22.x` through `package.json`. Vercel reads the PDF route duration from each route's `maxDuration` export (60 seconds); no `vercel.json` is required.

## 4. Assign the production domain

After the first deploy, open **Project → Settings → Domains**. If `voice-forms.vercel.app` is not already assigned, add it and follow Vercel's DNS instructions. Do not use any other domain in the app configuration.

## 5. Check the live deployment

1. Open `https://voice-forms.vercel.app/api/health`. It should return `{"status":"ok","database":"ready"}`.
2. Open `https://voice-forms.vercel.app/admin` and sign in with `ADMIN_PASSWORD`.
3. Confirm the seeded event and form are visible.
4. Open the form link, submit one test response, and confirm the confirmation screen appears.
5. Download the single-response PDF and the filtered report PDF from **Responses**.
6. Delete the test response from the admin panel.
7. Open the public form URL and the admin Overview once more to confirm everything still loads.

## 6. If something fails

Open **Vercel → Project → Logs** (or the failed deployment's **Functions** tab) and read the function error. The three most common causes are:

- **Wrong `MONGODB_URI`:** the password is still the placeholder, the cluster hostname is wrong, or the database name is missing. Re-copy the Atlas driver string and update the Vercel variable, then redeploy.
- **Atlas network access not allowed:** add `0.0.0.0/0` under Atlas **Network Access**, wait for the change to apply, and retry `/api/health`.
- **Missing environment variable:** add `MONGODB_URI` and/or `ADMIN_PASSWORD` to all three Vercel environments, then redeploy. `/api/health` returns `503` with `database: "unconfigured"` when they are missing.

After changing an environment variable, redeploy (or trigger a new deployment) so the functions receive it.

## 7. Backups

Turn on **Cloud Backup** (or the backup option available on your Atlas tier) for the production cluster. Schedule automatic backups and confirm one restore point exists before sharing the form publicly.
