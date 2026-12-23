import LoginClient from './LoginClient';

// CONTACT_WHATSAPP se lee en cada request (en build no está disponible).
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Iniciar sesión', robots: { index: false } };

export default function LoginPage() {
  const whatsappPhone = (process.env.CONTACT_WHATSAPP || '').replace(/[^0-9+]/g, '').replace(/^\+/, '');
  return <LoginClient whatsappPhone={whatsappPhone} />;
}
