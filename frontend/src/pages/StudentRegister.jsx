
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Eye,
  EyeOff,
  GraduationCap,
  LoaderCircle,
  LockKeyhole,
  UserPlus,
  UsersRound,
} from "lucide-react";

import api from "../api.js";
import classImage from "../assets/class.avif";

const GRADES = [
  ["PP1", "Pre-Primary 1"],
  ["PP2", "Pre-Primary 2"],
  ["G1", "Grade 1"],
  ["G2", "Grade 2"],
  ["G3", "Grade 3"],
  ["G4", "Grade 4"],
  ["G5", "Grade 5"],
  ["G6", "Grade 6"],
];

function StudentRegister() {
  const navigate = useNavigate();

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [classrooms, setClassrooms] = useState([]);
  const [loadingClassrooms, setLoadingClassrooms] = useState(true);
  const [classroomError, setClassroomError] = useState("");

  const [form, setForm] = useState({
    first_name: "",
    last_name: "",
    admission_number: "",
    grade: "",
    requested_classroom: "",
    date_of_birth: "",
    guardian_name: "",
    guardian_phone: "",
    password: "",
    confirm_password: "",
  });

  useEffect(() => {
    let active = true;

    async function loadClassrooms() {
      try {
        setLoadingClassrooms(true);
        setClassroomError("");

        const response = await api.get(
  "/auth/registration-classrooms/"
);
        const data = response.data;

        const results = Array.isArray(data)
          ? data
          : data.results || [];

        if (active) {
          setClassrooms(results);
        }
      } catch (err) {
        if (active) {
          setClassroomError(
            "Unable to load classrooms. Please refresh and try again."
          );
        }
      } finally {
        if (active) {
          setLoadingClassrooms(false);
        }
      }
    }

    loadClassrooms();

    return () => {
      active = false;
    };
  }, []);

  const filteredClassrooms = useMemo(() => {
    return classrooms.filter(
      (classroom) => classroom.grade === form.grade
    );
  }, [classrooms, form.grade]);

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
      ...(name === "grade"
        ? { requested_classroom: "" }
        : {}),
    }));

    if (error) {
      setError("");
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!form.requested_classroom) {
      setError("Please select a classroom.");
      return;
    }

    if (form.password !== form.confirm_password) {
      setError("Your passwords do not match.");
      return;
    }

    if (form.password.length < 8) {
      setError(
        "Your password must contain at least 8 characters."
      );
      return;
    }

    const payload = {
      first_name: form.first_name.trim(),
      last_name: form.last_name.trim(),
      admission_number: form.admission_number.trim(),
      grade: form.grade,
      requested_classroom: Number(form.requested_classroom),
      password: form.password,
      guardian_name: form.guardian_name.trim(),
      guardian_phone: form.guardian_phone.trim(),
    };

    if (form.date_of_birth) {
      payload.date_of_birth = form.date_of_birth;
    }

    setSubmitting(true);

    try {
      const response = await api.post(
        "/auth/student-register/",
        payload
      );

      setSuccess(
        response.data.message ||
          "Your student account has been created successfully. Your classroom request is awaiting teacher approval."
      );

      setTimeout(() => {
        navigate("/login", {
          state: {
            registered: true,
            admissionNumber: payload.admission_number,
          },
        });
      }, 1800);
    } catch (err) {
      const data = err.response?.data;

      if (data && typeof data === "object") {
        const messages = Object.entries(data)
          .map(([field, value]) => {
            const detail = Array.isArray(value)
              ? value.join(" ")
              : typeof value === "object" && value !== null
                ? JSON.stringify(value)
                : String(value);

            return `${field.replaceAll("_", " ")}: ${detail}`;
          })
          .join("\n");

        setError(
          messages ||
            "Registration failed. Please check your details."
        );
      } else {
        setError(
          "Unable to connect to the server. Please try again."
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  const inputClass =
    "w-full h-[54px] rounded-xl border border-[#e5e2d8] bg-white px-4 text-sm text-[#173c30] outline-none transition focus:border-[#0b5d43] focus:ring-2 focus:ring-[#0b5d43]/10 disabled:cursor-not-allowed disabled:bg-[#f1f0eb]";

  const labelClass =
    "mb-2 block text-[11px] font-bold uppercase tracking-[1.3px] text-[#52645b]";

  return (
    <div className="min-h-screen bg-[#f8f7f2] lg:flex">
      {/* LEFT BRAND PANEL */}

      <section className="relative hidden min-h-screen w-[56%] overflow-hidden lg:flex">
        <img
          src={classImage}
          alt="Students learning in a classroom"
          className="absolute inset-0 h-full w-full object-cover"
        />

        <div className="absolute inset-0 bg-gradient-to-br from-[#03251b]/95 via-[#07382a]/85 to-[#0b5d43]/75" />

        <div className="absolute -left-32 top-1/4 h-[500px] w-[500px] rounded-full border border-[#efc34d]/20" />
        <div className="absolute -left-20 top-[30%] h-[420px] w-[420px] rounded-full border border-[#efc34d]/15" />

        <div className="relative z-10 flex w-full flex-col justify-between p-12 xl:p-16">
          <Link
            to="/login"
            className="inline-flex w-fit items-center gap-2 text-sm font-medium text-white/80 transition hover:text-[#efc34d]"
          >
            <ArrowLeft size={17} />
            Back to login
          </Link>

          <div className="max-w-xl">
            <div className="mb-7 flex h-16 w-16 items-center justify-center rounded-2xl border border-[#efc34d]/40 bg-white/10 text-[#efc34d] backdrop-blur-sm">
              <GraduationCap size={34} />
            </div>

            <p className="mb-4 text-xs font-bold uppercase tracking-[3px] text-[#efc34d]">
              Welcome to DARASA-AI
            </p>

            <h1 className="text-4xl font-extrabold leading-tight text-white xl:text-5xl">
              Your learning journey starts here.
            </h1>

            <p className="mt-6 max-w-lg text-base leading-8 text-white/75">
              Create your student account and become part of a
              learning environment designed to help every learner
              grow, improve and succeed.
            </p>

            <div className="mt-10 space-y-5">
              <div className="flex items-center gap-4">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-[#efc34d]">
                  <BookOpen size={21} />
                </div>

                <div>
                  <p className="font-semibold text-white">
                    Personalized learning
                  </p>
                  <p className="text-sm text-white/60">
                    Learn and track your progress.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-[#efc34d]">
                  <UsersRound size={21} />
                </div>

                <div>
                  <p className="font-semibold text-white">
                    Teacher-guided classrooms
                  </p>
                  <p className="text-sm text-white/60">
                    Request your classroom and wait for teacher approval.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <p className="text-xs tracking-wide text-white/50">
            DARASA-AI · Adaptive Learning Infrastructure
          </p>
        </div>

        <div
          className="absolute right-0 top-0 h-full w-10 bg-[#f8f7f2]"
          style={{
            clipPath:
              "polygon(100% 0, 100% 100%, 0 100%, 100% 0)",
            opacity: 0.95,
          }}
        />
      </section>

      {/* RIGHT REGISTRATION PANEL */}

      <section className="flex min-h-screen flex-1 items-center justify-center px-5 py-10 sm:px-10 lg:w-[44%] lg:px-12">
        <div className="w-full max-w-[540px]">
          <Link
            to="/login"
            className="mb-8 inline-flex items-center gap-2 text-sm font-semibold text-[#0b5d43] transition hover:text-[#efbd43] lg:hidden"
          >
            <ArrowLeft size={17} />
            Back to login
          </Link>

          {/* BRAND */}

          <div className="mb-8">
            <div className="mb-7 flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#0b5d43] text-[#efc34d] shadow-lg shadow-[#0b5d43]/15">
                <GraduationCap size={26} />
              </div>

              <div>
                <h2 className="text-xl font-extrabold tracking-tight text-[#0b4d39]">
                  DARASA-AI
                </h2>
                <p className="text-[10px] font-bold uppercase tracking-[2px] text-[#9a8a57]">
                  Learning without limits
                </p>
              </div>
            </div>

            <p className="mb-2 text-xs font-bold uppercase tracking-[2px] text-[#b18a2e]">
              Student registration
            </p>

            <h1 className="text-3xl font-extrabold tracking-tight text-[#123d2e] sm:text-[36px]">
              Create your account
            </h1>

            <p className="mt-3 text-sm leading-6 text-[#718078]">
              Enter your details below to get started with DARASA-AI.
            </p>
          </div>

          {error && (
            <div className="mb-5 whitespace-pre-line rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {success && (
            <div className="mb-5 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
              {success}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* STUDENT DETAILS */}

            <div>
              <h3 className="mb-4 text-xs font-extrabold uppercase tracking-[1.5px] text-[#0b5d43]">
                Personal information
              </h3>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelClass}>
                    First name *
                  </label>

                  <input
                    name="first_name"
                    value={form.first_name}
                    onChange={handleChange}
                    required
                    autoComplete="given-name"
                    className={inputClass}
                    placeholder="First name"
                  />
                </div>

                <div>
                  <label className={labelClass}>
                    Last name *
                  </label>

                  <input
                    name="last_name"
                    value={form.last_name}
                    onChange={handleChange}
                    required
                    autoComplete="family-name"
                    className={inputClass}
                    placeholder="Last name"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className={labelClass}>
                Admission number *
              </label>

              <input
                name="admission_number"
                value={form.admission_number}
                onChange={handleChange}
                required
                autoComplete="username"
                className={inputClass}
                placeholder="Enter your admission number"
              />

              <p className="mt-2 text-xs text-[#89958e]">
                This will be your username when signing in.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className={labelClass}>
                  Grade *
                </label>

                <select
                  name="grade"
                  value={form.grade}
                  onChange={handleChange}
                  required
                  className={inputClass}
                >
                  <option value="">Select grade</option>

                  {GRADES.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={labelClass}>
                  Date of birth
                </label>

                <input
                  type="date"
                  name="date_of_birth"
                  value={form.date_of_birth}
                  onChange={handleChange}
                  className={inputClass}
                />
              </div>
            </div>

            {/* REQUESTED CLASSROOM */}

            <div>
              <label className={labelClass}>
                Requested classroom *
              </label>

              <select
                name="requested_classroom"
                value={form.requested_classroom}
                onChange={handleChange}
                required
                disabled={
                  !form.grade ||
                  loadingClassrooms ||
                  Boolean(classroomError)
                }
                className={inputClass}
              >
                <option value="">
                  {!form.grade
                    ? "Select a grade first"
                    : loadingClassrooms
                      ? "Loading classrooms..."
                      : "Select classroom"}
                </option>

                {filteredClassrooms.map((classroom) => (
                  <option
                    key={classroom.id}
                    value={classroom.id}
                  >
                    {classroom.name}
                  </option>
                ))}
              </select>

              {classroomError && (
                <p className="mt-2 text-xs text-red-600">
                  {classroomError}
                </p>
              )}

              {form.grade &&
                !loadingClassrooms &&
                !classroomError &&
                filteredClassrooms.length === 0 && (
                  <p className="mt-2 text-xs text-amber-700">
                    No classrooms are currently available for this
                    grade. Please contact the school administrator.
                  </p>
                )}

              <p className="mt-2 text-xs text-[#89958e]">
                Choose the classroom you are requesting to join.
                Your teacher must approve your request.
              </p>
            </div>

            {/* GUARDIAN DETAILS */}

            <div className="border-t border-[#e8e5dc] pt-5">
              <h3 className="mb-4 text-xs font-extrabold uppercase tracking-[1.5px] text-[#0b5d43]">
                Parent / guardian details
              </h3>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelClass}>
                    Guardian name
                  </label>

                  <input
                    name="guardian_name"
                    value={form.guardian_name}
                    onChange={handleChange}
                    className={inputClass}
                    placeholder="Guardian name"
                  />
                </div>

                <div>
                  <label className={labelClass}>
                    Guardian phone
                  </label>

                  <input
                    type="tel"
                    name="guardian_phone"
                    value={form.guardian_phone}
                    onChange={handleChange}
                    className={inputClass}
                    placeholder="Phone number"
                  />
                </div>
              </div>
            </div>

            {/* PASSWORD */}

            <div className="border-t border-[#e8e5dc] pt-5">
              <h3 className="mb-4 text-xs font-extrabold uppercase tracking-[1.5px] text-[#0b5d43]">
                Account security
              </h3>

              <div className="space-y-4">
                <div>
                  <label className={labelClass}>
                    Password *
                  </label>

                  <div className="relative">
                    <LockKeyhole
                      size={18}
                      className="absolute left-4 top-1/2 -translate-y-1/2 text-[#9ba79f]"
                    />

                    <input
                      type={showPassword ? "text" : "password"}
                      name="password"
                      value={form.password}
                      onChange={handleChange}
                      required
                      minLength={8}
                      autoComplete="new-password"
                      className={`${inputClass} pl-11 pr-12`}
                      placeholder="At least 8 characters"
                    />

                    <button
                      type="button"
                      onClick={() =>
                        setShowPassword((value) => !value)
                      }
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-[#829087] hover:text-[#0b5d43]"
                      aria-label={
                        showPassword
                          ? "Hide password"
                          : "Show password"
                      }
                    >
                      {showPassword ? (
                        <EyeOff size={19} />
                      ) : (
                        <Eye size={19} />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label className={labelClass}>
                    Confirm password *
                  </label>

                  <div className="relative">
                    <LockKeyhole
                      size={18}
                      className="absolute left-4 top-1/2 -translate-y-1/2 text-[#9ba79f]"
                    />

                    <input
                      type={
                        showConfirmPassword
                          ? "text"
                          : "password"
                      }
                      name="confirm_password"
                      value={form.confirm_password}
                      onChange={handleChange}
                      required
                      minLength={8}
                      autoComplete="new-password"
                      className={`${inputClass} pl-11 pr-12`}
                      placeholder="Confirm your password"
                    />

                    <button
                      type="button"
                      onClick={() =>
                        setShowConfirmPassword((value) => !value)
                      }
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-[#829087] hover:text-[#0b5d43]"
                      aria-label={
                        showConfirmPassword
                          ? "Hide password"
                          : "Show password"
                      }
                    >
                      {showConfirmPassword ? (
                        <EyeOff size={19} />
                      ) : (
                        <Eye size={19} />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* SUBMIT */}

            <button
              type="submit"
              disabled={
                submitting ||
                loadingClassrooms ||
                Boolean(classroomError)
              }
              className="group flex h-[58px] w-full items-center justify-center gap-3 rounded-xl bg-[#0b5d43] px-5 text-sm font-bold text-white shadow-lg shadow-[#0b5d43]/15 transition hover:bg-[#084936] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <LoaderCircle
                    size={20}
                    className="animate-spin"
                  />
                  Creating account...
                </>
              ) : (
                <>
                  <UserPlus size={19} />
                  Create Student Account
                  <ArrowRight
                    size={18}
                    className="transition-transform group-hover:translate-x-1"
                  />
                </>
              )}
            </button>
          </form>

          <div className="mt-7 rounded-xl border border-[#e8e3d5] bg-white/70 p-4 text-center">
            <p className="text-sm text-[#718078]">
              Already have an account?{" "}
              <Link
                to="/login"
                className="font-bold text-[#0b5d43] transition hover:text-[#b18a2e]"
              >
                Sign in
              </Link>
            </p>
          </div>

          <p className="mt-6 text-center text-[11px] leading-5 text-[#9aa39d]">
            Your requested classroom will be reviewed by your teacher
            before access is granted.
            <br />
            DARASA-AI · Secure Student Access
          </p>
        </div>
      </section>
    </div>
  );
}

export default StudentRegister;
