import type { HiringPipelineStatus } from '@/types';

export const ACTIVE_PIPELINE_STATUSES: readonly HiringPipelineStatus[] = [
  'invited',
  'slot_selected',
  'assessment_in_progress',
  'assessment_completed',
  'interview_slots_proposed',
  'interview_scheduled',
  'interview_completed',
  'offer_sent',
] as const;

export const CANDIDATE_ACTIONABLE_PIPELINE_STATUSES: readonly HiringPipelineStatus[] = [
  'invited',
  'slot_selected',
  'assessment_in_progress',
  'interview_slots_proposed',
  'interview_scheduled',
  'offer_sent',
] as const;

export const RECRUITER_ACTIONABLE_PIPELINE_STATUSES: readonly HiringPipelineStatus[] = [
  'slot_selected',
  'assessment_completed',
  'interview_scheduled',
  'interview_completed',
  'offer_sent',
] as const;
