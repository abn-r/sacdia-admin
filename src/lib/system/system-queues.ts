/**
 * The six BullMQ queues of the API, in the order the overview answers them,
 * and the technical job names each one carries. Both map to message keys
 * under `admin.system.queues.<key>` and `admin.system.jobNames.<key>`;
 * unknown queues and jobs fall back to the raw name.
 */
export const QUEUE_KEYS = {
  notifications: "notifications",
  emails: "emails",
  achievements: "achievements",
  "background-jobs": "backgroundJobs",
  "master-honors": "masterHonors",
  "certificate-import-ocr": "certificateOcr",
} as const;

export type QueueName = keyof typeof QUEUE_KEYS;

export const QUEUE_NAMES = Object.keys(QUEUE_KEYS) as QueueName[];

export function getQueueKey(queue: string): (typeof QUEUE_KEYS)[QueueName] | undefined {
  return Object.hasOwn(QUEUE_KEYS, queue) ? QUEUE_KEYS[queue as QueueName] : undefined;
}

/** Technical BullMQ job name -> `admin.system.jobNames.<key>`. */
export const JOB_NAME_KEYS = {
  // notifications
  "send-to-user": "sendToUser",
  "send-to-club-members": "sendToClubMembers",
  "broadcast-chunk": "broadcastChunk",
  "send-to-section-role": "sendToSectionRole",
  "send-to-global-role": "sendToGlobalRole",
  "realtime.invalidate": "realtimeInvalidate",
  // emails
  "email.data-export-ready": "emailDataExportReady",
  "email.email-verification": "emailVerification",
  "email.password-reset": "emailPasswordReset",
  "email.invitation": "emailInvitation",
  "email.account-deletion-confirmed": "emailAccountDeletion",
  "email.cron-alert": "emailCronAlert",
  "email.investiture-notice": "emailInvestitureNotice",
  "email.majority-release": "emailMajorityRelease",
  // achievements
  evaluate: "achievementEvaluate",
  "retroactive-evaluate": "achievementRetroactive",
  // background-jobs
  "monthly-reports.auto-generate": "monthlyReportsGenerate",
  "monthly-reports.pdf": "monthlyReportPdf",
  "finance-period.close-month": "financeCloseMonth",
  "finance-reminder.month-end": "financeReminder",
  "insurance-deadline-reminder.hourly": "insuranceReminder",
  "rankings.recalculate": "rankingsRecalculate",
  "data-export.generate": "dataExportGenerate",
  // master-honors
  "recalculate-master-honor": "masterHonorRecalculate",
  // certificate-import-ocr
  read: "certificateRead",
} as const;

export type JobNameKey = (typeof JOB_NAME_KEYS)[keyof typeof JOB_NAME_KEYS];

export function getJobNameKey(jobName: string): JobNameKey | undefined {
  return Object.hasOwn(JOB_NAME_KEYS, jobName)
    ? JOB_NAME_KEYS[jobName as keyof typeof JOB_NAME_KEYS]
    : undefined;
}
