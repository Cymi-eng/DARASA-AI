
import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  DollarSign,
  Loader2,
  Phone,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  User,
  X,
  Wallet,
  ClipboardList,
} from "lucide-react";

import api from "../api";

const GRADES = [
  "PP1", "PP2",
  "G1", "G2", "G3", "G4", "G5", "G6",
];

const TERMS = ["TERM 1", "TERM 2", "TERM 3"];

const CURRENT_YEAR = String(new Date().getFullYear());

const EMPTY_PAYMENT_FORM = {
  student: "",
  amount: "",
  phone_number: "",
};

const EMPTY_ALLOCATION_FORM = {
  target_type: "classroom",
  classroom: "",
  grade: "",
  student: "",
  fee_name: "School Fees",
  academic_year: CURRENT_YEAR,
  term: "TERM 1",
  amount: "",
  due_date: "",
};

function getResults(data) {
  return Array.isArray(data) ? data : data?.results || [];
}

function getStudentName(student) {
  if (!student) return "Unknown student";

  if (typeof student === "object") {
    return (
      `${student.first_name || ""} ${student.last_name || ""}`.trim() ||
      student.full_name ||
      "Unknown student"
    );
  }

  return `Student #${student}`;
}

function getStudentById(studentId, students) {
  if (!studentId) return null;

  if (typeof studentId === "object") return studentId;

  return (
    students.find(
      (student) => String(student.id) === String(studentId)
    ) || null
  );
}

function getClassroomId(student) {
  if (!student) return "";

  if (student.classroom_id) {
    return String(student.classroom_id);
  }

  if (student.classroom && typeof student.classroom === "object") {
    return String(student.classroom.id || "");
  }

  if (student.classroom) {
    return String(student.classroom);
  }

  return "";
}

function getClassroomById(classroomId, classrooms) {
  if (!classroomId) return null;

  return classrooms.find(
    (classroom) => String(classroom.id) === String(classroomId)
  ) || null;
}

function formatCurrency(value) {
  const amount = Number(value || 0);

  return new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES",
    minimumFractionDigits: 2,
  }).format(amount);
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString("en-KE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getStatusClasses(status) {
  if (status === "CONFIRMED") {
    return "bg-[#EAF3EE] text-[#0B5D43]";
  }

  if (status === "PENDING") {
    return "bg-[#FFF7E4] text-[#9A7600]";
  }

  if (status === "FAILED") {
    return "bg-[#FFF0EE] text-[#B33A31]";
  }

  return "bg-[#F1F3EE] text-[#52645D]";
}

function extractErrorMessage(error, fallback) {
  const data = error?.response?.data;

  if (!data) return fallback;
  if (typeof data === "string") return data;
  if (data.detail) return data.detail;

  const messages = Object.entries(data).flatMap(([field, value]) => {
    if (Array.isArray(value)) {
      return value.map((message) => `${field}: ${message}`);
    }

    if (typeof value === "string") {
      return [`${field}: ${value}`];
    }

    return [];
  });

  return messages.length > 0 ? messages.join(" ") : fallback;
}

function Finance() {
  const [payments, setPayments] = useState([]);
  const [students, setStudents] = useState([]);
  const [classrooms, setClassrooms] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [ledgerEntries, setLedgerEntries] = useState([]);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [showAllocationForm, setShowAllocationForm] = useState(false);

  const [paymentForm, setPaymentForm] = useState(EMPTY_PAYMENT_FORM);
  const [allocationForm, setAllocationForm] = useState(
    EMPTY_ALLOCATION_FORM
  );

  async function loadFinanceData() {
    setLoading(true);
    setError("");

    try {
      const [
        paymentsResponse,
        studentsResponse,
        ledgerResponse,
        classroomsResponse,
        allocationsResponse,
      ] = await Promise.all([
        api.get("/fee-payments/", {
          params: { page_size: 100 },
        }),
        api.get("/students/", {
          params: { page_size: 100 },
        }),
        api.get("/fee-ledger/", {
          params: { page_size: 100 },
        }),
        api.get("/classrooms/", {
          params: { page_size: 100 },
        }),
        api.get("/fee-allocations/", {
          params: { page_size: 100 },
        }),
      ]);

      setPayments(getResults(paymentsResponse.data));
      setStudents(getResults(studentsResponse.data));
      setLedgerEntries(getResults(ledgerResponse.data));
      setClassrooms(getResults(classroomsResponse.data));
      setAllocations(getResults(allocationsResponse.data));
    } catch (requestError) {
      setError(
        extractErrorMessage(
          requestError,
          "Unable to load finance data."
        )
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadFinanceData();
  }, []);

  const filteredPayments = useMemo(() => {
    const query = search.trim().toLowerCase();

    return payments.filter((payment) => {
      const student = getStudentById(payment.student, students);

      const studentName = getStudentName(student);
      const admissionNumber = student?.admission_number || "";

      const matchesSearch =
        !query ||
        studentName.toLowerCase().includes(query) ||
        admissionNumber.toLowerCase().includes(query) ||
        String(payment.mpesa_receipt_number || "")
          .toLowerCase()
          .includes(query) ||
        String(payment.transaction_id || "")
          .toLowerCase()
          .includes(query) ||
        String(payment.phone_number || "")
          .toLowerCase()
          .includes(query);

      const matchesStatus =
        !statusFilter || payment.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [payments, students, search, statusFilter]);

  const filteredAllocations = useMemo(() => {
    return allocations.filter((allocation) => {
      const student = getStudentById(
        allocation.student,
        students
      );

      const classroom = getClassroomById(
        allocation.classroom,
        classrooms
      );

      const query = search.trim().toLowerCase();

      return (
        !query ||
        getStudentName(student).toLowerCase().includes(query) ||
        String(allocation.fee_name || "").toLowerCase().includes(query) ||
        String(classroom?.name || "").toLowerCase().includes(query) ||
        String(allocation.academic_year || "").includes(query)
      );
    });
  }, [allocations, students, classrooms, search]);

  const summary = useMemo(() => {
    const confirmed = payments.filter(
      (payment) => payment.status === "CONFIRMED"
    );

    const pending = payments.filter(
      (payment) => payment.status === "PENDING"
    );

    const failed = payments.filter(
      (payment) => payment.status === "FAILED"
    );

    const totalCollected = confirmed.reduce(
      (total, payment) => total + Number(payment.amount || 0),
      0
    );

    const totalAllocated = allocations.reduce(
      (total, allocation) =>
        total + Number(allocation.amount || 0),
      0
    );

    return {
      totalCollected,
      totalAllocated,
      outstandingBalance: Math.max(totalAllocated - totalCollected, 0),
      pendingCount: pending.length,
      failedCount: failed.length,
      transactionCount: payments.length,
    };
  }, [payments, allocations]);

  function updatePaymentField(field, value) {
    setPaymentForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function updateAllocationField(field, value) {
    setAllocationForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function openPaymentForm() {
    setPaymentForm(EMPTY_PAYMENT_FORM);
    setFormError("");
    setSuccessMessage("");
    setShowPaymentForm(true);
  }

  function closePaymentForm() {
    if (submitting) return;

    setShowPaymentForm(false);
    setPaymentForm(EMPTY_PAYMENT_FORM);
    setFormError("");
  }

  function openAllocationForm() {
    setAllocationForm(EMPTY_ALLOCATION_FORM);
    setFormError("");
    setSuccessMessage("");
    setShowAllocationForm(true);
  }

  function closeAllocationForm() {
    if (submitting) return;

    setShowAllocationForm(false);
    setAllocationForm(EMPTY_ALLOCATION_FORM);
    setFormError("");
  }

  async function handlePaymentSubmit(event) {
    event.preventDefault();

    setSubmitting(true);
    setFormError("");
    setSuccessMessage("");

    try {
      if (!paymentForm.student) {
        throw new Error("Please select a student.");
      }

      if (!paymentForm.amount || Number(paymentForm.amount) <= 0) {
        throw new Error("Enter a valid payment amount.");
      }

      if (!paymentForm.phone_number.trim()) {
        throw new Error("Please enter the M-Pesa phone number.");
      }

      const response = await api.post("/fee-payments/", {
        student: Number(paymentForm.student),
        amount: Number(paymentForm.amount),
        phone_number: paymentForm.phone_number.trim(),
      });

      setSuccessMessage(
        response.data?.message ||
        response.data?.detail ||
        "Payment request sent successfully."
      );

      setShowPaymentForm(false);
      setPaymentForm(EMPTY_PAYMENT_FORM);

      await loadFinanceData();
    } catch (requestError) {
      setFormError(
        requestError instanceof Error && !requestError.response
          ? requestError.message
          : extractErrorMessage(
              requestError,
              "Unable to initiate payment."
            )
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAllocationSubmit(event) {
    event.preventDefault();

    setSubmitting(true);
    setFormError("");
    setSuccessMessage("");

    try {
      const {
        target_type,
        classroom,
        grade,
        student,
        fee_name,
        academic_year,
        term,
        amount,
        due_date,
      } = allocationForm;

      if (!fee_name.trim()) {
        throw new Error("Please enter a fee name.");
      }

      if (!academic_year.trim()) {
        throw new Error("Please enter the academic year.");
      }

      if (!term) {
        throw new Error("Please select a term.");
      }

      if (!amount || Number(amount) <= 0) {
        throw new Error("Enter a valid fee amount greater than zero.");
      }

      const commonData = {
        fee_name: fee_name.trim(),
        academic_year: academic_year.trim(),
        term,
        amount: Number(amount).toFixed(2),
        due_date: due_date || null,
      };

      let response;

      if (target_type === "student") {
        if (!student) {
          throw new Error("Please select a student.");
        }

        const selectedStudent = getStudentById(student, students);
        const classroomId = getClassroomId(selectedStudent);

        if (!classroomId) {
          throw new Error(
            "This student has not been assigned to a classroom."
          );
        }

        if (
          selectedStudent?.approval_status &&
          selectedStudent.approval_status !== "APPROVED"
        ) {
          throw new Error(
            "Fees can only be allocated to approved students."
          );
        }

        response = await api.post("/fee-allocations/", {
          ...commonData,
          student: Number(student),
          classroom: Number(classroomId),
        });
      } else {
        const payload = {
          ...commonData,
          ...(target_type === "classroom"
            ? { classroom: Number(classroom) }
            : { grade }),
        };

        if (target_type === "classroom" && !classroom) {
          throw new Error("Please select a classroom.");
        }

        if (target_type === "grade" && !grade) {
          throw new Error("Please select a CBC grade.");
        }

        response = await api.post(
          "/fee-allocations/bulk/",
          payload
        );
      }

      const result = response.data || {};

      const message =
        target_type === "student"
          ? "Fee allocation created successfully."
          : `${result.message || "Fee allocation completed successfully."} ${result.students_allocated || 0} student(s) allocated. Total: ${formatCurrency(result.total_allocated || 0)}.`;

      setSuccessMessage(message);
      setShowAllocationForm(false);
      setAllocationForm(EMPTY_ALLOCATION_FORM);

      await loadFinanceData();
    } catch (requestError) {
      setFormError(
        requestError instanceof Error && !requestError.response
          ? requestError.message
          : extractErrorMessage(
              requestError,
              "Unable to create fee allocation."
            )
      );
    } finally {
      setSubmitting(false);
    }
  }

  const eligibleStudents = students.filter((student) => {
    const hasClassroom = Boolean(getClassroomId(student));

    const isApproved =
      !student.approval_status ||
      student.approval_status === "APPROVED";

    return hasClassroom && isApproved;
  });

  const selectedAllocationStudent = getStudentById(
    allocationForm.student,
    students
  );

  const selectedStudentClassroom = getClassroomById(
    getClassroomId(selectedAllocationStudent),
    classrooms
  );

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#0B5D43]">
            Finance Management
          </p>

          <h1 className="mt-2 text-2xl font-bold text-[#17382E]">
            Bursar Portal
          </h1>

          <p className="mt-1 text-sm text-[#7C8984]">
            Manage student fees, allocations, M-Pesa collections and financial records.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={loadFinanceData}
            disabled={loading}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[#DDE1DB] bg-white px-4 text-sm font-semibold text-[#405650] transition hover:bg-[#F7F8F4] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw
              size={17}
              className={loading ? "animate-spin" : ""}
            />
            Refresh
          </button>

          <button
            type="button"
            onClick={openAllocationForm}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[#0B5D43] bg-white px-5 text-sm font-semibold text-[#0B5D43] transition hover:bg-[#EAF3EE]"
          >
            <Plus size={18} />
            Allocate Fees
          </button>

          <button
            type="button"
            onClick={openPaymentForm}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#0B5D43] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#084A36]"
          >
            <Plus size={18} />
            Make Payment
          </button>
        </div>
      </div>

      {/* SUCCESS */}
      {successMessage && (
        <div className="flex items-start gap-3 rounded-xl border border-[#CFE4D8] bg-[#F0F8F3] p-4 text-sm text-[#0B5D43]">
          <CheckCircle2 size={19} className="mt-0.5 shrink-0" />
          <p>{successMessage}</p>
        </div>
      )}

      {/* ERROR */}
      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-[#F0D2CE] bg-[#FFF5F3] p-4 text-sm text-[#B33A31]">
          <AlertCircle size={19} className="mt-0.5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {/* SUMMARY */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <div className="rounded-2xl border border-[#E4E5DE] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EAF3EE] text-[#0B5D43]">
              <DollarSign size={21} />
            </div>
            <span className="text-xl font-bold text-[#17382E]">
              {formatCurrency(summary.totalCollected)}
            </span>
          </div>
          <p className="mt-5 text-sm font-semibold text-[#405650]">
            Total Collected
          </p>
          <p className="mt-1 text-xs text-[#8A9691]">
            Confirmed payments
          </p>
        </div>

        <div className="rounded-2xl border border-[#E4E5DE] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EAF3EE] text-[#0B5D43]">
              <Wallet size={21} />
            </div>
            <span className="text-xl font-bold text-[#17382E]">
              {formatCurrency(summary.totalAllocated)}
            </span>
          </div>
          <p className="mt-5 text-sm font-semibold text-[#405650]">
            Total Allocated
          </p>
          <p className="mt-1 text-xs text-[#8A9691]">
            Assigned school fees
          </p>
        </div>

        <div className="rounded-2xl border border-[#E4E5DE] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFF7E4] text-[#9A7600]">
              <Wallet size={21} />
            </div>
            <span className="text-xl font-bold text-[#17382E]">
              {formatCurrency(summary.outstandingBalance)}
            </span>
          </div>
          <p className="mt-5 text-sm font-semibold text-[#405650]">
            Outstanding (Estimated)
          </p>
          <p className="mt-1 text-xs text-[#8A9691]">
            Allocated fees less confirmed payments
          </p>
        </div>

        <div className="rounded-2xl border border-[#E4E5DE] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFF7E4] text-[#9A7600]">
              <Receipt size={21} />
            </div>
            <span className="text-2xl font-bold text-[#17382E]">
              {summary.pendingCount}
            </span>
          </div>
          <p className="mt-5 text-sm font-semibold text-[#405650]">
            Pending Payments
          </p>
          <p className="mt-1 text-xs text-[#8A9691]">
            Awaiting confirmation
          </p>
        </div>

        <div className="rounded-2xl border border-[#E4E5DE] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFF0EE] text-[#B33A31]">
              <AlertCircle size={21} />
            </div>
            <span className="text-2xl font-bold text-[#17382E]">
              {summary.failedCount}
            </span>
          </div>
          <p className="mt-5 text-sm font-semibold text-[#405650]">
            Failed Payments
          </p>
          <p className="mt-1 text-xs text-[#8A9691]">
            Payment attempts failed
          </p>
        </div>

        <div className="rounded-2xl border border-[#E4E5DE] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F3F4EF] text-[#0B5D43]">
              <CreditCard size={21} />
            </div>
            <span className="text-2xl font-bold text-[#17382E]">
              {summary.transactionCount}
            </span>
          </div>
          <p className="mt-5 text-sm font-semibold text-[#405650]">
            Transactions
          </p>
          <p className="mt-1 text-xs text-[#8A9691]">
            All recorded payments
          </p>
        </div>
      </div>

      {/* FEE ALLOCATIONS */}
      <div className="rounded-2xl border border-[#E4E5DE] bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-[#ECEDE8] p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-bold text-[#17382E]">
              Fee Allocations
            </h2>
            <p className="mt-1 text-xs text-[#8A9691]">
              Fees assigned to individual students and classrooms.
            </p>
          </div>

          <button
            type="button"
            onClick={openAllocationForm}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#0B5D43] px-4 text-sm font-semibold text-white transition hover:bg-[#084A36]"
          >
            <Plus size={17} />
            New Allocation
          </button>
        </div>

        {loading ? (
          <div className="flex min-h-40 items-center justify-center">
            <Loader2 size={26} className="animate-spin text-[#0B5D43]" />
          </div>
        ) : allocations.length === 0 ? (
          <div className="flex min-h-48 flex-col items-center justify-center px-6 text-center">
            <ClipboardList size={35} className="text-[#A0AAA5]" />
            <p className="mt-3 text-sm font-semibold text-[#405650]">
              No fee allocations yet
            </p>
            <p className="mt-1 text-xs text-[#8A9691]">
              Allocate fees to a classroom, grade or individual student.
            </p>
            <button
              type="button"
              onClick={openAllocationForm}
              className="mt-4 rounded-xl bg-[#0B5D43] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#084A36]"
            >
              Allocate Fees
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[950px]">
              <thead>
                <tr className="border-b border-[#ECEDE8] bg-[#FAFAF7] text-left">
                  {[
                    "Student",
                    "Classroom",
                    "Fee",
                    "Academic Year",
                    "Term",
                    "Amount",
                    "Due Date",
                  ].map((heading) => (
                    <th
                      key={heading}
                      className="px-5 py-4 text-xs font-bold uppercase tracking-[0.06em] text-[#8A9691]"
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF0EB]">
                {filteredAllocations.map((allocation) => {
                  const student = getStudentById(
                    allocation.student,
                    students
                  );

                  const classroom = getClassroomById(
                    allocation.classroom,
                    classrooms
                  );

                  return (
                    <tr
                      key={allocation.id}
                      className="transition hover:bg-[#FCFCF9]"
                    >
                      <td className="px-5 py-4">
                        <p className="text-sm font-semibold text-[#17382E]">
                          {allocation.student_name ||
                            getStudentName(student)}
                        </p>
                        <p className="mt-1 text-xs text-[#8A9691]">
                          {allocation.admission_number ||
                            student?.admission_number ||
                            "—"}
                        </p>
                      </td>
                      <td className="px-5 py-4 text-sm text-[#52645D]">
                        {allocation.classroom_name ||
                          classroom?.name ||
                          "—"}
                      </td>
                      <td className="px-5 py-4 text-sm font-medium text-[#405650]">
                        {allocation.fee_name}
                      </td>
                      <td className="px-5 py-4 text-sm text-[#52645D]">
                        {allocation.academic_year}
                      </td>
                      <td className="px-5 py-4 text-sm text-[#52645D]">
                        {allocation.term}
                      </td>
                      <td className="px-5 py-4 text-sm font-bold text-[#17382E]">
                        {formatCurrency(allocation.amount)}
                      </td>
                      <td className="px-5 py-4 text-sm text-[#52645D]">
                        {formatDate(allocation.due_date)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* PAYMENT TRANSACTIONS */}
      <div className="rounded-2xl border border-[#E4E5DE] bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-[#ECEDE8] p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-bold text-[#17382E]">
              Payment Transactions
            </h2>
            <p className="mt-1 text-xs text-[#8A9691]">
              M-Pesa and school fee payment records.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8A9691]"
              />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search payments..."
                className="h-11 w-full rounded-xl border border-[#DDE1DB] bg-white pl-10 pr-4 text-sm text-[#405650] outline-none focus:border-[#0B5D43] focus:ring-4 focus:ring-[#0B5D43]/10 sm:w-64"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="h-11 rounded-xl border border-[#DDE1DB] bg-white px-4 text-sm text-[#405650] outline-none focus:border-[#0B5D43] focus:ring-4 focus:ring-[#0B5D43]/10"
            >
              <option value="">All statuses</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="PENDING">Pending</option>
              <option value="FAILED">Failed</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="flex min-h-60 items-center justify-center">
            <Loader2 size={28} className="animate-spin text-[#0B5D43]" />
          </div>
        ) : filteredPayments.length === 0 ? (
          <div className="flex min-h-60 flex-col items-center justify-center px-6 text-center">
            <Receipt size={35} className="text-[#A0AAA5]" />
            <p className="mt-3 text-sm font-semibold text-[#405650]">
              No payment records found
            </p>
            <p className="mt-1 text-xs text-[#8A9691]">
              Try another search or make a new payment.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px]">
              <thead>
                <tr className="border-b border-[#ECEDE8] bg-[#FAFAF7] text-left">
                  {[
                    "Student",
                    "Amount",
                    "M-Pesa",
                    "Phone",
                    "Status",
                    "Date",
                  ].map((heading) => (
                    <th
                      key={heading}
                      className="px-6 py-4 text-xs font-bold uppercase tracking-[0.08em] text-[#8A9691]"
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-[#EEF0EB]">
                {filteredPayments.map((payment) => {
                  const student = getStudentById(
                    payment.student,
                    students
                  );

                  return (
                    <tr
                      key={payment.id}
                      className="transition hover:bg-[#FCFCF9]"
                    >
                      <td className="px-6 py-4">
                        <p className="text-sm font-semibold text-[#17382E]">
                          {getStudentName(student)}
                        </p>
                        <p className="mt-1 text-xs text-[#8A9691]">
                          {student?.admission_number ||
                            "No admission number"}
                        </p>
                      </td>

                      <td className="px-6 py-4">
                        <span className="text-sm font-bold text-[#17382E]">
                          {formatCurrency(payment.amount)}
                        </span>
                      </td>

                      <td className="px-6 py-4">
                        <p className="text-sm font-medium text-[#405650]">
                          {payment.mpesa_receipt_number ||
                            payment.transaction_id ||
                            "Pending"}
                        </p>
                      </td>

                      <td className="px-6 py-4 text-sm text-[#52645D]">
                        {payment.phone_number || "—"}
                      </td>

                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex rounded-full px-3 py-1.5 text-xs font-semibold ${getStatusClasses(
                            payment.status
                          )}`}
                        >
                          {payment.status || "UNKNOWN"}
                        </span>
                      </td>

                      <td className="px-6 py-4 text-sm text-[#52645D]">
                        {formatDate(
                          payment.paid_at || payment.created_at
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* LEDGER */}
      <div className="rounded-2xl border border-[#E4E5DE] bg-white shadow-sm">
        <div className="border-b border-[#ECEDE8] p-5">
          <h2 className="text-base font-bold text-[#17382E]">
            Recent Ledger Activity
          </h2>
          <p className="mt-1 text-xs text-[#8A9691]">
            Recorded financial movements.
          </p>
        </div>

        {ledgerEntries.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#8A9691]">
            No ledger entries found.
          </div>
        ) : (
          <div className="divide-y divide-[#EEF0EB]">
            {ledgerEntries.slice(0, 10).map((entry) => {
              const student = getStudentById(
                entry.student,
                students
              );

              return (
                <div
                  key={entry.id}
                  className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#17382E]">
                      {entry.description ||
                        entry.entry_type ||
                        "Ledger entry"}
                    </p>
                    <p className="mt-1 text-xs text-[#8A9691]">
                      {getStudentName(student)}
                      {entry.reference ? ` • ${entry.reference}` : ""}
                    </p>
                  </div>
                  <span className="text-sm font-bold text-[#0B5D43]">
                    {formatCurrency(entry.amount)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ALLOCATION MODAL */}
      {showAllocationForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#17382E]/45 p-4">
          <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#ECEDE8] p-5">
              <div>
                <h2 className="text-lg font-bold text-[#17382E]">
                  Allocate School Fees
                </h2>
                <p className="mt-1 text-xs text-[#8A9691]">
                  Assign fees to a student, classroom or grade.
                </p>
              </div>

              <button
                type="button"
                onClick={closeAllocationForm}
                disabled={submitting}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#7C8984] transition hover:bg-[#F3F4EF] disabled:opacity-50"
              >
                <X size={19} />
              </button>
            </div>

            <form
              onSubmit={handleAllocationSubmit}
              className="space-y-5 p-5"
            >
              {formError && (
                <div className="flex items-start gap-3 rounded-xl border border-[#F0D2CE] bg-[#FFF5F3] p-4 text-sm text-[#B33A31]">
                  <AlertCircle size={18} className="mt-0.5 shrink-0" />
                  <p>{formError}</p>
                </div>
              )}

              <div>
                <label className="mb-2 block text-sm font-semibold text-[#405650]">
                  Allocation Target
                </label>

                <select
                  value={allocationForm.target_type}
                  onChange={(event) =>
                    updateAllocationField(
                      "target_type",
                      event.target.value
                    )
                  }
                  disabled={submitting}
                  className="h-12 w-full rounded-xl border border-[#DDE1DB] bg-white px-4 text-sm text-[#405650] outline-none focus:border-[#0B5D43] focus:ring-4 focus:ring-[#0B5D43]/10"
                >
                  <option value="classroom">
                    Entire Classroom
                  </option>
                  <option value="grade">
                    Entire CBC Grade
                  </option>
                  <option value="student">
                    Individual Student
                  </option>
                </select>
              </div>

              {allocationForm.target_type === "classroom" && (
                <div>
                  <label className="mb-2 block text-sm font-semibold text-[#405650]">
                    Classroom *
                  </label>
                  <select
                    value={allocationForm.classroom}
                    onChange={(event) =>
                      updateAllocationField(
                        "classroom",
                        event.target.value
                      )
                    }
                    disabled={submitting}
                    className="h-12 w-full rounded-xl border border-[#DDE1DB] bg-white px-4 text-sm text-[#405650] outline-none focus:border-[#0B5D43] focus:ring-4 focus:ring-[#0B5D43]/10"
                  >
                    <option value="">Select classroom</option>
                    {classrooms.map((classroom) => (
                      <option key={classroom.id} value={classroom.id}>
                        {classroom.name} ({classroom.grade})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {allocationForm.target_type === "grade" && (
                <div>
                  <label className="mb-2 block text-sm font-semibold text-[#405650]">
                    CBC Grade *
                  </label>
                  <select
                    value={allocationForm.grade}
                    onChange={(event) =>
                      updateAllocationField("grade", event.target.value)
                    }
                    disabled={submitting}
                    className="h-12 w-full rounded-xl border border-[#DDE1DB] bg-white px-4 text-sm text-[#405650] outline-none focus:border-[#0B5D43] focus:ring-4 focus:ring-[#0B5D43]/10"
                  >
                    <option value="">Select grade</option>
                    {GRADES.map((grade) => (
                      <option key={grade} value={grade}>
                        {grade}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {allocationForm.target_type === "student" && (
                <div>
                  <label className="mb-2 block text-sm font-semibold text-[#405650]">
                    Student *
                  </label>
                  <select
                    value={allocationForm.student}
                    onChange={(event) =>
                      updateAllocationField("student", event.target.value)
                    }
                    disabled={submitting}
                    className="h-12 w-full rounded-xl border border-[#DDE1DB] bg-white px-4 text-sm text-[#405650] outline-none focus:border-[#0B5D43] focus:ring-4 focus:ring-[#0B5D43]/10"
                  >
                    <option value="">Select student</option>
                    {eligibleStudents.map((student) => (
                      <option key={student.id} value={student.id}>
                        {getStudentName(student)}
                        {student.admission_number
                          ? ` — ${student.admission_number}`
                          : ""}
                      </option>
                    ))}
                  </select>

                  {selectedAllocationStudent && (
                    <p className="mt-2 text-xs text-[#0B5D43]">
                      Assigned classroom:{" "}
                      {selectedStudentClassroom?.name || "Not found"}
                    </p>
                  )}
                </div>
              )}

              <div>
                <label className="mb-2 block text-sm font-semibold text-[#405650]">
                  Fee Name *
                </label>
                <input
                  type="text"
                  value={allocationForm.fee_name}
                  onChange={(event) =>
                    updateAllocationField("fee_name", event.target.value)
                  }
                  disabled={submitting}
                  placeholder="e.g. Tuition Fees"
                  className="h-12 w-full rounded-xl border border-[#DDE1DB] bg-white px-4 text-sm text-[#405650] outline-none focus:border-[#0B5D43] focus:ring-4 focus:ring-[#0B5D43]/10"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-[#405650]">
                    Academic Year *
                  </label>
                  <input
                    type="number"
                    min="2020"
                    max="2100"
                    value={allocationForm.academic_year}
                    onChange={(event) =>
                      updateAllocationField(
                        "academic_year",
                        event.target.value
                      )
                    }
                    disabled={submitting}
                    className="h-12 w-full rounded-xl border border-[#DDE1DB] bg-white px-4 text-sm text-[#405650] outline-none focus:border-[#0B5D43] focus:ring-4 focus:ring-[#0B5D43]/10"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-[#405650]">
                    Term *
                  </label>
                  <select
                    value={allocationForm.term}
                    onChange={(event) =>
                      updateAllocationField("term", event.target.value)
                    }
                    disabled={submitting}
                    className="h-12 w-full rounded-xl border border-[#DDE1DB] bg-white px-4 text-sm text-[#405650] outline-none focus:border-[#0B5D43] focus:ring-4 focus:ring-[#0B5D43]/10"
                  >
                    {TERMS.map((term) => (
                      <option key={term} value={term}>
                        {term}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-[#405650]">
                    Amount per Student (KES) *
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={allocationForm.amount}
                    onChange={(event) =>
                      updateAllocationField("amount", event.target.value)
                    }
                    disabled={submitting}
                    placeholder="e.g. 25000"
                    className="h-12 w-full rounded-xl border border-[#DDE1DB] bg-white px-4 text-sm text-[#405650] outline-none focus:border-[#0B5D43] focus:ring-4 focus:ring-[#0B5D43]/10"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-[#405650]">
                    Due Date
                  </label>
                  <input
                    type="date"
                    value={allocationForm.due_date}
                    onChange={(event) =>
                      updateAllocationField("due_date", event.target.value)
                    }
                    disabled={submitting}
                    className="h-12 w-full rounded-xl border border-[#DDE1DB] bg-white px-4 text-sm text-[#405650] outline-none focus:border-[#0B5D43] focus:ring-4 focus:ring-[#0B5D43]/10"
                  />
                </div>
              </div>

              {allocationForm.target_type === "classroom" && (
                <p className="rounded-xl bg-[#F3F7F3] p-3 text-xs leading-5 text-[#52645D]">
                  The fee will be allocated to all approved students
                  currently assigned to the selected classroom.
                </p>
              )}

              {allocationForm.target_type === "grade" && (
                <p className="rounded-xl bg-[#F3F7F3] p-3 text-xs leading-5 text-[#52645D]">
                  The fee will be allocated to all approved students
                  across classrooms in the selected grade.
                </p>
              )}

              {allocationForm.target_type === "student" && (
                <p className="rounded-xl bg-[#F3F7F3] p-3 text-xs leading-5 text-[#52645D]">
                  Only the selected student will receive this fee
                  allocation.
                </p>
              )}

              <div className="flex flex-col-reverse gap-3 border-t border-[#ECEDE8] pt-5 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeAllocationForm}
                  disabled={submitting}
                  className="h-11 rounded-xl border border-[#DDE1DB] px-5 text-sm font-semibold text-[#405650] transition hover:bg-[#F7F8F4] disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#0B5D43] px-6 text-sm font-semibold text-white transition hover:bg-[#084A36] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 size={17} className="animate-spin" />
                      Allocating...
                    </>
                  ) : (
                    <>
                      <Wallet size={17} />
                      Allocate Fees
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PAYMENT MODAL */}
      {showPaymentForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#17382E]/45 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#ECEDE8] p-5">
              <div>
                <h2 className="text-lg font-bold text-[#17382E]">
                  Make M-Pesa Payment
                </h2>
                <p className="mt-1 text-xs text-[#8A9691]">
                  Enter the payment details to initiate an STK Push.
                </p>
              </div>

              <button
                type="button"
                onClick={closePaymentForm}
                disabled={submitting}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#7C8984] transition hover:bg-[#F3F4EF] disabled:opacity-50"
              >
                <X size={19} />
              </button>
            </div>

            <form
              onSubmit={handlePaymentSubmit}
              className="space-y-5 p-5"
            >
              {formError && (
                <div className="flex items-start gap-3 rounded-xl border border-[#F0D2CE] bg-[#FFF5F3] p-4 text-sm text-[#B33A31]">
                  <AlertCircle size={18} className="mt-0.5 shrink-0" />
                  <p>{formError}</p>
                </div>
              )}

              <div>
                <label
                  htmlFor="payment_student"
                  className="mb-2 block text-sm font-semibold text-[#405650]"
                >
                  Student *
                </label>

                <div className="relative">
                  <User
                    size={17}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8A9691]"
                  />
                  <select
                    id="payment_student"
                    value={paymentForm.student}
                    onChange={(event) =>
                      updatePaymentField("student", event.target.value)
                    }
                    disabled={submitting}
                    className="h-12 w-full rounded-xl border border-[#DDE1DB] bg-white pl-10 pr-4 text-sm text-[#405650] outline-none focus:border-[#0B5D43] focus:ring-4 focus:ring-[#0B5D43]/10 disabled:bg-[#F4F5F1]"
                  >
                    <option value="">Select student</option>
                    {students.map((student) => (
                      <option key={student.id} value={student.id}>
                        {getStudentName(student)}
                        {student.admission_number
                          ? ` — ${student.admission_number}`
                          : ""}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="payment_amount"
                  className="mb-2 block text-sm font-semibold text-[#405650]"
                >
                  Amount (KES) *
                </label>
                <div className="relative">
                  <DollarSign
                    size={17}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8A9691]"
                  />
                  <input
                    id="payment_amount"
                    type="number"
                    min="1"
                    step="0.01"
                    value={paymentForm.amount}
                    onChange={(event) =>
                      updatePaymentField("amount", event.target.value)
                    }
                    disabled={submitting}
                    placeholder="e.g. 100"
                    className="h-12 w-full rounded-xl border border-[#DDE1DB] bg-white pl-10 pr-4 text-sm text-[#405650] outline-none placeholder:text-[#A0AAA5] focus:border-[#0B5D43] focus:ring-4 focus:ring-[#0B5D43]/10 disabled:bg-[#F4F5F1]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="payment_phone"
                  className="mb-2 block text-sm font-semibold text-[#405650]"
                >
                  M-Pesa Phone Number *
                </label>
                <div className="relative">
                  <Phone
                    size={17}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8A9691]"
                  />
                  <input
                    id="payment_phone"
                    type="tel"
                    value={paymentForm.phone_number}
                    onChange={(event) =>
                      updatePaymentField("phone_number", event.target.value)
                    }
                    disabled={submitting}
                    placeholder="e.g. 0712345678"
                    autoComplete="tel"
                    className="h-12 w-full rounded-xl border border-[#DDE1DB] bg-white pl-10 pr-4 text-sm text-[#405650] outline-none placeholder:text-[#A0AAA5] focus:border-[#0B5D43] focus:ring-4 focus:ring-[#0B5D43]/10 disabled:bg-[#F4F5F1]"
                  />
                </div>
                <p className="mt-2 text-xs text-[#8A9691]">
                  This number will receive the M-Pesa STK prompt.
                </p>
              </div>

              <div className="flex flex-col-reverse gap-3 border-t border-[#ECEDE8] pt-5 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closePaymentForm}
                  disabled={submitting}
                  className="h-11 rounded-xl border border-[#DDE1DB] px-5 text-sm font-semibold text-[#405650] transition hover:bg-[#F7F8F4] disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#0B5D43] px-6 text-sm font-semibold text-white transition hover:bg-[#084A36] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 size={17} className="animate-spin" />
                      Sending STK...
                    </>
                  ) : (
                    <>
                      <CreditCard size={17} />
                      Pay with M-Pesa
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Finance;