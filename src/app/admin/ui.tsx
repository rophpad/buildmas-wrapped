"use client";

import { CheckCircle2, LoaderCircle, X } from "lucide-react";
import { createContext, useCallback, useContext, useRef, useState } from "react";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import type { FormState } from "@/lib/server/validation";
import { btn, input } from "./styles";

/* ------------------------------------------------------------------ */
/* Toasts: a short confirmation in the corner after an action          */
/* ------------------------------------------------------------------ */

const ToastContext = createContext<(message: string) => void>(() => {});

export function Toaster({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<{ id: number; message: string }[]>([]);
  const next = useRef(0);
  const show = useCallback((message: string) => {
    const id = ++next.current;
    setToasts((list) => [...list, { id, message }]);
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 3500);
  }, []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed bottom-4 right-4 z-[60] grid gap-2">
        {toasts.map((t) => (
          <div key={t.id} className="animate-fade-up flex max-w-sm items-start gap-2 rounded-lg bg-ink px-4 py-3 text-sm text-white shadow-float">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-mint" />
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);

/* ------------------------------------------------------------------ */
/* Modals                                                               */
/* ------------------------------------------------------------------ */

const ModalContext = createContext<() => void>(() => {});

/** A button that opens a dialog. What is inside can close it with useCloseModal (a ModalForm does it on success). */
export function Modal({ trigger, triggerClassName = btn.secondary, title, description, children, size = "md" }: { trigger: React.ReactNode; triggerClassName?: string; title: string; description?: React.ReactNode; children: React.ReactNode; size?: "md" | "lg" | "xl" }) {
  const ref = useRef<HTMLDialogElement>(null);
  // The content is mounted only while open, so its form starts empty each time.
  const [open, setOpen] = useState(false);
  const close = useCallback(() => ref.current?.close(), []);
  return (
    <>
      <button
        type="button"
        className={triggerClassName}
        onClick={() => {
          setOpen(true);
          ref.current?.showModal();
        }}
      >
        {trigger}
      </button>
      <dialog
        ref={ref}
        onClose={() => setOpen(false)}
        // A click on the backdrop (the dialog itself, outside its panel) closes it.
        onClick={(event) => event.target === ref.current && close()}
        className={`admin-modal m-auto w-[calc(100%-2rem)] rounded-2xl bg-white p-0 text-left text-ink shadow-float ${size === "xl" ? "max-w-4xl" : size === "lg" ? "max-w-2xl" : "max-w-md"}`}
      >
        {open && (
          <div className="p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold">{title}</h2>
                {description && <p className="mt-1 text-sm text-muted">{description}</p>}
              </div>
              <button type="button" onClick={close} aria-label="Fermer" className="-mr-2 -mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-admin-bg hover:text-ink">
                <X className="h-4 w-4" />
              </button>
            </div>
            <ModalContext.Provider value={close}>
              <div className="mt-5">{children}</div>
            </ModalContext.Provider>
          </div>
        )}
      </dialog>
    </>
  );
}

export const useCloseModal = () => useContext(ModalContext);

/** The cancel button of a modal. */
export function Cancel({ children = "Annuler" }: { children?: React.ReactNode }) {
  const close = useCloseModal();
  return (
    <button type="button" onClick={close} className={btn.secondary}>
      {children}
    </button>
  );
}

/**
 * A form whose server action answers with a message. An error shows in the
 * form; a success closes the modal around it and shows a toast.
 */
export function ModalForm({ action, children, className = "grid gap-4" }: { action: (state: FormState, formData: FormData) => Promise<FormState>; children: React.ReactNode; className?: string }) {
  const close = useCloseModal();
  const toast = useToast();
  const [state, run] = useActionState<FormState, FormData>(async (previous, formData) => {
    const result = await action(previous, formData);
    if (result?.success) {
      toast(result.success);
      close();
    }
    return result;
  }, null);
  return (
    <form action={run} className={className}>
      {children}
      {state?.error && <p className="col-span-full rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{state.error}</p>}
    </form>
  );
}

/** Asks before something that can't be undone, in a modal, then runs it. */
export function ConfirmModal({ action, fields, trigger, triggerClassName = btn.rowDanger, title, message, confirm, confirmClassName = btn.danger, toast: done }: { action: (formData: FormData) => Promise<void>; fields: Record<string, string>; trigger: React.ReactNode; triggerClassName?: string; title: string; message: React.ReactNode; confirm: string; confirmClassName?: string; toast?: string }) {
  return (
    <Modal trigger={trigger} triggerClassName={triggerClassName} title={title} description={message}>
      <ConfirmBody action={action} fields={fields} confirm={confirm} confirmClassName={confirmClassName} done={done} />
    </Modal>
  );
}

function ConfirmBody({ action, fields, confirm, confirmClassName, done }: { action: (formData: FormData) => Promise<void>; fields: Record<string, string>; confirm: string; confirmClassName: string; done?: string }) {
  const close = useCloseModal();
  const toast = useToast();
  return (
    <form
      action={async (formData) => {
        await action(formData);
        close();
        if (done) toast(done);
      }}
      className="flex justify-end gap-2"
    >
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <Cancel />
      <Submit className={confirmClassName}>{confirm}</Submit>
    </form>
  );
}

/** A one-click row action (no question asked) that confirms with a toast. */
export function RowAction({ action, fields, children, className = btn.row, toast: done }: { action: (formData: FormData) => Promise<void>; fields: Record<string, string>; children: React.ReactNode; className?: string; toast?: string }) {
  const toast = useToast();
  return (
    <form
      action={async (formData) => {
        await action(formData);
        if (done) toast(done);
      }}
    >
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <Submit className={className}>{children}</Submit>
    </form>
  );
}

/** A submit button that spins while its form runs. */
export function Submit({ children, className = btn.primary }: { children: React.ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button className={className} disabled={pending}>
      {pending && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}
      {children}
    </button>
  );
}

/** A filter of a GET form: choosing an option reloads the list. */
export function AutoSelect({ name, value, options }: { name: string; value: string; options: Record<string, string> }) {
  return (
    <select name={name} defaultValue={value} onChange={(event) => event.currentTarget.form?.requestSubmit()} className={`${input} w-auto pr-8`}>
      {Object.entries(options).map(([key, label]) => (
        <option key={key} value={key}>
          {label}
        </option>
      ))}
    </select>
  );
}
