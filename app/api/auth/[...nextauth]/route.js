import NextAuth from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';

async function account() {
  return import('../../../../lib/services/accountService.js');
}

const sessionUser = (user) => ({ id: user.id, email: user.email, vendorId: user.vendorId, role: user.role });

// Un solo sistema de sesión (JWT de NextAuth) con varias formas de entrar: código al correo (la
// principal), contraseña, enlace al correo (correos viejos) y el token de un solo uso del registro.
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
    // Código de 6 dígitos que llega al correo.
    CredentialsProvider({
      id: 'email-code',
      name: 'Código al correo',
      // "otp" y no "code": NextAuth reserva "code" para sus inicios de sesión externos.
      credentials: { email: { label: 'Email', type: 'email' }, otp: { label: 'Código', type: 'text' } },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.otp) throw new Error('Escribe tu correo y el código.');
        const { userFromLoginCode } = await account();
        return sessionUser(await userFromLoginCode(credentials.email, credentials.otp));
      },
    }),
    // Recién registrado (sin contraseña): abre la sesión una vez.
    CredentialsProvider({
      id: 'signup',
      name: 'Registro',
      credentials: { token: { label: 'Token', type: 'text' } },
      async authorize(credentials) {
        const { userFromSignupToken } = await account();
        const user = await userFromSignupToken(credentials?.token);
        if (!user) throw new Error('Tu cuenta quedó creada. Entra con un código a tu correo.');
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
