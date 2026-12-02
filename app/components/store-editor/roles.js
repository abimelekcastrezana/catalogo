// Diferencias por rol (únicas del módulo): a qué API apuntan las vistas compartidas.
export function apiBaseFor(role) {
  return role === 'admin' ? '/api/admin/vendors' : '/api/vendors';
}
