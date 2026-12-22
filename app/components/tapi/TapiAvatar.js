import { tapiSrc } from '@/app/lib/tapi';

// Tapi 3D (el de los videos), pre-renderizado. `motion`:
//   'none'    cuadro fijo
//   'breathe' cuadro fijo que respira con CSS (bolita, primeros pasos): casi no pesa
//   'loop'    animación completa en WebP (solo en la ventana de Tapi, que se carga al abrirla)
export default function TapiAvatar({ color = 'naranja', outfit = 'ninguna', motion = 'none', className = '', title, eager = false }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={tapiSrc(color, outfit, motion === 'loop')}
      alt={title || ''}
      aria-hidden={title ? undefined : true}
      width={256}
      height={256}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      draggable={false}
      className={`select-none object-contain ${motion === 'breathe' ? 'tapi-breathe' : ''} ${className}`}
    />
  );
}
