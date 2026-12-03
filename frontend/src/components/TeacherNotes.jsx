
import { useEffect, useState } from "react";
import {
  FileText,
  Loader2,
  Plus,
  RefreshCw,
  Send,
  X,
  Trash2,
  BookOpen,
  Upload,
  Paperclip,
  Download,
} from "lucide-react";
import api from "../api";

function getList(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  return [];
}

function getError(err) {
  const data = err?.response?.data;
  if (typeof data === "string") return data;
  if (data?.detail) return data.detail;

  const field = Object.keys(data || {}).find(
    (key) => Array.isArray(data[key])
  );

  return field
    ? `${field}: ${data[field][0]}`
    : "Something went wrong. Please try again.";
}

export default function TeacherNotes({ classrooms = [] }) {
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [form, setForm] = useState({
    title: "",
    subject: "",
    classroom: "",
    content: "",
    status: "PUBLISHED",
  });

  const [file, setFile] = useState(null);

  async function loadNotes() {
    setLoading(true);
    setError("");

    try {
      const response = await api.get("/notes/");
      setNotes(getList(response.data));
    } catch (err) {
      setError(getError(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadNotes();
  }, []);

  function updateForm(event) {
    setForm((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  }

  async function submitNote(event) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!form.classroom) {
      setError("Please select a classroom.");
      return;
    }

    if (!form.title.trim() || !form.subject.trim()) {
      setError("Enter the title and learning area.");
      return;
    }

    if (!form.content.trim() && !file) {
      setError("Write note content or select a file to upload.");
      return;
    }

    setSaving(true);

    try {
      const data = new FormData();
      data.append("title", form.title.trim());
      data.append("subject", form.subject.trim());
      data.append("classroom", form.classroom);
      data.append("content", form.content.trim());
      data.append("status", form.status);

      if (file) data.append("attachment", file);

      await api.post("/notes/", data);

      setSuccess(
        form.status === "PUBLISHED"
          ? "Learning material published successfully."
          : "Learning material saved as draft."
      );

      setForm({
        title: "",
        subject: "",
        classroom: "",
        content: "",
        status: "PUBLISHED",
      });

      setFile(null);
      setShowForm(false);
      await loadNotes();
    } catch (err) {
      setError(getError(err));
    } finally {
      setSaving(false);
    }
  }

  async function deleteNote(id) {
    if (!window.confirm("Delete this note permanently?")) return;

    setDeleting(id);
    setError("");

    try {
      await api.delete(`/notes/${id}/`);
      setSuccess("Note deleted successfully.");
      await loadNotes();
    } catch (err) {
      setError(getError(err));
    } finally {
      setDeleting(null);
    }
  }

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl"
            style={{ background: "var(--p-soft)", color: "var(--p-ink)" }}>
            <FileText size={21} />
          </span>
          <div>
            <h2 className="text-xl font-bold">Teacher Notes</h2>
            <p className="sp-mute text-sm">
              Write notes or upload lesson materials for your classrooms.
            </p>
          </div>
        </div>

        <div className="flex gap-2">
          <button onClick={loadNotes} disabled={loading}
            className="sp-btn sp-btn-ghost">
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>

          <button onClick={() => setShowForm(!showForm)} className="sp-btn">
            {showForm ? <X size={16} /> : <Plus size={16} />}
            {showForm ? "Close" : "Add learning material"}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl p-3 text-sm"
          style={{ background: "var(--tone-bad-bg)", color: "var(--tone-bad-fg)" }}>
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-xl p-3 text-sm"
          style={{ background: "var(--tone-good-bg)", color: "var(--tone-good-fg)" }}>
          {success}
        </div>
      )}

      {showForm && (
        <form onSubmit={submitNote} className="sp-card space-y-4 p-5">
          <h3 className="font-bold">Create or upload lesson notes</h3>

          <div className="grid gap-4 md:grid-cols-2">
            <label>
              <span className="sp-label">Title</span>
              <input required name="title" value={form.title}
                onChange={updateForm} className="sp-input"
                placeholder="e.g. Introduction to Fractions" />
            </label>

            <label>
              <span className="sp-label">Learning area / subject</span>
              <input required name="subject" value={form.subject}
                onChange={updateForm} className="sp-input"
                placeholder="e.g. Mathematics" />
            </label>
          </div>

          <label className="block">
            <span className="sp-label">Assigned classroom</span>
            <select required name="classroom" value={form.classroom}
              onChange={updateForm} className="sp-input">
              <option value="">Select a classroom</option>
              {classrooms.map((classroom) => (
                <option key={classroom.id} value={classroom.id}>
                  {classroom.name} {classroom.grade ? `— ${classroom.grade}` : ""}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="sp-label">Write notes (optional if uploading)</span>
            <textarea rows={5} name="content" value={form.content}
              onChange={updateForm} className="sp-input"
              placeholder="Write lesson notes or add a description of the uploaded file..." />
          </label>

          <div className="rounded-xl border border-dashed p-4 space-y-2">
            <div className="flex items-center gap-2 font-semibold text-sm">
              <Upload size={18} />
              Upload lesson material
            </div>

            <input
              type="file"
              accept=".pdf,.doc,.docx,.ppt,.pptx,.jpg,.jpeg,.png"
              onChange={(event) => setFile(event.target.files?.[0] || null)}
              className="block w-full text-sm"
            />

            <p className="sp-mute text-xs">
              PDF, Word, PowerPoint or images. Maximum size: 15 MB.
            </p>

            {file && (
              <p className="text-sm flex items-center gap-2">
                <Paperclip size={15} />
                {file.name} ({(file.size / (1024 * 1024)).toFixed(2)} MB)
                <button type="button" onClick={() => setFile(null)}
                  className="sp-mute underline">Remove</button>
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="sp-check"
                checked={form.status === "PUBLISHED"}
                onChange={(event) => setForm((current) => ({
                  ...current,
                  status: event.target.checked ? "PUBLISHED" : "DRAFT",
                }))} />
              Publish immediately
            </label>

            <button type="submit"
              disabled={saving || classrooms.length === 0}
              className="sp-btn">
              {saving ? (
                <><Loader2 size={16} className="animate-spin" /> Uploading...</>
              ) : (
                <><Send size={16} /> {form.status === "PUBLISHED" ? "Publish material" : "Save draft"}</>
              )}
            </button>
          </div>
        </form>
      )}

      <div className="sp-card px-5">
        <div className="flex items-center justify-between py-4">
          <div className="flex items-center gap-2">
            <BookOpen size={18} />
            <h3 className="font-bold">Your learning materials</h3>
          </div>
          <span className="sp-mute text-xs">{notes.length} total</span>
        </div>

        {loading ? (
          <div className="sp-mute flex justify-center gap-2 py-10">
            <Loader2 size={18} className="animate-spin" /> Loading...
          </div>
        ) : notes.length === 0 ? (
          <div className="py-10 text-center">
            <FileText size={30} className="sp-mute mx-auto" />
            <p className="mt-3 font-semibold">No materials yet</p>
          </div>
        ) : (
          notes.map((note) => (
            <article key={note.id}
              className="flex flex-wrap items-start justify-between gap-3 py-4"
              style={{ borderTop: "1px solid var(--line)" }}>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="font-bold">{note.title}</h4>
                  <span className="sp-chip">{note.status}</span>
                </div>

                <p className="sp-mute mt-1 text-xs">
                  {note.subject} · {note.classroom_name || "Classroom"}
                </p>

                {note.content && (
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-6">
                    {note.content}
                  </p>
                )}

                {note.attachment_url && (
                  <a href={note.attachment_url} target="_blank" rel="noreferrer"
                    className="sp-btn sp-btn-ghost sp-btn-sm mt-3 inline-flex">
                    <Download size={15} />
                    {note.attachment_name || "Open attachment"}
                  </a>
                )}

                <p className="sp-mute mt-2 text-xs">
                  {note.created_at ? new Date(note.created_at).toLocaleString() : ""}
                </p>
              </div>

              <button onClick={() => deleteNote(note.id)}
                disabled={deleting === note.id}
                className="sp-btn sp-btn-ghost sp-btn-sm"
                style={{ color: "var(--tone-bad-fg)" }}>
                {deleting === note.id
                  ? <Loader2 size={15} className="animate-spin" />
                  : <Trash2 size={15} />}
                Delete
              </button>
            </article>
          ))
        )}
      </div>
    </section>
  );
}
