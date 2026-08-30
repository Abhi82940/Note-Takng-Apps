# Note-Taking & Secure Sharing App (POC)

A complete MERN/PERN-stack equivalent (Next.js, Hono.js, PostgreSQL) note-taking application designed with strict security constraints and secure expiring share links.

## Tech Stack
- **Frontend**: Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui
- **Backend**: Next.js Route Handlers powered by Hono.js
- **Database**: PostgreSQL
- **ORM**: Prisma
- **Auth**: Custom JWT-based cookie authentication using `jose` & `bcryptjs`

## Setup Instructions
1. Install dependencies: `npm install`
2. Create a `.env` file at the root of the project with the following variables:
   ```env
   DATABASE_URL="postgresql://user:password@localhost:5432/noteshare?schema=public"
   AUTH_SECRET="your_secure_random_secret"
   NEXT_PUBLIC_APP_URL="http://localhost:3000"
   ```
3. Push the Prisma schema to the database: `npx prisma db push`
4. Run the development server: `npm run dev`
5. Open [http://localhost:3000](http://localhost:3000)

## Database Schema
The database uses three primary models:
- **User**: Stores users (`id`, `name`, `email`, `passwordHash`, `createdAt`).
- **Note**: Stores user-created notes (`id`, `title`, `content`, `ownerId`, `createdAt`).
- **Share**: Stores generated share configurations (`id`, `noteId`, `shareType` (ONE_TIME, TIME_BASED), `accessType` (PUBLIC, PASSWORD), `expiresAt`, `passwordHash`, `token` (unique URL slug), `isUsed`, `isRevoked`, `viewCount`).

## Architecture & Logic

### Share Link Flow
1. The note owner clicks "Share" and chooses a Share Type and Access Type.
2. The backend generates a random 16-byte hex token and stores it in the `Share` table.
3. If password-protected, the backend generates a random plaintext password and hashes it using `bcrypt` before storing. The plaintext is returned *once* in the API response to display to the owner.
4. When accessed via `/share/[token]`, the backend fetches the `Share` record and performs security validations.

### Password/Key Generation Logic
We generate a random string using `crypto.randomBytes(6).toString('hex')` on the server when creating a `PASSWORD` protected share link. We immediately hash it with `bcrypt` (10 rounds) and only store the hash. We send the plaintext password back exactly once in the response to show the owner.

### Expiry Logic
- **Time-Based Expiry**: We compare `share.expiresAt < new Date()` when the link is accessed. If it is in the past, access is denied (410 Gone).
- **One-Time Expiry**: We check the `isUsed` boolean column. If `false`, it proceeds and immediately toggles to `true` inside a transaction.

### Invalidate/Revoke Logic
- Owners can manually set the `isRevoked` boolean to `true` on the `Share` record, blocking all subsequent access.

### View Count Logic
- If a link is valid (not revoked, not expired, valid password or public), the `viewCount` is incremented.
- If a user enters an incorrect password or accesses an expired link, the transaction throws an error *before* the increment statement, so the `viewCount` does not increase.

### Race-Condition Handling
- Handled via native database row-level locking (`SELECT ... FOR UPDATE`) inside a Prisma `$transaction`.

---

## Interview Questions Answered

### 1. How do you prevent two users from using a one-time link at the same time?
We prevent race conditions by utilizing a database-level Row Lock (`SELECT * FROM "Share" WHERE "token" = ${token} FOR UPDATE`) inside a Prisma `$transaction`. This blocks the second concurrent request at the database level until the first request completes the transaction (which sets `isUsed = true`). When the lock is released for the second request, it re-reads the row, sees that `isUsed` is now true, and safely throws an error denying access.

### 2. How do you update view count safely?
Inside the same row-locked `$transaction`, we update the view count using an atomic database increment operation (`viewCount: { increment: 1 }`). By holding the row lock, we guarantee that concurrent reads and writes are serialized, completely eliminating the possibility of lost updates or overlapping counts.

### 3. How would this work if 1 million people opened the link?
Using strict PostgreSQL row-level locks on a single row for 1 million concurrent users would lead to severe lock contention, queueing delays, and connection pool exhaustion on the database server. 
To scale this architecture, I would introduce a distributed caching layer like **Redis**:
- **For One-Time links**: I'd use Redis' atomic `SETNX` (Set if Not Exists) to atomically claim the token in memory in sub-milliseconds, and then asynchronously update the PostgreSQL database.
- **For View Counts**: I'd use Redis' atomic `INCR` operation to aggregate view counts at ultra-high speed, and then flush/sync those totals to PostgreSQL via a periodic background job or message queue (like RabbitMQ/Kafka).

### 4. How would you prevent brute-force attempts on password-protected links?
I implemented an in-memory **Rate Limiter** directly on the API route (`/api/shares/view/:token`). It maps IP addresses and token slugs to a failure counter. If a user enters an invalid password 5 times, it immediately responds with `429 Too Many Requests` and locks them out of attempting again for 15 minutes. In a production environment, this in-memory Map would be replaced with Redis to synchronize the rate limit across multiple server instances.
