import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';
import passport from 'passport';
import { ApolloServer } from '@apollo/server';
import { expressMiddleware } from '@as-integrations/express4';
import knex, { Knex } from 'knex';
import { readFileSync, existsSync, writeFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { handleOAuthCallback, refreshToken } from './utils/helper.js';

import { createTableResolver } from '../src/apis/table.js';
import { GraphQLContext } from './types.js';

import { db as userStore } from './apis/auth/db.js';
import './apis/auth/passport.js';
import { GraphQLError } from 'graphql';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const typeDefs = readFileSync(join(__dirname, 'schema.graphql'), 'utf-8');
const dbPath = './dynamic_database.sqlite';
const port = Number(process.env.PORT || 4000);

const ACCESS_SECRET = process.env.ACCESS_SECRET || 'super_secret_access';

// --- 1. Initialize SQLite ---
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
    const app = express();

    app.use(cors({ credentials: true, origin: 'http://localhost:3000' }));
    app.use(express.json());
    app.use(cookieParser());
    app.use(passport.initialize());

    // github Login
    app.get('/auth/github', passport.authenticate('github', { scope: ['user:email'] }));
    app.get('/auth/github/callback', passport.authenticate('github', { session: false }), handleOAuthCallback);

    // google Login
    app.get('/auth/google', passport.authenticate('google', { scope: ['profile', 'email'] }));
    app.get('/auth/google/callback', passport.authenticate('google', { session: false }), handleOAuthCallback);

    // get accessToken from refresh token
    app.post('/auth/refresh', refreshToken);

    app.post('/auth/logout', (req, res) => {
        res.clearCookie('refreshToken');
        res.json({ message: 'Logged out successfully' });
    });

    const server = new ApolloServer<GraphQLContext>({
        typeDefs,
        resolvers: {
            ...createTableResolver
        }
    });

    await server.start();

    app.use(
        '/',
        cors({ credentials: true, origin: 'http://localhost:3000' }),
        express.json(),
        (req, _, next) => {
            if (!req.body) req.body = {};
            next();
        },
        expressMiddleware(server, {
            context: async ({ req }: { req: express.Request }) => {
                const authHeader = req.headers.authorization || '';
                const token = authHeader.replace('Bearer ', '');
                let userId: string | null = null;
                let currentUser = null;
                if (!token) {
                    throw new GraphQLError('You are not authenticated. Please provide a valid token.', {
                        extensions: { code: 'UNAUTHENTICATED' },
                    });
                }
                try {
                    const decoded = jwt.verify(token, ACCESS_SECRET) as { userId: string };
                    userId = decoded.userId;
                    currentUser = userStore.getUsers().find(u => u.id === userId);
                    if (!currentUser) {
                        throw new Error('User no longer exists');
                    }
                } catch (err) {
                    throw new GraphQLError('Your token is invalid or has expired.', {
                        extensions: { code: 'UNAUTHENTICATED' },
                    });
                }
                return {
                    db,
                    userId,
                    user: currentUser
                };
            },
        })
    );

    app.listen(port, () => {
        console.log(`🚀 GraphQL API ready at: http://localhost:${port}/graphql`);
        console.log(`🔑 Auth endpoints ready for github: http://localhost:${port}/auth/github`);
        console.log(`🔑 Auth endpoints ready for google: http://localhost:${port}/auth/google`);
    });
};

startServer().catch((err) => console.error('Application error:', err));