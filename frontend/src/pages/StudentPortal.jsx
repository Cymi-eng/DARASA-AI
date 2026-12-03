import {
  AlertCircle,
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
  Wallet,
  Target,
  Sparkles,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import api, { DATA_CHANGED_EVENT } from "../api";

const SCHOOL_NAME = "ADELAIDE GROUP OF SCHOOLS";

const MASTERY_LABELS = {
  EE: "Exceeding Expectations",
  ME: "Meeting Expectations",
  AE: "Approaching Expectations",
  BE: "Below Expectations",
};

const MASTERY_STYLES = {
  EE: "bg-[#EAF3EE] text-[#0B5D43]",
  ME: "bg-[#EEF5E8] text-[#668B2E]",
  AE: "bg-[#FFF7E4] text-[#9A7600]",
  BE: "bg-[#FFF0EE] text-[#B33A31]",
};

const LEARNING_AREAS = {
  MATH: "Mathematics",
  ENG: "English",
  KIS: "Kiswahili",
  SCI: "Science",
  SST: "Social Studies",
  CRE: "CRE",
  CA: "Creative Arts",
  AGR: "Agriculture",
};

const AREA_STYLES = {
  MATH: "bg-blue-50 text-blue-700",
  ENG: "bg-violet-50 text-violet-700",
  KIS: "bg-rose-50 text-rose-700",
  SCI: "bg-emerald-50 text-emerald-700",
  SST: "bg-amber-50 text-amber-700",
  CRE: "bg-indigo-50 text-indigo-700",
  CA: "bg-pink-50 text-pink-700",
  AGR: "bg-lime-50 text-lime-700",
};

const FONT_STYLE = {
  fontFamily:
    "'Inter', ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
};

function useInterFont() {
  useEffect(() => {
    if (document.querySelector('link[data-darasa-font="inter"]')) return;

    const preconnect1 = document.createElement("link");
    preconnect1.rel = "preconnect";
    preconnect1.href = "https://fonts.googleapis.com";

    const preconnect2 = document.createElement("link");
    preconnect2.rel = "preconnect";
    preconnect2.href = "https://fonts.gstatic.com";
    preconnect2.crossOrigin = "anonymous";

    const fontLink = document.createElement("link");
    fontLink.rel = "stylesheet";
    fontLink.href =
      "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap";
    fontLink.dataset.darasaFont = "inter";

    document.head.appendChild(preconnect1);
    document.head.appendChild(preconnect2);
    document.head.appendChild(fontLink);
  }, []);
}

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
        <style>
          body {
            margin: 0;
            padding: 35px;
            font-family: Arial, sans-serif;
            color: #243b31;
            background: #f3f6f3;
          }
          .receipt {
            max-width: 700px;
            margin: auto;
            padding: 35px;
            background: white;
            border: 1px solid #dfe7e0;
          }
          h1 { color: #0b5d43; font-size: 23px; }
          .muted { color: #78877f; font-size: 13px; }
          .amount {
            margin: 25px 0;
            padding: 22px;
            background: #f2f8f4;
            color: #0b5d43;
            font-size: 30px;
            font-weight: bold;
          }
          table { width: 100%; border-collapse: collapse; }
          td { padding: 13px 0; border-bottom: 1px solid #edf0ed; }
          td:first-child { color: #78877f; }
          td:last-child { text-align: right; font-weight: bold; }
          button {
            margin: 25px 5px 0 0;
            padding: 12px 20px;
            border: 0;
            background: #0b5d43;
            color: white;
            cursor: pointer;
          }
          @media print {
            body { padding: 0; background: white; }
            .receipt { border: 0; }
            button { display: none; }
          }
        </style>
      </head>
      <body>
        <main class="receipt">
          <h1>${escapeHtml(SCHOOL_NAME)}</h1>
          <p class="muted">Powered by DARASA-AI · Official fee payment receipt</p>
          <hr />
          <h2>PAYMENT RECEIPT</h2>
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
            <tr><td>Status</td><td>CONFIRMED</td></tr>
          </table>
          <p class="muted" style="margin-top:30px;text-align:center">
            Thank you. This receipt reflects a confirmed payment recorded in DARASA-AI.
          </p>
          <button onclick="window.print()">Print / Save as PDF</button>
          <button onclick="window.close()">Close</button>
        </main>
      </body>
    </html>
  `;

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
}

function SectionHeader({ title, description }) {
  return (
    <div className="mb-6">
      <h1 className="text-xl font-extrabold tracking-tight text-[#17382E] sm:text-2xl">
        {title}
      </h1>
      <p className="mt-1 text-sm leading-6 text-[#7A8982]">
        {description}
      </p>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, description }) {
  return (
    <div className="rounded-2xl border border-[#E4E8E2] bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#8A9691]">
            {label}
          </p>
          <p className="mt-3 break-words text-2xl font-extrabold tracking-tight text-[#17382E]">
            {value}
          </p>
          <p className="mt-1 text-xs text-[#89958F]">{description}</p>
        </div>

        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF3EE] text-[#0B5D43]">
          <Icon size={19} />
        </div>
      </div>
    </div>
  );
}

function EmptyState({ title, description }) {
  return (
    <div className="rounded-2xl border border-[#E4E8E2] bg-white px-6 py-12 text-center">
      <BookOpenCheck size={28} className="mx-auto text-[#A0AAA5]" />
      <h3 className="mt-3 font-bold text-[#17382E]">{title}</h3>
      <p className="mt-2 text-sm text-[#7A8982]">{description}</p>
    </div>
  );
}

function ErrorState({ message, onRetry }) {
  return (
    <div className="rounded-2xl border border-[#F0D8D5] bg-[#FFF8F7] px-6 py-10 text-center">
      <AlertCircle size={25} className="mx-auto text-[#B33A31]" />
      <h3 className="mt-3 font-bold text-[#7D312C]">
        Unable to load workspace
      </h3>
      <p className="mt-2 text-sm text-[#8D6B67]">{message}</p>
      <button
        onClick={onRetry}
        className="mt-5 rounded-xl bg-[#0B5D43] px-4 py-2.5 text-sm font-bold text-white"
      >
        Try again
      </button>
    </div>
  );
}

function ClassroomWaitingState({ student, onRefresh, refreshing }) {
  return (
    <div className="flex min-h-[65vh] items-center justify-center px-4">
      <div className="w-full max-w-xl rounded-3xl border border-[#E4E8E2] bg-white p-8 text-center shadow-sm">
        <GraduationCap size={34} className="mx-auto text-[#0B5D43]" />

        <p className="mt-5 text-xs font-bold uppercase tracking-widest text-[#0B5D43]">
          {SCHOOL_NAME}
        </p>

        <h1 className="mt-3 text-2xl font-extrabold text-[#17382E]">
          Welcome, {student?.first_name || "Student"}!
        </h1>

        <h2 className="mt-4 font-bold text-[#294A3F]">
          Awaiting classroom approval
        </h2>

        <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-[#7A8982]">
          Your classroom request is awaiting approval from your teacher.
          Your learning workspace will become available once your
          classroom access is approved.
        </p>

        <div className="mt-6 rounded-xl bg-[#F5F8F5] p-4 text-left text-sm text-[#52635B]">
          <p>
            <strong>Name:</strong> {getStudentName(student)}
          </p>
          <p className="mt-2">
            <strong>Admission:</strong>{" "}
            {student?.admission_number || "Not available"}
          </p>
          <p className="mt-2">
            <strong>Grade:</strong> {student?.grade || "Not assigned"}
          </p>
        </div>

        <button
          onClick={onRefresh}
          disabled={refreshing}
          className="mt-6 rounded-xl bg-[#0B5D43] px-5 py-3 text-sm font-bold text-white disabled:opacity-50"
        >
          {refreshing ? "Checking..." : "Check classroom approval"}
        </button>
      </div>
    </div>
  );
}

/* =======================================================
   LEARNING STREAK
   Displayed at the top-right of the welcome section.
   FIX: the card now has its own green background so the
   white text is visible (it was white-on-white before).
======================================================= */

function StudentLearningStreak({ streak }) {
  const currentStreak = Number(streak?.current_streak || 0);
  const longestStreak = Number(streak?.longest_streak || 0);
  const todayActive = Boolean(streak?.today_active);

  const level = Math.floor(currentStreak / 7) + 1;
  const progress = ((currentStreak % 7) / 7) * 100;
  const circumference = 2 * Math.PI * 28;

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
    <div className="relative h-full overflow-hidden rounded-3xl bg-gradient-to-br from-[#0B5D43] to-[#084B36] p-5 text-white shadow-sm sm:p-6">
      <div className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full border-[24px] border-white/5" />

      <div className="relative z-10">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FCE8C8] text-[#C77916]">
              <Flame size={20} />
            </span>

            <div>
              <p className="text-sm font-bold">Learning streak</p>
              <p className="text-[10px] text-white/65">
                Keep your momentum going
              </p>
            </div>
          </div>

          <div className="text-right">
            <p className="text-2xl font-extrabold leading-none">
              {currentStreak}
            </p>
            <p className="mt-1 text-[10px] text-white/65">
              {currentStreak === 1 ? "day" : "days"}
            </p>
          </div>
        </div>

        <div className="mt-5 flex items-center gap-4">
          <div className="relative flex h-[68px] w-[68px] shrink-0 items-center justify-center">
            <svg
              viewBox="0 0 68 68"
              className="-rotate-90"
              aria-label={`Level ${level}, ${Math.round(progress)} percent progress`}
            >
              <circle
                cx="34"
                cy="34"
                r="28"
                fill="none"
                stroke="rgba(255,255,255,0.15)"
                strokeWidth="5"
              />

              <circle
                cx="34"
                cy="34"
                r="28"
                fill="none"
                stroke="#D7E9D9"
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={
                  circumference - (progress / 100) * circumference
                }
                className="transition-all duration-500"
              />
            </svg>

            <div className="absolute text-center">
              <p className="text-xl font-extrabold">{level}</p>
              <p className="text-[9px] font-semibold uppercase text-white/65">
                Level
              </p>
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-white/80">
                Progress to next level
              </span>
              <span className="text-xs font-extrabold">
                {Math.round(progress)}%
              </span>
            </div>

            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-[#D7E9D9] transition-all duration-500"
                style={{ width: `${progress}%` }}
              />
            </div>

            <p className="mt-2 text-[10px] text-white/60">
              Longest streak: {longestStreak} days
            </p>
          </div>
        </div>

        <div className="mt-5 border-t border-white/15 pt-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold">Weekly activity</p>

            <span
              className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                todayActive
                  ? "bg-white/15 text-white"
                  : "bg-white/10 text-white/65"
              }`}
            >
              {todayActive ? "Active today" : "Keep learning"}
            </span>
          </div>

          <div className="mt-3 grid grid-cols-7 gap-2">
            {weekDays.map((day, index) => (
              <div
                key={`${day.key}-${index}`}
                className="flex flex-col items-center gap-2"
                title={day.key}
              >
                <span className="text-[10px] font-semibold text-white/60">
                  {day.label}
                </span>

                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full ${
                    day.active
                      ? "bg-[#D7E9D9] text-[#0B5D43]"
                      : day.isToday
                        ? "border border-white/70 bg-white/10"
                        : "bg-white/10"
                  }`}
                >
                  {day.active ? (
                    <CheckCircle2 size={14} />
                  ) : (
                    <span className="h-1.5 w-1.5 rounded-full bg-white/35" />
                  )}
                </span>
              </div>
            ))}
          </div>
        </div>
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
    <div className="overflow-hidden rounded-2xl border border-[#E4E8E2] bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EEF0EC] p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0B5D43] text-white">
            <Bot size={22} />
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#0B5D43]">
              DARASA-AI
            </p>
            <h2 className="font-extrabold text-[#17382E]">
              Learning assistant
            </h2>
            <p className="mt-1 text-xs text-[#89958F]">
              Your personal learning companion
            </p>
          </div>
        </div>

        <span className="flex items-center gap-1.5 rounded-full bg-[#EAF3EE] px-3 py-1.5 text-xs font-bold text-[#0B5D43]">
          <Sparkles size={13} />
          AI support
        </span>
      </div>

      <div className="p-5">
        <div className="flex flex-wrap gap-2">
          {[
            "What should I study today?",
            "How can I improve?",
            "Explain a difficult topic.",
          ].map((question) => (
            <button
              key={question}
              onClick={() => setMessage(question)}
              className="rounded-full border border-[#DCE5DE] bg-[#F8FAF8] px-3 py-2 text-xs font-semibold text-[#52635B] transition hover:border-[#0B5D43] hover:text-[#0B5D43]"
            >
              {question}
            </button>
          ))}
        </div>

        {error && (
          <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        {response && (
          <div className="mt-4 rounded-xl bg-[#F2F8F4] p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-[#0B5D43]">
              DARASA-AI response
            </p>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-[#52635B]">
              {response.response ||
                response.message ||
                "Your response is ready."}
            </p>
          </div>
        )}

        <form onSubmit={handleAsk} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            placeholder="Ask a question about your learning..."
            className="min-w-0 flex-1 rounded-xl border border-[#DCE2DD] px-4 py-3 text-sm outline-none transition focus:border-[#0B5D43]"
          />

          <button
            disabled={loading || !message.trim()}
            className="flex items-center justify-center gap-2 rounded-xl bg-[#0B5D43] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#084B36] disabled:opacity-50"
          >
            {loading ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Send size={16} />
            )}
            Ask DARASA
          </button>
        </form>

        <p className="mt-3 text-xs text-[#9AA49F]">
          {competencies.length} competency records ·{" "}
          {recommendations.length} recommendations available
        </p>
      </div>
    </div>
  );
}

/* =======================================================
   ASSIGNMENTS
======================================================= */

function StudentAssignments({ assignments, onRefresh }) {
  const [selectedAssignment, setSelectedAssignment] = useState(null);
  const [answers, setAnswers] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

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
      await api.post(
        `/assignments/${selectedAssignment.id}/submit/`,
        { answers }
      );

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

  if (selectedAssignment) {
    const assignment = selectedAssignment;
    const submission = assignment.my_submission;
    const questions = Array.isArray(assignment.questions)
      ? assignment.questions
      : [];

    return (
      <div>
        <button
          onClick={closeAssignment}
          className="mb-5 flex items-center gap-2 text-sm font-semibold text-[#0B5D43]"
        >
          <ArrowRight className="rotate-180" size={16} />
          Back to assignments
        </button>

        <div className="rounded-3xl border border-[#E4E8E2] bg-white p-5 shadow-sm sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#0B5D43]">
                {assignment.classroom_name || "Your classroom"}
              </p>
              <h1 className="mt-2 text-2xl font-extrabold text-[#17382E]">
                {assignment.title}
              </h1>
              <p className="mt-2 text-sm text-[#7A8982]">
                Teacher: {assignment.teacher_name || "Your teacher"}
              </p>
            </div>

            <span
              className={`rounded-full px-3 py-1.5 text-xs font-bold ${
                submission
                  ? "bg-[#EAF3EE] text-[#0B5D43]"
                  : "bg-[#FFF7E4] text-[#9A7600]"
              }`}
            >
              {submission ? "SUBMITTED" : "NOT SUBMITTED"}
            </span>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-[#F5F8F5] p-4">
              <p className="text-xs text-[#87938D]">Total marks</p>
              <p className="mt-1 font-extrabold text-[#17382E]">
                {assignment.total_marks}
              </p>
            </div>

            <div className="rounded-xl bg-[#F5F8F5] p-4">
              <p className="text-xs text-[#87938D]">Due date</p>
              <p className="mt-1 text-sm font-bold text-[#17382E]">
                {formatDateTime(assignment.due_date)}
              </p>
            </div>

            <div className="rounded-xl bg-[#F5F8F5] p-4">
              <p className="text-xs text-[#87938D]">Questions</p>
              <p className="mt-1 font-extrabold text-[#17382E]">
                {questions.length}
              </p>
            </div>
          </div>

          {assignment.instructions && (
            <div className="mt-5 rounded-xl border border-[#E4E8E2] p-4">
              <h3 className="font-bold text-[#294A3F]">Instructions</h3>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-[#68766F]">
                {assignment.instructions}
              </p>
            </div>
          )}

          {error && (
            <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {success && (
            <div className="mt-5 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800">
              {success}
            </div>
          )}

          {submission ? (
            <div className="mt-6 space-y-5">
              <div className="rounded-2xl bg-[#F2F8F4] p-5">
                <div className="flex items-center gap-2 text-[#0B5D43]">
                  <CheckCircle2 size={20} />
                  <h3 className="font-extrabold">
                    Your work has been submitted
                  </h3>
                </div>

                <p className="mt-2 text-sm text-[#61756B]">
                  Submitted on {formatDateTime(submission.submitted_at)}.
                </p>

                {submission.status === "GRADED" ? (
                  <div className="mt-4 rounded-xl bg-white p-4">
                    <p className="text-xs font-bold uppercase tracking-wide text-[#87938D]">
                      Your result
                    </p>
                    <p className="mt-1 text-3xl font-extrabold text-[#0B5D43]">
                      {submission.marks_awarded} / {assignment.total_marks}
                    </p>
                    <p className="mt-2 text-sm font-semibold text-[#294A3F]">
                      Teacher feedback
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-[#68766F]">
                      {submission.feedback ||
                        "Your teacher has not added feedback."}
                    </p>
                  </div>
                ) : (
                  <p className="mt-3 text-sm font-semibold text-[#9A7600]">
                    Your teacher has not graded this assignment yet.
                  </p>
                )}
              </div>

              <h3 className="font-bold text-[#17382E]">
                Your submitted answers
              </h3>

              {questions.map((question, index) => {
                const key = String(question.id ?? index);

                return (
                  <div
                    key={key}
                    className="rounded-xl border border-[#E4E8E2] p-4"
                  >
                    <p className="font-bold text-[#294A3F]">
                      {index + 1}. {question.question}
                    </p>
                    <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-[#68766F]">
                      {submission.answers?.[key] || "No answer recorded."}
                    </p>
                  </div>
                );
              })}
            </div>
          ) : (
            <form onSubmit={submitAssignment} className="mt-6">
              <div className="mb-5 flex items-center justify-between gap-3">
                <h3 className="font-extrabold text-[#17382E]">
                  Answer the questions
                </h3>
                <span className="text-xs font-semibold text-[#87938D]">
                  {questions.length} question(s)
                </span>
              </div>

              {!questions.length ? (
                <EmptyState
                  title="No questions available"
                  description="Your teacher has not added questions to this assignment yet."
                />
              ) : (
                <div className="space-y-5">
                  {questions.map((question, index) => {
                    const key = String(question.id ?? index);

                    return (
                      <div
                        key={key}
                        className="rounded-2xl border border-[#E4E8E2] p-4 sm:p-5"
                      >
                        <div className="flex flex-wrap justify-between gap-2">
                          <p className="font-bold leading-6 text-[#294A3F]">
                            {index + 1}. {question.question}
                          </p>
                          <span className="h-fit rounded-full bg-[#F2F8F4] px-3 py-1 text-xs font-bold text-[#0B5D43]">
                            {question.marks || 0} marks
                          </span>
                        </div>

                        <textarea
                          rows={4}
                          value={answers[key] || ""}
                          onChange={(event) =>
                            setAnswers((current) => ({
                              ...current,
                              [key]: event.target.value,
                            }))
                          }
                          placeholder="Write your answer here..."
                          className="mt-4 w-full rounded-xl border border-[#DCE2DD] px-4 py-3 text-sm leading-6 outline-none focus:border-[#0B5D43]"
                        />
                      </div>
                    );
                  })}
                </div>
              )}

              {questions.length > 0 && (
                <div className="mt-6 flex flex-col justify-between gap-4 border-t border-[#EEF0EC] pt-5 sm:flex-row sm:items-center">
                  <p className="text-xs leading-5 text-[#87938D]">
                    Review your answers before submitting.
                  </p>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex items-center justify-center gap-2 rounded-xl bg-[#0B5D43] px-6 py-3 text-sm font-bold text-white disabled:opacity-50"
                  >
                    {submitting ? (
                      <Loader2 size={17} className="animate-spin" />
                    ) : (
                      <Send size={17} />
                    )}
                    {submitting ? "Submitting..." : "Submit assignment"}
                  </button>
                </div>
              )}
            </form>
          )}
        </div>
      </div>
    );
  }

  const submittedCount = assignments.filter(
    (item) => item.my_submission
  ).length;

  const gradedCount = assignments.filter(
    (item) => item.my_submission?.status === "GRADED"
  ).length;

  const pendingCount = assignments.length - submittedCount;

  return (
    <div>
      <SectionHeader
        title="My Assignments"
        description="View your teacher's coursework, answer questions and check your marks and feedback."
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard
          icon={ClipboardList}
          label="Total assignments"
          value={assignments.length}
          description="Published to your classroom"
        />
        <StatCard
          icon={Clock3}
          label="Not submitted"
          value={pendingCount}
          description="Assignments awaiting your work"
        />
        <StatCard
          icon={Award}
          label="Graded"
          value={gradedCount}
          description="Assignments marked by your teacher"
        />
      </div>

      <div className="mb-5 flex justify-end">
        <button
          onClick={onRefresh}
          className="flex items-center gap-2 rounded-xl border border-[#E1E6E1] bg-white px-4 py-2.5 text-xs font-semibold text-[#52635B]"
        >
          <RefreshCw size={14} />
          Refresh assignments
        </button>
      </div>

      {!assignments.length ? (
        <EmptyState
          title="No assignments yet"
          description="Your teacher has not published any assignments for your classroom."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {assignments.map((assignment) => {
            const submission = assignment.my_submission;
            const graded = submission?.status === "GRADED";

            return (
              <div
                key={assignment.id}
                className="rounded-2xl border border-[#E4E8E2] bg-white p-5 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EAF3EE] text-[#0B5D43]">
                    <FileText size={21} />
                  </div>

                  <span
                    className={`rounded-full px-3 py-1.5 text-[10px] font-bold ${
                      graded
                        ? "bg-[#EAF3EE] text-[#0B5D43]"
                        : submission
                          ? "bg-[#EEF5E8] text-[#668B2E]"
                          : "bg-[#FFF7E4] text-[#9A7600]"
                    }`}
                  >
                    {graded
                      ? "GRADED"
                      : submission
                        ? "SUBMITTED"
                        : "NOT SUBMITTED"}
                  </span>
                </div>

                <h3 className="mt-4 text-lg font-extrabold text-[#17382E]">
                  {assignment.title}
                </h3>

                <p className="mt-1 text-xs text-[#87938D]">
                  {assignment.classroom_name || "Your classroom"} ·{" "}
                  {assignment.teacher_name || "Teacher"}
                </p>

                <p className="mt-3 line-clamp-3 whitespace-pre-wrap text-sm leading-6 text-[#718078]">
                  {assignment.instructions ||
                    "Complete the questions in this assignment."}
                </p>

                <div className="mt-4 flex flex-wrap gap-3 text-xs text-[#68766F]">
                  <span>{assignment.questions?.length || 0} questions</span>
                  <span>{assignment.total_marks} marks</span>
                  <span>Due: {formatDateTime(assignment.due_date)}</span>
                </div>

                {graded && (
                  <div className="mt-4 rounded-xl bg-[#F2F8F4] p-3">
                    <p className="text-xs font-semibold text-[#61756B]">
                      Your result
                    </p>
                    <p className="mt-1 text-xl font-extrabold text-[#0B5D43]">
                      {submission.marks_awarded} / {assignment.total_marks}
                    </p>
                    {submission.feedback && (
                      <p className="mt-1 line-clamp-2 text-xs text-[#68766F]">
                        {submission.feedback}
                      </p>
                    )}
                  </div>
                )}

                <button
                  onClick={() => openAssignment(assignment)}
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#0B5D43] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#084B36]"
                >
                  {graded
                    ? "View marks and feedback"
                    : submission
                      ? "View submitted work"
                      : "Open assignment"}
                  <ArrowRight size={16} />
                </button>
              </div>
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
  const outstanding = Number(
    account.outstanding_balance ?? account.balance ?? 0
  );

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
        "Your M-Pesa payment request has been sent. Check your phone and enter your M-Pesa PIN."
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
          "Unable to initiate payment. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <SectionHeader
        title="School Fees"
        description="View your allocated fees, confirmed payments and outstanding balance."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          icon={Wallet}
          label="Total allocated"
          value={formatCurrency(totalAllocated)}
          description="Fees assigned to your account"
        />
        <StatCard
          icon={CheckCircle2}
          label="Total paid"
          value={formatCurrency(totalPaid)}
          description="Confirmed payments only"
        />
        <StatCard
          icon={Clock3}
          label="Outstanding balance"
          value={formatCurrency(outstanding)}
          description="Remaining amount due"
        />
      </div>

      <div className="mt-6 rounded-2xl border border-[#E4E8E2] bg-white p-5 shadow-sm">
        <h2 className="font-bold text-[#17382E]">
          Make an M-Pesa payment
        </h2>
        <p className="mt-1 text-sm text-[#7A8982]">
          Enter the phone number that should receive the M-Pesa payment prompt.
        </p>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {success && (
          <div className="mt-4 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800">
            {success}
          </div>
        )}

        <form
          onSubmit={initiatePayment}
          className="mt-5 grid gap-4 md:grid-cols-3"
        >
          <label className="text-sm font-semibold text-[#52635B]">
            M-Pesa phone number
            <input
              value={phoneNumber}
              onChange={(event) => setPhoneNumber(event.target.value)}
              placeholder="07XXXXXXXX"
              className="mt-2 w-full rounded-xl border border-[#DCE2DD] px-4 py-3 outline-none focus:border-[#0B5D43]"
            />
          </label>

          <label className="text-sm font-semibold text-[#52635B]">
            Amount (KES)
            <input
              type="number"
              min="1"
              max={outstanding}
              step="0.01"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="Enter amount"
              className="mt-2 w-full rounded-xl border border-[#DCE2DD] px-4 py-3 outline-none focus:border-[#0B5D43]"
            />
          </label>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={submitting || outstanding <= 0}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0B5D43] px-5 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 size={17} className="animate-spin" />
              ) : (
                <Wallet size={17} />
              )}
              {submitting ? "Sending request..." : "Pay with M-Pesa"}
            </button>
          </div>
        </form>

        <p className="mt-3 text-xs text-[#89958F]">
          Payments remain pending until M-Pesa confirms the transaction.
          Pending and failed payments do not reduce your balance.
        </p>
      </div>

      <div className="mt-6 overflow-hidden rounded-2xl border border-[#E4E8E2] bg-white shadow-sm">
        <div className="border-b border-[#E9ECE7] px-5 py-4">
          <h2 className="font-bold text-[#17382E]">Payment history</h2>
          <p className="mt-1 text-xs text-[#87938D]">
            Receipts are available only for confirmed transactions.
          </p>
        </div>

        {!payments.length ? (
          <p className="px-5 py-10 text-center text-sm text-[#7A8982]">
            No payment transactions have been recorded.
          </p>
        ) : (
          <div className="divide-y divide-[#EEF0EC]">
            {payments.map((payment) => (
              <div
                key={payment.id}
                className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="break-all text-sm font-bold text-[#294A3F]">
                    {payment.mpesa_receipt_number ||
                      payment.transaction_id ||
                      `Payment #${payment.id}`}
                  </p>

                  <p className="mt-1 text-xs text-[#89958F]">
                    {formatDate(payment.paid_at || payment.updated_at)}
                  </p>

                  <span
                    className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold ${
                      payment.status === "CONFIRMED"
                        ? "bg-[#EAF3EE] text-[#0B5D43]"
                        : payment.status === "FAILED"
                          ? "bg-[#FFF0EE] text-[#B33A31]"
                          : "bg-[#FFF7E4] text-[#9A7600]"
                    }`}
                  >
                    {payment.status}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
                  <p className="font-extrabold text-[#0B5D43]">
                    {formatCurrency(payment.amount)}
                  </p>

                  {payment.status === "CONFIRMED" && (
                    <button
                      onClick={() =>
                        printFeeReceipt(payment, student, account)
                      }
                      className="rounded-xl bg-[#0B5D43] px-4 py-2.5 text-xs font-bold text-white"
                    >
                      Print receipt
                    </button>
                  )}

                  {payment.status === "PENDING" && (
                    <span className="text-xs text-[#9A7600]">
                      Awaiting confirmation
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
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
  const masteryCounts = useMemo(
    () => ({
      EE: competencies.filter((item) => item.mastery_level === "EE").length,
      ME: competencies.filter((item) => item.mastery_level === "ME").length,
      AE: competencies.filter((item) => item.mastery_level === "AE").length,
      BE: competencies.filter((item) => item.mastery_level === "BE").length,
    }),
    [competencies]
  );

  const total = competencies.length;
  const mastered = masteryCounts.EE + masteryCounts.ME;
  const percentage = total
    ? Math.round((mastered / total) * 100)
    : 0;

  const account = getAccount(ledger);
  const submitted = assignments.filter(
    (item) => item.my_submission
  ).length;

  const learningAreaCount = new Set(
    competencies.map((item) => item.learning_area)
  ).size;

  const firstName =
    student?.first_name || getStudentName(student).split(" ")[0];

  return (
    <div className="space-y-6">
      {/* WELCOME SECTION + TOP-RIGHT STREAK */}
      <section className="grid items-stretch gap-4 xl:grid-cols-[minmax(0,1fr)_390px]">
        <div className="relative flex min-h-[260px] flex-col justify-between overflow-hidden rounded-3xl bg-[#0B5D43] p-6 text-white sm:p-8">
          <div className="pointer-events-none absolute -right-12 -top-16 h-64 w-64 rounded-full border-[35px] border-white/5" />
          <div className="pointer-events-none absolute -bottom-24 right-24 h-64 w-64 rounded-full border-[35px] border-white/5" />

          <div className="relative z-10">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#B9D9CA]">
              {SCHOOL_NAME}
            </p>

            <h1 className="mt-5 max-w-2xl text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Welcome back, {firstName}.
            </h1>

            <p className="mt-3 max-w-xl text-sm leading-7 text-[#D2E7DC]">
              Your learning journey continues here. Check your progress,
              complete your assignments and keep building your skills.
            </p>
          </div>

          <div className="relative z-10 mt-7 flex flex-wrap gap-2">
            {student?.grade && (
              <span className="rounded-full border border-white/15 bg-white/10 px-3 py-2 text-xs font-bold">
                {student.grade}
              </span>
            )}

            {student?.classroom?.name && (
              <span className="rounded-full border border-white/15 bg-white/10 px-3 py-2 text-xs font-bold">
                {student.classroom.name}
              </span>
            )}

            {student?.admission_number && (
              <span className="rounded-full border border-white/15 bg-white/10 px-3 py-2 text-xs font-bold">
                Admission: {student.admission_number}
              </span>
            )}
          </div>
        </div>

        {/* Streak stays at the TOP RIGHT of the welcome section */}
        <StudentLearningStreak streak={streak} />
      </section>

      {/* QUICK STATS */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          icon={BarChart3}
          label="Learning progress"
          value={`${percentage}%`}
          description="EE and ME mastery"
        />

        <StatCard
          icon={BookOpenCheck}
          label="Learning areas"
          value={learningAreaCount}
          description="Areas with recorded assessments"
        />

        <StatCard
          icon={ClipboardList}
          label="Assignments"
          value={assignments.length}
          description={`${submitted} submitted`}
        />

        <StatCard
          icon={Wallet}
          label="Outstanding fees"
          value={formatCurrency(
            account.outstanding_balance ?? account.balance ?? 0
          )}
          description="Remaining account balance"
        />

        <StatCard
          icon={Bell}
          label="Notifications"
          value={notifications.length}
          description="School updates"
        />
      </section>

      {/* LEARNING ASSISTANT */}
      <StudentAIAssistant
        competencies={competencies}
        recommendations={recommendations}
      />

      {/* ASSIGNMENTS */}
      <section className="rounded-2xl border border-[#E4E8E2] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EAF3EE] text-[#0B5D43]">
              <ClipboardList size={21} />
            </div>

            <div>
              <h2 className="font-extrabold text-[#17382E]">
                My assignments
              </h2>
              <p className="mt-1 text-sm text-[#7A8982]">
                {assignments.length
                  ? `${assignments.length} published · ${submitted} submitted · ${assignments.length - submitted} remaining`
                  : "Your published assignments will appear here."}
              </p>
            </div>
          </div>

          <button
            onClick={onOpenAssignments}
            className="flex items-center justify-center gap-2 rounded-xl bg-[#0B5D43] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#084B36]"
          >
            View all assignments
            <ArrowRight size={16} />
          </button>
        </div>

        {assignments.length > 0 ? (
          <div className="mt-5 divide-y divide-[#EEF0EC]">
            {assignments.slice(0, 4).map((assignment) => (
              <div
                key={assignment.id}
                className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <p className="font-bold text-[#294A3F]">
                    {assignment.title}
                  </p>
                  <p className="mt-1 text-xs text-[#89958F]">
                    {assignment.total_marks} marks · Due{" "}
                    {formatDateTime(assignment.due_date)}
                  </p>
                </div>

                <span
                  className={`w-fit rounded-full px-3 py-1.5 text-[10px] font-bold ${
                    assignment.my_submission
                      ? "bg-[#EAF3EE] text-[#0B5D43]"
                      : "bg-[#FFF7E4] text-[#9A7600]"
                  }`}
                >
                  {assignment.my_submission ? "SUBMITTED" : "TO DO"}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-5 rounded-xl bg-[#F8FAF8] p-5 text-center text-sm text-[#7A8982]">
            No assignments have been published to your classroom yet.
          </p>
        )}
      </section>

      {/* LEARNING PROGRESS + MASTERY */}
      <section className="grid gap-5 xl:grid-cols-2">
        <div className="rounded-2xl border border-[#E4E8E2] bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-extrabold text-[#17382E]">
                Learning progress
              </h2>
              <p className="mt-1 text-xs text-[#89958F]">
                Competency development by learning area
              </p>
            </div>

            <div className="rounded-xl bg-[#EAF3EE] p-2.5 text-[#0B5D43]">
              <TrendingUpIcon />
            </div>
          </div>

          <div className="mt-6 space-y-5">
            {Object.entries(LEARNING_AREAS).map(([code, label]) => {
              const records = competencies.filter(
                (item) => item.learning_area === code
              );

              if (!records.length) return null;

              const achieved = records.filter((item) =>
                ["EE", "ME"].includes(item.mastery_level)
              ).length;

              const progress = Math.round(
                (achieved / records.length) * 100
              );

              return (
                <div key={code}>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-lg px-2 py-1 text-[10px] font-extrabold ${AREA_STYLES[code]}`}
                      >
                        {code}
                      </span>
                      <span className="text-sm font-semibold text-[#294A3F]">
                        {label}
                      </span>
                    </div>

                    <span className="text-xs font-extrabold text-[#0B5D43]">
                      {progress}%
                    </span>
                  </div>

                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#E9EEE9]">
                    <div
                      className="h-full rounded-full bg-[#238052] transition-all duration-500"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              );
            })}

            {!competencies.length && (
              <p className="rounded-xl bg-[#F8FAF8] p-5 text-center text-sm text-[#7A8982]">
                Learning progress will appear when assessments are recorded.
              </p>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E4E8E2] bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-extrabold text-[#17382E]">
                Competency mastery
              </h2>
              <p className="mt-1 text-xs text-[#89958F]">
                Your CBC assessment levels
              </p>
            </div>

            <div className="rounded-xl bg-[#FFF7E4] p-2.5 text-[#9A7600]">
              <Target size={20} />
            </div>
          </div>

          <div className="mt-6 space-y-4">
            {Object.entries(masteryCounts).map(([level, count]) => {
              const levelPercentage = total
                ? Math.round((count / total) * 100)
                : 0;

              return (
                <div key={level}>
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-extrabold ${MASTERY_STYLES[level]}`}
                      >
                        {level}
                      </span>
                      <span className="ml-2 text-xs text-[#718078]">
                        {MASTERY_LABELS[level]}
                      </span>
                    </div>

                    <span className="text-sm font-extrabold text-[#294A3F]">
                      {count}
                    </span>
                  </div>

                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#E9EEE9]">
                    <div
                      className="h-full rounded-full bg-[#0B5D43] transition-all duration-500"
                      style={{ width: `${levelPercentage}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-6 rounded-xl bg-[#F2F8F4] p-4">
            <p className="text-xs font-semibold text-[#61756B]">
              Overall mastery
            </p>
            <p className="mt-1 text-3xl font-extrabold text-[#0B5D43]">
              {percentage}%
            </p>
            <p className="mt-1 text-xs text-[#718078]">
              Based on recorded EE and ME competency assessments.
            </p>
          </div>
        </div>
      </section>

      {/* ASSESSMENTS + RECOMMENDATIONS */}
      <section className="grid gap-5 xl:grid-cols-2">
        <div className="rounded-2xl border border-[#E4E8E2] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-extrabold text-[#17382E]">
                Recent assessments
              </h2>
              <p className="mt-1 text-xs text-[#89958F]">
                Your latest competency records
              </p>
            </div>

            <Award size={20} className="text-[#0B5D43]" />
          </div>

          <div className="mt-4 divide-y divide-[#EEF0EC]">
            {competencies.slice(0, 5).map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 py-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#294A3F]">
                    {LEARNING_AREAS[item.learning_area] ||
                      item.learning_area}
                  </p>
                  <p className="mt-1 truncate text-xs text-[#89958F]">
                    {item.strand || "Competency assessment"}
                  </p>
                </div>

                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${
                    MASTERY_STYLES[item.mastery_level] || ""
                  }`}
                >
                  {item.mastery_level || "—"}
                </span>
              </div>
            ))}

            {!competencies.length && (
              <p className="py-6 text-center text-sm text-[#7A8982]">
                No assessments recorded yet.
              </p>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E4E8E2] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-extrabold text-[#17382E]">
                Learning recommendations
              </h2>
              <p className="mt-1 text-xs text-[#89958F]">
                Suggested next steps for your learning
              </p>
            </div>

            <Sparkles size={20} className="text-[#B18A31]" />
          </div>

          <div className="mt-4 divide-y divide-[#EEF0EC]">
            {recommendations.slice(0, 5).map((item, index) => (
              <div key={item.id || index} className="flex gap-3 py-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#EAF3EE] text-xs font-bold text-[#0B5D43]">
                  {index + 1}
                </span>

                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#294A3F]">
                    {item.title ||
                      item.learning_area ||
                      "Learning recommendation"}
                  </p>
                  <p className="mt-1 text-xs leading-5 text-[#7A8982]">
                    {item.description ||
                      item.reason ||
                      item.message ||
                      "Continue practising this learning area."}
                  </p>
                </div>
              </div>
            ))}

            {!recommendations.length && (
              <p className="py-6 text-center text-sm text-[#7A8982]">
                No recommendations available yet.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* FEES + NOTIFICATIONS */}
      <section className="grid gap-5 xl:grid-cols-2">
        <div className="rounded-2xl border border-[#E4E8E2] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-extrabold text-[#17382E]">
                Recent fee payments
              </h2>
              <p className="mt-1 text-xs text-[#89958F]">
                Your latest payment activity
              </p>
            </div>

            <Wallet size={20} className="text-[#0B5D43]" />
          </div>

          <div className="mt-4 divide-y divide-[#EEF0EC]">
            {payments.slice(0, 4).map((payment) => (
              <div
                key={payment.id}
                className="flex items-center justify-between gap-3 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[#294A3F]">
                    {payment.mpesa_receipt_number ||
                      payment.transaction_id ||
                      `Payment #${payment.id}`}
                  </p>
                  <p className="mt-1 text-xs text-[#89958F]">
                    {formatDate(payment.paid_at || payment.updated_at)}
                  </p>
                </div>

                <div className="shrink-0 text-right">
                  <p className="text-sm font-extrabold text-[#0B5D43]">
                    {formatCurrency(payment.amount)}
                  </p>
                  <p className="mt-1 text-[10px] font-bold text-[#89958F]">
                    {payment.status}
                  </p>
                </div>
              </div>
            ))}

            {!payments.length && (
              <p className="py-6 text-center text-sm text-[#7A8982]">
                No fee payments recorded.
              </p>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E4E8E2] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-extrabold text-[#17382E]">
                Recent notifications
              </h2>
              <p className="mt-1 text-xs text-[#89958F]">
                Important school updates
              </p>
            </div>

            <Bell size={20} className="text-[#0B5D43]" />
          </div>

          <div className="mt-4 divide-y divide-[#EEF0EC]">
            {notifications.slice(0, 4).map((item) => (
              <div key={item.id} className="flex gap-3 py-3">
                <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#EAF3EE] text-[#0B5D43]">
                  <Bell size={14} />
                </span>

                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#294A3F]">
                    {item.subject || "School notification"}
                  </p>
                  <p className="mt-1 line-clamp-2 text-xs leading-5 text-[#7A8982]">
                    {item.message || "You have a new notification."}
                  </p>
                </div>
              </div>
            ))}

            {!notifications.length && (
              <p className="py-6 text-center text-sm text-[#7A8982]">
                No notifications available.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* ADAPTIVE PROFILE */}
      <section className="rounded-2xl border border-[#DCE9E1] bg-[#F2F8F4] p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#0B5D43]">
            <Target size={20} />
          </div>

          <div>
            <h2 className="font-extrabold text-[#17382E]">
              Your adaptive learning profile
            </h2>
            <p className="mt-1 text-xs text-[#6F8078]">
              Insights based on your recorded competency history.
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <span className="rounded-full bg-white px-3 py-2 text-xs font-semibold text-[#456057]">
            Intervention records:{" "}
            {adaptiveProfile?.intervention_count || 0}
          </span>

          {adaptiveProfile?.overall_mastery && (
            <span className="rounded-full bg-white px-3 py-2 text-xs font-semibold text-[#456057]">
              Overall mastery: {adaptiveProfile.overall_mastery}
            </span>
          )}
        </div>
      </section>
    </div>
  );
}

function TrendingUpIcon() {
  return <BarChart3 size={20} />;
}

/* =======================================================
   PROGRESS
======================================================= */

function StudentProgress({ competencies }) {
  const counts = {
    EE: competencies.filter((item) => item.mastery_level === "EE").length,
    ME: competencies.filter((item) => item.mastery_level === "ME").length,
    AE: competencies.filter((item) => item.mastery_level === "AE").length,
    BE: competencies.filter((item) => item.mastery_level === "BE").length,
  };

  const total = competencies.length;
  const percentage = total
    ? Math.round(((counts.EE + counts.ME) / total) * 100)
    : 0;

  return (
    <div>
      <SectionHeader
        title="My Progress"
        description="Track your CBC competency development across learning areas."
      />

      <div className="grid gap-4 md:grid-cols-3">
        <StatCard
          icon={BarChart3}
          label="Overall mastery"
          value={`${percentage}%`}
          description="EE + ME assessments"
        />
        <StatCard
          icon={BookOpenCheck}
          label="Assessments"
          value={total}
          description="Recorded competency records"
        />
        <StatCard
          icon={GraduationCap}
          label="Developing areas"
          value={counts.AE + counts.BE}
          description="Assessments needing attention"
        />
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Object.entries(counts).map(([level, count]) => (
          <div
            key={level}
            className="rounded-2xl border border-[#E4E8E2] bg-white p-5"
          >
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${MASTERY_STYLES[level]}`}
            >
              {level}
            </span>

            <p className="mt-4 text-2xl font-extrabold text-[#17382E]">
              {count}
            </p>
            <p className="mt-1 text-xs text-[#7A8982]">
              {MASTERY_LABELS[level]}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

/* =======================================================
   ASSESSMENTS
======================================================= */

function StudentAssessments({ competencies }) {
  return (
    <div>
      <SectionHeader
        title="My Assessments"
        description="Review competency assessments recorded by your teachers."
      />

      {!competencies.length ? (
        <EmptyState
          title="No assessments yet"
          description="Your assessments will appear here when your teacher records learning evidence."
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[#E4E8E2] bg-white">
          <table className="w-full min-w-[650px] text-left">
            <thead className="bg-[#FAFBF9] text-xs uppercase text-[#87938D]">
              <tr>
                <th className="p-4">Learning area</th>
                <th className="p-4">Strand</th>
                <th className="p-4">Mastery</th>
                <th className="p-4">Date</th>
              </tr>
            </thead>

            <tbody>
              {competencies.map((item) => (
                <tr
                  key={item.id}
                  className="border-t border-[#EEF0EC] text-sm"
                >
                  <td className="p-4 font-semibold text-[#294A3F]">
                    {LEARNING_AREAS[item.learning_area] ||
                      item.learning_area}
                  </td>

                  <td className="p-4 text-[#68766F]">
                    {item.strand || "—"}
                  </td>

                  <td className="p-4">
                    <span
                      className={`rounded-full px-2 py-1 text-xs font-bold ${
                        MASTERY_STYLES[item.mastery_level] || ""
                      }`}
                    >
                      {item.mastery_level}
                    </span>
                  </td>

                  <td className="p-4 text-[#68766F]">
                    {formatDate(item.assessed_on)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* =======================================================
   RECOMMENDATIONS
======================================================= */

function StudentRecommendations({ recommendations }) {
  return (
    <div>
      <SectionHeader
        title="Personalised Recommendations"
        description="Learning suggestions generated from your competency history."
      />

      {!recommendations.length ? (
        <EmptyState
          title="No recommendations yet"
          description="Recommendations will appear as more competency evidence is recorded."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {recommendations.map((item, index) => (
            <div
              key={item.id || index}
              className="rounded-2xl border border-[#E4E8E2] bg-white p-5"
            >
              <h3 className="font-bold text-[#17382E]">
                {item.title ||
                  item.learning_area ||
                  "Learning recommendation"}
              </h3>

              <p className="mt-2 text-sm leading-6 text-[#718078]">
                {item.description ||
                  item.reason ||
                  item.message ||
                  "Continue practising this learning area."}
              </p>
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
      <SectionHeader
        title="Notifications"
        description="Stay updated with important school and learning information."
      />

      {!notifications.length ? (
        <EmptyState
          title="No notifications"
          description="New school and learning notifications will appear here."
        />
      ) : (
        <div className="space-y-3">
          {notifications.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-[#E4E8E2] bg-white p-5"
            >
              <h3 className="font-bold text-[#17382E]">
                {item.subject || "School notification"}
              </h3>

              <p className="mt-2 text-sm leading-6 text-[#718078]">
                {item.message || "You have a new notification."}
              </p>

              <p className="mt-2 text-xs text-[#98A39E]">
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
   MAIN STUDENT PORTAL
======================================================= */

function StudentPortal({ section = "overview" }) {
  useInterFont();

  const [student, setStudent] = useState(null);
  const [competencies, setCompetencies] = useState([]);
  const [ledger, setLedger] = useState(null);
  const [payments, setPayments] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [adaptiveProfile, setAdaptiveProfile] = useState(null);
  const [assignments, setAssignments] = useState([]);
  const [streak, setStreak] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadWorkspace = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setLoading(true);
      setError("");
    }

    try {
      const studentResponse = await api.get("/students/me/");
      const studentData = studentResponse.data;

      if (!studentData?.id) {
        throw new Error("Your student account could not be found.");
      }

      let classroom = studentData.classroom;

      if (classroom && typeof classroom === "number") {
        const classroomResponse = await api.get(
          `/classrooms/${classroom}/`
        );
        classroom = classroomResponse.data;
      }

      const updatedStudent = {
        ...studentData,
        classroom: classroom || null,
      };

      setStudent(updatedStudent);

      if (!classroom) {
        setCompetencies([]);
        setLedger(null);
        setPayments([]);
        setNotifications([]);
        setRecommendations([]);
        setAdaptiveProfile(null);
        setAssignments([]);
        setStreak(null);
        return;
      }

      const [
        competencyResult,
        ledgerResult,
        paymentResult,
        notificationResult,
        assignmentResult,
        streakResult,
      ] = await Promise.allSettled([
        api.get("/competencies/"),
        api.get("/fee-ledger/summary/"),
        api.get("/fee-payments/"),
        api.get("/notifications/"),
        api.get("/assignments/"),
        api.get("/learning-streak/"),
      ]);

      setCompetencies(
        competencyResult.status === "fulfilled"
          ? getList(competencyResult.value.data)
          : []
      );

      setLedger(
        ledgerResult.status === "fulfilled"
          ? ledgerResult.value.data
          : null
      );

      setPayments(
        paymentResult.status === "fulfilled"
          ? getList(paymentResult.value.data)
          : []
      );

      setNotifications(
        notificationResult.status === "fulfilled"
          ? getList(notificationResult.value.data)
          : []
      );

      setAssignments(
        assignmentResult.status === "fulfilled"
          ? getList(assignmentResult.value.data)
          : []
      );

      setStreak(
        streakResult.status === "fulfilled"
          ? streakResult.value.data
          : null
      );

      if (streakResult.status === "rejected") {
        console.error(
          "Learning streak could not be loaded:",
          streakResult.reason
        );
      }

      const [adaptiveResult, recommendationsResult] =
        await Promise.allSettled([
          api.get(
            `/students/${studentData.id}/adaptive-profile/`
          ),
          api.get(
            `/students/${studentData.id}/recommendations/`
          ),
        ]);

      setAdaptiveProfile(
        adaptiveResult.status === "fulfilled"
          ? adaptiveResult.value.data
          : null
      );

      setRecommendations(
        recommendationsResult.status === "fulfilled"
          ? getList(recommendationsResult.value.data)
          : []
      );
    } catch (err) {
      console.error("Student workspace error:", err);

      if (!silent) {
        setError(
          err.response?.data?.detail ||
            err.message ||
            "We could not load your workspace."
        );
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  // Refresh workspace data after successful API changes, reconnects,
  // and when the student returns to the browser tab.
  useEffect(() => {
    let syncTimer = null;
    let refreshInProgress = false;

    const scheduleRefresh = () => {
      if (
        document.visibilityState !== "visible" ||
        !navigator.onLine
      ) {
        return;
      }

      if (syncTimer) {
        window.clearTimeout(syncTimer);
      }

      syncTimer = window.setTimeout(async () => {
        syncTimer = null;

        if (refreshInProgress) {
          return;
        }

        refreshInProgress = true;

        try {
          await loadWorkspace({ silent: true });
        } finally {
          refreshInProgress = false;
        }
      }, 500);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        scheduleRefresh();
      }
    };

    window.addEventListener(DATA_CHANGED_EVENT, scheduleRefresh);
    window.addEventListener("online", scheduleRefresh);
    document.addEventListener(
      "visibilitychange",
      handleVisibilityChange
    );

    return () => {
      window.removeEventListener(DATA_CHANGED_EVENT, scheduleRefresh);
      window.removeEventListener("online", scheduleRefresh);
      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange
      );

      if (syncTimer) {
        window.clearTimeout(syncTimer);
      }
    };
  }, [loadWorkspace]);

  if (loading) {
    return (
      <div
        style={FONT_STYLE}
        className="flex min-h-[60vh] items-center justify-center"
      >
        <div className="text-center">
          <Loader2
            size={30}
            className="mx-auto animate-spin text-[#0B5D43]"
          />
          <p className="mt-4 text-sm text-[#718078]">
            Loading your learning workspace...
          </p>
        </div>
      </div>
    );
  }

  if (error && !student) {
    return (
      <div style={FONT_STYLE}>
        <ErrorState message={error} onRetry={loadWorkspace} />
      </div>
    );
  }

  if (student && !student.classroom) {
    return (
      <div style={FONT_STYLE}>
        <ClassroomWaitingState
          student={student}
          onRefresh={loadWorkspace}
          refreshing={loading}
        />
      </div>
    );
  }

  if (section === "progress") {
    return (
      <div style={FONT_STYLE}>
        <StudentProgress competencies={competencies} />
      </div>
    );
  }

  if (section === "assessments") {
    return (
      <div style={FONT_STYLE}>
        <StudentAssessments competencies={competencies} />
      </div>
    );
  }

  if (section === "assignments") {
    return (
      <div style={FONT_STYLE}>
        <StudentAssignments
          assignments={assignments}
          onRefresh={loadWorkspace}
        />
      </div>
    );
  }

  if (section === "recommendations") {
    return (
      <div style={FONT_STYLE}>
        <StudentRecommendations
          recommendations={recommendations}
        />
      </div>
    );
  }

  if (section === "fees") {
    return (
      <div style={FONT_STYLE}>
        <StudentFees
          ledger={ledger}
          payments={payments}
          student={student}
          onRefresh={loadWorkspace}
        />
      </div>
    );
  }

  if (section === "notifications") {
    return (
      <div style={FONT_STYLE}>
        <StudentNotifications notifications={notifications} />
      </div>
    );
  }

  return (
    <div style={FONT_STYLE} className="space-y-5">
      {error && (
        <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="flex justify-end">
        <button
          onClick={loadWorkspace}
          className="flex items-center gap-2 rounded-xl border border-[#E1E6E1] bg-white px-4 py-2 text-xs font-semibold text-[#52635B] transition hover:border-[#0B5D43]"
        >
          <RefreshCw size={15} />
          Refresh workspace
        </button>
      </div>

      <StudentOverview
        student={student}
        competencies={competencies}
        recommendations={recommendations}
        ledger={ledger}
        payments={payments}
        notifications={notifications}
        adaptiveProfile={adaptiveProfile}
        assignments={assignments}
        streak={streak}
        onOpenAssignments={() => {
          window.location.href = "/student-portal/assignments";
        }}
      />
    </div>
  );
}

export default StudentPortal;