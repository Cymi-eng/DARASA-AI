
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Loader2,
  Pencil,
  Search,
  Users,
  X,
} from "lucide-react";

import api from "../api";
import { useAuth } from "../context/AuthContext.jsx";

const PAGE_SIZE = 15;

const GRADES = [
  { value: "PP1", label: "PP1" },
  { value: "PP2", label: "PP2" },
  { value: "G1", label: "Grade 1" },
  { value: "G2", label: "Grade 2" },
  { value: "G3", label: "Grade 3" },
  { value: "G4", label: "Grade 4" },
  { value: "G5", label: "Grade 5" },
  { value: "G6", label: "Grade 6" },
];

const EMPTY_FORM = {
  first_name: "",
  last_name: "",
  admission_number: "",
  grade: "",
  date_of_birth: "",
  guardian_name: "",
  guardian_phone: "",
  classroom: "",
};

function getRole(user) {
  return String(
    user?.role ??
      user?.profile?.role ??
      user?.user_profile?.role ??
      user?.userprofile?.role ??
      ""
  ).toUpperCase();
}

function getGradeLabel(value) {
  return (
    GRADES.find((grade) => grade.value === value)?.label ||
    value ||
    "—"
  );
}

function getStudentName(student) {
  return [student?.first_name, student?.last_name]
    .filter(Boolean)
    .join(" ");
}

function getClassroomId(student) {
  if (!student?.classroom) return "";

  if (typeof student.classroom === "object") {
    return String(student.classroom.id ?? "");
  }

  return String(student.classroom);
}

function getRequestedClassroomId(student) {
  if (!student?.requested_classroom) return "";

  if (typeof student.requested_classroom === "object") {
    return String(student.requested_classroom.id ?? "");
  }

  return String(student.requested_classroom);
}

function getClassroomName(student, classrooms = []) {
  if (
    typeof student?.classroom === "object" &&
    student.classroom
  ) {
    return student.classroom.name || "Not assigned";
  }

  const classroomId = getClassroomId(student);

  if (!classroomId) {
    return "Awaiting assignment";
  }

  const classroom = classrooms.find(
    (item) => String(item.id) === classroomId
  );

  return (
    classroom?.name ||
    student?.classroom_name ||
    "Classroom unavailable"
  );
}

function getRequestedClassroomName(student, classrooms = []) {
  if (
    typeof student?.requested_classroom === "object" &&
    student.requested_classroom
  ) {
    return (
      student.requested_classroom.name ||
      "Requested classroom"
    );
  }

  const classroomId = getRequestedClassroomId(student);

  if (!classroomId) {
    return "No classroom requested";
  }

  const classroom = classrooms.find(
    (item) => String(item.id) === classroomId
  );

  return classroom?.name || "Requested classroom";
}

function getApprovalStatus(student) {
  return String(student?.approval_status ?? "").toUpperCase();
}

function getStudentInitials(student) {
  const first = student?.first_name?.charAt(0) || "";
  const last = student?.last_name?.charAt(0) || "";

  return `${first}${last}`.toUpperCase() || "ST";
}

function extractErrorMessage(error, fallback) {
  const data = error?.response?.data;

  if (!data) return fallback;
  if (typeof data === "string") return data;
  if (data.detail) return data.detail;

  const messages = Object.entries(data).flatMap(([field, value]) => {
    if (Array.isArray(value)) {
      return value.map((message) =>
        field === "non_field_errors"
          ? String(message)
          : `${field.replaceAll("_", " ")}: ${message}`
      );
    }

    if (typeof value === "string") {
      return [
        field === "non_field_errors"
          ? value
          : `${field.replaceAll("_", " ")}: ${value}`,
      ];
    }

    return [];
  });

  return messages.length > 0 ? messages.join(" ") : fallback;
}

function getPageNumbers(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const pages = new Set([
    1,
    totalPages,
    currentPage - 1,
    currentPage,
    currentPage + 1,
  ]);

  if (currentPage <= 3) {
    pages.add(2);
    pages.add(3);
    pages.add(4);
  }

  if (currentPage >= totalPages - 2) {
    pages.add(totalPages - 1);
    pages.add(totalPages - 2);
    pages.add(totalPages - 3);
  }

  const sorted = [...pages]
    .filter((page) => page >= 1 && page <= totalPages)
    .sort((a, b) => a - b);

  const result = [];

  sorted.forEach((page, index) => {
    if (index > 0 && page - sorted[index - 1] > 1) {
      result.push(`ellipsis-${page}`);
    }

    result.push(page);
  });

  return result;
}

function Pagination({
  currentPage,
  totalPages,
  totalItems,
  showingFrom,
  showingTo,
  onPageChange,
}) {
  const pageNumbers = getPageNumbers(currentPage, totalPages);

  return (
    <div className="flex flex-col gap-3 border-t border-[#E9E8E1] bg-[#FAFAF7] px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-[#71807A]">
        Showing{" "}
        <span className="font-semibold text-[#17382E]">
          {showingFrom}–{showingTo}
        </span>{" "}
        of{" "}
        <span className="font-semibold text-[#17382E]">
          {totalItems}
        </span>{" "}
        students
      </p>

      {totalPages > 1 && (
        <nav
          aria-label="Students pagination"
          className="flex items-center gap-1.5"
        >
          <button
            type="button"
            onClick={() => onPageChange(currentPage - 1)}
            disabled={currentPage === 1}
            aria-label="Previous page"
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#DDE1DB] bg-white px-3 text-xs font-semibold text-[#405650] transition hover:border-[#0B5D43] hover:bg-[#EAF3EE] hover:text-[#0B5D43] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft size={16} />
            <span className="hidden sm:inline">Previous</span>
          </button>

          <div className="hidden items-center gap-1.5 sm:flex">
            {pageNumbers.map((page) =>
              typeof page === "string" ? (
                <span
                  key={page}
                  className="px-1 text-sm text-[#9AA49F]"
                >
                  …
                </span>
              ) : (
                <button
                  key={page}
                  type="button"
                  onClick={() => onPageChange(page)}
                  aria-current={
                    page === currentPage ? "page" : undefined
                  }
                  className={`h-9 min-w-9 rounded-lg border px-3 text-xs font-semibold transition ${
                    page === currentPage
                      ? "border-[#0B5D43] bg-[#0B5D43] text-white"
                      : "border-[#DDE1DB] bg-white text-[#405650] hover:border-[#0B5D43] hover:bg-[#EAF3EE] hover:text-[#0B5D43]"
                  }`}
                >
                  {page}
                </button>
              )
            )}
          </div>

          <span className="px-2 text-xs font-semibold text-[#52645D] sm:hidden">
            Page {currentPage} of {totalPages}
          </span>

          <button
            type="button"
            onClick={() => onPageChange(currentPage + 1)}
            disabled={currentPage === totalPages}
            aria-label="Next page"
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#DDE1DB] bg-white px-3 text-xs font-semibold text-[#405650] transition hover:border-[#0B5D43] hover:bg-[#EAF3EE] hover:text-[#0B5D43] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <span className="hidden sm:inline">Next</span>
            <ChevronRight size={16} />
          </button>
        </nav>
      )}
    </div>
  );
}

function Students() {
  const { user } = useAuth();

  const role = getRole(user);
  const isTeacher = role === "TEACHER";

  const [students, setStudents] = useState([]);
  const [classrooms, setClassrooms] = useState([]);

  const [loading, setLoading] = useState(true);
  const [classroomsLoading, setClassroomsLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [approvingStudentId, setApprovingStudentId] = useState(null);

  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [search, setSearch] = useState("");
  const [gradeFilter, setGradeFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  const [showForm, setShowForm] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const directoryRef = useRef(null);

  async function loadStudents() {
    setLoading(true);
    setError("");

    try {
      const response = await api.get("/students/", {
        params: {
          ...(gradeFilter ? { grade: gradeFilter } : {}),
          page_size: 1000,
        },
      });

      const data = response.data;

      setStudents(
        Array.isArray(data) ? data : data?.results ?? []
      );
    } catch (requestError) {
      setError(
        extractErrorMessage(
          requestError,
          "Unable to load students."
        )
      );
    } finally {
      setLoading(false);
    }
  }

  async function loadClassrooms() {
    setClassroomsLoading(true);

    try {
      const response = await api.get("/classrooms/", {
        params: { page_size: 100 },
      });

      const data = response.data;

      setClassrooms(
        Array.isArray(data) ? data : data?.results ?? []
      );
    } catch (requestError) {
      setClassrooms([]);
      setFormError(
        extractErrorMessage(
          requestError,
          "Unable to load your assigned classrooms."
        )
      );
    } finally {
      setClassroomsLoading(false);
    }
  }

  useEffect(() => {
    loadStudents();
  }, [gradeFilter]);

  useEffect(() => {
    loadClassrooms();
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, gradeFilter]);

  const filteredStudents = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return students;

    return students.filter((student) => {
      const values = [
        getStudentName(student),
        student.admission_number,
        student.guardian_name,
        student.guardian_phone,
        getGradeLabel(student.grade),
        getClassroomName(student, classrooms),
        getRequestedClassroomName(student, classrooms),
      ];

      return values
        .filter(Boolean)
        .some((value) =>
          String(value).toLowerCase().includes(query)
        );
    });
  }, [students, classrooms, search]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredStudents.length / PAGE_SIZE)
  );

  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;

  const paginatedStudents = useMemo(
    () =>
      filteredStudents.slice(
        startIndex,
        startIndex + PAGE_SIZE
      ),
    [filteredStudents, startIndex]
  );

  const showingFrom =
    filteredStudents.length === 0 ? 0 : startIndex + 1;

  const showingTo = Math.min(
    startIndex + PAGE_SIZE,
    filteredStudents.length
  );

  function goToPage(page) {
    const nextPage = Math.min(
      Math.max(page, 1),
      totalPages
    );

    setCurrentPage(nextPage);

    directoryRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  const availableClassrooms = useMemo(() => {
    if (!form.grade) return [];

    return classrooms.filter(
      (classroom) => classroom.grade === form.grade
    );
  }, [classrooms, form.grade]);

  function updateField(field, value) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function openEditForm(student) {
    setEditingStudent(student);

    setForm({
      first_name: student.first_name ?? "",
      last_name: student.last_name ?? "",
      admission_number: student.admission_number ?? "",
      grade: student.grade ?? "",
      date_of_birth: student.date_of_birth ?? "",
      guardian_name: student.guardian_name ?? "",
      guardian_phone: student.guardian_phone ?? "",
      classroom: getClassroomId(student),
    });

    setFormError("");
    setSuccessMessage("");
    setShowForm(true);
  }

  function closeForm() {
    if (submitting) return;

    setShowForm(false);
    setEditingStudent(null);
    setForm({ ...EMPTY_FORM });
    setFormError("");
  }

  async function handleApprove(student) {
    const requestedClassroomId = getRequestedClassroomId(student);

    if (!requestedClassroomId) {
      setActionError(
        `${getStudentName(student)} has no requested classroom.`
      );
      return;
    }

    const classroomName = getRequestedClassroomName(
      student,
      classrooms
    );

    const confirmed = window.confirm(
      `Approve ${getStudentName(student)} and assign them to ${classroomName}?`
    );

    if (!confirmed) return;

    setApprovingStudentId(student.id);
    setActionError("");
    setSuccessMessage("");

    try {
      const response = await api.post(
        `/students/${student.id}/approve/`
      );

      setSuccessMessage(
        response.data?.detail ||
          `${getStudentName(student)} has been approved and assigned to ${classroomName}.`
      );

      await loadStudents();
    } catch (requestError) {
      setActionError(
        extractErrorMessage(
          requestError,
          "Unable to approve this student. Please try again."
        )
      );
    } finally {
      setApprovingStudentId(null);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();

    setFormError("");
    setSuccessMessage("");

    if (!editingStudent) return;

    if (
      !form.first_name.trim() ||
      !form.last_name.trim() ||
      !form.admission_number.trim() ||
      !form.grade
    ) {
      setFormError(
        "Please complete the student's required information."
      );
      return;
    }

    // Only administrators can change classroom assignments.
    if (!isTeacher && form.classroom) {
      const selectedClassroom = classrooms.find(
        (classroom) =>
          String(classroom.id) === String(form.classroom)
      );

      if (!selectedClassroom) {
        setFormError(
          "Please select a valid classroom."
        );
        return;
      }

      if (selectedClassroom.grade !== form.grade) {
        setFormError(
          "The classroom grade must match the student's grade."
        );
        return;
      }
    }

    setSubmitting(true);

    try {
      const payload = {
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        guardian_name: form.guardian_name.trim(),
        guardian_phone: form.guardian_phone.trim(),
      };

      if (!isTeacher) {
        payload.admission_number = form.admission_number.trim();
        payload.grade = form.grade;
        payload.date_of_birth = form.date_of_birth || null;
        payload.classroom = form.classroom
          ? Number(form.classroom)
          : null;
      }

      await api.patch(
        `/students/${editingStudent.id}/`,
        payload
      );

      setSuccessMessage(
        `${form.first_name.trim()} ${form.last_name.trim()} was updated successfully.`
      );

      setShowForm(false);
      setEditingStudent(null);
      setForm({ ...EMPTY_FORM });

      await loadStudents();
    } catch (requestError) {
      setFormError(
        extractErrorMessage(
          requestError,
          "Unable to update student."
        )
      );
    } finally {
      setSubmitting(false);
    }
  }

  const pp1Count = students.filter(
    (student) => student.grade === "PP1"
  ).length;

  const pp2Count = students.filter(
    (student) => student.grade === "PP2"
  ).length;

  const primaryCount = students.filter((student) =>
    ["G1", "G2", "G3", "G4", "G5", "G6"].includes(
      student.grade
    )
  ).length;

  const unassignedCount = students.filter(
    (student) => !getClassroomId(student)
  ).length;

  function renderStudentAction(student) {
    const isPending =
      getApprovalStatus(student) === "PENDING";

    const hasRequestedClassroom =
      Boolean(getRequestedClassroomId(student));

    const isApproving =
      approvingStudentId === student.id;

    return (
      <div className="flex flex-wrap items-center justify-end gap-2">
        {isTeacher && isPending && hasRequestedClassroom && (
          <button
            type="button"
            onClick={() => handleApprove(student)}
            disabled={approvingStudentId !== null}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B5D43] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#084936] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isApproving ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                Approving...
              </>
            ) : (
              <>
                <CheckCircle2 size={14} />
                Approve
              </>
            )}
          </button>
        )}

        {isTeacher && isPending && !hasRequestedClassroom && (
          <span className="text-xs font-medium text-[#B45309]">
            No classroom request
          </span>
        )}

        <button
          type="button"
          onClick={() => openEditForm(student)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDE1DB] bg-white px-3 py-2 text-xs font-semibold text-[#0B5D43] transition hover:border-[#0B5D43] hover:bg-[#EAF3EE]"
        >
          <Pencil size={14} />
          Manage
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-7">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#0B5D43]">
          {isTeacher ? "My Classroom" : "Learner Management"}
        </p>

        <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#12382D] sm:text-4xl">
          Students
        </h1>

        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#71807A] sm:text-base">
          {isTeacher
            ? "Manage learners in your assigned classrooms and approve student classroom requests."
            : "View learner records, manage classroom placement and update guardian information across your school."}
        </p>

        <p className="mt-2 text-xs text-[#8A9691]">
          Students create their own accounts through student registration.
        </p>
      </div>

      {successMessage && (
        <div className="flex items-start gap-3 rounded-xl border border-[#BBDCCB] bg-[#EDF8F1] px-4 py-3 text-sm text-[#17633F]">
          <CheckCircle2 size={19} className="mt-0.5 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {actionError && (
        <div className="flex items-start gap-3 rounded-xl border border-[#F3C5C1] bg-[#FFF3F1] px-4 py-3 text-sm text-[#B42318]">
          <AlertCircle size={19} className="mt-0.5 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-[#F3C5C1] bg-[#FFF3F1] px-4 py-3 text-sm text-[#B42318]">
          <AlertCircle size={19} className="mt-0.5 shrink-0" />
          <div>
            <p className="font-semibold">
              Students could not be loaded
            </p>
            <p className="mt-1">{error}</p>
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-[#E4E5DE] bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EAF3EE] text-[#0B5D43]">
              <Users size={21} />
            </div>
            <span className="text-2xl font-bold text-[#12382D]">
              {students.length}
            </span>
          </div>
          <p className="mt-5 text-sm font-semibold text-[#17382E]">
            {isTeacher ? "Visible Students" : "Total Students"}
          </p>
          <p className="mt-1 text-xs text-[#8A9691]">
            {isTeacher
              ? "Assigned and awaiting approval"
              : "Learners in your school"}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E4E5DE] bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EEF5E8] text-[#668B2E]">
              <GraduationCap size={21} />
            </div>
            <span className="text-2xl font-bold text-[#12382D]">
              {pp1Count}
            </span>
          </div>
          <p className="mt-5 text-sm font-semibold text-[#17382E]">
            PP1
          </p>
          <p className="mt-1 text-xs text-[#8A9691]">
            Pre-primary learners
          </p>
        </div>

        <div className="rounded-2xl border border-[#E4E5DE] bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFF7E4] text-[#B58A00]">
              <GraduationCap size={21} />
            </div>
            <span className="text-2xl font-bold text-[#12382D]">
              {pp2Count}
            </span>
          </div>
          <p className="mt-5 text-sm font-semibold text-[#17382E]">
            PP2
          </p>
          <p className="mt-1 text-xs text-[#8A9691]">
            Pre-primary learners
          </p>
        </div>

        <div className="rounded-2xl border border-[#E4E5DE] bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFF0EE] text-[#B33A31]">
              {isTeacher ? <Users size={21} /> : <GraduationCap size={21} />}
            </div>
            <span className="text-2xl font-bold text-[#12382D]">
              {isTeacher ? unassignedCount : primaryCount}
            </span>
          </div>
          <p className="mt-5 text-sm font-semibold text-[#17382E]">
            {isTeacher ? "Awaiting Assignment" : "Grade 1–6"}
          </p>
          <p className="mt-1 text-xs text-[#8A9691]">
            {isTeacher
              ? "Registered students awaiting approval"
              : "Primary learners"}
          </p>
        </div>
      </div>

      {isTeacher && (
        <div className="rounded-2xl border border-[#DCE9DF] bg-[#F2F8F3] p-5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#0B5D43]">
              <GraduationCap size={20} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#17382E]">
                Your classroom responsibilities
              </h2>
              <p className="mt-1 text-sm leading-6 text-[#64766D]">
                Review registration requests for your assigned classrooms.
                Approving a request automatically assigns the student to
                the classroom they selected during registration.
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-[#E4E5DE] bg-white p-4 shadow-sm">
        <div className="grid gap-3 lg:grid-cols-[1fr_240px]">
          <div className="relative">
            <Search
              size={19}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-[#8A9691]"
            />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by student name, admission number or guardian..."
              className="h-12 w-full rounded-xl border border-[#DDE1DB] bg-[#FAFAF7] pl-11 pr-4 text-sm text-[#17382E] outline-none transition placeholder:text-[#9AA49F] focus:border-[#0B5D43] focus:ring-4 focus:ring-[#0B5D43]/10"
            />
          </div>

          <select
            value={gradeFilter}
            onChange={(event) => setGradeFilter(event.target.value)}
            className="h-12 rounded-xl border border-[#DDE1DB] bg-[#FAFAF7] px-4 text-sm text-[#405650] outline-none transition focus:border-[#0B5D43] focus:ring-4 focus:ring-[#0B5D43]/10"
          >
            <option value="">All grades</option>
            {GRADES.map((grade) => (
              <option key={grade.value} value={grade.value}>
                {grade.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div
        ref={directoryRef}
        className="scroll-mt-24 overflow-hidden rounded-2xl border border-[#E4E5DE] bg-white shadow-sm"
      >
        <div className="border-b border-[#E9E8E1] px-6 py-5">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-bold text-[#17382E]">
                {isTeacher ? "My Students" : "Student Directory"}
              </h2>
              <p className="mt-1 text-sm text-[#8A9691]">
                {filteredStudents.length} student
                {filteredStudents.length === 1 ? "" : "s"} found
              </p>
            </div>

            <div className="flex items-center gap-2 text-sm text-[#6D7B75]">
              <Users size={18} />
              {students.length} visible
            </div>
          </div>
        </div>

        {loading ? (
          <div className="flex min-h-[300px] items-center justify-center">
            <div className="flex items-center gap-3 text-sm text-[#71807A]">
              <Loader2
                size={20}
                className="animate-spin text-[#0B5D43]"
              />
              Loading students...
            </div>
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="flex min-h-[330px] flex-col items-center justify-center px-6 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#F0F4EF] text-[#81918A]">
              <GraduationCap size={30} />
            </div>

            <h3 className="mt-5 text-base font-bold text-[#17382E]">
              No students found
            </h3>

            <p className="mt-2 max-w-md text-sm leading-6 text-[#7C8984]">
              {students.length === 0
                ? isTeacher
                  ? "There are currently no students in your assigned classrooms or awaiting approval."
                  : "Students who register for DARASA-AI will appear here."
                : "No students match your current search or grade filter."}
            </p>
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full min-w-[1100px]">
                <thead>
                  <tr className="border-b border-[#E9E8E1] bg-[#FAFAF7] text-left">
                    {[
                      "Student",
                      "Admission No.",
                      "Grade",
                      "Classroom",
                      "Guardian",
                    ].map((heading) => (
                      <th
                        key={heading}
                        className="px-6 py-4 text-[11px] font-bold uppercase tracking-[0.12em] text-[#87948E]"
                      >
                        {heading}
                      </th>
                    ))}
                    <th className="px-6 py-4 text-right text-[11px] font-bold uppercase tracking-[0.12em] text-[#87948E]">
                      Action
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {paginatedStudents.map((student) => {
                    const isPending =
                      getApprovalStatus(student) === "PENDING";

                    return (
                      <tr
                        key={student.id}
                        className="border-b border-[#EEF0EB] last:border-0 hover:bg-[#FCFCF9]"
                      >
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EAF3EE] text-sm font-bold text-[#0B5D43]">
                              {getStudentInitials(student)}
                            </div>
                            <div>
                              <p className="text-sm font-semibold text-[#17382E]">
                                {getStudentName(student)}
                              </p>
                              {student.date_of_birth && (
                                <p className="mt-0.5 text-xs text-[#9AA49F]">
                                  DOB: {student.date_of_birth}
                                </p>
                              )}
                              {isPending && (
                                <span className="mt-1 inline-flex rounded-full bg-[#FFF7E4] px-2 py-1 text-[10px] font-bold text-[#946C00]">
                                  PENDING APPROVAL
                                </span>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="px-6 py-4 text-sm font-medium text-[#52645D]">
                          {student.admission_number || "—"}
                        </td>

                        <td className="px-6 py-4">
                          <span className="rounded-full bg-[#EAF3EE] px-3 py-1.5 text-xs font-semibold text-[#0B5D43]">
                            {getGradeLabel(student.grade)}
                          </span>
                        </td>

                        <td className="px-6 py-4 text-sm text-[#52645D]">
                          {getClassroomId(student)
                            ? getClassroomName(student, classrooms)
                            : isPending
                              ? `Requested: ${getRequestedClassroomName(student, classrooms)}`
                              : getClassroomName(student, classrooms)}
                        </td>

                        <td className="px-6 py-4">
                          <p className="text-sm font-medium text-[#405650]">
                            {student.guardian_name || "Not provided"}
                          </p>
                          {student.guardian_phone && (
                            <p className="mt-1 text-xs text-[#9AA49F]">
                              {student.guardian_phone}
                            </p>
                          )}
                        </td>

                        <td className="px-6 py-4 text-right">
                          {renderStudentAction(student)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-[#EEF0EB] lg:hidden">
              {paginatedStudents.map((student) => {
                const isPending =
                  getApprovalStatus(student) === "PENDING";

                return (
                  <div
                    key={student.id}
                    className="space-y-4 p-5"
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#EAF3EE] text-sm font-bold text-[#0B5D43]">
                        {getStudentInitials(student)}
                      </div>

                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#17382E]">
                          {getStudentName(student)}
                        </p>
                        <p className="mt-1 text-xs text-[#8A9691]">
                          {student.admission_number || "No admission number"}
                        </p>
                        {isPending && (
                          <span className="mt-2 inline-flex rounded-full bg-[#FFF7E4] px-2 py-1 text-[10px] font-bold text-[#946C00]">
                            PENDING APPROVAL
                          </span>
                        )}
                      </div>

                      <span className="ml-auto shrink-0 rounded-full bg-[#EAF3EE] px-3 py-1.5 text-xs font-semibold text-[#0B5D43]">
                        {getGradeLabel(student.grade)}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-xl bg-[#FAFAF7] p-3">
                        <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#8A9691]">
                          Classroom
                        </p>
                        <p className="mt-1 text-sm font-medium text-[#405650]">
                          {getClassroomId(student)
                            ? getClassroomName(student, classrooms)
                            : isPending
                              ? `Requested: ${getRequestedClassroomName(student, classrooms)}`
                              : getClassroomName(student, classrooms)}
                        </p>
                      </div>

                      <div className="rounded-xl bg-[#FAFAF7] p-3">
                        <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#8A9691]">
                          Guardian
                        </p>
                        <p className="mt-1 truncate text-sm font-medium text-[#405650]">
                          {student.guardian_name || "Not provided"}
                        </p>
                        {student.guardian_phone && (
                          <p className="mt-1 text-xs text-[#8A9691]">
                            {student.guardian_phone}
                          </p>
                        )}
                      </div>
                    </div>

                    {renderStudentAction(student)}
                  </div>
                );
              })}
            </div>

            <Pagination
              currentPage={safePage}
              totalPages={totalPages}
              totalItems={filteredStudents.length}
              showingFrom={showingFrom}
              showingTo={showingTo}
              onPageChange={goToPage}
            />
          </>
        )}
      </div>

      {showForm && editingStudent && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-[#03251B]/55 p-4 backdrop-blur-sm">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="sticky top-0 z-10 flex items-start justify-between border-b border-[#E9E8E1] bg-white px-6 py-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EAF3EE] text-[#0B5D43]">
                  <GraduationCap size={20} />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-[#17382E]">
                    Manage Student
                  </h2>
                  <p className="mt-0.5 text-xs text-[#8A9691]">
                    Update learner details.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={closeForm}
                disabled={submitting}
                className="rounded-lg p-2 text-[#7C8984] transition hover:bg-[#F1F3EE] hover:text-[#0B5D43]"
                aria-label="Close student form"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6 p-6">
              {formError && (
                <div className="flex items-start gap-3 rounded-xl border border-[#F3C5C1] bg-[#FFF3F1] px-4 py-3 text-sm text-[#B42318]">
                  <AlertCircle size={18} className="mt-0.5 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <h3 className="text-sm font-bold text-[#17382E]">
                  Student Information
                </h3>

                <div className="mt-4 grid gap-5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="student_first_name"
                      className="mb-2 block text-sm font-semibold text-[#405650]"
                    >
                      First Name
                    </label>
                    <input
                      id="student_first_name"
                      type="text"
                      value={form.first_name}
                      onChange={(event) =>
                        updateField("first_name", event.target.value)
                      }
                      required
                      className="h-12 w-full rounded-xl border border-[#DDE1DB] bg-white px-4 text-sm text-[#405650] outline-none transition focus:border-[#0B5D43] focus:ring-4 focus:ring-[#0B5D43]/10"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="student_last_name"
                      className="mb-2 block text-sm font-semibold text-[#405650]"
                    >
                      Last Name
                    </label>
                    <input
                      id="student_last_name"
                      type="text"
                      value={form.last_name}
                      onChange={(event) =>
                        updateField("last_name", event.target.value)
                      }
                      required
                      className="h-12 w-full rounded-xl border border-[#DDE1DB] bg-white px-4 text-sm text-[#405650] outline-none transition focus:border-[#0B5D43] focus:ring-4 focus:ring-[#0B5D43]/10"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="student_admission_number"
                      className="mb-2 block text-sm font-semibold text-[#405650]"
                    >
                      Admission Number
                    </label>
                    <input
                      id="student_admission_number"
                      type="text"
                      value={form.admission_number}
                      disabled={isTeacher}
                      onChange={(event) =>
                        updateField(
                          "admission_number",
                          event.target.value
                        )
                      }
                      required
                      className="h-12 w-full rounded-xl border border-[#DDE1DB] bg-white px-4 text-sm text-[#405650] outline-none transition focus:border-[#0B5D43] focus:ring-4 focus:ring-[#0B5D43]/10 disabled:cursor-not-allowed disabled:bg-[#F4F5F1] disabled:text-[#89958F]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="student_grade"
                      className="mb-2 block text-sm font-semibold text-[#405650]"
                    >
                      Grade
                    </label>
                    <select
                      id="student_grade"
                      value={form.grade}
                      disabled={isTeacher}
                      onChange={(event) => {
                        updateField("grade", event.target.value);
                        updateField("classroom", "");
                      }}
                      required
                      className="h-12 w-full rounded-xl border border-[#DDE1DB] bg-white px-4 text-sm text-[#405650] outline-none transition focus:border-[#0B5D43] focus:ring-4 focus:ring-[#0B5D43]/10 disabled:cursor-not-allowed disabled:bg-[#F4F5F1] disabled:text-[#89958F]"
                    >
                      <option value="">Select grade</option>
                      {GRADES.map((grade) => (
                        <option key={grade.value} value={grade.value}>
                          {grade.label}
                        </option>
                      ))}
                    </select>
                    {isTeacher && (
                      <p className="mt-1.5 text-[11px] text-[#8A9691]">
                        Grade is set during student registration.
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="student_date_of_birth"
                      className="mb-2 block text-sm font-semibold text-[#405650]"
                    >
                      Date of Birth
                    </label>
                    <div className="relative">
                      <CalendarDays
                        size={18}
                        className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#8A9691]"
                      />
                      <input
                        id="student_date_of_birth"
                        type="date"
                        value={form.date_of_birth}
                        disabled={isTeacher}
                        onChange={(event) =>
                          updateField(
                            "date_of_birth",
                            event.target.value
                          )
                        }
                        className="h-12 w-full rounded-xl border border-[#DDE1DB] bg-white pl-11 pr-4 text-sm text-[#405650] outline-none transition focus:border-[#0B5D43] focus:ring-4 focus:ring-[#0B5D43]/10 disabled:cursor-not-allowed disabled:bg-[#F4F5F1]"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="student_classroom"
                      className="mb-2 block text-sm font-semibold text-[#405650]"
                    >
                      Classroom
                    </label>

                    {isTeacher ? (
                      <div className="rounded-xl border border-[#DDE1DB] bg-[#F4F5F1] px-4 py-3 text-sm text-[#52645D]">
                        {getApprovalStatus(editingStudent) === "PENDING"
                          ? getRequestedClassroomName(editingStudent, classrooms)
                          : getClassroomName(editingStudent, classrooms)}
                        <p className="mt-1 text-[11px] text-[#8A9691]">
                          Classroom placement is controlled by the approval process.
                        </p>
                      </div>
                    ) : (
                      <>
                        <select
                          id="student_classroom"
                          value={form.classroom}
                          onChange={(event) =>
                            updateField("classroom", event.target.value)
                          }
                          disabled={
                            classroomsLoading || classrooms.length === 0
                          }
                          className="h-12 w-full rounded-xl border border-[#DDE1DB] bg-white px-4 text-sm text-[#405650] outline-none transition focus:border-[#0B5D43] focus:ring-4 focus:ring-[#0B5D43]/10 disabled:cursor-not-allowed disabled:bg-[#F4F5F1]"
                        >
                          <option value="">
                            {classroomsLoading
                              ? "Loading classrooms..."
                              : classrooms.length === 0
                                ? "No classrooms available"
                                : "Awaiting classroom assignment"}
                          </option>

                          {availableClassrooms.map((classroom) => (
                            <option
                              key={classroom.id}
                              value={classroom.id}
                            >
                              {classroom.name}
                            </option>
                          ))}
                        </select>

                        <p className="mt-1.5 text-[11px] text-[#8A9691]">
                          Choose a classroom matching the student's grade.
                        </p>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="border-t border-[#E9E8E1] pt-5">
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#0B5D43]">
                  Guardian Information
                </p>

                <div className="mt-4 grid gap-5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="student_guardian_name"
                      className="mb-2 block text-sm font-semibold text-[#405650]"
                    >
                      Guardian Name
                    </label>
                    <input
                      id="student_guardian_name"
                      type="text"
                      value={form.guardian_name}
                      onChange={(event) =>
                        updateField("guardian_name", event.target.value)
                      }
                      placeholder="e.g. Jane Otieno"
                      className="h-12 w-full rounded-xl border border-[#DDE1DB] bg-white px-4 text-sm text-[#405650] outline-none transition placeholder:text-[#A0AAA5] focus:border-[#0B5D43] focus:ring-4 focus:ring-[#0B5D43]/10"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="student_guardian_phone"
                      className="mb-2 block text-sm font-semibold text-[#405650]"
                    >
                      Guardian Phone
                    </label>
                    <input
                      id="student_guardian_phone"
                      type="tel"
                      value={form.guardian_phone}
                      onChange={(event) =>
                        updateField("guardian_phone", event.target.value)
                      }
                      placeholder="e.g. 0712345678"
                      className="h-12 w-full rounded-xl border border-[#DDE1DB] bg-white px-4 text-sm text-[#405650] outline-none transition placeholder:text-[#A0AAA5] focus:border-[#0B5D43] focus:ring-4 focus:ring-[#0B5D43]/10"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-col-reverse gap-3 border-t border-[#E9E8E1] pt-5 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeForm}
                  disabled={submitting}
                  className="rounded-xl border border-[#DDE1DB] px-5 py-3 text-sm font-semibold text-[#52645D] transition hover:bg-[#F5F6F2] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={submitting || classroomsLoading}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B5D43] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#084936] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 size={18} className="animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Check size={18} />
                      Save Changes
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

export default Students;
