
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  BookOpen,
  GraduationCap,
  LoaderCircle,
  UserPlus,
} from "lucide-react";
import api from "../api.js";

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

export default function StudentRegister() {
  const navigate = useNavigate();

  const [schools, setSchools] = useState([]);
  const [loadingSchools, setLoadingSchools] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [form, setForm] = useState({
    first_name: "",
    last_name: "",
    admission_number: "",
    grade: "",
    school: "",
    date_of_birth: "",
    guardian_name: "",
    guardian_phone: "",
    password: "",
    confirm_password: "",
  });

  useEffect(() => {
    let active = true;

    async function loadSchools() {
      try {
        const response = await api.get("/schools/");
        const data = response.data;
        const schoolList = Array.isArray(data)
          ? data
          : data.results || [];

        if (active) {
          setSchools(schoolList);
        }
      } catch {
        if (active) {
          setError(
            "We could not load the schools. Please refresh the page or contact your school administrator."
          );
        }
      } finally {
        if (active) setLoadingSchools(false);
      }
    }

    loadSchools();

    return () => {
      active = false;
    };
  }, []);

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (form.password !== form.confirm_password) {
      setError("Your passwords do not match.");
      return;
    }

    if (form.password.length < 8) {
      setError("Your password must contain at least 8 characters.");
      return;
    }

    if (!form.school) {
      setError("Please select your school.");
      return;
    }

    const payload = {
      first_name: form.first_name.trim(),
      last_name: form.last_name.trim(),
      admission_number: form.admission_number.trim(),
      grade: form.grade,
      school: Number(form.school),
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
        "/auth/register/student/",
        payload
      );

      setSuccess(
        response.data.message ||
          "Your student account has been created successfully."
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
              : String(value);

            return `${field.replaceAll("_", " ")}: ${detail}`;
          })
          .join("\n");

        setError(
          messages || "Registration failed. Please check your details."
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

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <div className="hidden lg:flex lg:w-1/2 relative bg-slate-900 text-white flex-col justify-between p-12 overflow-hidden">
        <div className="absolute inset-0 opacity-25">
          <div className="absolute inset-0 bg-gradient-to-br from-blue-600 via-slate-900 to-indigo-950" />
        </div>

        <div className="relative z-10">
          <Link to="/login" className="inline-flex items-center gap-2 text-sm text-slate-300 hover:text-white">
            <ArrowLeft size={16} />
            Back to login
          </Link>

          <div className="mt-20 max-w-lg">
            <div className="w-14 h-14 rounded-2xl bg-white/10 flex items-center justify-center mb-7">
              <GraduationCap size={30} />
            </div>

            <h1 className="text-4xl font-bold leading-tight">
              Start your learning journey with DARASA-AI.
            </h1>

            <p className="mt-5 text-slate-300 leading-7">
              Create your student account and connect with the classroom
              managed by your teacher.
            </p>
          </div>
        </div>

        <div className="relative z-10 text-sm text-slate-400">
          DARASA-AI · Adaptive Learning Infrastructure
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-5 sm:p-10">
        <div className="w-full max-w-xl">
          <Link
            to="/login"
            className="lg:hidden inline-flex items-center gap-2 text-sm text-slate-600 mb-8"
          >
            <ArrowLeft size={16} />
            Back to login
          </Link>

          <div className="mb-8">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-11 h-11 rounded-xl bg-blue-600 text-white flex items-center justify-center">
                <BookOpen size={23} />
              </div>
              <span className="font-bold text-xl text-slate-900">
                DARASA-AI
              </span>
            </div>

            <h2 className="text-3xl font-bold text-slate-900">
              Create your student account
            </h2>
            <p className="text-slate-500 mt-2">
              Enter your details to register. Your teacher will assign you
              to your classroom.
            </p>
          </div>

          {error && (
            <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 whitespace-pre-line">
              {error}
            </div>
          )}

          {success && (
            <div className="mb-5 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
              {success}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  First name *
                </label>
                <input
                  name="first_name"
                  value={form.first_name}
                  onChange={handleChange}
                  required
                  autoComplete="given-name"
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  placeholder="First name"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Last name *
                </label>
                <input
                  name="last_name"
                  value={form.last_name}
                  onChange={handleChange}
                  required
                  autoComplete="family-name"
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  placeholder="Last name"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Admission number *
              </label>
              <input
                name="admission_number"
                value={form.admission_number}
                onChange={handleChange}
                required
                autoComplete="username"
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                placeholder="Enter your admission number"
              />
              <p className="text-xs text-slate-400 mt-1">
                You will use this number to log in.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  School *
                </label>
                <select
                  name="school"
                  value={form.school}
                  onChange={handleChange}
                  required
                  disabled={loadingSchools || schools.length === 0}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-blue-500 disabled:bg-slate-100"
                >
                  <option value="">
                    {loadingSchools ? "Loading schools..." : "Select school"}
                  </option>
                  {schools.map((school) => (
                    <option key={school.id} value={school.id}>
                      {school.name || school.school_name || `School ${school.id}`}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Grade *
                </label>
                <select
                  name="grade"
                  value={form.grade}
                  onChange={handleChange}
                  required
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-blue-500"
                >
                  <option value="">Select grade</option>
                  {GRADES.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Date of birth
              </label>
              <input
                type="date"
                name="date_of_birth"
                value={form.date_of_birth}
                onChange={handleChange}
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-blue-500"
              />
            </div>

            <div className="border-t border-slate-200 pt-5">
              <h3 className="font-semibold text-slate-800 mb-4">
                Parent / Guardian details
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Guardian name
                  </label>
                  <input
                    name="guardian_name"
                    value={form.guardian_name}
                    onChange={handleChange}
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-blue-500"
                    placeholder="Guardian name"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Guardian phone
                  </label>
                  <input
                    type="tel"
                    name="guardian_phone"
                    value={form.guardian_phone}
                    onChange={handleChange}
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-blue-500"
                    placeholder="Phone number"
                  />
                </div>
              </div>
            </div>

            <div className="border-t border-slate-200 pt-5">
              <h3 className="font-semibold text-slate-800 mb-4">
                Account security
              </h3>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Password *
                  </label>
                  <input
                    type="password"
                    name="password"
                    value={form.password}
                    onChange={handleChange}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-blue-500"
                    placeholder="At least 8 characters"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Confirm password *
                  </label>
                  <input
                    type="password"
                    name="confirm_password"
                    value={form.confirm_password}
                    onChange={handleChange}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-blue-500"
                    placeholder="Enter your password again"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || loadingSchools || schools.length === 0}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold py-3.5 transition"
            >
              {submitting ? (
                <>
                  <LoaderCircle size={19} className="animate-spin" />
                  Creating account...
                </>
              ) : (
                <>
                  <UserPlus size={19} />
                  Create student account
                </>
              )}
            </button>
          </form>

          <p className="text-center text-sm text-slate-500 mt-7">
            Already have an account?{" "}
            <Link to="/login" className="font-semibold text-blue-600 hover:text-blue-700">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
