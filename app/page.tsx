"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { deleteExam, getAllExams } from "@/services/api";
import type { Exam } from "@/types";
import { useToast, useTheme } from "@/components/providers";

export default function Home() {
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const { pushToast } = useToast();
  const { theme, toggleTheme } = useTheme();

  useEffect(() => {
    let isMounted = true;
    getAllExams()
      .then((data) => {
        if (!isMounted) return;
        setExams(data);
      })
      .catch((err: unknown) => {
        if (!isMounted) return;
        setError(err instanceof Error ? err.message : "Failed to load exams");
      })
      .finally(() => {
        if (!isMounted) return;
        setLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  const handleDelete = async (id: string) => {
    if (
      !window.confirm(
        "Are you sure you want to delete this exam? This cannot be undone.",
      )
    ) {
      return;
    }
    setDeletingId(id);
    setError(null);
    try {
      await deleteExam(id);
      setExams((prev) => prev.filter((e) => e.id !== id));
      pushToast({
        variant: "success",
        title: "Exam deleted",
        description: "The exam has been removed.",
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to delete the exam";
      setError(message);
      pushToast({
        variant: "error",
        title: "Delete failed",
        description: message,
      });
    } finally {
      setDeletingId(null);
    }
  };

  const formatDate = (value?: string) => {
    if (!value) return "-";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "-";
    return date.toLocaleDateString();
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-50">
      <div className="mx-auto max-w-6xl px-4 py-6 sm:py-10">
        <header className="mb-8 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">EasyExam</h1>
            <p className="mt-1 text-sm text-slate-400">
              Create printable tests without needing Word.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-300 bg-white text-xs text-slate-700 shadow-sm transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
              aria-label="Toggle dark mode"
            >
              {theme === "dark" ? "🌙" : "☀️"}
            </button>
            <Link
              href="/tests/create"
              className="inline-flex items-center justify-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-blue-500"
            >
              Create New Test
            </Link>
          </div>
        </header>

        {error && (
          <div className="mb-4 rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                // eslint-disable-next-line react/no-array-index-key
                key={idx}
                className="h-40 animate-pulse rounded-2xl border border-slate-200 bg-slate-50 shadow-sm dark:border-slate-800 dark:bg-slate-900/60"
              />
            ))}
          </div>
        ) : exams.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-700 bg-slate-900/40 px-6 py-16 text-center">
            <p className="mb-3 text-base text-slate-200">
              No tests yet. Create your first test!
            </p>
            <Link
              href="/tests/create"
              className="inline-flex items-center justify-center rounded-lg bg-emerald-500 px-4 py-2 text-sm font-medium text-slate-950 shadow-sm transition hover:bg-emerald-400"
            >
              Create New Test
            </Link>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {exams.map((exam) => (
              <article
                key={exam.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/60"
              >
                <div className="space-y-2">
                  <h2 className="text-lg font-medium text-slate-900 dark:text-slate-50">
                    {exam.title}
                  </h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Subject:{" "}
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {exam.subject}
                    </span>
                  </p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Grade:{" "}
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {exam.grade}
                    </span>
                  </p>
                </div>
                <div className="mt-4 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-800/40 px-3 py-1 text-xs text-slate-200">
                    Questions:{" "}
                    <span className="font-semibold">
                      {exam.questionCount ?? 0}
                    </span>
                  </span>
                  <Link
                    href={`/tests/${exam.id}`}
                    className="inline-flex flex-1 items-center justify-center rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-blue-500"
                  >
                    Open
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleDelete(exam.id)}
                    disabled={deletingId === exam.id}
                    className="inline-flex items-center justify-center rounded-lg border border-red-500/60 bg-red-500/10 px-3 py-2 text-xs font-medium text-red-600 transition hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-60 dark:text-red-200"
                  >
                    {deletingId === exam.id ? "Deleting..." : "Delete"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

