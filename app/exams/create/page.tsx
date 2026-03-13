"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { createExam } from "@/services/api";
import { useToast } from "@/components/providers";

export default function CreateExamPage() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [grade, setGrade] = useState("");
  const [duration, setDuration] = useState<number | "">("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { pushToast } = useToast();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title || !subject || !grade || !duration) {
      setError("Please fill in all fields.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const exam = await createExam({
        title,
        subject,
        grade,
        durationMinutes: Number(duration),
      });
      pushToast({
        variant: "success",
        title: "Exam created",
        description: "You can now start adding questions.",
      });
      router.push(`/exams/${exam.id}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create the exam",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-50">
      <div className="mx-auto max-w-3xl px-4 py-10">
        <button
          type="button"
          onClick={() => router.push("/")}
          className="mb-6 text-sm text-slate-400 hover:text-slate-200"
        >
          ← Back to exams
        </button>
        <h1 className="mb-2 text-2xl font-semibold tracking-tight">
          Create New Exam
        </h1>
        <p className="mb-6 text-sm text-slate-400">
          Define the basics of your exam. You can add questions afterwards.
        </p>

        {error && (
          <div className="mb-4 rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
            {error}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900/60 p-6 shadow-sm shadow-slate-950/40"
        >
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-slate-200">
              Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-50 outline-none ring-0 ring-emerald-500/40 placeholder:text-slate-500 focus:border-emerald-500 focus:ring-2"
              placeholder="Midterm Algebra Exam"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-200">
                Subject
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-50 outline-none ring-0 ring-emerald-500/40 placeholder:text-slate-500 focus:border-emerald-500 focus:ring-2"
                placeholder="Mathematics"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-200">
                Grade
              </label>
              <input
                type="text"
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-50 outline-none ring-0 ring-emerald-500/40 placeholder:text-slate-500 focus:border-emerald-500 focus:ring-2"
                placeholder="8th Grade"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium text-slate-200">
              Duration (minutes)
            </label>
            <input
              type="number"
              min={1}
              value={duration}
              onChange={(e) =>
                setDuration(e.target.value ? Number(e.target.value) : "")
              }
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-50 outline-none ring-0 ring-emerald-500/40 placeholder:text-slate-500 focus:border-emerald-500 focus:ring-2"
              placeholder="60"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 shadow-sm transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {submitting ? "Creating..." : "Create Exam"}
          </button>
        </form>
      </div>
    </div>
  );
}

