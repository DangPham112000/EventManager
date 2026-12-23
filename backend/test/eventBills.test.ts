// Run with `pnpm --filter backend test`. Uses the in-memory mock data source and a stand-in for
// Bill Splitter's GraphQL endpoint.
process.env.USE_MOCK = 'true';

import { after, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { ApolloServer } from '@apollo/server';
import { typeDefs } from '../src/graphql/typeDefs.js';
import { resolvers, type Context } from '../src/graphql/resolvers.js';
import { SEED_USER } from '../src/data/mockData.js';

const server = new ApolloServer<Context>({ typeDefs, resolvers });

let reply: { status: number; body: unknown };
let received: { authorization?: string; ids: string[] } | null;

const billSplitter = createServer((req, res) => {
  let raw = '';
  req.on('data', (chunk) => (raw += chunk));
  req.on('end', () => {
    received = { authorization: req.headers.authorization, ids: JSON.parse(raw).variables.ids };
    res.writeHead(reply.status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(reply.body));
  });
});

before(async () => {
  await new Promise<void>((resolve) => billSplitter.listen(0, '127.0.0.1', resolve));
  process.env.BILL_SPLITTER_GRAPHQL_URL = `http://127.0.0.1:${(billSplitter.address() as AddressInfo).port}/graphql`;
});
after(() => billSplitter.close());
beforeEach(() => {
  received = null;
  reply = { status: 200, body: { data: { splittersOfEvents: [] } } };
});

async function eventBills(sessionToken: string | null = 'token-1') {
  const res = await server.executeOperation<{ eventBills: { eventId: string; name: string | null }[] | null }>(
    { query: '{ eventBills { eventId name } }' },
    { contextValue: { user: SEED_USER, fromOtherApp: false, sessionToken } },
  );
  if (res.body.kind !== 'single') throw new Error('unexpected incremental response');
  assert.equal(res.body.singleResult.errors, undefined);
  return res.body.singleResult.data!.eventBills?.map((bill) => ({ ...bill })) ?? null;
}

test("asks about the user's own events only, with the user's token", async () => {
  reply.body = {
    data: {
      splittersOfEvents: [
        { eventManagerEventId: 'evt-010', splitter: { name: 'Happy hour' } },
        { eventManagerEventId: 'evt-016', splitter: null },
      ],
    },
  };
  assert.deepEqual(await eventBills(), [
    { eventId: 'evt-010', name: 'Happy hour' },
    { eventId: 'evt-016', name: null },
  ]);
  assert.equal(received?.authorization, 'Bearer token-1');
  assert.ok(received?.ids.includes('evt-010'));
  assert.ok(!received?.ids.includes('evt-013'), "another user's event is not asked about");
});

test('no bills is an empty list, a Bill Splitter failure is null', async () => {
  assert.deepEqual(await eventBills(), []);

  reply = { status: 200, body: { errors: [{ message: 'Cannot query field' }] } };
  assert.equal(await eventBills(), null);

  reply = { status: 502, body: {} };
  assert.equal(await eventBills(), null);
});

test('without a session token Bill Splitter is not asked', async () => {
  assert.equal(await eventBills(null), null);
  assert.equal(received, null);
});
