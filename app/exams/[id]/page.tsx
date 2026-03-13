"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { useParams, useRouter } from "next/navigation";
import {
  createBulkQuestions,
  createQuestion,
  deleteQuestion,
  exportPdf,
  exportWord,
  generateAiQuestions,
  getExamById,
  getQuestions,
  reorderQuestions,
  updateExam,
  updateQuestion,
} from "@/services/api";
import type {
  Exam,
  ExamStyle,
  HeaderField,
  Question,
  QuestionNumberingStyle,
  QuestionType,
  TemplateId,
} from "@/types";
import { useToast } from "@/components/providers";

export default function ExamDetailPage() {
  const params = useParams<{ id: string }>();
  const examId = params?.id;
  const router = useRouter();

  const { pushToast } = useToast();

  const [exam, setExam] = useState<Exam | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [autosaveStatus, setAutosaveStatus] = useState<
    "idle" | "saving" | "saved"
  >("idle");
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const [headerFields, setHeaderFields] = useState<HeaderField[]>([
    { id: "full-name", label: "Full Name" },
    { id: "class", label: "Class" },
    { id: "date", label: "Date" },
  ]);

  const [style, setStyle] = useState<ExamStyle>({
    template: "classic",
    fontFamily: "Georgia",
    fontSize: "medium",
    questionBold: true,
    optionBold: false,
    optionsDirection: "vertical",
    optionsColumns: 1,
    optionLabelStyle: "letters",
    lineSpacing: "normal",
    spaceBetweenQuestions: "medium",
    pageMargin: "normal",
    headerBgColor: "#e5e7eb",
    headerTextColor: "#111827",
    showSchoolName: true,
    showExamTitle: true,
    showDuration: true,
    showTotalPoints: true,
    questionNumberingStyle: "1.",
    showPointValue: false,
    defaultPointsPerQuestion: 1,
    includeAnswerKey: true,
    answerKeySeparatePage: false,
    answerKeyStyle: "list",
    watermarkEnabled: false,
    watermarkText: "DRAFT",
    watermarkOpacity: 0.06,
  });

  const [manualForm, setManualForm] = useState({
    text: "",
    questionType: "MultipleChoice" as QuestionType,
    options: [""],
    correctAnswer: "",
    order: "" as number | "",
  });
  const [addingQuestion, setAddingQuestion] = useState(false);

  const [aiPanelOpen, setAiPanelOpen] = useState(false);
  const [aiForm, setAiForm] = useState({
    subject: "",
    grade: "",
    topic: "",
    questionCount: 5 as number | "",
    questionType: "MultipleChoice" as QuestionType,
  });
  const [generating, setGenerating] = useState(false);
  const [aiDrafts, setAiDrafts] = useState<
    {
      clientId: string;
      text: string;
      questionType: QuestionType;
      options: string[];
      correctAnswer: string;
      order: number;
    }[]
  >([]);
  const [savingAiBulk, setSavingAiBulk] = useState(false);

  const [deletingQuestionId, setDeletingQuestionId] = useState<string | null>(
    null,
  );
  const [exporting, setExporting] = useState<"word" | "pdf" | null>(null);

  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(
    null,
  );
  const [editingQuestionDraft, setEditingQuestionDraft] =
    useState<Question | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const [zoom, setZoom] = useState(1);
  const [fullScreenPreview, setFullScreenPreview] = useState(false);

  const [exportSummary, setExportSummary] = useState<{
    open: boolean;
    type: "word" | "pdf" | null;
  }>({ open: false, type: null });

  useEffect(() => {
    if (!examId) return;
    let isMounted = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [examRes, questionsRes] = await Promise.all([
          getExamById(String(examId)),
          getQuestions(String(examId)),
        ]);
        if (!isMounted) return;
        setExam(examRes);
        setQuestions(questionsRes);
      } catch (err) {
        if (!isMounted) return;
        setError(
          err instanceof Error
            ? err.message
            : "Failed to load exam details.",
        );
      } finally {
        if (!isMounted) return;
        setLoading(false);
      }
    }
    load();
    return () => {
      isMounted = false;
    };
  }, [examId]);

  const sortedQuestions = useMemo(
    () =>
      [...questions].sort((a, b) => {
        const orderA = Number(a.order) || 0;
        const orderB = Number(b.order) || 0;
        if (orderA === orderB) {
          return String(a.id).localeCompare(String(b.id));
        }
        return orderA - orderB;
      }),
    [questions],
  );

  const handleManualSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!examId) return;
    if (!manualForm.text || !manualForm.correctAnswer) {
      setError("Please provide question text and correct answer.");
      return;
    }
    setAddingQuestion(true);
    setError(null);
    try {
      const created = await createQuestion(String(examId), {
        text: manualForm.text,
        questionType: manualForm.questionType,
        options: manualForm.options.filter((opt) => opt.trim().length > 0),
        correctAnswer: manualForm.correctAnswer,
        order:
          manualForm.order && manualForm.order > 0
            ? manualForm.order
            : questions.length + 1,
      });
      setQuestions((prev) => [...prev, created]);
      setManualForm({
        text: "",
        questionType: manualForm.questionType,
        options: [""],
        correctAnswer: "",
        order: "",
      });
      setHasUnsavedChanges(false);
      pushToast({
        variant: "success",
        title: "Question added",
        description: "The question was added to this exam.",
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to add the question.",
      );
      pushToast({
        variant: "error",
        title: "Add question failed",
        description:
          err instanceof Error ? err.message : "Failed to add the question.",
      });
    } finally {
      setAddingQuestion(false);
    }
  };

  const handleDeleteQuestion = async (id: string) => {
    if (
      !window.confirm(
        "Are you sure you want to delete this question? This cannot be undone.",
      )
    ) {
      return;
    }
    setDeletingQuestionId(id);
    setError(null);
    try {
      await deleteQuestion(String(examId), id);
      setQuestions((prev) => prev.filter((q) => q.id !== id));
      pushToast({
        variant: "success",
        title: "Question deleted",
        description: "The question has been removed.",
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete question.",
      );
      pushToast({
        variant: "error",
        title: "Delete failed",
        description:
          err instanceof Error ? err.message : "Failed to delete question.",
      });
    } finally {
      setDeletingQuestionId(null);
    }
  };

  const handleGenerateAi = async (e: FormEvent) => {
    e.preventDefault();
    if (!examId) return;
    if (!aiForm.topic || !aiForm.questionCount) {
      setError("Please provide a topic and question count for AI generation.");
      return;
    }
    setGenerating(true);
    setError(null);
    try {
      const generated = await generateAiQuestions(String(examId), {
        subject: aiForm.subject || exam?.subject || "",
        grade: aiForm.grade || exam?.grade || "",
        topic: aiForm.topic,
        questionCount: Number(aiForm.questionCount),
        questionType: aiForm.questionType,
      });
      const startOrder = sortedQuestions.length + aiDrafts.length + 1;
      const drafts = generated.map((g, idx) => ({
        clientId: crypto.randomUUID(),
        text: g.text,
        questionType: g.questionType,
        options: g.options ?? [],
        correctAnswer: g.correctAnswer,
        order: startOrder + idx,
      }));
      setAiDrafts(drafts);
      setHasUnsavedChanges(true);
      pushToast({
        variant: "success",
        title: "AI questions generated",
        description: "Review and save the generated questions.",
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to generate questions.",
      );
      pushToast({
        variant: "error",
        title: "AI generation failed",
        description:
          err instanceof Error ? err.message : "Failed to generate questions.",
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveAllAiDrafts = async () => {
    if (!examId) return;
    if (aiDrafts.length === 0) return;
    setSavingAiBulk(true);
    setError(null);
    try {
      const created = await createBulkQuestions(
        String(examId),
        aiDrafts
          .slice()
          .sort((a, b) => a.order - b.order)
          .map((d) => ({
            order: d.order,
            text: d.text,
            questionType: d.questionType,
            options: d.options.filter((x) => x.trim().length > 0),
            correctAnswer: d.correctAnswer,
          })),
      );
      setQuestions((prev) => [...prev, ...created]);
      setAiDrafts([]);
      setHasUnsavedChanges(false);
      pushToast({
        variant: "success",
        title: "Questions saved",
        description: "All AI questions were added to the test.",
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to save AI questions.";
      setError(message);
      pushToast({
        variant: "error",
        title: "Save failed",
        description: message,
      });
    } finally {
      setSavingAiBulk(false);
    }
  };

  const handleSaveEditedQuestion = async () => {
    if (!examId || !editingQuestionId || !editingQuestionDraft) return;
    setSavingEdit(true);
    setError(null);
    try {
      const updated = await updateQuestion(String(examId), editingQuestionId, {
        text: editingQuestionDraft.text,
        questionType: editingQuestionDraft.questionType,
        options: editingQuestionDraft.options,
        correctAnswer: editingQuestionDraft.correctAnswer,
        order: editingQuestionDraft.order,
      });
      setQuestions((prev) =>
        prev.map((q) => (String(q.id) === String(updated.id) ? updated : q)),
      );
      setEditingQuestionId(null);
      setEditingQuestionDraft(null);
      pushToast({
        variant: "success",
        title: "Question updated",
        description: "Your changes were saved.",
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to update question.";
      setError(message);
      pushToast({
        variant: "error",
        title: "Update failed",
        description: message,
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleExport = async (type: "word" | "pdf") => {
    if (!examId || !exam) return;
    setExportSummary({ open: true, type });
  };

  const confirmExport = async () => {
    if (!examId || !exam || !exportSummary.type) return;
    const type = exportSummary.type;
    setExporting(type);
    setExportSummary({ open: false, type: null });
    setError(null);
    try {
      // Persist builder settings used by export (student fields + style/template).
      await updateExam(String(examId), {
        headerFields,
        style,
      });
      if (type === "word") {
        await exportWord(String(examId));
      } else {
        await exportPdf(String(examId));
      }
      pushToast({
        variant: "success",
        title: type === "word" ? "Word export" : "PDF export",
        description: "Download has started in your browser.",
      });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : `Failed to export ${type === "word" ? "Word" : "PDF"} file.`;
      setError(message);
      pushToast({
        variant: "error",
        title: "Export failed",
        description: message,
      });
    } finally {
      setExporting(null);
    }
  };

  const handleExamFieldChange = async (
    field: keyof Pick<Exam, "title" | "subject" | "grade" | "durationMinutes">,
    value: string,
  ) => {
    if (!exam || !examId) return;
    const next: Exam = {
      ...exam,
      [field]:
        field === "durationMinutes" ? Number(value || exam.durationMinutes) : value,
    };
    setExam(next);
    setHasUnsavedChanges(true);
    try {
      setAutosaveStatus("saving");
      const saved = await updateExam(String(examId), {
        [field]:
          field === "durationMinutes" ? Number(value || exam.durationMinutes) : value,
      });
      setExam(saved);
      setAutosaveStatus("saved");
      window.setTimeout(() => setAutosaveStatus("idle"), 1500);
      setHasUnsavedChanges(false);
    } catch (err) {
      setAutosaveStatus("idle");
      const message =
        err instanceof Error ? err.message : "Failed to save exam settings.";
      setError(message);
      pushToast({
        variant: "error",
        title: "Autosave failed",
        description: message,
      });
    }
  };

  const handleQuestionDragEnd = async (
    sourceIndex: number,
    targetIndex: number,
  ) => {
    if (sourceIndex === targetIndex) return;
    const updated = [...sortedQuestions];
    const [moved] = updated.splice(sourceIndex, 1);
    updated.splice(targetIndex, 0, moved);
    const reindexed = updated.map((q, idx) => ({ ...q, order: idx + 1 }));
    setQuestions(reindexed);
    setHasUnsavedChanges(true);
    if (!examId) return;
    try {
      await reorderQuestions(
        String(examId),
        reindexed.map((q) => ({ questionId: q.id, order: q.order })),
      );
      setHasUnsavedChanges(false);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to reorder questions.";
      setError(message);
      pushToast({
        variant: "error",
        title: "Reorder failed",
        description: message,
      });
    }
  };

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (!addingQuestion) {
          const fakeEvent = { preventDefault() {} } as unknown as FormEvent;
          void handleManualSubmit(fakeEvent);
        }
      }
    },
    [addingQuestion],
  );

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (!hasUnsavedChanges) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [hasUnsavedChanges]);

  const spacingClassForLine = (value: ExamStyle["lineSpacing"]) => {
    if (value === "compact") return "leading-tight";
    if (value === "relaxed") return "leading-relaxed";
    return "leading-normal";
  };

  const questionGapClass = (value: ExamStyle["spaceBetweenQuestions"]) => {
    if (value === "small") return "space-y-2";
    if (value === "large") return "space-y-6";
    return "space-y-4";
  };

  const pageMarginClass = (value: ExamStyle["pageMargin"]) => {
    if (value === "narrow") return "p-6";
    if (value === "wide") return "p-10";
    return "p-8";
  };

  const numberingPrefix = (
    index: number,
    styleValue: QuestionNumberingStyle,
  ) => {
    const n = index + 1;
    switch (styleValue) {
      case "1)":
        return `${n})`;
      case "Q1.":
        return `Q${n}.`;
      case "Question 1:":
        return `Question ${n}:`;
      default:
        return `${n}.`;
    }
  };

  const optionLabel = (
    index: number,
    labelStyle: ExamStyle["optionLabelStyle"],
  ) => {
    switch (labelStyle) {
      case "numbers":
        return `${index + 1}.`;
      case "lowercase":
        return `${String.fromCharCode(97 + index)})`;
      case "bullet":
        return "•";
      default:
        return `${String.fromCharCode(65 + index)})`;
    }
  };

  return (
    <div
      className="min-h-screen bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-50"
      onKeyDown={handleKeyDown}
      tabIndex={0}
    >
      <div className="mx-auto max-w-6xl px-4 py-6 lg:py-10">
        <button
          type="button"
          onClick={() => router.push("/")}
          className="mb-4 text-sm text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100"
        >
          ← Back to exams
        </button>

        {error && (
          <div className="mb-4 rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
            {error}
          </div>
        )}

        {loading || !exam ? (
          <div className="flex justify-center py-10 text-sm text-slate-400">
            {loading ? "Loading exam..." : "Exam not found."}
          </div>
        ) : (
          <>
            <header className="mb-4 flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/60 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    value={exam.title}
                    onChange={(e) =>
                      void handleExamFieldChange("title", e.target.value)
                    }
                    className="min-w-[200px] flex-1 rounded-md border border-slate-300 bg-transparent px-3 py-1.5 text-lg font-semibold outline-none ring-0 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 dark:border-slate-700"
                  />
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                    {autosaveStatus === "saving"
                      ? "Saving..."
                      : autosaveStatus === "saved"
                        ? "Saved"
                        : "Auto-save"}
                  </span>
                </div>
                <div className="flex flex-wrap gap-3 text-xs text-slate-500 dark:text-slate-300">
                  <label className="flex items-center gap-1.5">
                    <span>Subject</span>
                    <input
                      value={exam.subject}
                      onChange={(e) =>
                        void handleExamFieldChange("subject", e.target.value)
                      }
                      className="w-28 rounded-md border border-slate-300 bg-transparent px-2 py-1 text-xs outline-none focus:border-blue-500 dark:border-slate-700"
                    />
                  </label>
                  <label className="flex items-center gap-1.5">
                    <span>Grade</span>
                    <input
                      value={exam.grade}
                      onChange={(e) =>
                        void handleExamFieldChange("grade", e.target.value)
                      }
                      className="w-24 rounded-md border border-slate-300 bg-transparent px-2 py-1 text-xs outline-none focus:border-blue-500 dark:border-slate-700"
                    />
                  </label>
                  <label className="flex items-center gap-1.5">
                    <span>Duration</span>
                    <input
                      type="number"
                      min={1}
                      value={exam.durationMinutes}
                      onChange={(e) =>
                        void handleExamFieldChange(
                          "durationMinutes",
                          e.target.value,
                        )
                      }
                      className="w-20 rounded-md border border-slate-300 bg-transparent px-2 py-1 text-xs outline-none focus:border-blue-500 dark:border-slate-700"
                    />
                    <span>min</span>
                  </label>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    Questions:{" "}
                    <span className="font-semibold">
                      {sortedQuestions.length}
                    </span>
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleExport("word")}
                  disabled={exporting !== null}
                  className="inline-flex items-center justify-center rounded-lg bg-white px-3 py-2 text-xs font-semibold text-slate-900 shadow-sm ring-1 ring-slate-200 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-70 dark:bg-slate-800 dark:text-slate-50 dark:ring-slate-700 dark:hover:bg-slate-700"
                >
                  {exporting === "word" ? "Exporting Word..." : "Export Word"}
                </button>
                <button
                  type="button"
                  onClick={() => handleExport("pdf")}
                  disabled={exporting !== null}
                  className="inline-flex items-center justify-center rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {exporting === "pdf" ? "Exporting PDF..." : "Export PDF"}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  Print preview
                </button>
              </div>
            </header>

            <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1.4fr)]">
              <section className="space-y-5 overflow-y-auto pb-6">
                {/* TOP: Template selector (visual thumbnails) */}
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/60">
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="text-sm font-semibold tracking-tight">
                      Template Selector
                    </h2>
                    <span className="text-[11px] text-slate-500 dark:text-slate-300">
                      Pick a template first. Preview updates instantly.
                    </span>
                  </div>
                  <div className="grid gap-3 md:grid-cols-5">
                    {(
                      [
                        ["classic", "Classic"],
                        ["modern", "Modern"],
                        ["minimal", "Minimal"],
                        ["bold", "Bold"],
                        ["formal", "Formal"],
                      ] as [TemplateId, string][]
                    ).map(([id, name]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() =>
                          setStyle((prev) => ({
                            ...prev,
                            template: id,
                            fontFamily:
                              id === "classic"
                                ? "Georgia"
                                : id === "modern"
                                  ? "Arial"
                                  : id === "bold"
                                    ? "Arial"
                                    : id === "formal"
                                      ? "Times New Roman"
                                      : "Georgia",
                            headerBgColor:
                              id === "bold"
                                ? "#111827"
                                : id === "modern"
                                  ? "#2563eb"
                                  : "#e5e7eb",
                            headerTextColor:
                              id === "bold" || id === "modern"
                                ? "#ffffff"
                                : "#111827",
                            optionsDirection: id === "formal" ? "horizontal" : "vertical",
                            optionsColumns: id === "formal" ? 2 : 1,
                          }))
                        }
                        className={`flex flex-col items-stretch rounded-lg border p-2 text-[10px] transition ${
                          style.template === id
                            ? "border-blue-500 ring-2 ring-blue-500/40"
                            : "border-slate-300 hover:border-blue-400 dark:border-slate-700"
                        }`}
                      >
                        <div className="relative mb-1 h-14 overflow-hidden rounded bg-white ring-1 ring-slate-200 dark:bg-slate-950 dark:ring-slate-700">
                          {id === "modern" && (
                            <div className="h-2 w-full bg-blue-600" />
                          )}
                          {id === "bold" && (
                            <div className="h-6 w-full bg-slate-900" />
                          )}
                          {id === "classic" && (
                            <div className="m-2 h-8 rounded border border-slate-400" />
                          )}
                          {id === "minimal" && (
                            <div className="m-2 h-1 w-16 bg-slate-200" />
                          )}
                          {id === "formal" && (
                            <div className="m-2 flex items-start justify-between">
                              <div className="h-1.5 w-16 bg-slate-200" />
                              <div className="h-6 w-6 rounded bg-slate-200" />
                            </div>
                          )}
                        </div>
                        <span className="font-medium">{name}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* SECTION A: Student info fields */}
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/60">
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="text-sm font-semibold tracking-tight">
                      Student Info Fields
                    </h2>
                    <button
                      type="button"
                      onClick={() =>
                        setHeaderFields((prev) => [
                          ...prev,
                          {
                            id: crypto.randomUUID(),
                            label: "Custom field",
                          },
                        ])
                      }
                      className="inline-flex items-center justify-center rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                    >
                      + Add field
                    </button>
                  </div>
                  <div className="space-y-2">
                    {headerFields.map((field, index) => (
                      <div
                        key={field.id}
                        draggable
                        onDragStart={(e) =>
                          e.dataTransfer.setData(
                            "text/plain",
                            index.toString(),
                          )
                        }
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          const from = Number(
                            e.dataTransfer.getData("text/plain"),
                          );
                          const to = index;
                          if (Number.isNaN(from) || from === to) return;
                          setHeaderFields((prev) => {
                            const copy = [...prev];
                            const [moved] = copy.splice(from, 1);
                            copy.splice(to, 0, moved);
                            return copy;
                          });
                        }}
                        className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
                      >
                        <span className="cursor-grab text-slate-400">☰</span>
                        <input
                          value={field.label}
                          onChange={(e) =>
                            setHeaderFields((prev) =>
                              prev.map((f) =>
                                f.id === field.id
                                  ? { ...f, label: e.target.value }
                                  : f,
                              ),
                            )
                          }
                          className="flex-1 bg-transparent text-xs outline-none"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setHeaderFields((prev) =>
                              prev.filter((f) => f.id !== field.id),
                            )
                          }
                          className="rounded-full p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                          aria-label="Remove field"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* SECTION B: Add questions (two big buttons) */}
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/60">
                  <div className="mb-3 grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setAiPanelOpen(false)}
                      className={`rounded-xl border px-3 py-3 text-sm font-semibold transition ${
                        !aiPanelOpen
                          ? "border-blue-500 bg-blue-600 text-white"
                          : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                      }`}
                    >
                      + Create Question Manually
                    </button>
                    <button
                      type="button"
                      onClick={() => setAiPanelOpen(true)}
                      className={`rounded-xl border px-3 py-3 text-sm font-semibold transition ${
                        aiPanelOpen
                          ? "border-blue-500 bg-blue-600 text-white"
                          : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                      }`}
                    >
                      + Create Test with AI
                    </button>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-300">
                    Tip: Press <span className="font-semibold">Ctrl+S</span> to save the manual question.
                  </p>
                </div>

                {/* Manual question form */}
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/60">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <h2 className="text-sm font-semibold tracking-tight">
                      Manual Question
                    </h2>
                    <span className="text-[11px] text-slate-500 dark:text-slate-300">
                      Saved questions appear below.
                    </span>
                  </div>

                  <form onSubmit={handleManualSubmit} className="space-y-3">
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-slate-700 dark:text-slate-200">
                        Question text
                      </label>
                      <textarea
                        value={manualForm.text}
                        onChange={(e) =>
                          setManualForm((prev) => ({
                            ...prev,
                            text: e.target.value,
                          }))
                        }
                        rows={3}
                        className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none ring-0 ring-blue-500/40 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-50 dark:placeholder:text-slate-500"
                        placeholder="What is 2 + 2?"
                      />
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-slate-700 dark:text-slate-200">
                          Question type
                        </label>
                        <select
                          value={manualForm.questionType}
                          onChange={(e) =>
                            setManualForm((prev) => ({
                              ...prev,
                              questionType: e.target.value as QuestionType,
                            }))
                          }
                          className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none ring-0 ring-blue-500/40 focus:border-blue-500 focus:ring-2 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-50"
                        >
                          <option value="MultipleChoice">Multiple Choice</option>
                          <option value="TrueFalse">True / False</option>
                          <option value="FillInTheBlank">
                            Fill in the Blank
                          </option>
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-slate-700 dark:text-slate-200">
                          Order
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={manualForm.order}
                          onChange={(e) =>
                            setManualForm((prev) => ({
                              ...prev,
                              order: e.target.value
                                ? Number(e.target.value)
                                : "",
                            }))
                          }
                          className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none ring-0 ring-blue-500/40 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-50 dark:placeholder:text-slate-500"
                          placeholder={String(questions.length + 1)}
                        />
                      </div>
                    </div>

                    {manualForm.questionType === "MultipleChoice" && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                            Options
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setManualForm((prev) =>
                                  prev.options.length >= 6
                                    ? prev
                                    : {
                                        ...prev,
                                        options: [...prev.options, ""],
                                      },
                                )
                              }
                              className="rounded-md border border-slate-400 bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-700 hover:bg-slate-200 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                            >
                              + Add option
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setManualForm((prev) =>
                                  prev.options.length <= 1
                                    ? prev
                                    : {
                                        ...prev,
                                        options: prev.options.slice(0, -1),
                                      },
                                )
                              }
                              className="rounded-md border border-slate-400 bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-700 hover:bg-slate-200 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                            >
                              × Remove last
                            </button>
                          </div>
                        </div>
                        <div className="grid gap-2 sm:grid-cols-2">
                          {manualForm.options.map((opt, idx) => (
                            <div key={idx} className="space-y-1.5">
                              <label className="text-xs font-medium text-slate-700 dark:text-slate-200">
                                Option {String.fromCharCode(65 + idx)}
                              </label>
                              <input
                                type="text"
                                value={opt}
                                onChange={(e) =>
                                  setManualForm((prev) => {
                                    const next = [...prev.options];
                                    next[idx] = e.target.value;
                                    return { ...prev, options: next };
                                  })
                                }
                                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none ring-0 ring-blue-500/40 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-50 dark:placeholder:text-slate-500"
                                placeholder={`Answer option ${String.fromCharCode(
                                  65 + idx,
                                )}`}
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-slate-700 dark:text-slate-200">
                        Correct answer
                      </label>
                      <input
                        type="text"
                        value={manualForm.correctAnswer}
                        onChange={(e) =>
                          setManualForm((prev) => ({
                            ...prev,
                            correctAnswer: e.target.value,
                          }))
                        }
                        className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none ring-0 ring-blue-500/40 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-50 dark:placeholder:text-slate-500"
                        placeholder={
                          manualForm.questionType === "TrueFalse"
                            ? "True or False"
                            : "A, B, C, D or a text answer"
                        }
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={addingQuestion}
                      className="inline-flex w-full items-center justify-center rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-70"
                    >
                      {addingQuestion ? "Saving..." : "Save Question"}
                    </button>
                  </form>
                </div>

                {/* AI panel */}
                {aiPanelOpen && (
                  <div className="mt-4 rounded-2xl border border-blue-500/40 bg-blue-500/5 p-4 shadow-sm shadow-blue-900/40">
                    <h2 className="mb-3 text-sm font-semibold tracking-tight text-blue-100">
                      AI Panel
                    </h2>
                    <form onSubmit={handleGenerateAi} className="space-y-3">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <label className="text-xs font-medium text-blue-100">
                            Subject
                          </label>
                          <input
                            type="text"
                            value={aiForm.subject}
                            onChange={(e) =>
                              setAiForm((prev) => ({
                                ...prev,
                                subject: e.target.value,
                              }))
                            }
                            className="w-full rounded-lg border border-blue-500/40 bg-slate-950 px-3 py-2 text-xs text-slate-50 outline-none ring-0 ring-blue-500/70 placeholder:text-blue-200/70 focus:border-blue-400 focus:ring-2"
                            placeholder={exam.subject}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-xs font-medium text-blue-100">
                            Grade
                          </label>
                          <input
                            type="text"
                            value={aiForm.grade}
                            onChange={(e) =>
                              setAiForm((prev) => ({
                                ...prev,
                                grade: e.target.value,
                              }))
                            }
                            className="w-full rounded-lg border border-blue-500/40 bg-slate-950 px-3 py-2 text-xs text-slate-50 outline-none ring-0 ring-blue-500/70 placeholder:text-blue-200/70 focus:border-blue-400 focus:ring-2"
                            placeholder={exam.grade}
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-blue-100">
                          Topic
                        </label>
                        <input
                          type="text"
                          value={aiForm.topic}
                          onChange={(e) =>
                            setAiForm((prev) => ({
                              ...prev,
                              topic: e.target.value,
                            }))
                          }
                          className="w-full rounded-lg border border-blue-500/40 bg-slate-950 px-3 py-2 text-xs text-slate-50 outline-none ring-0 ring-blue-500/70 placeholder:text-blue-200/70 focus:border-blue-400 focus:ring-2"
                          placeholder="Fractions, Algebraic Expressions, Photosynthesis..."
                        />
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <label className="text-xs font-medium text-blue-100">
                            Question count
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={50}
                            value={aiForm.questionCount}
                            onChange={(e) =>
                              setAiForm((prev) => ({
                                ...prev,
                                questionCount: e.target.value
                                  ? Number(e.target.value)
                                  : "",
                              }))
                            }
                            className="w-full rounded-lg border border-blue-500/40 bg-slate-950 px-3 py-2 text-xs text-slate-50 outline-none ring-0 ring-blue-500/70 placeholder:text-blue-200/70 focus:border-blue-400 focus:ring-2"
                            placeholder="10"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs font-medium text-blue-100">
                            Question type
                          </label>
                          <select
                            value={aiForm.questionType}
                            onChange={(e) =>
                              setAiForm((prev) => ({
                                ...prev,
                                questionType: e.target.value as QuestionType,
                              }))
                            }
                            className="w-full rounded-lg border border-blue-500/40 bg-slate-950 px-3 py-2 text-xs text-slate-50 outline-none ring-0 ring-blue-500/70 focus:border-blue-400 focus:ring-2"
                          >
                            <option value="MultipleChoice">Multiple Choice</option>
                            <option value="TrueFalse">True / False</option>
                            <option value="FillInTheBlank">
                              Fill in the Blank
                            </option>
                          </select>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={generating}
                        className="inline-flex w-full items-center justify-center rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-70"
                      >
                        {generating ? "Generating..." : "Generate Questions"}
                      </button>
                    </form>

                    {/* Editable AI drafts */}
                    {aiDrafts.length > 0 && (
                      <div className="mt-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <h3 className="text-xs font-semibold text-blue-100">
                            Generated Questions (editable)
                          </h3>
                          <button
                            type="button"
                            onClick={() => void handleSaveAllAiDrafts()}
                            disabled={savingAiBulk}
                            className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-70"
                          >
                            {savingAiBulk ? "Saving..." : "Save All Questions"}
                          </button>
                        </div>
                        {aiDrafts
                          .slice()
                          .sort((a, b) => a.order - b.order)
                          .map((d) => (
                            <div
                              key={d.clientId}
                              className="rounded-xl border border-blue-500/30 bg-slate-950/40 p-3"
                            >
                              <div className="mb-2 flex items-center justify-between">
                                <span className="text-[11px] text-blue-100">
                                  Order {d.order} • {d.questionType}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setAiDrafts((prev) =>
                                      prev.filter((x) => x.clientId !== d.clientId),
                                    )
                                  }
                                  className="rounded-full px-2 py-0.5 text-xs text-blue-100 hover:bg-blue-500/20"
                                >
                                  ×
                                </button>
                              </div>
                              <textarea
                                value={d.text}
                                onChange={(e) =>
                                  setAiDrafts((prev) =>
                                    prev.map((x) =>
                                      x.clientId === d.clientId
                                        ? { ...x, text: e.target.value }
                                        : x,
                                    ),
                                  )
                                }
                                rows={2}
                                className="w-full rounded-md border border-blue-500/30 bg-slate-950 px-2 py-1 text-xs text-slate-50 outline-none focus:border-blue-400"
                              />
                              {d.options.length > 0 && (
                                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                                  {d.options.map((opt, idx) => (
                                    <input
                                      key={idx}
                                      value={opt}
                                      onChange={(e) =>
                                        setAiDrafts((prev) =>
                                          prev.map((x) => {
                                            if (x.clientId !== d.clientId) return x;
                                            const next = [...x.options];
                                            next[idx] = e.target.value;
                                            return { ...x, options: next };
                                          }),
                                        )
                                      }
                                      className="w-full rounded-md border border-blue-500/30 bg-slate-950 px-2 py-1 text-xs text-slate-50 outline-none focus:border-blue-400"
                                      placeholder={`Option ${String.fromCharCode(65 + idx)}`}
                                    />
                                  ))}
                                </div>
                              )}
                              <div className="mt-2">
                                <input
                                  value={d.correctAnswer}
                                  onChange={(e) =>
                                    setAiDrafts((prev) =>
                                      prev.map((x) =>
                                        x.clientId === d.clientId
                                          ? { ...x, correctAnswer: e.target.value }
                                          : x,
                                      ),
                                    )
                                  }
                                  className="w-full rounded-md border border-blue-500/30 bg-slate-950 px-2 py-1 text-xs text-slate-50 outline-none focus:border-blue-400"
                                  placeholder="Correct answer"
                                />
                              </div>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Question list */}
                <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/60">
                  <h2 className="mb-2 text-sm font-semibold tracking-tight">
                    Question list
                  </h2>
                  {sortedQuestions.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-300">
                      No questions yet. Add one manually or generate with AI.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {sortedQuestions.map((q, index) => (
                        <article
                          key={q.id}
                          draggable
                          onDragStart={(e) =>
                            e.dataTransfer.setData(
                              "text/plain",
                              index.toString(),
                            )
                          }
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={(e) => {
                            const from = Number(
                              e.dataTransfer.getData("text/plain"),
                            );
                            const to = index;
                            if (Number.isNaN(from)) return;
                            void handleQuestionDragEnd(from, to);
                          }}
                          className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-700 dark:bg-slate-900"
                        >
                          <div className="flex-1 space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-800 text-[11px] font-semibold text-slate-100">
                                {q.order}
                              </span>
                              <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] uppercase tracking-wide text-slate-200">
                                {q.questionType}
                              </span>
                            </div>
                            <p className="mt-1 text-slate-900 dark:text-slate-50">
                              {q.text}
                            </p>
                          </div>
                          <div className="flex flex-col items-end gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingQuestionId(q.id);
                                setEditingQuestionDraft({
                                  ...q,
                                  options: Array.isArray(q.options) ? q.options : [],
                                });
                              }}
                              className="rounded-md border border-slate-400 bg-slate-100 px-2 py-1 text-[10px] font-medium text-slate-700 hover:bg-slate-200 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteQuestion(q.id)}
                              disabled={deletingQuestionId === q.id}
                              className="rounded-md border border-red-500/60 bg-red-500/10 px-2 py-1 text-[10px] font-medium text-red-700 hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-60 dark:text-red-200"
                            >
                              {deletingQuestionId === q.id ? "Deleting..." : "Delete"}
                            </button>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </div>

                {/* Style customizer (simplified) */}
                <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/60">
                  <h2 className="mb-3 text-sm font-semibold tracking-tight">
                    Template & Style
                  </h2>
                  <div className="mb-4 grid gap-3 md:grid-cols-5">
                    {(
                      [
                        ["classic", "Classic"],
                        ["modern", "Modern"],
                        ["minimal", "Minimal"],
                        ["bold", "Bold"],
                        ["formal", "Formal"],
                      ] as [TemplateId, string][]
                    ).map(([id, name]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() =>
                          setStyle((prev) => ({
                            ...prev,
                            template: id,
                          }))
                        }
                        className={`flex flex-col items-stretch rounded-lg border p-2 text-[10px] transition ${
                          style.template === id
                            ? "border-blue-500 ring-2 ring-blue-500/40"
                            : "border-slate-300 hover:border-blue-400 dark:border-slate-700"
                        }`}
                      >
                        <div className="mb-1 h-12 rounded bg-slate-100 dark:bg-slate-800" />
                        <span className="font-medium">{name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </section>

              <section className="sticky top-4 hidden h-[calc(100vh-6rem)] flex-col gap-3 lg:flex">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold tracking-tight">
                    Live A4 Preview
                  </h2>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setZoom((z) =>
                          Math.max(0.7, Math.round((z - 0.1) * 10) / 10),
                        )
                      }
                      className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
                    >
                      -
                    </button>
                    <span className="text-[11px] text-slate-500">
                      {Math.round(zoom * 100)}%
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setZoom((z) =>
                          Math.min(1.4, Math.round((z + 0.1) * 10) / 10),
                        )
                      }
                      className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
                    >
                      +
                    </button>
                    <button
                      type="button"
                      onClick={() => setFullScreenPreview(true)}
                      className="rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                    >
                      Full screen
                    </button>
                  </div>
                </div>

                <div className="flex flex-1 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-200/60 p-2 shadow-inner dark:border-slate-800 dark:bg-slate-900/80">
                  <div
                    className="relative w-full max-w-[420px] origin-top shadow-xl"
                    style={{
                      aspectRatio: "210 / 297",
                      transform: `scale(${zoom})`,
                    }}
                  >
                    <div
                      className={`absolute inset-0 bg-white text-slate-900 ${pageMarginClass(
                        style.pageMargin,
                      )}`}
                      style={{
                        fontFamily: style.fontFamily,
                        fontSize:
                          style.fontSize === "small"
                            ? "11px"
                            : style.fontSize === "large"
                              ? "15px"
                              : "13px",
                      }}
                    >
                      {style.watermarkEnabled && (
                        <div
                          className="pointer-events-none absolute inset-0 flex items-center justify-center text-5xl font-bold tracking-widest"
                          style={{
                            opacity: style.watermarkOpacity,
                            transform: "rotate(-30deg)",
                          }}
                        >
                          {style.watermarkText}
                        </div>
                      )}

                      <div
                        className="mb-4 rounded-md px-4 py-2"
                        style={{
                          backgroundColor: style.headerBgColor,
                          color: style.headerTextColor,
                        }}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-1">
                            {style.showExamTitle && (
                              <div className="text-base font-semibold">
                                {exam.title}
                              </div>
                            )}
                            {style.showSchoolName && (
                              <div className="text-xs opacity-80">
                                School Name
                              </div>
                            )}
                          </div>
                          {style.showDuration && (
                            <div className="text-xs opacity-80">
                              Duration: {exam.durationMinutes} min
                            </div>
                          )}
                        </div>
                        <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-[11px]">
                          {headerFields.map((field) => (
                            <div key={field.id} className="flex gap-2">
                              <span>{field.label}:</span>
                              <span className="flex-1 border-b border-dotted border-slate-500" />
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className={questionGapClass(style.spaceBetweenQuestions)}>
                        {sortedQuestions.map((q, idx) => (
                          <div
                            key={q.id}
                            className={spacingClassForLine(style.lineSpacing)}
                          >
                            <div
                              className={`flex items-baseline gap-2 ${
                                style.questionBold ? "font-semibold" : ""
                              }`}
                            >
                              <span>
                                {numberingPrefix(idx, style.questionNumberingStyle)}
                              </span>
                              <span>{q.text}</span>
                              {style.showPointValue && (
                                <span className="ml-auto text-[10px] opacity-70">
                                  ({q.points ?? style.defaultPointsPerQuestion} pts)
                                </span>
                              )}
                            </div>
                            {q.options.length > 0 && (
                              <div
                                className={`mt-1 grid gap-1 ${
                                  style.optionsDirection === "horizontal"
                                    ? `grid-cols-${style.optionsColumns}`
                                    : "grid-cols-1"
                                }`}
                              >
                                {q.options.map((opt, optIdx) => (
                                  <div
                                    key={optIdx}
                                    className={`flex gap-1 ${
                                      style.optionBold ? "font-semibold" : ""
                                    }`}
                                  >
                                    <span>
                                      {optionLabel(optIdx, style.optionLabelStyle)}
                                    </span>
                                    <span>{opt}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            </div>
          </>
        )}
      </div>

      {fullScreenPreview && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4">
          <div className="relative max-h-full max-w-4xl overflow-auto rounded-2xl bg-slate-200/80 p-4">
            <button
              type="button"
              onClick={() => setFullScreenPreview(false)}
              className="absolute right-3 top-3 rounded-full bg-black/60 px-2 py-1 text-xs text-white hover:bg-black/80"
            >
              Close
            </button>
            <div className="mx-auto max-w-[720px]" style={{ aspectRatio: "210 / 297" }}>
              {/* In a full implementation we'd reuse the preview content here */}
            </div>
          </div>
        </div>
      )}

      {exportSummary.open && exportSummary.type && exam && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 px-4">
          <div className="w-full max-w-sm rounded-xl border border-slate-700 bg-slate-900 p-5 text-sm text-slate-50 shadow-xl">
            <h2 className="mb-3 text-base font-semibold">
              Confirm {exportSummary.type === "word" ? "Word" : "PDF"} export
            </h2>
            <div className="space-y-1.5 text-xs text-slate-200">
              <p>
                <span className="font-medium">Exam:</span> {exam.title}
              </p>
              <p>
                <span className="font-medium">Questions:</span>{" "}
                {sortedQuestions.length}
              </p>
              <p>
                <span className="font-medium">Template:</span>{" "}
                {style.template}
              </p>
              <p>
                <span className="font-medium">Include answer key:</span>{" "}
                {style.includeAnswerKey ? "Yes" : "No"}
              </p>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() =>
                  setExportSummary({ open: false, type: null })
                }
                className="rounded-md border border-slate-600 bg-slate-800 px-3 py-1.5 text-xs font-medium hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmExport()}
                className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
              >
                Export
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit question modal */}
      {editingQuestionId && editingQuestionDraft && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 px-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-700 bg-slate-900 p-5 text-sm text-slate-50 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold">Edit question</h2>
              <button
                type="button"
                onClick={() => {
                  setEditingQuestionId(null);
                  setEditingQuestionDraft(null);
                }}
                className="rounded-full px-2 py-1 text-xs text-slate-200 hover:bg-slate-800"
              >
                ×
              </button>
            </div>

            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="text-xs text-slate-300">Question type</label>
                  <select
                    value={editingQuestionDraft.questionType}
                    onChange={(e) =>
                      setEditingQuestionDraft((prev) =>
                        prev
                          ? { ...prev, questionType: e.target.value as QuestionType }
                          : prev,
                      )
                    }
                    className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-50 outline-none focus:border-blue-500"
                  >
                    <option value="MultipleChoice">Multiple Choice</option>
                    <option value="TrueFalse">True / False</option>
                    <option value="FillInTheBlank">Fill in the Blank</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-slate-300">Order</label>
                  <input
                    type="number"
                    min={1}
                    value={editingQuestionDraft.order}
                    onChange={(e) =>
                      setEditingQuestionDraft((prev) =>
                        prev ? { ...prev, order: Number(e.target.value) } : prev,
                      )
                    }
                    className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-50 outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs text-slate-300">Question text</label>
                <textarea
                  value={editingQuestionDraft.text}
                  onChange={(e) =>
                    setEditingQuestionDraft((prev) =>
                      prev ? { ...prev, text: e.target.value } : prev,
                    )
                  }
                  rows={3}
                  className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-2 text-xs text-slate-50 outline-none focus:border-blue-500"
                />
              </div>

              {editingQuestionDraft.questionType === "MultipleChoice" && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-300">Options</span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setEditingQuestionDraft((prev) => {
                            if (!prev) return prev;
                            if (prev.options.length >= 6) return prev;
                            return { ...prev, options: [...prev.options, ""] };
                          })
                        }
                        className="rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-slate-100 hover:bg-slate-800"
                      >
                        + Add
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingQuestionDraft((prev) => {
                            if (!prev) return prev;
                            if (prev.options.length <= 1) return prev;
                            return { ...prev, options: prev.options.slice(0, -1) };
                          })
                        }
                        className="rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-slate-100 hover:bg-slate-800"
                      >
                        × Remove last
                      </button>
                    </div>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {editingQuestionDraft.options.map((opt, idx) => (
                      <input
                        key={idx}
                        value={opt}
                        onChange={(e) =>
                          setEditingQuestionDraft((prev) => {
                            if (!prev) return prev;
                            const next = [...prev.options];
                            next[idx] = e.target.value;
                            return { ...prev, options: next };
                          })
                        }
                        className="w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-50 outline-none focus:border-blue-500"
                        placeholder={`Option ${String.fromCharCode(65 + idx)}`}
                      />
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="text-xs text-slate-300">Correct answer</label>
                <input
                  value={editingQuestionDraft.correctAnswer}
                  onChange={(e) =>
                    setEditingQuestionDraft((prev) =>
                      prev ? { ...prev, correctAnswer: e.target.value } : prev,
                    )
                  }
                  className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-50 outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingQuestionId(null);
                  setEditingQuestionDraft(null);
                }}
                className="rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingEdit}
                onClick={() => void handleSaveEditedQuestion()}
                className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-70"
              >
                {savingEdit ? "Saving..." : "Save changes"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


