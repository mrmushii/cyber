"use client";

import React, { useMemo, useState } from "react";
import { ClipboardCheck, FileText, NotebookText, Pencil, PlayCircle, Plus, Presentation, Trash2, type LucideIcon } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAction } from "@/lib/useAction";
import type { CourseItem } from "@/lib/types";
import { Dialog } from "@/components/cv/Dialog";
import { Drawer } from "@/components/cv/Drawer";
import { SearchInput } from "@/components/cv/data";
import { Alert, Badge, Button, EmptyState, inputClass } from "@/components/cv/primitives";
import { EditMaterialForm, ExplainerForm, MaterialForm, RoomForm, StructureForm, type StructureTarget } from "./forms";
import { QuizBuilder } from "./QuizBuilder";

type Panel =
  | { kind: "material"; topicId?: number }
  | { kind: "edit-material"; topicId: number; materialId: number }
  | { kind: "quiz"; topicId?: number }
  | { kind: "edit-quiz"; quizId: number }
  | { kind: "explainer" }
  | { kind: "room" }
  | { kind: "structure"; target: StructureTarget };

type TypeFilter = "all" | "video" | "pdf" | "ppt" | "note" | "quiz";

interface Pending {
  label: string;
  detail: string;
  request: () => Promise<unknown>;
}

const TYPES: { key: Exclude<TypeFilter, "all">; label: string; icon: LucideIcon }[] = [
  { key: "video", label: "Videos", icon: PlayCircle },
  { key: "pdf", label: "PDFs", icon: FileText },
  { key: "ppt", label: "Slides", icon: Presentation },
  { key: "note", label: "Notes", icon: NotebookText },
  { key: "quiz", label: "Quizzes", icon: ClipboardCheck },
];

const iconFor = (key: string) => TYPES.find((t) => t.key === key)?.icon ?? FileText;
const labelFor = (key: string) => TYPES.find((t) => t.key === key)?.label.replace(/s$/, "") ?? key;

function panelTitle(p: Panel | null) {
  switch (p?.kind) {
    case "material": return "Add a resource";
    case "edit-material": return "Edit resource";
    case "quiz": return "Create a quiz";
    case "edit-quiz": return "Edit quiz";
    case "explainer": return "Add a short explainer";
    case "room": return "Create a practice room";
    case "structure":
      return `${p.target.mode === "create" ? "New" : "Edit"} ${p.target.kind === "module" ? "learning path" : "class"}`;
    default: return "";
  }
}

/** The content library for instructors and superadmins: browse, filter, add, edit and delete everything students see. */
export function ContentManager({ courses, reload }: { courses: CourseItem[]; reload: () => Promise<void> }) {
  const [panel, setPanel] = useState<Panel | null>(null);
  const [query, setQuery] = useState("");
  const [moduleId, setModuleId] = useState("all");
  const [type, setType] = useState<TypeFilter>("all");
  const [pending, setPending] = useState<Pending | null>(null);
  const del = useAction();
  const [notice, setNotice] = useState("");

  const topics = useMemo(() => courses.flatMap((c) => c.modules.flatMap((m) => m.topics)), [courses]);
  const modules = useMemo(() => courses.flatMap((c) => c.modules), [courses]);
  const q = query.trim().toLowerCase();
  const courseId = courses[0]?.id;

  const confirmDelete = async () => {
    if (!pending) return;
    const { label, request } = pending;
    const ok = await del.run(async () => {
      await request();
      await reload();
    });
    if (ok) {
      setNotice(`Deleted ${label}.`);
      setPending(null);
    }
  };
  const ask = (p: Pending) => {
    del.reset();
    setNotice("");
    setPending(p);
  };
  const open = (p: Panel) => {
    setNotice("");
    setPanel(p);
  };

  type Item = { key: string; kind: string; title: string; edit: () => void; remove: Pending };
  const itemsFor = (t: CourseItem["modules"][number]["topics"][number]): Item[] => [
    ...t.materials.map((m) => ({
      key: `m${m.id}`,
      kind: m.type,
      title: m.title,
      edit: () => open({ kind: "edit-material", topicId: t.id, materialId: m.id }),
      remove: { label: `"${m.title}"`, detail: "The resource and any uploaded file are removed for everyone.", request: () => apiFetch(`/api/materials/${m.id}`, { method: "DELETE" }) },
    })),
    ...t.quizzes.map((z) => ({
      key: `q${z.id}`,
      kind: "quiz",
      title: z.title,
      edit: () => open({ kind: "edit-quiz", quizId: z.id }),
      remove: { label: `"${z.title}"`, detail: "The quiz and every student's attempts and scores are permanently removed.", request: () => apiFetch(`/api/quizzes/${z.id}`, { method: "DELETE" }) },
    })),
  ];

  return (
    <section aria-labelledby="library-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="library-heading" className="text-xl font-semibold">Content library</h2>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => open({ kind: "material" })}><Plus className="h-4 w-4" aria-hidden="true" />Resource</Button>
          <Button variant="secondary" onClick={() => open({ kind: "quiz" })}>Quiz</Button>
          <Button variant="secondary" onClick={() => open({ kind: "explainer" })}>Explainer</Button>
          <Button variant="secondary" onClick={() => open({ kind: "room" })}>Practice room</Button>
          {courseId !== undefined ? (
            <Button variant="secondary" onClick={() => open({ kind: "structure", target: { kind: "module", mode: "create", courseId } })}>Learning path</Button>
          ) : null}
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-end gap-3">
        <div className="min-w-[14rem] flex-1">
          <SearchInput value={query} onChange={setQuery} label="Search the library" />
        </div>
        <div className="w-56">
          <select aria-label="Learning path" value={moduleId} onChange={(e) => setModuleId(e.target.value)} className={inputClass}>
            <option value="all">All learning paths</option>
            {modules.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
          </select>
        </div>
        <div className="w-40">
          <select aria-label="Type" value={type} onChange={(e) => setType(e.target.value as TypeFilter)} className={inputClass}>
            <option value="all">All types</option>
            {TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
          </select>
        </div>
      </div>

      {notice ? <div className="mt-4"><Alert tone="success">{notice}</Alert></div> : null}

      <div className="mt-6 space-y-10">
        {courses.length === 0 ? (
          <EmptyState title="No courses yet">A superadmin needs to create a course first.</EmptyState>
        ) : null}
        {courses.map((course) =>
          course.modules
            .filter((m) => moduleId === "all" || String(m.id) === moduleId)
            .map((mod) => {
              const shown = mod.topics
                .map((t) => ({ t, items: itemsFor(t).filter((i) => (type === "all" || i.kind === type) && (!q || i.title.toLowerCase().includes(q))) }))
                .filter(({ items }) => (type === "all" && !q) || items.length > 0);
              return (
                <div key={mod.id}>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
                    <h3 className="text-lg font-semibold text-ink">{mod.title}</h3>
                    <div className="flex gap-1">
                      <Button variant="ghost" onClick={() => open({ kind: "structure", target: { kind: "topic", mode: "create", moduleId: mod.id } })}><Plus className="h-4 w-4" aria-hidden="true" />Class</Button>
                      <Button variant="ghost" aria-label={`Edit ${mod.title}`} onClick={() => open({ kind: "structure", target: { kind: "module", mode: "edit", id: mod.id, title: mod.title, description: mod.description, order: mod.order } })}><Pencil className="h-4 w-4" aria-hidden="true" /></Button>
                      <Button variant="ghost" aria-label={`Delete ${mod.title}`} onClick={() => ask({ label: `the learning path "${mod.title}"`, detail: "Every class, resource and quiz inside it is permanently removed.", request: () => apiFetch(`/api/modules/${mod.id}`, { method: "DELETE" }) })}><Trash2 className="h-4 w-4" aria-hidden="true" /></Button>
                    </div>
                  </div>
                  {shown.length === 0 ? <p className="mt-3 text-[13px] text-ink-3">Nothing matches the filters.</p> : null}
                  <div className="mt-3 space-y-5">
                    {shown.map(({ t, items }) => (
                      <div key={t.id} className="rounded-card border border-line bg-surface">
                        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                          <h4 className="font-semibold text-ink">{t.title}</h4>
                          <div className="flex gap-1">
                            <Button variant="ghost" onClick={() => open({ kind: "material", topicId: t.id })}>Add resource</Button>
                            <Button variant="ghost" onClick={() => open({ kind: "quiz", topicId: t.id })}>Add quiz</Button>
                            <Button variant="ghost" aria-label={`Edit ${t.title}`} onClick={() => open({ kind: "structure", target: { kind: "topic", mode: "edit", id: t.id, title: t.title, summary: t.summary, order: t.order } })}><Pencil className="h-4 w-4" aria-hidden="true" /></Button>
                            <Button variant="ghost" aria-label={`Delete ${t.title}`} onClick={() => ask({ label: `the class "${t.title}"`, detail: "Its resources and quizzes are permanently removed. Classes with practice rooms can't be deleted.", request: () => apiFetch(`/api/topics/${t.id}`, { method: "DELETE" }) })}><Trash2 className="h-4 w-4" aria-hidden="true" /></Button>
                          </div>
                        </div>
                        {items.length === 0 ? (
                          <p className="border-t border-line px-4 py-3 text-[13px] text-ink-3">No resources or quizzes yet.</p>
                        ) : (
                          <ul className="divide-y divide-line border-t border-line">
                            {items.map((it) => {
                              const Icon = iconFor(it.kind);
                              return (
                                <li key={it.key} className="flex items-center gap-3 px-4 py-2.5">
                                  <Icon className="h-4 w-4 shrink-0 text-ink-3" aria-hidden="true" />
                                  <span className="min-w-0 flex-1 truncate text-sm text-ink">{it.title}</span>
                                  <Badge>{labelFor(it.kind)}</Badge>
                                  <Button variant="ghost" aria-label={`Edit ${it.title}`} onClick={it.edit}><Pencil className="h-4 w-4" aria-hidden="true" /></Button>
                                  <Button variant="ghost" aria-label={`Delete ${it.title}`} onClick={() => ask(it.remove)}><Trash2 className="h-4 w-4" aria-hidden="true" /></Button>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })
        )}
      </div>

      <Drawer open={panel !== null} onClose={() => setPanel(null)} title={panelTitle(panel)}>
        {panel?.kind === "material" ? <MaterialForm topics={topics} defaultTopicId={panel.topicId} onSaved={reload} /> : null}
        {panel?.kind === "edit-material" ? <EditMaterialForm topicId={panel.topicId} materialId={panel.materialId} onSaved={reload} /> : null}
        {panel?.kind === "quiz" ? <QuizBuilder topics={topics} defaultTopicId={panel.topicId} onSaved={reload} /> : null}
        {panel?.kind === "edit-quiz" ? <QuizBuilder topics={topics} quizId={panel.quizId} onSaved={reload} /> : null}
        {panel?.kind === "explainer" ? <ExplainerForm onSaved={reload} /> : null}
        {panel?.kind === "room" ? <RoomForm topics={topics} onSaved={reload} /> : null}
        {panel?.kind === "structure" ? <StructureForm target={panel.target} onSaved={reload} /> : null}
      </Drawer>

      <Dialog
        open={pending !== null}
        title={pending ? `Delete ${pending.label}?` : ""}
        onClose={() => !del.busy && setPending(null)}
        actions={
          <>
            <Button variant="secondary" onClick={() => setPending(null)} disabled={del.busy}>Keep it</Button>
            <Button variant="danger" onClick={confirmDelete} disabled={del.busy}>{del.busy ? "Deleting…" : "Delete"}</Button>
          </>
        }
      >
        <p>{pending?.detail} This can't be undone.</p>
        {del.error ? <div className="mt-3"><Alert tone="danger">{del.error}</Alert></div> : null}
      </Dialog>
    </section>
  );
}
