import test from 'node:test';
import assert from 'node:assert/strict';
import { dateGroup, displayDateField, formatNoteDate, sortNotes } from './sorting.js';

const notes = [
  { id: 'a', title: 'banana', pinned: false, updated_at: '2026-10-20T10:00:00Z', created_at: '2026-01-01T00:00:00Z' },
  { id: 'b', title: 'Apple', pinned: false, updated_at: '2026-10-25T10:00:00Z', created_at: '2026-05-01T00:00:00Z' },
  { id: 'c', title: 'cherry', pinned: true, updated_at: '2026-01-01T10:00:00Z', created_at: '2025-01-01T00:00:00Z' },
  { id: 'd', title: 'Note 10', pinned: false, updated_at: '2026-10-01T10:00:00Z', created_at: '2026-10-24T00:00:00Z' },
  { id: 'e', title: 'Note 9', pinned: false, updated_at: '2026-10-02T10:00:00Z', created_at: '2026-10-23T00:00:00Z' },
];
const ids = (list) => list.map((n) => n.id).join('');

test('sortNotes keeps pinned first and sorts by the chosen field', () => {
  assert.equal(ids(sortNotes(notes, 'updated')), 'cbaed');
  assert.equal(ids(sortNotes(notes, 'created')), 'cdeba');
  assert.equal(ids(sortNotes(notes, 'title')), 'cbaed');
});

test('date sorts compare server and draft timestamps in chronological order', () => {
  const mixed = [
    { id: 'a', pinned: false, updated_at: '2026-11-30T12:00:00+00:00', created_at: '2026-11-30T12:00:00+00:00' },
    { id: 'b', pinned: false, updated_at: '2026-11-30T12:00:00.000001+00:00', created_at: '2026-11-30T12:00:00.000001+00:00' },
    { id: 'c', pinned: false, updated_at: '2026-11-30T12:00:00.001Z' },
    { id: 'd', pinned: false, updated_at: '2026-11-30T07:00:00.00102-05:00', created_at: '2026-11-30T07:00:00.00102-05:00' },
    { id: 'e', pinned: false },
  ];
  assert.equal(ids(sortNotes(mixed, 'updated')), 'dcbae');
  assert.equal(ids(sortNotes(mixed, 'created')), 'dcbae');
});

test('equal titles are sorted by the most recent edit', () => {
  const tied = [
    { id: 'a', title: 'Heading', pinned: false, updated_at: '2026-11-30T12:00:00+00:00' },
    { id: 'b', title: 'heading', pinned: false, updated_at: '2026-11-30T12:00:00.001Z' },
  ];
  assert.equal(ids(sortNotes(tied, 'title')), 'ba');
});

test('title and edited sorts display the edit timestamp, and created sort displays the creation timestamp', () => {
  const note = {
    title: '2020-01-01',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-10-20T10:00:00Z',
  };
  assert.equal(note[displayDateField('title')], note.updated_at);
  assert.equal(note[displayDateField('updated')], note.updated_at);
  assert.equal(note[displayDateField('created')], note.created_at);
});

test('dateGroup buckets like Apple Notes', () => {
  const now = new Date(2026, 9, 26, 15, 0); // 26 Oct 2026, local time
  const at = (y, m, d, h = 9) => new Date(y, m, d, h).toISOString();
  assert.equal(dateGroup(at(2026, 9, 26, 1), now), 'Today');
  assert.equal(dateGroup(at(2026, 9, 25, 23), now), 'Yesterday');
  assert.equal(dateGroup(at(2026, 9, 21), now), 'Previous 7 Days');
  assert.equal(dateGroup(at(2026, 9, 1), now), 'Previous 30 Days');
  assert.equal(dateGroup(at(2026, 2, 3), now), new Date(2026, 2, 3).toLocaleDateString([], { month: 'long' }));
  assert.equal(dateGroup(at(2024, 6, 1), now), '2024');
});

test('formatNoteDate switches from weekdays to dates at seven local calendar days', () => {
  const now = new Date(2026, 9, 26, 8);
  const sixDaysAgo = new Date(2026, 9, 20, 23);
  const sevenDaysAgo = new Date(2026, 9, 19, 23);

  assert.equal(formatNoteDate(sixDaysAgo.toISOString(), now), sixDaysAgo.toLocaleDateString([], { weekday: 'long' }));
  assert.equal(dateGroup(sevenDaysAgo.toISOString(), now), 'Previous 30 Days');
  assert.equal(formatNoteDate(sevenDaysAgo.toISOString(), now), sevenDaysAgo.toLocaleDateString([], { day: 'numeric', month: 'short' }));
});
