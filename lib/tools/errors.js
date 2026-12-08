// Error neutro de una herramienta: { code, message }. Sin invitaciones a comprar planes.
export class ToolError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

const CODES = { 400: 'invalid_arguments', 403: 'plan_limit', 404: 'not_found', 409: 'conflict', 413: 'too_large', 422: 'unavailable' };

// Los servicios del panel tienen algunos mensajes en inglés.
const SPANISH = {
  'Missing fields': 'Faltan datos obligatorios.',
  'Missing required fields': 'Faltan datos obligatorios.',
  'Price must be a positive number': 'El precio debe ser un número mayor o igual a 0.',
  'Product not found': 'Producto no encontrado.',
  'Category not found': 'Categoría no encontrada.',
  'Vendor not found': 'Tienda no encontrada.',
  'SKU already exists for this vendor': 'Ya hay un producto con ese SKU.',
  'Category slug exists': 'Ya existe una categoría con ese slug.',
  'Vendor slug already exists': 'Ya existe una tienda con ese slug.',
  'Email already exists': 'Ya existe una cuenta con ese correo.',
  'Invalid product id': 'Alguno de los productos no es de esta tienda.',
  'Invalid category id': 'Alguna de las categorías no es de esta tienda.',
};

export function toToolError(error) {
  if (error instanceof ToolError) return { code: error.code, message: error.message };
  if (error?.name === 'ServiceError') {
    return { code: CODES[error.status] || 'error', message: SPANISH[error.message] || error.message };
  }
  console.error('Error en herramienta de agente:', error);
  return { code: 'internal_error', message: 'Ocurrió un error al ejecutar la acción.' };
}
