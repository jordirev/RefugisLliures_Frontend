export interface AnswerDTO {
  id: string;
  creator_uid: string;
  message: string;
  created_at: string;
  parent_answer_id?: string | null;
}

export interface DoubtDTO {
  id: string;
  refuge_id: string;
  creator_uid: string;
  message: string;
  created_at: string;
  answers_count: number;
  answers?: AnswerDTO[];
}
