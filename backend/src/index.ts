import express from 'express';
import { ApolloServer } from '@apollo/server';
import { expressMiddleware } from '@as-integrations/express5';
import cors from 'cors';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { typeDefs } from './graphql/typeDefs.js';
import { resolvers, type Context } from './graphql/resolvers.js';
import { getSessionFromAuthHeader } from './auth.js';
import { SEED_USER } from './data/mockData.js';
import { migrateEvents } from './models/Event.js';
import { migrateUsersToClerkIds } from './migrateToClerkIds.js';
import { handleMcpNotAllowed, handleMcpPost } from './mcp/http.js';
import { authorizationServerMetadata, oauthIssuer, protectedResourceMetadata } from './mcp/oauth.js';

dotenv.config();

const app = express();
const port = process.env.PORT || 4000;
const useMock = process.env.USE_MOCK === 'true';

async function startServer() {
  // Connect to MongoDB only in non-mock mode
  if (useMock) {
    console.log('🧪 Running in MOCK mode — no database connection');
  } else {
    const mongoUri = process.env.MONGODB_URI;
    if (!mongoUri) {
      console.error('❌ MONGODB_URI not set. Use USE_MOCK=true for mock mode.');
      process.exit(1);
    }
    await mongoose.connect(mongoUri);
    console.log('✅ Connected to MongoDB');
    await migrateEvents();
    await migrateUsersToClerkIds();
  }

  if (!useMock && !process.env.CLERK_SECRET_KEY) {
    console.warn('⚠️  CLERK_SECRET_KEY not set — every request will be unauthenticated.');
  }

  if (!useMock && !oauthIssuer) {
    console.warn('⚠️  CLERK_PUBLISHABLE_KEY not set — AI agents can only connect to /mcp with API keys.');
  }

  const server = new ApolloServer<Context>({
    typeDefs,
    resolvers,
  });

  await server.start();

  app.use(
    '/graphql',
    cors<cors.CorsRequest>(),
    express.json(),
    expressMiddleware(server, {
      context: async ({ req }): Promise<Context> => {
        // Mock mode has no Clerk: everyone is the seed user.
        if (useMock) return { user: SEED_USER, fromOtherApp: false };
        const session = await getSessionFromAuthHeader(req.headers.authorization);
        return {
          user: session?.user ?? null,
          fromOtherApp: session?.fromOtherApp ?? false,
          sessionToken: session?.token ?? null,
        };
      },
    }),
  );

  // MCP endpoint for AI agents, authenticated with personal API keys.
  app.post('/mcp', cors<cors.CorsRequest>(), express.json({ limit: '1mb' }), handleMcpPost);
  app.get('/mcp', handleMcpNotAllowed);
  app.delete('/mcp', handleMcpNotAllowed);
  // OAuth discovery, so agents can sign in with the user's Clerk account.
  app.get(
    ['/.well-known/oauth-protected-resource', '/.well-known/oauth-protected-resource/mcp'],
    protectedResourceMetadata,
  );
  app.get('/.well-known/oauth-authorization-server', authorizationServerMetadata);

  app.listen(port, () => {
    const mode = useMock ? '🧪 MOCK' : '🗄️  DB';
    console.log(`Server ready at http://localhost:${port}/graphql [${mode}]`);
    console.log(`MCP endpoint at http://localhost:${port}/mcp`);
  });
}

startServer().catch(console.error);
