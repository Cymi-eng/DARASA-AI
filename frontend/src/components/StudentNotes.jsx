
import { useEffect, useState } from "react";
import {
  BookOpen,
  FileText,
  Loader2,
  RefreshCw,
  Download,
  AlertCircle,
} from "lucide-react";
import api from "../api";

function getList(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  return [];
}

function getSafeFilename(filename) {
  return (filename || "learning-material.pdf")
    .split(/[\\/]/)
    .pop()
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, "_");
}

export default function StudentNotes() {
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [downloading, setDownloading] = useState({});
  const [downloadErrors, setDownloadErrors] = useState({});

  async function loadNotes() {
    setLoading(true);
    setError("");

    try {
      const response = await api.get("/notes/");
      setNotes(getList(response.data));
    } catch (err) {
      setError(
        err?.response?.data?.detail ||
          "Unable to load your classroom notes. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadNotes();
  }, []);

  async function downloadAttachment(note) {
    if (!note.attachment_url || downloading[note.id]) return;

    setDownloading((previous) => ({
      ...previous,
      [note.id]: true,
    }));

    setDownloadErrors((previous) => ({
      ...previous,
      [note.id]: "",
    }));

    let objectUrl;

    try {
      // Axios attaches the student's authentication token.
      const response = await api.get(note.attachment_url, {
        responseType: "blob",
      });

      const contentType =
        response.headers?.["content-type"] ||
        response.data?.type ||
        "";

      if (
        contentType.includes("text/html") ||
        contentType.includes("application/json")
      ) {
        throw new Error(
          "The server did not return the PDF file. Please check the media URL."
        );
      }

      const blob = new Blob([response.data], {
        type: contentType || "application/octet-stream",
      });

      objectUrl = window.URL.createObjectURL(blob);

      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = getSafeFilename(note.attachment_name);
      document.body.appendChild(link);
      link.click();
      link.remove();

      window.setTimeout(() => {
        window.URL.revokeObjectURL(objectUrl);
      }, 1000);
    } catch (err) {
      console.error("Attachment download failed:", err);

      setDownloadErrors((previous) => ({
        ...previous,
        [note.id]:
          err?.response?.status === 404
            ? "File not found on the server. The attachment URL or media configuration needs fixing."
            : err?.response?.status === 401 ||
                err?.response?.status === 403
              ? "You are not authorized to download this file. Please sign in again."
              : err?.message ||
                "Unable to download this file. Please try again.",
      }));

      if (objectUrl) {
        window.URL.revokeObjectURL(objectUrl);
      }
    } finally {
      setDownloading((previous) => ({
        ...previous,
        [note.id]: false,
      }));
    }
  }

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
              Notes and learning materials shared by your teachers.
            </p>
          </div>
        </div>

        <button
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
          <div className="sp-mute flex justify-center gap-2 py-12">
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
              Your teachers' published materials will appear here.
            </p>
          </div>
        ) : (
          notes.map((note) => (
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
                    {note.teacher_name
                      ? ` · ${note.teacher_name}`
                      : ""}
                  </p>

                  {note.content && (
                    <div className="mt-4 whitespace-pre-wrap text-sm leading-7">
                      {note.content}
                    </div>
                  )}

                  {note.attachment_url && (
                    <div className="mt-4">
                      <button
                        type="button"
                        onClick={() => downloadAttachment(note)}
                        disabled={!!downloading[note.id]}
                        className="sp-btn inline-flex items-center gap-2 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {downloading[note.id] ? (
                          <Loader2
                            size={16}
                            className="animate-spin"
                          />
                        ) : (
                          <Download size={16} />
                        )}

                        {downloading[note.id]
                          ? "Downloading..."
                          : `Download ${note.attachment_name || "file"}`}
                      </button>

                      {downloadErrors[note.id] && (
                        <p
                          className="mt-2 flex items-start gap-2 text-xs"
                          style={{ color: "var(--tone-bad-fg)" }}
                        >
                          <AlertCircle
                            size={15}
                            className="mt-0.5 shrink-0"
                          />
                          {downloadErrors[note.id]}
                        </p>
                      )}
                    </div>
                  )}

                  <p className="sp-mute mt-3 text-xs">
                    {note.published_at
                      ? `Shared ${new Date(
                          note.published_at
                        ).toLocaleDateString()}`
                      : "Shared by your teacher"}
                  </p>
                </div>
              </div>
            </article>
          ))
        )}
      </div>
    </section>
  );
}
