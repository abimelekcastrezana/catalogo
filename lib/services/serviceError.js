import { NextResponse } from 'next/server';

// Error de negocio con código HTTP; los servicios lo lanzan y las rutas lo convierten en respuesta.
// `code` (opcional) es un identificador estable para que el cliente decida qué ofrecer
// (p. ej. 'not_editable' → "Hacer un pedido nuevo").
export class ServiceError extends Error {
  constructor(status, message, code) {
    super(message);
    this.name = 'ServiceError';
    this.status = status;
    this.code = code;
  }
}

export function serviceErrorResponse(error, fallbackMessage) {
  if (error instanceof ServiceError) {
    return NextResponse.json(
      { error: error.message, ...(error.code && { code: error.code }) },
      { status: error.status },
    );
  }
  console.error(fallbackMessage, error);
  return NextResponse.json({ error: fallbackMessage }, { status: 500 });
}
