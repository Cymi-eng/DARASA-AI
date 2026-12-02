
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Eye, EyeOff, GraduationCap, LockKeyhole } from "lucide-react";
import api from "../api";

export default function ActivateTeacher() {
  const { token } = useParams();
  const navigate = useNavigate();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [username, setUsername] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (password.length < 8) {
      setError("Your password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Your passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const response = await api.post(
        `/auth/teacher-activate/${token}/`,
        {
          password,
          confirm_password: confirmPassword,
        },
      );

      setUsername(response.data.username);
    } catch (requestError) {
      setError(
        requestError.response?.data?.detail ||
          "Unable to activate your account. Please contact your school administrator.",
      );
    } finally {
      setLoading(false);
    }
  };

  if (username) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f8f7f2] px-5">
        <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-xl">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#0b5d43] text-white">
            <GraduationCap size={36} />
          </div>
          <h1 className="text-2xl font-bold text-[#0b4d39]">
            Account activated!
          </h1>
          <p className="mt-3 text-sm text-slate-600">
            Your Darasa-AI teacher account is ready.
          </p>
          <div className="mt-6 rounded-xl bg-[#f0f5f1] p-4">
            <p className="text-xs font-semibold uppercase text-slate-500">
              Your login username
            </p>
            <p className="mt-2 break-all text-lg font-bold text-[#0b5d43]">
              {username}
            </p>
          </div>
          <button
            onClick={() => navigate("/login", { replace: true })}
            className="mt-6 w-full rounded-xl bg-[#0b5d43] px-5 py-4 font-semibold text-white hover:bg-[#084936]"
          >
            Continue to sign in
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f8f7f2] px-5 py-10">
      <div className="w-full max-w-md rounded-2xl border border-[#e3e5df] bg-white p-8 shadow-xl">
        <div className="mb-7 flex items-center gap-3">
          <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-[#0b5d43] text-white">
            <GraduationCap size={32} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-[#0b4d39]">
              Darasa-AI
            </h1>
            <p className="text-xs text-slate-500">Teacher account activation</p>
          </div>
        </div>

        <h2 className="text-2xl font-bold text-[#17382e]">
          Create your password
        </h2>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          Set a secure password to activate your teacher account.
        </p>

        <form onSubmit={handleSubmit} className="mt-7 space-y-5">
          <div className="relative">
            <LockKeyhole className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
            <input
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Create password"
              required
              minLength={8}
              className="h-14 w-full rounded-xl border border-slate-200 pl-12 pr-12 outline-none focus:border-[#0b5d43]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500"
              aria-label="Toggle password visibility"
            >
              {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </div>

          <input
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            placeholder="Confirm password"
            required
            minLength={8}
            className="h-14 w-full rounded-xl border border-slate-200 px-4 outline-none focus:border-[#0b5d43]"
          />

          {error && (
            <div role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#0b5d43] px-5 py-4 font-semibold text-white hover:bg-[#084936] disabled:opacity-60"
          >
            {loading ? "Activating account..." : "Activate account"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-500">
          Having trouble? Contact your school administrator.
        </p>
        <p className="mt-4 text-center text-sm">
          <Link to="/login" className="font-semibold text-[#0b5d43]">
            Back to sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
