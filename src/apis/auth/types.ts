export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
  googleId?: string;
  githubId?: string;
}

export type User = AuthUser;

declare global {
  namespace Express {
    interface User {
      id: string;
      username: string;    
      email?: string;
      avatarUrl?: string;
    }
  }
}