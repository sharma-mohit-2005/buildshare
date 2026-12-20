# BuildShare

Share Android APK builds with QA: upload an APK (up to 500 MB), get an install link and QR code, and send it to testers. No login.

Built with Next.js on Vercel (free Hobby plan) plus Cloudflare R2 for storage (free tier: 10 GB, free downloads).

## How it works

```
Browser ──(1) POST /api/uploads/init──▶ Vercel ──▶ R2: start multipart upload, sign part URLs
Browser ──(2) PUT 10 MB parts ×4 parallel ─────────▶ R2  (the file never passes through Vercel)
Browser ──(3) POST /api/uploads/complete▶ Vercel ──▶ R2: assemble, verify zip header, save meta/{id}.json
QA phone ─(4) GET /b/{id} → Download ──▶ Vercel ──302──▶ signed R2 download link
```

- Vercel Functions reject request bodies over 4.5 MB, so the APK goes directly from the browser to R2 using presigned URLs.
- There is no database. Each build is `meta/{id}.json` plus `apk/{id}/{file}.apk` in the bucket.
- Limits are in `lib/limits.ts`:
  - 500 MB per APK.
  - 9 GB for all builds together, which keeps R2 inside its free 10 GB.
  - Expiry of 1, 3, 7 or 14 days.
- A daily Vercel cron (`vercel.json`) deletes expired builds and abandoned uploads.

## Setup (one time)

### 1. Cloudflare R2
1. Sign in at dash.cloudflare.com → **R2 Object Storage**. Enabling R2 asks for a payment method. The free tier (10 GB storage, free egress) isn't charged, and BuildShare refuses uploads past 9 GB.
2. **Create bucket** → name `buildshare` → location Automatic.
3. Open the bucket → **Settings → CORS policy** → paste this, replacing the Vercel URL with your own:
   ```json
   [
     {
       "AllowedOrigins": ["http://localhost:3000", "https://YOUR-APP.vercel.app"],
       "AllowedMethods": ["PUT", "GET", "HEAD"],
       "AllowedHeaders": ["*"],
       "ExposeHeaders": ["ETag"],
       "MaxAgeSeconds": 3600
     }
   ]
   ```
   `ExposeHeaders: ETag` is required. Without it the upload fails with "Storage did not return an ETag".
4. Bucket → **Settings → Object lifecycle rules** → add a rule to **abort incomplete multipart uploads after 1 day**.
5. R2 overview → **Manage API tokens** → **Create API token**:
   - Permission: **Object Read & Write**.
   - Specify bucket: `buildshare`.
   - Copy the **Access Key ID** and **Secret Access Key**.
   - Your **Account ID** is shown on the R2 overview page.

### 2. Run locally
```powershell
cd buildshare
copy .env.example .env.local   # then fill in the values
npm install
npm run dev
```
Open http://localhost:3000.

### 3. Deploy to Vercel
1. Push this folder to a GitHub repo and import it at vercel.com/new. Alternatively, run `npx vercel` in this folder.
2. In **Project → Settings → Environment Variables**, add `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `CRON_SECRET` (any long random string) and `ADMIN_PASSWORD` (for the super-admin page at `/admin`).
3. Redeploy. Then add the final `https://….vercel.app` URL to the bucket's CORS `AllowedOrigins`.

## Notes
- Uploads are open to anyone with the site URL. The 9 GB storage guard protects the free tier. Don't upload builds signed with production keys or containing secrets.
- To test the cleanup job by hand:
  ```powershell
  curl.exe -H "Authorization: Bearer YOUR_CRON_SECRET" http://localhost:3000/api/cron/cleanup
  ```
- iOS (IPA) support isn't included yet.
