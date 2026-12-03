'use client';

import { useEffect, useRef, useState } from 'react';
import { useCartContext } from '@/app/context/CartContext';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/app/components/ui/sheet';
import { Button } from '@/app/components/ui/button';
import { Input } from '@/app/components/ui/input';
import { Separator } from '@/app/components/ui/separator';
import { cartTotals, itemUnitPrice } from '@/app/lib/pricing';
import { cartToOrderItems, parseCartItemId, ORDER_EDIT_WINDOW_MS, ORDER_MAX_LENGTHS } from '@/app/lib/orders';
import { orderStatusLabel } from '@/app/lib/order-status';
import { slimCartItem, useLocalOrders } from '@/app/hooks/useLocalOrders';
import { ShoppingBag, Minus, Plus, MessageCircle, LoaderCircle, ClipboardList, Eye, Pencil } from 'lucide-react';

// Máximo que se espera al servidor para guardar el pedido: pasado esto se abre WhatsApp igual.
const SAVE_ORDER_TIMEOUT_MS = 4000;
// Consultas de estado ("mine") por apertura del carrito: solo los pedidos más recientes.
const MAX_STATUS_LOOKUPS = 5;

const money = (n) => `$${Number(n).toFixed(2)}`;
// Firma de un carrito (qué y cuánto), para avisar si es igual al de un pedido ya enviado.
const cartSignature = (items) => JSON.stringify(items.map((i) => [i.id, i.quantity]).sort());

// Alinea el carrito con los precios vigentes que devolvió la tienda (por producto/variante/mayoreo).
// No toca la lógica de precios: solo actualiza el precio de lista y el % de cada renglón.
function applyServerPrices(cart, lines) {
  return cart.map((item) => {
    const { productId, variantId, wholesale } = parseCartItemId(item.id);
    const line = lines.find((l) => l.productId === productId && (l.variantId || null) === (variantId || null) && Boolean(l.wholesale) === wholesale);
    return line ? { ...item, price: line.listPrice, discountPercent: line.discountPercent ?? 0 } : item;
  });
}

const LINK_BTN = 'hit font-extrabold text-[var(--accent-text)] hover:underline focus-visible:outline-none focus-visible:underline';

export default function CartDrawer() {
  const { cart, showCart, setShowCart, removeFromCart, updateQuantity, clearCart, replaceCart, total, savings, vendorPhone, vendorId } = useCartContext();
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [label, setLabel] = useState('');
  const [sending, setSending] = useState(false);
  const [showAddress, setShowAddress] = useState(false);
  const [address, setAddress] = useState('');
  const [addressRef, setAddressRef] = useState('');
  const [error, setError] = useState('');

  // Pedidos ya enviados desde este dispositivo (localStorage). Editar uno o hacer uno nuevo es
  // SIEMPRE una acción explícita: el carrito solo se ata a un pedido si el cliente pulsa "Editar"
  // (o justo después de enviarlo, en esta misma visita).
  const { orders, loaded: ordersLoaded, upsert, remove } = useLocalOrders(vendorId);
  const [editingId, setEditingId] = useState(null);
  const [viewingId, setViewingId] = useState(null);
  const [showOrders, setShowOrders] = useState(true);
  // Lo que la tienda dice de cada pedido: { [clientOrderId]: { status, editable, total, message } }.
  const [infos, setInfos] = useState({});
  const ordersRef = useRef(orders);
  ordersRef.current = orders;

  // Editable según la tienda; sin respuesta, según la ventana de 24 h contada desde este dispositivo.
  const editableOf = (record) => {
    const info = infos[record.clientOrderId];
    if (info) return info.editable;
    return record.number ? Date.now() - record.createdAt < ORDER_EDIT_WINDOW_MS : true;
  };
  const editingOrder = orders.find((r) => r.clientOrderId === editingId) || null;
  const updating = Boolean(editingOrder && editableOf(editingOrder));
  // Atado a un pedido que la tienda ya no deja editar: hay que elegir "Enviar como pedido nuevo".
  const blocked = Boolean(editingOrder && !editableOf(editingOrder));
  const sameAsStored = !editingId && cart.length > 0 ? orders.find((r) => cartSignature(r.items) === cartSignature(cart)) : null;

  const fillCustomer = (c = {}, labelValue = '') => {
    setCustomerName(c.name || '');
    setCustomerPhone(c.phone || '');
    setAddress(c.address || '');
    setAddressRef(c.addressRef || '');
    setShowAddress(Boolean(c.address || c.addressRef));
    setLabel(labelValue || '');
  };

  // Si el carrito se vacía mientras se edita, se suelta el pedido: lo que se agregue después es un
  // pedido nuevo (nunca se adjunta a uno anterior sin que el cliente lo pida).
  useEffect(() => {
    if (editingId && cart.length === 0) setEditingId(null);
  }, [editingId, cart.length]);

  // Al abrir el carrito, pregunta a la tienda cómo van los pedidos más recientes (estado y si aún se
  // pueden editar). Máximo MAX_STATUS_LOOKUPS llamadas; un 404 significa que la tienda ya no lo tiene.
  useEffect(() => {
    if (!showCart || !ordersLoaded || !vendorId) return undefined;
    let cancelled = false;
    const targets = ordersRef.current.filter((r) => r.number).slice(0, MAX_STATUS_LOOKUPS);
    targets.forEach(async (record) => {
      try {
        const res = await fetch(`/api/vendors/${encodeURIComponent(vendorId)}/orders/mine`, {
          headers: { 'x-client-order-id': record.clientOrderId },
          cache: 'no-store',
        });
        if (cancelled) return;
        if (res.ok) {
          const data = await res.json();
          setInfos((prev) => ({ ...prev, [record.clientOrderId]: data }));
        } else if (res.status === 404) {
          remove(record.clientOrderId);
          setEditingId((current) => (current === record.clientOrderId ? null : current));
        }
      } catch {
        // sin red: se usa la ventana local
      }
    });
    return () => { cancelled = true; };
  }, [showCart, ordersLoaded, vendorId, remove]);

  // "Editar": carga ese pedido (productos, datos y nombre) en el carrito.
  const startEditing = (record) => {
    replaceCart(record.items);
    fillCustomer(record.customer, record.label);
    setError('');
    setViewingId(null);
    setEditingId(record.clientOrderId);
  };

  // "Cancelar edición": vuelve a un carrito vacío; el pedido enviado se conserva tal cual.
  const cancelEditing = () => {
    clearCart();
    fillCustomer();
    setError('');
    setEditingId(null);
  };

  // "Hacer un pedido nuevo": carrito vacío; el siguiente envío genera un clientOrderId nuevo.
  const startNewOrder = () => {
    clearCart();
    fillCustomer();
    setError('');
    setViewingId(null);
    setEditingId(null);
  };

  // Ya no se puede editar ese pedido: conserva lo que el cliente armó y lo manda como pedido NUEVO.
  const sendAsNew = () => {
    setError('');
    setEditingId(null);
  };

  // Envía el pedido a la tienda (POST si es nuevo, PUT si edita uno enviado). Devuelve
  // { number, status, total, lines } si la tienda lo guardó, { notEditable: mensaje } si ya no se
  // puede editar, o null en cualquier otro fallo/timeout. NUNCA lanza ni bloquea la venta.
  const saveOrder = async (clientOrderId, isUpdate) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), SAVE_ORDER_TIMEOUT_MS);
    const url = `/api/vendors/${encodeURIComponent(vendorId)}/orders`;
    const body = JSON.stringify({
      clientOrderId,
      items: cartToOrderItems(cart),
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      label: label.trim(),
      address: address.trim(),
      addressRef: addressRef.trim(),
    });
    const request = async (method) => {
      const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, signal: controller.signal, body });
      const data = await res.json().catch(() => ({}));
      return { ok: res.ok, status: res.status, data };
    };
    try {
      let res = await request(isUpdate ? 'PUT' : 'POST');
      // El alta original pudo no llegar a la tienda (timeout): se crea con el mismo id.
      if (isUpdate && res.status === 404) res = await request('POST');
      if (res.ok && Number.isInteger(res.data.number)) {
        const { number, status, total: serverTotal, lines } = res.data;
        return { number, status, total: serverTotal, lines };
      }
      if (res.status === 409 && res.data.code === 'not_editable') return { notEditable: res.data.error };
      return null;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  };

  const handleWhatsApp = async () => {
    if (!vendorPhone) {
      setError('Esta tienda no tiene un número de WhatsApp disponible.');
      return;
    }
    if (sending || blocked) return;
    setError('');
    setSending(true);

    // La pestaña se abre ya, dentro del clic (Safari bloquea window.open después de un await).
    const tab = window.open('', '_blank');
    if (tab) {
      try {
        tab.opener = null;
        tab.document.title = 'Abriendo WhatsApp…';
        tab.document.body.textContent = 'Abriendo WhatsApp…';
      } catch {
        // pestaña no accesible: solo era un texto de espera
      }
    }

    try {
      // Actualiza el pedido que se está editando; si no hay uno, crea otro con id nuevo.
      const previous = updating ? editingOrder : null;
      const clientOrderId = previous ? previous.clientOrderId : crypto.randomUUID();
      const labelText = label.trim();
      const customer = { name: customerName.trim(), phone: customerPhone.trim(), address: address.trim(), addressRef: addressRef.trim() };
      const now = Date.now();

      // Se guarda ya en el dispositivo (pendiente): si algo falla, el siguiente intento reutiliza el id.
      const snapshot = {
        clientOrderId,
        number: previous ? previous.number : null,
        sync: 'pending',
        label: labelText || null,
        items: cart.map(slimCartItem),
        customer,
        createdAt: previous ? previous.createdAt : now,
        updatedAt: now,
      };
      upsert(snapshot);
      setEditingId(clientOrderId);

      const result = await saveOrder(clientOrderId, Boolean(previous));

      if (result?.notEditable) {
        // La tienda ya avanzó el pedido: no se manda nada; se ofrece enviarlo como pedido nuevo.
        if (tab) tab.close();
        if (previous) upsert(previous); // se conserva el pedido tal como lo tiene la tienda
        setInfos((prev) => ({ ...prev, [clientOrderId]: { editable: false, message: result.notEditable } }));
        setError(result.notEditable);
        return;
      }

      // Con respuesta a tiempo, el mensaje usa lo que la tienda guardó (precios vigentes) y el
      // carrito se alinea con esos precios. Sin respuesta, se usa el carrito tal cual.
      let finalCart = cart;
      let finalTotal = total;
      if (result?.lines) {
        finalCart = applyServerPrices(cart, result.lines);
        finalTotal = result.total;
        const changed = finalCart.some((item, i) => item.price !== cart[i].price || (Number(item.discountPercent) || 0) !== (Number(cart[i].discountPercent) || 0));
        if (changed) replaceCart(finalCart);
      }
      const finalSavings = cartTotals(finalCart).savings;

      const number = result?.number ?? snapshot.number;
      if (result) {
        upsert({ ...snapshot, items: finalCart.map(slimCartItem), number, sync: 'sent', updatedAt: Date.now() });
        setInfos((prev) => ({ ...prev, [clientOrderId]: { status: result.status, editable: true, total: result.total } }));
      }
      const url = buildWhatsAppUrl({ items: finalCart, total: finalTotal, savings: finalSavings, orderNumber: number, isUpdate: Boolean(previous?.number), labelText });
      if (tab) tab.location.href = url;
      else window.location.href = url;
    } finally {
      setSending(false);
    }
  };

  const buildWhatsAppUrl = ({ items, total: totalValue, savings: savingsValue, orderNumber, isUpdate, labelText }) => {
    const productsList = items
      .map(item => {
        const off = Number(item.discountPercent) ? ` (${Number(item.discountPercent)}% de descuento)` : '';
        return `• ${item.name} x${item.quantity} — $${(itemUnitPrice(item) * item.quantity).toFixed(2)}${off}`;
      })
      .join('\n');

    const tag = `${orderNumber ? ` #${orderNumber}` : ''}${labelText ? ` (${labelText})` : ''}`;
    const intro = isUpdate && orderNumber
      ? `Hola, actualizo mi pedido${tag}`
      : `Hola, me interesa hacer un pedido${tag}`;
    const lines = [
      `${intro}${customerName ? ` — ${customerName}` : ''}:\n`,
      productsList,
      `\nTotal: $${Number(totalValue).toFixed(2)}`,
    ];
    if (savingsValue > 0) lines.push(`Ahorro: $${savingsValue.toFixed(2)}`);

    if (address) {
      lines.push(`\nDirección de entrega: ${address}`);
      if (addressRef) lines.push(`Referencias: ${addressRef}`);
    }

    return `https://wa.me/${vendorPhone.replace(/[^0-9+]/g, '').replace(/^\+/, '')}?text=${encodeURIComponent(lines.join('\n'))}`;
  };

  const editingInfo = editingOrder ? infos[editingOrder.clientOrderId] : null;

  return (
    <Sheet open={showCart} onOpenChange={setShowCart}>
      <SheetContent side="right" className="w-full sm:max-w-[500px] flex flex-col p-0 bg-[var(--bg)] text-[var(--text)]">
        <SheetHeader className="px-5 py-4 border-b-2 border-[var(--border)]">
          <SheetTitle className="text-[var(--text)] text-lg font-extrabold">Mi carrito</SheetTitle>
        </SheetHeader>

        {/* Todo el cuerpo hace scroll junto; el botón de enviar queda fijo abajo (no se pierde en móvil) */}
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {/* Mis pedidos en esta tienda */}
        {orders.length > 0 && (
          <section aria-labelledby="my-orders-title" className="mx-4 mt-3 rounded-2xl border-2 border-[var(--border)] bg-[var(--surface)] p-3">
            <div className="flex items-center justify-between gap-2">
              <h3 id="my-orders-title" className="m-0 flex items-center gap-1.5 text-sm font-extrabold">
                <ClipboardList className="h-4 w-4 text-[var(--accent-text)]" strokeWidth={2} aria-hidden="true" />
                Mis pedidos en esta tienda <span className="font-bold text-[var(--muted)] tabular-nums">{orders.length}</span>
              </h3>
              <button type="button" onClick={() => setShowOrders((v) => !v)} aria-expanded={showOrders} className="hit text-xs font-bold text-[var(--muted)] hover:text-[var(--accent-text)] focus-visible:outline-none focus-visible:text-[var(--accent-text)]">
                {showOrders ? 'Ocultar' : 'Mostrar'}
              </button>
            </div>

            {editingOrder && (
              <div role="status" className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border-2 border-[var(--accent)] bg-[var(--accent-soft)] px-3 py-2 text-sm">
                <p className="m-0 min-w-0 flex-1 font-bold">
                  {blocked
                    ? <>Tu pedido {editingOrder.number ? <span className="tabular-nums">#{editingOrder.number}</span> : ''}{editingInfo?.status ? ` (${orderStatusLabel(editingInfo.status)})` : ''} ya no se puede editar.</>
                    : <>Editando tu pedido {editingOrder.number ? <span className="tabular-nums">#{editingOrder.number}</span> : 'sin confirmar'}{editingInfo?.status ? ` (${orderStatusLabel(editingInfo.status)})` : ''}. Al terminar se actualiza.</>}
                </p>
                {blocked
                  ? <button type="button" onClick={sendAsNew} className={LINK_BTN}>Enviar como pedido nuevo</button>
                  : <button type="button" onClick={cancelEditing} className={LINK_BTN}>Cancelar edición</button>}
              </div>
            )}

            {showOrders && (
              <ul className="m-0 mt-2 grid max-h-44 list-none gap-2 overflow-y-auto p-0 sm:max-h-60">
                {orders.map((record) => {
                  const info = infos[record.clientOrderId];
                  const editable = editableOf(record);
                  const isEditing = record.clientOrderId === editingId;
                  const rowTotal = info?.total ?? cartTotals(record.items).total;
                  const viewing = viewingId === record.clientOrderId;
                  return (
                    <li key={record.clientOrderId} className={`rounded-xl border-2 p-2.5 ${isEditing ? 'border-[var(--accent)]' : 'border-[var(--border)]'} bg-[var(--card)]`}>
                      <div className="flex items-start gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="m-0 truncate text-sm font-extrabold">
                            <span className="tabular-nums">{record.number ? `#${record.number}` : 'Sin confirmar'}</span>
                            {record.label && <span className="font-bold text-[var(--muted)]"> · {record.label}</span>}
                          </p>
                          <p className="m-0 truncate text-xs text-[var(--muted)]">
                            {record.customer?.name || 'Sin nombre'} · <span className="tabular-nums">{money(rowTotal)}</span>
                            {info?.status && <> · <span className="font-bold text-[var(--text)]">{orderStatusLabel(info.status)}</span></>}
                          </p>
                        </div>
                        {isEditing ? (
                          <span className="flex-shrink-0 self-center text-xs font-extrabold text-[var(--accent-text)]">Editando</span>
                        ) : editable ? (
                          <button type="button" onClick={() => startEditing(record)} className={`${LINK_BTN} inline-flex flex-shrink-0 items-center gap-1 self-center text-sm`} aria-label={`Editar pedido ${record.number ? `#${record.number}` : 'sin confirmar'}${record.label ? `, ${record.label}` : ''}`}>
                            <Pencil className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" /> Editar
                          </button>
                        ) : (
                          <button type="button" onClick={() => setViewingId(viewing ? null : record.clientOrderId)} aria-expanded={viewing} className={`${LINK_BTN} inline-flex flex-shrink-0 items-center gap-1 self-center text-sm`} aria-label={`Ver pedido #${record.number}${record.label ? `, ${record.label}` : ''}`}>
                            <Eye className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" /> Ver
                          </button>
                        )}
                      </div>
                      {viewing && (
                        <div className="mt-2 border-t-2 border-[var(--border)] pt-2 text-xs">
                          <p className="m-0 mb-1 text-[var(--muted)]">
                            {info?.message || 'Este pedido ya no se puede editar. Solo lectura.'}
                          </p>
                          <ul className="m-0 grid list-none gap-0.5 p-0">
                            {record.items.map((item) => (
                              <li key={item.id} className="flex justify-between gap-2 tabular-nums">
                                <span className="min-w-0 truncate">{item.name} ×{item.quantity}</span>
                                <span>{money(itemUnitPrice(item) * item.quantity)}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="mt-2 flex justify-end">
              <button type="button" onClick={startNewOrder} className={`${LINK_BTN} text-sm`}>Hacer un pedido nuevo</button>
            </div>
          </section>
        )}

        {/* Items */}
        <div className="px-4 py-3 space-y-3">
          {cart.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-16 text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
                <ShoppingBag className="h-8 w-8" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <p className="m-0 font-extrabold text-[var(--text)]">Tu carrito está vacío</p>
              <p className="m-0 max-w-[16rem] text-sm text-[var(--muted)]">Agrega productos y termina tu pedido por WhatsApp.</p>
            </div>
          ) : (
            cart.map(item => (
              <div key={item.id} className="flex gap-3 p-3 border-2 border-[var(--border)] rounded-2xl bg-[var(--surface)]">
                {/* Info del item */}
                <div className="flex-1 min-w-0">
                  <p className="font-extrabold text-sm text-[var(--text)] leading-tight truncate">{item.name}</p>
                  <p className="text-[var(--muted)] text-xs mt-0.5 tabular-nums">
                    {Number(item.discountPercent) > 0 && <s className="mr-1">${Number(item.price).toFixed(2)}</s>}
                    ${itemUnitPrice(item).toFixed(2)} {item.lotSize || item.name.includes('(Mayoreo)') ? `c/${(item.lotUnit || 'Caja').toLowerCase()}` : 'c/u'}</p>

                  {/* Controles de cantidad */}
                  <div className="flex items-center gap-1 mt-2 w-fit bg-[var(--surface-strong)] rounded-xl p-1">
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.id, item.quantity - 1)}
                      aria-label={`Quitar una unidad de ${item.name}`}
                      className="hit w-8 h-8 flex items-center justify-center rounded-lg transition-[background-color,transform] duration-100 hover:bg-[var(--border)] active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    ><Minus className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" /></button>
                    <span className="w-7 text-center text-sm font-extrabold tabular-nums" aria-live="polite">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.id, item.quantity + 1)}
                      aria-label={`Agregar una unidad de ${item.name}`}
                      className="hit w-8 h-8 flex items-center justify-center rounded-lg transition-[background-color,transform] duration-100 hover:bg-[var(--border)] active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    ><Plus className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" /></button>
                  </div>
                </div>

                {/* Precio + remover */}
                <div className="flex flex-col items-end justify-between flex-shrink-0">
                  <span className="font-extrabold text-sm text-[var(--text)] tabular-nums">${(itemUnitPrice(item) * item.quantity).toFixed(2)}</span>
                  <button
                    type="button"
                    onClick={() => removeFromCart(item.id)}
                    className="hit text-[var(--muted)] text-xs font-bold transition-colors duration-150 hover:text-[var(--danger)] focus-visible:outline-none focus-visible:text-[var(--danger)] mt-1"
                  >
                    Eliminar
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        {cart.length > 0 && (
          <div className="px-4 pt-4 pb-2 border-t-2 border-[var(--border)] space-y-3">
            {/* Total */}
            <div className="flex justify-between items-center">
              <span className="text-sm text-[var(--muted)]">{cart.length} producto{cart.length !== 1 ? 's' : ''}</span>
              <span className="text-2xl font-extrabold text-[var(--text)] tabular-nums">${total.toFixed(2)}</span>
            </div>
            {savings > 0 && (
              <p className="m-0 text-right text-xs font-bold text-[var(--success)] tabular-nums">Ahorras ${savings.toFixed(2)}</p>
            )}

            <Separator className="bg-[var(--border)]" />

            {/* Nombre y teléfono (ambos opcionales) */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label htmlFor="cart-name" className="text-xs font-bold text-[var(--muted)]">Nombre</label>
                <Input
                  id="cart-name"
                  name="name"
                  autoComplete="name"
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Tu nombre (opcional)…"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="cart-phone" className="text-xs font-bold text-[var(--muted)]">Tu teléfono (opcional)</label>
                <Input
                  id="cart-phone"
                  name="phone"
                  autoComplete="tel"
                  type="tel"
                  inputMode="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="Ej. 55 1234 5678…"
                />
              </div>
            </div>

            {/* Nombre del pedido (opcional): sirve para distinguir varios pedidos tuyos */}
            <div className="space-y-1">
              <label htmlFor="cart-label" className="text-xs font-bold text-[var(--muted)]">Nombre del pedido (opcional)</label>
              <Input
                id="cart-label"
                name="order-label"
                autoComplete="off"
                type="text"
                maxLength={ORDER_MAX_LENGTHS.label}
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Ej. Cena del viernes…"
              />
            </div>

            {/* Dirección colapsable */}
            {!showAddress ? (
              <button
                type="button"
                onClick={() => setShowAddress(true)}
                className="hit text-sm font-bold text-[var(--accent-text)] hover:underline flex items-center gap-1 focus-visible:outline-none focus-visible:underline"
              >
                <Plus className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" /> Agregar dirección de entrega
              </button>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label htmlFor="cart-address" className="text-xs font-bold text-[var(--muted)]">Dirección de entrega</label>
                  <button
                    type="button"
                    onClick={() => { setShowAddress(false); setAddress(''); setAddressRef(''); }}
                    className="hit text-xs font-bold text-[var(--muted)] hover:text-[var(--danger)] transition-colors duration-150"
                  >
                    Quitar
                  </button>
                </div>
                <Input
                  id="cart-address"
                  name="address"
                  autoComplete="street-address"
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Calle, número, colonia…"
                />
                <Input
                  name="address-reference"
                  aria-label="Referencias de entrega"
                  autoComplete="off"
                  type="text"
                  value={addressRef}
                  onChange={(e) => setAddressRef(e.target.value)}
                  placeholder="Referencias (color de casa, etc.)…"
                />
              </div>
            )}

            {/* Botones */}
            {sameAsStored && (
              <p className="m-0 text-xs text-[var(--muted)]">
                Este carrito es igual al de tu pedido {sameAsStored.number ? `#${sameAsStored.number}` : 'anterior'}. Si solo quieres cambiarlo, pulsa “Editar” en ese pedido; si envías esto se creará otro pedido.
              </p>
            )}

          </div>
        )}
        </div>

        {cart.length > 0 && (
          <div className="space-y-2 border-t-2 border-[var(--border)] bg-[var(--bg)] px-4 pt-3 pb-3">
            {error && <p role="alert" className="m-0 text-sm font-bold text-[var(--danger)]">{error}</p>}
            <Button
              onClick={handleWhatsApp}
              variant="whatsapp"
              size="lg"
              className="w-full"
              disabled={sending || blocked}
              aria-busy={sending}
            >
              {sending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <MessageCircle aria-hidden="true" />}
              {sending ? 'Abriendo WhatsApp…' : updating ? 'Actualizar pedido por WhatsApp' : 'Finalizar pedido por WhatsApp'}
            </Button>

            <button
              type="button"
              onClick={clearCart}
              className="hit w-full text-xs font-bold text-[var(--muted)] hover:text-[var(--danger)] transition-colors duration-150 py-1 focus-visible:outline-none focus-visible:text-[var(--danger)]"
            >
              Vaciar carrito
            </button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
