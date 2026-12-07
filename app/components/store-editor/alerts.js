'use client';

import { useEffect, useState } from 'react';

// Preferencias de avisos de pedidos (por navegador, no por tienda) y utilidades de sonido y
// notificaciones del navegador. Nada se activa por sí solo: el sonido solo suena después de una
// interacción del usuario y el permiso de notificaciones SOLO se pide al activarlas en el control.
export const ALERT_PREFS_KEY = 'tiendatap_order_alerts';
export const ALERT_PREFS_EVENT = 'tiendatap:alert-prefs';
const DEFAULT_PREFS = { sound: true, notify: false };

export function readAlertPrefs() {
  try {
    const saved = JSON.parse(localStorage.getItem(ALERT_PREFS_KEY) || 'null');
    return { ...DEFAULT_PREFS, ...(saved && typeof saved === 'object' ? { sound: saved.sound !== false, notify: saved.notify === true } : {}) };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function writeAlertPrefs(next) {
  try { localStorage.setItem(ALERT_PREFS_KEY, JSON.stringify(next)); } catch { /* solo esta visita */ }
  window.dispatchEvent(new CustomEvent(ALERT_PREFS_EVENT, { detail: next }));
}

export function useAlertPrefs() {
  const [prefs, setPrefs] = useState(DEFAULT_PREFS);
  useEffect(() => {
    const update = () => setPrefs(readAlertPrefs());
    update();
    window.addEventListener(ALERT_PREFS_EVENT, update);
    window.addEventListener('storage', update);
    return () => { window.removeEventListener(ALERT_PREFS_EVENT, update); window.removeEventListener('storage', update); };
  }, []);
  return prefs;
}

// ---- Notificaciones del navegador ----
export const notificationsSupported = () => typeof window !== 'undefined' && 'Notification' in window;
export const notificationPermission = () => (notificationsSupported() ? Notification.permission : 'unsupported');
export async function requestNotificationPermission() {
  if (!notificationsSupported()) return 'unsupported';
  if (Notification.permission !== 'default') return Notification.permission;
  try { return await Notification.requestPermission(); } catch { return 'denied'; }
}

// ---- Sonido (Web Audio, sin archivos) ----
let audioContext = null;
let interacted = false;

// Se llama en cualquier gesto del usuario (clic, tecla): los navegadores solo dejan sonar después.
export function armAudio() {
  interacted = true;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!audioContext) audioContext = new Ctx();
    if (audioContext.state === 'suspended') audioContext.resume();
  } catch { /* sin audio */ }
}

function blip(ctx, { frequency, start, duration, volume }) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

// 'created' = dos tonos ascendentes; 'edited' = un tono más suave. Devuelve si pudo sonar.
export function playAlertSound(kind = 'created') {
  if (!interacted || !audioContext || audioContext.state !== 'running') return false;
  const t = audioContext.currentTime;
  if (kind === 'edited') {
    blip(audioContext, { frequency: 660, start: t, duration: 0.18, volume: 0.04 });
  } else {
    blip(audioContext, { frequency: 880, start: t, duration: 0.14, volume: 0.06 });
    blip(audioContext, { frequency: 1175, start: t + 0.16, duration: 0.2, volume: 0.06 });
  }
  return true;
}
