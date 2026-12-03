'use client';

import { useCallback, useEffect, useState } from 'react';

// Pedidos que ESTE dispositivo envió a ESTA tienda (lista por tienda, clave con el vendorId), para
// volver, ver "Mis pedidos" y editar el que se quiera. Es solo comodidad: si localStorage no está
// disponible (modo privado, bloqueado, lleno) la lista vive en memoria durante la visita.
// NADA aquí identifica ni autoriza por nombre, número o teléfono: lo único que autoriza editar es el
// clientOrderId aleatorio de cada pedido.
//
// Registro: { clientOrderId, number, sync, label, items, customer, createdAt, updatedAt }
//   number:   número que devolvió la tienda (null si aún no se confirmó)
//   sync:     'sent' (la tienda tiene este contenido) | 'pending' (cambios locales sin confirmar)
//   label:    "Nombre del pedido" opcional
//   items:    renglones del carrito (versión reducida)
//   customer: { name, phone, address, addressRef }
const KEY_PREFIX = 'tiendatap_orders_';
const OLD_KEY_PREFIX = 'tiendatap_order_'; // versión anterior: un solo pedido por tienda
export const LOCAL_ORDER_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
export const LOCAL_ORDERS_MAX = 10; // por tienda; al pasar el tope se descartan los más viejos

// Renglón del carrito reducido a lo que el cajón necesita para mostrarlo y volver a enviarlo.
export function slimCartItem(item) {
  const { id, name, price, discountPercent, quantity, lotSize, lotUnit } = item;
  return { id, name, price, discountPercent: discountPercent ?? 0, quantity, ...(lotSize ? { lotSize, lotUnit } : {}) };
}

const isRecord = (r) => r && typeof r.clientOrderId === 'string' && Array.isArray(r.items);
const fresh = (r, now) => now - (r.updatedAt || 0) <= LOCAL_ORDER_MAX_AGE_MS;

function parseList(raw) {
  try {
    const value = JSON.parse(raw);
    return value && value.v === 2 && Array.isArray(value.orders) ? value.orders.filter(isRecord) : null;
  } catch {
    return null;
  }
}

function parseOld(raw) {
  try {
    const value = JSON.parse(raw);
    return value && value.v === 1 && isRecord(value) ? value : null;
  } catch {
    return null;
  }
}

// Borra pedidos locales de cualquier tienda con más de 7 días (o ilegibles), en el formato nuevo y
// en el antiguo.
function purgeOld() {
  try {
    const now = Date.now();
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (!key) continue;
      if (key.startsWith(KEY_PREFIX)) {
        const list = parseList(localStorage.getItem(key));
        const kept = (list || []).filter((r) => fresh(r, now));
        if (!kept.length) localStorage.removeItem(key);
        else if (kept.length !== list.length) localStorage.setItem(key, JSON.stringify({ v: 2, orders: kept }));
      } else if (key.startsWith(OLD_KEY_PREFIX)) {
        const old = parseOld(localStorage.getItem(key));
        if (!old || !fresh(old, now)) localStorage.removeItem(key);
      }
    }
  } catch {
    // sin localStorage: nada que limpiar
  }
}

// Lee la lista de la tienda y, si existe la clave antigua (un solo pedido), la migra a la lista.
function readList(vendorId) {
  const key = `${KEY_PREFIX}${vendorId}`;
  const oldKey = `${OLD_KEY_PREFIX}${vendorId}`;
  let list = parseList(localStorage.getItem(key)) || [];
  const old = parseOld(localStorage.getItem(oldKey));
  if (old) {
    const { v: _version, ...record } = old;
    if (!list.some((r) => r.clientOrderId === record.clientOrderId)) list = [{ label: null, ...record }, ...list];
    localStorage.setItem(key, JSON.stringify({ v: 2, orders: list }));
    localStorage.removeItem(oldKey);
  }
  return list;
}

const byNewest = (a, b) => (b.createdAt || 0) - (a.createdAt || 0);

export function useLocalOrders(vendorId) {
  const key = `${KEY_PREFIX}${vendorId}`;
  const [orders, setOrders] = useState([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!vendorId) return;
    purgeOld();
    try {
      setOrders(readList(vendorId).sort(byNewest));
    } catch {
      setOrders([]);
    }
    setLoaded(true);
  }, [vendorId]);

  const persist = useCallback((next) => {
    const list = [...next].sort(byNewest).slice(0, LOCAL_ORDERS_MAX);
    try {
      localStorage.setItem(key, JSON.stringify({ v: 2, orders: list }));
    } catch {
      // sin localStorage o lleno: queda en memoria
    }
    return list;
  }, [key]);

  // Agrega o reemplaza (por clientOrderId) un pedido.
  const upsert = useCallback((record) => {
    setOrders((prev) => persist([record, ...prev.filter((r) => r.clientOrderId !== record.clientOrderId)]));
  }, [persist]);

  const remove = useCallback((clientOrderId) => {
    setOrders((prev) => {
      const next = prev.filter((r) => r.clientOrderId !== clientOrderId);
      try {
        if (next.length) localStorage.setItem(key, JSON.stringify({ v: 2, orders: next }));
        else localStorage.removeItem(key);
      } catch {
        // nada
      }
      return next;
    });
  }, [key]);

  return { orders, loaded, upsert, remove };
}
