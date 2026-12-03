import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MessageDirection } from '@prisma/client';
import {
  FOLLOW_UP_DELAY_MS,
  buildFollowUpBodyParams,
  countBodyVariables,
  isFollowUpDue,
  type FollowUpMessage,
} from './follow-up.util';

const NOW = new Date('2026-12-04T12:00:00Z');
const ENABLED_AT = new Date('2026-12-01T00:00:00Z');
const hoursAgo = (h: number) => new Date(NOW.getTime() - h * 60 * 60 * 1000);

const inbound = (at: Date, metadata: unknown = null): FollowUpMessage => ({
  direction: MessageDirection.INBOUND,
  timestamp: at,
  metadata,
});
const outbound = (at: Date, metadata: unknown = null): FollowUpMessage => ({
  direction: MessageDirection.OUTBOUND,
  timestamp: at,
  metadata,
});

const due = (newestFirst: FollowUpMessage[]) => isFollowUpDue(newestFirst, NOW, ENABLED_AT);

test('is due when our reply to the customer is older than 2 hours', () => {
  assert.equal(due([outbound(hoursAgo(2.1)), inbound(hoursAgo(3))]), true);
});

test('is not due before 2 hours have passed since the reply', () => {
  assert.equal(due([outbound(hoursAgo(1.9)), inbound(hoursAgo(3))]), false);
});

test('is due exactly at the 2 hour mark', () => {
  const reply = new Date(NOW.getTime() - FOLLOW_UP_DELAY_MS);
  assert.equal(due([outbound(reply), inbound(hoursAgo(3))]), true);
});

test('is not due when the customer spoke last', () => {
  assert.equal(due([inbound(hoursAgo(3)), outbound(hoursAgo(4))]), false);
});

test('is not due when a follow-up was already sent after the last customer message', () => {
  assert.equal(
    due([outbound(hoursAgo(1), { autoFollowUp: true }), outbound(hoursAgo(5)), inbound(hoursAgo(6))]),
    false,
  );
  assert.equal(
    due([outbound(hoursAgo(10), { autoFollowUp: true }), outbound(hoursAgo(15)), inbound(hoursAgo(16))]),
    false,
  );
});

test('is due again once the customer replied after an earlier follow-up and we answered', () => {
  assert.equal(
    due([outbound(hoursAgo(3)), inbound(hoursAgo(4)), outbound(hoursAgo(20), { autoFollowUp: true })]),
    true,
  );
});

test('ignores outside-hours auto-replies, which are not a real reply', () => {
  assert.equal(due([outbound(hoursAgo(3), { autoReply: true }), inbound(hoursAgo(3.1))]), false);
  assert.equal(
    due([outbound(hoursAgo(2.5), { autoReply: true }), outbound(hoursAgo(2.6)), inbound(hoursAgo(3))]),
    true,
  );
});

test('is not due when the last outbound message is a broadcast, not a reply', () => {
  assert.equal(due([outbound(hoursAgo(3), { broadcastId: 'b1' }), inbound(hoursAgo(30))]), false);
});

test('is not due when the customer never wrote anything', () => {
  assert.equal(due([outbound(hoursAgo(3))]), false);
  assert.equal(due([]), false);
});

test('is not due for replies sent before the feature was turned on', () => {
  const enabledAt = hoursAgo(2.5);
  assert.equal(isFollowUpDue([outbound(hoursAgo(3)), inbound(hoursAgo(4))], NOW, enabledAt), false);
});

test('is not due when the feature has never been turned on', () => {
  assert.equal(isFollowUpDue([outbound(hoursAgo(3)), inbound(hoursAgo(4))], NOW, null), false);
});

test('countBodyVariables counts distinct body placeholders', () => {
  const components = [
    { type: 'HEADER', format: 'TEXT', text: 'Halo {{1}}' },
    { type: 'BODY', text: 'Kak {{1}}, apakah ada yang bisa kami bantu? {{2}} {{1}}' },
  ];
  assert.equal(countBodyVariables(components), 2);
  assert.equal(countBodyVariables([{ type: 'BODY', text: 'Tanpa variabel' }]), 0);
  assert.equal(countBodyVariables(null), 0);
});

test('buildFollowUpBodyParams fills {{1}} with the contact name, or a greeting fallback', () => {
  assert.deepEqual(buildFollowUpBodyParams(0, 'Budi'), []);
  assert.deepEqual(buildFollowUpBodyParams(1, 'Budi'), ['Budi']);
  assert.deepEqual(buildFollowUpBodyParams(1, '  '), ['Kak']);
  assert.deepEqual(buildFollowUpBodyParams(1, null), ['Kak']);
});
