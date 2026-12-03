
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
  if (data?.message) return data.message;

  const field = Object.keys(data || {}).find((key) =>
    Array.isArray(data[key])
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
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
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

    if (
      !form.title.trim() ||
      !form.subject.trim() ||
      !form.content.trim()
    ) {
      setError(
        "Please complete the title, learning area and note content."
      );
      return;
    }

    setSaving(true);

    try {
      await api.post("/notes/", {
        title: form.title.trim(),
        subject: form.subject.trim(),
        classroom: Number(form.classroom),
        content: form.content.trim(),
        status: form.status,
      });

      setSuccess(
        form.status === "PUBLISHED"
          ? "Your note has been published successfully."
          : "Your note has been saved as a draft."
      );

      setForm({
        title: "",
        subject: "",
        classroom: "",
        content: "",
        status: "PUBLISHED",
      });

      setShowForm(false);
      await loadNotes();
    } catch (err) {
      setError(getError(err));
    } finally {
      setSaving(false);
    }
  }

  async function deleteNote(noteId) {
    if (!window.confirm("Delete this note permanently?")) return;

    setError("");
    setSuccess("");
    setDeleting(noteId);

    try {
      await api.delete(`/notes/${noteId}/`);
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
      {/* HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className="flex h-11 w-11 items-center justify-center rounded-xl"
            style={{
              background: "var(--p-soft)",
              color: "var(--p-ink)",
            }}
          >
            <FileText size={21} />
          </span>

          <div>
            <h2 className="text-xl font-bold">Teacher Notes</h2>
            <p className="sp-mute text-sm">
              Create and share lesson notes with your assigned classrooms.
            </p>
          </div>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={loadNotes}
            disabled={loading}
            className="sp-btn sp-btn-ghost"
          >
            <RefreshCw
              size={15}
              className={loading ? "animate-spin" : ""}
            />
            Refresh
          </button>

          <button
            type="button"
            onClick={() => {
              setShowForm((current) => !current);
              setError("");
              setSuccess("");
            }}
            className="sp-btn"
          >
            {showForm ? <X size={16} /> : <Plus size={16} />}
            {showForm ? "Close" : "Create note"}
          </button>
        </div>
      </div>

      {/* FEEDBACK */}
      {error && (
        <div
          className="rounded-xl p-3 text-sm"
          style={{
            background: "var(--tone-bad-bg)",
            color: "var(--tone-bad-fg)",
          }}
        >
          {error}
        </div>
      )}

      {success && (
        <div
          className="rounded-xl p-3 text-sm"
          style={{
            background: "var(--tone-good-bg)",
            color: "var(--tone-good-fg)",
          }}
        >
          {success}
        </div>
      )}

      {/* CREATE NOTE FORM */}
      {showForm && (
        <form
          onSubmit={submitNote}
          className="sp-card space-y-4 p-5"
        >
          <div>
            <h3 className="font-bold">Create a classroom note</h3>
            <p className="sp-mute mt-1 text-xs">
              Published notes are available to approved students in the
              selected classroom.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <label>
              <span className="sp-label">Note title</span>
              <input
                required
                name="title"
                value={form.title}
                onChange={updateForm}
                placeholder="e.g. Introduction to Fractions"
                className="sp-input"
              />
            </label>

            <label>
              <span className="sp-label">
                Learning area / subject
              </span>
              <input
                required
                name="subject"
                value={form.subject}
                onChange={updateForm}
                placeholder="e.g. Mathematics"
                className="sp-input"
              />
            </label>
          </div>

          <label className="block">
            <span className="sp-label">Assigned classroom</span>

            <select
              required
              name="classroom"
              value={form.classroom}
              onChange={updateForm}
              className="sp-input"
            >
              <option value="">
                Select an assigned classroom
              </option>

              {classrooms.map((classroom) => (
                <option
                  key={classroom.id}
                  value={classroom.id}
                >
                  {classroom.name}
                  {classroom.grade
                    ? ` — ${classroom.grade}`
                    : ""}
                </option>
              ))}
            </select>

            {classrooms.length === 0 && (
              <span
                className="mt-1 block text-xs"
                style={{ color: "var(--tone-bad-fg)" }}
              >
                No assigned classrooms are available.
              </span>
            )}
          </label>

          <label className="block">
            <span className="sp-label">Note content</span>

            <textarea
              required
              rows={8}
              name="content"
              value={form.content}
              onChange={updateForm}
              placeholder="Write your lesson notes, explanations or revision material..."
              className="sp-input"
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.status === "PUBLISHED"}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    status: event.target.checked
                      ? "PUBLISHED"
                      : "DRAFT",
                  }))
                }
                className="sp-check"
              />
              Publish immediately
            </label>

            <button
              type="submit"
              disabled={saving || classrooms.length === 0}
              className="sp-btn"
            >
              {saving ? (
                <>
                  <Loader2
                    size={16}
                    className="animate-spin"
                  />
                  Saving...
                </>
              ) : (
                <>
                  <Send size={16} />
                  {form.status === "PUBLISHED"
                    ? "Publish note"
                    : "Save draft"}
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* NOTES LIST */}
      <div className="sp-card px-5">
        <div className="flex items-center justify-between py-4">
          <div className="flex items-center gap-2">
            <BookOpen size={18} />
            <h3 className="font-bold">Your notes</h3>
          </div>

          <span className="sp-mute text-xs">
            {notes.length} total
          </span>
        </div>

        {loading ? (
          <div className="sp-mute flex items-center justify-center gap-2 py-10 text-sm">
            <Loader2 size={18} className="animate-spin" />
            Loading notes...
          </div>
        ) : notes.length === 0 ? (
          <div className="py-10 text-center">
            <FileText
              size={30}
              className="sp-mute mx-auto"
            />

            <p className="mt-3 font-semibold">
              No notes created yet
            </p>

            <p className="sp-mute mt-1 text-sm">
              Create your first note to share learning material with
              your students.
            </p>
          </div>
        ) : (
          <div>
            {notes.map((note) => (
              <article
                key={note.id}
                className="flex flex-wrap items-start justify-between gap-3 py-4"
                style={{ borderTop: "1px solid var(--line)" }}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="font-bold">{note.title}</h4>

                    <span
                      className="sp-chip"
                      style={{
                        background:
                          note.status === "PUBLISHED"
                            ? "var(--tone-good-bg)"
                            : "var(--tone-warn-bg)",
                        color:
                          note.status === "PUBLISHED"
                            ? "var(--tone-good-fg)"
                            : "var(--tone-warn-fg)",
                      }}
                    >
                      {note.status === "PUBLISHED"
                        ? "Published"
                        : "Draft"}
                    </span>
                  </div>

                  <p className="sp-mute mt-1 text-xs">
                    {note.subject} ·{" "}
                    {note.classroom_name ||
                      classrooms.find(
                        (item) =>
                          String(item.id) ===
                          String(note.classroom)
                      )?.name ||
                      "Classroom"}
                  </p>

                  <p className="mt-3 whitespace-pre-wrap text-sm leading-6">
                    {note.content}
                  </p>

                  <p className="sp-mute mt-2 text-xs">
                    {note.created_at
                      ? new Date(
                          note.created_at
                        ).toLocaleString()
                      : "Date unavailable"}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => deleteNote(note.id)}
                  disabled={deleting === note.id}
                  className="sp-btn sp-btn-ghost sp-btn-sm"
                  style={{ color: "var(--tone-bad-fg)" }}
                >
                  {deleting === note.id ? (
                    <Loader2
                      size={15}
                      className="animate-spin"
                    />
                  ) : (
                    <Trash2 size={15} />
                  )}
                  Delete
                </button>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
