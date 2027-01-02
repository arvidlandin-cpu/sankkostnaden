import test from 'node:test';
import assert from 'node:assert/strict';
import { travelCoverDates } from '../lib/travelCoverDates.ts';

test('inclusive 45 and 60 day boundaries', () => {
  assert.deepEqual(travelCoverDates('2027-01-15', '2027-03-01', 45), {
    status: 'ok', tripDays: 46, boundary: { lastByCount: '2027-02-28', nextDay: '2027-03-01', daysBeyond: 1 },
  });
  assert.deepEqual(travelCoverDates('2027-01-15', '2027-03-15', 60), {
    status: 'ok', tripDays: 60, boundary: { lastByCount: '2027-03-15', nextDay: '2027-03-16', daysBeyond: 0 },
  });
});

test('unknown terms still give a trip length without a boundary', () => {
  assert.deepEqual(travelCoverDates('2027-01-15', '2027-01-15', null), {
    status: 'ok', tripDays: 1, boundary: null,
  });
});

test('leap day and Swedish summer time changes use calendar days', () => {
  assert.equal(travelCoverDates('2028-02-28', '2028-03-01', null).tripDays, 3);
  assert.equal(travelCoverDates('2027-03-27', '2027-03-29', null).tripDays, 3);
  assert.equal(travelCoverDates('2027-10-30', '2027-11-01', null).tripDays, 3);
});

test('absent, invalid and reversed inputs never produce a date', () => {
  assert.deepEqual(travelCoverDates('', '2027-01-15', 45), { status: 'incomplete' });
  assert.deepEqual(travelCoverDates('2027-02-29', '2027-03-01', 45), { status: 'invalid' });
  assert.deepEqual(travelCoverDates('2027-01-16', '2027-01-15', 45), { status: 'reversed' });
});
