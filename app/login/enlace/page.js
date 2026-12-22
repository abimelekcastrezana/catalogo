import LoginLinkClient from './LoginLinkClient';

export const metadata = { title: 'Entrar con enlace', robots: { index: false } };

// El enlace NO se usa al abrir la página: algunos correos abren los enlaces solos para revisarlos y
// lo gastarían. Se usa hasta que la persona da clic en "Entrar".
export default async function LoginLinkPage({ searchParams }) {
  const { token } = await searchParams;
  return <LoginLinkClient token={typeof token === 'string' ? token : ''} />;
}
