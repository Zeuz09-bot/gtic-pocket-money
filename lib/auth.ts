import type { NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import bcrypt from 'bcryptjs';
import { query } from '@/lib/db';
import type { UserRole } from '@/types';

interface DbUser {
  id: string;
  email: string;
  password_hash: string;
  role: UserRole;
  name: string;
  is_active: boolean;
}

export const authOptions: NextAuthOptions = {
  session: {
    strategy: 'jwt',
    maxAge: 30 * 60, // 30 minutes — matches IdleTimerProvider
  },

  providers: [
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        email:    { label: 'Email',    type: 'email' },
        password: { label: 'Password', type: 'password' },
      },

      async authorize(credentials) {
        if (!credentials?.email || !credentials.password) return null;

        try {
          const result = await query<DbUser>(
            'SELECT id, email, password_hash, role, name, is_active FROM users WHERE email = $1 LIMIT 1',
            [credentials.email.toLowerCase().trim()]
          );

          const user = result.rows[0];
          if (!user) return null;
          if (!user.is_active) return null;

          const passwordMatch = await bcrypt.compare(credentials.password, user.password_hash);
          if (!passwordMatch) return null;

          return {
            id:    user.id,
            email: user.email,
            name:  user.name,
            role:  user.role,
          };
        } catch (err) {
          console.error('NextAuth authorize error:', (err as Error).message);
          return null;
        }
      },
    }),
  ],

  callbacks: {
    async jwt({ token, user }) {
      // On initial sign-in `user` is populated — persist fields into JWT
      if (user) {
        token.id   = user.id;
        token.role = (user as typeof user & { role: UserRole }).role;
        token.name = user.name ?? '';
      }
      return token;
    },

    async session({ session, token }) {
      if (token && session.user) {
        session.user.id   = token.id   as string;
        session.user.role = token.role as UserRole;
        session.user.name = token.name as string;
      }
      return session;
    },
  },

  pages: {
    signIn: '/login',
    error:  '/login',
  },

  secret: process.env.NEXTAUTH_SECRET,
};
