# BloodLink API | رابط الحياة

REST API for [BloodLink](https://github.com/Marnie0/bloodlink), a website connecting people who need blood with nearby compatible donors in Egypt.

**Live:** https://bloodlink-server-tan.vercel.app (used by the website through https://bloodlink-ih18.vercel.app/api)\
**Docs:** [API reference](https://github.com/Marnie0/bloodlink/blob/main/docs/05-api-documentation.md) · [Technical documentation](https://github.com/Marnie0/bloodlink/blob/main/docs/09-technical-documentation.md)

## Stack

Node.js 24 · Express 5 (JavaScript, CommonJS) · MongoDB Atlas with Mongoose 9 · JWT in an httpOnly cookie · bcryptjs · multer + Cloudinary · express-rate-limit · deployed on Vercel.

## Run locally

Requirements: Node.js 24, a MongoDB **replica set** (a free Atlas cluster; transactions are used) and a Cloudinary account.

```bash
npm install
cp .env.example .env     # fill in the values
npm run dev              # http://localhost:4000
```

| Variable | Purpose |
|---|---|
| `PORT` | Local port (4000) |
| `MONGO_URL` | MongoDB connection string |
| `JWT_SECRET` | Signs the session token |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | File uploads |

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start with auto-reload (nodemon) |
| `npm start` | Start once |
| `npm test` | 46 API test cases on an in-memory MongoDB (no `.env` needed) |
| `npm run seed:demo` | Add or refresh demo data (accounts at `@demo.bloodlink.eg`, password `BloodLink2026`) |
| `npm run seed:demo:clean` | Remove only the demo data |

## Structure

```
app.js / server.js   Express app (exported for Vercel) / local listener
config/              MongoDB connection, Cloudinary
routes/              one router per area
middleware/          auth, roles, partner hospital, uploads, validation, errors
controllers/         one file per endpoint
services/            notifications, request completion, uploads, certificates, distance
models/              Mongoose models
constants/compat.js  blood compatibility
tests/               API tests
scripts/             demo seed (+ sample images)
```

## Main endpoints

| Area | Base path |
|---|---|
| Auth | `/api/auth` (register, login, logout, me) |
| Requests | `/api/requests` (public open list, status lookup, create, mine, details, donors) |
| Donations | `/api/donations` (accept, cancel, self-confirm) |
| Donor | `/api/donor` (profile, availability, nearby requests, certificate, history) |
| Hospital portal | `/api/hospital` (today, check-in, outcomes, papers) |
| Public hospitals | `/api/hospitals` (list, partner application) |
| Notifications | `/api/notifications` |
| Stats | `/api/stats/public` |
| Admin | `/api/dashboard` (papers, reports, bans, hospitals, overview) |

Every answer uses `{ status, message, data }`.
