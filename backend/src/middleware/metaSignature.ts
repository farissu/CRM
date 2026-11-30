import { createHmac, timingSafeEqual } from 'crypto';
import { Request, Response, NextFunction } from 'express';

let warnedMissingSecret = false;

/**
 * Verifies Meta's X-Hub-Signature-256 header (HMAC-SHA256 of the raw request body,
 * keyed with the Meta App Secret) so only Meta can push events into the inbox.
 *
 * Requires express.json() to keep the raw body (see `verify` option in index.ts).
 * If META_APP_SECRET is not set, verification is skipped with a one-time warning,
 * so deployments without the secret keep working.
 */
export function verifyMetaSignature(req: Request, res: Response, next: NextFunction) {
  const appSecret = process.env.META_APP_SECRET;
  if (!appSecret) {
    if (!warnedMissingSecret) {
      console.warn('[webhook] META_APP_SECRET not set — Meta webhook signatures are NOT verified');
      warnedMissingSecret = true;
    }
    next();
    return;
  }

  const header = req.headers['x-hub-signature-256'];
  const rawBody = (req as Request & { rawBody?: Buffer }).rawBody;
  if (typeof header !== 'string' || !header.startsWith('sha256=') || !rawBody) {
    res.status(401).json({ error: 'Missing webhook signature' });
    return;
  }

  const expected = createHmac('sha256', appSecret).update(rawBody).digest();
  const provided = Buffer.from(header.slice('sha256='.length), 'hex');
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
    res.status(401).json({ error: 'Invalid webhook signature' });
    return;
  }

  next();
}
