
import { useEffect, useState } from "react";
import { AlertTriangle, ClipboardList, Loader2 } from "lucide-react";

import api from "../api";
import { TeacherAssignments } from "./TeacherPortal.jsx";

function getList(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  return [];
}

export default function TeacherAssignmentsPage() {
  const [classrooms, setClassrooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;

    async function loadClassrooms() {
      try {
        const response = await api.get("/classrooms/");

        if (mounted) {
          setClassrooms(getList(response.data));
        }
      } catch (err) {
        if (mounted) {
          setError(
            err?.response?.data?.detail ||
              err?.response?.data?.message ||
              "Unable to load your assigned classrooms. Please refresh and try again."
          );
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    loadClassrooms();

    return () => {
      mounted = false;
    };
  }, []);

  if (loading) {
    return (
      <section className="min-h-full">
        <div className="flex min-h-[50vh] items-center justify-center gap-3 text-sm font-semibold text-[#52635D]">
          <Loader2 size={20} className="animate-spin text-[#0B5D43]" />
          Loading assignments workspace...
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="min-h-full">
        <div className="rounded-2xl border border-[#F0D0D0] bg-white p-6 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FDECEC] text-[#A63D3D]">
              <AlertTriangle size={19} />
            </div>

            <div>
              <h2 className="font-bold text-[#17382E]">
                Assignments workspace unavailable
              </h2>
              <p className="mt-1 text-sm leading-6 text-[#68756F]">
                {error}
              </p>

              <button
                type="button"
                onClick={() => window.location.reload()}
                className="mt-4 rounded-xl bg-[#0B5D43] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#084B36]"
              >
                Reload page
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="min-h-full">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-[#EAF3EE] px-3 py-1.5 text-xs font-bold text-[#0B5D43]">
            <ClipboardList size={14} />
            TEACHER WORKSPACE
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-[#17382E] sm:text-3xl">
            Assignments & Coursework
          </h1>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#68756F]">
            Create assignments for your classrooms, configure automatic
            marking, monitor learner submissions, review answers and grade
            written responses.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2 rounded-xl border border-[#DCE8E1] bg-white px-4 py-3">
          <ClipboardList size={18} className="text-[#0B5D43]" />
          <span className="text-sm font-semibold text-[#405650]">
            {classrooms.length} classroom{classrooms.length === 1 ? "" : "s"}
          </span>
        </div>
      </div>

      <TeacherAssignments classrooms={classrooms} />
    </section>
  );
}
