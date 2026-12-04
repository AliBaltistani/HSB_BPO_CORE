# Hostinger Node.js Deployment Guide (`HSB BPO Core`)

This application is pre-configured for **Hostinger Node.js Web Apps (hPanel)** and **Hostinger VPS (Ubuntu + Nginx/PM2)**.

---

## Included Hostinger Readiness Features

- **Hostinger-Safe Production Build (`scripts/build.mjs` & `next.config.ts`):** Runs `next build --webpack` in-process with `cpus: 1`, `webpackBuildWorker: false`, and `RAYON_NUM_THREADS=1` to avoid Turbopack PostCSS IPC child-process crashes on Hostinger containers.
- **Custom Production Entry (`server.js`):** Supports `PORT` (numeric ports and Phusion Passenger UNIX sockets), `HOSTNAME` (`0.0.0.0`), and graceful `SIGTERM`/`SIGINT` shutdown.
- **Node.js Engine Selection (`.nvmrc` & `package.json`):** Configured for **Node.js 20+ LTS**.
- **Safe Production Dependency Layout (`package.json`):** Build & deployment dependencies (`prisma`, `tsx`, `typescript`, `tailwindcss`, `@tailwindcss/postcss`) remain available even if `NODE_ENV=production` is set prior to `npm install`.
- **Linux Prisma Binary Targets (`prisma/schema.prisma`):** Includes `rhel-openssl-3.0.x` (CloudLinux), `debian-openssl-3.0.x`, `debian-openssl-1.1.x`, and `native`, plus automatic `postinstall` client generation (`scripts/postinstall.mjs`).
- **Shared MySQL Pool Guard (`src/server/db/prisma.ts`):** Defaults `connection_limit=5&pool_timeout=20` in production when omitted from `DATABASE_URL` to stay within Hostinger `max_user_connections` limits.
- **HTTPS Reverse Proxy Support (`TRUST_PROXY="true"`):** Preserves canonical HTTPS redirects and origin validation across Hostinger TLS termination (`src/server/auth/auth.ts`, `src/server/http/api-guard.ts`).

---

## Option A — Hostinger Business / Cloud "Node.js Web App" (hPanel)

1. **Create a MySQL Database in hPanel:**
   - Create an isolated MySQL database + user (e.g., `u123456789_hsb_bpo`), and note host (`127.0.0.1` or `localhost`), database name, username, and password.
   - Never point `DATABASE_URL` at any Base 1 (`perfex`) database.

2. **Generate Production Secrets (run locally):**
   ```bash
   node -e "console.log('AUTH_SECRET=' + require('crypto').randomBytes(32).toString('hex'))"
   node -e "console.log('PHONE_ENCRYPTION_KEY=' + require('crypto').randomBytes(32).toString('hex'))"
   node -e "console.log('PHONE_HASH_KEY=' + require('crypto').randomBytes(32).toString('hex'))"
   ```

3. **Configure Application in Hostinger hPanel → Websites → Node.js Web App:**
   - **Node.js version:** `20.x` or `22.x` LTS
   - **Repository / Source:** Connect GitHub repository (`main` branch) or upload archive (excluding `node_modules` and `.env`)
   - **Application root / Entry file (if prompted):** `server.js`
   - **Build command:** `npm run build`
   - **Start command:** `npm start`

4. **Add Environment Variables in hPanel:**
   ```env
   NODE_ENV=production
   APP_BASE_URL=https://your-domain.com
   AUTH_URL=https://your-domain.com
   APP_TIMEZONE=Europe/Paris
   TRUST_PROXY=true
   DATABASE_URL=mysql://DB_USER:DB_PASS@127.0.0.1:3306/DB_NAME?connection_limit=5&pool_timeout=20
   AUTH_SECRET=<generated-64-hex-string>
   PHONE_ENCRYPTION_KEY=<generated-64-hex-string>
   PHONE_HASH_KEY=<generated-64-hex-string>
   LOG_LEVEL=info
   ```
   *(URL-encode special characters like `@`, `#`, `%`, `?` inside `DB_PASS`.)*

5. **Run Database Migrations & Initial Seed (via SSH or hPanel Terminal):**
   ```bash
   npm run check:db
   npm run prisma:deploy
   npm run prisma:seed
   ```
   > **Important:** After initial seed in production, sign in as `admin@hsb-bpo.test` and immediately update seeded passwords or create new admin/manager accounts under `/admin/users`.

6. **Verify Deployment Health:**
   Open `https://your-domain.com/api/health` — expect HTTP `200` with `"status":"ok","database":"connected"`.

---

## Option B — Hostinger VPS (Ubuntu 22/24 + Nginx + PM2)

```bash
git clone <repo-url> /var/www/hsb-bpo-core
cd /var/www/hsb-bpo-core
cp .env.example .env
# Edit .env with production domain, TRUST_PROXY="true", MySQL URL & generated 64-hex keys
npm ci
npm run check:db
npm run prisma:deploy
npm run prisma:seed
npm run build
pm2 start server.js --name hsb-bpo-core
pm2 save
```

Proxy `https://your-domain.com` in Nginx to `http://127.0.0.1:3000` with standard headers (`Host`, `X-Forwarded-Host`, `X-Forwarded-Proto $scheme`, `X-Forwarded-For`).
