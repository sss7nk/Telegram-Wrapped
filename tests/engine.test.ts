import { describe, expect, it } from 'vitest';
import { readExports } from '../src/data/import.ts';
import { analyze, defaultQuery } from '../src/data/analyze.ts';

const row = (id: number, patch: object = {}) => ({ id, type: 'message', from_id: 'user1', from: 'Алекс', date: '2024-02-29T23:15:00Z', text: 'Привет, мир 👨‍👩‍👧‍👦 👍🏽 🇫🇮 1️⃣', ...patch });
const dm = { id: 2, name: 'Алекс', type: 'personal_chat', messages: [
  row(1, { from_id: 'user2', date: '2024-02-29T22:15:00Z', text: [{type: 'bold', text: 'Hello'}, ' world'] }),
  row(2, { media_type: 'voice_message', duration_seconds: 45, reply_to_message_id: 1 }),
  row(3, { media_type: 'video_message', text: undefined, text_entities: [{ type: 'plain', text: 'again' }] }),
  row(4, { type: 'service', from_id: undefined, actor_id: 'user1', action: 'phone_call', discard_reason: 'hangup', duration_seconds: 60 }),
  row(5, { type: 'service', action: 'phone_call', discard_reason: 'missed', duration_seconds: 10 }),
  row(6, { from_id: undefined, text: '' }), row(7, { date: 'bad' }),
  row(8, { date: '2023-12-31T23:55:00Z' }),
] };
const group = { id: 2, name: 'Группа', type: 'private_supergroup', messages: [row(1, { from_id: 'user2' }), row(2, { text: '' })] };
const file = (x: unknown, name = 'result.json') => new File([JSON.stringify(x)], name);
const full = { chats: { list: [dm] }, left_chats: { list: [group] }, personal_information: { user_id: 1, first_name: 'Алекс' } };
const query = { ...defaultQuery(2024), owner: 'user1', zone: 'UTC', excludedScopes: [] };

describe('Telegram export', () => {
  it('uses stable identifiers, namespace-aware chat keys, and deduplicates repeat imports', async () => {
    const data = await readExports([file(full), file(dm)]);
    expect(data.catalog.owner).toBe('user1');
    expect(data.catalog.participants.filter(p => p.name === 'Алекс').length).toBe(2);
    expect(data.catalog.chats.length).toBe(2);
    expect(data.catalog.quality.duplicates).toBe(7);
    const s = analyze(data, query);
    expect([s.sent,s.received,s.groupOthers,s.unknown]).toEqual([3,1,1,1]);
    expect(s.people[0]).toMatchObject({ sent: 2, other: 1 });
    expect(s.reply.mine).toMatchObject({ count: 1, median: 3600 });
  });
  it('aggregates calls, durations, Unicode, leap days and entity formats', async () => {
    const s = analyze(await readExports([file(full)]), query);
    expect(s.voice).toMatchObject({ count: 1, timed: 1, seconds: 45 });
    expect(s.video).toMatchObject({ count: 1, timed: 0 });
    expect(s.calls).toMatchObject({ count: 1, seconds: 60 });
    expect(s.days['2024-02-29']).toBe(3);
    expect(s.words.some(([word]) => word === 'again')).toBe(true);
    for(const emoji of ['👨‍👩‍👧‍👦','👍🏽','🇫🇮','1️⃣']) expect(s.emoji).toContainEqual([emoji,1]);
  });
  it('converts UTC at year and period boundaries, excludes categories and attributes by ID', async () => {
    const data = await readExports([file(full)]);
    expect(analyze(data, { ...query, zone: 'Europe/Moscow', start: '2024-01-01', end: '2024-01-01' }).sent).toBe(1);
    expect(analyze(data, { ...query, start: '2024-01-01', end: '2024-01-01' }).sent).toBe(0);
    expect(analyze(data, { ...query, excludedKinds: ['group'] }).sent).toBe(2);
    expect(analyze(data, { ...query, owner: 'user2' }).sent).toBe(2);
  });
  it('supports a single chat in arbitrary field order and does not infer a name as the owner', async () => {
    const data = await readExports([file({ messages: dm.messages, id: 2, type: 'personal_chat', name: 'Алекс' })]);
    expect(data.catalog.owner).toBeNull();
    expect(data.catalog.years).toEqual([2024,2023]);
    expect(data.catalog.quality.badDates).toBe(1);
    expect(analyze(data, query).sent).toBe(2);
  });
  it('permits recognized empty exports and rejects empty, damaged or irrelevant files', async () => {
    expect((await readExports([file({chats:{list:[]}})])).catalog.chats).toEqual([]);
    for(const blob of ['', '{ "messages":[', '{}', '{"messages":1}', '{"messages":[]} false', '{"messages":[,]}'])
      await expect(readExports([new File([blob],'test.json')])).rejects.toThrow();
  });
  it('keeps duplicate names and separate chat scopes when chat identity is missing', async () => {
    const data = await readExports([file({type:'personal_chat',name:'Алекс',messages:[row(1)]}),file({type:'personal_chat',name:'Алекс',messages:[row(1)]})]);
    expect(data.catalog.chats).toHaveLength(2);
    expect(analyze(data,query).sent).toBe(2);
  });
});
