
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  Bell,
  BookOpenCheck,
  Bot,
  CheckCircle2,
  Clock3,
  GraduationCap,
  Loader2,
  RefreshCw,
  Send,
  Wallet,
  ClipboardList,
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
      <h1 className="text-xl font-extrabold text-[#17382E] sm:text-2xl">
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
    <div className="rounded-2xl border border-[#E4E8E2] bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-[#8A9691]">
            {label}
          </p>
          <p className="mt-3 text-2xl font-extrabold text-[#17382E]">
            {value}
          </p>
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
          Awaiting classroom assignment
        </h2>

        <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-[#7A8982]">
          Your teacher will assign you to a classroom. Your learning workspace
          will become available once the assignment is complete.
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
          {refreshing ? "Checking..." : "Check classroom assignment"}
        </button>
      </div>
    </div>
  );
}

function StudentAIAssistant({ student, competencies, recommendations }) {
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
    <div className="overflow-hidden rounded-3xl border border-[#DCE9E1] bg-white shadow-sm">
      <div className="bg-[#F2F8F4] p-5">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-[#0B5D43] p-3 text-white">
            <Bot size={22} />
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#0B5D43]">
              DARASA-AI
            </p>
            <h2 className="font-extrabold text-[#17382E]">
              Your learning assistant
            </h2>
            <p className="text-xs text-[#6F8078]">
              Ask about your learning progress and next steps.
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {[
            "What am I struggling with?",
            "What should I study today?",
            "How can I improve?",
          ].map((question) => (
            <button
              key={question}
              onClick={() => setMessage(question)}
              className="rounded-full border border-[#D7E4DC] bg-white px-3 py-2 text-xs font-semibold text-[#456057]"
            >
              {question}
            </button>
          ))}
        </div>
      </div>

      <div className="p-5">
        {error && (
          <p className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        {response && (
          <div className="mb-4 rounded-xl bg-[#F5F7F4] p-4">
            <p className="text-xs font-bold text-[#87938D]">
              DARASA-AI RESPONSE
            </p>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[#52635B]">
              {response.response}
            </p>
          </div>
        )}

        <form
          onSubmit={handleAsk}
          className="flex flex-col gap-3 sm:flex-row"
        >
          <input
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            placeholder="Ask DARASA-AI..."
            className="min-w-0 flex-1 rounded-xl border border-[#DCE2DD] px-4 py-3 text-sm outline-none focus:border-[#0B5D43]"
          />

          <button
            disabled={loading || !message.trim()}
            className="flex items-center justify-center gap-2 rounded-xl bg-[#0B5D43] px-5 py-3 text-sm font-bold text-white disabled:opacity-50"
          >
            {loading ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Send size={16} />
            )}
            Ask
          </button>
        </form>

        <p className="mt-3 text-xs text-[#9AA49F]">
          {competencies.length} competency records · {recommendations.length}{" "}
          recommendations
        </p>
      </div>
    </div>
  );
}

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

  const confirmedPayments = payments.filter(
    (payment) => payment.status === "CONFIRMED"
  );

  const pendingPayments = payments.filter(
    (payment) => payment.status === "PENDING"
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

      {pendingPayments.length > 0 && (
        <p className="mt-3 text-xs text-[#89958F]">
          {pendingPayments.length} payment request(s) awaiting M-Pesa
          confirmation.
        </p>
      )}

      <p className="mt-1 text-xs text-[#89958F]">
        {confirmedPayments.length} confirmed payment(s) on your account.
      </p>
    </div>
  );
}

function StudentOverview({
  student,
  competencies,
  recommendations,
  ledger,
  payments,
  notifications,
  adaptiveProfile,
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
  const percentage = total ? Math.round((mastered / total) * 100) : 0;
  const account = getAccount(ledger);

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-[#0B5D43] p-6 text-white sm:p-8">
        <p className="text-xs font-bold uppercase tracking-widest text-[#B9D9CA]">
          Student Learning Workspace
        </p>

        <h1 className="mt-2 text-2xl font-extrabold">
          Welcome back, {student?.first_name || "Student"}.
        </h1>

        <p className="mt-3 text-sm text-[#D2E7DC]">
          Track your CBC progress, assignments, assessments, fee account and
          school updates.
        </p>

        <div className="mt-5 flex flex-wrap gap-2">
          {student?.grade && (
            <span className="rounded-full bg-white/15 px-3 py-1.5 text-xs font-bold">
              {student.grade}
            </span>
          )}

          {student?.admission_number && (
            <span className="rounded-full bg-white/15 px-3 py-1.5 text-xs font-bold">
              {student.admission_number}
            </span>
          )}

          {student?.classroom?.name && (
            <span className="rounded-full bg-white/15 px-3 py-1.5 text-xs font-bold">
              {student.classroom.name}
            </span>
          )}
        </div>
      </div>

      <StudentAIAssistant
        student={student}
        competencies={competencies}
        recommendations={recommendations}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={BarChart3}
          label="Mastery progress"
          value={`${percentage}%`}
          description={`${total} assessments recorded`}
        />

        <StatCard
          icon={GraduationCap}
          label="Learning areas"
          value={new Set(competencies.map((item) => item.learning_area)).size}
          description="Areas assessed"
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
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <div className="rounded-2xl border border-[#E4E8E2] bg-white p-5">
          <h2 className="font-bold text-[#17382E]">Learning progress</h2>

          <div className="mt-4 space-y-4">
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
                  <div className="flex justify-between text-sm">
                    <span className="font-semibold text-[#294A3F]">
                      {label}
                    </span>
                    <span className="font-bold text-[#0B5D43]">
                      {progress}%
                    </span>
                  </div>

                  <div className="mt-2 h-2 rounded-full bg-[#E5EAE5]">
                    <div
                      className="h-2 rounded-full bg-[#0B5D43]"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              );
            })}

            {!competencies.length && (
              <p className="text-sm text-[#7A8982]">
                No competency assessments recorded yet.
              </p>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E4E8E2] bg-white p-5">
          <h2 className="font-bold text-[#17382E]">Mastery overview</h2>

          <div className="mt-4 space-y-3">
            {Object.entries(masteryCounts).map(([level, count]) => (
              <div
                key={level}
                className="flex items-center justify-between rounded-xl bg-[#FAFBF9] px-4 py-3"
              >
                <div>
                  <p className="font-bold text-[#294A3F]">{level}</p>
                  <p className="text-xs text-[#89958F]">
                    {MASTERY_LABELS[level]}
                  </p>
                </div>

                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ${MASTERY_STYLES[level]}`}
                >
                  {count}
                </span>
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
              <div
                key={item.id}
                className="flex justify-between gap-3 py-3"
              >
                <div>
                  <p className="text-sm font-bold text-[#294A3F]">
                    {LEARNING_AREAS[item.learning_area] ||
                      item.learning_area}
                  </p>
                  <p className="text-xs text-[#89958F]">
                    {item.strand || "Assessment"}
                  </p>
                </div>

                <span
                  className={`h-fit rounded-full px-2 py-1 text-xs font-bold ${MASTERY_STYLES[item.mastery_level] || ""}`}
                >
                  {item.mastery_level}
                </span>
              </div>
            ))}

            {!competencies.length && (
              <p className="py-5 text-sm text-[#7A8982]">
                No assessments yet.
              </p>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E4E8E2] bg-white p-5">
          <h2 className="font-bold text-[#17382E]">
            Personalised recommendations
          </h2>

          <div className="mt-3 divide-y divide-[#EEF0EC]">
            {recommendations.slice(0, 5).map((item, index) => (
              <div key={item.id || index} className="flex gap-3 py-3">
                <ArrowRight size={17} className="mt-1 text-[#0B5D43]" />

                <div>
                  <p className="text-sm font-bold text-[#294A3F]">
                    {item.title ||
                      item.learning_area ||
                      "Learning recommendation"}
                  </p>

                  <p className="mt-1 text-xs text-[#7A8982]">
                    {item.description ||
                      item.reason ||
                      item.message ||
                      "Continue practising this area."}
                  </p>
                </div>
              </div>
            ))}

            {!recommendations.length && (
              <p className="py-5 text-sm text-[#7A8982]">
                No recommendations yet.
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E4E8E2] bg-white p-5">
          <h2 className="font-bold text-[#17382E]">Recent fee payments</h2>

          {payments.slice(0, 4).map((payment) => (
            <div
              key={payment.id}
              className="flex justify-between gap-3 border-b border-[#EEF0EC] py-3"
            >
              <div>
                <p className="text-sm font-bold text-[#294A3F]">
                  {payment.mpesa_receipt_number ||
                    payment.transaction_id ||
                    `Payment #${payment.id}`}
                </p>
                <p className="text-xs text-[#89958F]">{payment.status}</p>
              </div>

              <p className="font-bold text-[#0B5D43]">
                {formatCurrency(payment.amount)}
              </p>
            </div>
          ))}

          {!payments.length && (
            <p className="mt-3 text-sm text-[#7A8982]">
              No fee payments yet.
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-[#E4E8E2] bg-white p-5">
          <h2 className="font-bold text-[#17382E]">Notifications</h2>

          {notifications.slice(0, 4).map((item) => (
            <div
              key={item.id}
              className="flex gap-3 border-b border-[#EEF0EC] py-3"
            >
              <Bell size={17} className="mt-1 text-[#0B5D43]" />

              <div>
                <p className="text-sm font-bold text-[#294A3F]">
                  {item.subject || "School notification"}
                </p>
                <p className="text-xs text-[#7A8982]">{item.message}</p>
              </div>
            </div>
          ))}

          {!notifications.length && (
            <p className="mt-3 text-sm text-[#7A8982]">
              No notifications yet.
            </p>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-[#DCE9E1] bg-[#F2F8F4] p-5">
        <h2 className="font-bold text-[#17382E]">
          Your adaptive learning profile
        </h2>

        <p className="mt-1 text-sm text-[#6F8078]">
          Insights generated from your competency history.
        </p>

        <div className="mt-3 flex flex-wrap gap-2">
          <span className="rounded-full bg-white px-3 py-2 text-xs font-semibold text-[#456057]">
            Interventions: {adaptiveProfile?.intervention_count || 0}
          </span>

          {adaptiveProfile?.overall_mastery && (
            <span className="rounded-full bg-white px-3 py-2 text-xs font-semibold text-[#456057]">
              Overall mastery: {adaptiveProfile.overall_mastery}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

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
                      className={`rounded-full px-2 py-1 text-xs font-bold ${MASTERY_STYLES[item.mastery_level] || ""}`}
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

/* =========================================================
   STUDENT ASSIGNMENTS
========================================================= */

function StudentAssignments({ assignments, onRefresh }) {
  const [answers, setAnswers] = useState({});
  const [submittingId, setSubmittingId] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function submitAssignment(assignment) {
    const questions = assignment.questions || [];
    const currentAnswers = answers[assignment.id] || {};

    const missing = questions.filter(
      (question) =>
        !String(currentAnswers[question.id] || "").trim()
    );

    if (missing.length) {
      setError("Please answer all questions before submitting.");
      setSuccess("");
      return;
    }

    if (
      !window.confirm(
        `Are you sure you want to submit "${assignment.title}"?`
      )
    ) {
      return;
    }

    setSubmittingId(assignment.id);
    setError("");
    setSuccess("");

    try {
      await api.post(`/assignments/${assignment.id}/submit/`, {
        answers: currentAnswers,
      });

      setSuccess(
        `"${assignment.title}" was submitted successfully.`
      );

      setAnswers((previous) => ({
        ...previous,
        [assignment.id]: {},
      }));

      await onRefresh();
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.response?.data?.answers ||
          "Unable to submit your assignment. Please try again."
      );
    } finally {
      setSubmittingId(null);
    }
  }

  return (
    <div>
      <SectionHeader
        title="My Assignments"
        description="Complete your classroom assignments and review your teacher's feedback."
      />

      {error && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {success && (
        <div className="mb-4 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800">
          {success}
        </div>
      )}

      {!assignments.length ? (
        <EmptyState
          title="No assignments available"
          description="Your teacher has not published any assignments for your classroom yet."
        />
      ) : (
        <div className="space-y-5">
          {assignments.map((assignment) => {
            const submission = assignment.my_submission;
            const questions = assignment.questions || [];
            const alreadySubmitted = Boolean(submission);

            const deadlinePassed =
              assignment.due_date &&
              new Date(assignment.due_date) < new Date();

            const canSubmit =
              !deadlinePassed || assignment.allow_late_submission;

            return (
              <div
                key={assignment.id}
                className="overflow-hidden rounded-2xl border border-[#E4E8E2] bg-white shadow-sm"
              >
                <div className="border-b border-[#EEF0EC] bg-[#F7FAF7] p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-extrabold text-[#17382E]">
                        {assignment.title}
                      </h2>

                      <p className="mt-1 text-sm text-[#718078]">
                        {assignment.classroom_name || "Your classroom"}
                        {assignment.classroom_grade
                          ? ` · ${assignment.classroom_grade}`
                          : ""}
                      </p>
                    </div>

                    <span
                      className={`rounded-full px-3 py-1.5 text-xs font-bold ${
                        submission?.status === "GRADED"
                          ? "bg-[#EAF3EE] text-[#0B5D43]"
                          : submission
                            ? "bg-[#FFF7E4] text-[#9A7600]"
                            : "bg-[#EEF5E8] text-[#668B2E]"
                      }`}
                    >
                      {submission?.status === "GRADED"
                        ? "Graded"
                        : submission
                          ? "Submitted"
                          : "Not submitted"}
                    </span>
                  </div>

                  <p className="mt-4 text-sm leading-6 text-[#52635B]">
                    {assignment.instructions}
                  </p>

                  <div className="mt-4 flex flex-wrap gap-4 text-xs text-[#7A8982]">
                    <span>
                      <strong>Total marks:</strong>{" "}
                      {assignment.total_marks}
                    </span>

                    <span>
                      <strong>Teacher:</strong>{" "}
                      {assignment.teacher_name || "Your teacher"}
                    </span>

                    <span>
                      <strong>Deadline:</strong>{" "}
                      {formatDate(assignment.due_date)}
                    </span>
                  </div>
                </div>

                <div className="space-y-5 p-5">
                  {questions.map((question, index) => (
                    <div
                      key={question.id}
                      className="rounded-xl border border-[#E8ECE8] p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-sm font-bold leading-6 text-[#294A3F]">
                          {index + 1}. {question.question}
                        </p>

                        <span className="shrink-0 rounded-full bg-[#F2F8F4] px-2.5 py-1 text-xs font-bold text-[#0B5D43]">
                          {question.marks} marks
                        </span>
                      </div>

                      {alreadySubmitted ? (
                        <div className="mt-3 rounded-lg bg-[#F7FAF7] p-3">
                          <p className="mb-1 text-xs font-bold uppercase text-[#89958F]">
                            Your answer
                          </p>

                          <p className="whitespace-pre-wrap text-sm leading-6 text-[#52635B]">
                            {submission.answers?.[question.id] ||
                              "No answer recorded"}
                          </p>
                        </div>
                      ) : (
                        <textarea
                          rows={3}
                          value={
                            answers[assignment.id]?.[question.id] || ""
                          }
                          onChange={(event) =>
                            setAnswers((previous) => ({
                              ...previous,
                              [assignment.id]: {
                                ...(previous[assignment.id] || {}),
                                [question.id]: event.target.value,
                              },
                            }))
                          }
                          placeholder="Write your answer here..."
                          className="mt-3 w-full rounded-xl border border-[#DCE2DD] px-4 py-3 text-sm text-[#294A3F] outline-none focus:border-[#0B5D43]"
                        />
                      )}
                    </div>
                  ))}

                  {!questions.length && (
                    <p className="text-sm text-[#7A8982]">
                      Your teacher has not added any questions to this
                      assignment.
                    </p>
                  )}

                  {!alreadySubmitted && (
                    <div>
                      {deadlinePassed && !assignment.allow_late_submission && (
                        <p className="mb-3 text-sm font-semibold text-red-600">
                          The submission deadline has passed.
                        </p>
                      )}

                      <button
                        onClick={() => submitAssignment(assignment)}
                        disabled={
                          submittingId === assignment.id ||
                          !questions.length ||
                          !canSubmit
                        }
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0B5D43] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#084A36] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                      >
                        {submittingId === assignment.id ? (
                          <Loader2 size={17} className="animate-spin" />
                        ) : (
                          <Send size={17} />
                        )}

                        {submittingId === assignment.id
                          ? "Submitting..."
                          : "Submit assignment"}
                      </button>
                    </div>
                  )}

                  {alreadySubmitted && (
                    <div className="rounded-xl bg-[#F2F8F4] p-4">
                      <div className="flex items-center gap-2 text-sm font-bold text-[#0B5D43]">
                        <CheckCircle2 size={17} />
                        Assignment submitted
                      </div>

                      <p className="mt-2 text-xs text-[#718078]">
                        Submitted on:{" "}
                        {formatDate(submission.submitted_at)}
                      </p>

                      {submission.status === "GRADED" && (
                        <div className="mt-4 border-t border-[#DCE9E1] pt-4">
                          <p className="text-xs font-bold uppercase tracking-wide text-[#718078]">
                            Teacher's assessment
                          </p>

                          <p className="mt-2 text-2xl font-extrabold text-[#0B5D43]">
                            {submission.marks_awarded} /{" "}
                            {assignment.total_marks}
                          </p>

                          <p className="mt-3 text-sm font-bold text-[#294A3F]">
                            Teacher feedback
                          </p>

                          <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-[#52635B]">
                            {submission.feedback ||
                              "No written feedback provided."}
                          </p>

                          <p className="mt-2 text-xs text-[#89958F]">
                            Graded on: {formatDate(submission.graded_at)}
                          </p>
                        </div>
                      )}

                      {submission.status !== "GRADED" && (
                        <p className="mt-3 text-sm text-[#7A8982]">
                          Your teacher has received your work. Your marks
                          and feedback will appear here after grading.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* =========================================================
   MAIN STUDENT PORTAL
========================================================= */

function StudentPortal({ section = "overview" }) {
  const [student, setStudent] = useState(null);
  const [competencies, setCompetencies] = useState([]);
  const [ledger, setLedger] = useState(null);
  const [payments, setPayments] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [adaptiveProfile, setAdaptiveProfile] = useState(null);
  const [assignments, setAssignments] = useState([]);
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
        return;
      }

      const [
        competencyResult,
        ledgerResult,
        paymentResult,
        notificationResult,
        assignmentResult,
      ] = await Promise.all([
        api.get("/competencies/"),
        api.get("/fee-ledger/summary/"),
        api.get("/fee-payments/"),
        api.get("/notifications/"),

        api.get("/assignments/").catch((err) => {
          console.error("Could not load assignments:", err);
          return { data: [] };
        }),
      ]);

      setCompetencies(getList(competencyResult.data));
      setLedger(ledgerResult.data);
      setPayments(getList(paymentResult.data));
      setNotifications(getList(notificationResult.data));
      setAssignments(getList(assignmentResult.data));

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
      <ErrorState message={error} onRetry={loadWorkspace} />
    );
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
    return (
      <StudentRecommendations
        recommendations={recommendations}
      />
    );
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
    return (
      <StudentNotifications notifications={notifications} />
    );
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
      />
    </div>
  );
}

export default StudentPortal;
