// Run with `pnpm --filter backend test`. Uses the in-memory mock data source.
process.env.USE_MOCK = 'true';

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ApolloServer } from '@apollo/server';
import { typeDefs } from '../src/graphql/typeDefs.js';
import { resolvers, type Context } from '../src/graphql/resolvers.js';
import { SEED_USER } from '../src/data/mockData.js';
import { defaultEndTime } from '../src/schedule.js';

const server = new ApolloServer<Context>({ typeDefs, resolvers });

async function run(query: string) {
  const res = await server.executeOperation({ query }, { contextValue: { user: SEED_USER, fromOtherApp: false } });
  if (res.body.kind !== 'single') throw new Error('unexpected incremental response');
  return res.body.singleResult;
}

test('defaultEndTime is one hour after the start', () => {
  assert.equal(defaultEndTime('2026-12-24T10:00:00.000Z'), '2026-12-24T11:00:00.000Z');
  assert.equal(defaultEndTime('2026-12-24T17:30:00+07:00'), '2026-12-24T11:30:00.000Z');
});

test('createEvent without endTime uses the form defaults', async () => {
  const result = await run(
    'mutation { createEvent(input: { title: "Quick call", startTime: "2026-12-24T10:00:00.000Z" }) { endTime participation icon } }',
  );
  assert.equal(result.errors, undefined);
  const event = (result.data as { createEvent: { endTime: string; participation: string; icon: string | null } })
    .createEvent;
  assert.equal(event.endTime, '2026-12-24T11:00:00.000Z');
  assert.equal(event.participation, 'JOINED');
  assert.equal(event.icon, null);
});

test('createEvent keeps an explicit endTime', async () => {
  const result = await run(
    'mutation { createEvent(input: { title: "Long call", startTime: "2026-12-24T10:00:00.000Z", endTime: "2026-12-24T12:30:00.000Z" }) { endTime } }',
  );
  assert.equal(result.errors, undefined);
  assert.equal((result.data as { createEvent: { endTime: string } }).createEvent.endTime, '2026-12-24T12:30:00.000Z');
});
