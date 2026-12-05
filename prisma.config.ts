import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: process.env.DATABASE_URL,
    // Throwaway database that `migrate dev` uses to check migrations. Only needed when the
    // server can't create one itself, like the local `prisma dev` server.
    shadowDatabaseUrl: process.env.SHADOW_DATABASE_URL || undefined,
  },
});
