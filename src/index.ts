import { ApolloServer } from '@apollo/server';
import { startStandaloneServer } from '@apollo/server/standalone';
import knex, { Knex } from 'knex';
import { readFileSync } from 'fs';
import { createTableResolver } from '../src/apis/table.js';
import { GraphQLContext } from './types.js';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { existsSync, writeFileSync } from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const typeDefs = readFileSync(join(__dirname, 'schema.graphql'), 'utf-8');
const dbPath = './dynamic_database.sqlite';
const port = Number(process.env.PORT || 4000);

if (!existsSync(dbPath)) {
  console.log('Database file not found. Initializing empty SQLite file...');
  writeFileSync(dbPath, ''); 
}

const db: Knex = knex({
    client: 'sqlite3',
    connection: {
        filename: './dynamic_database.sqlite'
    },
    useNullAsDefault: true,
    pool: {
        afterCreate: (conn: any, cb: any) => {
            conn.run('PRAGMA foreign_keys = ON;', cb);
        }
    }
});

const startServer = async () => {
    const server = new ApolloServer<GraphQLContext>({
        typeDefs,
        resolvers: {
           ...createTableResolver
        }
    });

    const { url } = await startStandaloneServer(server, {
        context: async () => ({ db }),
        listen: { port },
    });

    console.log(`🚀 Standalone Apollo Server ready at: ${url}`);
};

startServer().catch((err) => console.error('Application error:', err));