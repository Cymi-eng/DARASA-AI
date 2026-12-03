
import { useEffect, useState } from "react";
import {
  BookOpen,
  FileText,
  Loader2,
  RefreshCw,
} from "lucide-react";
import api from "../api";

function getList(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  return [];
}

export default function StudentNotes() {
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadNotes() {
    setLoading(true);
    setError("");

    try {
      const response = await api.get("/notes/");
      setNotes(getList(response.data));
    } catch (err) {
      setError(
        err?.response?.data?.detail ||
        err?.response?.data?.message ||
        "Unable to load your classroom notes. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadNotes();
  }, []);

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className="flex h-11 w-11 items-center justify-center rounded-xl"
            style={{
              background: "var(--p-soft)",
              color: "var(--p-ink)",
            }}
          >
            <BookOpen size={21} />
          </span>

          <div>
            <h2 className="text-xl font-bold">My Learning Notes</h2>
            <p className="sp-mute text-sm">
              Lesson notes and learning materials shared by your teachers.
            </p>
          </div>
        </div>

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
      </div>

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

      <div className="sp-card px-5">
        {loading ? (
          <div className="sp-mute flex items-center justify-center gap-2 py-12 text-sm">
            <Loader2 size={18} className="animate-spin" />
            Loading your notes...
          </div>
        ) : notes.length === 0 ? (
          <div className="py-12 text-center">
            <FileText size={32} className="sp-mute mx-auto" />
            <p className="mt-3 font-semibold">
              No published notes yet
            </p>
            <p className="sp-mute mt-1 text-sm">
              Your teachers' published classroom notes will appear here.
            </p>
          </div>
        ) : (
          <div>
            {notes.map((note) => (
              <article
                key={note.id}
                className="py-5"
                style={{ borderBottom: "1px solid var(--line)" }}
              >
                <div className="flex items-start gap-3">
                  <span
                    className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                    style={{
                      background: "var(--p-soft)",
                      color: "var(--p-ink)",
                    }}
                  >
                    <FileText size={17} />
                  </span>

                  <div className="min-w-0 flex-1">
                    <h3 className="font-bold">{note.title}</h3>

                    <p className="sp-mute mt-1 text-xs">
                      {note.subject || "Learning material"}
                      {note.classroom_name
                        ? ` · ${note.classroom_name}`
                        : ""}
                    </p>

                    <div className="mt-4 whitespace-pre-wrap text-sm leading-7">
                      {note.content}
                    </div>

                    <p className="sp-mute mt-3 text-xs">
                      {note.created_at
                        ? `Shared ${new Date(
                            note.created_at
                          ).toLocaleDateString()}`
                        : "Shared by your teacher"}
                    </p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
