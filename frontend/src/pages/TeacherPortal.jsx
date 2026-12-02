
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Bot,
  CheckCircle2,
  GraduationCap,
  Loader2,
  Send,
  Sparkles,
  Users,
  TrendingUp,
  ClipboardList,
  Plus,
  Trash2,
  Eye,
  X,
  CalendarDays,
  Award,
  MessageSquare,
  RefreshCw,
} from "lucide-react";

import api from "../api";

function getList(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  return [];
}

function getStudentName(student) {
  if (!student) return "Unknown learner";

  const fullName = [
    student.first_name,
    student.last_name,
  ]
    .filter(Boolean)
    .join(" ");

  return fullName || student.name || "Unknown learner";
}

function getClassroomName(classroom) {
  if (!classroom) return "Unassigned";

  if (typeof classroom === "object") {
    return classroom.name || "Unassigned";
  }

  return String(classroom);
}

function getMasteryLabel(level) {
  const labels = {
    EE: "Exceeding Expectations",
    ME: "Meeting Expectations",
    AE: "Approaching Expectations",
    BE: "Below Expectations",
  };

  return labels[level] || "Not assessed";
}

function getMasteryClass(level) {
  const classes = {
    EE: "bg-[#E7F5EC] text-[#176B43]",
    ME: "bg-[#EEF6E8] text-[#4B6F24]",
    AE: "bg-[#FFF5D8] text-[#8B6B14]",
    BE: "bg-[#FDECEC] text-[#A63D3D]",
  };

  return classes[level] || "bg-[#F2F4F1] text-[#68756F]";
}

function getInitials(student) {
  const name = getStudentName(student);

  return name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function TeacherAIAssistant() {
  const [message, setMessage] = useState("");
  const [response, setResponse] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const suggestedQuestions = [
    "Which learners need support?",
    "Which learning areas need attention?",
    "What should I focus on in my next lesson?",
  ];

  async function askAI(question) {
    const cleanQuestion = question.trim();

    if (!cleanQuestion || loading) return;

    setLoading(true);
    setError("");

    try {
      const result = await api.post("/ai/role-assistant/", {
        message: cleanQuestion,
      });

      const data = result?.data || {};

      let aiResponse = data.response;

      if (typeof aiResponse === "string") {
        aiResponse = {
          title: "Teacher AI Insight",
          body: aiResponse,
        };
      }

      if (!aiResponse || typeof aiResponse !== "object") {
        aiResponse = {
          title: "Teacher AI Insight",
          body:
            data.message ||
            "The AI assistant returned a response that could not be displayed.",
        };
      }

      setResponse({
        question: cleanQuestion,
        title: aiResponse.title || "Teacher AI Insight",
        body:
          aiResponse.body ||
          aiResponse.message ||
          data.message ||
          "I received your question but could not generate a detailed response.",
      });

      setMessage("");
    } catch (err) {
      const backendMessage =
        err?.response?.data?.detail ||
        err?.response?.data?.message ||
        err?.response?.data?.error;

      setError(
        backendMessage ||
          "Unable to reach the Teacher AI Assistant right now. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    askAI(message);
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-[#DCE8E1] bg-white shadow-sm">
      <div className="border-b border-[#E6ECE8] bg-gradient-to-r from-[#F0F8F4] to-white p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0B5D43] text-white shadow-sm">
              <Bot size={21} />
            </div>

            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-[#17382E]">
                  Teacher AI Assistant
                </h2>

                <span className="rounded-full bg-[#E7F5EC] px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-[#176B43]">
                  Live Insights
                </span>
              </div>

              <p className="mt-1 max-w-2xl text-xs leading-5 text-[#68756F]">
                Use your current learner and competency data to identify
                support needs, learning-area priorities, and teaching
                opportunities.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-[#52635D] shadow-sm ring-1 ring-[#E6ECE8]">
            <Sparkles size={14} className="text-[#0B5D43]" />
            Data-informed teaching
          </div>
        </div>
      </div>

      <div className="p-5">
        <div className="flex flex-wrap gap-2">
          {suggestedQuestions.map((question) => (
            <button
              key={question}
              type="button"
              onClick={() => askAI(question)}
              disabled={loading}
              className="rounded-full border border-[#DCE8E1] bg-[#FBFCF9] px-3 py-2 text-xs font-semibold text-[#405650] transition hover:border-[#0B5D43] hover:bg-[#EAF3EE] hover:text-[#0B5D43] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {question}
            </button>
          ))}
        </div>

        <form
          onSubmit={handleSubmit}
          className="mt-4 flex flex-col gap-2 sm:flex-row"
        >
          <div className="relative flex-1">
            <input
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              disabled={loading}
              placeholder="Ask about your learners, mastery, or teaching focus..."
              className="w-full rounded-xl border border-[#DDE4DF] bg-[#FBFCF9] px-4 py-3 text-sm text-[#17382E] outline-none transition placeholder:text-[#9AA59F] focus:border-[#0B5D43] focus:ring-2 focus:ring-[#0B5D43]/10 disabled:cursor-not-allowed disabled:opacity-70"
            />
          </div>

          <button
            type="submit"
            disabled={!message.trim() || loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B5D43] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#084B36] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Thinking...
              </>
            ) : (
              <>
                <Send size={16} />
                Ask AI
              </>
            )}
          </button>
        </form>

        {error && (
          <div className="mt-4 rounded-xl border border-[#F0D0D0] bg-[#FDECEC] px-4 py-3">
            <div className="flex items-start gap-2">
              <AlertTriangle
                size={16}
                className="mt-0.5 shrink-0 text-[#A63D3D]"
              />
              <p className="text-sm leading-5 text-[#8C4141]">
                {error}
              </p>
            </div>
          </div>
        )}

        {response && (
          <div className="mt-5 rounded-2xl border border-[#DCE8E1] bg-[#F8FBF9] p-5">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EAF3EE] text-[#0B5D43]">
                <Bot size={17} />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[#8A9691]">
                  Your question
                </p>

                <p className="mt-1 text-sm font-semibold text-[#405650]">
                  {response.question}
                </p>

                <div className="mt-4">
                  <p className="text-sm font-bold text-[#17382E]">
                    {response.title}
                  </p>

                  <p className="mt-2 whitespace-pre-line text-sm leading-6 text-[#68756F]">
                    {response.body}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="mt-4 flex items-center gap-2 text-[11px] text-[#8A9691]">
          <CheckCircle2 size={13} className="text-[#2F8F61]" />
          Insights are generated from the teacher's current learner and
          competency data.
        </div>
      </div>
    </div>
  );
}

/* =========================================================
   ASSIGNMENT MANAGEMENT
========================================================= */

function TeacherAssignments({ classrooms }) {
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [selectedAssignment, setSelectedAssignment] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);
  const [gradingId, setGradingId] = useState(null);

  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [classroomId, setClassroomId] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [allowLate, setAllowLate] = useState(false);
  const [publishImmediately, setPublishImmediately] = useState(true);

  const [questions, setQuestions] = useState([
    { id: "q1", question: "", marks: 10 },
  ]);

  const [grading, setGrading] = useState({});

  async function loadAssignments() {
    setLoading(true);
    setError("");

    try {
      const response = await api.get("/assignments/");
      setAssignments(getList(response.data));
    } catch (err) {
      setError(
        err?.response?.data?.detail ||
          "Unable to load assignments. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAssignments();
  }, []);

  function resetForm() {
    setTitle("");
    setInstructions("");
    setClassroomId("");
    setDueDate("");
    setAllowLate(false);
    setPublishImmediately(true);
    setQuestions([{ id: `q-${Date.now()}`, question: "", marks: 10 }]);
  }

  function addQuestion() {
    setQuestions((current) => [
      ...current,
      {
        id: `q-${Date.now()}-${current.length}`,
        question: "",
        marks: 10,
      },
    ]);
  }

  function updateQuestion(id, field, value) {
    setQuestions((current) =>
      current.map((question) =>
        question.id === id
          ? { ...question, [field]: value }
          : question
      )
    );
  }

  function removeQuestion(id) {
    setQuestions((current) =>
      current.length === 1
        ? current
        : current.filter((question) => question.id !== id)
    );
  }

  const totalMarks = questions.reduce(
    (total, question) => total + (Number(question.marks) || 0),
    0
  );

  async function handleCreateAssignment(event) {
    event.preventDefault();
    setError("");
    setSuccess("");

    const cleanQuestions = questions.map((question, index) => ({
      id: question.id || `q${index + 1}`,
      question: question.question.trim(),
      marks: Number(question.marks),
    }));

    if (!classroomId) {
      setError("Please select a classroom.");
      return;
    }

    if (!title.trim() || !instructions.trim()) {
      setError("Please enter the assignment title and instructions.");
      return;
    }

    if (
      cleanQuestions.some(
        (question) =>
          !question.question ||
          !Number.isFinite(question.marks) ||
          question.marks <= 0
      )
    ) {
      setError("Every question needs text and marks greater than zero.");
      return;
    }

    if (totalMarks <= 0) {
      setError("The assignment must have at least one mark.");
      return;
    }

    setSaving(true);

    try {
      const payload = {
        classroom: Number(classroomId),
        title: title.trim(),
        instructions: instructions.trim(),
        questions: cleanQuestions,
        total_marks: totalMarks,
        due_date: dueDate
          ? new Date(dueDate).toISOString()
          : null,
        allow_late_submission: allowLate,
        status: publishImmediately ? "PUBLISHED" : "DRAFT",
      };

      await api.post("/assignments/", payload);

      setSuccess(
        publishImmediately
          ? "Assignment published successfully."
          : "Assignment saved as a draft."
      );

      resetForm();
      setShowForm(false);
      await loadAssignments();
    } catch (err) {
      const data = err?.response?.data;
      const message =
        data?.detail ||
        data?.classroom ||
        data?.title ||
        data?.instructions ||
        data?.non_field_errors?.[0];

      setError(
        typeof message === "string"
          ? message
          : "Unable to create the assignment. Please check your entries."
      );
    } finally {
      setSaving(false);
    }
  }

  async function viewSubmissions(assignment) {
    setSelectedAssignment(assignment);
    setSubmissions([]);
    setGrading({});
    setLoadingSubmissions(true);
    setError("");
    setSuccess("");

    try {
      const response = await api.get(
        `/assignments/${assignment.id}/submissions/`
      );

      setSubmissions(getList(response.data));
    } catch (err) {
      setError(
        err?.response?.data?.detail ||
          "Unable to load submissions for this assignment."
      );
    } finally {
      setLoadingSubmissions(false);
    }
  }

  async function submitGrade(submission) {
    const values = grading[submission.id] || {};

    if (
      values.marks === undefined ||
      values.marks === ""
    ) {
      setError("Enter the marks awarded before submitting the grade.");
      return;
    }

    const marks = Number(values.marks);

    if (
      !Number.isFinite(marks) ||
      marks < 0 ||
      marks > selectedAssignment.total_marks
    ) {
      setError(
        `Marks must be between 0 and ${selectedAssignment.total_marks}.`
      );
      return;
    }

    setGradingId(submission.id);
    setError("");
    setSuccess("");

    try {
      await api.patch(
        `/assignment-submissions/${submission.id}/grade/`,
        {
          marks_awarded: marks,
          feedback: values.feedback || "",
        }
      );

      setSuccess("Student submission graded successfully.");

      const response = await api.get(
        `/assignments/${selectedAssignment.id}/submissions/`
      );

      setSubmissions(getList(response.data));
    } catch (err) {
      const data = err?.response?.data;
      setError(
        data?.detail ||
          data?.marks_awarded?.[0] ||
          "Unable to save this grade."
      );
    } finally {
      setGradingId(null);
    }
  }

  function closeSubmissions() {
    setSelectedAssignment(null);
    setSubmissions([]);
    setGrading({});
    setError("");
    setSuccess("");
  }

  const publishedCount = assignments.filter(
    (assignment) => assignment.status === "PUBLISHED"
  ).length;

  const draftCount = assignments.filter(
    (assignment) => assignment.status === "DRAFT"
  ).length;

  const submissionCount = assignments.reduce(
    (total, assignment) =>
      total + (Number(assignment.submission_count) || 0),
    0
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EAF3EE] text-[#0B5D43]">
              <ClipboardList size={20} />
            </div>

            <div>
              <h2 className="text-lg font-bold text-[#17382E]">
                Assignments & Coursework
              </h2>
              <p className="text-xs text-[#8A9691]">
                Create work, monitor submissions and grade learners.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={loadAssignments}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#DCE8E1] bg-white px-3 py-2.5 text-sm font-semibold text-[#405650] hover:bg-[#F4F8F5] disabled:opacity-50"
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
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B5D43] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#084B36]"
          >
            {showForm ? <X size={16} /> : <Plus size={16} />}
            {showForm ? "Close form" : "Create assignment"}
          </button>
        </div>
      </div>

      {/* Assignment statistics */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[#E4E5DE] bg-white p-4">
          <p className="text-xs font-semibold text-[#8A9691]">
            Total assignments
          </p>
          <p className="mt-2 text-2xl font-bold text-[#17382E]">
            {assignments.length}
          </p>
        </div>

        <div className="rounded-xl border border-[#E4E5DE] bg-white p-4">
          <p className="text-xs font-semibold text-[#8A9691]">
            Published
          </p>
          <p className="mt-2 text-2xl font-bold text-[#176B43]">
            {publishedCount}
          </p>
        </div>

        <div className="rounded-xl border border-[#E4E5DE] bg-white p-4">
          <p className="text-xs font-semibold text-[#8A9691]">
            Student submissions
          </p>
          <p className="mt-2 text-2xl font-bold text-[#17382E]">
            {submissionCount}
          </p>
        </div>
      </div>

      {(error || success) && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            error
              ? "border-[#F0D0D0] bg-[#FDECEC] text-[#8C4141]"
              : "border-[#CDE7D6] bg-[#EAF6EE] text-[#176B43]"
          }`}
        >
          <div className="flex items-start gap-2">
            {error ? (
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
            ) : (
              <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
            )}
            <span>{error || success}</span>
          </div>
        </div>
      )}

      {/* Create assignment form */}
      {showForm && (
        <form
          onSubmit={handleCreateAssignment}
          className="overflow-hidden rounded-2xl border border-[#DCE8E1] bg-white shadow-sm"
        >
          <div className="border-b border-[#ECEDE8] bg-[#F8FBF9] p-5">
            <h3 className="font-bold text-[#17382E]">
              Create a new assignment
            </h3>
            <p className="mt-1 text-xs text-[#8A9691]">
              Choose a classroom, add questions and set the assignment deadline.
            </p>
          </div>

          <div className="space-y-5 p-5">
            <div className="grid gap-4 md:grid-cols-2">
              <label className="block">
                <span className="mb-2 block text-xs font-bold text-[#405650]">
                  Assignment title
                </span>
                <input
                  required
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="e.g. Fractions and Decimals"
                  className="w-full rounded-xl border border-[#DDE4DF] bg-[#FBFCF9] px-4 py-3 text-sm outline-none focus:border-[#0B5D43]"
                />
              </label>

              <label className="block">
                <span className="mb-2 block text-xs font-bold text-[#405650]">
                  Classroom
                </span>
                <select
                  required
                  value={classroomId}
                  onChange={(event) => setClassroomId(event.target.value)}
                  className="w-full rounded-xl border border-[#DDE4DF] bg-[#FBFCF9] px-4 py-3 text-sm outline-none focus:border-[#0B5D43]"
                >
                  <option value="">Select classroom</option>
                  {classrooms.map((classroom) => (
                    <option key={classroom.id} value={classroom.id}>
                      {getClassroomName(classroom)}
                      {classroom.grade ? ` — ${classroom.grade}` : ""}
                    </option>
                  ))}
                </select>
                {classrooms.length === 0 && (
                  <span className="mt-1 block text-xs text-[#A63D3D]">
                    No assigned classrooms were returned for your account.
                  </span>
                )}
              </label>
            </div>

            <label className="block">
              <span className="mb-2 block text-xs font-bold text-[#405650]">
                Instructions
              </span>
              <textarea
                required
                rows={3}
                value={instructions}
                onChange={(event) => setInstructions(event.target.value)}
                placeholder="Explain what learners are expected to do..."
                className="w-full rounded-xl border border-[#DDE4DF] bg-[#FBFCF9] px-4 py-3 text-sm outline-none focus:border-[#0B5D43]"
              />
            </label>

            <div className="grid gap-4 md:grid-cols-2">
              <label className="block">
                <span className="mb-2 block text-xs font-bold text-[#405650]">
                  Submission deadline
                </span>
                <input
                  type="datetime-local"
                  value={dueDate}
                  onChange={(event) => setDueDate(event.target.value)}
                  className="w-full rounded-xl border border-[#DDE4DF] bg-[#FBFCF9] px-4 py-3 text-sm outline-none focus:border-[#0B5D43]"
                />
              </label>

              <div className="flex flex-col justify-center gap-3 rounded-xl border border-[#ECEDE8] bg-[#FBFCF9] p-4">
                <label className="flex items-center gap-2 text-sm text-[#405650]">
                  <input
                    type="checkbox"
                    checked={allowLate}
                    onChange={(event) => setAllowLate(event.target.checked)}
                    className="h-4 w-4 accent-[#0B5D43]"
                  />
                  Allow late submissions
                </label>

                <label className="flex items-center gap-2 text-sm font-semibold text-[#405650]">
                  <input
                    type="checkbox"
                    checked={publishImmediately}
                    onChange={(event) =>
                      setPublishImmediately(event.target.checked)
                    }
                    className="h-4 w-4 accent-[#0B5D43]"
                  />
                  Publish immediately
                </label>
              </div>
            </div>

            {/* Questions */}
            <div className="border-t border-[#ECEDE8] pt-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="font-bold text-[#17382E]">
                    Assignment questions
                  </h4>
                  <p className="mt-1 text-xs text-[#8A9691]">
                    Add each question and specify its marks.
                  </p>
                </div>

                <div className="rounded-lg bg-[#EAF3EE] px-3 py-2 text-sm font-bold text-[#0B5D43]">
                  Total: {totalMarks} marks
                </div>
              </div>

              <div className="space-y-3">
                {questions.map((question, index) => (
                  <div
                    key={question.id}
                    className="rounded-xl border border-[#E4E5DE] bg-[#FBFCF9] p-4"
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <span className="text-xs font-bold text-[#405650]">
                        QUESTION {index + 1}
                      </span>

                      <button
                        type="button"
                        onClick={() => removeQuestion(question.id)}
                        disabled={questions.length === 1}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#A63D3D] hover:underline disabled:cursor-not-allowed disabled:opacity-30"
                      >
                        <Trash2 size={14} />
                        Remove
                      </button>
                    </div>

                    <div className="grid gap-3 md:grid-cols-[1fr_120px]">
                      <textarea
                        rows={2}
                        required
                        value={question.question}
                        onChange={(event) =>
                          updateQuestion(
                            question.id,
                            "question",
                            event.target.value
                          )
                        }
                        placeholder="Write your question here..."
                        className="w-full rounded-lg border border-[#DDE4DF] bg-white px-3 py-3 text-sm outline-none focus:border-[#0B5D43]"
                      />

                      <label>
                        <span className="mb-2 block text-xs font-semibold text-[#68756F]">
                          Marks
                        </span>
                        <input
                          type="number"
                          min="1"
                          required
                          value={question.marks}
                          onChange={(event) =>
                            updateQuestion(
                              question.id,
                              "marks",
                              event.target.value
                            )
                          }
                          className="w-full rounded-lg border border-[#DDE4DF] bg-white px-3 py-3 text-sm outline-none focus:border-[#0B5D43]"
                        />
                      </label>
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={addQuestion}
                className="mt-3 inline-flex items-center gap-2 rounded-lg border border-dashed border-[#9DB9A9] px-4 py-2.5 text-sm font-semibold text-[#0B5D43] hover:bg-[#F0F8F4]"
              >
                <Plus size={15} />
                Add another question
              </button>
            </div>

            <div className="flex flex-col-reverse gap-3 border-t border-[#ECEDE8] pt-5 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => {
                  setShowForm(false);
                  resetForm();
                }}
                className="rounded-xl border border-[#DDE4DF] px-5 py-3 text-sm font-semibold text-[#52635D] hover:bg-[#F7F8F4]"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={saving || classrooms.length === 0}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B5D43] px-6 py-3 text-sm font-bold text-white hover:bg-[#084B36] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={16} />
                    {publishImmediately ? "Publish assignment" : "Save draft"}
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Assignment list */}
      <div className="overflow-hidden rounded-2xl border border-[#E4E5DE] bg-white shadow-sm">
        <div className="border-b border-[#ECEDE8] p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-[#17382E]">
                Your assignments
              </h3>
              <p className="mt-1 text-xs text-[#8A9691]">
                {draftCount} drafts · {publishedCount} published
              </p>
            </div>

            <ClipboardList size={20} className="text-[#0B5D43]" />
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-3 p-10 text-sm text-[#68756F]">
            <Loader2 size={18} className="animate-spin text-[#0B5D43]" />
            Loading assignments...
          </div>
        ) : assignments.length === 0 ? (
          <div className="p-10 text-center">
            <ClipboardList
              size={32}
              className="mx-auto text-[#A3B1A9]"
            />
            <p className="mt-3 font-semibold text-[#405650]">
              No assignments created yet
            </p>
            <p className="mt-1 text-sm text-[#8A9691]">
              Create your first assignment to get your learners started.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#ECEDE8]">
            {assignments.map((assignment) => (
              <div
                key={assignment.id}
                className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="font-bold text-[#17382E]">
                      {assignment.title}
                    </h4>

                    <span
                      className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                        assignment.status === "PUBLISHED"
                          ? "bg-[#E7F5EC] text-[#176B43]"
                          : "bg-[#FFF5D8] text-[#8B6B14]"
                      }`}
                    >
                      {assignment.status === "PUBLISHED"
                        ? "PUBLISHED"
                        : "DRAFT"}
                    </span>
                  </div>

                  <p className="mt-1 line-clamp-2 text-sm text-[#68756F]">
                    {assignment.instructions}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-[#8A9691]">
                    <span className="inline-flex items-center gap-1">
                      <BookOpen size={13} />
                      {assignment.classroom_name ||
                        getClassroomName(
                          classrooms.find(
                            (item) => item.id === assignment.classroom
                          )
                        )}
                    </span>

                    <span className="inline-flex items-center gap-1">
                      <Award size={13} />
                      {assignment.total_marks} marks
                    </span>

                    <span className="inline-flex items-center gap-1">
                      <Users size={13} />
                      {assignment.submission_count || 0} submissions
                    </span>

                    {assignment.due_date && (
                      <span className="inline-flex items-center gap-1">
                        <CalendarDays size={13} />
                        Due{" "}
                        {new Date(assignment.due_date).toLocaleString()}
                      </span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => viewSubmissions(assignment)}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-[#DCE8E1] px-4 py-2.5 text-sm font-bold text-[#0B5D43] hover:bg-[#F0F8F4]"
                >
                  <Eye size={16} />
                  View submissions
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Submissions and grading */}
      {selectedAssignment && (
        <div className="overflow-hidden rounded-2xl border border-[#DCE8E1] bg-white shadow-sm">
          <div className="flex flex-col gap-3 border-b border-[#ECEDE8] bg-[#F8FBF9] p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-[#8A9691]">
                Assignment submissions
              </p>
              <h3 className="mt-1 font-bold text-[#17382E]">
                {selectedAssignment.title}
              </h3>
              <p className="mt-1 text-xs text-[#68756F]">
                Maximum score: {selectedAssignment.total_marks} marks
              </p>
            </div>

            <button
              type="button"
              onClick={closeSubmissions}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#DDE4DF] bg-white px-3 py-2 text-sm font-semibold text-[#52635D] hover:bg-[#F7F8F4]"
            >
              <X size={15} />
              Close
            </button>
          </div>

          {loadingSubmissions ? (
            <div className="flex items-center justify-center gap-3 p-10 text-sm text-[#68756F]">
              <Loader2 size={18} className="animate-spin text-[#0B5D43]" />
              Loading student submissions...
            </div>
          ) : submissions.length === 0 ? (
            <div className="p-10 text-center">
              <MessageSquare
                size={30}
                className="mx-auto text-[#A3B1A9]"
              />
              <p className="mt-3 font-semibold text-[#405650]">
                No submissions yet
              </p>
              <p className="mt-1 text-sm text-[#8A9691]">
                Student submissions will appear here once learners submit their work.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#ECEDE8]">
              {submissions.map((submission) => {
                const questionsForAssignment =
                  selectedAssignment.questions || [];

                const currentGrade = grading[submission.id] || {
                  marks:
                    submission.marks_awarded === null ||
                    submission.marks_awarded === undefined
                      ? ""
                      : submission.marks_awarded,
                  feedback: submission.feedback || "",
                };

                return (
                  <div key={submission.id} className="space-y-4 p-5">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="font-bold text-[#17382E]">
                          {submission.student_name || "Student"}
                        </p>
                        <p className="mt-1 text-xs text-[#8A9691]">
                          Admission: {submission.admission_number || "—"}
                          {" · "}
                          Submitted:{" "}
                          {submission.submitted_at
                            ? new Date(
                                submission.submitted_at
                              ).toLocaleString()
                            : "Date unavailable"}
                        </p>
                      </div>

                      <span
                        className={`w-fit rounded-full px-3 py-1.5 text-xs font-bold ${
                          submission.status === "GRADED"
                            ? "bg-[#E7F5EC] text-[#176B43]"
                            : "bg-[#FFF5D8] text-[#8B6B14]"
                        }`}
                      >
                        {submission.status === "GRADED"
                          ? `Graded: ${submission.marks_awarded}/${selectedAssignment.total_marks}`
                          : "Awaiting grading"}
                      </span>
                    </div>

                    <div className="rounded-xl border border-[#ECEDE8] bg-[#FBFCF9] p-4">
                      <h4 className="mb-3 text-xs font-bold uppercase tracking-wide text-[#68756F]">
                        Learner's answers
                      </h4>

                      {questionsForAssignment.length > 0 ? (
                        <div className="space-y-4">
                          {questionsForAssignment.map((question, index) => (
                            <div key={question.id || index}>
                              <p className="text-sm font-semibold text-[#17382E]">
                                {index + 1}. {question.question}
                              </p>
                              <p className="mt-2 whitespace-pre-wrap rounded-lg bg-white p-3 text-sm leading-6 text-[#52635D]">
                                {submission.answers?.[question.id] ||
                                  submission.answers?.[String(question.id)] ||
                                  "No answer provided."}
                              </p>
                              <p className="mt-1 text-[11px] text-[#8A9691]">
                                Question marks: {question.marks}
                              </p>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <pre className="whitespace-pre-wrap break-words text-sm text-[#52635D]">
                          {JSON.stringify(submission.answers, null, 2)}
                        </pre>
                      )}
                    </div>

                    <div className="grid gap-3 md:grid-cols-[150px_1fr]">
                      <label>
                        <span className="mb-2 block text-xs font-bold text-[#405650]">
                          Marks awarded
                        </span>
                        <input
                          type="number"
                          min="0"
                          max={selectedAssignment.total_marks}
                          value={currentGrade.marks}
                          onChange={(event) =>
                            setGrading((current) => ({
                              ...current,
                              [submission.id]: {
                                ...currentGrade,
                                marks: event.target.value,
                              },
                            }))
                          }
                          placeholder="e.g. 15"
                          className="w-full rounded-xl border border-[#DDE4DF] bg-white px-3 py-3 text-sm outline-none focus:border-[#0B5D43]"
                        />
                      </label>

                      <label>
                        <span className="mb-2 block text-xs font-bold text-[#405650]">
                          Feedback for learner
                        </span>
                        <textarea
                          rows={2}
                          value={currentGrade.feedback}
                          onChange={(event) =>
                            setGrading((current) => ({
                              ...current,
                              [submission.id]: {
                                ...currentGrade,
                                feedback: event.target.value,
                              },
                            }))
                          }
                          placeholder="Give the learner constructive feedback..."
                          className="w-full rounded-xl border border-[#DDE4DF] bg-white px-3 py-3 text-sm outline-none focus:border-[#0B5D43]"
                        />
                      </label>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => submitGrade(submission)}
                        disabled={gradingId === submission.id}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B5D43] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#084B36] disabled:opacity-50"
                      >
                        {gradingId === submission.id ? (
                          <>
                            <Loader2 size={15} className="animate-spin" />
                            Saving grade...
                          </>
                        ) : (
                          <>
                            <CheckCircle2 size={15} />
                            Save grade and feedback
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* =========================================================
   MAIN TEACHER PORTAL
========================================================= */

export default function TeacherPortal() {
  const [students, setStudents] = useState([]);
  const [classrooms, setClassrooms] = useState([]);
  const [competencies, setCompetencies] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;

    async function loadTeacherWorkspace() {
      setLoading(true);
      setError("");

      try {
        const [
          studentsResponse,
          classroomsResponse,
          competenciesResponse,
        ] = await Promise.all([
          api.get("/students/"),
          api.get("/classrooms/"),
          api.get("/competencies/"),
        ]);

        if (!mounted) return;

        setStudents(getList(studentsResponse.data));
        setClassrooms(getList(classroomsResponse.data));
        setCompetencies(getList(competenciesResponse.data));
      } catch (err) {
        if (!mounted) return;

        setError(
          err?.response?.data?.detail ||
            "Unable to load the teacher workspace."
        );
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    loadTeacherWorkspace();

    return () => {
      mounted = false;
    };
  }, []);

  const masterySummary = useMemo(() => {
    const summary = {
      EE: 0,
      ME: 0,
      AE: 0,
      BE: 0,
    };

    competencies.forEach((item) => {
      if (summary[item.mastery_level] !== undefined) {
        summary[item.mastery_level] += 1;
      }
    });

    return summary;
  }, [competencies]);

  const learnersNeedingSupport = useMemo(() => {
    const studentMap = new Map(
      students.map((student) => [String(student.id), student])
    );

    const grouped = new Map();

    competencies
      .filter(
        (item) =>
          item.mastery_level === "BE" ||
          item.mastery_level === "AE"
      )
      .forEach((item) => {
        const student = studentMap.get(String(item.student));

        if (!student) return;

        const key = String(student.id);

        if (!grouped.has(key)) {
          grouped.set(key, {
            student,
            count: 0,
            latest: item,
          });
        }

        const current = grouped.get(key);
        current.count += 1;

        if (
          item.assessed_on &&
          (!current.latest.assessed_on ||
            item.assessed_on > current.latest.assessed_on)
        ) {
          current.latest = item;
        }
      });

    return Array.from(grouped.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [students, competencies]);

  const recentAssessments = useMemo(() => {
    const studentMap = new Map(
      students.map((student) => [String(student.id), student])
    );

    return [...competencies]
      .sort((a, b) => {
        const first = a.assessed_on || "";
        const second = b.assessed_on || "";
        return second.localeCompare(first);
      })
      .slice(0, 8)
      .map((item) => ({
        ...item,
        studentObject: studentMap.get(String(item.student)),
      }));
  }, [students, competencies]);

  const classroomCount = classrooms.length;

  if (loading) {
    return (
      <section className="min-h-full bg-[#F7F8F4] px-4 py-6 sm:px-6 lg:px-8">
        <div className="flex min-h-[60vh] items-center justify-center">
          <div className="flex items-center gap-3 text-sm font-semibold text-[#52635D]">
            <Loader2
              size={20}
              className="animate-spin text-[#0B5D43]"
            />
            Loading teacher workspace...
          </div>
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="min-h-full bg-[#F7F8F4] px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="rounded-2xl border border-[#F0D0D0] bg-white p-6 shadow-sm">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FDECEC] text-[#A63D3D]">
                <AlertTriangle size={19} />
              </div>

              <div>
                <h2 className="font-bold text-[#17382E]">
                  Teacher workspace unavailable
                </h2>
                <p className="mt-1 text-sm text-[#68756F]">
                  {error}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="min-h-full bg-[#F7F8F4] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-[#EAF3EE] px-3 py-1.5 text-xs font-bold text-[#0B5D43]">
              <GraduationCap size={15} />
              TEACHER WORKSPACE
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-[#17382E] sm:text-3xl">
              Teaching & Learning
            </h1>

            <p className="mt-1 max-w-2xl text-sm leading-6 text-[#68756F]">
              A focused view of your learners, CBC assessments,
              competency mastery, and learners who may need
              additional support.
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-[#E4E5DE] bg-white px-4 py-3 shadow-sm">
            <BookOpen size={18} className="text-[#0B5D43]" />
            <span className="text-sm font-semibold text-[#405650]">
              CBC Learning Environment
            </span>
          </div>
        </div>

        {/* KPI cards */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl border border-[#E4E5DE] bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EAF3EE] text-[#0B5D43]">
                <Users size={21} />
              </div>
              <span className="text-2xl font-bold text-[#17382E]">
                {students.length}
              </span>
            </div>
            <p className="mt-5 text-sm font-semibold text-[#405650]">
              Learners
            </p>
            <p className="mt-1 text-xs text-[#8A9691]">
              Learners available in your school
            </p>
          </div>

          <div className="rounded-2xl border border-[#E4E5DE] bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFF7DF] text-[#8B6B14]">
                <BookOpen size={21} />
              </div>
              <span className="text-2xl font-bold text-[#17382E]">
                {classroomCount}
              </span>
            </div>
            <p className="mt-5 text-sm font-semibold text-[#405650]">
              Classrooms
            </p>
            <p className="mt-1 text-xs text-[#8A9691]">
              Active classroom groups
            </p>
          </div>

          <div className="rounded-2xl border border-[#E4E5DE] bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EAF3EE] text-[#0B5D43]">
                <CheckCircle2 size={21} />
              </div>
              <span className="text-2xl font-bold text-[#17382E]">
                {competencies.length}
              </span>
            </div>
            <p className="mt-5 text-sm font-semibold text-[#405650]">
              Assessments
            </p>
            <p className="mt-1 text-xs text-[#8A9691]">
              CBC competency records
            </p>
          </div>

          <div className="rounded-2xl border border-[#E4E5DE] bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FDECEC] text-[#A63D3D]">
                <AlertTriangle size={21} />
              </div>
              <span className="text-2xl font-bold text-[#17382E]">
                {learnersNeedingSupport.length}
              </span>
            </div>
            <p className="mt-5 text-sm font-semibold text-[#405650]">
              Learners Needing Support
            </p>
            <p className="mt-1 text-xs text-[#8A9691]">
              Based on AE and BE assessments
            </p>
          </div>
        </div>

        {/* Teacher AI Assistant */}
        <TeacherAIAssistant />

        {/* NEW: Assignment management */}
        <TeacherAssignments classrooms={classrooms} />

        {/* Mastery overview */}
        <div className="rounded-2xl border border-[#E4E5DE] bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-bold text-[#17382E]">
                Competency Mastery Overview
              </h2>
              <p className="mt-1 text-xs text-[#8A9691]">
                Current distribution of recorded CBC mastery levels.
              </p>
            </div>

            <div className="flex items-center gap-2 text-xs font-semibold text-[#68756F]">
              <TrendingUp size={15} />
              Live assessment data
            </div>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Object.entries(masterySummary).map(([level, count]) => (
              <div
                key={level}
                className="rounded-xl border border-[#ECEDE8] bg-[#FBFCF9] p-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <span
                    className={[
                      "rounded-lg px-2.5 py-1 text-[11px] font-bold",
                      getMasteryClass(level),
                    ].join(" ")}
                  >
                    {level}
                  </span>
                  <span className="text-xl font-bold text-[#17382E]">
                    {count}
                  </span>
                </div>
                <p className="mt-3 text-xs font-medium leading-5 text-[#68756F]">
                  {getMasteryLabel(level)}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Main workspace */}
        <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
          {/* Recent assessments */}
          <div className="rounded-2xl border border-[#E4E5DE] bg-white shadow-sm">
            <div className="border-b border-[#ECEDE8] p-5">
              <h2 className="text-base font-bold text-[#17382E]">
                Recent Assessments
              </h2>
              <p className="mt-1 text-xs text-[#8A9691]">
                Latest competency activity across your learning environment.
              </p>
            </div>

            {recentAssessments.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#8A9691]">
                No competency assessments have been recorded yet.
              </div>
            ) : (
              <div className="divide-y divide-[#ECEDE8]">
                {recentAssessments.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#17382E]">
                        {getStudentName(item.studentObject)}
                      </p>
                      <p className="mt-1 text-xs text-[#8A9691]">
                        {item.learning_area || "Learning area"} •{" "}
                        {item.assessed_on || "Date not recorded"}
                      </p>
                    </div>

                    <span
                      className={[
                        "w-fit rounded-lg px-2.5 py-1.5 text-[11px] font-bold",
                        getMasteryClass(item.mastery_level),
                      ].join(" ")}
                    >
                      {item.mastery_level || "N/A"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Learners needing support */}
          <div className="rounded-2xl border border-[#E4E5DE] bg-white shadow-sm">
            <div className="border-b border-[#ECEDE8] p-5">
              <h2 className="text-base font-bold text-[#17382E]">
                Learners Needing Support
              </h2>
              <p className="mt-1 text-xs text-[#8A9691]">
                Learners with approaching or below-expectation assessments.
              </p>
            </div>

            {learnersNeedingSupport.length === 0 ? (
              <div className="p-8 text-center">
                <CheckCircle2
                  size={28}
                  className="mx-auto text-[#2F8F61]"
                />
                <p className="mt-3 text-sm font-semibold text-[#405650]">
                  No immediate support flags
                </p>
                <p className="mt-1 text-xs text-[#8A9691]">
                  Continue monitoring learner progress.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#ECEDE8]">
                {learnersNeedingSupport.map(
                  ({ student, count, latest }) => (
                    <div
                      key={student.id}
                      className="flex items-center justify-between gap-4 p-5"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FDECEC] text-xs font-bold text-[#A63D3D]">
                          {getInitials(student)}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-[#17382E]">
                            {getStudentName(student)}
                          </p>
                          <p className="mt-1 text-xs text-[#8A9691]">
                            {count} support flag{count === 1 ? "" : "s"}
                          </p>
                        </div>
                      </div>

                      <span
                        className={[
                          "shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-bold",
                          getMasteryClass(latest.mastery_level),
                        ].join(" ")}
                      >
                        {latest.mastery_level}
                      </span>
                    </div>
                  )
                )}
              </div>
            )}
          </div>
        </div>

        {/* Classroom strip */}
        <div className="rounded-2xl border border-[#E4E5DE] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-[#17382E]">
                Classroom Environment
              </h2>
              <p className="mt-1 text-xs text-[#8A9691]">
                Your school's active learning groups.
              </p>
            </div>

            <span className="rounded-lg bg-[#EAF3EE] px-2.5 py-1.5 text-xs font-bold text-[#0B5D43]">
              {classrooms.length} active
            </span>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {classrooms.slice(0, 6).map((classroom) => (
              <div
                key={classroom.id}
                className="rounded-xl border border-[#ECEDE8] bg-[#FBFCF9] p-4"
              >
                <p className="text-sm font-bold text-[#17382E]">
                  {getClassroomName(classroom)}
                </p>
                <p className="mt-1 text-xs text-[#8A9691]">
                  {classroom.grade || "Grade not specified"}
                </p>
              </div>
            ))}

            {classrooms.length === 0 && (
              <p className="text-sm text-[#8A9691]">
                No classrooms available.
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
