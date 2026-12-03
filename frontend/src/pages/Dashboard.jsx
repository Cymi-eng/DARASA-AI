import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  BookOpenCheck,
  Bot,
  CreditCard,
  GraduationCap,
  Loader2,
  School,
  Send,
  Sparkles,
  Users,
} from "lucide-react";

import api from "../api";

/* =========================================================
   THEME-AWARE STYLES
   Colours, fonts and light/dark mode all come from the CSS
   variables that ThemeContext sets, so this page follows the
   palette each person chooses.
========================================================= */

const DASHBOARD_CSS = `
.sp-card{background:var(--surface);border:1px solid var(--line);border-radius:16px}
.sp-panel{background:var(--bg);border:1px solid var(--line);border-radius:12px}
.sp-mute{color:var(--mute)}
.sp-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;background:var(--p);color:#fff;
  font-weight:700;font-size:14px;border-radius:12px;padding:10px 18px;transition:filter .15s}
.sp-btn:hover{filter:brightness(.92)}
.sp-btn:disabled{opacity:.5;cursor:not-allowed}
.sp-btn-ghost{background:var(--surface);color:var(--ink);border:1px solid var(--line)}
.sp-btn-ghost:hover{filter:none;border-color:var(--a);color:var(--a-ink)}
.sp-btn-sm{padding:7px 12px;font-size:13px;border-radius:10px}
.sp-input{width:100%;border:1px solid var(--line);border-radius:12px;padding:11px 14px;font-size:14px;
  background:var(--surface);color:var(--ink);outline:none;transition:border-color .15s,box-shadow .15s}
.sp-input:focus{border-color:var(--a);box-shadow:0 0 0 3px var(--a-soft)}
.sp-input::placeholder{color:var(--mute)}
.sp-chip{display:inline-flex;align-items:center;gap:4px;border-radius:999px;padding:3px 10px;font-size:12px;font-weight:700;white-space:nowrap}
.sp-tile{display:block;padding:20px;transition:background .15s}
.sp-tile:hover{background:var(--bg)}
.sp-tile:hover .sp-arrow{color:var(--p-ink);transform:translateX(3px)}
.sp-arrow{color:var(--mute);transition:transform .15s,color .15s}
.sp-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 0;border-top:1px solid var(--line)}
.sp-row:first-child{border-top:0}
.sp *:focus-visible{outline:2px solid var(--a-ink);outline-offset:2px}
@media (prefers-reduced-motion:reduce){.sp *{transition:none!important}}
`;

const TONES = {
  info: { bg: "var(--p-soft)", fg: "var(--p-ink)" },
  warn: { bg: "var(--tone-warn-bg)", fg: "var(--tone-warn-fg)" },
  bad: { bg: "var(--tone-bad-bg)", fg: "var(--tone-bad-fg)" },
};

function Chip({ tone, children }) {
  return (
    <span className="sp-chip" style={{ background: tone.bg, color: tone.fg }}>
      {children}
    </span>
  );
}

function IconBadge({ icon: Icon, size = 40 }) {
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-xl"
      style={{ background: "var(--p-soft)", color: "var(--p-ink)", width: size, height: size }}
    >
      <Icon size={size * 0.48} />
    </span>
  );
}

// NOTE: every `path` below must match a <Route path="..."> in your router
// (and the paths used by your sidebar links).
const statCards = [
  {
    key: "students",
    label: "Students",
    icon: GraduationCap,
    description: "Enrolled learners",
    path: "/students",
  },
  {
    key: "teachers",
    label: "Teachers",
    icon: Users,
    description: "Teaching staff",
    path: "/teachers",
  },
  {
    key: "classrooms",
    label: "Classrooms",
    icon: School,
    description: "Active learning spaces",
    path: "/classrooms",
  },
  {
    key: "assessments",
    label: "CBC Assessments",
    icon: BookOpenCheck,
    description: "Competency records",
    path: "/competencies",
  },
  {
    key: "payments",
    label: "Fee Payments",
    icon: CreditCard,
    description: "Recorded transactions",
    path: "/finance",
  },
];

const quickAccess = [
  {
    label: "Students",
    description: "Manage learner records",
    icon: GraduationCap,
    path: "/students",
  },
  {
    label: "Classrooms",
    description: "Manage classes and grades",
    icon: School,
    path: "/classrooms",
  },
  {
    label: "CBC Assessment",
    description: "Track competency progress",
    icon: BookOpenCheck,
    path: "/competencies",
  },
  {
    label: "Finance",
    description: "Manage school payments",
    icon: CreditCard,
    path: "/finance",
  },
];

function generateAdminAIResponse({ message, dashboard }) {
  const question = message.toLowerCase();

  const students = Number(dashboard?.students ?? 0);
  const teachers = Number(dashboard?.teachers ?? 0);
  const classrooms = Number(dashboard?.classrooms ?? 0);
  const assessments = Number(dashboard?.assessments ?? 0);
  const payments = Number(dashboard?.payments ?? 0);

  if (
    question.includes("student") ||
    question.includes("learner") ||
    question.includes("enrollment")
  ) {
    return {
      title: "Learner overview",
      body:
        `The school currently has ${students.toLocaleString()} recorded learners. ` +
        `Use the Students area to review learner records, admissions, and school enrolment information.`,
    };
  }

  if (question.includes("teacher") || question.includes("staff")) {
    return {
      title: "Teaching staff overview",
      body:
        `There are ${teachers.toLocaleString()} teaching staff records currently available. ` +
        `You can review teacher assignments and classroom coverage from the relevant administration areas.`,
    };
  }

  if (question.includes("class") || question.includes("classroom")) {
    return {
      title: "Classroom overview",
      body:
        `The dashboard currently records ${classrooms.toLocaleString()} active classroom groups. ` +
        `Review the Classrooms section when you need to inspect grades, groups, or classroom organisation.`,
    };
  }

  if (
    question.includes("assessment") ||
    question.includes("cbc") ||
    question.includes("competenc")
  ) {
    return {
      title: "CBC assessment overview",
      body:
        `There are ${assessments.toLocaleString()} competency assessment records currently available. ` +
        `These records provide the foundation for monitoring continuous learner progress and identifying areas that may require instructional attention.`,
    };
  }

  if (
    question.includes("finance") ||
    question.includes("payment") ||
    question.includes("fee")
  ) {
    return {
      title: "Finance overview",
      body:
        `The dashboard currently contains ${payments.toLocaleString()} recorded fee payment transactions. ` +
        `Use the Finance area to review payment records and the school's fee ledger.`,
    };
  }

  if (
    question.includes("overview") ||
    question.includes("summary") ||
    question.includes("status")
  ) {
    return {
      title: "School operations summary",
      body:
        `Darasa-AI currently records ${students.toLocaleString()} learners, ` +
        `${teachers.toLocaleString()} teachers, ${classrooms.toLocaleString()} classrooms, ` +
        `${assessments.toLocaleString()} CBC assessments, and ` +
        `${payments.toLocaleString()} fee payment transactions.`,
    };
  }

  if (
    question.includes("priority") ||
    question.includes("focus") ||
    question.includes("attention") ||
    question.includes("next")
  ) {
    const priorities = [
      {
        value: assessments,
        text: "review CBC assessment activity and learner competency progress",
      },
      {
        value: students,
        text: "review learner records and enrolment information",
      },
      {
        value: teachers,
        text: "review teaching staff and classroom coverage",
      },
      {
        value: payments,
        text: "review school fee payment records",
      },
    ].sort((a, b) => b.value - a.value);

    return {
      title: "Suggested administrative review",
      body:
        `Based on the data currently available, you may want to review ${priorities[0].text}. ` +
        `The dashboard shows ${priorities[0].value.toLocaleString()} records in that area.`,
    };
  }

  return {
    title: "Admin AI insight",
    body:
      `I can help you interpret the current school dashboard. ` +
      `The system currently records ${students.toLocaleString()} learners, ` +
      `${teachers.toLocaleString()} teachers, ${classrooms.toLocaleString()} classrooms, ` +
      `${assessments.toLocaleString()} CBC assessments, and ` +
      `${payments.toLocaleString()} fee payments. ` +
      `Try asking about learners, teachers, classrooms, CBC assessments, finance, or the school's overall status.`,
  };
}

function AdminAIAssistant({ dashboard }) {
  const [message, setMessage] = useState("");
  const [response, setResponse] = useState(null);

  const suggestedQuestions = useMemo(
    () => [
      "Give me a school overview",
      "How many learners are recorded?",
      "How is our CBC assessment activity?",
      "What should I focus on next?",
    ],
    []
  );

  function askAI(question) {
    const cleanQuestion = question.trim();

    if (!cleanQuestion) return;

    const result = generateAdminAIResponse({
      message: cleanQuestion,
      dashboard,
    });

    setResponse({
      question: cleanQuestion,
      ...result,
    });

    setMessage("");
  }

  function handleSubmit(event) {
    event.preventDefault();
    askAI(message);
  }

  return (
    <section className="sp-card p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <IconBadge icon={Bot} size={40} />
          <div>
            <h2 className="text-lg font-bold">Admin AI assistant</h2>
            <p className="sp-mute max-w-xl text-sm">
              Ask about your school's learners, teachers, classrooms, CBC activity and finances.
            </p>
          </div>
        </div>
        <Chip tone={TONES.info}>
          <Sparkles size={12} /> Live insights
        </Chip>
      </div>

      <div className="flex flex-wrap gap-2">
        {suggestedQuestions.map((question) => (
          <button
            key={question}
            type="button"
            onClick={() => askAI(question)}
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
          placeholder="Ask about your school data..."
          aria-label="Ask about your school data"
          className="sp-input min-w-0 flex-1"
        />

        <button type="submit" disabled={!message.trim()} className="sp-btn">
          <Send size={16} />
          Ask AI
        </button>
      </form>

      {response && (
        <div className="mt-4 rounded-xl p-4" style={{ background: "var(--a-soft)" }}>
          <p className="sp-mute text-xs font-semibold">Your question</p>
          <p className="mt-0.5 text-sm font-semibold">{response.question}</p>
          <p className="mt-4 text-sm font-bold" style={{ color: "var(--a-ink)" }}>
            {response.title}
          </p>
          <p className="mt-1 text-sm leading-7">{response.body}</p>
        </div>
      )}

      <p className="sp-mute mt-4 text-xs">
        <span className="font-semibold">Data source:</span> current dashboard records returned by
        Darasa-AI.
      </p>
    </section>
  );
}

function Dashboard() {
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadDashboard() {
      try {
        setLoading(true);
        setError("");

        const response = await api.get("/dashboard/");

        if (isMounted) {
          setDashboard(response.data);
        }
      } catch (requestError) {
        if (isMounted) {
          setError(
            requestError.response?.data?.detail ||
              "Unable to load dashboard data."
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    loadDashboard();

    return () => {
      isMounted = false;
    };
  }, []);

  const totalRecords = dashboard
    ? Object.values(dashboard).reduce(
        (total, value) => (typeof value === "number" ? total + value : total),
        0
      )
    : 0;

  return (
    <div className="space-y-6">
      <style>{DASHBOARD_CSS}</style>

      {/* Hero */}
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
            <p className="text-sm font-semibold text-white/85">School overview</p>
            <h1 className="mt-3 text-3xl font-extrabold leading-tight sm:text-4xl" style={{ color: "#fff" }}>
              Dashboard
            </h1>
            <p className="mt-3 max-w-xl text-base text-white/90">
              Monitor learners, teaching activity, CBC assessments and school operations from one
              place.
            </p>
          </div>

          <div className="rounded-2xl px-5 py-4" style={{ background: "rgba(255,255,255,.18)" }}>
            <p className="text-sm text-white/85">Total records</p>
            <p className="sp-display text-3xl font-extrabold">
              {loading ? "—" : totalRecords.toLocaleString()}
            </p>
          </div>
        </div>
      </section>

      {/* Loading */}
      {loading && (
        <div className="sp-card flex min-h-[240px] items-center justify-center">
          <div className="sp-mute flex items-center gap-3 text-sm font-medium">
            <Loader2 className="animate-spin" size={20} style={{ color: "var(--p)" }} />
            Loading school data...
          </div>
        </div>
      )}

      {/* Error */}
      {!loading && error && (
        <div
          role="alert"
          className="flex items-start gap-4 rounded-2xl p-5"
          style={{ background: TONES.bad.bg, color: TONES.bad.fg }}
        >
          <AlertCircle className="mt-0.5 shrink-0" size={21} />

          <div>
            <p className="font-semibold">Dashboard data could not be loaded</p>
            <p className="mt-1 text-sm leading-6">{error}</p>
          </div>
        </div>
      )}

      {/* Dashboard content */}
      {!loading && !error && dashboard && (
        <>
          {/* Statistics: one strip, each cell links to its area */}
          <section className="sp-card grid overflow-hidden sm:grid-cols-2 xl:grid-cols-5">
            {statCards.map((card, index) => {
              const Icon = card.icon;
              const value = dashboard[card.key] ?? 0;

              return (
                <Link
                  key={card.key}
                  to={card.path}
                  className="sp-tile"
                  style={{ borderTop: index > 0 ? "1px solid var(--line)" : "0" }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <IconBadge icon={Icon} size={40} />
                    <ArrowRight size={17} className="sp-arrow" />
                  </div>

                  <p className="sp-display mt-4 text-3xl font-extrabold">
                    {Number(value).toLocaleString()}
                  </p>
                  <p className="mt-0.5 text-sm font-semibold">{card.label}</p>
                  <p className="sp-mute text-xs">{card.description}</p>
                </Link>
              );
            })}
          </section>

          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
            {/* Main column */}
            <div className="min-w-0 space-y-6">
              <AdminAIAssistant dashboard={dashboard} />

              <section className="sp-card p-5 sm:p-6">
                <div className="mb-5 flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-bold">Education management overview</h2>
                    <p className="sp-mute text-sm">Your current school data at a glance.</p>
                  </div>
                  <IconBadge icon={BarChart3} size={40} />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sp-panel p-5">
                    <p className="sp-mute text-sm font-medium">Learner population</p>
                    <p className="sp-display mt-2 text-4xl font-extrabold">
                      {Number(dashboard.students ?? 0).toLocaleString()}
                    </p>
                    <p className="sp-mute mt-2 text-xs">Students currently recorded in Darasa-AI</p>
                  </div>

                  <div className="sp-panel p-5">
                    <p className="sp-mute text-sm font-medium">Assessment activity</p>
                    <p className="sp-display mt-2 text-4xl font-extrabold">
                      {Number(dashboard.assessments ?? 0).toLocaleString()}
                    </p>
                    <p className="sp-mute mt-2 text-xs">Competency assessment records</p>
                  </div>
                </div>
              </section>
            </div>

            {/* Side column */}
            <aside className="min-w-0 space-y-6">
              <section className="sp-card p-5">
                <div className="mb-2">
                  <h2 className="text-base font-bold">Quick access</h2>
                  <p className="sp-mute text-xs">Common school administration areas.</p>
                </div>

                <div>
                  {quickAccess.map((item) => {
                    const Icon = item.icon;

                    return (
                      <Link key={item.path} to={item.path} className="sp-row group">
                        <span className="flex min-w-0 items-center gap-3">
                          <IconBadge icon={Icon} size={36} />
                          <span className="min-w-0">
                            <span className="block text-sm font-semibold">{item.label}</span>
                            <span className="sp-mute block text-xs">{item.description}</span>
                          </span>
                        </span>
                        <ArrowRight size={16} className="sp-arrow shrink-0" />
                      </Link>
                    );
                  })}
                </div>
              </section>

              <section className="rounded-2xl p-5" style={{ background: "var(--a-soft)" }}>
                <IconBadge icon={BookOpenCheck} size={40} />

                <h2 className="mt-4 text-base font-bold">CBC intelligence</h2>
                <p className="sp-mute mt-1 text-sm leading-6">
                  Darasa-AI turns continuous competency assessments into actionable learning
                  insights for teachers and school administrators.
                </p>

                <div
                  className="mt-5 rounded-xl p-4"
                  style={{ background: TONES.warn.bg, color: TONES.warn.fg }}
                >
                  <p className="text-sm font-semibold">Current assessments</p>
                  <p className="sp-display mt-1 text-3xl font-extrabold">
                    {Number(dashboard.assessments ?? 0).toLocaleString()}
                  </p>
                </div>
              </section>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}

export default Dashboard;