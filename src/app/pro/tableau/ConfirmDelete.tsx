"use client";

import { LoaderCircle, Trash2 } from "lucide-react";
import { useRef } from "react";
import { useFormStatus } from "react-dom";

function Confirm({ children }: { children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button className="btn bg-red-600 text-white hover:bg-red-700" disabled={pending}>
      {pending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
      {children}
    </button>
  );
}

/** A delete button that asks first, in a dialog, then runs the action with the item's id. */
export function ConfirmDelete({ action, id, label, title, message, confirm = "Supprimer" }: { action: (formData: FormData) => Promise<void>; id: string; label: string; title: string; message: React.ReactNode; confirm?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();
  return (
    <>
      <button type="button" onClick={() => dialog.current?.showModal()} className="btn btn-ghost px-3 py-1.5 text-sm text-red-700 hover:!bg-red-50">
        <Trash2 className="h-4 w-4" />
        {label}
      </button>
      <dialog
        ref={dialog}
        onClick={(e) => e.target === dialog.current && close()}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl bg-white p-6 text-left text-ink shadow-float backdrop:bg-ink/40 backdrop:backdrop-blur-sm"
      >
        <h2 className="text-xl font-bold">{title}</h2>
        <div className="mt-2 text-sm text-muted">{message}</div>
        <form
          action={async (formData) => {
            await action(formData);
            close();
          }}
          className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"
        >
          <input type="hidden" name="id" value={id} />
          <button type="button" onClick={close} className="btn btn-secondary">
            Annuler
          </button>
          <Confirm>{confirm}</Confirm>
        </form>
      </dialog>
    </>
  );
}
