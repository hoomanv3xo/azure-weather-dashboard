# Weather Dashboard on Azure

A React + TypeScript weather dashboard with a serverless **Azure Functions** API (Node.js, TypeScript) that saves each visitor's **favourite cities** in **Azure Table Storage**. It is tested with **Jest**, built with accessibility in mind (**WCAG 2.2 AA**), and deployed to **Azure Static Web Apps** by a **GitHub Actions** CI/CD pipeline.

It extends my original [React Weather Dashboard](https://github.com/hoomanv3xo/React-Weather-Dashboard) (React + Vite, Recharts, Open-Meteo).

**Live demo:** [lemon-field-06b26b110.6.azurestaticapps.net](https://lemon-field-06b26b110.6.azurestaticapps.net)

## Features

- Search any city, or use your current location (browser geolocation)
- Current temperature, feels-like, humidity and wind
- 24-hour temperature chart, with a text summary and a data table for screen readers
- 7-day forecast with highs, lows and precipitation
- Celsius / Fahrenheit toggle (remembered in the browser)
- **New:** save favourite cities through a REST API on Azure Functions, stored in Azure Table Storage

## Architecture

```
Browser (React + TypeScript, Vite)
  │
  ├── Open-Meteo (geocoding + forecast)       direct HTTPS calls, no API key
  ├── BigDataCloud (name of your location)    direct HTTPS call, no API key
  │
  └── /api/favorites  ──►  Azure Functions (Node 22, TypeScript, v4 programming model)
                             │  managed by Azure Static Web Apps (same domain, no CORS)
                             ▼
                           Azure Table Storage   (Azurite emulator when running locally)

GitHub push ──► GitHub Actions: test API + web ──► build ──► deploy to Azure Static Web Apps
```

### Why Azure Table Storage

The API needs to store a small list per visitor and look items up by key. Table Storage fits that exactly:

- It runs locally in **Azurite**, the official storage emulator, so local development needs no Azure account and no database server.
- No schema, migrations or SQL server to manage, and pay-per-use pricing suited to a demo.
- The design maps cleanly: `PartitionKey` = visitor id, `RowKey` = favourite id.

Storage sits behind a `FavoritesStore` interface (`api/src/lib/store.ts`), so moving to **Azure SQL** later means adding one class; the handlers and tests don't change.

## Tech stack

| Layer | Tools |
| --- | --- |
| Front end | React 19, TypeScript, Vite, Recharts |
| API | Azure Functions v4 (Node.js 22, TypeScript), `@azure/functions`, `@azure/data-tables` |
| Storage | Azure Table Storage (Azurite locally) |
| Tests | Jest, ts-jest, React Testing Library, jest-axe (automated accessibility checks) |
| CI/CD | GitHub Actions, Azure Static Web Apps deploy action |
| Hosting | Azure Static Web Apps (Free plan) with managed Functions |

## Project structure

```
azure-weather/
├── api/                          Azure Functions app
│   ├── src/functions/favorites.ts   function registration (HTTP routes)
│   ├── src/lib/handlers.ts          request handling (status codes, errors)
│   ├── src/lib/validation.ts        input validation
│   ├── src/lib/store.ts             storage interface + in-memory store
│   ├── src/lib/tableStore.ts        Azure Table Storage store
│   ├── src/lib/storeFactory.ts      picks the store from app settings
│   ├── test/                        Jest unit tests + Azurite integration test
│   ├── host.json
│   └── local.settings.example.json
├── web/                          React front end
│   ├── src/App.tsx                  page layout and state
│   ├── src/components/              SearchForm, UnitToggle, CurrentConditions, HourlyChart, DailyForecast, Favorites
│   ├── src/lib/weather.ts           Open-Meteo / BigDataCloud calls and data shaping
│   ├── src/lib/favoritesApi.ts      client for /api/favorites
│   ├── src/__tests__/               Jest + Testing Library + jest-axe tests
│   └── public/staticwebapp.config.json   Static Web Apps routing, headers, API runtime
├── .github/workflows/azure-static-web-apps.yml
├── start-local.bat               opens Azurite, the API and the web app in three windows
└── README.md
```

## API

All routes need an `x-client-id` header holding a UUID. The browser makes one on first visit and keeps it in `localStorage`, so each visitor has their own list.

| Method | Route | Body | Responses |
| --- | --- | --- | --- |
| GET | `/api/favorites` | | `200` list of favourites |
| POST | `/api/favorites` | `{ "name": "Ottawa", "admin1": "Ontario", "country": "Canada", "latitude": 45.42, "longitude": -75.7 }` | `201` saved, `200` already saved, `400` invalid input, `409` limit of 20 reached |
| DELETE | `/api/favorites/{id}` | | `204` removed, `404` not found, `400` bad id |

Errors come back as `{ "error": "message" }`. Storage failures return `500` without internal details (they are logged with `context.error`).

## Windows setup (Command Prompt)

This keeps Node.js inside the project with a Python virtual environment and `nodeenv`, like my other projects. Node 22 matches the runtime used on Azure.

```bat
cd azure-weather
python -m venv venv
venv\Scripts\activate.bat

pip install nodeenv
nodeenv -p --node=22.24.0
node -v

npm install -g azure-functions-core-tools@4 --unsafe-perm true
func --version
```

`npm install -g` inside the activated venv installs Core Tools into the venv, not system-wide. If that install fails, Microsoft also offers a Windows installer for Azure Functions Core Tools v4 on its "Develop Azure Functions locally using Core Tools" page.

Then install the two apps:

```bat
cd api
npm install
copy local.settings.example.json local.settings.json
cd ..\web
npm install
cd ..
```

On macOS or Linux, use `python3 -m venv venv`, `source venv/bin/activate` and `cp` instead of `copy`.

## Run locally

Double-click **`start-local.bat`**, or open three Command Prompts in the project folder, run `venv\Scripts\activate.bat` in each, then:

| Window | Command | What it does |
| --- | --- | --- |
| 1 | `cd api` then `npm run azurite` | Starts Azurite (local Azure Storage) |
| 2 | `cd api` then `npm start` | Builds the TypeScript and starts the Functions host on http://localhost:7071 |
| 3 | `cd web` then `npm run dev` | Starts Vite on http://localhost:5173 (it forwards `/api` to port 7071) |

Open http://localhost:5173, search for a city and press **Save to favourites**.

Try the API directly (Windows 10 and later include `curl`):

```bat
curl -H "x-client-id: 3f2b8c1e-4d5a-4b6c-9e7f-0a1b2c3d4e5f" http://localhost:7071/api/favorites

curl -X POST -H "Content-Type: application/json" -H "x-client-id: 3f2b8c1e-4d5a-4b6c-9e7f-0a1b2c3d4e5f" -d "{\"name\":\"Ottawa\",\"latitude\":45.42,\"longitude\":-75.7}" http://localhost:7071/api/favorites
```

**Without Azurite:** in `api/local.settings.json`, set `FAVORITES_STORAGE_CONNECTION` to `memory` and `AzureWebJobsStorage` to an empty string. Favourites then last until you stop the API.

The weather part works without the API. If the API isn't running, the Favourites panel says so and the rest of the page keeps working.

## Tests

```bat
cd api
npm test                  :: 32 unit tests: validation and every API route, using an in-memory store
npm run test:integration  :: Table Storage test against Azurite (start npm run azurite first)

cd ..\web
npm test                  :: 42 tests: data helpers, API client, components, keyboard use, jest-axe checks, and a full-page test with a fake back end
npm run build             :: type-checks and builds to web\dist
```

## Deploy to Azure (Free plan)

You need an Azure account. Signing up asks for a credit card for identity checks. The Static Web Apps **Free** plan has no charge; the storage account is pay-as-you-go and a few saved cities use very little, but check Azure's pricing pages yourself and **set a budget alert** first (Cost Management > Budgets).

### 1. Put the code on GitHub

Create a new repository (for example `azure-weather-dashboard`) and push this folder to its `main` branch. Keep your original React-Weather-Dashboard repo as it is, so its Vercel demo keeps working. Commit both `package-lock.json` files; the pipeline needs them.

### 2. Create a resource group

Azure portal > **Resource groups** > **Create**. Name it `rg-weather-dashboard` and pick **Canada Central**.

### 3. Create a storage account (for favourites)

1. **Create a resource** > **Storage account**.
2. Resource group `rg-weather-dashboard`; name, for example, `weatherfavs` plus a few letters (3 to 24 lowercase letters and numbers, unique across Azure); region **Canada Central**; Performance **Standard**; Redundancy **LRS**.
3. **Review + create** > **Create**.
4. Open it > **Security + networking** > **Access keys** > **Show** next to key1's **Connection string**, and copy it. Treat it like a password: don't commit it.

You don't need to create a table. The API creates the `favorites` table on its first request.

### 4. Create the Static Web App

1. **Create a resource** > **Static Web App**.
2. Resource group `rg-weather-dashboard`, a name such as `weather-dashboard`, Plan type **Free**.
3. Deployment source: **Other**. (This pipeline is already in `.github/workflows`, so you don't want the portal to generate a second one.)
4. **Review + create** > **Create**.

### 5. Connect GitHub

1. Open the Static Web App > **Overview** > **Manage deployment token**, and copy the token.
2. In GitHub: your repository > **Settings** > **Secrets and variables** > **Actions** > **New repository secret**. Name: `AZURE_STATIC_WEB_APPS_API_TOKEN`, value: the token.

### 6. Give the API its storage connection

Static Web App > **Settings** > **Environment variables** (older portal versions call it **Configuration**) > **Add**:

- Name: `FAVORITES_STORAGE_CONNECTION`
- Value: the storage connection string from step 3

Click **Apply**.

### 7. Deploy

Push to `main` (or re-run the workflow from the **Actions** tab). The workflow runs both test suites, builds both apps and deploys. When it's green, open the URL on the Static Web App's **Overview** page, save a favourite, then check **Storage account > Storage browser > Tables > favorites** to see the row.

Pull requests to `main` get their own preview URL, and the preview is removed when the pull request closes.

## Accessibility (WCAG 2.2 AA)

- Every control has a visible label; the unit switch is a native radio group with a legend.
- Everything works by keyboard, with a visible focus outline and a "Skip to the weather" link.
- Status changes (loading, saved, removed) are announced through a `role="status"` region; errors use `role="alert"`.
- The chart has a text summary and a "Show hourly temperatures as a table" option, so the data isn't only visual.
- Buttons are at least 40 px tall (target size), and motion is reduced when the system asks for it.
- Colour contrast checked against WCAG formulas, for example body text 15.8:1, secondary text 7.5:1, button text 6.7:1, error text 6.6:1, input borders 4.8:1.
- `jest-axe` runs automated checks on the search form, unit switch and favourites list in the test suite.

Automated checks catch only part of WCAG. Before calling it compliant, test by hand with a screen reader (NVDA on Windows) and keyboard only.

## Limits and next steps

- The visitor id is not sign-in: anyone who knew the id could read that list (it only holds city names). Next step: Static Web Apps built-in authentication, using the signed-in user id as the partition key.
- Swap Table Storage for Azure SQL by adding a `SqlFavoritesStore` that implements `FavoritesStore`.
- Add Playwright end-to-end tests against the pull request preview URL.
- Turn on Application Insights for API logs and failures.

## Troubleshooting

- **`func` is not recognized:** activate the venv first (`venv\Scripts\activate.bat`), or install Core Tools with Microsoft's Windows installer.
- **The API window says it can't reach storage:** start Azurite first (window 1), or use the `memory` setting above.
- **Favourites panel says the API is unavailable:** check window 2 shows `favorites` and `deleteFavorite` routes, and that you opened port 5173 (Vite), not 4173.
- **Deployed site works but `/api/favorites` returns 500:** the `FAVORITES_STORAGE_CONNECTION` environment variable is missing or wrong (step 6).
  - The value must be the full connection string (it starts with `DefaultEndpointsProtocol=https;AccountName=`), not the variable's name or the key alone.
  - After changing it, re-run the workflow so the API restarts and reads the new value.
  - To see the underlying error, add an environment variable `DEBUG_ERRORS` = `true`; the 500 message then includes the error. Delete it once fixed.
  - To test without storage, set the value to `memory`.
- **Deployed `/api/favorites` returns 404:** open the workflow log and check the "Deploy" step found the API in `api` with `dist/functions`. If Azure rejects `node:22`, change `apiRuntime` in `web/public/staticwebapp.config.json` to `node:20`.

## Credits

Weather data by [Open-Meteo.com](https://open-meteo.com/) (CC BY 4.0). Location names by BigDataCloud's free client-side reverse geocoding.
