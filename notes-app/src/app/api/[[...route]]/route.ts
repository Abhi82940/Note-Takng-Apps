import { Hono } from 'hono';
import { handle } from 'hono/vercel';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { signToken, getSession } from '@/lib/auth';
import { cookies } from 'next/headers';
import crypto from 'crypto';

export const runtime = 'nodejs';

type Variables = {
  user: any;
};

const app = new Hono<{ Variables: Variables }>().basePath('/api');

// Global error handler
app.onError((err, c) => {
  console.error(err);
  return c.json({ error: err.message || 'Internal Server Error' }, 500);
});

// Middleware to get user
app.use('*', async (c, next) => {
  const session = await getSession();
  c.set('user', session);
  await next();
});

// Auth Routes
app.post('/auth/register', async (c) => {
  const { email, name, password } = await c.req.json();
  if (!email || !password) return c.json({ error: 'Missing fields' }, 400);

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return c.json({ error: 'User already exists' }, 400);

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: { email, name, passwordHash },
  });

  const token = await signToken({ id: user.id, email: user.email, name: user.name });
  const cookieStore = await cookies();
  cookieStore.set('token', token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', path: '/' });

  return c.json({ message: 'Registered successfully', user: { id: user.id, email: user.email, name: user.name } });
});

app.post('/auth/login', async (c) => {
  const { email, password } = await c.req.json();
  const user = await prisma.user.findUnique({ where: { email } });

  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return c.json({ error: 'Invalid credentials' }, 401);
  }

  const token = await signToken({ id: user.id, email: user.email, name: user.name });
  const cookieStore = await cookies();
  cookieStore.set('token', token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', path: '/' });

  return c.json({ message: 'Logged in successfully', user: { id: user.id, email: user.email, name: user.name } });
});

app.post('/auth/logout', async (c) => {
  const cookieStore = await cookies();
  cookieStore.delete('token');
  return c.json({ message: 'Logged out' });
});

app.get('/auth/me', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ user: null }, 401);
  return c.json({ user });
});

// Notes Routes
app.get('/notes', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Unauthorized' }, 401);

  const notes = await prisma.note.findMany({
    where: { ownerId: user.id as string },
    orderBy: { createdAt: 'desc' },
    include: { shares: { orderBy: { createdAt: 'desc' }, take: 1 } }
  });
  return c.json({ notes });
});

app.post('/notes', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Unauthorized' }, 401);

  const { title, content } = await c.req.json();
  const note = await prisma.note.create({
    data: {
      title,
      content,
      ownerId: user.id as string,
    },
  });
  return c.json({ note });
});

app.get('/notes/:id', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Unauthorized' }, 401);

  const noteId = c.req.param('id');
  const note = await prisma.note.findUnique({
    where: { id: noteId },
    include: { shares: true },
  });

  if (!note || note.ownerId !== user.id) {
    return c.json({ error: 'Not found' }, 404);
  }

  return c.json({ note });
});

// Shares Routes
app.post('/shares', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Unauthorized' }, 401);

  const { noteId, shareType, accessType, expiresAt } = await c.req.json();

  const note = await prisma.note.findUnique({ where: { id: noteId } });
  if (!note || note.ownerId !== user.id) {
    return c.json({ error: 'Not found' }, 404);
  }

  const token = crypto.randomBytes(16).toString('hex');
  let plainPassword = null;
  let passwordHash = null;

  if (accessType === 'PASSWORD') {
    plainPassword = crypto.randomBytes(6).toString('hex');
    passwordHash = await bcrypt.hash(plainPassword, 10);
  }

  const share = await prisma.share.create({
    data: {
      noteId,
      shareType,
      accessType,
      expiresAt: expiresAt ? new Date(expiresAt) : null,
      passwordHash,
      token,
    },
  });

  return c.json({ share, password: plainPassword });
});

app.post('/shares/:id/revoke', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Unauthorized' }, 401);

  const shareId = c.req.param('id');
  const share = await prisma.share.findUnique({ where: { id: shareId }, include: { note: true } });

  if (!share || share.note.ownerId !== user.id) {
    return c.json({ error: 'Not found' }, 404);
  }

  await prisma.share.update({
    where: { id: shareId },
    data: { isRevoked: true },
  });

  return c.json({ message: 'Revoked successfully' });
});

// Basic in-memory rate limiter for brute-force protection
const rateLimitMap = new Map<string, { count: number, resetAt: number }>();

app.post('/shares/view/:token', async (c) => {
  const token = c.req.param('token');
  const ip = c.req.header('x-forwarded-for') || 'unknown';
  
  // Rate limiting check
  const now = Date.now();
  const rlKey = `${token}-${ip}`;
  const rlData = rateLimitMap.get(rlKey);
  
  if (rlData && rlData.count >= 5) {
    if (now < rlData.resetAt) {
      return c.json({ error: 'Too Many Requests' }, 429);
    } else {
      rateLimitMap.delete(rlKey);
    }
  }

  const { password } = await c.req.json().catch(() => ({ password: null }));

  try {
    // Transaction for race conditions and safe increment
    const result = await prisma.$transaction(async (tx: any) => {
      // Row-level locking is skipped in SQLite mode
      const share = await tx.share.findUnique({
        where: { token },
      });

      if (!share) throw new Error('Not found');
      if (share.isRevoked) throw new Error('Link revoked');

      if (share.shareType === 'TIME_BASED' && share.expiresAt && new Date(share.expiresAt) < new Date()) {
        throw new Error('Link expired');
      }

      if (share.shareType === 'ONE_TIME' && share.isUsed) {
        throw new Error('One-time link already used');
      }

      if (share.accessType === 'PASSWORD') {
        if (!password) throw new Error('Password required');
        const isValid = await bcrypt.compare(password, share.passwordHash);
        if (!isValid) throw new Error('Invalid password');
      }

      // Mark as used if ONE_TIME
      if (share.shareType === 'ONE_TIME') {
        await tx.share.update({
          where: { id: share.id },
          data: { isUsed: true, viewCount: { increment: 1 } },
        });
      } else {
        await tx.share.update({
          where: { id: share.id },
          data: { viewCount: { increment: 1 } },
        });
      }

      const note = await tx.note.findUnique({
        where: { id: share.noteId },
        select: { title: true, content: true },
      });

      return note;
    });

    return c.json({ note: result });
  } catch (error: any) {
    let status = 400;
    if (error.message === 'Not found') status = 404;
    if (error.message === 'Password required' || error.message === 'Invalid password') {
      status = 401;
      if (error.message === 'Invalid password') {
        const data = rateLimitMap.get(rlKey) || { count: 0, resetAt: now + 15 * 60 * 1000 };
        data.count += 1;
        rateLimitMap.set(rlKey, data);
      }
    }
    if (error.message === 'Link revoked' || error.message === 'Link expired' || error.message === 'One-time link already used') status = 410; // Gone
    return c.json({ error: error.message }, status as any);
  }
});

export const GET = handle(app);
export const POST = handle(app);
export const PUT = handle(app);
export const DELETE = handle(app);
