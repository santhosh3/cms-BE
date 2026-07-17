import passport from 'passport';
import { Strategy as GitHubStrategy } from 'passport-github2';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import { db } from './db.js';
import dotenv from 'dotenv';

dotenv.config();

passport.use(
  new GitHubStrategy(
    {
      clientID: process.env.GITHUB_CLIENT_ID!,
      clientSecret: process.env.GITHUB_CLIENT_SECRET!,
      callbackURL: 'http://localhost:4000/auth/github/callback',
    },
    (accessToken: string, refreshToken: string, profile: any, done: any) => {
      console.log(profile);
      try {
        const email = profile.emails && profile.emails.length > 0
          ? profile.emails[0].value
          : undefined;
        const avatarUrl = profile.photos && profile.photos.length > 0
          ? profile.photos[0].value
          : undefined;
        const user = db.findOrCreateUser({
          id: profile.id,
          username: profile.username,
          email: email,
          avatarUrl: avatarUrl
        });
        return done(null, user);
      } catch (error) {
        return done(error, null);
      }
    }
  )
);

// https://console.cloud.google.com/auth/clients?project=node-sheets-integration

passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      callbackURL: 'http://localhost:4000/auth/google/callback',
    },
    (accessToken: string, refreshToken: string, profile: any, done) => {
      try {
        const user = db.findOrCreateUser({
          id: profile.id,
          username: profile.displayName || 'Google User',
          email: profile.emails?.[0]?.value,
          avatarUrl: profile.photos?.[0]?.value
        });
        return done(null, user as any);
      } catch (error) {
        return done(error, undefined);
      }
    }
  )
);

export default passport;