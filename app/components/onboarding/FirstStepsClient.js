"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ChevronRight, MessageCircle, ListChecks } from "lucide-react";
import { Card, CardContent } from "@/app/components/ui/card";
import { Button } from "@/app/components/ui/button";
import TapiAvatar from "@/app/components/tapi/TapiAvatar";
import { emit, NEW_PRODUCT_EVENT, OPEN_QR_EVENT, OPEN_TAPI_EVENT } from "@/app/lib/editor-events";

async function saveStatus(status) {
  const res = await fetch("/api/onboarding", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
  if (!res.ok) throw new Error("No se pudo guardar");
  return res.json();
}

export default function FirstStepsClient({ status: initialStatus, storeName, look, assistantAvailable, steps }) {
  const router = useRouter();
  const [status, setStatus] = useState(initialStatus);
  const [busy, setBusy] = useState(false);

  const change = async (next, after) => {
    setBusy(true);
    try {
      const { status: saved } = await saveStatus(next);
      setStatus(saved);
      after?.();
      router.refresh();
    } catch {
      // Si no se guarda, la lista sigue igual; no bloquea el panel.
    } finally {
      setBusy(false);
    }
  };

  if (status === "pending") {
    return (
      <Card className="border-[var(--border)] bg-[var(--surface)] anim-pop-in">
        <CardContent className="pt-6 space-y-4">
          <div className="flex items-center gap-4">
            <TapiAvatar color={look.color} outfit={look.outfit} motion="breathe" className="size-20 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-lg font-black text-[var(--text)]">¡{storeName} ya existe!</h2>
              <p className="text-sm text-[var(--muted)]">Soy {look.name}. ¿Cómo quieres armar tu tienda?</p>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {assistantAvailable && (
              <ChoiceButton
                icon={MessageCircle}
                title={`Con ${look.name}`}
                text="Me cuentas de tu negocio y la armamos platicando."
                disabled={busy}
                onClick={() => change("assistant", () => emit(OPEN_TAPI_EVENT, { greet: true }))}
              />
            )}
            <ChoiceButton
              icon={ListChecks}
              title="Yo solo"
              text="Te dejo una lista de pasos y tú la armas a tu ritmo."
              disabled={busy}
              onClick={() => change("manual")}
            />
          </div>
          <div className="flex justify-end">
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => change("dismissed")}>Ya sé usarlo, ocultar</Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  const pending = steps.filter((s) => s.key !== "share" && !s.done);
  const doneCount = steps.filter((s) => s.done).length;
  const total = steps.length;

  const run = (step) => {
    if (step.action === "new-product") emit(NEW_PRODUCT_EVENT);
    if (step.action === "share") {
      emit(OPEN_QR_EVENT);
      // Compartir es el último paso: si lo demás ya está, la lista se da por terminada.
      if (pending.length === 0) change("completed");
    }
  };

  return (
    <Card className="border-[var(--border)] bg-[var(--surface)]">
      <CardContent className="pt-6 space-y-4">
        <div className="flex items-center gap-3">
          <TapiAvatar color={look.color} outfit={look.outfit} className="size-14 shrink-0" />
          <div className="min-w-0 flex-1">
            <h2 className="font-black text-[var(--text)]">Primeros pasos</h2>
            <p className="text-sm text-[var(--muted)]">
              {pending.length === 0 ? "¡Ya casi! Solo falta compartirla." : <><span className="tabular-nums">{doneCount} de {total}</span> listos</>}
            </p>
          </div>
          {assistantAvailable && (
            <Button variant="ghost" size="sm" onClick={() => emit(OPEN_TAPI_EVENT, { greet: true })}>
              <MessageCircle aria-hidden="true" />Ayúdame, {look.name}
            </Button>
          )}
        </div>
        <div className="h-2 rounded-full bg-[var(--accent-soft)] overflow-hidden" role="progressbar" aria-label="Avance de primeros pasos" aria-valuemin={0} aria-valuemax={total} aria-valuenow={doneCount}>
          <div className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-300 ease-out" style={{ width: `${(doneCount / total) * 100}%` }} />
        </div>
        <ol className="space-y-1">
          {steps.map((step, i) => (
            <li key={step.key}>
              <StepRow step={step} index={i + 1} onRun={() => run(step)} />
            </li>
          ))}
        </ol>
        <div className="flex justify-end">
          <Button variant="ghost" size="sm" disabled={busy} onClick={() => change("dismissed")}>Ocultar lista</Button>
        </div>
      </CardContent>
    </Card>
  );
}

function ChoiceButton({ icon: Icon, title, text, onClick, disabled }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="group flex items-start gap-3 rounded-2xl border-2 border-[var(--border-strong)] bg-[var(--card)] p-4 text-left transition-[border-color,background-color,scale] duration-150 hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] active:scale-[0.98] disabled:opacity-60"
    >
      <Icon className="mt-0.5 size-5 shrink-0 text-[var(--accent-text)]" strokeWidth={2} aria-hidden="true" />
      <span className="min-w-0">
        <span className="block font-extrabold text-[var(--text)]">{title}</span>
        <span className="block text-sm text-[var(--muted)]">{text}</span>
      </span>
    </button>
  );
}

function StepRow({ step, index, onRun }) {
  const body = (
    <>
      <span
        className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-black tabular-nums ${
          step.done ? "bg-[var(--success-soft)] text-[var(--success)]" : "border-2 border-[var(--border-strong)] text-[var(--muted)]"
        }`}
        aria-hidden="true"
      >
        {step.done ? <Check className="size-4" strokeWidth={3} /> : index}
      </span>
      <span className={`min-w-0 flex-1 ${step.done ? "text-[var(--muted)] line-through decoration-2" : "font-bold text-[var(--text)]"}`}>
        {step.label}
        {step.goal && !step.done && <span className="ml-2 text-sm font-normal text-[var(--muted)] tabular-nums">{step.progress}/{step.goal}</span>}
        <span className="sr-only">{step.done ? " (listo)" : " (pendiente)"}</span>
      </span>
      {!step.done && <ChevronRight className="size-4 shrink-0 text-[var(--muted)]" aria-hidden="true" />}
    </>
  );
  const rowClass = "flex min-h-11 w-full items-center gap-3 rounded-xl px-2 text-left transition-colors hover:bg-[var(--accent-soft)]";

  if (step.done) return <div className={rowClass.replace(" transition-colors hover:bg-[var(--accent-soft)]", "")}>{body}</div>;
  if (step.href) return <Link href={step.href} className={rowClass}>{body}</Link>;
  return <button type="button" onClick={onRun} className={rowClass}>{body}</button>;
}
