# Curovox+ Production Redeployment

WinSCP + Linux SSH | Existing directory replacement

## Scope

- Local backend and frontend builds already completed.
- Replace files in existing directories; no folder removal or rename.
- Preserve production `.env`, `public/`, `.cache/`, and database.
- No Nginx or firewall changes. Do not stop Curovox (5000) or VKM (5001).
- Separate backups, database verification and environment verification skipped at owner's request. Rollback is not guaranteed after overwrite. Regression tests and live deployment remain unverified.
- Execute each step separately. Stop on errors. Confirm maintenance approval and alternative monitoring before stopping the service.

## 1. Stop Curovox+

**Linux SSH — SERVICE IMPACT:** Interrupts Curovox+ monitoring.

```bash
pm2 stop curovoxplus
```

**READ ONLY:** Confirm curovoxplus is stopped and other apps remain online.

```bash
pm2 list
```

## 2. WinSCP backend upload

**DESTRUCTIVE:** Overwrites matching files. Proceed only with explicit approval of file replacement and the no-backup risk.

Local path:

```text
C:\Users\Rajesh Kumar\OneDrive\Desktop\Curovox MultiTenant slider login\Curovox MultiTenant\backend\
```

Remote path:

```text
/home/chandru/ncb/curovoxplus/
```

Upload the complete `dist/` folder, `package.json`, `package-lock.json`, and `env.production.example`.

Do not flatten `dist/`. Do not upload Windows node_modules or local .env. Preserve server `.env`, `public/`, `.cache/` and old root-level compiled files. Do not enable remote deletion.

## 3. Install production dependencies

**Linux SSH — DESTRUCTIVE to existing node_modules:** Replaces installed dependencies from the lockfile. Does not intentionally modify database records.

```bash
cd /home/chandru/ncb/curovoxplus && npm ci --omit=dev
```

Continue only if installation succeeds.

## 4. Verify backend

**Linux SSH — READ ONLY:** Verify startup scripts, compiled files and PM2 configuration.

```bash
cd /home/chandru/ncb/curovoxplus
npm pkg get main scripts
node --check dist/server.js
node --check dist/scripts/createSuperAdmin.js
node --check dist/scripts/maskedPasswordPrompt.js
pm2 describe curovoxplus
```

Expected start: `node dist/server.js`. PM2 must use `npm start` from `/home/chandru/ncb/curovoxplus`. Stop if any check fails or configuration differs.

## 5. WinSCP frontend upload

**DESTRUCTIVE:** Overwrites matching frontend files.

Local path:

```text
C:\Users\Rajesh Kumar\OneDrive\Desktop\Curovox MultiTenant slider login\Curovox MultiTenant\frontend\dist\
```

Remote path:

```text
/var/www/html/curovoxplus/
```

Upload contents: `assets/`, `index.html`, `sirensound.mp3`, `System Ready.mp3`. Upload assets before index.html. Do not upload the enclosing dist folder or enable remote deletion.

## 6. Restart Curovox+

**Linux SSH — SERVICE IMPACT:** Starts the updated backend only, after successful installation and checks.

```bash
cd /home/chandru/ncb/curovoxplus
pm2 restart curovoxplus --update-env
```

## 7. Check status and logs

**Linux SSH — READ ONLY:** Review logs privately; redact secrets before sharing.

```bash
pm2 list
pm2 logs curovoxplus --lines 50 --nostream
```

## 8. Final health checks

**Linux SSH — READ ONLY:** HTTP health and unauthenticated API checks.

```bash
curl -i http://127.0.0.1:5002/health/live
curl -i http://127.0.0.1:5002/health/ready
curl -I https://tamsen.in/curovoxplus/
curl -i https://tamsen.in/curovoxplus/api/auth/me
```

Expected HTTP status: 200, 200, 200, 401 respectively.

Live URL: https://tamsen.in/curovoxplus/

Verify authorized login, tenant isolation, Socket.IO, reports and monitoring with the operator. Do not trigger live calls or reset alerts for testing. Confirm audio playback and other PM2 apps remain online.

## Important limitations

Old flattened backend files and unused frontend assets remain on disk. The new package starts `dist/server.js`. No independent backup or immediate rollback is available under this procedure. Linux dependency installation and production behavior have not yet been verified. Do not claim deployment success until live checks pass.
