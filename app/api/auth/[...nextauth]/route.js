import NextAuth from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';

async function account() {
  return import('../../../../lib/services/accountService.js');
}

const sessionUser = (user) => ({ id: user.id, email: user.email, vendorId: user.vendorId, role: user.role });

// Un solo sistema de sesión (JWT de NextAuth) con dos formas de entrar: contraseña y enlace al correo.
export const authOptions = {
  providers: [
    CredentialsProvider({
      id: 'credentials',
      name: 'Credentials',
      credentials: {
        email: { label: 'Email', type: 'email', placeholder: 'jane@doe.com' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error('Email and password required');
        }
        const { userFromPassword } = await account();
        const user = await userFromPassword(credentials.email, credentials.password);
        if (!user) {
          throw new Error('Invalid email or password');
        }
        return sessionUser(user);
      },
    }),
    // Enlace de un solo uso que llega al correo (solo a correos verificados).
    CredentialsProvider({
      id: 'login-link',
      name: 'Enlace al correo',
      credentials: { token: { label: 'Token', type: 'text' } },
      async authorize(credentials) {
        const { userFromLoginLink } = await account();
        const user = await userFromLoginLink(credentials?.token);
        if (!user) {
          throw new Error('El enlace ya se usó o venció');
        }
        return sessionUser(user);
      },
    }),
  ],
  session: {
    strategy: 'jwt',
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.vendorId = user.vendorId;
        token.email = user.email;
        token.role = user.role;
      }
      return token;
    },
    async session({ session, token }) {
      session.user = {
        id: token.id,
        vendorId: token.vendorId,
        email: token.email,
        role: token.role || 'vendor',
      };
      return session;
    },
  },
  secret: process.env.JWT_SECRET,
};

const handler = NextAuth(authOptions);

export { handler as GET, handler as POST };
