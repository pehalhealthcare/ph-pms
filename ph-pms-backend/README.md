# PH-PMS Backend

Production-oriented Phase 1 modular monolith for PehalHealthcare Project Management & Intelligence System.

## Stack
Node.js, Express 5, MongoDB/Mongoose, Redis, JWT access/refresh tokens, Zod, Cloudinary, Pino.

## Run
1. Copy `.env.example` to `.env` and set MongoDB, Redis and Cloudinary credentials.
2. `npm install`
3. `npm run seed`
4. `npm run dev`

API root: `/api/v1`. Health: `/health`.

## Media
Images/videos are uploaded to Cloudinary through `/api/v1/media/upload`; only metadata and Cloudinary identifiers are persisted in MongoDB.

## Security
JWT auth, RBAC permission checks, organization/project scope hooks, rate limiting, Helmet, CORS, request IDs, centralized errors and audit logging are included.
