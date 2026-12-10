"use client";

import React, { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useAction } from "@/lib/useAction";
import { Field } from "@/components/cv/data";
import { Alert, Button, Skeleton, inputClass } from "@/components/cv/primitives";

type Topic = { id: number; title: string };
type Saved = () => Promise<void> | void;

function TopicSelect({ topics, value, onChange }: { topics: Topic[]; value: string; onChange: (v: string) => void }) {
  return (
    <Field label="Class" htmlFor="f-topic">
      <select id="f-topic" required value={value} onChange={(e) => onChange(e.target.value)} className={inputClass}>
        {topics.map((t) => (
          <option key={t.id} value={t.id}>
            {t.title}
          </option>
        ))}
      </select>
    </Field>
  );
}

function Notices({ act }: { act: ReturnType<typeof useAction> }) {
  return (
    <>
      {act.ok ? <Alert tone="success">{act.ok}</Alert> : null}
      {act.error ? <Alert tone="danger">{act.error}</Alert> : null}
    </>
  );
}

const VIDEO_HINT = "Paste any YouTube link (watch, youtu.be or embed) or another https video link.";

/** Add a note, video link, PDF or slide deck to a class. */
export function MaterialForm({ topics, defaultTopicId, onSaved }: { topics: Topic[]; defaultTopicId?: number; onSaved: Saved }) {
  const act = useAction();
  const [fileKey, setFileKey] = useState(0);
  const [topicId, setTopicId] = useState(String(defaultTopicId ?? topics[0]?.id ?? ""));
  const [type, setType] = useState("video");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = title;
    const ok = await act.run(async () => {
      const fd = new FormData();
      fd.append("title", title);
      fd.append("type", type);
      if (type === "note") fd.append("content_md", body);
      if (type === "video") fd.append("url", body);
      if ((type === "pdf" || type === "ppt") && file) fd.append("file", file);
      await apiFetch(`/api/topics/${topicId}/materials`, { method: "POST", body: fd });
      await onSaved();
    }, `Added "${name}".`);
    if (ok) {
      setTitle("");
      setBody("");
      setFile(null);
      setFileKey((k) => k + 1);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <Notices act={act} />
      <TopicSelect topics={topics} value={topicId} onChange={setTopicId} />
      <Field label="Type" htmlFor="f-type">
        <select
          id="f-type"
          value={type}
          onChange={(e) => {
            setType(e.target.value);
            setBody("");
            setFile(null);
            setFileKey((k) => k + 1);
          }}
          className={inputClass}
        >
          <option value="video">Video (YouTube or other link)</option>
          <option value="pdf">PDF</option>
          <option value="ppt">Slides (PPT or PPTX, converted to PDF)</option>
          <option value="note">Written note (Markdown)</option>
        </select>
      </Field>
      <Field label="Title" htmlFor="f-title">
        <input id="f-title" required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} />
      </Field>
      {type === "pdf" || type === "ppt" ? (
        <Field label={`File (${type === "pdf" ? ".pdf" : ".ppt or .pptx"}, up to 25 MB)`} htmlFor="f-file">
          <input
            key={fileKey}
            id="f-file"
            type="file"
            required
            accept={type === "pdf" ? ".pdf" : ".ppt,.pptx"}
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="text-[13px] text-ink-2"
          />
        </Field>
      ) : type === "video" ? (
        <Field label="Video link" htmlFor="f-body">
          <input id="f-body" type="url" pattern="https://.*" title="Use a link that starts with https://" required value={body} onChange={(e) => setBody(e.target.value)} placeholder="https://www.youtube.com/watch?v=..." className={`${inputClass} font-mono text-xs`} />
          <p className="mt-1.5 text-[12px] text-ink-3">{VIDEO_HINT}</p>
        </Field>
      ) : (
        <Field label="Note" htmlFor="f-body">
          <textarea id="f-body" rows={8} required value={body} onChange={(e) => setBody(e.target.value)} className={inputClass} />
        </Field>
      )}
      {topics.length === 0 ? <Alert tone="warning">There are no classes yet. Create a learning path and a class first.</Alert> : null}
      <Button type="submit" disabled={act.busy || !topicId} className="w-full">
        {act.busy ? "Saving…" : "Save resource"}
      </Button>
    </form>
  );
}

interface TopicDetail {
  materials: { id: number; title: string; type: string; url: string | null; content_md: string | null }[];
}

/** Edit a material's title and, for videos and notes, its link or text. Uploaded files are replaced by deleting and re-adding. */
export function EditMaterialForm({ topicId, materialId, onSaved }: { topicId: number; materialId: number; onSaved: Saved }) {
  const act = useAction();
  const [type, setType] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<TopicDetail>(`/api/topics/${topicId}`)
      .then((t) => {
        const m = t.materials.find((x) => x.id === materialId);
        if (!m) throw new Error("This resource no longer exists.");
        setType(m.type);
        setTitle(m.title);
        setBody(m.type === "video" ? m.url ?? "" : m.content_md ?? "");
      })
      .catch((e) => setError(e instanceof Error ? e.message : "The resource couldn't load."));
  }, [topicId, materialId]);

  if (error) return <Alert tone="danger">{error}</Alert>;
  if (!type) return <Skeleton className="h-40 w-full" />;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    await act.run(async () => {
      const patch: Record<string, string> = { title };
      if (type === "video") patch.url = body;
      if (type === "note") patch.content_md = body;
      await apiFetch(`/api/materials/${materialId}`, { method: "PATCH", body: JSON.stringify(patch) });
      await onSaved();
    }, "Saved.");
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <Notices act={act} />
      <Field label="Title" htmlFor="m-title">
        <input id="m-title" required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} />
      </Field>
      {type === "video" ? (
        <Field label="Video link" htmlFor="m-body">
          <input id="m-body" type="url" pattern="https://.*" required value={body} onChange={(e) => setBody(e.target.value)} className={`${inputClass} font-mono text-xs`} />
          <p className="mt-1.5 text-[12px] text-ink-3">{VIDEO_HINT}</p>
        </Field>
      ) : type === "note" ? (
        <Field label="Note" htmlFor="m-body">
          <textarea id="m-body" rows={8} required value={body} onChange={(e) => setBody(e.target.value)} className={inputClass} />
        </Field>
      ) : (
        <p className="text-[13px] text-ink-2">To replace the file, delete this resource and add it again.</p>
      )}
      <Button type="submit" disabled={act.busy} className="w-full">
        {act.busy ? "Saving…" : "Save changes"}
      </Button>
    </form>
  );
}

/** A short video with a written summary for the concept library. */
export function ExplainerForm({ onSaved }: { onSaved: Saved }) {
  const act = useAction();
  const [slug, setSlug] = useState("");
  const [title, setTitle] = useState("");
  const [video, setVideo] = useState("");
  const [summary, setSummary] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = title;
    const ok = await act.run(async () => {
      await apiFetch("/api/concepts", { method: "POST", body: JSON.stringify({ slug, title, video_url: video, summary_md: summary }) });
      await onSaved();
    }, `Added the explainer "${name}".`);
    if (ok) {
      setSlug("");
      setTitle("");
      setVideo("");
      setSummary("");
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <Notices act={act} />
      <Field label="Short name (used in links)" htmlFor="e-slug">
        <input id="e-slug" required pattern="[a-z0-9-]+" title="Lowercase letters, numbers and dashes" value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="tls-handshake" className={`${inputClass} font-mono`} />
      </Field>
      <Field label="Title" htmlFor="e-title">
        <input id="e-title" required value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} />
      </Field>
      <Field label="Video link" htmlFor="e-video">
        <input id="e-video" type="url" pattern="https://.*" required value={video} onChange={(e) => setVideo(e.target.value)} className={`${inputClass} font-mono text-xs`} />
        <p className="mt-1.5 text-[12px] text-ink-3">{VIDEO_HINT}</p>
      </Field>
      <Field label="Summary" htmlFor="e-summary">
        <textarea id="e-summary" rows={3} required value={summary} onChange={(e) => setSummary(e.target.value)} className={inputClass} />
      </Field>
      <Button type="submit" disabled={act.busy} className="w-full">
        {act.busy ? "Saving…" : "Save explainer"}
      </Button>
    </form>
  );
}

/** A practice room with a title and difficulty. Tasks and lab images come with room authoring. */
export function RoomForm({ topics, onSaved }: { topics: Topic[]; onSaved: Saved }) {
  const act = useAction();
  const [topicId, setTopicId] = useState(String(topics[0]?.id ?? ""));
  const [title, setTitle] = useState("");
  const [diff, setDiff] = useState("beginner");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = title;
    const ok = await act.run(async () => {
      await apiFetch(`/api/topics/${topicId}/rooms`, { method: "POST", body: JSON.stringify({ title, difficulty: diff }) });
      await onSaved();
    }, `Created the practice room "${name}".`);
    if (ok) setTitle("");
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <Notices act={act} />
      <TopicSelect topics={topics} value={topicId} onChange={setTopicId} />
      <Field label="Title" htmlFor="r-title">
        <input id="r-title" required value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} />
      </Field>
      <Field label="Difficulty" htmlFor="r-diff">
        <select id="r-diff" value={diff} onChange={(e) => setDiff(e.target.value)} className={inputClass}>
          <option value="beginner">Beginner</option>
          <option value="intermediate">Intermediate</option>
          <option value="advanced">Advanced</option>
        </select>
      </Field>
      <Button type="submit" disabled={act.busy || !topicId} className="w-full">
        {act.busy ? "Saving…" : "Create room"}
      </Button>
    </form>
  );
}

export type StructureTarget =
  | { kind: "module"; mode: "create"; courseId: number }
  | { kind: "module"; mode: "edit"; id: number; title: string; description: string; order: number }
  | { kind: "topic"; mode: "create"; moduleId: number }
  | { kind: "topic"; mode: "edit"; id: number; title: string; summary: string; order: number };

/** Create or rename a learning path (module) or a class (topic). */
export function StructureForm({ target, onSaved }: { target: StructureTarget; onSaved: Saved }) {
  const act = useAction();
  const isModule = target.kind === "module";
  const [title, setTitle] = useState(target.mode === "edit" ? target.title : "");
  const [text, setText] = useState(target.mode === "edit" ? (target.kind === "module" ? target.description : target.summary) : "");
  const [order, setOrder] = useState(target.mode === "edit" ? target.order : 1);
  const noun = isModule ? "learning path" : "class";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = title;
    const textKey = isModule ? "description" : "summary";
    const ok = await act.run(async () => {
      const body = JSON.stringify({ title, [textKey]: text, order });
      if (target.mode === "create") {
        const url = target.kind === "module" ? `/api/courses/${target.courseId}/modules` : `/api/modules/${target.moduleId}/topics`;
        await apiFetch(url, { method: "POST", body });
      } else {
        await apiFetch(`/api/${target.kind === "module" ? "modules" : "topics"}/${target.id}`, { method: "PATCH", body });
      }
      await onSaved();
    }, target.mode === "create" ? `Created the ${noun} "${name}".` : "Saved.");
    if (ok && target.mode === "create") {
      setTitle("");
      setText("");
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <Notices act={act} />
      <Field label="Title" htmlFor="s-title">
        <input id="s-title" required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} />
      </Field>
      <Field label={isModule ? "Description" : "Summary"} htmlFor="s-text">
        <textarea id="s-text" rows={3} value={text} onChange={(e) => setText(e.target.value)} className={inputClass} />
      </Field>
      <Field label="Position in the list" htmlFor="s-order">
        <input id="s-order" type="number" min={1} required value={order} onChange={(e) => setOrder(Number(e.target.value))} className={inputClass} />
      </Field>
      <Button type="submit" disabled={act.busy} className="w-full">
        {act.busy ? "Saving…" : target.mode === "create" ? `Create ${noun}` : "Save changes"}
      </Button>
    </form>
  );
}
