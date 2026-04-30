"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";

type User = { id: string; name: string; email: string };
type Project = { id: string; name: string; description?: string | null };
type DashboardStats = {
  total: number;
  todo: number;
  inProgress: number;
  done: number;
  overdue: number;
};

const statuses = ["TODO", "IN_PROGRESS", "DONE"] as const;

export default function Home() {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [user, setUser] = useState<User | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>("");
  const [tasks, setTasks] = useState<
    Array<{
      id: string;
      title: string;
      status: (typeof statuses)[number];
      dueDate?: string | null;
      project: { id: string; name: string };
      assignee?: { name: string } | null;
    }>
  >([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [message, setMessage] = useState<string>("");
  const [loading, setLoading] = useState(false);

  const [authForm, setAuthForm] = useState({ name: "", email: "", password: "" });
  const [projectForm, setProjectForm] = useState({ name: "", description: "" });
  const [memberForm, setMemberForm] = useState({ email: "", role: "MEMBER" });
  const [taskForm, setTaskForm] = useState({
    title: "",
    description: "",
    dueDate: "",
    assigneeId: "",
  });

  const selectedProject = useMemo(
    () => projects.find((project) => project.id === selectedProjectId) ?? null,
    [projects, selectedProjectId],
  );

  async function api<T>(url: string, init?: RequestInit): Promise<T> {
    const res = await fetch(url, {
      ...init,
      headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message ?? "Request failed.");
    }
    return data as T;
  }

  async function loadData() {
    if (!user) return;
    const [projectsRes, tasksRes, dashboardRes] = await Promise.all([
      api<{ projects: Project[] }>("/api/projects"),
      api<{ tasks: typeof tasks }>("/api/tasks"),
      api<{ stats: DashboardStats }>("/api/dashboard"),
    ]);
    setProjects(projectsRes.projects);
    setTasks(tasksRes.tasks);
    setStats(dashboardRes.stats);
    if (!selectedProjectId && projectsRes.projects.length > 0) {
      setSelectedProjectId(projectsRes.projects[0].id);
    }
  }

  useEffect(() => {
    (async () => {
      try {
        const me = await api<{ user: User }>("/api/auth/me");
        setUser(me.user);
      } catch {
        setUser(null);
      }
    })();
  }, []);

  useEffect(() => {
    // Data is loaded from APIs when auth state changes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  async function onAuthSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage("");
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/signup";
      const payload =
        mode === "login"
          ? { email: authForm.email, password: authForm.password }
          : authForm;
      const res = await api<{ user: User }>(endpoint, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setUser(res.user);
      setAuthForm({ name: "", email: "", password: "" });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  }

  async function createProject(e: FormEvent) {
    e.preventDefault();
    try {
      await api("/api/projects", { method: "POST", body: JSON.stringify(projectForm) });
      setProjectForm({ name: "", description: "" });
      await loadData();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not create project.");
    }
  }

  async function addMember(e: FormEvent) {
    e.preventDefault();
    if (!selectedProjectId) return;
    try {
      await api(`/api/projects/${selectedProjectId}/members`, {
        method: "POST",
        body: JSON.stringify(memberForm),
      });
      setMemberForm({ email: "", role: "MEMBER" });
      await loadData();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not add member.");
    }
  }

  async function createTask(e: FormEvent) {
    e.preventDefault();
    if (!selectedProjectId) return;
    try {
      await api("/api/tasks", {
        method: "POST",
        body: JSON.stringify({
          ...taskForm,
          projectId: selectedProjectId,
          dueDate: taskForm.dueDate ? new Date(taskForm.dueDate).toISOString() : undefined,
          assigneeId: taskForm.assigneeId || undefined,
        }),
      });
      setTaskForm({ title: "", description: "", dueDate: "", assigneeId: "" });
      await loadData();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not create task.");
    }
  }

  async function updateTaskStatus(taskId: string, status: (typeof statuses)[number]) {
    try {
      await api(`/api/tasks/${taskId}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      await loadData();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not update task.");
    }
  }

  async function logout() {
    await api("/api/auth/logout", { method: "POST" });
    setUser(null);
    setProjects([]);
    setTasks([]);
    setStats(null);
  }

  if (!user) {
    return (
      <main className="mx-auto w-full max-w-md p-6">
        <h1 className="mb-4 text-2xl font-semibold">Project Tracker</h1>
        <p className="mb-6 text-sm text-gray-600">
          Create projects, assign tasks, and track progress with role-based access.
        </p>
        <form onSubmit={onAuthSubmit} className="space-y-3 rounded border p-4">
          {mode === "signup" && (
            <input
              className="w-full rounded border px-3 py-2"
              placeholder="Name"
              value={authForm.name}
              onChange={(e) => setAuthForm((s) => ({ ...s, name: e.target.value }))}
              required
            />
          )}
          <input
            className="w-full rounded border px-3 py-2"
            placeholder="Email"
            type="email"
            value={authForm.email}
            onChange={(e) => setAuthForm((s) => ({ ...s, email: e.target.value }))}
            required
          />
          <input
            className="w-full rounded border px-3 py-2"
            placeholder="Password"
            type="password"
            value={authForm.password}
            onChange={(e) => setAuthForm((s) => ({ ...s, password: e.target.value }))}
            required
          />
          <button className="w-full rounded bg-black px-3 py-2 text-white" disabled={loading}>
            {loading ? "Please wait..." : mode === "login" ? "Login" : "Signup"}
          </button>
        </form>
        <button
          className="mt-3 text-sm underline"
          onClick={() => setMode((m) => (m === "login" ? "signup" : "login"))}
        >
          {mode === "login" ? "Need an account? Signup" : "Already have an account? Login"}
        </button>
        {message && <p className="mt-4 text-sm text-red-600">{message}</p>}
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Welcome, {user.name}</h1>
          <p className="text-sm text-gray-600">Manage projects, members, and tasks.</p>
        </div>
        <button className="rounded border px-3 py-2 text-sm" onClick={logout}>
          Logout
        </button>
      </div>

      {stats && (
        <section className="grid grid-cols-2 gap-3 md:grid-cols-5">
          {Object.entries(stats).map(([key, value]) => (
            <div key={key} className="rounded border bg-white p-3">
              <p className="text-xs uppercase text-gray-500">{key}</p>
              <p className="text-xl font-semibold">{value}</p>
            </div>
          ))}
        </section>
      )}

      <section className="grid gap-4 md:grid-cols-3">
        <form onSubmit={createProject} className="space-y-2 rounded border p-4">
          <h2 className="font-medium">Create Project</h2>
          <input
            className="w-full rounded border px-3 py-2"
            placeholder="Project name"
            value={projectForm.name}
            onChange={(e) => setProjectForm((s) => ({ ...s, name: e.target.value }))}
            required
          />
          <textarea
            className="w-full rounded border px-3 py-2"
            placeholder="Description"
            value={projectForm.description}
            onChange={(e) => setProjectForm((s) => ({ ...s, description: e.target.value }))}
          />
          <button className="rounded bg-black px-3 py-2 text-sm text-white">Create</button>
        </form>

        <form onSubmit={addMember} className="space-y-2 rounded border p-4">
          <h2 className="font-medium">Add Team Member</h2>
          <select
            className="w-full rounded border px-3 py-2"
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            required
          >
            <option value="">Select project</option>
            {projects.map((project) => (
              <option value={project.id} key={project.id}>
                {project.name}
              </option>
            ))}
          </select>
          <input
            className="w-full rounded border px-3 py-2"
            placeholder="Member email"
            type="email"
            value={memberForm.email}
            onChange={(e) => setMemberForm((s) => ({ ...s, email: e.target.value }))}
            required
          />
          <select
            className="w-full rounded border px-3 py-2"
            value={memberForm.role}
            onChange={(e) => setMemberForm((s) => ({ ...s, role: e.target.value }))}
          >
            <option value="MEMBER">Member</option>
            <option value="ADMIN">Admin</option>
          </select>
          <button className="rounded bg-black px-3 py-2 text-sm text-white">Add Member</button>
        </form>

        <form onSubmit={createTask} className="space-y-2 rounded border p-4">
          <h2 className="font-medium">Create Task</h2>
          <input
            className="w-full rounded border px-3 py-2"
            placeholder="Task title"
            value={taskForm.title}
            onChange={(e) => setTaskForm((s) => ({ ...s, title: e.target.value }))}
            required
          />
          <textarea
            className="w-full rounded border px-3 py-2"
            placeholder="Task description"
            value={taskForm.description}
            onChange={(e) => setTaskForm((s) => ({ ...s, description: e.target.value }))}
          />
          <input
            className="w-full rounded border px-3 py-2"
            type="datetime-local"
            value={taskForm.dueDate}
            onChange={(e) => setTaskForm((s) => ({ ...s, dueDate: e.target.value }))}
          />
          <input
            className="w-full rounded border px-3 py-2"
            placeholder="Assignee user id (optional)"
            value={taskForm.assigneeId}
            onChange={(e) => setTaskForm((s) => ({ ...s, assigneeId: e.target.value }))}
          />
          <button className="rounded bg-black px-3 py-2 text-sm text-white">Create Task</button>
        </form>
      </section>

      <section className="rounded border p-4">
        <h2 className="mb-3 font-medium">Tasks</h2>
        <div className="space-y-2">
          {tasks.map((task) => (
            <div key={task.id} className="rounded border p-3">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="font-medium">{task.title}</p>
                  <p className="text-xs text-gray-600">
                    {task.project.name}
                    {task.assignee?.name ? ` • ${task.assignee.name}` : " • Unassigned"}
                    {task.dueDate ? ` • Due ${new Date(task.dueDate).toLocaleString()}` : ""}
                  </p>
                </div>
                <select
                  className="rounded border px-2 py-1 text-sm"
                  value={task.status}
                  onChange={(e) => updateTaskStatus(task.id, e.target.value as (typeof statuses)[number])}
                >
                  {statuses.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ))}
          {tasks.length === 0 && <p className="text-sm text-gray-600">No tasks yet.</p>}
        </div>
      </section>

      {selectedProject && (
        <p className="text-xs text-gray-500">Current project for member/task actions: {selectedProject.name}</p>
      )}
      {message && <p className="text-sm text-red-600">{message}</p>}
    </main>
  );
}
