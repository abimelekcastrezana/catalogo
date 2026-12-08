import { describeUploadLink } from '@/lib/tools/uploadLinks';
import { Card, CardContent, CardHeader, CardTitle } from '@/app/components/ui/card';
import UploadPhotoForm from './UploadPhotoForm';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Subir foto', robots: { index: false, follow: false }, referrer: 'no-referrer' };

export default async function UploadPhotoPage({ params }) {
  const { token } = await params;
  const info = await describeUploadLink(token).catch(() => null);

  return (
    <main className="page-shell">
      <Card className="border-[var(--border)] bg-[var(--surface)]">
        <CardHeader>
          <CardTitle className="page-title">Subir foto</CardTitle>
          {info && <p className="page-subtitle [overflow-wrap:anywhere]">{info.storeName} · {info.label}</p>}
        </CardHeader>
        <CardContent>
          {info ? <UploadPhotoForm token={token} /> : <p role="alert" className="m-0">Este enlace ya se usó o venció. Pide uno nuevo.</p>}
        </CardContent>
      </Card>
    </main>
  );
}
