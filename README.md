# My Stock

My Stock is a Hebrew-language e-commerce monorepo built with Next.js and Express. It includes a customer storefront and an administration panel for managing products and categories.

## Features

- Responsive storefront
- Product browsing and category filtering
- Product search, price filtering, stock filtering, and sorting
- Dynamic home banners, curated recommendations, and animated product cards
- Quick-view product dialogs with stock and product details
- Favorites and guest cart stored in browser local storage
- WhatsApp inquiry sharing
- Product and category management in the admin panel
- JSON file storage for local development
- PostgreSQL support through Prisma
- Provider-neutral server-side payment checkout architecture

## Tech Stack

- **Frontend:** Next.js App Router, React, TypeScript, and Tailwind CSS
- **Backend:** Express, TypeScript, Prisma, and PostgreSQL
- **Local development:** JSON repositories and npm workspaces

## Prerequisites

- Node.js 20.19 or newer
- npm 10 or newer
- PostgreSQL only when using database storage

## Getting Started

Install all workspace dependencies from the repository root:

```bash
npm install
```

Copy the example environment file:

```bash
cp .env.example server/.env
```

On Windows PowerShell, use:

```powershell
Copy-Item .env.example server/.env
```

Configure the values in `server/.env`:

```dotenv
DATABASE_URL=
PORT=4000
CLIENT_ORIGIN=http://localhost:3000
NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1
ADMIN_USERNAME=replace-with-admin-name
ADMIN_PASSWORD=replace-with-a-strong-password
ADMIN_SESSION_SECRET=replace-with-a-random-secret-at-least-32-characters
API_PUBLIC_URL=http://localhost:4000
```

Start both applications:

```bash
npm run dev
```

The services run at:

- Storefront: `http://localhost:3000`
- Admin panel: `http://localhost:3000/admin`
- API: `http://localhost:4000/api/v1`

## Data Storage

By default, the server uses local JSON files:

- `server/data/products.json`
- `server/data/categories.json`

If `products.json` does not exist, the server initializes it from `server/data/products.example.json`. The runtime `products.json` file is excluded from Git.

To use PostgreSQL, set `DATABASE_URL` in `server/.env`, create the database, and run:

```bash
npm run db:generate
npm run db:migrate
```

Open Prisma Studio with:

```bash
npm run db:studio
```

## Payment Setup

Payments are disabled by default. The server validates cart quantities and prices before creating a checkout session, and payment secrets are read only from environment variables.

The payment variables are:

```dotenv
PAYMENT_PROVIDER=disabled
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
```

Set `PAYMENT_PROVIDER=stripe` to enable the Stripe adapter. Configure `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` in `server/.env`; never commit either value.

When Stripe is enabled, the webhook URL is:

```text
https://your-api-domain/api/v1/payments/webhooks/stripe
```

Stripe's provider is an adapter rather than a direct frontend integration. Before production, add persistent order creation and fulfillment processing in the webhook handler.

## Project Structure

```text
client/                 Next.js storefront and admin panel
server/src/domain/      Entities and domain interfaces
server/src/application/ Application use cases
server/src/infrastructure/ Database and repository implementations
server/src/presentation/ Express routes and controllers
server/prisma/          Prisma schema
server/data/            Local JSON data files
```

## Available Commands

Run these commands from the repository root:

| Command | Description |
| --- | --- |
| `npm run dev` | Start the client and server in development mode |
| `npm run build` | Build both workspaces |
| `npm run lint` | Lint both workspaces |
| `npm test` | Run server unit tests |
| `npm run db:generate` | Generate the Prisma client |
| `npm run db:migrate` | Create and apply a development migration |
| `npm run db:studio` | Open Prisma Studio |

GitHub Actions runs lint, tests, and production builds on Node.js 20 and 22 for pushes to `main` and pull requests.

## Production Checklist

Before deploying:

- Replace demo admin credentials.
- Use a strong `ADMIN_SESSION_SECRET` of at least 32 characters.
- Configure `DATABASE_URL` for PostgreSQL.
- Set the production `CLIENT_ORIGIN` and `API_PUBLIC_URL` values.
- Replace test product data and test SKUs.
- Configure an external image storage service if needed.
- Integrate the payment and delivery providers used by the business.
