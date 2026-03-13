import type {
  Exam,
  Question,
  QuestionType,
} from "@/types";

const BASE_URL = "http://localhost:5148";

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = "Unexpected error";
    try {
      const data = await res.json();
      if (typeof data?.message === "string") {
        message = data.message;
      }
    } catch {
      // ignore
    }
    throw new Error(message);
  }
  if (res.status === 204) {
    // no content
    return undefined as T;
  }
  return (await res.json()) as T;
}

export async function getAllExams(): Promise<Exam[]> {
  const res = await fetch(`${BASE_URL}/api/exam`, {
    cache: "no-store",
  });
  return handleResponse<Exam[]>(res);
}

export async function getExamById(id: string): Promise<Exam> {
  const res = await fetch(`${BASE_URL}/api/exam/${id}`, {
    cache: "no-store",
  });
  return handleResponse<Exam>(res);
}

export async function createExam(input: {
  title: string;
  subject: string;
  grade: string;
  durationMinutes: number;
}): Promise<Exam> {
  const res = await fetch(`${BASE_URL}/api/exam`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  return handleResponse<Exam>(res);
}

export async function deleteExam(id: string): Promise<void> {
  const res = await fetch(`${BASE_URL}/api/exam/${id}`, {
    method: "DELETE",
  });
  await handleResponse<void>(res);
}

export async function updateExam(
  id: string,
  data: Partial<Exam>,
): Promise<Exam> {
  const res = await fetch(`${BASE_URL}/api/exam/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  return handleResponse<Exam>(res);
}

export async function getQuestions(examId: string): Promise<Question[]> {
  const res = await fetch(`${BASE_URL}/api/exam/${examId}/questions`, {
    cache: "no-store",
  });
  return handleResponse<Question[]>(res);
}

export async function createQuestion(
  examId: string,
  data: Omit<Question, "id" | "examId">,
): Promise<Question> {
  const res = await fetch(`${BASE_URL}/api/exam/${examId}/questions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  return handleResponse<Question>(res);
}

export async function createBulkQuestions(
  examId: string,
  questions: Omit<Question, "id" | "examId">[],
): Promise<Question[]> {
  const res = await fetch(`${BASE_URL}/api/exam/${examId}/questions/bulk`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ questions }),
  });
  return handleResponse<Question[]>(res);
}

export async function updateQuestion(
  examId: string,
  questionId: string,
  data: Partial<Omit<Question, "id" | "examId">>,
): Promise<Question> {
  const res = await fetch(
    `${BASE_URL}/api/exam/${examId}/questions/${questionId}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    },
  );
  return handleResponse<Question>(res);
}

export async function deleteQuestion(
  examId: string,
  questionId: string,
): Promise<void> {
  const res = await fetch(
    `${BASE_URL}/api/exam/${examId}/questions/${questionId}`,
    {
      method: "DELETE",
    },
  );
  await handleResponse<void>(res);
}

export async function reorderQuestions(
  examId: string,
  orderData: { questionId: string; order: number }[],
): Promise<void> {
  const res = await fetch(`${BASE_URL}/api/exam/${examId}/questions/reorder`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ order: orderData }),
  });
  await handleResponse<void>(res);
}

export async function generateAiQuestions(
  examId: string,
  data: {
    subject: string;
    grade: string;
    topic: string;
    questionCount: number;
    questionType: QuestionType;
  },
): Promise<
  {
    text: string;
    questionType: QuestionType;
    options: string[];
    correctAnswer: string;
  }[]
> {
  const res = await fetch(
    `${BASE_URL}/api/ai/generate/${encodeURIComponent(examId)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    },
  );
  return handleResponse<
    {
      text: string;
      questionType: QuestionType;
      options: string[];
      correctAnswer: string;
    }[]
  >(res);
}

async function downloadFile(url: string, suggestedName: string) {
  const res = await fetch(url);
  if (!res.ok) {
    await handleResponse(res);
    return;
  }
  const blob = await res.blob();
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = suggestedName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(href);
}

export async function exportWord(examId: string) {
  await downloadFile(
    `${BASE_URL}/api/export/word/${encodeURIComponent(examId)}`,
    `exam-${examId}.docx`,
  );
}

export async function exportPdf(examId: string) {
  await downloadFile(
    `${BASE_URL}/api/export/pdf/${encodeURIComponent(examId)}`,
    `exam-${examId}.pdf`,
  );
}

