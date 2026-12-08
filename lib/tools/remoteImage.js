// Descarga de una foto por URL con protección contra SSRF: solo HTTPS al puerto 443, la dirección
// se valida en el mismo momento de conectar (sin carrera de DNS) y en cada redirección.
import dns from 'dns';
import https from 'https';
import net from 'net';
import { MAX_UPLOAD_BYTES, formatMegabytes } from '@/app/lib/images';
import { ToolError } from './errors';

const MAX_REDIRECTS = 3;
const TIMEOUT_MS = 15000;

const blocked = new net.BlockList();
for (const [ip, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
  ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15],
  ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
]) blocked.addSubnet(ip, bits, 'ipv4');

// En IPv6 solo se permite unicast global (2000::/3), menos los rangos que encapsulan IPv4 o son de ejemplo.
const globalV6 = new net.BlockList();
globalV6.addSubnet('2000::', 3, 'ipv6');
const blockedV6 = new net.BlockList();
for (const [ip, bits] of [['2001::', 23], ['2001:db8::', 32], ['2002::', 16], ['3fff::', 20]]) blockedV6.addSubnet(ip, bits, 'ipv6');

export function isPublicAddress(address) {
  const family = net.isIP(address);
  if (family === 4) return !blocked.check(address, 'ipv4');
  if (family === 6) return globalV6.check(address, 'ipv6') && !blockedV6.check(address, 'ipv6');
  return false;
}

const forbidden = () => new ToolError('url_not_allowed', 'Esa dirección no está permitida. Usa un enlace HTTPS público.');
const failed = () => new ToolError('download_failed', 'No se pudo descargar la imagen de esa dirección.');
const tooLarge = () => new ToolError('too_large', `La imagen pesa más de ${formatMegabytes(MAX_UPLOAD_BYTES)}.`);

function safeLookup(hostname, options, callback) {
  dns.lookup(hostname, { all: true, verbatim: true }, (error, addresses) => {
    if (error) return callback(error);
    if (!addresses.length || !addresses.every((a) => isPublicAddress(a.address))) return callback(forbidden());
    return options.all ? callback(null, addresses) : callback(null, addresses[0].address, addresses[0].family);
  });
}

function parse(raw, base) {
  let url;
  try {
    url = new URL(raw, base);
  } catch {
    throw forbidden();
  }
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (url.protocol !== 'https:' || url.port || url.username || url.password) throw forbidden();
  // Con una IP literal no se consulta DNS: se valida aquí.
  if (net.isIP(host) && !isPublicAddress(host)) throw forbidden();
  return url;
}

function request(url, signal) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { lookup: safeLookup, signal, agent: false, headers: { 'User-Agent': 'TiendaTap-ImageFetcher', Accept: 'image/*' } }, (res) => {
      const { statusCode, headers } = res;
      if (statusCode >= 300 && statusCode < 400 && headers.location) {
        res.destroy();
        return resolve({ location: headers.location });
      }
      if (statusCode !== 200) {
        res.destroy();
        return reject(failed());
      }
      if (Number(headers['content-length']) > MAX_UPLOAD_BYTES) {
        res.destroy();
        return reject(tooLarge());
      }
      const chunks = [];
      let size = 0;
      res.on('data', (chunk) => {
        size += chunk.length;
        if (size > MAX_UPLOAD_BYTES) {
          res.destroy();
          reject(tooLarge());
        } else chunks.push(chunk);
      });
      res.on('end', () => resolve({ body: Buffer.concat(chunks) }));
      res.on('error', () => reject(failed()));
      return undefined;
    });
    req.on('error', (error) => reject(error instanceof ToolError ? error : failed()));
  });
}

// Devuelve un objeto con la forma que espera imageService (size + arrayBuffer).
export async function fetchImage(rawUrl) {
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  let url = parse(rawUrl);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const result = await request(url, signal);
    if (result.body) return { size: result.body.length, arrayBuffer: async () => result.body };
    url = parse(result.location, url);
  }
  throw failed();
}
