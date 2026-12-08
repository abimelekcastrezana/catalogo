import { revalidatePath } from 'next/cache';

// La web se actualiza tras cada cambio hecho por un agente.
export function refreshStore(slug) {
  try {
    revalidatePath(`/${slug}`);
    revalidatePath('/');
  } catch {
    // Fuera de una petición de Next (scripts) no hay caché que invalidar.
  }
}
