export interface StudentProfile {
  name: string;
  student_id: string;
  department: string;
  semester: string;
  completed: boolean;
}

export interface UserMe {
  id: number;
  email: string;
  status: "pending" | "active" | "suspended";
  roles: string[];
  permissions: string[];
  student_profile: StudentProfile | null;
}

export interface CompetencyScore {
  recognition: number;
  explanation: number;
  remediation: number;
  verification: number;
  total: number;
}

export interface RoomSummary {
  id: number;
  topic_id: number;
  title: string;
  difficulty: string;
  description: string;
  lab_mode: "container" | "browser_crypto";
  exam_mode_enabled: boolean;
  competencies: CompetencyScore;
}

export interface ConceptItem {
  id: number;
  slug: string;
  title: string;
  video_url: string;
  summary_md: string;
  diagram_mermaid: string | null;
}

export interface CourseItem {
  id: number;
  code: string;
  title: string;
  description: string;
  modules: {
    id: number;
    title: string;
    description: string;
    order: number;
    topics: { id: number; title: string; summary: string; order: number }[];
  }[];
}

