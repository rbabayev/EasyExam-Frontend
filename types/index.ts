export type QuestionType = "MultipleChoice" | "TrueFalse" | "FillInTheBlank";

export interface Exam {
  id: string;
  title: string;
  subject: string;
  grade: string;
  durationMinutes: number;
  createdAt?: string;
  updatedAt?: string;
  questionCount?: number;
  headerFields?: HeaderField[];
  style?: TestStyle;
}

export interface Question {
  id: string;
  examId: string;
  order: number;
  text: string;
  questionType: QuestionType;
  options: string[];
  correctAnswer: string;
  points?: number;
}

export interface HeaderField {
  id: string;
  label: string;
}

export type FontFamily =
  | "Arial"
  | "Times New Roman"
  | "Georgia"
  | "Roboto"
  | "Open Sans"
  | "Merriweather"
  | "Courier New";

export type FontSize = "small" | "medium" | "large";

export type LineSpacing = "compact" | "normal" | "relaxed";

export type SpaceBetweenQuestions = "small" | "medium" | "large";

export type PageMargin = "narrow" | "normal" | "wide";

export type OptionsDirection = "vertical" | "horizontal";

export type OptionsColumns = 1 | 2 | 3 | 4;

export type OptionLabelStyle = "letters" | "numbers" | "lowercase" | "bullet";

export type QuestionNumberingStyle = "1." | "1)" | "Q1." | "Question 1:";

export type AnswerKeyStyle = "inline" | "boxed" | "list";

export type TemplateId = "classic" | "modern" | "minimal" | "bold" | "formal";

export interface Template {
  id: TemplateId;
  name: string;
  description: string;
}

export interface TestStyle {
  template: TemplateId;

  fontFamily: FontFamily;
  fontSize: FontSize;
  questionBold: boolean;
  optionBold: boolean;

  optionsDirection: OptionsDirection;
  optionsColumns: OptionsColumns;
  optionLabelStyle: OptionLabelStyle;

  lineSpacing: LineSpacing;
  spaceBetweenQuestions: SpaceBetweenQuestions;
  pageMargin: PageMargin;

  headerBgColor: string;
  headerTextColor: string;
  showSchoolName: boolean;
  showExamTitle: boolean;
  showDuration: boolean;
  showTotalPoints: boolean;

  questionNumberingStyle: QuestionNumberingStyle;
  showPointValue: boolean;
  defaultPointsPerQuestion: number;

  includeAnswerKey: boolean;
  answerKeySeparatePage: boolean;
  answerKeyStyle: AnswerKeyStyle;

  watermarkEnabled: boolean;
  watermarkText: string;
  watermarkOpacity: number;
}

export type ExamStyle = TestStyle;


