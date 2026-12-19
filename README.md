# Morrow

Morrow is a bilingual tracker for books, anime, and manga. It combines public catalogs with a personal library for each account, including planning, in-progress, completed, paused, and dropped statuses and optional progress.

## Monorepo

```text
apps/
  api/       NestJS REST API, authentication, provider adapters, MongoDB
  web/       Angular SSR application
packages/    Shared packages as domain contracts are extracted
```

MongoDB stores users, shared catalog items, and user-specific library entries. AniList supplies anime and manga catalog search; Open Library supplies book search. The Angular app uses JSON translation files in `apps/web/src/assets/i18n/` and selects Brazilian Portuguese when the browser language is Portuguese, otherwise English (US). Users can change and persist their preference.

## Local development

Requirements: Node.js 26, pnpm 10+, and Docker Compose (or a MongoDB server).

1. Install dependencies:

   ```sh
   pnpm install
   ```

2. Start the local MongoDB service:

   ```sh
   docker compose up -d mongodb
   ```

3. Configure the API:

   ```sh
   cp apps/api/.env.example apps/api/.env
   ```

   Review the values in `apps/api/.env`. Use a unique random `JWT_SECRET` outside local development and set `CORS_ORIGIN` to the deployed web origin.

4. Run the API and web app in separate terminals:

   ```sh
   pnpm dev:api
   pnpm dev:web
   ```

   Open the Angular URL printed by the web dev server. Its `/api` requests are proxied to the local NestJS API.

## Commands

| Command | Purpose |
| --- | --- |
| `pnpm build` | Build API and web application |
| `pnpm test:api` | Run API unit tests |
| `pnpm dev:api` | Start NestJS in watch mode |
| `pnpm dev:web` | Start Angular development server |

Do not commit `.env` files or production credentials. The local MongoDB instance is intended for development; configure authentication, backups, network access, and TLS for deployed environments.
