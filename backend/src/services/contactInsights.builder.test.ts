import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildActivities,
  buildSession,
  deriveSource,
  SESSION_WINDOW_MS,
  type InsightSources,
} from './contactInsights.builder';

const at = (iso: string) => new Date(iso);

function emptySources(overrides: Partial<InsightSources> = {}): InsightSources {
  return {
    contactCreatedAt: at('2026-01-01T08:00:00Z'),
    firstInbound: null,
    lastInbound: null,
    conversations: [],
    broadcasts: [],
    labels: [],
    ...overrides,
  };
}

test('deriveSource returns BROADCAST when the first message was an outbound broadcast', () => {
  const source = deriveSource({ direction: 'OUTBOUND', metadata: { broadcastId: 'b1' } });
  assert.equal(source, 'BROADCAST');
});

test('deriveSource returns CUSTOMER when the customer wrote first', () => {
  assert.equal(deriveSource({ direction: 'INBOUND', metadata: null }), 'CUSTOMER');
});

test('deriveSource returns AGENT for a plain outbound first message', () => {
  assert.equal(deriveSource({ direction: 'OUTBOUND', metadata: { waMessageId: 'x' } }), 'AGENT');
});

test('deriveSource returns UNKNOWN when there are no messages', () => {
  assert.equal(deriveSource(null), 'UNKNOWN');
});

test('buildSession is active inside the 24h window and reports when it expires', () => {
  const lastInbound = at('2026-12-01T10:00:00Z');
  const now = at('2026-12-01T12:00:00Z');

  const session = buildSession(lastInbound, now);

  assert.equal(session.isActive, true);
  assert.equal(session.expiresAt, new Date(lastInbound.getTime() + SESSION_WINDOW_MS).toISOString());
});

test('buildSession is expired after 24h', () => {
  const session = buildSession(at('2026-11-29T10:00:00Z'), at('2026-12-01T12:00:00Z'));
  assert.equal(session.isActive, false);
});

test('buildSession is expired with no expiry when the customer never wrote', () => {
  const session = buildSession(null, at('2026-12-01T12:00:00Z'));
  assert.deepEqual(session, { isActive: false, lastInboundAt: null, expiresAt: null });
});

test('buildActivities orders events newest first and includes every kind', () => {
  const sources = emptySources({
    firstInbound: { timestamp: at('2026-02-01T09:00:00Z'), preview: 'Assalamualaikum' },
    lastInbound: { timestamp: at('2026-11-30T09:00:00Z'), preview: 'Terima kasih' },
    conversations: [
      { id: 'c1', createdAt: at('2026-02-01T08:59:00Z'), status: 'RESOLVED', updatedAt: at('2026-02-02T09:00:00Z') },
    ],
    broadcasts: [
      { id: 'r1', name: 'gaza_RN', status: 'READ', at: at('2026-03-01T09:00:00Z'), error: null },
    ],
    labels: [{ name: 'Donatur', color: '#22c55e', addedAt: at('2026-04-01T09:00:00Z') }],
  });

  const kinds = buildActivities(sources).map(a => a.kind);

  assert.deepEqual(kinds, [
    'LAST_INBOUND',
    'LABEL_ADDED',
    'BROADCAST_RECEIVED',
    'CONVERSATION_RESOLVED',
    'FIRST_CHAT',
    'CONVERSATION_STARTED',
    'CONTACT_CREATED',
  ]);
});

test('buildActivities marks failed broadcasts separately and keeps the error', () => {
  const activities = buildActivities(
    emptySources({
      broadcasts: [{ id: 'r1', name: 'promo', status: 'FAILED', at: at('2026-03-01T09:00:00Z'), error: 'Invalid number' }],
    })
  );

  const failed = activities.find(a => a.kind === 'BROADCAST_FAILED');
  assert.ok(failed);
  assert.equal(failed.title, 'Broadcast promo gagal terkirim');
  assert.equal(failed.detail, 'Invalid number');
});

test('buildActivities skips LAST_INBOUND when it is the same message as the first chat', () => {
  const only = { timestamp: at('2026-02-01T09:00:00Z'), preview: 'Halo' };
  const activities = buildActivities(emptySources({ firstInbound: only, lastInbound: only }));

  assert.equal(activities.filter(a => a.kind === 'LAST_INBOUND').length, 0);
  assert.equal(activities.filter(a => a.kind === 'FIRST_CHAT').length, 1);
});

test('buildActivities does not mutate the input arrays', () => {
  const sources = emptySources({
    broadcasts: [
      { id: 'r1', name: 'a', status: 'SENT', at: at('2026-01-02T00:00:00Z'), error: null },
      { id: 'r2', name: 'b', status: 'SENT', at: at('2026-05-02T00:00:00Z'), error: null },
    ],
  });
  const snapshot = JSON.stringify(sources);

  buildActivities(sources);

  assert.equal(JSON.stringify(sources), snapshot);
});
