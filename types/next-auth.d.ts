import type { UserRole } from '@/types';
import 'next-auth';

declare module 'next-auth' {
  interface User {
    id:   string;
    role: UserRole;
    name: string;
  }

  interface Session {
    user: {
      id:    string;
      email: string;
      name:  string;
      role:  UserRole;
    };
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id:   string;
    role: UserRole;
    name: string;
  }
}
