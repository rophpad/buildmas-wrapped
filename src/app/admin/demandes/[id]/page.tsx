import { X } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { formatDay } from "@/lib/format";
import { requireAdmin } from "@/lib/server/admin";
import { customWrapById } from "@/lib/server/business";
import { draftDefinition } from "@/lib/wrap/quiz";
import { rejectCustomAction } from "../../actions";
import { Badge, Loading, PageHeader, Panel } from "../../parts";
import { btn, input, label } from "../../styles";
import { Cancel, Modal, ModalForm, Submit } from "../../ui";
import { Review } from "./Review";

export const metadata: Metadata = { title: "Wrap sur mesure", robots: { index: false } };

const LABELS: Record<string, string> = { requested: "À préparer", published: "Publié", rejected: "Refusé" };
const TONES = { requested: "brand", published: "good", rejected: "bad" } as const;

async function Request({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireAdmin();
  const found = await customWrapById(id);
  if (!found) notFound();
  const { wrap, name, email } = found;
  const { request } = wrap;
  return (
    <>
      <PageHeader
        back={{ href: "/admin/demandes", label: "Demandes" }}
        title={request.event}
        description={
          <span className="flex flex-wrap items-center gap-2">
            {name || "Sans nom"} · {email} · reçue le {formatDay(wrap.createdAt)}
            <Badge tone={TONES[wrap.status as keyof typeof TONES] ?? "plain"}>{LABELS[wrap.status] ?? wrap.status}</Badge>
          </span>
        }
        actions={
          wrap.status !== "rejected" && (
            <Modal
              trigger={
                <>
                  <X className="h-4 w-4" />
                  Refuser la demande
                </>
              }
              triggerClassName={btn.dangerSoft}
              title="Refuser la demande"
              description="L'organisateur reçoit un e-mail avec votre mot."
            >
              <ModalForm action={rejectCustomAction}>
                <input type="hidden" name="id" value={wrap.id} />
                <label className={label}>
                  Un mot pour l&apos;organisateur
                  <textarea name="reply" rows={3} maxLength={400} autoFocus className={`${input} h-auto py-2`} />
                </label>
                <div className="flex justify-end gap-2 pt-2">
                  <Cancel />
                  <Submit className={btn.danger}>Refuser</Submit>
                </div>
              </ModalForm>
            </Modal>
          )
        }
      />

      <Panel title="Ce qui a été demandé" className="mb-4">
        <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
          <ol className="grid list-decimal gap-2 pl-5 text-sm">
            {request.questions.map((q, i) => (
              <li key={i}>
                <span className="font-medium">{q.title}</span>
                {q.answers.length > 0 && <span className="text-muted"> — {q.answers.join(" · ")}</span>}
                {q.open && <span className="text-muted"> (+ réponse libre)</span>}
              </li>
            ))}
          </ol>
          <div className="grid content-start gap-3 text-sm">
            <div>
              <p className="text-xs font-medium text-muted">Couleurs</p>
              <div className="mt-1.5 flex gap-1.5">
                {request.colors.map((c) => (
                  <span key={c} title={c} className="h-6 w-6 rounded-md ring-1 ring-admin-line" style={{ background: c }} />
                ))}
              </div>
            </div>
            {request.notes && (
              <div>
                <p className="text-xs font-medium text-muted">Notes</p>
                <p className="mt-1 whitespace-pre-line">{request.notes}</p>
              </div>
            )}
          </div>
        </div>
      </Panel>

      <Review id={wrap.id} initial={wrap.definition ?? draftDefinition(wrap.id, request)} />
    </>
  );
}

export default function RequestPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<Loading />}>
      <Request params={params} />
    </Suspense>
  );
}
