import test from 'node:test';
import assert from 'node:assert/strict';
import { annualCheckIcs, planAnnualCheck, stockholmToday } from '../lib/annualCheckCalendar.ts';

test('notice reference is three calendar months, clamped including leap years', () => {
  assert.equal(planAnnualCheck('2026-01-31', true, 30, '2026-02-01').reference, '2026-04-30');
  assert.equal(planAnnualCheck('2027-11-30', true, 60, '2027-12-01').reference, '2028-02-29');
  assert.equal(planAnnualCheck('2026-11-30', true, 60, '2026-12-01').reference, '2027-02-28');
});
test('unknown/future notices and expired reminders do not export', () => {
  for (const bad of ['', '2026-02-30', '2027-01-01']) assert.equal(planAnnualCheck(bad, true, 30, '2026-12-29'), null);
  assert.equal(planAnnualCheck('2026-09-29', true, 30, '2026-12-29').reminder, null);
  assert.equal(planAnnualCheck('2027-01-01', false, 60, '2026-12-29').reminder, '2026-12-29');
  assert.equal(stockholmToday(new Date('2026-12-29T23:30:00Z')), '2026-12-30');
});
test('calendar contains only local reminder date, generic title and no links or source date', () => {
  const uid = 'a'.repeat(36);
  const text = annualCheckIcs('2026-12-29', uid, new Date('2026-12-28T12:05:15Z'));
  assert.match(text, /DTSTART;VALUE=DATE:20261229\r\n/);
  assert.match(text, /DTSTAMP:20261228T120515Z\r\n/);
  assert.doesNotMatch(text, /https?:|DTEND|ATTENDEE|ORGANIZER|TRIGGER/);
});
