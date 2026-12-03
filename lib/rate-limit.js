// Límite de peticiones por clave (IP) en una ventana deslizante, EN MEMORIA.
// Limitaciones (documentadas a propósito): el contador vive en el proceso de Node, así que se
// reinicia al desplegar/reiniciar y no se comparte entre instancias (si algún día hay varias, hay
// que moverlo a Redis o a la BD). Frena abuso casual, no un ataque distribuido.
const buckets = globalThis.__rateLimitBuckets || (globalThis.__rateLimitBuckets = new Map());
const MAX_KEYS = 5000;

// Devuelve true si la petición entra; false si la clave ya agotó `limit` en `windowMs`.
export function allowRequest(key, { limit, windowMs }) {
  const now = Date.now();
  const hits = (buckets.get(key) || []).filter((t) => now - t < windowMs);
  if (hits.length >= limit) {
    buckets.set(key, hits);
    return false;
  }
  hits.push(now);
  buckets.set(key, hits);
  // Evita crecer sin fin: al pasar el tope, descarta las claves sin actividad reciente.
  if (buckets.size > MAX_KEYS) {
    for (const [k, v] of buckets) {
      if (!v.length || now - v[v.length - 1] > windowMs) buckets.delete(k);
    }
  }
  return true;
}

// IP del cliente. Detrás de Cloudflare viene en cf-connecting-ip; si no, el primer x-forwarded-for.
// Sin proxy de confianza estas cabeceras se pueden falsear (el límite sería evadible).
export function clientIp(request) {
  const h = request.headers;
  return (
    h.get('cf-connecting-ip') ||
    h.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    h.get('x-real-ip') ||
    'unknown'
  );
}
