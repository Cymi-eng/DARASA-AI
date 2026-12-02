
import { useCallback, useEffect, useState } from "react";
import {
  Mail,
  Plus,
  RefreshCw,
  Search,
  Users,
  X,
  LoaderCircle,
  UserPlus,
  Ban,
  CheckCircle,
  Clock,
  AlertCircle,
} from "lucide-react";

import api from "../api.js";

const EMPTY_FORM = {
  first_name: "",
  last_name: "",
  email: "",
  phone: "",
  classrooms: [],
};

function getList(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  return [];
}

function statusStyle(status) {
  switch (status) {
    case "ACCEPTED":
      return "bg-green-100 text-green-700";
    case "REVOKED":
      return "bg-red-100 text-red-700";
    case "EXPIRED":
      return "bg-amber-100 text-amber-700";
    default:
      return "bg-blue-100 text-blue-700";
  }
}

function StatusIcon({ status }) {
  if (status === "ACCEPTED") return <CheckCircle size={14} />;
  if (status === "REVOKED") return <Ban size={14} />;
  if (status === "EXPIRED") return <AlertCircle size={14} />;
  return <Clock size={14} />;
}

export default function Teachers() {
  const [teachers, setTeachers] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [classrooms, setClassrooms] = useState([]);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [actionId, setActionId] = useState(null);

  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState("teachers");
  const [form, setForm] = useState(EMPTY_FORM);

  const [editingTeacher, setEditingTeacher] = useState(null);
  const [editClassrooms, setEditClassrooms] = useState([]);
  const [editPhone, setEditPhone] = useState("");

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [teacherResponse, invitationResponse, classroomResponse] =
        await Promise.all([
          api.get("/teachers/"),
          api.get("/teacher-invitations/"),
          api.get("/classrooms/?page_size=100"),
        ]);

      setTeachers(getList(teacherResponse.data));
      setInvitations(getList(invitationResponse.data));
      setClassrooms(getList(classroomResponse.data));
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Unable to load teacher information. Please refresh."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const updateForm = (field, value) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const toggleClassroom = (id) => {
    setForm((previous) => ({
      ...previous,
      classrooms: previous.classrooms.includes(id)
        ? previous.classrooms.filter((item) => item !== id)
        : [...previous.classrooms, id],
    }));
  };

  const sendInvitation = async (event) => {
    event.preventDefault();

    setSubmitting(true);
    setError("");
    setMessage("");

    try {
      await api.post("/teacher-invitations/", {
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        classrooms: form.classrooms,
      });

      setMessage("Teacher invitation sent successfully.");
      setForm(EMPTY_FORM);
      setShowForm(false);
      await loadData();
    } catch (err) {
      const data = err.response?.data;
      const detail =
        data?.detail ||
        data?.email?.[0] ||
        data?.classrooms?.[0] ||
        "Could not send invitation. Please check the details.";

      setError(
        typeof detail === "string" ? detail : "Could not send invitation."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const invitationAction = async (id, action) => {
    const confirmation =
      action === "revoke"
        ? "Are you sure you want to revoke this invitation?"
        : null;

    if (confirmation && !window.confirm(confirmation)) return;

    setActionId(id);
    setError("");
    setMessage("");

    try {
      const response = await api.post(
        `/teacher-invitations/${id}/${action}/`
      );

      setMessage(
        response.data?.detail ||
          `Invitation ${action === "resend" ? "resent" : "revoked"} successfully.`
      );

      await loadData();
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          `Unable to ${action} this invitation.`
      );
    } finally {
      setActionId(null);
    }
  };

  const openEdit = (teacher) => {
    setEditingTeacher(teacher);
    setEditPhone(teacher.phone || "");
    setEditClassrooms(
      (teacher.classrooms || []).map((item) =>
        typeof item === "object" ? item.id : item
      )
    );
  };

  const saveTeacher = async (event) => {
    event.preventDefault();

    if (!editingTeacher) return;

    setSubmitting(true);
    setError("");
    setMessage("");

    try {
      await api.patch(`/teachers/${editingTeacher.id}/`, {
        phone: editPhone,
        classrooms: editClassrooms,
      });

      setMessage("Teacher details updated successfully.");
      setEditingTeacher(null);
      await loadData();
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Unable to update teacher details."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const filteredTeachers = teachers.filter((teacher) => {
    const user = teacher.user || {};
    const searchText = [
      user.first_name,
      user.last_name,
      user.username,
      user.email,
      teacher.phone,
    ]
      .join(" ")
      .toLowerCase();

    return searchText.includes(search.toLowerCase());
  });

  const filteredInvitations = invitations.filter((invitation) => {
    const searchText = [
      invitation.first_name,
      invitation.last_name,
      invitation.email,
      invitation.status,
    ]
      .join(" ")
      .toLowerCase();

    return searchText.includes(search.toLowerCase());
  });

  const pendingCount = invitations.filter(
    (item) => item.status === "PENDING"
  ).length;

  return (
    <div className="min-h-screen bg-[#f8f7f2] p-4 md:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-green-700">
              School administration
            </p>
            <h1 className="mt-1 text-3xl font-bold text-gray-900">
              Teachers
            </h1>
            <p className="mt-2 text-sm text-gray-500">
              Invite teachers and manage classroom assignments.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={loadData}
              disabled={loading}
              className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50"
            >
              <RefreshCw size={16} />
              Refresh
            </button>

            <button
              onClick={() => {
                setError("");
                setMessage("");
                setShowForm(true);
              }}
              className="flex items-center gap-2 rounded-xl bg-green-700 px-5 py-3 text-sm font-semibold text-white hover:bg-green-800"
            >
              <UserPlus size={17} />
              Invite teacher
            </button>
          </div>
        </div>

        {message && (
          <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">
            {message}
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-500">Active teachers</span>
              <Users className="text-green-700" size={21} />
            </div>
            <p className="mt-3 text-3xl font-bold text-gray-900">
              {teachers.length}
            </p>
          </div>

          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-500">Pending invitations</span>
              <Mail className="text-blue-700" size={21} />
            </div>
            <p className="mt-3 text-3xl font-bold text-gray-900">
              {pendingCount}
            </p>
          </div>

          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-500">Total invitations</span>
              <UserPlus className="text-amber-700" size={21} />
            </div>
            <p className="mt-3 text-3xl font-bold text-gray-900">
              {invitations.length}
            </p>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm md:flex-row md:items-center">
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setActiveTab("teachers")}
              className={`rounded-xl px-4 py-2 text-sm font-semibold ${
                activeTab === "teachers"
                  ? "bg-green-700 text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              Active teachers
            </button>

            <button
              onClick={() => setActiveTab("invitations")}
              className={`rounded-xl px-4 py-2 text-sm font-semibold ${
                activeTab === "invitations"
                  ? "bg-green-700 text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              Invitations ({invitations.length})
            </button>
          </div>

          <div className="relative w-full md:max-w-xs">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search teachers..."
              className="w-full rounded-xl border border-gray-200 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-green-600"
            />
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center rounded-2xl bg-white py-16">
            <LoaderCircle className="animate-spin text-green-700" size={30} />
          </div>
        ) : activeTab === "teachers" ? (
          <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
            <div className="border-b border-gray-100 px-5 py-4">
              <h2 className="font-bold text-gray-900">Registered teachers</h2>
            </div>

            {filteredTeachers.length === 0 ? (
              <div className="px-5 py-14 text-center">
                <Users className="mx-auto text-gray-300" size={36} />
                <p className="mt-3 font-semibold text-gray-700">
                  No teachers found
                </p>
                <p className="mt-1 text-sm text-gray-500">
                  Invite a teacher to get started.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                    <tr>
                      <th className="px-5 py-4">Teacher</th>
                      <th className="px-5 py-4">Username</th>
                      <th className="px-5 py-4">Phone</th>
                      <th className="px-5 py-4">Classrooms</th>
                      <th className="px-5 py-4">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filteredTeachers.map((teacher) => {
                      const user = teacher.user || {};

                      return (
                        <tr key={teacher.id} className="hover:bg-gray-50">
                          <td className="px-5 py-4">
                            <p className="font-semibold text-gray-900">
                              {user.first_name} {user.last_name}
                            </p>
                            <p className="text-xs text-gray-500">
                              {user.email}
                            </p>
                          </td>
                          <td className="px-5 py-4 text-gray-600">
                            {user.username || "—"}
                          </td>
                          <td className="px-5 py-4 text-gray-600">
                            {teacher.phone || "—"}
                          </td>
                          <td className="px-5 py-4 text-gray-600">
                            {teacher.classrooms?.length || 0}
                          </td>
                          <td className="px-5 py-4">
                            <button
                              onClick={() => openEdit(teacher)}
                              className="rounded-lg bg-green-50 px-3 py-2 text-xs font-semibold text-green-800 hover:bg-green-100"
                            >
                              Edit
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
            <div className="border-b border-gray-100 px-5 py-4">
              <h2 className="font-bold text-gray-900">
                Teacher invitations
              </h2>
              <p className="mt-1 text-xs text-gray-500">
                Invitations expire after 24 hours and can only be used once.
              </p>
            </div>

            {filteredInvitations.length === 0 ? (
              <div className="px-5 py-14 text-center">
                <Mail className="mx-auto text-gray-300" size={36} />
                <p className="mt-3 font-semibold text-gray-700">
                  No invitations found
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                    <tr>
                      <th className="px-5 py-4">Teacher</th>
                      <th className="px-5 py-4">Email</th>
                      <th className="px-5 py-4">Status</th>
                      <th className="px-5 py-4">Expires</th>
                      <th className="px-5 py-4">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filteredInvitations.map((invitation) => (
                      <tr key={invitation.id} className="hover:bg-gray-50">
                        <td className="px-5 py-4 font-semibold text-gray-900">
                          {invitation.first_name} {invitation.last_name}
                        </td>
                        <td className="px-5 py-4 text-gray-600">
                          {invitation.email}
                        </td>
                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${statusStyle(
                              invitation.status
                            )}`}
                          >
                            <StatusIcon status={invitation.status} />
                            {invitation.status}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-gray-500">
                          {invitation.expires_at
                            ? new Date(invitation.expires_at).toLocaleString()
                            : "—"}
                        </td>
                        <td className="px-5 py-4">
                          {invitation.status !== "ACCEPTED" &&
                            invitation.status !== "REVOKED" && (
                              <div className="flex flex-wrap gap-2">
                                <button
                                  disabled={actionId === invitation.id}
                                  onClick={() =>
                                    invitationAction(invitation.id, "resend")
                                  }
                                  className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-50"
                                >
                                  {actionId === invitation.id
                                    ? "Please wait..."
                                    : "Resend"}
                                </button>

                                <button
                                  disabled={actionId === invitation.id}
                                  onClick={() =>
                                    invitationAction(invitation.id, "revoke")
                                  }
                                  className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                                >
                                  Revoke
                                </button>
                              </div>
                            )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4">
          <div className="my-8 w-full max-w-xl rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 p-5">
              <div>
                <h2 className="text-xl font-bold text-gray-900">
                  Invite a teacher
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  An account activation link will be emailed to the teacher.
                </p>
              </div>
              <button
                onClick={() => setShowForm(false)}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={sendInvitation} className="space-y-5 p-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-gray-700">
                    First name
                  </label>
                  <input
                    required
                    value={form.first_name}
                    onChange={(e) =>
                      updateForm("first_name", e.target.value)
                    }
                    className="w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-green-600"
                    placeholder="First name"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-gray-700">
                    Last name
                  </label>
                  <input
                    required
                    value={form.last_name}
                    onChange={(e) =>
                      updateForm("last_name", e.target.value)
                    }
                    className="w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-green-600"
                    placeholder="Last name"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-gray-700">
                  Email address
                </label>
                <input
                  required
                  type="email"
                  value={form.email}
                  onChange={(e) => updateForm("email", e.target.value)}
                  className="w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-green-600"
                  placeholder="teacher@example.com"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-gray-700">
                  Phone number
                </label>
                <input
                  value={form.phone}
                  onChange={(e) => updateForm("phone", e.target.value)}
                  className="w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-green-600"
                  placeholder="07XXXXXXXX"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-gray-700">
                  Assign classrooms
                </label>

                <div className="max-h-44 space-y-2 overflow-y-auto rounded-xl border border-gray-200 p-3">
                  {classrooms.length === 0 ? (
                    <p className="text-sm text-gray-500">
                      No classrooms available.
                    </p>
                  ) : (
                    classrooms.map((classroom) => (
                      <label
                        key={classroom.id}
                        className="flex cursor-pointer items-center gap-3 rounded-lg p-2 hover:bg-gray-50"
                      >
                        <input
                          type="checkbox"
                          checked={form.classrooms.includes(classroom.id)}
                          onChange={() => toggleClassroom(classroom.id)}
                          className="h-4 w-4 accent-green-700"
                        />
                        <span className="text-sm text-gray-700">
                          {classroom.name || classroom.class_name}
                          {classroom.grade ? ` — ${classroom.grade}` : ""}
                        </span>
                      </label>
                    ))
                  )}
                </div>
              </div>

              <div className="rounded-xl bg-green-50 p-3 text-sm text-green-800">
                The teacher will receive a secure activation link by email and
                create their own password.
              </div>

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="rounded-xl border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex items-center gap-2 rounded-xl bg-green-700 px-5 py-3 text-sm font-semibold text-white hover:bg-green-800 disabled:opacity-60"
                >
                  {submitting ? (
                    <LoaderCircle className="animate-spin" size={17} />
                  ) : (
                    <Mail size={17} />
                  )}
                  Send invitation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingTeacher && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4">
          <form
            onSubmit={saveTeacher}
            className="my-8 w-full max-w-lg space-y-5 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-gray-900">
                  Edit teacher
                </h2>
                <p className="text-sm text-gray-500">
                  {editingTeacher.user?.first_name}{" "}
                  {editingTeacher.user?.last_name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingTeacher(null)}
                className="rounded-lg p-2 hover:bg-gray-100"
              >
                <X size={20} />
              </button>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-gray-700">
                Phone number
              </label>
              <input
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                className="w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-green-600"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-gray-700">
                Classrooms
              </label>
              <div className="max-h-48 space-y-2 overflow-y-auto rounded-xl border border-gray-200 p-3">
                {classrooms.map((classroom) => (
                  <label
                    key={classroom.id}
                    className="flex cursor-pointer items-center gap-3 rounded-lg p-2 hover:bg-gray-50"
                  >
                    <input
                      type="checkbox"
                      checked={editClassrooms.includes(classroom.id)}
                      onChange={() =>
                        setEditClassrooms((previous) =>
                          previous.includes(classroom.id)
                            ? previous.filter((id) => id !== classroom.id)
                            : [...previous, classroom.id]
                        )
                      }
                      className="h-4 w-4 accent-green-700"
                    />
                    <span className="text-sm text-gray-700">
                      {classroom.name || classroom.class_name}
                      {classroom.grade ? ` — ${classroom.grade}` : ""}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditingTeacher(null)}
                className="rounded-xl border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-green-700 px-5 py-3 text-sm font-semibold text-white hover:bg-green-800 disabled:opacity-60"
              >
                {submitting ? "Saving..." : "Save changes"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
