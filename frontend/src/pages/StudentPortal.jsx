import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  BarChart3,
  Bell,
  BookOpenCheck,
  Bot,
  CheckCircle2,
  ClipboardList,
  Clock3,
  FileText,
  Flame,
  GraduationCap,
  Loader2,
  RefreshCw,
  Send,
  Sparkles,
  Target,
  Wallet,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import api, { DATA_CHANGED_EVENT } from "../api";

const SCHOOL_NAME = "ADELAIDE GROUP OF SCHOOLS";
const SCHOOL_DISPLAY = "Adelaide Group of Schools";

/* =======================================================
   DESIGN TOKENS
   Colours, fonts and light/dark mode come from ThemeContext
   (CSS variables on :root). Nothing here is hard-coded, so
   whatever option a person picks is applied automatically.
   --p primary, --a accent, --r alert (used sparingly).
======================================================= */

const TONES = {
  good: { bg: "var(--tone-good-bg)", fg: "var(--tone-good-fg)" },
  info: { bg: "var(--p-soft)", fg: "var(--p-ink)" },
  warn: { bg: "var(--tone-warn-bg)", fg: "var(--tone-warn-fg)" },
  bad: { bg: "var(--tone-bad-bg)", fg: "var(--tone-bad-fg)" },
  mute: { bg: "var(--track)", fg: "var(--mute)" },
};

const MASTERY = {
  EE: { label: "Exceeding expectations", tone: TONES.info, bar: "var(--p)" },
  ME: { label: "Meeting expectations", tone: TONES.good, bar: "#6E9B2F" },
  AE: { label: "Approaching expectations", tone: TONES.warn, bar: "#e0a21f" },
  BE: { label: "Below expectations", tone: TONES.bad, bar: "var(--r)" },
};

const LEARNING_AREAS = {
  MATH: { label: "Mathematics", color: "#3b6fe0" },
  ENG: { label: "English", color: "#8a5cf6" },
  KIS: { label: "Kiswahili", color: "#e0457b" },
  SCI: { label: "Science", color: "#12a36b" },
  SST: { label: "Social Studies", color: "#e09a1a" },
  CRE: { label: "CRE", color: "#5560d6" },
  CA: { label: "Creative Arts", color: "#d6409f" },
  AGR: { label: "Agriculture", color: "#79a61f" },
};

const CSS = `
.sp{
  font-family:var(--font-body);
  color:var(--ink); line-height:1.55;
}
.sp h1,.sp h2,.sp h3,.sp .sp-display{
  font-family:var(--font-display);
  letter-spacing:-0.02em; color:var(--ink);
}
.sp-surface{background:var(--surface)}
.sp *:focus-visible{outline:2px solid var(--a-ink);outline-offset:2px}
.sp-card{background:var(--surface);border:1px solid var(--line);border-radius:16px}
.sp-mute{color:var(--mute)}
.sp-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;background:var(--p);color:#fff;
  font-weight:700;font-size:14px;border-radius:12px;padding:10px 18px;transition:filter .15s}
.sp-btn:hover{filter:brightness(.92)}
.sp-btn:disabled{opacity:.5;cursor:not-allowed}
.sp-btn-ghost{background:var(--surface);color:var(--ink);border:1px solid var(--line)}
.sp-btn-ghost:hover{filter:none;border-color:var(--a);color:var(--a-ink)}
.sp-btn-light{background:#fff;color:var(--p)}
.sp-input{width:100%;border:1px solid var(--line);border-radius:12px;padding:11px 14px;font-size:14px;
  background:var(--surface);color:var(--ink);outline:none;transition:border-color .15s,box-shadow .15s}
.sp-input:focus{border-color:var(--a);box-shadow:0 0 0 3px var(--a-soft)}
.sp-chip{display:inline-flex;align-items:center;gap:4px;border-radius:999px;padding:3px 10px;font-size:12px;font-weight:700;white-space:nowrap}
.sp-bar{height:8px;border-radius:999px;background:var(--track);overflow:hidden}
.sp-bar>i{display:block;height:100%;border-radius:inherit;transition:width .5s}
.sp-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 0;border-top:1px solid var(--line)}
.sp-row:first-child{border-top:0}
.sp-tab{padding:7px 14px;border-radius:999px;font-size:13px;font-weight:600;color:var(--mute);border:1px solid transparent}
.sp-tab[aria-pressed="true"]{background:var(--ink);color:var(--surface)}
.sp-tab:not([aria-pressed="true"]):hover{border-color:var(--line);color:var(--ink)}
.sp table{border-collapse:collapse;width:100%}
.sp th{font-size:12px;font-weight:600;color:var(--mute);text-align:left;padding:12px 16px;background:var(--bg)}
.sp td{padding:14px 16px;border-top:1px solid var(--line);font-size:14px}
@media (prefers-reduced-motion:reduce){.sp *{transition:none!important;animation-duration:.01ms!important}}
`;

/* =======================================================
   HELPERS
======================================================= */

function getList(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  return [];
}

function getStudentName(student) {
  if (!student) return "Student";
  return (
    `${student.first_name || ""} ${student.last_name || ""}`.trim() ||
    student.username ||
    "Student"
  );
}

function formatCurrency(value) {
  return `KES ${Number(value || 0).toLocaleString("en-KE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(value) {
  if (!value) return "Not available";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatDateTime(value) {
  if (!value) return "No deadline";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function getAccount(ledger) {
  return ledger?.account || ledger || {};
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function getAssignmentState(assignment) {
  if (assignment.my_submission?.status === "GRADED") return "graded";
  if (assignment.my_submission) return "submitted";
  return "todo";
}

/* =======================================================
   RECEIPT
======================================================= */

function printFeeReceipt(payment, student, account) {
  if (payment.status !== "CONFIRMED") {
    window.alert(
      "A receipt is only available after M-Pesa confirms the payment."
    );
    return;
  }

  const receiptNumber =
    payment.mpesa_receipt_number ||
    payment.transaction_id ||
    `PAY-${payment.id}`;

  const printWindow = window.open("", "_blank", "width=850,height=700");

  if (!printWindow) {
    window.alert("Please allow pop-ups to print your receipt.");
    return;
  }

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8" />
        <title>Fee Receipt - ${escapeHtml(receiptNumber)}</title>
        <link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@700&family=Figtree:wght@400;600;700&display=swap" rel="stylesheet" />
        <style>
          body { margin:0; padding:35px; font-family:'Figtree',Arial,sans-serif; color:#17382E; background:#F5F7F3; }
          .receipt { max-width:700px; margin:auto; padding:35px; background:#fff; border:1px solid #E4E8E2; border-radius:16px; }
          h1,h2 { font-family:'Bricolage Grotesque','Figtree',sans-serif; }
          h1 { color:#0B5D43; font-size:24px; margin:0; }
          .muted { color:#667A71; font-size:13px; }
          .amount { margin:24px 0; padding:22px; background:#EAF3EE; color:#0B5D43; font-size:30px; font-weight:700; border-radius:12px; }
          table { width:100%; border-collapse:collapse; }
          td { padding:13px 0; border-bottom:1px solid #EEF1EC; }
          td:first-child { color:#667A71; }
          td:last-child { text-align:right; font-weight:700; }
          button { margin:25px 8px 0 0; padding:12px 20px; border:0; border-radius:10px; background:#0B5D43; color:#fff; cursor:pointer; font-weight:700; }
          @media print { body { padding:0; background:#fff; } .receipt { border:0; } button { display:none; } }
        </style>
      </head>
      <body>
        <main class="receipt">
          <h1>${escapeHtml(SCHOOL_NAME)}</h1>
          <p class="muted">Powered by DARASA-AI. Official fee payment receipt.</p>
          <hr />
          <h2>Payment receipt</h2>
          <p class="muted">Receipt number: ${escapeHtml(receiptNumber)}</p>
          <div class="amount">${escapeHtml(formatCurrency(payment.amount))}</div>
          <h3>Student details</h3>
          <table>
            <tr><td>Student</td><td>${escapeHtml(getStudentName(student))}</td></tr>
            <tr><td>Admission number</td><td>${escapeHtml(student.admission_number)}</td></tr>
            <tr><td>Grade</td><td>${escapeHtml(student.grade)}</td></tr>
          </table>
          <h3>Payment details</h3>
          <table>
            <tr><td>Payment date</td><td>${escapeHtml(formatDate(payment.paid_at))}</td></tr>
            <tr><td>Payment method</td><td>M-Pesa</td></tr>
            <tr><td>M-Pesa receipt</td><td>${escapeHtml(receiptNumber)}</td></tr>
            <tr><td>Amount paid</td><td>${escapeHtml(formatCurrency(payment.amount))}</td></tr>
            <tr><td>Total allocated</td><td>${escapeHtml(formatCurrency(account.total_allocated))}</td></tr>
            <tr><td>Total paid to date</td><td>${escapeHtml(formatCurrency(account.total_paid))}</td></tr>
            <tr><td>Remaining balance</td><td>${escapeHtml(formatCurrency(account.outstanding_balance))}</td></tr>
            <tr><td>Status</td><td>Confirmed</td></tr>
          </table>
          <p class="muted" style="margin-top:30px;text-align:center">
            Thank you. This receipt reflects a confirmed payment recorded in DARASA-AI.
          </p>
          <button onclick="window.print()">Print or save as PDF</button>
          <button onclick="window.close()" style="background:#17382E">Close</button>
        </main>
      </body>
    </html>
  `;

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
}

/* =======================================================
   SHARED PIECES
======================================================= */

function Shell({ children, className = "" }) {
  return (
    <div className={`sp ${className}`}>
      <style>{CSS}</style>
      {children}
    </div>
  );
}

function Chip({ tone = TONES.mute, children }) {
  return (
    <span className="sp-chip" style={{ background: tone.bg, color: tone.fg }}>
      {children}
    </span>
  );
}

function IconBadge({ icon: Icon, tone = "a", size = 40 }) {
  const style =
    tone === "r"
      ? { background: "var(--r-soft)", color: "var(--r)" }
      : tone === "p"
        ? { background: "var(--p-soft)", color: "var(--p-ink)" }
        : { background: "var(--a-soft)", color: "var(--a-ink)" };
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-xl"
      style={{ ...style, width: size, height: size }}
    >
      <Icon size={size * 0.48} />
    </span>
  );
}

function PageHeader({ title, description, action }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
        <p className="sp-mute mt-1 max-w-xl text-sm">{description}</p>
      </div>
      {action}
    </div>
  );
}

function CardHeader({ title, description, icon: Icon, action }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div className="flex items-center gap-3">
        {Icon && <IconBadge icon={Icon} size={36} />}
        <div>
          <h2 className="text-base font-bold">{title}</h2>
          {description && (
            <p className="sp-mute text-xs">{description}</p>
          )}
        </div>
      </div>
      {action}
    </div>
  );
}

function ProgressBar({ value, color = "var(--a)" }) {
  return (
    <div className="sp-bar" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <i style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color }} />
    </div>
  );
}

function EmptyState({ title, description }) {
  return (
    <div className="sp-card px-6 py-12 text-center">
      <BookOpenCheck size={28} className="mx-auto" style={{ color: "var(--a-ink)" }} />
      <h3 className="mt-3 font-bold">{title}</h3>
      <p className="sp-mute mt-1 text-sm">{description}</p>
    </div>
  );
}

function InlineEmpty({ children }) {
  return (
    <p className="sp-mute rounded-xl px-4 py-6 text-center text-sm" style={{ background: "var(--bg)" }}>
      {children}
    </p>
  );
}

function Notice({ tone, children }) {
  return (
    <div
      className="mt-4 rounded-xl px-4 py-3 text-sm font-medium"
      style={{ background: tone.bg, color: tone.fg }}
    >
      {children}
    </div>
  );
}

function ErrorState({ message, onRetry }) {
  return (
    <div className="sp-card px-6 py-10 text-center">
      <AlertCircle size={26} className="mx-auto" style={{ color: "var(--r)" }} />
      <h3 className="mt-3 font-bold">We couldn't load your workspace</h3>
      <p className="sp-mute mt-1 text-sm">{message}</p>
      <button onClick={onRetry} className="sp-btn mt-5">
        Try again
      </button>
    </div>
  );
}

function ClassroomWaitingState({ student, onRefresh, refreshing }) {
  return (
    <div className="flex min-h-[65vh] items-center justify-center px-4">
      <div className="sp-card w-full max-w-lg p-8 text-center">
        <IconBadge icon={GraduationCap} tone="p" size={56} />
        <p className="sp-mute mt-5 text-sm font-semibold">{SCHOOL_DISPLAY}</p>
        <h1 className="mt-1 text-3xl font-bold">
          Welcome, {student?.first_name || "Student"}
        </h1>
        <h2 className="mt-5 text-lg font-semibold">Waiting for classroom approval</h2>
        <p className="sp-mute mx-auto mt-2 max-w-md text-sm">
          Your teacher needs to approve your classroom request. Your learning
          workspace opens as soon as they do.
        </p>

        <dl
          className="mt-6 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 rounded-xl p-4 text-left text-sm"
          style={{ background: "var(--bg)" }}
        >
          <dt className="sp-mute">Name</dt>
          <dd className="font-semibold">{getStudentName(student)}</dd>
          <dt className="sp-mute">Admission</dt>
          <dd className="font-semibold">{student?.admission_number || "Not available"}</dd>
          <dt className="sp-mute">Grade</dt>
          <dd className="font-semibold">{student?.grade || "Not assigned"}</dd>
        </dl>

        <button onClick={onRefresh} disabled={refreshing} className="sp-btn mt-6">
          {refreshing ? "Checking..." : "Check approval status"}
        </button>
      </div>
    </div>
  );
}

/* Placeholder shown while a section's data is still arriving.
   The sidebar and header are already on screen, so this feels instant. */
function SectionSkeleton() {
  const block = { background: "var(--track)" };
  return (
    <div className="animate-pulse space-y-5" aria-busy="true" aria-label="Loading">
      <div>
        <div className="h-8 w-56 rounded-lg" style={block} />
        <div className="mt-3 h-4 w-80 max-w-full rounded-lg" style={block} />
      </div>
      <div className="sp-card h-40" />
      <div className="grid gap-5 md:grid-cols-2">
        <div className="sp-card h-48" />
        <div className="sp-card h-48" />
      </div>
    </div>
  );
}

/* =======================================================
   LEARNING STREAK
======================================================= */

function StudentLearningStreak({ streak }) {
  const currentStreak = Number(streak?.current_streak || 0);
  const longestStreak = Number(streak?.longest_streak || 0);
  const todayActive = Boolean(streak?.today_active);

  const level = Math.floor(currentStreak / 7) + 1;
  const progress = ((currentStreak % 7) / 7) * 100;
  const daysToNext = 7 - (currentStreak % 7);

  const activeDates = useMemo(
    () =>
      new Set(
        (streak?.active_dates || []).map((date) =>
          typeof date === "string" ? date.slice(0, 10) : ""
        )
      ),
    [streak?.active_dates]
  );

  const weekDays = useMemo(() => {
    const today = new Date();
    const mondayOffset = (today.getDay() + 6) % 7;
    const monday = new Date(today);
    monday.setDate(today.getDate() - mondayOffset);

    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(monday);
      date.setDate(monday.getDate() + index);
      const key = [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0"),
      ].join("-");

      return {
        key,
        label: ["M", "T", "W", "T", "F", "S", "S"][index],
        active: activeDates.has(key),
        isToday: date.toDateString() === today.toDateString(),
      };
    });
  }, [activeDates]);

  return (
    <div className="sp-card flex h-full flex-col p-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <IconBadge icon={Flame} tone="r" size={40} />
          <div>
            <h2 className="text-base font-bold">Learning streak</h2>
            <p className="sp-mute text-xs">
              {todayActive ? "You've learned today" : "Learn today to keep it going"}
            </p>
          </div>
        </div>
        <div className="text-right">
          <p className="sp-display text-4xl font-extrabold leading-none" style={{ color: "var(--r)" }}>
            {currentStreak}
          </p>
          <p className="sp-mute mt-1 text-xs">{currentStreak === 1 ? "day" : "days"}</p>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-7 gap-1.5">
        {weekDays.map((day, index) => (
          <div key={`${day.key}-${index}`} className="flex flex-col items-center gap-1.5" title={day.key}>
            <span className="sp-mute text-xs font-semibold">{day.label}</span>
            <span
              className="flex h-8 w-8 items-center justify-center rounded-full"
              style={{
                background: day.active ? "var(--p)" : "var(--bg)",
                color: "#fff",
                border: day.isToday && !day.active ? "2px solid var(--r)" : "2px solid transparent",
              }}
            >
              {day.active && <CheckCircle2 size={16} />}
            </span>
          </div>
        ))}
      </div>

      <div className="mt-auto pt-5">
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="font-semibold">Level {level}</span>
          <span className="sp-mute">
            {daysToNext} {daysToNext === 1 ? "day" : "days"} to level {level + 1}
          </span>
        </div>
        <ProgressBar value={progress} color="var(--p)" />
        <p className="sp-mute mt-2 text-xs">Longest streak: {longestStreak} days</p>
      </div>
    </div>
  );
}

/* =======================================================
   AI LEARNING ASSISTANT
======================================================= */

function StudentAIAssistant({ competencies, recommendations }) {
  const [message, setMessage] = useState("");
  const [response, setResponse] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleAsk(event) {
    event.preventDefault();
    if (!message.trim() || loading) return;

    setLoading(true);
    setError("");

    try {
      const result = await api.post("/ai/role-assistant/", {
        message: message.trim(),
      });
      setResponse(result.data);
      setMessage("");
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "The assistant could not process your question."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="sp-card p-5 sm:p-6">
      <CardHeader
        icon={Bot}
        title="Ask DARASA-AI"
        description="Your study helper. Ask about any topic or what to practise next."
        action={
          <Chip tone={TONES.info}>
            <Sparkles size={12} /> AI support
          </Chip>
        }
      />

      <div className="flex flex-wrap gap-2">
        {["What should I study today?", "How can I improve?", "Explain a difficult topic."].map(
          (question) => (
            <button
              key={question}
              type="button"
              onClick={() => setMessage(question)}
              className="sp-btn sp-btn-ghost"
              style={{ padding: "7px 14px", fontSize: 13, fontWeight: 600 }}
            >
              {question}
            </button>
          )
        )}
      </div>

      {error && <Notice tone={TONES.bad}>{error}</Notice>}

      {response && (
        <div className="mt-4 rounded-xl p-4" style={{ background: "var(--a-soft)" }}>
          <p className="text-sm font-bold" style={{ color: "var(--a-ink)" }}>
            DARASA-AI says
          </p>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-7">
            {response.response || response.message || "Your response is ready."}
          </p>
        </div>
      )}

      <form onSubmit={handleAsk} className="mt-4 flex flex-col gap-3 sm:flex-row">
        <input
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          placeholder="Type your question..."
          aria-label="Ask a question about your learning"
          className="sp-input min-w-0 flex-1"
        />
        <button disabled={loading || !message.trim()} className="sp-btn">
          {loading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
          Ask
        </button>
      </form>

      <p className="sp-mute mt-3 text-xs">
        Using {competencies.length} assessment records and {recommendations.length} recommendations
      </p>
    </section>
  );
}

/* =======================================================
   ASSIGNMENTS
======================================================= */

const STATE_CHIP = {
  todo: { tone: TONES.warn, label: "To do" },
  submitted: { tone: TONES.good, label: "Submitted" },
  graded: { tone: TONES.info, label: "Graded" },
};

function StudentAssignments({ assignments, onRefresh }) {
  const [selectedAssignment, setSelectedAssignment] = useState(null);
  const [answers, setAnswers] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [filter, setFilter] = useState("all");

  const openAssignment = (assignment) => {
    setSelectedAssignment(assignment);
    setAnswers({});
    setError("");
    setSuccess("");
  };

  const closeAssignment = () => {
    setSelectedAssignment(null);
    setAnswers({});
    setError("");
    setSuccess("");
  };

  async function submitAssignment(event) {
    event.preventDefault();
    if (!selectedAssignment || submitting) return;

    const questions = Array.isArray(selectedAssignment.questions)
      ? selectedAssignment.questions
      : [];

    const unanswered = questions.filter((question, index) => {
      const key = String(question.id ?? index);
      return !String(answers[key] || "").trim();
    });

    if (unanswered.length > 0) {
      setError(
        `Please answer all questions. ${unanswered.length} question(s) remain unanswered.`
      );
      return;
    }

    if (!questions.length) {
      setError("This assignment has no questions yet.");
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      await api.post(`/assignments/${selectedAssignment.id}/submit/`, { answers });
      setSuccess("Your assignment has been submitted successfully.");
      await onRefresh();
      setSelectedAssignment(null);
      setAnswers({});
    } catch (err) {
      const data = err.response?.data;
      setError(
        data?.detail ||
          data?.answers ||
          "We could not submit your assignment. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  /* ---------- DETAIL VIEW ---------- */
  if (selectedAssignment) {
    const assignment = selectedAssignment;
    const submission = assignment.my_submission;
    const state = getAssignmentState(assignment);
    const questions = Array.isArray(assignment.questions) ? assignment.questions : [];

    return (
      <div>
        <button onClick={closeAssignment} className="sp-btn sp-btn-ghost mb-5">
          <ArrowLeft size={16} /> All assignments
        </button>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="sp-card min-w-0 p-5 sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold" style={{ color: "var(--a-ink)" }}>
                  {assignment.classroom_name || "Your classroom"}
                </p>
                <h1 className="mt-1 text-2xl font-bold sm:text-3xl">{assignment.title}</h1>
                <p className="sp-mute mt-1 text-sm">
                  Set by {assignment.teacher_name || "your teacher"}
                </p>
              </div>
              <Chip tone={STATE_CHIP[state].tone}>{STATE_CHIP[state].label}</Chip>
            </div>

            {assignment.instructions && (
              <div className="mt-5 rounded-xl p-4" style={{ background: "var(--bg)" }}>
                <h3 className="text-sm font-bold">Instructions</h3>
                <p className="sp-mute mt-1 whitespace-pre-wrap text-sm leading-7">
                  {assignment.instructions}
                </p>
              </div>
            )}

            {error && <Notice tone={TONES.bad}>{String(error)}</Notice>}
            {success && <Notice tone={TONES.good}>{success}</Notice>}

            {submission ? (
              <div className="mt-6 space-y-5">
                <div className="rounded-2xl p-5" style={{ background: "var(--a-soft)" }}>
                  <div className="flex items-center gap-2" style={{ color: "var(--a-ink)" }}>
                    <CheckCircle2 size={20} />
                    <h3 className="font-bold">Your work is in</h3>
                  </div>
                  <p className="sp-mute mt-1 text-sm">
                    Submitted on {formatDateTime(submission.submitted_at)}.
                  </p>

                  {submission.status === "GRADED" ? (
                    <div className="mt-4 rounded-xl sp-surface p-4">
                      <p className="sp-mute text-xs font-semibold">Your result</p>
                      <p className="sp-display mt-1 text-4xl font-extrabold" style={{ color: "var(--p-ink)" }}>
                        {submission.marks_awarded}
                        <span className="sp-mute text-xl font-semibold"> / {assignment.total_marks}</span>
                      </p>
                      <p className="mt-3 text-sm font-semibold">Teacher feedback</p>
                      <p className="sp-mute mt-1 whitespace-pre-wrap text-sm leading-6">
                        {submission.feedback || "Your teacher has not added feedback."}
                      </p>
                    </div>
                  ) : (
                    <p className="mt-3 text-sm font-semibold" style={{ color: TONES.warn.fg }}>
                      Your teacher hasn't graded this yet.
                    </p>
                  )}
                </div>

                <h3 className="text-lg font-bold">Your answers</h3>
                {questions.map((question, index) => {
                  const key = String(question.id ?? index);
                  return (
                    <div key={key} className="rounded-xl border p-4" style={{ borderColor: "var(--line)" }}>
                      <p className="font-semibold">
                        {index + 1}. {question.question}
                      </p>
                      <p className="sp-mute mt-2 whitespace-pre-wrap text-sm leading-6">
                        {submission.answers?.[key] || "No answer recorded."}
                      </p>
                    </div>
                  );
                })}
              </div>
            ) : (
              <form onSubmit={submitAssignment} className="mt-6">
                {!questions.length ? (
                  <EmptyState
                    title="No questions yet"
                    description="Your teacher hasn't added questions to this assignment."
                  />
                ) : (
                  <div className="space-y-5">
                    {questions.map((question, index) => {
                      const key = String(question.id ?? index);
                      return (
                        <div key={key} className="rounded-2xl border p-4 sm:p-5" style={{ borderColor: "var(--line)" }}>
                          <div className="flex flex-wrap justify-between gap-2">
                            <p className="font-semibold leading-6">
                              {index + 1}. {question.question}
                            </p>
                            <Chip tone={TONES.mute}>{question.marks || 0} marks</Chip>
                          </div>
                          <textarea
                            rows={4}
                            value={answers[key] || ""}
                            onChange={(event) =>
                              setAnswers((current) => ({ ...current, [key]: event.target.value }))
                            }
                            placeholder="Write your answer here..."
                            aria-label={`Answer to question ${index + 1}`}
                            className="sp-input mt-4 leading-6"
                          />
                        </div>
                      );
                    })}

                    <div className="flex flex-col justify-between gap-3 border-t pt-5 sm:flex-row sm:items-center" style={{ borderColor: "var(--line)" }}>
                      <p className="sp-mute text-sm">Check your answers before you submit.</p>
                      <button type="submit" disabled={submitting} className="sp-btn">
                        {submitting ? <Loader2 size={17} className="animate-spin" /> : <Send size={17} />}
                        {submitting ? "Submitting..." : "Submit assignment"}
                      </button>
                    </div>
                  </div>
                )}
              </form>
            )}
          </div>

          <aside className="sp-card h-fit p-5">
            <h2 className="text-base font-bold">Details</h2>
            <dl className="mt-4 space-y-4 text-sm">
              <div>
                <dt className="sp-mute">Total marks</dt>
                <dd className="sp-display text-2xl font-bold">{assignment.total_marks}</dd>
              </div>
              <div>
                <dt className="sp-mute">Due</dt>
                <dd className="font-semibold">{formatDateTime(assignment.due_date)}</dd>
              </div>
              <div>
                <dt className="sp-mute">Questions</dt>
                <dd className="font-semibold">{questions.length}</dd>
              </div>
            </dl>
          </aside>
        </div>
      </div>
    );
  }

  /* ---------- LIST VIEW ---------- */
  const counts = {
    all: assignments.length,
    todo: assignments.filter((a) => getAssignmentState(a) === "todo").length,
    submitted: assignments.filter((a) => getAssignmentState(a) === "submitted").length,
    graded: assignments.filter((a) => getAssignmentState(a) === "graded").length,
  };

  const visible =
    filter === "all"
      ? assignments
      : assignments.filter((a) => getAssignmentState(a) === filter);

  return (
    <div>
      <PageHeader
        title="Assignments"
        description="Answer your teacher's questions, then come back for your marks and feedback."
        action={
          <button onClick={onRefresh} className="sp-btn sp-btn-ghost">
            <RefreshCw size={15} /> Refresh
          </button>
        }
      />

      <div className="mb-5 flex flex-wrap gap-2">
        {[
          ["all", "All"],
          ["todo", "To do"],
          ["submitted", "Submitted"],
          ["graded", "Graded"],
        ].map(([key, label]) => (
          <button
            key={key}
            className="sp-tab"
            aria-pressed={filter === key}
            onClick={() => setFilter(key)}
          >
            {label} ({counts[key]})
          </button>
        ))}
      </div>

      {!visible.length ? (
        <EmptyState
          title={assignments.length ? "Nothing in this view" : "No assignments yet"}
          description={
            assignments.length
              ? "Try another tab to see the rest of your work."
              : "Your teacher hasn't published any assignments for your classroom."
          }
        />
      ) : (
        <div className="sp-card px-5">
          {visible.map((assignment) => {
            const state = getAssignmentState(assignment);
            const submission = assignment.my_submission;

            return (
              <button
                key={assignment.id}
                onClick={() => openAssignment(assignment)}
                className="sp-row w-full text-left"
              >
                <div className="flex min-w-0 items-center gap-4">
                  <IconBadge icon={FileText} tone={state === "todo" ? "r" : "a"} />
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{assignment.title}</p>
                    <p className="sp-mute truncate text-xs">
                      {assignment.classroom_name || "Your classroom"} with{" "}
                      {assignment.teacher_name || "your teacher"}
                    </p>
                    <p className="sp-mute mt-0.5 text-xs">
                      {assignment.questions?.length || 0} questions, {assignment.total_marks} marks, due{" "}
                      {formatDateTime(assignment.due_date)}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-4">
                  {state === "graded" && (
                    <span className="sp-display hidden text-lg font-bold sm:block" style={{ color: "var(--p-ink)" }}>
                      {submission.marks_awarded}/{assignment.total_marks}
                    </span>
                  )}
                  <Chip tone={STATE_CHIP[state].tone}>{STATE_CHIP[state].label}</Chip>
                  <ArrowRight size={16} className="sp-mute" />
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* =======================================================
   SCHOOL FEES
======================================================= */

function StudentFees({ ledger, payments, student, onRefresh }) {
  const [phoneNumber, setPhoneNumber] = useState("");
  const [amount, setAmount] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const account = getAccount(ledger);
  const totalAllocated = Number(account.total_allocated || 0);
  const totalPaid = Number(account.total_paid || 0);
  const outstanding = Number(account.outstanding_balance ?? account.balance ?? 0);
  const paidPercent = totalAllocated ? (totalPaid / totalAllocated) * 100 : 0;

  async function initiatePayment(event) {
    event.preventDefault();
    setError("");
    setSuccess("");

    const numericAmount = Number(amount);

    if (!phoneNumber.trim()) {
      setError("Enter the M-Pesa phone number.");
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError("Enter a valid payment amount.");
      return;
    }
    if (numericAmount > outstanding) {
      setError("The payment amount cannot exceed your outstanding balance.");
      return;
    }

    setSubmitting(true);

    try {
      await api.post("/fee-payments/", {
        student: student.id,
        amount: numericAmount.toFixed(2),
        phone_number: phoneNumber.trim(),
      });

      setSuccess(
        "Payment request sent. Check your phone and enter your M-Pesa PIN."
      );
      setAmount("");
      await onRefresh();
    } catch (err) {
      const data = err.response?.data;
      setError(
        data?.detail ||
          data?.mpesa?.[0] ||
          data?.payment_error?.[0] ||
          data?.student?.[0] ||
          data?.amount?.[0] ||
          "Unable to start the payment. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="School fees"
        description="See what has been charged, what you've paid and what is left."
      />

      <section className="sp-card p-5 sm:p-6">
        <div className="grid gap-5 sm:grid-cols-3 sm:divide-x" style={{ borderColor: "var(--line)" }}>
          <div>
            <p className="sp-mute text-sm">Outstanding balance</p>
            <p className="sp-display mt-1 text-3xl font-extrabold" style={{ color: outstanding > 0 ? "var(--r)" : "var(--p-ink)" }}>
              {formatCurrency(outstanding)}
            </p>
          </div>
          <div className="sm:pl-6">
            <p className="sp-mute text-sm">Paid so far</p>
            <p className="sp-display mt-1 text-2xl font-bold">{formatCurrency(totalPaid)}</p>
            <p className="sp-mute text-xs">Confirmed payments only</p>
          </div>
          <div className="sm:pl-6">
            <p className="sp-mute text-sm">Total charged</p>
            <p className="sp-display mt-1 text-2xl font-bold">{formatCurrency(totalAllocated)}</p>
            <p className="sp-mute text-xs">Fees on your account</p>
          </div>
        </div>
        <div className="mt-5">
          <ProgressBar value={paidPercent} color="var(--a)" />
          <p className="sp-mute mt-2 text-xs">{Math.round(paidPercent)}% paid</p>
        </div>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
        <section className="sp-card h-fit p-5">
          <CardHeader icon={Wallet} title="Pay with M-Pesa" description="We'll send a prompt to your phone." />

          {error && <Notice tone={TONES.bad}>{error}</Notice>}
          {success && <Notice tone={TONES.good}>{success}</Notice>}

          <form onSubmit={initiatePayment} className="mt-4 space-y-4">
            <label className="block text-sm font-semibold">
              M-Pesa phone number
              <input
                value={phoneNumber}
                onChange={(event) => setPhoneNumber(event.target.value)}
                placeholder="07XXXXXXXX"
                className="sp-input mt-2"
              />
            </label>

            <label className="block text-sm font-semibold">
              Amount (KES)
              <input
                type="number"
                min="1"
                max={outstanding}
                step="0.01"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                placeholder="Enter amount"
                className="sp-input mt-2"
              />
            </label>

            <button type="submit" disabled={submitting || outstanding <= 0} className="sp-btn w-full">
              {submitting ? <Loader2 size={17} className="animate-spin" /> : <Wallet size={17} />}
              {submitting ? "Sending request..." : "Pay with M-Pesa"}
            </button>
          </form>

          <p className="sp-mute mt-3 text-xs">
            Payments stay pending until M-Pesa confirms them. Pending and failed
            payments don't reduce your balance.
          </p>
        </section>

        <section className="sp-card min-w-0 p-5">
          <CardHeader
            icon={Clock3}
            title="Payment history"
            description="Receipts are available for confirmed payments."
          />

          {!payments.length ? (
            <InlineEmpty>No payments recorded yet.</InlineEmpty>
          ) : (
            <div>
              {payments.map((payment) => {
                const tone =
                  payment.status === "CONFIRMED"
                    ? TONES.good
                    : payment.status === "FAILED"
                      ? TONES.bad
                      : TONES.warn;

                return (
                  <div key={payment.id} className="sp-row flex-wrap">
                    <div className="min-w-0">
                      <p className="break-all text-sm font-semibold">
                        {payment.mpesa_receipt_number ||
                          payment.transaction_id ||
                          `Payment #${payment.id}`}
                      </p>
                      <p className="sp-mute mt-0.5 text-xs">
                        {formatDate(payment.paid_at || payment.updated_at)}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <Chip tone={tone}>
                        {payment.status === "PENDING" ? "Awaiting confirmation" : payment.status === "CONFIRMED" ? "Confirmed" : "Failed"}
                      </Chip>
                      <p className="sp-display font-bold">{formatCurrency(payment.amount)}</p>
                      {payment.status === "CONFIRMED" && (
                        <button
                          onClick={() => printFeeReceipt(payment, student, account)}
                          className="sp-btn sp-btn-ghost"
                          style={{ padding: "7px 12px", fontSize: 13 }}
                        >
                          Receipt
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

/* =======================================================
   MASTERY BAR (shared)
======================================================= */

function MasterySplit({ counts, total }) {
  return (
    <div>
      <div className="flex h-3 overflow-hidden rounded-full" style={{ background: "var(--track)" }}>
        {Object.entries(counts).map(([level, count]) =>
          count ? (
            <i
              key={level}
              title={`${level}: ${count}`}
              style={{
                width: `${(count / total) * 100}%`,
                background: MASTERY[level].bar,
              }}
            />
          ) : null
        )}
      </div>

      <ul className="mt-4 grid gap-2 sm:grid-cols-2">
        {Object.entries(counts).map(([level, count]) => (
          <li key={level} className="flex items-center justify-between gap-2 text-sm">
            <span className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: MASTERY[level].bar }} />
              <span className="font-semibold">{level}</span>
              <span className="sp-mute text-xs">{MASTERY[level].label}</span>
            </span>
            <span className="font-bold">{count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function AreaProgress({ competencies }) {
  const rows = Object.entries(LEARNING_AREAS)
    .map(([code, area]) => {
      const records = competencies.filter((item) => item.learning_area === code);
      if (!records.length) return null;
      const achieved = records.filter((item) => ["EE", "ME"].includes(item.mastery_level)).length;
      return { code, area, progress: Math.round((achieved / records.length) * 100), total: records.length };
    })
    .filter(Boolean);

  if (!rows.length) {
    return <InlineEmpty>Progress shows up once your teacher records assessments.</InlineEmpty>;
  }

  return (
    <div className="space-y-4">
      {rows.map(({ code, area, progress, total }) => (
        <div key={code}>
          <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
            <span className="flex items-center gap-2 font-semibold">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: area.color }} />
              {area.label}
            </span>
            <span className="sp-mute text-xs">
              {total} {total === 1 ? "record" : "records"}
              <b className="ml-2 text-sm" style={{ color: "var(--ink)" }}>{progress}%</b>
            </span>
          </div>
          <ProgressBar value={progress} color={area.color} />
        </div>
      ))}
    </div>
  );
}

function countMastery(competencies) {
  return {
    EE: competencies.filter((item) => item.mastery_level === "EE").length,
    ME: competencies.filter((item) => item.mastery_level === "ME").length,
    AE: competencies.filter((item) => item.mastery_level === "AE").length,
    BE: competencies.filter((item) => item.mastery_level === "BE").length,
  };
}

/* =======================================================
   OVERVIEW DASHBOARD
======================================================= */

function StudentOverview({
  student,
  competencies,
  recommendations,
  ledger,
  payments,
  notifications,
  adaptiveProfile,
  assignments,
  streak,
  onOpenAssignments,
}) {
  const masteryCounts = useMemo(() => countMastery(competencies), [competencies]);

  const total = competencies.length;
  const mastered = masteryCounts.EE + masteryCounts.ME;
  const percentage = total ? Math.round((mastered / total) * 100) : 0;

  const account = getAccount(ledger);
  const outstanding = account.outstanding_balance ?? account.balance ?? 0;
  const submitted = assignments.filter((item) => item.my_submission).length;
  const toDo = assignments.length - submitted;

  const nextDue = useMemo(
    () =>
      assignments
        .filter((item) => !item.my_submission && item.due_date)
        .sort((a, b) => new Date(a.due_date) - new Date(b.due_date))[0],
    [assignments]
  );

  const learningAreaCount = new Set(competencies.map((item) => item.learning_area)).size;
  const firstName = student?.first_name || getStudentName(student).split(" ")[0];

  const stats = [
    { label: "Learning progress", value: `${percentage}%`, note: "EE and ME results" },
    { label: "Learning areas", value: learningAreaCount, note: "With assessments" },
    { label: "Assignments to do", value: toDo, note: `${submitted} submitted` },
    { label: "Fees balance", value: formatCurrency(outstanding), note: "Still to pay" },
  ];

  return (
    <div className="space-y-6">
      {/* HERO + STREAK */}
      <section className="grid items-stretch gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div
          className="relative flex flex-col justify-between overflow-hidden rounded-3xl p-6 text-white sm:p-8"
          style={{ background: "var(--p)", minHeight: 260 }}
        >
          <div
            className="pointer-events-none absolute -right-16 -top-20 h-72 w-72 rounded-full"
            style={{ background: "rgba(255,255,255,.12)" }}
          />
          <div
            className="pointer-events-none absolute -bottom-24 right-28 h-56 w-56 rounded-full"
            style={{ background: "rgba(255,255,255,.08)" }}
          />

          <div className="relative">
            <p className="text-sm font-semibold text-white/85">{SCHOOL_DISPLAY}</p>
            <h1 className="mt-3 max-w-xl text-3xl font-extrabold leading-tight sm:text-4xl" style={{ color: "#fff" }}>
              Hi {firstName}, let's keep learning.
            </h1>
            <p className="mt-3 max-w-lg text-base text-white/90">
              {nextDue
                ? `Next up: "${nextDue.title}", due ${formatDateTime(nextDue.due_date)}.`
                : toDo > 0
                  ? `You have ${toDo} ${toDo === 1 ? "assignment" : "assignments"} to finish.`
                  : "You're all caught up. Review your progress or ask DARASA-AI for practice."}
            </p>
          </div>

          <div className="relative mt-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {student?.grade && (
                <span className="sp-chip" style={{ background: "rgba(255,255,255,.2)" }}>{student.grade}</span>
              )}
              {student?.classroom?.name && (
                <span className="sp-chip" style={{ background: "rgba(255,255,255,.2)" }}>{student.classroom.name}</span>
              )}
              {student?.admission_number && (
                <span className="sp-chip" style={{ background: "rgba(255,255,255,.2)" }}>
                  Adm {student.admission_number}
                </span>
              )}
            </div>
            <button onClick={onOpenAssignments} className="sp-btn sp-btn-light">
              Open assignments <ArrowRight size={16} />
            </button>
          </div>
        </div>

        <StudentLearningStreak streak={streak} />
      </section>

      {/* STAT STRIP */}
      <section className="sp-card grid grid-cols-2 lg:grid-cols-4">
        {stats.map((stat, index) => (
          <div
            key={stat.label}
            className="p-5"
            style={{
              borderLeft: index % 2 === 1 || index > 0 ? "1px solid var(--line)" : "0",
              borderTop: index > 1 ? "1px solid var(--line)" : "0",
            }}
          >
            <p className="sp-mute text-sm">{stat.label}</p>
            <p className="sp-display mt-1 break-words text-2xl font-extrabold">{stat.value}</p>
            <p className="sp-mute text-xs">{stat.note}</p>
          </div>
        ))}
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        {/* MAIN COLUMN */}
        <div className="min-w-0 space-y-6">
          <section className="sp-card p-5 sm:p-6">
            <CardHeader
              icon={ClipboardList}
              title="Your assignments"
              description={
                assignments.length
                  ? `${assignments.length} published, ${submitted} submitted, ${toDo} to do`
                  : "Published assignments will appear here."
              }
              action={
                <button onClick={onOpenAssignments} className="sp-btn sp-btn-ghost" style={{ padding: "7px 14px", fontSize: 13 }}>
                  View all
                </button>
              }
            />

            {assignments.length > 0 ? (
              <div>
                {assignments.slice(0, 4).map((assignment) => {
                  const state = getAssignmentState(assignment);
                  return (
                    <div key={assignment.id} className="sp-row">
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{assignment.title}</p>
                        <p className="sp-mute text-xs">
                          {assignment.total_marks} marks, due {formatDateTime(assignment.due_date)}
                        </p>
                      </div>
                      <Chip tone={STATE_CHIP[state].tone}>{STATE_CHIP[state].label}</Chip>
                    </div>
                  );
                })}
              </div>
            ) : (
              <InlineEmpty>No assignments have been published to your classroom yet.</InlineEmpty>
            )}
          </section>

          <StudentAIAssistant competencies={competencies} recommendations={recommendations} />

          <section className="sp-card p-5 sm:p-6">
            <CardHeader
              icon={BarChart3}
              title="Progress by learning area"
              description="Share of assessments at EE or ME"
            />
            <AreaProgress competencies={competencies} />
          </section>

          <section className="sp-card p-5 sm:p-6">
            <CardHeader icon={Award} title="Recent assessments" description="Your latest competency records" />
            {competencies.length ? (
              <div>
                {competencies.slice(0, 5).map((item) => (
                  <div key={item.id} className="sp-row">
                    <div className="min-w-0">
                      <p className="font-semibold">
                        {LEARNING_AREAS[item.learning_area]?.label || item.learning_area}
                      </p>
                      <p className="sp-mute truncate text-xs">{item.strand || "Competency assessment"}</p>
                    </div>
                    {item.mastery_level ? (
                      <Chip tone={MASTERY[item.mastery_level]?.tone}>{item.mastery_level}</Chip>
                    ) : (
                      <span className="sp-mute">-</span>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <InlineEmpty>No assessments recorded yet.</InlineEmpty>
            )}
          </section>
        </div>

        {/* SIDE COLUMN */}
        <aside className="min-w-0 space-y-6">
          <section className="sp-card p-5">
            <CardHeader icon={Target} title="Competency mastery" description="Your CBC levels" />
            {total ? (
              <MasterySplit counts={masteryCounts} total={total} />
            ) : (
              <InlineEmpty>Levels appear once assessments are recorded.</InlineEmpty>
            )}
          </section>

          <section className="sp-card p-5">
            <CardHeader icon={Sparkles} title="What to practise next" description="Suggestions for you" />
            {recommendations.length ? (
              <ul>
                {recommendations.slice(0, 4).map((item, index) => (
                  <li key={item.id || index} className="sp-row items-start">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">
                        {item.title || item.learning_area || "Learning recommendation"}
                      </p>
                      <p className="sp-mute mt-0.5 text-xs leading-5">
                        {item.description || item.reason || item.message || "Continue practising this learning area."}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <InlineEmpty>No recommendations yet.</InlineEmpty>
            )}
          </section>

          <section className="sp-card p-5">
            <CardHeader icon={Wallet} title="Recent payments" description="Latest fee activity" />
            {payments.length ? (
              <div>
                {payments.slice(0, 4).map((payment) => (
                  <div key={payment.id} className="sp-row">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">
                        {payment.mpesa_receipt_number || payment.transaction_id || `Payment #${payment.id}`}
                      </p>
                      <p className="sp-mute text-xs">{formatDate(payment.paid_at || payment.updated_at)}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="sp-display text-sm font-bold">{formatCurrency(payment.amount)}</p>
                      <p className="sp-mute text-xs">{payment.status}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <InlineEmpty>No fee payments recorded.</InlineEmpty>
            )}
          </section>

          <section className="sp-card p-5">
            <CardHeader icon={Bell} title="School updates" description={`${notifications.length} notifications`} />
            {notifications.length ? (
              <div>
                {notifications.slice(0, 4).map((item) => (
                  <div key={item.id} className="sp-row items-start">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">{item.subject || "School notification"}</p>
                      <p className="sp-mute mt-0.5 line-clamp-2 text-xs leading-5">
                        {item.message || "You have a new notification."}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <InlineEmpty>No notifications.</InlineEmpty>
            )}
          </section>

          <section className="rounded-2xl p-5" style={{ background: "var(--a-soft)" }}>
            <h2 className="text-base font-bold">Adaptive learning profile</h2>
            <p className="sp-mute mt-1 text-xs">Based on your recorded competency history.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <span className="sp-chip sp-surface">
                Intervention records: {adaptiveProfile?.intervention_count || 0}
              </span>
              {adaptiveProfile?.overall_mastery && (
                <span className="sp-chip sp-surface">Overall mastery: {adaptiveProfile.overall_mastery}</span>
              )}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

/* =======================================================
   PROGRESS
======================================================= */

function StudentProgress({ competencies }) {
  const counts = countMastery(competencies);
  const total = competencies.length;
  const percentage = total ? Math.round(((counts.EE + counts.ME) / total) * 100) : 0;

  return (
    <div>
      <PageHeader
        title="My progress"
        description="How your CBC competencies are developing across learning areas."
      />

      <section className="sp-card grid gap-6 p-5 sm:p-6 md:grid-cols-[220px_minmax(0,1fr)]">
        <div>
          <p className="sp-mute text-sm">Overall mastery</p>
          <p className="sp-display text-6xl font-extrabold" style={{ color: "var(--p-ink)" }}>
            {percentage}%
          </p>
          <p className="sp-mute mt-1 text-sm">
            {total} assessments, {counts.AE + counts.BE} need attention
          </p>
        </div>

        <div className="self-center">
          {total ? (
            <MasterySplit counts={counts} total={total} />
          ) : (
            <InlineEmpty>Your results will appear here once assessments are recorded.</InlineEmpty>
          )}
        </div>
      </section>

      <section className="sp-card mt-6 p-5 sm:p-6">
        <CardHeader icon={BarChart3} title="By learning area" description="Share of assessments at EE or ME" />
        <AreaProgress competencies={competencies} />
      </section>
    </div>
  );
}

/* =======================================================
   ASSESSMENTS
======================================================= */


/* =======================================================
   ASSESSMENTS
======================================================= */

function StudentAssessments({ competencies }) {
  return (
    <div>
      <PageHeader
        title="My assessments"
        description="Review your CBC assessment results, teacher feedback and areas to improve."
      />

      {!competencies.length ? (
        <EmptyState
          title="No assessments yet"
          description="Your assessments and teacher feedback will appear here when your teacher records your learning progress."
        />
      ) : (
        <div className="space-y-4">
          {competencies.map((item) => (
            <section
              key={item.id}
              className="sp-card p-5 sm:p-6"
            >
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="inline-block h-2.5 w-2.5 rounded-full"
                      style={{
                        background:
                          LEARNING_AREAS[item.learning_area]?.color ||
                          "#9aa0ae",
                      }}
                    />

                    <h3 className="font-bold">
                      {LEARNING_AREAS[item.learning_area]?.label ||
                        item.learning_area}
                    </h3>
                  </div>

                  <p className="mt-2 font-semibold">
                    {item.strand || "Competency assessment"}
                  </p>

                  {item.sub_strand && (
                    <p className="sp-mute mt-1 text-sm">
                      Sub-strand: {item.sub_strand}
                    </p>
                  )}

                  <p className="sp-mute mt-2 text-xs">
                    Assessed on {formatDate(item.assessed_on)}
                  </p>
                </div>

                {item.mastery_level && (
                  <Chip tone={MASTERY[item.mastery_level]?.tone}>
                    {item.mastery_level}
                  </Chip>
                )}
              </div>

              <div className="mt-5 grid gap-4 md:grid-cols-2">
                <div
                  className="rounded-xl p-4"
                  style={{
                    background:
                      "var(--surface-muted, rgba(128,128,128,0.08))",
                  }}
                >
                  <p className="mb-2 text-sm font-bold">
                    Teacher feedback
                  </p>

                  <p className="sp-mute whitespace-pre-wrap text-sm leading-relaxed">
                    {item.teacher_notes?.trim() ||
                      "Your teacher has not added feedback yet."}
                  </p>
                </div>

                <div
                  className="rounded-xl p-4"
                  style={{
                    background:
                      "var(--surface-muted, rgba(128,128,128,0.08))",
                  }}
                >
                  <p className="mb-2 text-sm font-bold">
                    Areas to improve
                  </p>

                  <p className="sp-mute whitespace-pre-wrap text-sm leading-relaxed">
                    {item.improvement_areas?.trim() ||
                      "No improvement areas have been recorded yet."}
                  </p>
                </div>
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

/* =======================================================
   RECOMMENDATIONS
======================================================= */

/* =======================================================
   ASSESSMENTS
======================================================= */

function StudentAssessments({ competencies }) {
  return (
    <div>
      <PageHeader
        title="My assessments"
        description="Review your CBC assessment results, teacher feedback and areas to improve."
      />

      {!competencies.length ? (
        <EmptyState
          title="No assessments yet"
          description="Your assessments and teacher feedback will appear here when your teacher records your learning progress."
        />
      ) : (
        <div className="space-y-4">
          {competencies.map((item) => (
            <section
              key={item.id}
              className="sp-card p-5 sm:p-6"
            >
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="inline-block h-2.5 w-2.5 rounded-full"
                      style={{
                        background:
                          LEARNING_AREAS[item.learning_area]?.color ||
                          "#9aa0ae",
                      }}
                    />

                    <h3 className="font-bold">
                      {LEARNING_AREAS[item.learning_area]?.label ||
                        item.learning_area}
                    </h3>
                  </div>

                  <p className="mt-2 font-semibold">
                    {item.strand || "Competency assessment"}
                  </p>

                  {item.sub_strand && (
                    <p className="sp-mute mt-1 text-sm">
                      Sub-strand: {item.sub_strand}
                    </p>
                  )}

                  <p className="sp-mute mt-2 text-xs">
                    Assessed on {formatDate(item.assessed_on)}
                  </p>
                </div>

                {item.mastery_level && (
                  <Chip tone={MASTERY[item.mastery_level]?.tone}>
                    {item.mastery_level}
                  </Chip>
                )}
              </div>

              <div className="mt-5 grid gap-4 md:grid-cols-2">
                <div
                  className="rounded-xl p-4"
                  style={{
                    background:
                      "var(--surface-muted, rgba(128,128,128,0.08))",
                  }}
                >
                  <p className="mb-2 text-sm font-bold">
                    Teacher feedback
                  </p>

                  <p className="sp-mute whitespace-pre-wrap text-sm leading-relaxed">
                    {item.teacher_notes?.trim() ||
                      "Your teacher has not added feedback yet."}
                  </p>
                </div>

                <div
                  className="rounded-xl p-4"
                  style={{
                    background:
                      "var(--surface-muted, rgba(128,128,128,0.08))",
                  }}
                >
                  <p className="mb-2 text-sm font-bold">
                    Areas to improve
                  </p>

                  <p className="sp-mute whitespace-pre-wrap text-sm leading-relaxed">
                    {item.improvement_areas?.trim() ||
                      "No improvement areas have been recorded yet."}
                  </p>
                </div>
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

/* =======================================================
   RECOMMENDATIONS
======================================================= */

/* =======================================================
   RECOMMENDATIONS
======================================================= */

function StudentRecommendations({ recommendations }) {
  return (
    <div>
      <PageHeader
        title="Recommendations"
        description="Practice suggestions based on your competency history."
      />

      {!recommendations.length ? (
        <EmptyState
          title="No recommendations yet"
          description="They'll appear as more of your work is assessed."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {recommendations.map((item, index) => (
            <div key={item.id || index} className="sp-card flex gap-4 p-5">
              <IconBadge icon={Sparkles} tone="p" />
              <div className="min-w-0">
                <h3 className="font-bold">
                  {item.title || item.learning_area || "Learning recommendation"}
                </h3>
                <p className="sp-mute mt-1 text-sm leading-6">
                  {item.description || item.reason || item.message || "Continue practising this learning area."}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* =======================================================
   NOTIFICATIONS
======================================================= */

function StudentNotifications({ notifications }) {
  return (
    <div>
      <PageHeader
        title="Notifications"
        description="Updates from your school and teachers."
      />

      {!notifications.length ? (
        <EmptyState
          title="No notifications"
          description="New school and learning updates will appear here."
        />
      ) : (
        <div className="sp-card px-5">
          {notifications.map((item) => (
            <div key={item.id} className="sp-row items-start">
              <div className="flex min-w-0 gap-3">
                <IconBadge icon={Bell} size={36} />
                <div className="min-w-0">
                  <h3 className="font-bold">{item.subject || "School notification"}</h3>
                  <p className="sp-mute mt-1 text-sm leading-6">
                    {item.message || "You have a new notification."}
                  </p>
                </div>
              </div>
              <p className="sp-mute shrink-0 text-xs">
                {formatDate(item.sent_at || item.created_at)}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* =======================================================
   DATA LAYER (React Query)

   Old behaviour: one long chain of requests behind a single
   full-page spinner, repeated on every visit.
   New behaviour: only the student record blocks the page.
   Everything else loads in parallel, is cached, and
   teacher updates are picked up in the background.
======================================================= */

// How often (ms) the student's open page checks for new teacher updates.
const POLL_MS = 20_000;

async function fetchStudent() {
  const { data } = await api.get("/students/me/");

  if (!data?.id) {
    throw new Error("Your student account could not be found.");
  }

  let classroom = data.classroom;

  if (classroom && typeof classroom === "number") {
    classroom = (await api.get(`/classrooms/${classroom}/`)).data;
  }

  return { ...data, classroom: classroom || null };
}

const fetchData = (url) => () => api.get(url).then((response) => response.data);

function useStudentData(student) {
  const id = student?.id;
  const enabled = Boolean(id && student?.classroom);

  // All of these start at the same moment. None waits for another.
  const competencies = useQuery({
    queryKey: ["student", id, "competencies"],
    queryFn: fetchData("/competencies/"),
    select: getList,
    enabled,
  });

  const payments = useQuery({
    queryKey: ["student", id, "payments"],
    queryFn: fetchData("/fee-payments/"),
    select: getList,
    enabled,
  });

  const notifications = useQuery({
    queryKey: ["student", id, "notifications"],
    queryFn: fetchData("/notifications/"),
    select: getList,
    enabled,
    refetchInterval: POLL_MS,
  });

  const assignments = useQuery({
    queryKey: ["student", id, "assignments"],
    queryFn: fetchData("/assignments/"),
    select: getList,
    enabled,
    refetchInterval: POLL_MS,
  });

  const recommendations = useQuery({
    queryKey: ["student", id, "recommendations"],
    queryFn: fetchData(`/students/${id}/recommendations/`),
    select: getList,
    enabled,
  });

  const ledger = useQuery({
    queryKey: ["student", id, "ledger"],
    queryFn: fetchData("/fee-ledger/summary/"),
    enabled,
  });

  const streak = useQuery({
    queryKey: ["student", id, "streak"],
    queryFn: fetchData("/learning-streak/"),
    enabled,
  });

  const adaptive = useQuery({
    queryKey: ["student", id, "adaptive"],
    queryFn: fetchData(`/students/${id}/adaptive-profile/`),
    enabled,
  });

  return {
    competencies,
    payments,
    notifications,
    assignments,
    recommendations,
    ledger,
    streak,
    adaptive,
  };
}

/* =======================================================
   MAIN STUDENT PORTAL
======================================================= */

function StudentPortal({ section = "overview" }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const studentQuery = useQuery({
    queryKey: ["student", "me"],
    queryFn: fetchStudent,
  });

  const student = studentQuery.data;
  const data = useStudentData(student);

  // Refresh after any successful change elsewhere in the app, and on reconnect.
  useEffect(() => {
    let timer = null;

    const scheduleRefresh = () => {
      if (document.visibilityState !== "visible" || !navigator.onLine) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        queryClient.invalidateQueries({ queryKey: ["student"] });
      }, 500);
    };

    window.addEventListener(DATA_CHANGED_EVENT, scheduleRefresh);
    window.addEventListener("online", scheduleRefresh);

    return () => {
      window.removeEventListener(DATA_CHANGED_EVENT, scheduleRefresh);
      window.removeEventListener("online", scheduleRefresh);
      window.clearTimeout(timer);
    };
  }, [queryClient]);

  // Returns a promise, so `await onRefresh()` inside child components still works.
  const reload = () => queryClient.invalidateQueries({ queryKey: ["student"] });

  const competencies = data.competencies.data ?? [];
  const assignments = data.assignments.data ?? [];
  const notifications = data.notifications.data ?? [];
  const recommendations = data.recommendations.data ?? [];
  const payments = data.payments.data ?? [];
  const ledger = data.ledger.data ?? null;

  // Only the student record blocks the page, and only on the very first load.
  if (studentQuery.isPending) {
    return (
      <Shell>
        <SectionSkeleton />
      </Shell>
    );
  }

  if (studentQuery.isError && !student) {
    return (
      <Shell>
        <ErrorState
          message={
            studentQuery.error?.response?.data?.detail ||
            studentQuery.error?.message ||
            "We could not load your workspace."
          }
          onRetry={reload}
        />
      </Shell>
    );
  }

  if (!student.classroom) {
    return (
      <Shell>
        <ClassroomWaitingState
          student={student}
          onRefresh={reload}
          refreshing={studentQuery.isFetching}
        />
      </Shell>
    );
  }

  // True while any of these queries has never returned data yet.
  const waiting = (...queries) => queries.some((query) => query.isPending);

  let content;

  switch (section) {
    case "progress":
      content = waiting(data.competencies) ? (
        <SectionSkeleton />
      ) : (
        <StudentProgress competencies={competencies} />
      );
      break;

    case "assessments":
      content = waiting(data.competencies) ? (
        <SectionSkeleton />
      ) : (
        <StudentAssessments competencies={competencies} />
      );
      break;

    case "assignments":
      content = waiting(data.assignments) ? (
        <SectionSkeleton />
      ) : (
        <StudentAssignments assignments={assignments} onRefresh={reload} />
      );
      break;

    case "recommendations":
      content = waiting(data.recommendations) ? (
        <SectionSkeleton />
      ) : (
        <StudentRecommendations recommendations={recommendations} />
      );
      break;

    case "fees":
      content = waiting(data.ledger, data.payments) ? (
        <SectionSkeleton />
      ) : (
        <StudentFees
          ledger={ledger}
          payments={payments}
          student={student}
          onRefresh={reload}
        />
      );
      break;

    case "notifications":
      content = waiting(data.notifications) ? (
        <SectionSkeleton />
      ) : (
        <StudentNotifications notifications={notifications} />
      );
      break;

    default:
      content = waiting(data.competencies, data.assignments) ? (
        <SectionSkeleton />
      ) : (
        <div className="space-y-5">
          {studentQuery.isError && (
            <Notice tone={TONES.bad}>
              We could not refresh your workspace. Showing the last data we have.
            </Notice>
          )}

          <div className="flex justify-end">
            <button
              onClick={reload}
              className="sp-btn sp-btn-ghost"
              style={{ padding: "7px 14px", fontSize: 13 }}
            >
              <RefreshCw size={14} /> Refresh
            </button>
          </div>

          <StudentOverview
            student={student}
            competencies={competencies}
            recommendations={recommendations}
            ledger={ledger}
            payments={payments}
            notifications={notifications}
            adaptiveProfile={data.adaptive.data ?? null}
            assignments={assignments}
            streak={data.streak.data ?? null}
            onOpenAssignments={() => navigate("/student-portal/assignments")}
          />
        </div>
      );
  }

  return <Shell>{content}</Shell>;
}

export default StudentPortal;