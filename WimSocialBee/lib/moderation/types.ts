export type ModerationContentType =
  | 'post'
  | 'comment'
  | 'announcement'
  | 'poll_question'
  | 'poll_option';

export type ModerationSeverity = 'low' | 'medium' | 'high' | 'critical';

export type ModerationFlagType =
  | 'spam'
  | 'offensive'
  | 'sensitive_info'
  | 'duplicate'
  | 'multi_violation'
  | 'general';

export type ModerationStatus = 'pending' | 'resolved' | 'dismissed' | 'actioned' | 'reviewed';

export type ModerationActionTaken =
  | 'none'
  | 'content_removed'
  | 'content_deleted'
  | 'warning_issued'
  | 'account_suspended'
  | 'dismissed_false_positive'
  | 'approved_by_admin';

export interface ModerationStats {
  total: number;
  pending: number;
  reviewed: number;
  dismissed: number;
  actioned: number;
  criticalCount: number;
  highCount: number;
  typeBreakdown: {
    spam: number;
    offensive: number;
    sensitive_info: number;
    duplicate: number;
    multi_violation: number;
  };
}

export interface ModerationTarget {
  contentType: ModerationContentType;
  contentId: string;
  authorId: string;
  text: string;
  metadata?: {
    title?: string;
    pollOptions?: string[];
    audience?: string;
    groupIds?: string[];
    postType?: string;
    postId?: string;
    priority?: string;
    [key: string]: any;
  };
}

export interface ModerationViolation {
  category: string;
  severity: ModerationSeverity;
  confidence: number;
  snippet?: string;
  reason: string;
  source: 'pattern_heuristic' | 'gemini_moderation' | 'semantic_ai';
}

export interface ModerationResult {
  flagged: boolean;
  flagType: ModerationFlagType;
  severity: ModerationSeverity;
  confidence: number;
  categories: string[];
  explanation: string;
  details: {
    violations: ModerationViolation[];
    rawScores?: Record<string, number>;
    detectedTokens?: string[];
    scannedAt: string;
    explanation?: string;
    target_metadata?: any;
    moderation_errors?: string[];
  };
  moderationStatus?: 'passed' | 'flagged' | 'unavailable';
  moderationErrors?: string[];
}

export interface ModerationFlagRecord {
  id: string;
  content_type: ModerationContentType;
  content_id: string;
  author_id: string;
  flag_type: ModerationFlagType;
  severity: ModerationSeverity;
  confidence: number;
  categories: string[];
  details: any;
  status: ModerationStatus;
  action_taken: ModerationActionTaken;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  created_at: string;
  updated_at: string;
  content_preview?: string;
  content_title?: string;
  content_exists?: boolean;
  reviewer?: {
    id: string;
    name?: string;
    email?: string;
    image?: string;
    jobTitle?: string;
    role?: string;
  };
  author?: {
    id: string;
    name?: string;
    email?: string;
    image?: string;
    jobTitle?: string;
    role?: string;
  };
}