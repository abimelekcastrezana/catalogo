import { linkTokenIsValid } from '@/lib/auth/tokens';
import RecoverClient from './RecoverClient';

export const metadata = { title: 'Recuperar contraseña', robots: { index: false } };
export const dynamic = 'force-dynamic';

// Sin token: pedir el enlace. Con token: elegir contraseña nueva (si sigue vigente).
export default async function RecoverPage({ searchParams }) {
  const { token } = await searchParams;
  const clean = typeof token === 'string' ? token : '';
  const valid = clean ? await linkTokenIsValid(clean, 'reset_password') : false;
  return <RecoverClient token={clean} tokenValid={valid} />;
}
