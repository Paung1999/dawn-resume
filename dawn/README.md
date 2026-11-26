# dawn

## Run the web app and API separately

Open two PowerShell terminals at the project root and leave both running.

### Terminal 1: API

```powershell
cd api
docker compose up -d db
npm run dev
```

The API listens at `http://127.0.0.1:4000`. If this is a fresh database, apply migrations and seed the demo account once:

```powershell
npx prisma migrate deploy
npm run prisma:seed
```

### Terminal 2: Web

```powershell
cd web
npm run dev
```

Open `http://localhost:5173`. The web dev server uses this fixed port so it matches the API's local CORS origin. If Vite says port 5173 is already in use, stop the other Vite process before starting it again.

## Run the tests

Run every check at once from the project root. It runs the API typecheck and tests, then the web typecheck and tests, and stops at the first failure:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/check.ps1
```

Or run one app's checks from its folder:

```powershell
cd api
npm run typecheck
npm test
```

```powershell
cd web
npm run typecheck
npm test
```

The web tests are unit and component tests (Vitest and Testing Library in a simulated browser). They don't need the API, a database, or a dev server. Use `npm run test:watch` in `web` to rerun them as you edit. Test files sit next to the code they cover, named `*.test.ts` or `*.test.tsx`.

For more detail about the product flows, see [WALKTHROUGH.md](WALKTHROUGH.md). API setup notes are in [api/README.md](api/README.md).
