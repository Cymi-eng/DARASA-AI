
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
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import api from "../api";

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

function getList(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  return [];
}

function getStudentName(student) {
  if (!student) return "Student";
  return `${student.first_name || ""} ${student.last_name || ""}`.trim() ||
    student.username ||
    "Student";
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
    window.alert("A receipt is only available after M-Pesa confirms the payment.");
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
      <h1 className="text-xl font-extrabold text-[#17382E] sm:text-2xl">{title}</h1>
      <p className="mt-1 text-sm leading-6 text-[#7A8982]">{description}</p>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, description }) {
  return (
    <div className="rounded-2xl border border-[#E4E8E2] bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-[#8A9691]">{label}</p>
          <p className="mt-3 text-2xl font-extrabold text-[#17382E]">{value}</p>
          <p className="mt-1 text-xs text-[#89958F]">{description}</p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EAF3EE] text-[#0B5D43]">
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
      <h3 className="mt-3 font-bold text-[#7D312C]">Unable to load workspace</h3>
      <p className="mt-2 text-sm text-[#8D6B67]">{message}</p>
      <button onClick={onRetry} className="mt-5 rounded-xl bg-[#0B5D43] px-4 py-2.5 text-sm font-bold text-white">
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
        <p className="mt-5 text-xs font-bold uppercase tracking-widest text-[#0B5D43]">{SCHOOL_NAME}</p>
        <h1 className="mt-3 text-2xl font-extrabold text-[#17382E]">
          Welcome, {student?.first_name || "Student"}!
        </h1>
        <h2 className="mt-4 font-bold text-[#294A3F]">Awaiting classroom assignment</h2>
        <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-[#7A8982]">
          Your teacher will approve your classroom request. Your learning workspace will become available once your classroom access is approved.
        </p>
        <div className="mt-6 rounded-xl bg-[#F5F8F5] p-4 text-left text-sm text-[#52635B]">
          <p><strong>Name:</strong> {getStudentName(student)}</p>
          <p className="mt-2"><strong>Admission:</strong> {student?.admission_number || "Not available"}</p>
          <p className="mt-2"><strong>Grade:</strong> {student?.grade || "Not assigned"}</p>
        </div>
        <button onClick={onRefresh} disabled={refreshing} className="mt-6 rounded-xl bg-[#0B5D43] px-5 py-3 text-sm font-bold text-white disabled:opacity-50">
          {refreshing ? "Checking..." : "Check classroom assignment"}
        </button>
      </div>
    </div>
  );
}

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
      setError(err.response?.data?.detail || "The assistant could not process your question.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="overflow-hidden rounded-3xl border border-[#DCE9E1] bg-white shadow-sm">
      <div className="bg-[#F2F8F4] p-5">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-[#0B5D43] p-3 text-white"><Bot size={22} /></div>
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#0B5D43]">DARASA-AI</p>
            <h2 className="font-extrabold text-[#17382E]">Your learning assistant</h2>
            <p className="text-xs text-[#6F8078]">Ask about your learning progress and next steps.</p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {["What am I struggling with?", "What should I study today?", "How can I improve?"].map((question) => (
            <button key={question} onClick={() => setMessage(question)} className="rounded-full border border-[#D7E4DC] bg-white px-3 py-2 text-xs font-semibold text-[#456057]">
              {question}
            </button>
          ))}
        </div>
      </div>
      <div className="p-5">
        {error && <p className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {response && (
          <div className="mb-4 rounded-xl bg-[#F5F7F4] p-4">
            <p className="text-xs font-bold text-[#87938D]">DARASA-AI RESPONSE</p>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[#52635B]">{response.response}</p>
          </div>
        )}
        <form onSubmit={handleAsk} className="flex flex-col gap-3 sm:flex-row">
          <input value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Ask DARASA-AI..." className="min-w-0 flex-1 rounded-xl border border-[#DCE2DD] px-4 py-3 text-sm outline-none focus:border-[#0B5D43]" />
          <button disabled={loading || !message.trim()} className="flex items-center justify-center gap-2 rounded-xl bg-[#0B5D43] px-5 py-3 text-sm font-bold text-white disabled:opacity-50">
            {loading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
            Ask
          </button>
        </form>
        <p className="mt-3 text-xs text-[#9AA49F]">{competencies.length} competency records · {recommendations.length} recommendations</p>
      </div>
    </div>
  );
}

/* -------------------------------------------------------
   STUDENT ASSIGNMENTS
------------------------------------------------------- */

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
      setError(`Please answer all questions. ${unanswered.length} question(s) remain unanswered.`);
      return;
    }

    if (!questions.length) {
      setError("This assignment has no questions yet. Please contact your teacher.");
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      const result = await api.post(
        `/assignments/${selectedAssignment.id}/submit/`,
        { answers }
      );

      setSuccess("Your assignment has been submitted successfully.");
      await onRefresh();

      setSelectedAssignment((current) => ({
        ...current,
        my_submission: result.data,
      }));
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

            <span className={`rounded-full px-3 py-1.5 text-xs font-bold ${
              submission
                ? "bg-[#EAF3EE] text-[#0B5D43]"
                : "bg-[#FFF7E4] text-[#9A7600]"
            }`}>
              {submission ? "SUBMITTED" : "NOT SUBMITTED"}
            </span>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-[#F5F8F5] p-4">
              <p className="text-xs text-[#87938D]">Total marks</p>
              <p className="mt-1 font-extrabold text-[#17382E]">{assignment.total_marks}</p>
            </div>
            <div className="rounded-xl bg-[#F5F8F5] p-4">
              <p className="text-xs text-[#87938D]">Due date</p>
              <p className="mt-1 text-sm font-bold text-[#17382E]">
                {formatDateTime(assignment.due_date)}
              </p>
            </div>
            <div className="rounded-xl bg-[#F5F8F5] p-4">
              <p className="text-xs text-[#87938D]">Questions</p>
              <p className="mt-1 font-extrabold text-[#17382E]">{questions.length}</p>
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
                  <h3 className="font-extrabold">Your work has been submitted</h3>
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
                      {submission.feedback || "Your teacher has not added feedback."}
                    </p>
                  </div>
                ) : (
                  <p className="mt-3 text-sm font-semibold text-[#9A7600]">
                    Your teacher has not graded this assignment yet.
                  </p>
                )}
              </div>

              <h3 className="font-bold text-[#17382E]">Your submitted answers</h3>
              {questions.map((question, index) => {
                const key = String(question.id ?? index);
                return (
                  <div key={key} className="rounded-xl border border-[#E4E8E2] p-4">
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
                <h3 className="font-extrabold text-[#17382E]">Answer the questions</h3>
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
                      <div key={key} className="rounded-2xl border border-[#E4E8E2] p-4 sm:p-5">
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
                          onChange={(event) => {
                            setAnswers((current) => ({
                              ...current,
                              [key]: event.target.value,
                            }));
                          }}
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
                    Review your answers before submitting. You cannot submit this assignment more than once.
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

  const submittedCount = assignments.filter((item) => item.my_submission).length;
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
          description="Your teacher has not published any assignments for your classroom. New coursework will appear here."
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

                  <span className={`rounded-full px-3 py-1.5 text-[10px] font-bold ${
                    graded
                      ? "bg-[#EAF3EE] text-[#0B5D43]"
                      : submission
                        ? "bg-[#EEF5E8] text-[#668B2E]"
                        : "bg-[#FFF7E4] text-[#9A7600]"
                  }`}>
                    {graded ? "GRADED" : submission ? "SUBMITTED" : "NOT SUBMITTED"}
                  </span>
                </div>

                <h3 className="mt-4 text-lg font-extrabold text-[#17382E]">
                  {assignment.title}
                </h3>

                <p className="mt-1 text-xs text-[#87938D]">
                  {assignment.classroom_name || "Your classroom"} · {assignment.teacher_name || "Teacher"}
                </p>

                <p className="mt-3 line-clamp-3 whitespace-pre-wrap text-sm leading-6 text-[#718078]">
                  {assignment.instructions || "Complete the questions in this assignment."}
                </p>

                <div className="mt-4 flex flex-wrap gap-3 text-xs text-[#68766F]">
                  <span>{assignment.questions?.length || 0} questions</span>
                  <span>{assignment.total_marks} marks</span>
                  <span>Due: {formatDateTime(assignment.due_date)}</span>
                </div>

                {graded && (
                  <div className="mt-4 rounded-xl bg-[#F2F8F4] p-3">
                    <p className="text-xs font-semibold text-[#61756B]">Your result</p>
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

/* -------------------------------------------------------
   SCHOOL FEES
------------------------------------------------------- */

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

  const confirmedPayments = payments.filter((payment) => payment.status === "CONFIRMED");
  const pendingPayments = payments.filter((payment) => payment.status === "PENDING");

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

      setSuccess("Your M-Pesa payment request has been sent. Check your phone and enter your M-Pesa PIN.");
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
      <SectionHeader title="School Fees" description="View your allocated fees, confirmed payments and outstanding balance." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard icon={Wallet} label="Total allocated" value={formatCurrency(totalAllocated)} description="Fees assigned to your account" />
        <StatCard icon={CheckCircle2} label="Total paid" value={formatCurrency(totalPaid)} description="Confirmed payments only" />
        <StatCard icon={Clock3} label="Outstanding balance" value={formatCurrency(outstanding)} description="Remaining amount due" />
      </div>

      <div className="mt-6 rounded-2xl border border-[#E4E8E2] bg-white p-5 shadow-sm">
        <h2 className="font-bold text-[#17382E]">Make an M-Pesa payment</h2>
        <p className="mt-1 text-sm text-[#7A8982]">Enter the phone number that should receive the M-Pesa payment prompt.</p>

        {error && <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
        {success && <div className="mt-4 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800">{success}</div>}

        <form onSubmit={initiatePayment} className="mt-5 grid gap-4 md:grid-cols-3">
          <label className="text-sm font-semibold text-[#52635B]">
            M-Pesa phone number
            <input value={phoneNumber} onChange={(event) => setPhoneNumber(event.target.value)} placeholder="07XXXXXXXX" className="mt-2 w-full rounded-xl border border-[#DCE2DD] px-4 py-3 outline-none focus:border-[#0B5D43]" />
          </label>
          <label className="text-sm font-semibold text-[#52635B]">
            Amount (KES)
            <input type="number" min="1" max={outstanding} step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="Enter amount" className="mt-2 w-full rounded-xl border border-[#DCE2DD] px-4 py-3 outline-none focus:border-[#0B5D43]" />
          </label>
          <div className="flex items-end">
            <button type="submit" disabled={submitting || outstanding <= 0} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0B5D43] px-5 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">
              {submitting ? <Loader2 size={17} className="animate-spin" /> : <Wallet size={17} />}
              {submitting ? "Sending request..." : "Pay with M-Pesa"}
            </button>
          </div>
        </form>

        <p className="mt-3 text-xs text-[#89958F]">Payments remain pending until M-Pesa confirms the transaction. Pending and failed payments do not reduce your balance.</p>
      </div>

      <div className="mt-6 overflow-hidden rounded-2xl border border-[#E4E8E2] bg-white shadow-sm">
        <div className="border-b border-[#E9ECE7] px-5 py-4">
          <h2 className="font-bold text-[#17382E]">Payment history</h2>
          <p className="mt-1 text-xs text-[#87938D]">Receipts are available only for confirmed transactions.</p>
        </div>

        {!payments.length ? (
          <p className="px-5 py-10 text-center text-sm text-[#7A8982]">No payment transactions have been recorded.</p>
        ) : (
          <div className="divide-y divide-[#EEF0EC]">
            {payments.map((payment) => (
              <div key={payment.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="break-all text-sm font-bold text-[#294A3F]">
                    {payment.mpesa_receipt_number || payment.transaction_id || `Payment #${payment.id}`}
                  </p>
                  <p className="mt-1 text-xs text-[#89958F]">{formatDate(payment.paid_at || payment.updated_at)}</p>
                  <span className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold ${
                    payment.status === "CONFIRMED"
                      ? "bg-[#EAF3EE] text-[#0B5D43]"
                      : payment.status === "FAILED"
                        ? "bg-[#FFF0EE] text-[#B33A31]"
                        : "bg-[#FFF7E4] text-[#9A7600]"
                  }`}>
                    {payment.status}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
                  <p className="font-extrabold text-[#0B5D43]">{formatCurrency(payment.amount)}</p>
                  {payment.status === "CONFIRMED" && (
                    <button onClick={() => printFeeReceipt(payment, student, account)} className="rounded-xl bg-[#0B5D43] px-4 py-2.5 text-xs font-bold text-white">
                      Print receipt
                    </button>
                  )}
                  {payment.status === "PENDING" && <span className="text-xs text-[#9A7600]">Awaiting confirmation</span>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {pendingPayments.length > 0 && (
        <p className="mt-3 text-xs text-[#89958F]">{pendingPayments.length} payment request(s) awaiting M-Pesa confirmation.</p>
      )}
      <p className="mt-1 text-xs text-[#89958F]">{confirmedPayments.length} confirmed payment(s) on your account.</p>
    </div>
  );
}

/* -------------------------------------------------------
   STUDENT LEARNING STREAK
------------------------------------------------------- */

function StudentLearningStreak({ streak }) {
  const activeDates = useMemo(
    () =>
      new Set(
        (streak?.active_dates || []).map((date) =>
          typeof date === "string" ? date.slice(0, 10) : ""
        )
      ),
    [streak?.active_dates]
  );

  const calendarDays = useMemo(() => {
    const days = [];
    const today = new Date();

    for (let i = 29; i >= 0; i--) {
      const date = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate() - i
      );

      const dateKey = [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0"),
      ].join("-");

      days.push({
        key: dateKey,
        day: date.getDate(),
        active: activeDates.has(dateKey),
        isToday: i === 0,
      });
    }

    return days;
  }, [activeDates]);

  const currentStreak = Number(streak?.current_streak || 0);
  const longestStreak = Number(streak?.longest_streak || 0);
  const activeDays = Number(streak?.activity_days_last_30_days || 0);
  const nextMilestone = Number(streak?.next_milestone || 0);
  const todayActive = Boolean(streak?.today_active);

  return (
    <section className="overflow-hidden rounded-3xl border border-[#F0E4D2] bg-white shadow-sm">
      <div className="bg-gradient-to-r from-[#FFF7E9] to-[#FFFDF8] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FCE8C8] text-[#D97706]">
              <Flame size={27} />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#A87937]">
                Keep learning every day
              </p>
              <h2 className="text-xl font-extrabold text-[#17382E]">
                Your Learning Streak
              </h2>
            </div>
          </div>

          <span className={`rounded-full px-3 py-2 text-xs font-bold ${
            todayActive
              ? "bg-[#EAF3EE] text-[#0B5D43]"
              : "bg-white text-[#9A7600]"
          }`}>
            {todayActive ? "Today's activity completed" : "Submit an assignment to continue"}
          </span>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-[#F2E5D2] bg-white p-4">
            <div className="flex items-center gap-2 text-[#D97706]">
              <Flame size={19} />
              <span className="text-xs font-bold uppercase tracking-wide text-[#87938D]">
                Current streak
              </span>
            </div>
            <p className="mt-2 text-3xl font-extrabold text-[#17382E]">
              {currentStreak}
              <span className="ml-2 text-sm font-semibold text-[#89958F]">
                {currentStreak === 1 ? "day" : "days"}
              </span>
            </p>
            <p className="mt-1 text-xs text-[#89958F]">Consecutive active days</p>
          </div>

          <div className="rounded-2xl border border-[#E4E8E2] bg-white p-4">
            <div className="flex items-center gap-2 text-[#0B5D43]">
              <Award size={19} />
              <span className="text-xs font-bold uppercase tracking-wide text-[#87938D]">
                Longest streak
              </span>
            </div>
            <p className="mt-2 text-3xl font-extrabold text-[#17382E]">
              {longestStreak}
              <span className="ml-2 text-sm font-semibold text-[#89958F]">
                {longestStreak === 1 ? "day" : "days"}
              </span>
            </p>
            <p className="mt-1 text-xs text-[#89958F]">Your personal best</p>
          </div>

          <div className="rounded-2xl border border-[#E4E8E2] bg-white p-4">
            <div className="flex items-center gap-2 text-[#668B2E]">
              <CheckCircle2 size={19} />
              <span className="text-xs font-bold uppercase tracking-wide text-[#87938D]">
                Active days
              </span>
            </div>
            <p className="mt-2 text-3xl font-extrabold text-[#17382E]">
              {activeDays}
              <span className="ml-2 text-sm font-semibold text-[#89958F]">/ 30</span>
            </p>
            <p className="mt-1 text-xs text-[#89958F]">In the last 30 days</p>
          </div>
        </div>
      </div>

      <div className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-extrabold text-[#17382E]">Your activity calendar</h3>
            <p className="mt-1 text-xs text-[#89958F]">
              Each highlighted day represents a successful assignment submission.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-[#89958F]">
            <span className="h-3 w-3 rounded-sm bg-[#0B5D43]" />
            Active day
            <span className="ml-2 h-3 w-3 rounded-sm border border-[#DCE2DD] bg-[#F5F7F4]" />
            No activity
          </div>
        </div>

        <div className="mt-5 grid grid-cols-7 gap-2 sm:grid-cols-10">
          {calendarDays.map((day) => (
            <div
              key={day.key}
              title={`${day.key}${day.active ? " — Activity completed" : " — No activity"}`}
              className={`flex aspect-square min-w-0 items-center justify-center rounded-lg border text-xs font-semibold ${
                day.active
                  ? "border-[#0B5D43] bg-[#0B5D43] text-white"
                  : day.isToday
                    ? "border-[#D5A34D] bg-[#FFF7E9] text-[#9A7600]"
                    : "border-[#E8ECE7] bg-[#F7F9F6] text-[#9AA49F]"
              }`}
            >
              {day.day}
            </div>
          ))}
        </div>

        <div className="mt-5 flex flex-col gap-3 rounded-2xl bg-[#F7F9F6] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-bold text-[#294A3F]">
              {nextMilestone > 0
                ? `Next milestone: ${nextMilestone} days`
                : "Keep up the great work!"}
            </p>
            <p className="mt-1 text-xs text-[#7A8982]">
              {todayActive
                ? "You've completed today's learning activity. Come back tomorrow to keep your streak going."
                : "Submit an assignment today to record your learning activity."}
            </p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FCE8C8] text-[#D97706]">
            <Flame size={21} />
          </div>
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------
   OVERVIEW
------------------------------------------------------- */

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
  const masteryCounts = useMemo(() => ({
    EE: competencies.filter((item) => item.mastery_level === "EE").length,
    ME: competencies.filter((item) => item.mastery_level === "ME").length,
    AE: competencies.filter((item) => item.mastery_level === "AE").length,
    BE: competencies.filter((item) => item.mastery_level === "BE").length,
  }), [competencies]);

  const total = competencies.length;
  const mastered = masteryCounts.EE + masteryCounts.ME;
  const percentage = total ? Math.round((mastered / total) * 100) : 0;
  const account = getAccount(ledger);
  const submitted = assignments.filter((item) => item.my_submission).length;

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-[#0B5D43] p-6 text-white sm:p-8">
        <p className="text-xs font-bold uppercase tracking-widest text-[#B9D9CA]">Student Learning Workspace</p>
        <h1 className="mt-2 text-2xl font-extrabold">Welcome back, {student?.first_name || "Student"}.</h1>
        <p className="mt-3 text-sm text-[#D2E7DC]">Track your CBC progress, assignments, assessments, fee account and school updates.</p>
        <div className="mt-5 flex flex-wrap gap-2">
          {student?.grade && <span className="rounded-full bg-white/15 px-3 py-1.5 text-xs font-bold">{student.grade}</span>}
          {student?.admission_number && <span className="rounded-full bg-white/15 px-3 py-1.5 text-xs font-bold">{student.admission_number}</span>}
          {student?.classroom?.name && <span className="rounded-full bg-white/15 px-3 py-1.5 text-xs font-bold">{student.classroom.name}</span>}
        </div>
      </div>

      <StudentAIAssistant competencies={competencies} recommendations={recommendations} />

      <StudentLearningStreak streak={streak} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard icon={BarChart3} label="Mastery progress" value={`${percentage}%`} description={`${total} assessments recorded`} />
        <StatCard icon={GraduationCap} label="Learning areas" value={new Set(competencies.map((item) => item.learning_area)).size} description="Areas assessed" />
        <StatCard icon={ClipboardList} label="Assignments" value={assignments.length} description={`${submitted} submitted`} />
        <StatCard icon={Wallet} label="Outstanding fees" value={formatCurrency(account.outstanding_balance ?? account.balance ?? 0)} description="Remaining account balance" />
        <StatCard icon={Bell} label="Notifications" value={notifications.length} description="School updates" />
      </div>

      <div className="rounded-2xl border border-[#DCE9E1] bg-white p-5 shadow-sm">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-[#EAF3EE] p-3 text-[#0B5D43]">
              <ClipboardList size={22} />
            </div>
            <div>
              <h2 className="font-extrabold text-[#17382E]">My assignments</h2>
              <p className="mt-1 text-sm text-[#7A8982]">
                {assignments.length
                  ? `${assignments.length} published assignment(s) · ${submitted} submitted`
                  : "Your published assignments will appear here."}
              </p>
            </div>
          </div>
          <button
            onClick={onOpenAssignments}
            className="flex items-center justify-center gap-2 rounded-xl bg-[#0B5D43] px-5 py-3 text-sm font-bold text-white"
          >
            View assignments <ArrowRight size={16} />
          </button>
        </div>

        {assignments.slice(0, 3).map((assignment) => (
          <div key={assignment.id} className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#EEF0EC] pt-4">
            <div>
              <p className="text-sm font-bold text-[#294A3F]">{assignment.title}</p>
              <p className="mt-1 text-xs text-[#89958F]">
                {assignment.total_marks} marks · Due {formatDateTime(assignment.due_date)}
              </p>
            </div>
            <span className={`rounded-full px-3 py-1 text-[10px] font-bold ${
              assignment.my_submission
                ? "bg-[#EAF3EE] text-[#0B5D43]"
                : "bg-[#FFF7E4] text-[#9A7600]"
            }`}>
              {assignment.my_submission ? "SUBMITTED" : "TO DO"}
            </span>
          </div>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <div className="rounded-2xl border border-[#E4E8E2] bg-white p-5">
          <h2 className="font-bold text-[#17382E]">Learning progress</h2>
          <div className="mt-4 space-y-4">
            {Object.entries(LEARNING_AREAS).map(([code, label]) => {
              const records = competencies.filter((item) => item.learning_area === code);
              if (!records.length) return null;

              const achieved = records.filter((item) => ["EE", "ME"].includes(item.mastery_level)).length;
              const progress = Math.round((achieved / records.length) * 100);

              return (
                <div key={code}>
                  <div className="flex justify-between text-sm">
                    <span className="font-semibold text-[#294A3F]">{label}</span>
                    <span className="font-bold text-[#0B5D43]">{progress}%</span>
                  </div>
                  <div className="mt-2 h-2 rounded-full bg-[#E5EAE5]">
                    <div className="h-2 rounded-full bg-[#0B5D43]" style={{ width: `${progress}%` }} />
                  </div>
                </div>
              );
            })}
            {!competencies.length && <p className="text-sm text-[#7A8982]">No competency assessments recorded yet.</p>}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E4E8E2] bg-white p-5">
          <h2 className="font-bold text-[#17382E]">Mastery overview</h2>
          <div className="mt-4 space-y-3">
            {Object.entries(masteryCounts).map(([level, count]) => (
              <div key={level} className="flex items-center justify-between rounded-xl bg-[#FAFBF9] px-4 py-3">
                <div>
                  <p className="font-bold text-[#294A3F]">{level}</p>
                  <p className="text-xs text-[#89958F]">{MASTERY_LABELS[level]}</p>
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${MASTERY_STYLES[level]}`}>{count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E4E8E2] bg-white p-5">
          <h2 className="font-bold text-[#17382E]">Recent assessments</h2>
          <div className="mt-3 divide-y divide-[#EEF0EC]">
            {competencies.slice(0, 5).map((item) => (
              <div key={item.id} className="flex justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-bold text-[#294A3F]">{LEARNING_AREAS[item.learning_area] || item.learning_area}</p>
                  <p className="text-xs text-[#89958F]">{item.strand || "Assessment"}</p>
                </div>
                <span className={`h-fit rounded-full px-2 py-1 text-xs font-bold ${MASTERY_STYLES[item.mastery_level] || ""}`}>{item.mastery_level}</span>
              </div>
            ))}
            {!competencies.length && <p className="py-5 text-sm text-[#7A8982]">No assessments yet.</p>}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E4E8E2] bg-white p-5">
          <h2 className="font-bold text-[#17382E]">Personalised recommendations</h2>
          <div className="mt-3 divide-y divide-[#EEF0EC]">
            {recommendations.slice(0, 5).map((item, index) => (
              <div key={item.id || index} className="flex gap-3 py-3">
                <ArrowRight size={17} className="mt-1 text-[#0B5D43]" />
                <div>
                  <p className="text-sm font-bold text-[#294A3F]">{item.title || item.learning_area || "Learning recommendation"}</p>
                  <p className="mt-1 text-xs text-[#7A8982]">{item.description || item.reason || item.message || "Continue practising this area."}</p>
                </div>
              </div>
            ))}
            {!recommendations.length && <p className="py-5 text-sm text-[#7A8982]">No recommendations yet.</p>}
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E4E8E2] bg-white p-5">
          <h2 className="font-bold text-[#17382E]">Recent fee payments</h2>
          {payments.slice(0, 4).map((payment) => (
            <div key={payment.id} className="flex justify-between gap-3 border-b border-[#EEF0EC] py-3">
              <div>
                <p className="text-sm font-bold text-[#294A3F]">{payment.mpesa_receipt_number || payment.transaction_id || `Payment #${payment.id}`}</p>
                <p className="text-xs text-[#89958F]">{payment.status}</p>
              </div>
              <p className="font-bold text-[#0B5D43]">{formatCurrency(payment.amount)}</p>
            </div>
          ))}
          {!payments.length && <p className="mt-3 text-sm text-[#7A8982]">No fee payments yet.</p>}
        </div>

        <div className="rounded-2xl border border-[#E4E8E2] bg-white p-5">
          <h2 className="font-bold text-[#17382E]">Notifications</h2>
          {notifications.slice(0, 4).map((item) => (
            <div key={item.id} className="flex gap-3 border-b border-[#EEF0EC] py-3">
              <Bell size={17} className="mt-1 text-[#0B5D43]" />
              <div>
                <p className="text-sm font-bold text-[#294A3F]">{item.subject || "School notification"}</p>
                <p className="text-xs text-[#7A8982]">{item.message}</p>
              </div>
            </div>
          ))}
          {!notifications.length && <p className="mt-3 text-sm text-[#7A8982]">No notifications yet.</p>}
        </div>
      </div>

      <div className="rounded-2xl border border-[#DCE9E1] bg-[#F2F8F4] p-5">
        <h2 className="font-bold text-[#17382E]">Your adaptive learning profile</h2>
        <p className="mt-1 text-sm text-[#6F8078]">Insights generated from your competency history.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <span className="rounded-full bg-white px-3 py-2 text-xs font-semibold text-[#456057]">Interventions: {adaptiveProfile?.intervention_count || 0}</span>
          {adaptiveProfile?.overall_mastery && <span className="rounded-full bg-white px-3 py-2 text-xs font-semibold text-[#456057]">Overall mastery: {adaptiveProfile.overall_mastery}</span>}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------
   PROGRESS, ASSESSMENTS, RECOMMENDATIONS, NOTIFICATIONS
------------------------------------------------------- */

function StudentProgress({ competencies }) {
  const counts = {
    EE: competencies.filter((item) => item.mastery_level === "EE").length,
    ME: competencies.filter((item) => item.mastery_level === "ME").length,
    AE: competencies.filter((item) => item.mastery_level === "AE").length,
    BE: competencies.filter((item) => item.mastery_level === "BE").length,
  };

  const total = competencies.length;
  const percentage = total ? Math.round(((counts.EE + counts.ME) / total) * 100) : 0;

  return (
    <div>
      <SectionHeader title="My Progress" description="Track your CBC competency development across learning areas." />
      <div className="grid gap-4 md:grid-cols-3">
        <StatCard icon={BarChart3} label="Overall mastery" value={`${percentage}%`} description="EE + ME assessments" />
        <StatCard icon={BookOpenCheck} label="Assessments" value={total} description="Recorded competency records" />
        <StatCard icon={GraduationCap} label="Developing areas" value={counts.AE + counts.BE} description="Assessments needing attention" />
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Object.entries(counts).map(([level, count]) => (
          <div key={level} className="rounded-2xl border border-[#E4E8E2] bg-white p-5">
            <span className={`rounded-full px-3 py-1 text-xs font-bold ${MASTERY_STYLES[level]}`}>{level}</span>
            <p className="mt-4 text-2xl font-extrabold text-[#17382E]">{count}</p>
            <p className="mt-1 text-xs text-[#7A8982]">{MASTERY_LABELS[level]}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function StudentAssessments({ competencies }) {
  return (
    <div>
      <SectionHeader title="My Assessments" description="Review competency assessments recorded by your teachers." />
      {!competencies.length ? (
        <EmptyState title="No assessments yet" description="Your assessments will appear here when your teacher records learning evidence." />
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
                <tr key={item.id} className="border-t border-[#EEF0EC] text-sm">
                  <td className="p-4 font-semibold text-[#294A3F]">{LEARNING_AREAS[item.learning_area] || item.learning_area}</td>
                  <td className="p-4 text-[#68766F]">{item.strand || "—"}</td>
                  <td className="p-4"><span className={`rounded-full px-2 py-1 text-xs font-bold ${MASTERY_STYLES[item.mastery_level] || ""}`}>{item.mastery_level}</span></td>
                  <td className="p-4 text-[#68766F]">{formatDate(item.assessed_on)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function StudentRecommendations({ recommendations }) {
  return (
    <div>
      <SectionHeader title="Personalised Recommendations" description="Learning suggestions generated from your competency history." />
      {!recommendations.length ? (
        <EmptyState title="No recommendations yet" description="Recommendations will appear as more competency evidence is recorded." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {recommendations.map((item, index) => (
            <div key={item.id || index} className="rounded-2xl border border-[#E4E8E2] bg-white p-5">
              <h3 className="font-bold text-[#17382E]">{item.title || item.learning_area || "Learning recommendation"}</h3>
              <p className="mt-2 text-sm leading-6 text-[#718078]">{item.description || item.reason || item.message || "Continue practising this learning area."}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function StudentNotifications({ notifications }) {
  return (
    <div>
      <SectionHeader title="Notifications" description="Stay updated with important school and learning information." />
      {!notifications.length ? (
        <EmptyState title="No notifications" description="New school and learning notifications will appear here." />
      ) : (
        <div className="space-y-3">
          {notifications.map((item) => (
            <div key={item.id} className="rounded-2xl border border-[#E4E8E2] bg-white p-5">
              <h3 className="font-bold text-[#17382E]">{item.subject || "School notification"}</h3>
              <p className="mt-2 text-sm leading-6 text-[#718078]">{item.message || "You have a new notification."}</p>
              <p className="mt-2 text-xs text-[#98A39E]">{formatDate(item.sent_at || item.created_at)}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------
   MAIN STUDENT PORTAL
------------------------------------------------------- */

function StudentPortal({ section = "overview" }) {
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

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const studentResponse = await api.get("/students/me/");
      const studentData = studentResponse.data;

      if (!studentData?.id) {
        throw new Error("Your student account could not be found.");
      }

      let classroom = studentData.classroom;

      if (classroom && typeof classroom === "number") {
        const classroomResponse = await api.get(`/classrooms/${classroom}/`);
        classroom = classroomResponse.data;
      }

      const updatedStudent = { ...studentData, classroom: classroom || null };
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

      if (competencyResult.status === "fulfilled") {
        setCompetencies(getList(competencyResult.value.data));
      } else {
        setCompetencies([]);
      }

      if (ledgerResult.status === "fulfilled") {
        setLedger(ledgerResult.value.data);
      } else {
        setLedger(null);
      }

      if (paymentResult.status === "fulfilled") {
        setPayments(getList(paymentResult.value.data));
      } else {
        setPayments([]);
      }

      if (notificationResult.status === "fulfilled") {
        setNotifications(getList(notificationResult.value.data));
      } else {
        setNotifications([]);
      }

      if (assignmentResult.status === "fulfilled") {
        setAssignments(getList(assignmentResult.value.data));
      } else {
        setAssignments([]);
      }

      if (streakResult.status === "fulfilled") {
        setStreak(streakResult.value.data);
      } else {
        console.error("Learning streak could not be loaded:", streakResult.reason);
        setStreak(null);
      }

      const [adaptiveResult, recommendationsResult] = await Promise.allSettled([
        api.get(`/students/${studentData.id}/adaptive-profile/`),
        api.get(`/students/${studentData.id}/recommendations/`),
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
      setError(
        err.response?.data?.detail ||
        err.message ||
        "We could not load your workspace."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-center">
          <Loader2 size={30} className="mx-auto animate-spin text-[#0B5D43]" />
          <p className="mt-4 text-sm text-[#718078]">Loading your learning workspace...</p>
        </div>
      </div>
    );
  }

  if (error && !student) {
    return <ErrorState message={error} onRetry={loadWorkspace} />;
  }

  if (student && !student.classroom) {
    return (
      <ClassroomWaitingState
        student={student}
        onRefresh={loadWorkspace}
        refreshing={loading}
      />
    );
  }

  if (section === "progress") {
    return <StudentProgress competencies={competencies} />;
  }

  if (section === "assessments") {
    return <StudentAssessments competencies={competencies} />;
  }

  if (section === "assignments") {
    return (
      <StudentAssignments
        assignments={assignments}
        onRefresh={loadWorkspace}
      />
    );
  }

  if (section === "recommendations") {
    return <StudentRecommendations recommendations={recommendations} />;
  }

  if (section === "fees") {
    return (
      <StudentFees
        ledger={ledger}
        payments={payments}
        student={student}
        onRefresh={loadWorkspace}
      />
    );
  }

  if (section === "notifications") {
    return <StudentNotifications notifications={notifications} />;
  }

  return (
    <div className="space-y-5">
      {error && (
        <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="flex justify-end">
        <button
          onClick={loadWorkspace}
          className="flex items-center gap-2 rounded-xl border border-[#E1E6E1] bg-white px-4 py-2 text-xs font-semibold text-[#52635B]"
        >
          <RefreshCw size={15} /> Refresh workspace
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
