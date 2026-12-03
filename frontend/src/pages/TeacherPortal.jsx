import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Award,
  BookOpen,
  Bot,
  CalendarDays,
  Check,
  CheckCircle2,
  CircleHelp,
  ClipboardList,
  Eye,
  GraduationCap,
  Loader2,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  TrendingUp,
  Users,
  WandSparkles,
  X,
} from "lucide-react";
import TeacherNotes from "../components/TeacherNotes";
import api from "../api";

/* =========================================================
   THEME-AWARE STYLES
   Every colour is a CSS variable from ThemeContext, so the
   page follows whatever palette, mode, font and text size
   the teacher has chosen.
========================================================= */

const TEACHER_CSS = `
.sp-card{background:var(--surface);border:1px solid var(--line);border-radius:16px}
.sp-panel{background:var(--bg);border:1px solid var(--line);border-radius:12px}
.sp-mute{color:var(--mute)}
.sp-label{display:block;font-size:12px;font-weight:700;margin-bottom:6px}
.sp-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;background:var(--p);color:#fff;
  font-weight:700;font-size:14px;border-radius:12px;padding:10px 18px;transition:filter .15s}
.sp-btn:hover{filter:brightness(.92)}
.sp-btn:disabled{opacity:.5;cursor:not-allowed}
.sp-btn-ghost{background:var(--surface);color:var(--ink);border:1px solid var(--line)}
.sp-btn-ghost:hover{filter:none;border-color:var(--a);color:var(--a-ink)}
.sp-btn-light{background:#fff;color:var(--p)}
.sp-btn-sm{padding:7px 12px;font-size:13px;border-radius:10px}
.sp-input{width:100%;border:1px solid var(--line);border-radius:12px;padding:11px 14px;font-size:14px;
  background:var(--surface);color:var(--ink);outline:none;transition:border-color .15s,box-shadow .15s}
.sp-input:focus{border-color:var(--a);box-shadow:0 0 0 3px var(--a-soft)}
.sp-input:disabled{opacity:.7}
.sp-input::placeholder{color:var(--mute)}
.sp-check{width:16px;height:16px;accent-color:var(--p);flex-shrink:0}
.sp-chip{display:inline-flex;align-items:center;gap:4px;border-radius:999px;padding:3px 10px;font-size:12px;font-weight:700;white-space:nowrap}
.sp-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 0;border-top:1px solid var(--line)}
.sp-row:first-child{border-top:0}
.sp *:focus-visible{outline:2px solid var(--a-ink);outline-offset:2px}
@media (prefers-reduced-motion:reduce){.sp *{transition:none!important}}
`;

function Styles() {
  return <style>{TEACHER_CSS}</style>;
}

const TONES = {
  good: { bg: "var(--tone-good-bg)", fg: "var(--tone-good-fg)" },
  info: { bg: "var(--p-soft)", fg: "var(--p-ink)" },
  warn: { bg: "var(--tone-warn-bg)", fg: "var(--tone-warn-fg)" },
  bad: { bg: "var(--tone-bad-bg)", fg: "var(--tone-bad-fg)" },
  mute: { bg: "var(--track)", fg: "var(--mute)" },
};

const MASTERY = {
  EE: { label: "Exceeding Expectations", tone: TONES.info, bar: "var(--p)" },
  ME: { label: "Meeting Expectations", tone: TONES.good, bar: "#6E9B2F" },
  AE: { label: "Approaching Expectations", tone: TONES.warn, bar: "#E0A21F" },
  BE: { label: "Below Expectations", tone: TONES.bad, bar: "var(--r)" },
};

/* =========================================================
   HELPERS
========================================================= */

function getList(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  return [];
}

function getStudentName(student) {
  if (!student) return "Unknown learner";
  const fullName = [student.first_name, student.last_name].filter(Boolean).join(" ");
  return fullName || student.name || "Unknown learner";
}

function getClassroomName(classroom) {
  if (!classroom) return "Unassigned";
  if (typeof classroom === "object") return classroom.name || "Unassigned";
  return String(classroom);
}

function getMasteryLabel(level) {
  return MASTERY[level]?.label || "Not assessed";
}

function getMasteryTone(level) {
  return MASTERY[level]?.tone || TONES.mute;
}

function getInitials(student) {
  return getStudentName(student).split(" ").map((part) => part[0]).slice(0, 2).join("").toUpperCase();
}

function formatQuestionType(type) {
  return {
    MULTIPLE_CHOICE: "Multiple choice",
    SHORT_ANSWER: "Short answer",
    LONG_ANSWER: "Long answer",
  }[type] || "Question";
}

function getOptionText(question, answer) {
  if (answer === undefined || answer === null || answer === "") return "No answer provided.";
  if (question?.type !== "MULTIPLE_CHOICE") return String(answer);
  const option = (question.options || []).find((item) => String(item.id) === String(answer));
  return option?.text || String(answer);
}

/* =========================================================
   SMALL SHARED PIECES
========================================================= */

function Chip({ tone = TONES.mute, children }) {
  return (
    <span className="sp-chip" style={{ background: tone.bg, color: tone.fg }}>
      {children}
    </span>
  );
}

function IconBadge({ icon: Icon, tone = "p", size = 40 }) {
  const style =
    tone === "r"
      ? { background: "var(--r-soft)", color: "var(--r)" }
      : tone === "a"
        ? { background: "var(--a-soft)", color: "var(--a-ink)" }
        : { background: "var(--p-soft)", color: "var(--p-ink)" };
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-xl"
      style={{ ...style, width: size, height: size }}
    >
      <Icon size={size * 0.48} />
    </span>
  );
}

function Note({ tone, icon: Icon, children }) {
  return (
    <div
      className="flex items-start gap-2 rounded-xl px-4 py-3 text-sm"
      style={{ background: tone.bg, color: tone.fg }}
    >
      {Icon && <Icon size={16} className="mt-0.5 shrink-0" />}
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function CardHeader({ title, description, icon, action }) {
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-center gap-3">
        {icon && <IconBadge icon={icon} size={36} />}
        <div>
          <h2 className="text-base font-bold">{title}</h2>
          {description && <p className="sp-mute text-xs">{description}</p>}
        </div>
      </div>
      {action}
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

function MasterySplit({ counts, total }) {
  return (
    <div>
      <div className="flex h-3 overflow-hidden rounded-full" style={{ background: "var(--track)" }}>
        {Object.entries(counts).map(([level, count]) =>
          count ? (
            <i
              key={level}
              title={`${level}: ${count}`}
              style={{ width: `${(count / total) * 100}%`, background: MASTERY[level].bar }}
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

/* =========================================================
   TEACHER AI ASSISTANT
========================================================= */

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
      const result = await api.post("/ai/role-assistant/", { message: cleanQuestion });
      const data = result?.data || {};
      let aiResponse = data.response;

      if (typeof aiResponse === "string") {
        aiResponse = { title: "Teacher AI Insight", body: aiResponse };
      }
      if (!aiResponse || typeof aiResponse !== "object") {
        aiResponse = {
          title: "Teacher AI Insight",
          body: data.message || "The AI assistant returned a response that could not be displayed.",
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
      setError(
        err?.response?.data?.detail ||
          err?.response?.data?.message ||
          err?.response?.data?.error ||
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
    <section className="sp-card p-5 sm:p-6">
      <CardHeader
        icon={Bot}
        title="Teacher AI assistant"
        description="Ask about support needs, learning-area priorities and what to teach next, using your current learner data."
        action={
          <Chip tone={TONES.info}>
            <Sparkles size={12} /> Live insights
          </Chip>
        }
      />

      <div className="flex flex-wrap gap-2">
        {suggestedQuestions.map((question) => (
          <button
            key={question}
            type="button"
            onClick={() => askAI(question)}
            disabled={loading}
            className="sp-btn sp-btn-ghost sp-btn-sm"
          >
            {question}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-2 sm:flex-row">
        <input
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          disabled={loading}
          aria-label="Ask the Teacher AI Assistant"
          placeholder="Ask about your learners, mastery, or teaching focus..."
          className="sp-input min-w-0 flex-1"
        />
        <button type="submit" disabled={!message.trim() || loading} className="sp-btn">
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
        <div className="mt-4">
          <Note tone={TONES.bad} icon={AlertTriangle}>
            <p>{error}</p>
          </Note>
        </div>
      )}

      {response && (
        <div className="mt-4 rounded-xl p-4" style={{ background: "var(--a-soft)" }}>
          <p className="sp-mute text-xs font-semibold">Your question</p>
          <p className="mt-0.5 text-sm font-semibold">{response.question}</p>
          <p className="mt-4 text-sm font-bold" style={{ color: "var(--a-ink)" }}>
            {response.title}
          </p>
          <p className="mt-1 whitespace-pre-line text-sm leading-7">{response.body}</p>
        </div>
      )}

      <p className="sp-mute mt-4 flex items-center gap-2 text-xs">
        <CheckCircle2 size={13} style={{ color: "var(--tone-good-fg)" }} />
        Insights come from your current learner and competency data.
      </p>
    </section>
  );
}

/* =========================================================
   ASSIGNMENT MANAGEMENT + AUTOMATIC MARKING
========================================================= */

function createOption(index) {
  return { id: `option-${index}-${Date.now()}`, text: "" };
}

function createQuestion(index) {
  return {
    id: `question-${index}-${Date.now()}`,
    type: "MULTIPLE_CHOICE",
    question: "",
    marks: 10,
    options: [
      { id: `option-a-${Date.now()}-${index}`, text: "" },
      { id: `option-b-${Date.now()}-${index}`, text: "" },
    ],
    correct_answer: "",
    accepted_answer: "",
  };
}

export function TeacherAssignments({ classrooms }) {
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
  const [autoMark, setAutoMark] = useState(true);
  const [questions, setQuestions] = useState([createQuestion(1)]);
  const [grading, setGrading] = useState({});

  async function loadAssignments() {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/assignments/");
      setAssignments(getList(response.data));
    } catch (err) {
      setError(err?.response?.data?.detail || "Unable to load assignments. Please try again.");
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
    setAutoMark(true);
    setQuestions([createQuestion(1)]);
  }

  function addQuestion() {
    setQuestions((current) => [...current, createQuestion(current.length + 1)]);
  }

  function updateQuestion(id, field, value) {
    setQuestions((current) =>
      current.map((question) => (question.id === id ? { ...question, [field]: value } : question))
    );
  }

  function changeQuestionType(id, type) {
    setQuestions((current) =>
      current.map((question) => {
        if (question.id !== id) return question;
        return {
          ...question,
          type,
          options:
            type === "MULTIPLE_CHOICE"
              ? question.options?.length >= 2
                ? question.options
                : [createOption(1), createOption(2)]
              : question.options,
          correct_answer: type === "MULTIPLE_CHOICE" ? question.correct_answer || "" : "",
          accepted_answer: type === "SHORT_ANSWER" ? question.accepted_answer || "" : "",
        };
      })
    );
  }

  function updateOption(questionId, optionId, text) {
    setQuestions((current) =>
      current.map((question) =>
        question.id === questionId
          ? {
              ...question,
              options: question.options.map((option) =>
                option.id === optionId ? { ...option, text } : option
              ),
            }
          : question
      )
    );
  }

  function addOption(questionId) {
    setQuestions((current) =>
      current.map((question) => {
        if (question.id !== questionId) return question;
        const option = createOption((question.options || []).length + 1);
        return { ...question, options: [...(question.options || []), option] };
      })
    );
  }

  function removeOption(questionId, optionId) {
    setQuestions((current) =>
      current.map((question) => {
        if (question.id !== questionId) return question;
        const options = question.options.filter((option) => option.id !== optionId);
        return {
          ...question,
          options,
          correct_answer: question.correct_answer === optionId ? "" : question.correct_answer,
        };
      })
    );
  }

  function removeQuestion(id) {
    setQuestions((current) =>
      current.length === 1 ? current : current.filter((question) => question.id !== id)
    );
  }

  const totalMarks = questions.reduce((total, question) => total + (Number(question.marks) || 0), 0);

  async function handleCreateAssignment(event) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!classroomId) return setError("Please select a classroom.");
    if (!title.trim() || !instructions.trim())
      return setError("Please enter the assignment title and instructions.");

    const cleanQuestions = questions.map((question, index) => {
      const base = {
        id: question.id || `q${index + 1}`,
        type: question.type,
        question: question.question.trim(),
        marks: Number(question.marks),
      };

      if (question.type === "MULTIPLE_CHOICE") {
        return {
          ...base,
          options: question.options.map((option) => ({ id: option.id, text: option.text.trim() })),
          correct_answer: question.correct_answer,
        };
      }
      if (question.type === "SHORT_ANSWER") {
        return { ...base, accepted_answer: question.accepted_answer.trim() };
      }
      return base;
    });

    for (let index = 0; index < cleanQuestions.length; index += 1) {
      const question = cleanQuestions[index];
      if (!question.question || !Number.isFinite(question.marks) || question.marks <= 0) {
        return setError(`Question ${index + 1} needs question text and marks greater than zero.`);
      }
      if (question.type === "MULTIPLE_CHOICE") {
        if (question.options.length < 2 || question.options.some((option) => !option.text)) {
          return setError(`Question ${index + 1} needs at least two options, and none can be empty.`);
        }
        if (
          !question.correct_answer ||
          !question.options.some((option) => option.id === question.correct_answer)
        ) {
          return setError(`Please select the correct answer for question ${index + 1}.`);
        }
      }
      if (question.type === "SHORT_ANSWER" && !question.accepted_answer) {
        return setError(`Please enter the accepted answer for question ${index + 1}.`);
      }
    }

    if (totalMarks <= 0) return setError("The assignment must have at least one mark.");

    setSaving(true);
    try {
      const payload = {
        classroom: Number(classroomId),
        title: title.trim(),
        instructions: instructions.trim(),
        questions: cleanQuestions,
        total_marks: totalMarks,
        auto_mark: autoMark,
        due_date: dueDate ? new Date(dueDate).toISOString() : null,
        allow_late_submission: allowLate,
        status: publishImmediately ? "PUBLISHED" : "DRAFT",
      };

      await api.post("/assignments/", payload);
      setSuccess(publishImmediately ? "Assignment published successfully." : "Assignment saved as a draft.");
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
        data?.questions?.[0] ||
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
      const response = await api.get(`/assignments/${assignment.id}/submissions/`);
      setSubmissions(getList(response.data));
    } catch (err) {
      setError(err?.response?.data?.detail || "Unable to load submissions for this assignment.");
    } finally {
      setLoadingSubmissions(false);
    }
  }

  function getManualMaximum(submission) {
    const results = submission.question_results || {};
    const manualQuestions = Object.values(results).filter(
      (result) => result?.marking_status === "MANUAL"
    );
    if (manualQuestions.length) {
      return manualQuestions.reduce((sum, result) => sum + (Number(result.max_marks) || 0), 0);
    }

    // Compatibility for older submissions that do not yet contain question_results.
    return (selectedAssignment?.questions || []).reduce((sum, question) => {
      const result = results[question.id];
      if (result?.marking_status === "AUTO") return sum;
      return sum + (Number(question.marks) || 0);
    }, 0);
  }

  async function submitGrade(submission) {
    const values = grading[submission.id] || {};
    if (values.marks === undefined || values.marks === "") {
      setError("Enter the manual marks awarded before submitting the grade.");
      return;
    }

    const manualMaximum = getManualMaximum(submission);
    const marks = Number(values.marks);

    if (!Number.isFinite(marks) || marks < 0 || marks > manualMaximum) {
      setError(`Manual marks must be between 0 and ${manualMaximum}.`);
      return;
    }

    setGradingId(submission.id);
    setError("");
    setSuccess("");
    try {
      await api.patch(`/assignment-submissions/${submission.id}/grade/`, {
        manual_marks_awarded: marks,
        feedback: values.feedback || "",
      });

      setSuccess("Student submission graded successfully.");
      const response = await api.get(`/assignments/${selectedAssignment.id}/submissions/`);
      setSubmissions(getList(response.data));
    } catch (err) {
      const data = err?.response?.data;
      setError(
        data?.detail ||
          data?.manual_marks_awarded?.[0] ||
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

  const publishedCount = assignments.filter((item) => item.status === "PUBLISHED").length;
  const draftCount = assignments.filter((item) => item.status === "DRAFT").length;
  const submissionCount = assignments.reduce(
    (sum, item) => sum + (Number(item.submission_count) || 0),
    0
  );

  return (
    <div className="space-y-5">
      <Styles />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <IconBadge icon={ClipboardList} />
          <div>
            <h2 className="text-xl font-bold">Assignments and coursework</h2>
            <p className="sp-mute text-sm">Create work, monitor submissions and grade learners.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={loadAssignments} disabled={loading} className="sp-btn sp-btn-ghost">
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => {
              setShowForm((value) => !value);
              setError("");
              setSuccess("");
            }}
            className="sp-btn"
          >
            {showForm ? <X size={16} /> : <Plus size={16} />}
            {showForm ? "Close form" : "Create assignment"}
          </button>
        </div>
      </div>

      <div className="sp-card grid sm:grid-cols-3">
        {[
          ["Total assignments", assignments.length, "var(--ink)"],
          ["Published", publishedCount, "var(--tone-good-fg)"],
          ["Student submissions", submissionCount, "var(--ink)"],
        ].map(([label, value, color], index) => (
          <div
            key={label}
            className="p-5"
            style={{ borderTop: index > 0 ? "1px solid var(--line)" : "0" }}
          >
            <p className="sp-mute text-sm">{label}</p>
            <p className="sp-display mt-1 text-3xl font-extrabold" style={{ color }}>
              {value}
            </p>
          </div>
        ))}
      </div>

      {(error || success) && (
        <Note tone={error ? TONES.bad : TONES.good} icon={error ? AlertTriangle : CheckCircle2}>
          <span>{error || success}</span>
        </Note>
      )}

      {showForm && (
        <form onSubmit={handleCreateAssignment} className="sp-card overflow-hidden">
          <div className="p-5" style={{ background: "var(--bg)", borderBottom: "1px solid var(--line)" }}>
            <h3 className="font-bold">Create a new assignment</h3>
            <p className="sp-mute mt-1 text-xs">
              Build a structured assessment with optional automatic marking.
            </p>
          </div>

          <div className="space-y-5 p-5">
            <div className="grid gap-4 md:grid-cols-2">
              <label className="block">
                <span className="sp-label">Assignment title</span>
                <input
                  required
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="e.g. Fractions and Decimals"
                  className="sp-input"
                />
              </label>
              <label className="block">
                <span className="sp-label">Classroom</span>
                <select
                  required
                  value={classroomId}
                  onChange={(event) => setClassroomId(event.target.value)}
                  className="sp-input"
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
                  <span className="mt-1 block text-xs" style={{ color: "var(--tone-bad-fg)" }}>
                    No assigned classrooms were returned for your account.
                  </span>
                )}
              </label>
            </div>

            <label className="block">
              <span className="sp-label">Instructions</span>
              <textarea
                required
                rows={3}
                value={instructions}
                onChange={(event) => setInstructions(event.target.value)}
                placeholder="Explain what learners are expected to do..."
                className="sp-input"
              />
            </label>

            <div className="grid gap-4 md:grid-cols-2">
              <label className="block">
                <span className="sp-label">Submission deadline</span>
                <input
                  type="datetime-local"
                  value={dueDate}
                  onChange={(event) => setDueDate(event.target.value)}
                  className="sp-input"
                />
              </label>
              <div className="sp-panel flex flex-col justify-center gap-3 p-4">
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={allowLate}
                    onChange={(event) => setAllowLate(event.target.checked)}
                    className="sp-check"
                  />
                  Allow late submissions
                </label>
                <label className="flex items-center gap-2 text-sm font-semibold">
                  <input
                    type="checkbox"
                    checked={publishImmediately}
                    onChange={(event) => setPublishImmediately(event.target.checked)}
                    className="sp-check"
                  />
                  Publish immediately
                </label>
              </div>
            </div>

            <div
              className="rounded-xl p-4"
              style={{
                background: autoMark ? "var(--tone-good-bg)" : "var(--bg)",
                border: "1px solid var(--line)",
              }}
            >
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={autoMark}
                  onChange={(event) => setAutoMark(event.target.checked)}
                  className="sp-check mt-1"
                />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 text-sm font-bold">
                    <WandSparkles size={16} style={{ color: "var(--p-ink)" }} />
                    Enable automatic marking
                  </span>
                  <span className="sp-mute mt-1 block text-xs leading-5">
                    Multiple-choice and short-answer questions will be marked automatically.
                    Long-answer questions will still require teacher marking.
                  </span>
                </span>
                <Chip tone={autoMark ? TONES.good : TONES.mute}>{autoMark ? "On" : "Off"}</Chip>
              </label>
            </div>

            <div className="pt-5" style={{ borderTop: "1px solid var(--line)" }}>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="font-bold">Assignment questions</h4>
                  <p className="sp-mute mt-1 text-xs">
                    Choose a question type, set its marks and configure its answer key.
                  </p>
                </div>
                <Chip tone={TONES.info}>Total: {totalMarks} marks</Chip>
              </div>

              <div className="space-y-4">
                {questions.map((question, index) => (
                  <div key={question.id} className="sp-panel p-4">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-bold">Question {index + 1}</span>
                      <button
                        type="button"
                        onClick={() => removeQuestion(question.id)}
                        disabled={questions.length === 1}
                        className="inline-flex items-center gap-1 text-xs font-semibold hover:underline disabled:opacity-30"
                        style={{ color: "var(--tone-bad-fg)" }}
                      >
                        <Trash2 size={14} />
                        Remove
                      </button>
                    </div>

                    <div className="grid gap-3 md:grid-cols-[1fr_180px_110px]">
                      <label>
                        <span className="sp-label sp-mute">Question text</span>
                        <textarea
                          rows={2}
                          required
                          value={question.question}
                          onChange={(event) => updateQuestion(question.id, "question", event.target.value)}
                          placeholder="Write your question here..."
                          className="sp-input"
                        />
                      </label>
                      <label>
                        <span className="sp-label sp-mute">Question type</span>
                        <select
                          value={question.type}
                          onChange={(event) => changeQuestionType(question.id, event.target.value)}
                          className="sp-input"
                        >
                          <option value="MULTIPLE_CHOICE">Multiple choice</option>
                          <option value="SHORT_ANSWER">Short answer</option>
                          <option value="LONG_ANSWER">Long answer</option>
                        </select>
                      </label>
                      <label>
                        <span className="sp-label sp-mute">Marks</span>
                        <input
                          type="number"
                          min="1"
                          required
                          value={question.marks}
                          onChange={(event) => updateQuestion(question.id, "marks", event.target.value)}
                          className="sp-input"
                        />
                      </label>
                    </div>

                    {question.type === "MULTIPLE_CHOICE" && (
                      <div className="sp-card mt-4 p-4" style={{ borderRadius: 12 }}>
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-sm font-bold">Answer options</p>
                            <p className="sp-mute mt-0.5 text-xs">
                              Select the radio button beside the correct answer.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => addOption(question.id)}
                            disabled={question.options.length >= 6}
                            className="sp-btn sp-btn-ghost sp-btn-sm"
                          >
                            <Plus size={13} />
                            Add option
                          </button>
                        </div>
                        <div className="space-y-2">
                          {question.options.map((option, optionIndex) => (
                            <div key={option.id} className="flex items-center gap-2">
                              <input
                                type="radio"
                                name={`correct-${question.id}`}
                                checked={question.correct_answer === option.id}
                                onChange={() => updateQuestion(question.id, "correct_answer", option.id)}
                                className="sp-check"
                                aria-label={`Mark option ${optionIndex + 1} as correct`}
                              />
                              <span className="sp-mute w-5 text-xs font-bold">
                                {String.fromCharCode(65 + optionIndex)}.
                              </span>
                              <input
                                value={option.text}
                                onChange={(event) => updateOption(question.id, option.id, event.target.value)}
                                placeholder={`Option ${optionIndex + 1}`}
                                className="sp-input min-w-0 flex-1"
                                style={{ padding: "9px 12px" }}
                              />
                              <button
                                type="button"
                                onClick={() => removeOption(question.id, option.id)}
                                disabled={question.options.length <= 2}
                                className="rounded-lg p-2 disabled:opacity-30"
                                style={{ color: "var(--tone-bad-fg)" }}
                                aria-label="Remove option"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          ))}
                        </div>
                        {!question.correct_answer && (
                          <p className="mt-2 text-xs font-semibold" style={{ color: "var(--tone-bad-fg)" }}>
                            Choose the correct answer above.
                          </p>
                        )}
                        {autoMark && (
                          <p
                            className="mt-3 flex items-center gap-1 text-xs font-semibold"
                            style={{ color: "var(--tone-good-fg)" }}
                          >
                            <CheckCircle2 size={13} />
                            This question will be marked automatically.
                          </p>
                        )}
                      </div>
                    )}

                    {question.type === "SHORT_ANSWER" && (
                      <div className="sp-card mt-4 p-4" style={{ borderRadius: 12 }}>
                        <label className="block">
                          <span className="sp-label">Accepted answer</span>
                          <input
                            value={question.accepted_answer}
                            onChange={(event) =>
                              updateQuestion(question.id, "accepted_answer", event.target.value)
                            }
                            placeholder="Enter the exact answer expected from the learner"
                            className="sp-input"
                          />
                        </label>
                        <p className="sp-mute mt-2 text-xs leading-5">
                          Automatic checking ignores letter case and extra spaces, but the answer must
                          otherwise match the accepted answer.
                        </p>
                        {autoMark ? (
                          <p
                            className="mt-2 flex items-center gap-1 text-xs font-semibold"
                            style={{ color: "var(--tone-good-fg)" }}
                          >
                            <CheckCircle2 size={13} />
                            This question will be marked automatically.
                          </p>
                        ) : (
                          <p className="sp-mute mt-2 text-xs">
                            Automatic marking is off; the teacher will mark this response.
                          </p>
                        )}
                      </div>
                    )}

                    {question.type === "LONG_ANSWER" && (
                      <div className="mt-4">
                        <Note tone={TONES.warn} icon={CircleHelp}>
                          Long answers are always sent to the teacher for manual assessment.
                        </Note>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={addQuestion}
                className="sp-btn sp-btn-ghost mt-3"
                style={{ borderStyle: "dashed" }}
              >
                <Plus size={15} />
                Add another question
              </button>
            </div>

            <div
              className="flex flex-col-reverse gap-3 pt-5 sm:flex-row sm:justify-end"
              style={{ borderTop: "1px solid var(--line)" }}
            >
              <button
                type="button"
                onClick={() => {
                  setShowForm(false);
                  resetForm();
                }}
                className="sp-btn sp-btn-ghost"
              >
                Cancel
              </button>
              <button type="submit" disabled={saving || classrooms.length === 0} className="sp-btn">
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

      <section className="sp-card px-5 pb-2 pt-5">
        <CardHeader
          icon={ClipboardList}
          title="Your assignments"
          description={`${draftCount} drafts, ${publishedCount} published`}
        />

        {loading ? (
          <div className="sp-mute flex items-center justify-center gap-3 p-10 text-sm">
            <Loader2 size={18} className="animate-spin" style={{ color: "var(--p)" }} />
            Loading assignments...
          </div>
        ) : assignments.length === 0 ? (
          <div className="p-10 text-center">
            <ClipboardList size={32} className="sp-mute mx-auto" />
            <p className="mt-3 font-semibold">No assignments created yet</p>
            <p className="sp-mute mt-1 text-sm">Create your first assignment to get your learners started.</p>
          </div>
        ) : (
          <div>
            {assignments.map((assignment) => (
              <div key={assignment.id} className="sp-row flex-wrap sm:flex-nowrap">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="font-bold">{assignment.title}</h4>
                    <Chip tone={assignment.status === "PUBLISHED" ? TONES.good : TONES.warn}>
                      {assignment.status === "PUBLISHED" ? "Published" : "Draft"}
                    </Chip>
                    {assignment.auto_mark && <Chip tone={TONES.info}>Auto-marking</Chip>}
                  </div>
                  <p className="sp-mute mt-1 line-clamp-2 text-sm">{assignment.instructions}</p>
                  <div className="sp-mute mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
                    <span className="inline-flex items-center gap-1">
                      <BookOpen size={13} />
                      {assignment.classroom_name ||
                        getClassroomName(classrooms.find((item) => item.id === assignment.classroom))}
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
                        Due {new Date(assignment.due_date).toLocaleString()}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => viewSubmissions(assignment)}
                  className="sp-btn sp-btn-ghost shrink-0"
                >
                  <Eye size={16} />
                  View submissions
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {selectedAssignment && (
        <section className="sp-card overflow-hidden">
          <div
            className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
            style={{ background: "var(--bg)", borderBottom: "1px solid var(--line)" }}
          >
            <div>
              <p className="sp-mute text-xs font-semibold">Assignment submissions</p>
              <h3 className="mt-0.5 text-lg font-bold">{selectedAssignment.title}</h3>
              <p className="sp-mute mt-0.5 text-xs">Maximum score: {selectedAssignment.total_marks} marks</p>
            </div>
            <button type="button" onClick={closeSubmissions} className="sp-btn sp-btn-ghost sp-btn-sm">
              <X size={15} />
              Close
            </button>
          </div>

          {loadingSubmissions ? (
            <div className="sp-mute flex items-center justify-center gap-3 p-10 text-sm">
              <Loader2 size={18} className="animate-spin" style={{ color: "var(--p)" }} />
              Loading student submissions...
            </div>
          ) : submissions.length === 0 ? (
            <div className="p-10 text-center">
              <MessageSquare size={30} className="sp-mute mx-auto" />
              <p className="mt-3 font-semibold">No submissions yet</p>
              <p className="sp-mute mt-1 text-sm">
                Student submissions will appear here once learners submit their work.
              </p>
            </div>
          ) : (
            <div>
              {submissions.map((submission) => {
                const assignmentQuestions = selectedAssignment.questions || [];
                const results = submission.question_results || {};
                const manualMaximum = getManualMaximum(submission);
                const autoMarks = Number(submission.auto_marks_awarded) || 0;
                const isGraded = submission.status === "GRADED";
                const hasManualQuestions = manualMaximum > 0;
                const currentGrade = grading[submission.id] || {
                  marks:
                    submission.manual_marks_awarded === null ||
                    submission.manual_marks_awarded === undefined
                      ? ""
                      : submission.manual_marks_awarded,
                  feedback: submission.feedback || "",
                };

                return (
                  <div
                    key={submission.id}
                    className="space-y-4 p-5"
                    style={{ borderTop: "1px solid var(--line)" }}
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="font-bold">{submission.student_name || "Student"}</p>
                        <p className="sp-mute mt-0.5 text-xs">
                          Admission: {submission.admission_number || "—"} · Submitted:{" "}
                          {submission.submitted_at
                            ? new Date(submission.submitted_at).toLocaleString()
                            : "Date unavailable"}
                        </p>
                      </div>
                      <Chip tone={isGraded ? TONES.good : TONES.warn}>
                        {isGraded
                          ? `Final: ${submission.marks_awarded ?? autoMarks}/${selectedAssignment.total_marks}`
                          : "Awaiting teacher marking"}
                      </Chip>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <div className="sp-panel p-3">
                        <p className="sp-mute text-xs font-semibold">Automatically awarded</p>
                        <p className="mt-1 text-lg font-bold" style={{ color: "var(--tone-good-fg)" }}>
                          {autoMarks} marks
                        </p>
                      </div>
                      <div className="sp-panel p-3">
                        <p className="sp-mute text-xs font-semibold">Manual section</p>
                        <p className="mt-1 text-lg font-bold">
                          {submission.manual_marks_awarded ?? (hasManualQuestions ? "Pending" : 0)}
                          {hasManualQuestions ? ` / ${manualMaximum}` : " marks"}
                        </p>
                      </div>
                      <div className="sp-panel p-3">
                        <p className="sp-mute text-xs font-semibold">Final score</p>
                        <p className="mt-1 text-lg font-bold">
                          {submission.marks_awarded ?? (isGraded ? autoMarks : "Pending")} /{" "}
                          {selectedAssignment.total_marks}
                        </p>
                      </div>
                    </div>

                    <div className="sp-panel p-4">
                      <h4 className="mb-3 text-sm font-bold">Learner's answers and marking results</h4>
                      {assignmentQuestions.length ? (
                        <div className="space-y-4">
                          {assignmentQuestions.map((question, index) => {
                            const result = results[question.id] || {};
                            const answer =
                              submission.answers?.[question.id] ?? submission.answers?.[String(question.id)];
                            const status =
                              result.marking_status ||
                              (question.type === "LONG_ANSWER" || !selectedAssignment.auto_mark
                                ? "MANUAL"
                                : "PENDING");
                            return (
                              <div
                                key={question.id || index}
                                className="pb-4 last:pb-0"
                                style={{ borderBottom: index === assignmentQuestions.length - 1 ? "0" : "1px solid var(--line)" }}
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <p className="text-sm font-semibold">
                                    {index + 1}. {question.question}
                                  </p>
                                  <Chip tone={status === "AUTO" ? TONES.good : TONES.warn}>
                                    {status === "AUTO" ? "Auto-marked" : "Manual marking"}
                                  </Chip>
                                </div>
                                <p className="sp-mute mt-1 text-xs font-semibold">
                                  {formatQuestionType(question.type)} · {question.marks} marks
                                </p>
                                <div
                                  className="mt-2 rounded-lg p-3 text-sm leading-6"
                                  style={{ background: "var(--surface)" }}
                                >
                                  <span className="sp-mute mb-1 block text-xs font-bold">Learner's answer</span>
                                  {getOptionText(question, answer)}
                                </div>
                                {status === "AUTO" && (
                                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                                    <span
                                      className="inline-flex items-center gap-1 font-bold"
                                      style={{
                                        color: result.is_correct ? "var(--tone-good-fg)" : "var(--tone-bad-fg)",
                                      }}
                                    >
                                      {result.is_correct ? <Check size={13} /> : <X size={13} />}
                                      {result.is_correct ? "Correct" : "Incorrect"}
                                    </span>
                                    <span className="sp-mute">
                                      Awarded: {result.marks_awarded ?? 0}/{result.max_marks ?? question.marks}
                                    </span>
                                  </div>
                                )}
                                {status === "MANUAL" && (
                                  <p className="mt-2 text-xs" style={{ color: "var(--tone-warn-fg)" }}>
                                    Teacher assessment required · Maximum {result.max_marks ?? question.marks} marks
                                  </p>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <pre className="whitespace-pre-wrap break-words text-sm">
                          {JSON.stringify(submission.answers, null, 2)}
                        </pre>
                      )}
                    </div>

                    {isGraded ? (
                      <Note tone={TONES.good} icon={CheckCircle2}>
                        <p className="font-bold">Grading complete</p>
                        <p className="mt-1 text-xs leading-5">
                          Final score: {submission.marks_awarded}/{selectedAssignment.total_marks}.{" "}
                          {submission.feedback
                            ? `Feedback: ${submission.feedback}`
                            : "No additional teacher feedback was provided."}
                        </p>
                      </Note>
                    ) : hasManualQuestions ? (
                      <>
                        <Note tone={TONES.warn}>
                          <span className="text-xs leading-5">
                            Award marks only for the questions marked for manual assessment. The
                            automatically awarded {autoMarks} marks will be added to the manual score.
                          </span>
                        </Note>
                        <div className="grid gap-3 md:grid-cols-[150px_1fr]">
                          <label>
                            <span className="sp-label">Manual marks (max {manualMaximum})</span>
                            <input
                              type="number"
                              min="0"
                              max={manualMaximum}
                              value={currentGrade.marks}
                              onChange={(event) =>
                                setGrading((current) => ({
                                  ...current,
                                  [submission.id]: { ...currentGrade, marks: event.target.value },
                                }))
                              }
                              placeholder={`0 - ${manualMaximum}`}
                              className="sp-input"
                            />
                          </label>
                          <label>
                            <span className="sp-label">Feedback for learner</span>
                            <textarea
                              rows={2}
                              value={currentGrade.feedback}
                              onChange={(event) =>
                                setGrading((current) => ({
                                  ...current,
                                  [submission.id]: { ...currentGrade, feedback: event.target.value },
                                }))
                              }
                              placeholder="Give the learner constructive feedback..."
                              className="sp-input"
                            />
                          </label>
                        </div>
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => submitGrade(submission)}
                            disabled={gradingId === submission.id}
                            className="sp-btn"
                          >
                            {gradingId === submission.id ? (
                              <>
                                <Loader2 size={15} className="animate-spin" />
                                Saving grade...
                              </>
                            ) : (
                              <>
                                <CheckCircle2 size={15} />
                                Save manual grade and feedback
                              </>
                            )}
                          </button>
                        </div>
                      </>
                    ) : (
                      <Note tone={TONES.good} icon={CheckCircle2}>
                        <p className="font-bold">All questions have been automatically marked.</p>
                        <p className="mt-1 text-xs">No manual grading is required for this submission.</p>
                      </Note>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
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
        const [studentsResponse, classroomsResponse, competenciesResponse] = await Promise.all([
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
        setError(err?.response?.data?.detail || "Unable to load the teacher workspace.");
      } finally {
        if (mounted) setLoading(false);
      }
    }

    loadTeacherWorkspace();
    return () => {
      mounted = false;
    };
  }, []);

  const masterySummary = useMemo(() => {
    const summary = { EE: 0, ME: 0, AE: 0, BE: 0 };
    competencies.forEach((item) => {
      if (summary[item.mastery_level] !== undefined) summary[item.mastery_level] += 1;
    });
    return summary;
  }, [competencies]);

  const learnersNeedingSupport = useMemo(() => {
    const studentMap = new Map(students.map((student) => [String(student.id), student]));
    const grouped = new Map();

    competencies
      .filter((item) => item.mastery_level === "BE" || item.mastery_level === "AE")
      .forEach((item) => {
        const student = studentMap.get(String(item.student));
        if (!student) return;
        const key = String(student.id);
        if (!grouped.has(key)) grouped.set(key, { student, count: 0, latest: item });
        const current = grouped.get(key);
        current.count += 1;
        if (item.assessed_on && (!current.latest.assessed_on || item.assessed_on > current.latest.assessed_on)) {
          current.latest = item;
        }
      });

    return Array.from(grouped.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [students, competencies]);

  const recentAssessments = useMemo(() => {
    const studentMap = new Map(students.map((student) => [String(student.id), student]));
    return [...competencies]
      .sort((a, b) => (b.assessed_on || "").localeCompare(a.assessed_on || ""))
      .slice(0, 8)
      .map((item) => ({ ...item, studentObject: studentMap.get(String(item.student)) }));
  }, [students, competencies]);

  if (loading) {
    return (
      <section className="sp flex min-h-[60vh] items-center justify-center">
        <Styles />
        <div className="flex items-center gap-3 text-sm font-semibold">
          <Loader2 size={20} className="animate-spin" style={{ color: "var(--p)" }} />
          Loading teacher workspace...
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="sp mx-auto max-w-3xl">
        <Styles />
        <div className="sp-card flex items-start gap-3 p-6">
          <IconBadge icon={AlertTriangle} tone="r" />
          <div>
            <h2 className="font-bold">Teacher workspace unavailable</h2>
            <p className="sp-mute mt-1 text-sm">{error}</p>
          </div>
        </div>
      </section>
    );
  }

  const totalMastery = competencies.length;

  const stats = [
    { label: "Learners", value: students.length, note: "In your school", icon: Users },
    { label: "Classrooms", value: classrooms.length, note: "Active groups", icon: BookOpen },
    { label: "Assessments", value: competencies.length, note: "CBC records", icon: CheckCircle2 },
    {
      label: "Need support",
      value: learnersNeedingSupport.length,
      note: "AE and BE results",
      icon: AlertTriangle,
      alert: learnersNeedingSupport.length > 0,
    },
  ];

  return (
    <div className="space-y-6">
      <Styles />

      {/* HERO */}
      <section
        className="relative overflow-hidden rounded-3xl p-6 text-white sm:p-8"
        style={{ background: "var(--p)" }}
      >
        <div
          className="pointer-events-none absolute -right-16 -top-20 h-72 w-72 rounded-full"
          style={{ background: "rgba(255,255,255,.12)" }}
        />
        <div
          className="pointer-events-none absolute -bottom-24 right-28 h-56 w-56 rounded-full"
          style={{ background: "rgba(255,255,255,.08)" }}
        />

        <div className="relative flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-white/85">
              <GraduationCap size={16} />
              Teacher workspace
            </p>
            <h1 className="mt-3 text-3xl font-extrabold leading-tight sm:text-4xl" style={{ color: "#fff" }}>
              Teaching and learning
            </h1>
            <p className="mt-3 max-w-xl text-base text-white/90">
              {learnersNeedingSupport.length > 0
                ? `${learnersNeedingSupport.length} ${
                    learnersNeedingSupport.length === 1 ? "learner needs" : "learners need"
                  } extra support. Start with the list below, or ask the AI assistant where to focus.`
                : "Your learners, CBC assessments and mastery levels in one place."}
            </p>
          </div>

          <Link to="/teacher-portal/assignments" className="sp-btn sp-btn-light">
            Open assignments
          </Link>
        </div>
      </section>

      {/* STAT STRIP */}
      <section className="sp-card grid grid-cols-2 lg:grid-cols-4">
        {stats.map((stat, index) => (
          <div
            key={stat.label}
            className="flex items-center gap-4 p-5"
            style={{
              borderLeft: index > 0 ? "1px solid var(--line)" : "0",
              borderTop: index > 1 ? "1px solid var(--line)" : "0",
            }}
          >
            <IconBadge icon={stat.icon} tone={stat.alert ? "r" : "p"} size={40} />
            <div className="min-w-0">
              <p className="sp-display text-2xl font-extrabold">{stat.value}</p>
              <p className="text-sm font-semibold">{stat.label}</p>
              <p className="sp-mute text-xs">{stat.note}</p>
            </div>
          </div>
        ))}
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        {/* MAIN COLUMN */}
        <div className="min-w-0 space-y-6">
          <TeacherNotes classrooms={classrooms} />
          <TeacherAIAssistant />

          <section className="sp-card p-5 sm:p-6">
            <CardHeader
              icon={TrendingUp}
              title="Competency mastery overview"
              description="Current distribution of recorded CBC mastery levels"
            />
            {totalMastery ? (
              <MasterySplit counts={masterySummary} total={totalMastery} />
            ) : (
              <InlineEmpty>Mastery levels appear once assessments are recorded.</InlineEmpty>
            )}
          </section>

          <section className="sp-card p-5 sm:p-6">
            <CardHeader
              icon={Award}
              title="Recent assessments"
              description="Latest competency activity across your learners"
            />
            {recentAssessments.length === 0 ? (
              <InlineEmpty>No competency assessments have been recorded yet.</InlineEmpty>
            ) : (
              <div>
                {recentAssessments.map((item) => (
                  <div key={item.id} className="sp-row">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{getStudentName(item.studentObject)}</p>
                      <p className="sp-mute text-xs">
                        {item.learning_area || "Learning area"} · {item.assessed_on || "Date not recorded"}
                      </p>
                    </div>
                    <span title={getMasteryLabel(item.mastery_level)}>
                      <Chip tone={getMasteryTone(item.mastery_level)}>{item.mastery_level || "N/A"}</Chip>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* SIDE COLUMN */}
        <aside className="min-w-0 space-y-6">
          <section className="sp-card p-5">
            <CardHeader
              icon={AlertTriangle}
              title="Learners needing support"
              description="Approaching or below expectations"
            />
            {learnersNeedingSupport.length === 0 ? (
              <div className="py-6 text-center">
                <CheckCircle2 size={28} className="mx-auto" style={{ color: "var(--tone-good-fg)" }} />
                <p className="mt-3 text-sm font-semibold">No immediate support flags</p>
                <p className="sp-mute mt-1 text-xs">Continue monitoring learner progress.</p>
              </div>
            ) : (
              <div>
                {learnersNeedingSupport.map(({ student, count, latest }) => (
                  <div key={student.id} className="sp-row">
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                        style={{ background: "var(--r-soft)", color: "var(--r)" }}
                      >
                        {getInitials(student)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{getStudentName(student)}</p>
                        <p className="sp-mute text-xs">
                          {count} support flag{count === 1 ? "" : "s"}
                        </p>
                      </div>
                    </div>
                    <Chip tone={getMasteryTone(latest.mastery_level)}>{latest.mastery_level}</Chip>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="sp-card p-5">
            <CardHeader
              icon={BookOpen}
              title="Classrooms"
              description="Your school's active learning groups"
              action={<Chip tone={TONES.info}>{classrooms.length} active</Chip>}
            />
            {classrooms.length === 0 ? (
              <InlineEmpty>No classrooms available.</InlineEmpty>
            ) : (
              <div>
                {classrooms.slice(0, 6).map((classroom) => (
                  <div key={classroom.id} className="sp-row">
                    <p className="text-sm font-semibold">{getClassroomName(classroom)}</p>
                    <p className="sp-mute text-xs">{classroom.grade || "Grade not specified"}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}