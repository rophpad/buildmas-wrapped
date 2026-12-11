import { ArrowDown, ArrowUp, Pencil, Plus } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/server/admin";
import { bankList } from "@/lib/server/bank";
import { QUIZ_LAYOUTS } from "@/lib/wrap/quiz";
import { bankDefaultAction, bankDeleteAction, bankMoveAction } from "../actions";
import { Badge, cell, Loading, PageHeader, Panel, row, Table } from "../parts";
import { btn } from "../styles";
import { ConfirmModal, Modal, RowAction } from "../ui";
import { QuestionEditor } from "./QuestionEditor";

export const metadata: Metadata = { title: "Banque de questions", robots: { index: false } };

const LAYOUT = Object.fromEntries(QUIZ_LAYOUTS.map((l) => [l.id, l.label]));

/** How many questions a business's wrap has: what the default wrap should hold too. */
const MIN = 3;
const MAX = 6;

/*
 * The questions organisers compose their wrap from. Those in the default
 * wrap are the ready-made one they start with.
 */
async function Bank() {
  await requireAdmin();
  const list = await bankList();
  const inDefault = list.filter((q) => q.inDefault).length;
  const tone = inDefault < MIN || inDefault > MAX ? "warn" : "good";
  return (
    <>
      <PageHeader
        title="Banque de questions"
        description={
          <>
            Les organisateurs Pro composent leur Wrap avec ces questions. <code className="rounded bg-admin-line/60 px-1">{"{event}"}</code> devient le nom de leur événement.
          </>
        }
        actions={
          <Modal size="xl" trigger={<><Plus className="h-4 w-4" />Nouvelle question</>} triggerClassName={btn.primary} title="Nouvelle question">
            <QuestionEditor />
          </Modal>
        }
      />
      <Panel
        flush
        title={`${list.length} question${list.length > 1 ? "s" : ""}`}
        description="Modifier une question ne change pas les Wraps déjà créés : ils en gardent une copie."
        actions={
          <Badge tone={tone}>
            Modèle par défaut : {inDefault} question{inDefault > 1 ? "s" : ""}
            {tone === "warn" ? ` (il en faut ${MIN} à ${MAX})` : ""}
          </Badge>
        }
      >
        <Table head={["", "Question", "Mise en page", "Réponses", "Modèle par défaut", ""]} empty={!list.length} emptyText="Aucune question. Ajoutez la première.">
          {list.map((q, i) => (
            <tr key={q.id} className={row}>
              <td className={`${cell} w-16`}>
                <div className="flex gap-1">
                  <RowAction action={bankMoveAction} fields={{ id: q.id, direction: "up" }} className={`${btn.row} w-7 px-0`}>
                    <ArrowUp className="h-3.5 w-3.5" aria-hidden />
                    <span className="sr-only">Monter</span>
                  </RowAction>
                  <RowAction action={bankMoveAction} fields={{ id: q.id, direction: "down" }} className={`${btn.row} w-7 px-0`}>
                    <ArrowDown className="h-3.5 w-3.5" aria-hidden />
                    <span className="sr-only">Descendre</span>
                  </RowAction>
                </div>
              </td>
              <td className={`${cell} max-w-96`}>
                <div className="flex items-start gap-2.5">
                  <span className="text-lg leading-6" aria-hidden>
                    {q.step.emoji}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-medium">{q.step.title}</p>
                    <p className="truncate text-xs text-muted">
                      {i + 1}. {q.step.head}
                    </p>
                  </div>
                </div>
              </td>
              <td className={`${cell} whitespace-nowrap text-muted`}>{LAYOUT[q.step.layout] ?? q.step.layout}</td>
              <td className={`${cell} whitespace-nowrap`}>
                <span className="tabular-nums">{q.step.choices.length}</span>
                {q.step.open && <span className="ml-2 text-xs text-muted">+ libre</span>}
              </td>
              <td className={cell}>
                <RowAction action={bankDefaultAction} fields={{ id: q.id, inDefault: q.inDefault ? "0" : "1" }} className={q.inDefault ? btn.rowPrimary : btn.row} toast={q.inDefault ? "Retirée du modèle par défaut." : "Ajoutée au modèle par défaut."}>
                  {q.inDefault ? "Oui" : "Non"}
                </RowAction>
              </td>
              <td className={`${cell} text-right`}>
                <div className="flex justify-end gap-1.5">
                  <Modal size="xl" trigger={<><Pencil className="h-3 w-3" />Modifier</>} triggerClassName={btn.row} title="Modifier la question">
                    <QuestionEditor id={q.id} initial={q.step} inDefault={q.inDefault} />
                  </Modal>
                  <ConfirmModal
                    action={bankDeleteAction}
                    fields={{ id: q.id }}
                    trigger="Supprimer"
                    title="Supprimer cette question ?"
                    message={`« ${q.step.title} » sort de la banque. Les Wraps déjà créés avec elle ne changent pas.`}
                    confirm="Supprimer"
                    toast="Question supprimée."
                  />
                </div>
              </td>
            </tr>
          ))}
        </Table>
      </Panel>
    </>
  );
}

export default function QuestionsPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Bank />
    </Suspense>
  );
}
