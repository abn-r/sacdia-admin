/**
 * Human labels for audit rows written by the backend's HTTP interceptor.
 *
 * That interceptor stores `summary = "<METHOD> <path>"` (ids that look like
 * tokens are replaced with `[REDACTED]`), `entity_type` = first path segment
 * (`admin`, `auth`, `annual-folders`...) and `entity_id` = the route's
 * deepest `*Id` param (`-` when the route has none). None of that is readable,
 * so the routes listed in `RULES` (data-driven: method + path pattern -> label
 * key + entity kind) are mapped to message keys here. Rows written by services
 * (richer summaries) or routes not listed fall through untouched (`null`) and
 * keep showing the raw values.
 */

export type AuditRouteKey =
  | "permissionCreated"
  | "permissionUpdated"
  | "permissionDeactivated"
  | "roleCreated"
  | "roleUpdated"
  | "roleDeactivated"
  | "rolePermissionsAdded"
  | "rolePermissionsReplaced"
  | "rolePermissionRemoved"
  | "userPermissionGranted"
  | "userPermissionRemoved"
  | "userRoleAssigned"
  | "userRoleRemoved"
  | "adminBootstrapped"
  | "sessionLogin"
  | "sessionLogout"
  | "contextChanged"
  | "legalAccepted"
  | "folderTemplateCreated"
  | "folderTemplateUpdated"
  | "folderTemplateCopied"
  | "folderTemplateDeleted"
  | "templateSectionAdded"
  | "templateSectionUpdated"
  | "templateSectionDeleted"
  | "folderSubmitted"
  | "folderClosed"
  | "folderSectionSubmitted"
  | "folderSectionEvaluated"
  | "folderSectionReopened"
  | "folderSectionUnionConfirmed"
  | "evidenceUploaded"
  | "achievementCreated"
  | "achievementUpdated"
  | "achievementDeactivated"
  | "achievementAwardedRetroactively"
  | "achievementCategoryCreated"
  | "achievementCategoryUpdated"
  | "achievementCategoryDeactivated"
  | "awardCategoryCreated"
  | "awardCategoryUpdated"
  | "awardCategoryDeactivated"
  | "financeCreated"
  | "financeUpdated"
  | "financeDeleted"
  | "activityCreated"
  | "activityUpdated"
  | "activityDeleted"
  | "activityRsvp"
  | "investitureRequestCreated"
  | "investiturePersonAdded"
  | "investiturePersonRemoved"
  | "investitureDatesUpdated"
  | "investitureRequestResolved"
  | "classEnrolled"
  | "classProgressUpdated"
  | "classSectionSubmitted"
  | "certificateBatchCreated"
  | "certificateBatchOcrStarted"
  | "certificateBatchSubmitted"
  | "certificateBatchDeleted"
  | "certificateItemAdded"
  | "certificateItemUpdated"
  | "certificateItemDeleted"
  | "certificateItemResubmitted"
  | "certificateBatchApproved"
  | "certificateBatchRejected"
  | "certificateItemApproved"
  | "certificateItemRejected"
  | "institutionalRequestCreated"
  | "institutionalRequestApproved"
  | "institutionalRequestRejected"
  | "honorProposalCreated"
  | "honorProposalWithdrawn"
  | "honorProposalApproved"
  | "honorProposalRejected"
  | "camporeeOrderCreated"
  | "camporeeOrderProofUploaded"
  | "camporeeOrderCancelled"
  | "camporeeOrderApproved"
  | "camporeeOrderRejected"
  | "camporeeOrderAuthorizedWithoutProof"
  | "camporeeOrderDelivered"
  | "camporeeOrderLineDelivered"
  | "supplyPlanSaved"
  | "supplyPlanSubmitted"
  | "supplyPlanLinesUpdated"
  | "supplyDeliveryRegistered"
  | "supplyPaymentMarkedPaid"
  | "monthlyReportCreated"
  | "monthlyReportGenerated"
  | "monthlyReportRegenerated"
  | "monthlyReportManualDataUpdated"
  | "monthlyReportSubmitted"
  | "adminUserCreated"
  | "adminUserUpdated"
  | "userApprovalChanged"
  | "adminUserMfaRemoved"
  | "accountRegistered"
  | "accountDeleted"
  | "profileUpdated"
  | "profilePictureChanged"
  | "postRegistrationStepCompleted"
  | "emergencyContactAdded"
  | "emergencyContactRemoved"
  | "allergyRemoved"
  | "clubSectionRoleAssigned"
  | "quarterlyReportsGenerated"
  | "annualReportsGenerated"
  | "quarterlyReportUpdated"
  | "annualReportUpdated"
  | "guardianLinkCodeRedeemed"
  | "dependentAdded"
  | "dependentLinkCodeCreated"
  | "dependentPairingTokenCreated"
  | "dependentConsentEvidenceUploaded"
  | "guardianshipRevoked"
  | "scoringCategoryRemoved"
  | "userHonorStarted"
  | "userHonorUpdated"
  | "honorRequirementsProgressed"
  | "honorFileUploaded"
  | "classSectionFileUploaded"
  | "membershipRequestApproved"
  | "membershipRequestRejected"
  | "transferRequested"
  | "transferReviewed"
  | "assignmentRequested"
  | "assignmentReviewed"
  | "achievementImageUploaded"
  | "camporeeScoresSaved"
  | "camporeeRegistered"
  | "camporeeCreated"
  | "camporeeUpdated"
  | "notificationRead"
  | "validationSubmitted"
  | "evidenceApproved"
  | "evidenceRejected"
  | "paymentOrderApproved"
  | "camporeePaymentOrderCreated"
  | "insurancePaymentOrderCreated"
  | "activityTypeCreated"
  | "activityTypeUpdated"
  | "activityTypeDeactivated"
  | "allergyCreated"
  | "allergyUpdated"
  | "allergyDeactivated"
  | "camporeeEventTypeCreated"
  | "camporeeEventTypeUpdated"
  | "camporeeEventTypeDeactivated"
  | "churchCreated"
  | "churchUpdated"
  | "churchDeactivated"
  | "classModuleCreated"
  | "classModuleUpdated"
  | "classModuleDeactivated"
  | "classSectionCatalogCreated"
  | "classSectionCatalogUpdated"
  | "classSectionCatalogDeactivated"
  | "classCatalogCreated"
  | "classCatalogUpdated"
  | "classCatalogDeactivated"
  | "classHonorCreated"
  | "classHonorUpdated"
  | "classHonorDeactivated"
  | "classPrerequisiteCreated"
  | "classPrerequisiteDeactivated"
  | "clubIdealCreated"
  | "clubIdealUpdated"
  | "clubIdealDeactivated"
  | "clubTypeCreated"
  | "clubTypeUpdated"
  | "clubTypeDeactivated"
  | "countryCreated"
  | "countryUpdated"
  | "countryDeactivated"
  | "diseaseCreated"
  | "diseaseUpdated"
  | "diseaseDeactivated"
  | "districtCreated"
  | "districtUpdated"
  | "districtDeactivated"
  | "divisionCreated"
  | "divisionUpdated"
  | "divisionDeactivated"
  | "ecclesiasticalYearCreated"
  | "ecclesiasticalYearUpdated"
  | "ecclesiasticalYearDeactivated"
  | "financeCategoryCreated"
  | "financeCategoryUpdated"
  | "financeCategoryDeactivated"
  | "honorCategoryCreated"
  | "honorCategoryUpdated"
  | "honorCategoryDeactivated"
  | "honorCatalogCreated"
  | "honorCatalogUpdated"
  | "honorCatalogDeactivated"
  | "inventoryCategoryCreated"
  | "inventoryCategoryUpdated"
  | "inventoryCategoryDeactivated"
  | "localFieldCreated"
  | "localFieldUpdated"
  | "localFieldDeactivated"
  | "masterHonorCreated"
  | "masterHonorUpdated"
  | "masterHonorDeactivated"
  | "medicineCreated"
  | "medicineUpdated"
  | "medicineDeactivated"
  | "relationshipTypeCreated"
  | "relationshipTypeUpdated"
  | "relationshipTypeDeactivated"
  | "unionCreated"
  | "unionUpdated"
  | "unionDeactivated"
  | "honorAssetUploaded"
  | "honorRequirementCreated"
  | "honorRequirementsReordered"
  | "honorRequirementUpdated"
  | "honorRequirementDeactivated"
  | "honorRequirementsReviewed"
  | "masterHonorRecalculated"
  | "catalogCacheRefreshed"
  | "roleRequirementUpdated"
  | "certificationCreated"
  | "certificationVersionCreated"
  | "certificationVersionUpdated"
  | "certificationVersionPublished"
  | "certificationVersionRetired"
  | "certificationEnrolled"
  | "certificationWithdrawn"
  | "certificationDraftSaved"
  | "certificationEvidencePrepared"
  | "certificationEvidenceUploaded"
  | "certificationEvidenceRemoved"
  | "certificationRequirementSubmitted"
  | "certificationFinalSubmitted"
  | "certificationRequirementApproved"
  | "certificationRequirementReturned"
  | "certificationCloseoutApproved"
  | "certificationReturned"
  | "certificationGranted"
  | "certificateFilePrepared"
  | "certificateFileUploaded"
  | "certificateFileRemoved"
  | "activityAttendanceSaved"
  | "activityImageUploaded"
  | "activitySeriesPreviewed"
  | "activitySeriesCreated"
  | "activitySeriesExtended"
  | "activitySeriesCancelled"
  | "annualReportRegenerated"
  | "quarterlyReportRegenerated"
  | "missingReportsGenerated"
  | "monthlyReportDeliveredLate"
  | "jobRetried"
  | "jobRunManually"
  | "systemAlertResolved"
  | "systemSettingUpdated"
  | "supportReportSent"
  | "supportReportStatusChanged"
  | "notificationCategoryUpdated"
  | "notificationSentToAll"
  | "notificationSentToTerritory"
  | "notificationSentToPerson"
  | "notificationSentToClub"
  | "notificationsAllRead"
  | "notificationPreferencesUpdated"
  | "pushDeviceRegistered"
  | "pushDeviceRemoved"
  | "coordinationAssignmentCreated"
  | "coordinationAssignmentUpdated"
  | "coordinationAssignmentEnded"
  | "coordinatorReplaced"
  | "coordinationAssignmentsMigrated"
  | "zoneCreated"
  | "zoneUpdated"
  | "zoneDistrictsReplaced"
  | "zoneDistrictAdded"
  | "zoneDistrictRemoved"
  | "invitationResent"
  | "linkedDeviceRevoked"
  | "userPasswordSet"
  | "userSessionsRevoked"
  | "userSessionRevoked"
  | "supervisedLoginDisabled"
  | "supervisedLoginEnabled"
  | "supervisedLoginReactivated"
  | "supervisedPasswordReset"
  | "adultClaimCodeIssued"
  | "dependentClaimCodeIssued"
  | "teenLinkCodeIssued"
  | "dependentRegisteredByDirector"
  | "adultClaimRedeemed"
  | "devicePaired"
  | "invitationAccepted"
  | "mfaDisabled"
  | "mfaEnrollmentStarted"
  | "mfaVerified"
  | "socialAccountDisconnected"
  | "socialSignIn"
  | "passwordResetRequested"
  | "passwordReset"
  | "passwordChanged"
  | "emailVerificationSent"
  | "emailVerified"
  | "allSessionsClosed"
  | "sessionClosed"
  | "usersBulkCreated"
  | "dataExportRequested"
  | "releaseEmailSet"
  | "allergiesUpdated"
  | "diseasesUpdated"
  | "diseaseRemoved"
  | "medicinesUpdated"
  | "medicineRemoved"
  | "emergencyContactUpdated"
  | "profilePictureRemoved"
  | "annualEnrollmentDone"
  | "membershipRequestCancelled"
  | "consentEvidenceUploaded"
  | "guardianOnlyRegistrationCompleted"
  | "consentReturned"
  | "consentVerified"
  | "userHonorAbandoned"
  | "honorEvidenceAdded"
  | "honorEvidenceRemoved"
  | "honorRequirementProgressed"
  | "classSectionFileRemoved"
  | "overdueEnrollmentsExpired"
  | "legacyInvestitureAttempted"
  | "legacyLocksReleased"
  | "investiturePastorAssigned"
  | "investiturePastorRemoved"
  | "investiturePastorQuotaUpdated"
  | "investitureWindowUpdated"
  | "validationReviewed"
  | "evidenceBulkApproved"
  | "evidenceBulkRejected"
  | "serviceCredentialCreated"
  | "serviceCredentialSubmitted"
  | "serviceCredentialWithdrawn"
  | "serviceCredentialApproved"
  | "serviceCredentialRejected"
  | "folderCreated"
  | "evidenceUpdated"
  | "evidenceDeleted"
  | "evidenceReviewerNoteSaved"
  | "annualProgressRecalculated"
  | "annualProgressConfigCreated"
  | "annualProgressConfigUpdated"
  | "annualProgressConfigDeactivated"
  | "annualProgressConfigDeleted"
  | "annualProgressLevelUpdated"
  | "clubCreated"
  | "clubUpdated"
  | "clubDeactivated"
  | "clubReactivated"
  | "clubSectionCreated"
  | "clubSectionUpdated"
  | "clubRoleUpdated"
  | "clubRoleEnded"
  | "counselorAssigned"
  | "counselorAssignmentUpdated"
  | "counselorAssignmentRemoved"
  | "directorAssigned"
  | "directorDesignated"
  | "directorDesignationChanged"
  | "directorDesignationCancelled"
  | "directorSucceeded"
  | "clubEnrollmentCreated"
  | "clubEnrollmentUpdated"
  | "clubEnrollmentApproved"
  | "clubEnrollmentRejected"
  | "annualContinuationRecorded"
  | "memberOfMonthCalculated"
  | "unitCreated"
  | "unitUpdated"
  | "unitDeactivated"
  | "unitMemberAdded"
  | "unitMemberRemoved"
  | "unitPointsRecorded"
  | "unitPointsUpdated"
  | "scoringCategoryCreated"
  | "scoringCategoryUpdated"
  | "scoringCategoryDeactivated"
  | "camporeeUnionCreated"
  | "camporeeUnionUpdated"
  | "camporeeDeactivated"
  | "camporeeRegistrationClosed"
  | "camporeeRegistrationReopened"
  | "camporeeClubEnrolled"
  | "camporeeSectionRegistered"
  | "camporeeClubCancelled"
  | "camporeeClubApproved"
  | "camporeeClubRejected"
  | "camporeeMemberRegistered"
  | "camporeeMemberRemoved"
  | "camporeeMemberApproved"
  | "camporeeMemberRejected"
  | "camporeePaymentRecorded"
  | "camporeePaymentUpdated"
  | "camporeePaymentApproved"
  | "camporeePaymentRejected"
  | "camporeeVoucherUploaded"
  | "camporeeVoucherRemoved"
  | "camporeeEventTemplateCreated"
  | "camporeeEventTemplateUpdated"
  | "camporeeEventTemplateDeactivated"
  | "camporeeEventCreated"
  | "camporeeEventUpdated"
  | "camporeeEventDeactivated"
  | "camporeeEventReordered"
  | "camporeeAttachmentUploaded"
  | "camporeeAttachmentRemoved"
  | "camporeeRubricsSaved"
  | "camporeeScheduleSaved"
  | "camporeeEventStaffSaved"
  | "camporeeJudgeAdded"
  | "camporeeJudgeUpdated"
  | "camporeeJudgeDeactivated"
  | "camporeeJudgeAssigned"
  | "camporeeJudgeAssignmentUpdated"
  | "camporeeJudgeAssignmentRemoved"
  | "camporeeStaffAdded"
  | "camporeeStaffUpdated"
  | "camporeeStaffRemoved"
  | "camporeeVenueCreated"
  | "camporeeVenueUpdated"
  | "camporeeVenueDeactivated"
  | "camporeeProductCreated"
  | "camporeeProductUpdated"
  | "camporeeProductOptionAdded"
  | "camporeeProductOptionUpdated"
  | "camporeeOfferingsSaved"
  | "camporeeOrderSettingsUpdated"
  | "camporeeSupplySettingsUpdated"
  | "camporeeSupplySlotCreated"
  | "camporeeSupplySlotUpdated"
  | "paymentOrderConfigSaved"
  | "paymentOrderProofUploaded"
  | "paymentOrderRejected"
  | "paymentOrderCancelled"
  | "camporeeUnionPaymentOrderCreated"
  | "financeEvidenceUploaded"
  | "insuranceCreated"
  | "insuranceUpdated"
  | "insuranceAnnualConfigSaved"
  | "insuranceCycleCreated"
  | "insuranceCycleUpdated"
  | "insuranceProductCreated"
  | "insuranceProductUpdated"
  | "insuranceReassignmentRequested"
  | "insuranceReassignmentApproved"
  | "insuranceReassignmentRejected"
  | "clubInventoryCreated"
  | "clubInventoryUpdated"
  | "clubInventoryDeactivated"
  | "clubInventoryEvidenceUploaded"
  | "materialCategoryCreated"
  | "materialCategoryUpdated"
  | "materialCategoryDeactivated"
  | "materialItemCreated"
  | "materialItemUpdated"
  | "materialItemDeactivated"
  | "materialStockAdjusted"
  | "materialConfigUpdated"
  | "materialOrderCreated"
  | "materialOrderApproved"
  | "materialOrderCancelled"
  | "materialOrderDelivered"
  | "materialOrderLinesUpdated"
  | "materialRefundDone"
  | "materialReceiptUploaded"
  | "materialReceiptApproved"
  | "materialReceiptRejected"
  | "resourceCategoryCreated"
  | "resourceCategoryUpdated"
  | "resourceCategoryDeleted"
  | "resourceCreated"
  | "resourceUpdated"
  | "resourceDeactivated"
  | "resourceRestored"
  | "resourceUploadPrepared"
  | "qrScanned"
  | "qrValidated";

/** What `entity_id` points at for that route (the id the interceptor recorded). */
export type AuditEntityKind =
  | "role"
  | "permission"
  | "user"
  | "session"
  | "club"
  | "clubSection"
  | "folder"
  | "folderTemplate"
  | "templateSection"
  | "folderSection"
  | "enrollment"
  | "achievement"
  | "achievementCategory"
  | "awardCategory"
  | "finance"
  | "activity"
  | "investitureRequest"
  | "investiturePerson"
  | "class"
  | "classSection"
  | "certificateBatch"
  | "certificateItem"
  | "institutionalRequest"
  | "honor"
  | "honorProposal"
  | "camporee"
  | "camporeeOrder"
  | "camporeeOrderLine"
  | "supplyLine"
  | "supplyPayment"
  | "monthlyReport"
  | "evidence"
  | "guardianship"
  | "notification"
  | "paymentOrder"
  | "report"
  | "request"
  | "scoringCategory"
  | "validation"
  | "catalog"
  | "certification";

export type AuditRouteInfo = {
  routeKey: AuditRouteKey;
  entityKind: AuditEntityKind;
  /** DELETE that only deactivates the record: show "Desactivado", not "Eliminado". */
  softDelete: boolean;
  /** Replaces the CRUD action badge (session events are not "Creado"). */
  action?: AuditActionOverride;
};

export type AuditActionOverride = "LOGIN" | "LOGOUT";

type Rule = {
  methods: readonly string[];
  /** Segments after `api/v1`; `:x` matches any single segment. */
  paths: readonly string[];
  info: AuditRouteInfo;
};

type RuleOptions = { softDelete?: boolean; action?: AuditActionOverride };

const rule = (
  methods: readonly string[],
  path: string | readonly string[],
  routeKey: AuditRouteKey,
  entityKind: AuditEntityKind,
  { softDelete = false, action }: RuleOptions = {},
): Rule => ({
  methods,
  paths: typeof path === "string" ? [path] : path,
  info: { routeKey, entityKind, softDelete, ...(action ? { action } : {}) },
});

const RULES: readonly Rule[] = [
  rule(["POST"], "admin/rbac/permissions", "permissionCreated", "permission"),
  rule(["PATCH", "PUT"], "admin/rbac/permissions/:id", "permissionUpdated", "permission"),
  rule(["DELETE"], "admin/rbac/permissions/:id", "permissionDeactivated", "permission", { softDelete: true }),
  rule(["POST"], "admin/rbac/roles", "roleCreated", "role"),
  rule(["PATCH", "PUT"], "admin/rbac/roles/:id", "roleUpdated", "role"),
  rule(["DELETE"], "admin/rbac/roles/:id", "roleDeactivated", "role", { softDelete: true }),
  rule(["POST"], "admin/rbac/roles/:id/permissions", "rolePermissionsAdded", "role"),
  rule(["PUT"], "admin/rbac/roles/:id/permissions", "rolePermissionsReplaced", "role"),
  rule(["DELETE"], "admin/rbac/roles/:id/permissions/:permissionId", "rolePermissionRemoved", "role"),
  rule(["POST"], "admin/rbac/users/:userId/permissions", "userPermissionGranted", "user"),
  rule(["DELETE"], "admin/rbac/users/:userId/permissions/:permissionId", "userPermissionRemoved", "permission"),
  rule(["POST"], "admin/rbac/users/:userId/roles", "userRoleAssigned", "user"),
  rule(["DELETE"], "admin/rbac/users/:userId/roles/:roleId", "userRoleRemoved", "role"),
  rule(["POST"], "admin/rbac/bootstrap-admin", "adminBootstrapped", "user"),
  rule(["POST"], "auth/login", "sessionLogin", "session", { action: "LOGIN" }),
  rule(["POST"], "auth/logout", "sessionLogout", "session", { action: "LOGOUT" }),
  rule(["PATCH"], "auth/me/context", "contextChanged", "session"),
  rule(["POST"], "users/me/legal-acceptance", "legalAccepted", "user"),
  rule(["POST"], "annual-folders/templates", "folderTemplateCreated", "folderTemplate"),
  rule(["PATCH", "PUT"], "annual-folders/templates/:templateId", "folderTemplateUpdated", "folderTemplate"),
  rule(["POST"], "annual-folders/templates/:templateId/copy", "folderTemplateCopied", "folderTemplate"),
  rule(["DELETE"], "annual-folders/templates/:templateId", "folderTemplateDeleted", "folderTemplate"),
  rule(["POST"], "annual-folders/templates/:templateId/sections", "templateSectionAdded", "folderTemplate"),
  rule(["PATCH", "PUT"], "annual-folders/templates/sections/:sectionId", "templateSectionUpdated", "templateSection"),
  rule(["DELETE"], "annual-folders/templates/sections/:sectionId", "templateSectionDeleted", "templateSection"),
  rule(["POST"], "annual-folders/:folderId/submit", "folderSubmitted", "folder"),
  rule(["POST"], "annual-folders/:folderId/close", "folderClosed", "folder"),
  rule(["POST"], "annual-folders/:folderId/sections/:sectionId/submit", "folderSectionSubmitted", "folderSection"),
  rule(["POST"], "annual-folders/:folderId/sections/:sectionId/evaluate", "folderSectionEvaluated", "folderSection"),
  rule(["POST"], "annual-folders/:folderId/sections/:sectionId/reopen", "folderSectionReopened", "folderSection"),
  rule(["POST"], "annual-folders/:folderId/sections/:sectionId/confirm-union", "folderSectionUnionConfirmed", "folderSection"),
  rule(["POST"], "annual-folders/:folderId/sections/:sectionId/evidences", "evidenceUploaded", "folderSection"),
  rule(["POST"], "admin/achievements", "achievementCreated", "achievement"),
  rule(["PATCH", "PUT"], "admin/achievements/:achievementId", "achievementUpdated", "achievement"),
  rule(["DELETE"], "admin/achievements/:achievementId", "achievementDeactivated", "achievement", { softDelete: true }),
  rule(["POST"], "admin/achievements/retroactive/:achievementId", "achievementAwardedRetroactively", "achievement"),
  rule(["POST"], "admin/achievements/categories", "achievementCategoryCreated", "achievementCategory"),
  rule(["PATCH", "PUT"], "admin/achievements/categories/:categoryId", "achievementCategoryUpdated", "achievementCategory"),
  rule(["DELETE"], "admin/achievements/categories/:categoryId", "achievementCategoryDeactivated", "achievementCategory", { softDelete: true }),
  rule(["POST"], "award-categories", "awardCategoryCreated", "awardCategory"),
  rule(["PATCH", "PUT"], "award-categories/:categoryId", "awardCategoryUpdated", "awardCategory"),
  rule(["DELETE"], "award-categories/:categoryId", "awardCategoryDeactivated", "awardCategory", { softDelete: true }),
  rule(["POST"], "clubs/:clubId/finances", "financeCreated", "club"),
  rule(["PATCH", "PUT"], "finances/:financeId", "financeUpdated", "finance"),
  rule(["DELETE"], "finances/:financeId", "financeDeleted", "finance"),
  rule(["POST"], "clubs/:clubId/activities", "activityCreated", "club"),
  rule(["PATCH", "PUT"], "activities/:activityId", "activityUpdated", "activity"),
  rule(["DELETE"], "activities/:activityId", "activityDeleted", "activity"),
  rule(["PUT", "POST"], "activities/:activityId/rsvp", "activityRsvp", "activity"),
  rule(["POST"], "club-sections/:sectionId/investiture-requests", "investitureRequestCreated", "clubSection"),
  rule(["POST"], "investiture-requests/:requestId/people", "investiturePersonAdded", "investitureRequest"),
  rule(["DELETE"], "investiture-requests/:requestId/people/:personId", "investiturePersonRemoved", "investiturePerson"),
  rule(["PATCH", "PUT"], "investiture-requests/:requestId/dates", "investitureDatesUpdated", "investitureRequest"),
  rule(["POST"], "investiture-requests/:requestId/resolutions", "investitureRequestResolved", "investitureRequest"),
  rule(["POST"], "users/:userId/classes/enroll", "classEnrolled", "user"),
  rule(["PATCH", "PUT"], "users/:userId/classes/:classId/progress", "classProgressUpdated", "class"),
  rule(["POST"], "users/:userId/classes/:classId/sections/:sectionId/submit", "classSectionSubmitted", "classSection"),
  rule(["POST"], "certificate-bulk-imports", "certificateBatchCreated", "certificateBatch"),
  rule(["POST"], "certificate-bulk-imports/:batchId/process-ocr", "certificateBatchOcrStarted", "certificateBatch"),
  rule(["POST"], "certificate-bulk-imports/:batchId/submit", "certificateBatchSubmitted", "certificateBatch"),
  rule(["DELETE"], "certificate-bulk-imports/:batchId", "certificateBatchDeleted", "certificateBatch"),
  rule(["POST"], "certificate-bulk-imports/:batchId/items", "certificateItemAdded", "certificateBatch"),
  rule(["PATCH", "PUT"], "certificate-bulk-imports/:batchId/items/:itemId", "certificateItemUpdated", "certificateItem"),
  rule(["DELETE"], "certificate-bulk-imports/:batchId/items/:itemId", "certificateItemDeleted", "certificateItem"),
  rule(["POST"], "certificate-bulk-imports/:batchId/items/:itemId/resubmit", "certificateItemResubmitted", "certificateItem"),
  rule(["POST"], "admin/certificate-bulk-imports/:batchId/approve", "certificateBatchApproved", "certificateBatch"),
  rule(["POST"], "admin/certificate-bulk-imports/:batchId/reject", "certificateBatchRejected", "certificateBatch"),
  rule(["POST"], "admin/certificate-bulk-imports/:batchId/items/:itemId/approve", "certificateItemApproved", "certificateItem"),
  rule(["POST"], "admin/certificate-bulk-imports/:batchId/items/:itemId/reject", "certificateItemRejected", "certificateItem"),
  rule(["POST"], "certificate-import-institutional-requests", "institutionalRequestCreated", "institutionalRequest"),
  rule(["POST"], "admin/certificate-import-institutional-requests/:requestId/approve", "institutionalRequestApproved", "institutionalRequest"),
  rule(["POST"], "admin/certificate-import-institutional-requests/:requestId/reject", "institutionalRequestRejected", "institutionalRequest"),
  rule(["POST"], "users/:userId/honors/:honorId/instructor-proposal", "honorProposalCreated", "honor"),
  rule(["DELETE"], "users/:userId/honors/:honorId/instructor-proposal", "honorProposalWithdrawn", "honor"),
  rule(["POST"], "admin/honor-instructor-proposals/:proposalId/approve", "honorProposalApproved", "honorProposal"),
  rule(["POST"], "admin/honor-instructor-proposals/:proposalId/reject", "honorProposalRejected", "honorProposal"),
  rule(["POST"], ["camporees/:camporeeId/orders", "union-camporees/:camporeeId/orders"], "camporeeOrderCreated", "camporee"),
  rule(["POST"], "camporee-orders/:orderId/proof", "camporeeOrderProofUploaded", "camporeeOrder"),
  rule(["POST"], "camporee-orders/:orderId/cancel", "camporeeOrderCancelled", "camporeeOrder"),
  rule(["POST"], "camporee-orders/:orderId/approve", "camporeeOrderApproved", "camporeeOrder"),
  rule(["POST"], "camporee-orders/:orderId/reject", "camporeeOrderRejected", "camporeeOrder"),
  rule(["POST"], "camporee-orders/:orderId/authorize-without-proof", "camporeeOrderAuthorizedWithoutProof", "camporeeOrder"),
  rule(["POST"], "camporee-orders/:orderId/deliver", "camporeeOrderDelivered", "camporeeOrder"),
  rule(["POST"], "camporee-orders/:orderId/lines/:lineId/deliver-to-member", "camporeeOrderLineDelivered", "camporeeOrderLine"),
  rule(["PUT", "PATCH"], ["camporees/:camporeeId/supply-plan", "union-camporees/:camporeeId/supply-plan"], "supplyPlanSaved", "camporee"),
  rule(["POST"], ["camporees/:camporeeId/supply-plan/submit", "union-camporees/:camporeeId/supply-plan/submit"], "supplyPlanSubmitted", "camporee"),
  rule(["PATCH", "PUT"], ["camporees/:camporeeId/supply-plan/lines", "union-camporees/:camporeeId/supply-plan/lines"], "supplyPlanLinesUpdated", "camporee"),
  rule(["POST"], ["camporees/:camporeeId/supply-lines/:lineId/deliveries", "union-camporees/:camporeeId/supply-lines/:lineId/deliveries"], "supplyDeliveryRegistered", "supplyLine"),
  rule(["POST"], "camporee-supply-payments/:paymentId/mark-paid", "supplyPaymentMarkedPaid", "supplyPayment"),
  rule(["POST"], "monthly-reports/:enrollmentId", "monthlyReportCreated", "enrollment"),
  rule(["POST"], "monthly-reports/:reportId/generate", "monthlyReportGenerated", "monthlyReport"),
  rule(["POST"], "monthly-reports/:reportId/regenerate", "monthlyReportRegenerated", "monthlyReport"),
  rule(["PATCH", "PUT"], "monthly-reports/:reportId/manual-data", "monthlyReportManualDataUpdated", "monthlyReport"),
  rule(["POST"], "monthly-reports/:reportId/submit", "monthlyReportSubmitted", "monthlyReport"),
  rule(["POST"], "admin/users", "adminUserCreated", "user"),
  rule(["PATCH"], "admin/users/:id", "adminUserUpdated", "user"),
  rule(["PATCH"], "admin/users/:id/approval", "userApprovalChanged", "user"),
  rule(["DELETE"], "admin/users/:id/mfa", "adminUserMfaRemoved", "user"),
  rule(["POST"], "auth/register", "accountRegistered", "session"),
  rule(["DELETE"], "auth/me", "accountDeleted", "session"),
  rule(["PATCH"], "users/:id", "profileUpdated", "user"),
  rule(["POST"], "users/:id/profile-picture", "profilePictureChanged", "user"),
  rule(["POST"], ["users/:id/post-registration/step-1/complete", "users/:id/post-registration/step-2/complete", "users/:id/post-registration/step-3/complete"], "postRegistrationStepCompleted", "user"),
  rule(["POST"], "users/:id/emergency-contacts", "emergencyContactAdded", "user"),
  rule(["DELETE"], "users/:id/emergency-contacts/:id", "emergencyContactRemoved", "user"),
  rule(["DELETE"], "users/:id/allergies/:id", "allergyRemoved", "user"),
  rule(["POST"], "clubs/:id/sections/:id/roles", "clubSectionRoleAssigned", "clubSection"),
  rule(["POST"], "admin/quarterly-reports/generate", "quarterlyReportsGenerated", "report"),
  rule(["POST"], "admin/annual-reports/generate", "annualReportsGenerated", "report"),
  rule(["PATCH"], "admin/quarterly-reports/:id", "quarterlyReportUpdated", "report"),
  rule(["PATCH"], "admin/annual-reports/:id", "annualReportUpdated", "report"),
  rule(["POST"], "guardianships/link-codes/redeem", "guardianLinkCodeRedeemed", "guardianship"),
  rule(["POST"], "guardianships/me/dependents", "dependentAdded", "guardianship"),
  rule(["POST"], "guardianships/me/dependents/:id/link-codes", "dependentLinkCodeCreated", "guardianship"),
  rule(["POST"], "guardianships/me/dependents/:id/devices/pairing-tokens", "dependentPairingTokenCreated", "guardianship"),
  rule(["POST"], "guardianships/me/dependents/:id/consent-evidence", "dependentConsentEvidenceUploaded", "guardianship"),
  rule(["POST"], ["guardianships/:id/revoke", "users/me/guardian-links/:id/revoke"], "guardianshipRevoked", "guardianship"),
  rule(["DELETE"], ["local-fields/:id/scoring-categories/:id", "unions/:id/scoring-categories/:id"], "scoringCategoryRemoved", "scoringCategory"),
  rule(["POST"], ["users/:id/honors", "users/:id/honors/:id"], "userHonorStarted", "honor"),
  rule(["PATCH"], "users/:id/honors/:id", "userHonorUpdated", "honor"),
  rule(["PATCH"], "users/:id/honors/:id/requirements/progress/batch", "honorRequirementsProgressed", "honor"),
  rule(["POST"], "users/:id/honors/:id/files", "honorFileUploaded", "honor"),
  rule(["POST"], "users/:id/classes/:id/sections/:id/files", "classSectionFileUploaded", "class"),
  rule(["POST"], "club-sections/:id/membership-requests/:id/approve", "membershipRequestApproved", "clubSection"),
  rule(["POST"], "club-sections/:id/membership-requests/:id/reject", "membershipRequestRejected", "clubSection"),
  rule(["POST"], "requests/transfers", "transferRequested", "request"),
  rule(["POST"], "requests/transfers/:id/review", "transferReviewed", "request"),
  rule(["POST"], "requests/assignments", "assignmentRequested", "request"),
  rule(["POST"], "requests/assignments/:id/review", "assignmentReviewed", "request"),
  rule(["POST"], "admin/achievements/:id/image", "achievementImageUploaded", "achievement"),
  rule(["POST"], "camporee-events/:id/sections/:id/scores", "camporeeScoresSaved", "camporee"),
  rule(["POST"], "camporees/:id/register", "camporeeRegistered", "camporee"),
  rule(["POST"], "camporees", "camporeeCreated", "camporee"),
  rule(["PATCH"], "camporees/:id", "camporeeUpdated", "camporee"),
  rule(["PATCH"], "notifications/:id/read", "notificationRead", "notification"),
  rule(["POST"], "validation/submit", "validationSubmitted", "validation"),
  rule(["POST"], "evidence-review/:id/:id/approve", "evidenceApproved", "evidence"),
  rule(["POST"], "evidence-review/:id/:id/reject", "evidenceRejected", "evidence"),
  rule(["POST"], "payment-orders/:id/approve", "paymentOrderApproved", "paymentOrder"),
  rule(["POST"], "camporees/:id/payment-orders", "camporeePaymentOrderCreated", "paymentOrder"),
  rule(["POST"], "insurance/payment-orders", "insurancePaymentOrderCreated", "paymentOrder"),
  // Routes with more literal segments go first so a `:param` never takes a literal word.
  rule(["POST"], ["certifications/users/:id/certification-enrollments/:id/requirements/:id/evidences/presign", "certifications/users/:id/certification-enrollments/:id/closeout-evidence/presign"], "certificationEvidencePrepared", "certification"),
  rule(["POST"], ["certifications/users/:id/certification-enrollments/:id/requirements/:id/evidences/confirm", "certifications/users/:id/certification-enrollments/:id/closeout-evidence/confirm"], "certificationEvidenceUploaded", "certification"),
  rule(["PATCH", "PUT"], "certifications/users/:id/certification-enrollments/:id/requirements/:id/draft", "certificationDraftSaved", "certification"),
  rule(["POST"], "certifications/users/:id/certification-enrollments/:id/requirements/:id/submit", "certificationRequirementSubmitted", "certification"),
  rule(["POST"], ["admin/users/:id/linked-devices/:id/revoke", "guardianships/me/dependents/:id/devices/:id/revoke"], "linkedDeviceRevoked", "user"),
  rule(["POST"], ["admin/users/:id/supervised-login/disable", "guardianships/me/dependents/:id/supervised-login/disable"], "supervisedLoginDisabled", "user"),
  rule(["POST"], "guardianships/me/dependents/:id/supervised-login/reactivate", "supervisedLoginReactivated", "guardianship"),
  rule(["POST"], "guardianships/me/dependents/:id/supervised-login/password", "supervisedPasswordReset", "guardianship"),
  rule(["POST"], ["users/:id/honors/:id/requirements/:id/evidence/upload", "users/:id/honors/:id/requirements/:id/evidence/link"], "honorEvidenceAdded", "honor"),
  rule(["PATCH", "PUT"], "admin/honors/:id/requirements/reorder", "honorRequirementsReordered", "catalog"),
  rule(["PATCH", "PUT"], "admin/honors/requirements/batch-review", "honorRequirementsReviewed", "catalog"),
  rule(["POST"], "admin/catalogs/cache/invalidate", "catalogCacheRefreshed", "catalog"),
  rule(["POST"], ["admin/certifications/:id/versions", "admin/certifications/:id/versions/:id/clone"], "certificationVersionCreated", "certification"),
  rule(["PATCH", "PUT"], ["admin/certifications/:id/versions/:id", "admin/certifications/:id/versions/:id/tree", "admin/certifications/:id/versions/:id/eligibility-rules"], "certificationVersionUpdated", "certification"),
  rule(["POST"], "admin/certifications/:id/versions/:id/publish", "certificationVersionPublished", "certification"),
  rule(["DELETE"], "admin/certifications/:id/versions/:id/publish", "certificationVersionRetired", "certification", { softDelete: true }),
  rule(["POST"], "certifications/users/:id/certifications/enroll", "certificationEnrolled", "certification"),
  rule(["POST"], "certifications/users/:id/certifications/:id/withdraw", "certificationWithdrawn", "certification"),
  rule(["DELETE"], "certifications/users/:id/certification-enrollments/:id/evidences/:id", "certificationEvidenceRemoved", "certification"),
  rule(["POST"], "certifications/users/:id/certification-enrollments/:id/submit-final", "certificationFinalSubmitted", "certification"),
  rule(["POST"], "certifications/reviews/requirements/:id/approve", "certificationRequirementApproved", "certification"),
  rule(["POST"], "certifications/reviews/requirements/:id/request-changes", "certificationRequirementReturned", "certification"),
  rule(["POST"], "certifications/reviews/final/:id/approve-closeout-evidence", "certificationCloseoutApproved", "certification"),
  rule(["POST"], "certifications/reviews/final/:id/request-changes", "certificationReturned", "certification"),
  rule(["POST"], "certifications/reviews/final/:id/certify", "certificationGranted", "certification"),
  rule(["POST"], "admin/analytics/jobs/:queue/:id/retry", "jobRetried", "report"),
  rule(["PATCH", "PUT"], "admin/support/reports/:id/status", "supportReportStatusChanged", "request"),
  rule(["POST"], "admin/notifications/sends/all", "notificationSentToAll", "notification"),
  rule(["POST"], "admin/notifications/sends/territory", "notificationSentToTerritory", "notification"),
  rule(["POST"], "admin/notifications/sends/user", "notificationSentToPerson", "notification"),
  rule(["POST"], "admin/coordination/local-fields/:id/assignments", "coordinationAssignmentCreated", "user"),
  rule(["POST"], "admin/coordination/assignments/:id/end", "coordinationAssignmentEnded", "user"),
  rule(["POST"], "admin/coordination/assignments/:id/replace", "coordinatorReplaced", "user"),
  rule(["POST"], "admin/coordination/local-fields/:id/backfill", "coordinationAssignmentsMigrated", "user"),
  rule(["POST"], "admin/coordination/local-fields/:id/zones", "zoneCreated", "catalog"),
  rule(["PUT"], "admin/coordination/zones/:id/districts", "zoneDistrictsReplaced", "catalog"),
  rule(["POST"], "admin/coordination/zones/:id/districts/:id", "zoneDistrictAdded", "catalog"),
  rule(["DELETE"], "admin/coordination/zones/:id/districts/:id", "zoneDistrictRemoved", "catalog"),
  rule(["POST"], "guardianships/me/dependents/:id/supervised-login", "supervisedLoginEnabled", "guardianship"),
  rule(["POST"], ["guardianships/me/released/:id/adult-claim-code", "club-sections/:id/dependents/:id/adult-claim-codes"], "adultClaimCodeIssued", "guardianship"),
  rule(["POST"], "users/me/release/email", "releaseEmailSet", "user"),
  rule(["POST"], "users/:id/post-registration/membership-request/cancel", "membershipRequestCancelled", "user"),
  rule(["POST"], ["users/:id/post-registration/step-3/consent-evidence", "club-sections/:id/membership-requests/:id/consent-evidence"], "consentEvidenceUploaded", "user"),
  rule(["POST"], "users/:id/post-registration/step-3/guardian-only", "guardianOnlyRegistrationCompleted", "user"),
  rule(["DELETE"], "users/:id/honors/:id/requirements/:id/evidence/:id", "honorEvidenceRemoved", "honor"),
  rule(["PATCH", "PUT"], "users/:id/honors/:id/requirements/:id/progress", "honorRequirementProgressed", "honor"),
  rule(["DELETE"], "users/:id/classes/:id/sections/:id/files/:id", "classSectionFileRemoved", "class"),
  rule(["POST"], "admin/classes/enrollments/expire-overdue", "overdueEnrollmentsExpired", "class"),
  rule(["POST"], "admin/investiture/legacy-locks/release", "legacyLocksReleased", "investitureRequest"),
  rule(["POST"], "users/me/service-credentials/:id/confirm", "serviceCredentialSubmitted", "request"),
  rule(["POST"], "clubs/:id/sections/:id/member-of-month/evaluate", "memberOfMonthCalculated", "clubSection"),
  rule(["POST"], ["clubs/:id/units/:id/weekly-records", "clubs/:id/units/:id/weekly-records/bulk"], "unitPointsRecorded", "club"),
  rule(["PATCH", "PUT"], ["camporees/:id/clubs/:id/approve", "camporees/union/:id/clubs/:id/approve"], "camporeeClubApproved", "camporee"),
  rule(["PATCH", "PUT"], ["camporees/:id/clubs/:id/reject", "camporees/union/:id/clubs/:id/reject"], "camporeeClubRejected", "camporee"),
  rule(["PATCH", "PUT"], ["camporees/:id/members/:id/approve", "camporees/union/:id/members/:id/approve"], "camporeeMemberApproved", "camporee"),
  rule(["PATCH", "PUT"], ["camporees/:id/members/:id/reject", "camporees/union/:id/members/:id/reject"], "camporeeMemberRejected", "camporee"),
  rule(["POST"], ["camporees/:id/members/:id/payments", "camporees/union/:id/members/:id/payments"], "camporeePaymentRecorded", "camporee"),
  rule(["POST"], "admin/classes/:id/honors", "classHonorCreated", "catalog"),
  rule(["PATCH", "PUT"], "admin/classes/:id/honors/:id", "classHonorUpdated", "catalog"),
  rule(["DELETE"], "admin/classes/:id/honors/:id", "classHonorDeactivated", "catalog", { softDelete: true }),
  rule(["POST"], "admin/classes/:id/prerequisites", "classPrerequisiteCreated", "catalog"),
  rule(["DELETE"], "admin/classes/:id/prerequisites/:id", "classPrerequisiteDeactivated", "catalog", { softDelete: true }),
  rule(["POST"], "admin/honors-catalog/assets", "honorAssetUploaded", "catalog"),
  rule(["POST"], "admin/honors/:id/requirements", "honorRequirementCreated", "catalog"),
  rule(["PATCH", "PUT"], "admin/honors/requirements/:id", "honorRequirementUpdated", "catalog"),
  rule(["DELETE"], "admin/honors/requirements/:id", "honorRequirementDeactivated", "catalog", { softDelete: true }),
  rule(["POST"], "admin/master-honors/:id/recalculate", "masterHonorRecalculated", "catalog"),
  rule(["DELETE"], "certifications/users/:id/certifications/:id", "certificationWithdrawn", "certification"),
  rule(["POST"], "certificate-bulk-imports/:id/files/presign", "certificateFilePrepared", "certificateBatch"),
  rule(["POST"], "certificate-bulk-imports/:id/files/:id/confirm", "certificateFileUploaded", "certificateBatch"),
  rule(["POST"], "clubs/:id/activity-series/preview", "activitySeriesPreviewed", "activity"),
  rule(["POST"], "admin/annual-reports/:id/regenerate", "annualReportRegenerated", "report"),
  rule(["POST"], "admin/quarterly-reports/:id/regenerate", "quarterlyReportRegenerated", "report"),
  rule(["POST"], "reports/periodic/generate-missing", "missingReportsGenerated", "report"),
  rule(["POST"], "monthly-reports/sections/:id/:year/:month/deliver", "monthlyReportDeliveredLate", "report"),
  rule(["POST"], "admin/cron-jobs/:jobName/run", "jobRunManually", "report"),
  rule(["POST"], "admin/cron-alerts/:id/resolve", "systemAlertResolved", "report"),
  rule(["PATCH", "PUT"], "admin/notifications/categories", "notificationCategoryUpdated", "notification"),
  rule(["PATCH", "PUT"], "users/me/notification-preferences", "notificationPreferencesUpdated", "notification"),
  rule(["POST"], ["fcm-tokens", "users/me/fcm-tokens"], "pushDeviceRegistered", "notification"),
  rule(["DELETE"], ["fcm-tokens/:id", "fcm-tokens/by-token", "users/me/fcm-tokens/:id"], "pushDeviceRemoved", "notification"),
  rule(["PATCH", "PUT"], "admin/coordination/assignments/:id", "coordinationAssignmentUpdated", "user"),
  rule(["PATCH", "PUT"], "admin/coordination/zones/:id", "zoneUpdated", "catalog"),
  rule(["POST"], "admin/users/:id/invitation", "invitationResent", "user"),
  rule(["POST"], "admin/users/:id/password", "userPasswordSet", "user"),
  rule(["DELETE"], "admin/users/:id/sessions", "userSessionsRevoked", "user"),
  rule(["DELETE"], "admin/users/:id/sessions/:id", "userSessionRevoked", "user"),
  rule(["POST"], "club-sections/:id/dependents/:id/claim-codes", "dependentClaimCodeIssued", "guardianship"),
  rule(["POST"], "users/me/guardian-link-codes", "teenLinkCodeIssued", "guardianship"),
  rule(["POST"], "auth/adult-claim/redeem", "adultClaimRedeemed", "user"),
  rule(["POST"], "auth/device/pair", "devicePaired", "session"),
  rule(["POST"], "auth/invitation/accept", "invitationAccepted", "user"),
  rule(["DELETE"], "auth/mfa/disable", "mfaDisabled", "user"),
  rule(["POST"], "auth/mfa/enroll", "mfaEnrollmentStarted", "user"),
  rule(["POST"], "auth/mfa/verify", "mfaVerified", "session"),
  rule(["POST"], "auth/oauth/:provider/token", "socialSignIn", "session", { action: "LOGIN" }),
  rule(["POST"], "auth/password/reset-request", "passwordResetRequested", "user"),
  rule(["POST"], "auth/password/reset", "passwordReset", "user"),
  rule(["POST"], "auth/verify-email/send", "emailVerificationSent", "user"),
  rule(["POST"], "auth/verify-email/confirm", "emailVerified", "user"),
  rule(["POST"], "admin/users/bulk", "usersBulkCreated", "user"),
  rule(["POST"], "users/me/data-export", "dataExportRequested", "user"),
  rule(["POST"], "users/:id/membership/annual-enroll", "annualEnrollmentDone", "user"),
  rule(["POST"], "club-sections/:id/membership-requests/:id/return-consent", "consentReturned", "clubSection"),
  rule(["POST"], "club-sections/:id/membership-requests/:id/verify-consent", "consentVerified", "clubSection"),
  rule(["POST"], ["admin/investiture/config", "enrollments/:id/investiture", "enrollments/:id/submit-for-validation", "enrollments/:id/validate", "investiture/enrollments/:id/club-approve", "investiture/enrollments/:id/coordinator-approve", "investiture/enrollments/:id/field-approve", "investiture/enrollments/:id/invest", "investiture/enrollments/:id/reject", "investiture/enrollments/:id/submit", "investiture/enrollments/bulk-approve", "investiture/enrollments/bulk-reject"], "legacyInvestitureAttempted", "investitureRequest"),
  rule(["PATCH", "DELETE"], "admin/investiture/config/:id", "legacyInvestitureAttempted", "investitureRequest"),
  rule(["POST"], "users/me/service-credentials", "serviceCredentialCreated", "request"),
  rule(["DELETE"], "users/me/service-credentials/:id", "serviceCredentialWithdrawn", "request"),
  rule(["POST"], "service-credentials/review/:id/approve", "serviceCredentialApproved", "request"),
  rule(["POST"], "service-credentials/review/:id/reject", "serviceCredentialRejected", "request"),
  rule(["PATCH", "PUT"], "annual-folders/evidences/:id/reviewer-note", "evidenceReviewerNoteSaved", "evidence"),
  rule(["POST"], ["annual-folders/rankings/recalculate", "member-rankings/recalculate"], "annualProgressRecalculated", "report"),
  rule(["POST"], "clubs/:id/sections/:id/class-counselor-assignments", "counselorAssigned", "clubSection"),
  rule(["POST"], "clubs/:id/sections/:id/director-assignment", "directorAssigned", "clubSection"),
  rule(["POST"], "clubs/:id/sections/:id/director-designation", "directorDesignated", "clubSection"),
  rule(["PATCH", "PUT"], "clubs/:id/sections/:id/director-designation", "directorDesignationChanged", "clubSection"),
  rule(["DELETE"], "clubs/:id/sections/:id/director-designation", "directorDesignationCancelled", "clubSection"),
  rule(["POST"], "clubs/:id/sections/:id/director-succession", "directorSucceeded", "clubSection"),
  rule(["POST"], "clubs/:id/sections/:id/enrollments", "clubEnrollmentCreated", "enrollment"),
  rule(["PATCH", "PUT"], "clubs/:id/sections/:id/enrollments/:id", "clubEnrollmentUpdated", "enrollment"),
  rule(["POST"], "clubs/:id/units/:id/members", "unitMemberAdded", "club"),
  rule(["DELETE"], "clubs/:id/units/:id/members/:id", "unitMemberRemoved", "club"),
  rule(["PATCH", "PUT"], "clubs/:id/units/:id/weekly-records/:id", "unitPointsUpdated", "club"),
  rule(["POST"], ["camporees/:id/club-registration/close", "union-camporees/:id/club-registration/close"], "camporeeRegistrationClosed", "camporee"),
  rule(["POST"], ["camporees/:id/club-registration/reopen", "union-camporees/:id/club-registration/reopen"], "camporeeRegistrationReopened", "camporee"),
  rule(["POST"], ["camporees/:id/clubs", "camporees/union/:id/clubs"], "camporeeClubEnrolled", "camporee"),
  rule(["DELETE"], ["camporees/:id/clubs/:id", "camporees/union/:id/clubs/:id"], "camporeeClubCancelled", "camporee"),
  rule(["POST"], ["camporees/union/:id/register", "camporees/:id/participants"], "camporeeMemberRegistered", "camporee"),
  rule(["DELETE"], ["camporees/:id/members/:id", "camporees/union/:id/members/:id"], "camporeeMemberRemoved", "camporee"),
  rule(["PATCH", "PUT"], "camporees/payments/:id/approve", "camporeePaymentApproved", "camporee"),
  rule(["PATCH", "PUT"], "camporees/payments/:id/reject", "camporeePaymentRejected", "camporee"),
  rule(["POST"], "camporees/:id/payments/:id/voucher", "camporeeVoucherUploaded", "camporee"),
  rule(["DELETE"], "camporees/:id/payments/:id/voucher", "camporeeVoucherRemoved", "camporee"),
  rule(["POST"], ["local-camporees/:id/events", "union-camporees/:id/events", "local-camporees/:id/events/from-template/:id", "union-camporees/:id/events/from-template/:id"], "camporeeEventCreated", "camporee"),
  rule(["POST"], "insurance/reassignments/:id/approve", "insuranceReassignmentApproved", "request"),
  rule(["POST"], "insurance/reassignments/:id/reject", "insuranceReassignmentRejected", "request"),
  rule(["POST"], "inventory/clubs/:id/inventory", "clubInventoryCreated", "club"),
  rule(["POST"], "inventory/inventory/:id/evidences", "clubInventoryEvidenceUploaded", "club"),
  rule(["POST"], "materials/inventory/:id/stock", "materialStockAdjusted", "catalog"),
  rule(["PATCH", "PUT"], "materials/inventory/:id/variants/:id", "materialStockAdjusted", "catalog"),
  rule(["POST"], "materials/orders/:folio/approve", "materialOrderApproved", "request"),
  rule(["POST"], "materials/orders/:folio/cancel", "materialOrderCancelled", "request"),
  rule(["POST"], "materials/orders/:folio/deliver", "materialOrderDelivered", "request"),
  rule(["PATCH", "PUT"], ["materials/orders/:folio/lines", "materials/orders/:folio/lines/:id"], "materialOrderLinesUpdated", "request"),
  rule(["POST"], "materials/orders/:folio/refund-done", "materialRefundDone", "request"),
  rule(["POST"], "materials/receipts/:folio/approve", "materialReceiptApproved", "request"),
  rule(["POST"], "materials/receipts/:folio/reject", "materialReceiptRejected", "request"),
  rule(["POST"], "admin/activity-types", "activityTypeCreated", "catalog"),
  rule(["PATCH", "PUT"], "admin/activity-types/:id", "activityTypeUpdated", "catalog"),
  rule(["DELETE"], "admin/activity-types/:id", "activityTypeDeactivated", "catalog", { softDelete: true }),
  rule(["POST"], "admin/allergies", "allergyCreated", "catalog"),
  rule(["PATCH", "PUT"], "admin/allergies/:id", "allergyUpdated", "catalog"),
  rule(["DELETE"], "admin/allergies/:id", "allergyDeactivated", "catalog", { softDelete: true }),
  rule(["POST"], "admin/camporee-event-types", "camporeeEventTypeCreated", "catalog"),
  rule(["PATCH", "PUT"], "admin/camporee-event-types/:id", "camporeeEventTypeUpdated", "catalog"),
  rule(["DELETE"], "admin/camporee-event-types/:id", "camporeeEventTypeDeactivated", "catalog", { softDelete: true }),
  rule(["POST"], "admin/churches", "churchCreated", "catalog"),
  rule(["PATCH", "PUT"], "admin/churches/:id", "churchUpdated", "catalog"),
  rule(["DELETE"], "admin/churches/:id", "churchDeactivated", "catalog", { softDelete: true }),
  rule(["POST"], "admin/class-modules", "classModuleCreated", "catalog"),
  rule(["PATCH", "PUT"], "admin/class-modules/:id", "classModuleUpdated", "catalog"),
  rule(["DELETE"], "admin/class-modules/:id", "classModuleDeactivated", "catalog", { softDelete: true }),
  rule(["POST"], "admin/class-sections", "classSectionCatalogCreated", "catalog"),
  rule(["PATCH", "PUT"], "admin/class-sections/:id", "classSectionCatalogUpdated", "catalog"),
  rule(["DELETE"], "admin/class-sections/:id", "classSectionCatalogDeactivated", "catalog", { softDelete: true }),
  rule(["POST"], "admin/classes", "classCatalogCreated", "catalog"),
  rule(["PATCH", "PUT"], "admin/classes/:id", "classCatalogUpdated", "catalog"),
  rule(["DELETE"], "admin/classes/:id", "classCatalogDeactivated", "catalog", { softDelete: true }),
  rule(["POST"], "admin/club-ideals", "clubIdealCreated", "catalog"),
  rule(["PATCH", "PUT"], "admin/club-ideals/:id", "clubIdealUpdated", "catalog"),
  rule(["DELETE"], "admin/club-ideals/:id", "clubIdealDeactivated", "catalog", { softDelete: true }),
  rule(["POST"], "admin/club-types", "clubTypeCreated", "catalog"),
  rule(["PATCH", "PUT"], "admin/club-types/:id", "clubTypeUpdated", "catalog"),
  rule(["DELETE"], "admin/club-types/:id", "clubTypeDeactivated", "catalog", { softDelete: true }),
  rule(["POST"], "admin/countries", "countryCreated", "catalog"),
  rule(["PATCH", "PUT"], "admin/countries/:id", "countryUpdated", "catalog"),
  rule(["DELETE"], "admin/countries/:id", "countryDeactivated", "catalog", { softDelete: true }),
  rule(["POST"], "admin/diseases", "diseaseCreated", "catalog"),
  rule(["PATCH", "PUT"], "admin/diseases/:id", "diseaseUpdated", "catalog"),
  rule(["DELETE"], "admin/diseases/:id", "diseaseDeactivated", "catalog", { softDelete: true }),
  rule(["POST"], "admin/districts", "districtCreated", "catalog"),
  rule(["PATCH", "PUT"], "admin/districts/:id", "districtUpdated", "catalog"),
  rule(["DELETE"], "admin/districts/:id", "districtDeactivated", "catalog", { softDelete: true }),
  rule(["POST"], "admin/divisions", "divisionCreated", "catalog"),
  rule(["PATCH", "PUT"], "admin/divisions/:id", "divisionUpdated", "catalog"),
  rule(["DELETE"], "admin/divisions/:id", "divisionDeactivated", "catalog", { softDelete: true }),
  rule(["POST"], "admin/ecclesiastical-years", "ecclesiasticalYearCreated", "catalog"),
  rule(["PATCH", "PUT"], "admin/ecclesiastical-years/:id", "ecclesiasticalYearUpdated", "catalog"),
  rule(["DELETE"], "admin/ecclesiastical-years/:id", "ecclesiasticalYearDeactivated", "catalog", { softDelete: true }),
  rule(["POST"], "admin/finance-categories", "financeCategoryCreated", "catalog"),
  rule(["PATCH", "PUT"], "admin/finance-categories/:id", "financeCategoryUpdated", "catalog"),
  rule(["DELETE"], "admin/finance-categories/:id", "financeCategoryDeactivated", "catalog", { softDelete: true }),
  rule(["POST"], "admin/honor-categories", "honorCategoryCreated", "catalog"),
  rule(["PATCH", "PUT"], "admin/honor-categories/:id", "honorCategoryUpdated", "catalog"),
  rule(["DELETE"], "admin/honor-categories/:id", "honorCategoryDeactivated", "catalog", { softDelete: true }),
  rule(["POST"], "admin/honors-catalog", "honorCatalogCreated", "catalog"),
  rule(["PATCH", "PUT"], "admin/honors-catalog/:id", "honorCatalogUpdated", "catalog"),
  rule(["DELETE"], "admin/honors-catalog/:id", "honorCatalogDeactivated", "catalog", { softDelete: true }),
  rule(["POST"], "admin/inventory-categories", "inventoryCategoryCreated", "catalog"),
  rule(["PATCH", "PUT"], "admin/inventory-categories/:id", "inventoryCategoryUpdated", "catalog"),
  rule(["DELETE"], "admin/inventory-categories/:id", "inventoryCategoryDeactivated", "catalog", { softDelete: true }),
  rule(["POST"], "admin/local-fields", "localFieldCreated", "catalog"),
  rule(["PATCH", "PUT"], "admin/local-fields/:id", "localFieldUpdated", "catalog"),
  rule(["DELETE"], "admin/local-fields/:id", "localFieldDeactivated", "catalog", { softDelete: true }),
  rule(["POST"], "admin/master-honors", "masterHonorCreated", "catalog"),
  rule(["PATCH", "PUT"], "admin/master-honors/:id", "masterHonorUpdated", "catalog"),
  rule(["DELETE"], "admin/master-honors/:id", "masterHonorDeactivated", "catalog", { softDelete: true }),
  rule(["POST"], "admin/medicines", "medicineCreated", "catalog"),
  rule(["PATCH", "PUT"], "admin/medicines/:id", "medicineUpdated", "catalog"),
  rule(["DELETE"], "admin/medicines/:id", "medicineDeactivated", "catalog", { softDelete: true }),
  rule(["POST"], "admin/relationship-types", "relationshipTypeCreated", "catalog"),
  rule(["PATCH", "PUT"], "admin/relationship-types/:id", "relationshipTypeUpdated", "catalog"),
  rule(["DELETE"], "admin/relationship-types/:id", "relationshipTypeDeactivated", "catalog", { softDelete: true }),
  rule(["POST"], "admin/unions", "unionCreated", "catalog"),
  rule(["PATCH", "PUT"], "admin/unions/:id", "unionUpdated", "catalog"),
  rule(["DELETE"], "admin/unions/:id", "unionDeactivated", "catalog", { softDelete: true }),
  rule(["PATCH", "PUT"], "admin/role-requirements/:id", "roleRequirementUpdated", "catalog"),
  rule(["POST"], "admin/certifications", "certificationCreated", "certification"),
  rule(["DELETE"], "certificate-bulk-imports/:id/files/:id", "certificateFileRemoved", "certificateBatch"),
  rule(["POST"], "activities/:id/attendance", "activityAttendanceSaved", "activity"),
  rule(["POST"], "activities/:id/image", "activityImageUploaded", "activity"),
  rule(["POST"], "clubs/:id/activity-series", "activitySeriesCreated", "activity"),
  rule(["POST"], "activity-series/:id/extend", "activitySeriesExtended", "activity"),
  rule(["POST"], "activity-series/:id/cancel-future", "activitySeriesCancelled", "activity"),
  rule(["POST"], "support/reports", "supportReportSent", "request"),
  rule(["POST"], "notifications/club/:instanceType/:id", "notificationSentToClub", "notification"),
  rule(["PATCH", "PUT"], "notifications/read-all", "notificationsAllRead", "notification"),
  rule(["PUT"], "notifications/preferences/:category", "notificationPreferencesUpdated", "notification"),
  rule(["POST"], "club-sections/:id/dependents", "dependentRegisteredByDirector", "guardianship"),
  rule(["DELETE"], "auth/oauth/:provider", "socialAccountDisconnected", "user"),
  rule(["POST"], "auth/update-password", "passwordChanged", "user"),
  rule(["DELETE"], "auth/sessions", "allSessionsClosed", "session"),
  rule(["DELETE"], "auth/sessions/:id", "sessionClosed", "session"),
  rule(["PUT"], "users/:id/allergies", "allergiesUpdated", "user"),
  rule(["PUT"], "users/:id/diseases", "diseasesUpdated", "user"),
  rule(["DELETE"], "users/:id/diseases/:id", "diseaseRemoved", "user"),
  rule(["PUT"], "users/:id/medicines", "medicinesUpdated", "user"),
  rule(["DELETE"], "users/:id/medicines/:id", "medicineRemoved", "user"),
  rule(["PATCH", "PUT"], "users/:id/emergency-contacts/:id", "emergencyContactUpdated", "user"),
  rule(["DELETE"], "users/:id/profile-picture", "profilePictureRemoved", "user"),
  rule(["DELETE"], "users/:id/honors/:id", "userHonorAbandoned", "honor"),
  rule(["POST"], "districts/:id/investiture-pastors", "investiturePastorAssigned", "user"),
  rule(["DELETE"], "districts/:id/investiture-pastors/:id", "investiturePastorRemoved", "user"),
  rule(["PATCH", "PUT"], "local-fields/:id/investiture-windows/:id", "investitureWindowUpdated", "catalog"),
  rule(["POST"], "validation/:entityType/:id/review", "validationReviewed", "validation"),
  rule(["POST"], "evidence-review/bulk-approve", "evidenceBulkApproved", "evidence"),
  rule(["POST"], "evidence-review/bulk-reject", "evidenceBulkRejected", "evidence"),
  rule(["POST"], ["annual-folders/enrollments/:id", "club-sections/:id/annual-folder"], "folderCreated", "folder"),
  rule(["PATCH", "PUT"], "annual-folders/evidences/:id", "evidenceUpdated", "evidence"),
  rule(["DELETE"], "annual-folders/evidences/:id", "evidenceDeleted", "evidence"),
  rule(["POST"], "clubs/:id/reactivate", "clubReactivated", "club"),
  rule(["POST"], "clubs/:id/sections", "clubSectionCreated", "clubSection"),
  rule(["PATCH", "PUT"], "clubs/:id/sections/:id", "clubSectionUpdated", "clubSection"),
  rule(["POST"], "club-enrollments/:id/approve", "clubEnrollmentApproved", "enrollment"),
  rule(["POST"], "club-enrollments/:id/reject", "clubEnrollmentRejected", "enrollment"),
  rule(["POST"], "club-sections/:id/annual-continuations", "annualContinuationRecorded", "clubSection"),
  rule(["POST"], "clubs/:id/units", "unitCreated", "club"),
  rule(["PATCH", "PUT"], "clubs/:id/units/:id", "unitUpdated", "club"),
  rule(["DELETE"], "clubs/:id/units/:id", "unitDeactivated", "club", { softDelete: true }),
  rule(["POST"], ["divisions/scoring-categories", "unions/:id/scoring-categories", "local-fields/:id/scoring-categories"], "scoringCategoryCreated", "scoringCategory"),
  rule(["PATCH", "PUT"], ["divisions/scoring-categories/:id", "unions/:id/scoring-categories/:id", "local-fields/:id/scoring-categories/:id"], "scoringCategoryUpdated", "scoringCategory"),
  rule(["DELETE"], "divisions/scoring-categories/:id", "scoringCategoryDeactivated", "scoringCategory", { softDelete: true }),
  rule(["POST"], "camporees/union", "camporeeUnionCreated", "camporee"),
  rule(["PATCH", "PUT"], "camporees/union/:id", "camporeeUnionUpdated", "camporee"),
  rule(["DELETE"], ["camporees/:id", "camporees/union/:id"], "camporeeDeactivated", "camporee", { softDelete: true }),
  rule(["POST"], "camporees/:id/section-registration", "camporeeSectionRegistered", "camporee"),
  rule(["PATCH", "PUT"], "camporees/payments/:id", "camporeePaymentUpdated", "camporee"),
  rule(["PATCH", "PUT"], "camporee-events/:id/reorder", "camporeeEventReordered", "camporee"),
  rule(["POST"], "camporee-events/:id/attachments", "camporeeAttachmentUploaded", "camporee"),
  rule(["DELETE"], "camporee-events/:id/attachments/:id", "camporeeAttachmentRemoved", "camporee"),
  rule(["PUT"], "camporee-events/:id/rubrics", "camporeeRubricsSaved", "camporee"),
  rule(["PUT"], "camporee-events/:id/schedule-blocks", "camporeeScheduleSaved", "camporee"),
  rule(["PUT"], "camporee-events/:id/staff-assignments", "camporeeEventStaffSaved", "camporee"),
  rule(["POST"], ["local-camporees/:id/judges", "union-camporees/:id/judges"], "camporeeJudgeAdded", "camporee"),
  rule(["POST"], "camporee-events/:id/judge-assignments", "camporeeJudgeAssigned", "camporee"),
  rule(["POST"], ["local-camporees/:id/staff", "union-camporees/:id/staff"], "camporeeStaffAdded", "camporee"),
  rule(["POST"], ["camporee-venues", "local-camporees/:id/venues", "union-camporees/:id/venues"], "camporeeVenueCreated", "camporee"),
  rule(["POST"], ["camporee-order-products", "camporees/:id/supply-products", "union-camporees/:id/supply-products"], "camporeeProductCreated", "camporee"),
  rule(["PATCH", "PUT"], ["camporee-order-products/:id", "camporees/:id/supply-products/:id", "union-camporees/:id/supply-products/:id"], "camporeeProductUpdated", "camporee"),
  rule(["POST"], "camporee-order-products/:id/options", "camporeeProductOptionAdded", "camporee"),
  rule(["PUT"], ["camporees/:id/order-offerings", "union-camporees/:id/order-offerings"], "camporeeOfferingsSaved", "camporee"),
  rule(["PATCH", "PUT"], ["camporees/:id/orders-settings", "union-camporees/:id/orders-settings"], "camporeeOrderSettingsUpdated", "camporee"),
  rule(["PATCH", "PUT"], ["camporees/:id/supply-settings", "union-camporees/:id/supply-settings"], "camporeeSupplySettingsUpdated", "camporee"),
  rule(["POST"], ["camporees/:id/supply-slots", "union-camporees/:id/supply-slots"], "camporeeSupplySlotCreated", "camporee"),
  rule(["PATCH", "PUT"], ["camporees/:id/supply-slots/:id", "union-camporees/:id/supply-slots/:id"], "camporeeSupplySlotUpdated", "camporee"),
  rule(["POST"], "payment-orders/config", "paymentOrderConfigSaved", "paymentOrder"),
  rule(["POST"], "payment-orders/:id/proof", "paymentOrderProofUploaded", "paymentOrder"),
  rule(["POST"], "payment-orders/:id/reject", "paymentOrderRejected", "paymentOrder"),
  rule(["POST"], "payment-orders/:id/cancel", "paymentOrderCancelled", "paymentOrder"),
  rule(["POST"], "union-camporees/:id/payment-orders", "camporeeUnionPaymentOrderCreated", "paymentOrder"),
  rule(["POST"], "finances/:id/evidences", "financeEvidenceUploaded", "finance"),
  rule(["POST"], "users/:id/insurance", "insuranceCreated", "user"),
  rule(["PUT"], "insurance/annual-config", "insuranceAnnualConfigSaved", "catalog"),
  rule(["POST"], "insurance/cycles", "insuranceCycleCreated", "catalog"),
  rule(["PATCH", "PUT"], "insurance/cycles/:id", "insuranceCycleUpdated", "catalog"),
  rule(["POST"], "insurance/products", "insuranceProductCreated", "catalog"),
  rule(["PATCH", "PUT"], "insurance/products/:id", "insuranceProductUpdated", "catalog"),
  rule(["POST"], "insurance/reassignments", "insuranceReassignmentRequested", "request"),
  rule(["PATCH", "PUT"], "inventory/inventory/:id", "clubInventoryUpdated", "club"),
  rule(["DELETE"], "inventory/inventory/:id", "clubInventoryDeactivated", "club", { softDelete: true }),
  rule(["POST"], "materials/categories", "materialCategoryCreated", "catalog"),
  rule(["PATCH", "PUT"], "materials/categories/:id", "materialCategoryUpdated", "catalog"),
  rule(["DELETE"], "materials/categories/:id", "materialCategoryDeactivated", "catalog", { softDelete: true }),
  rule(["POST"], "materials/inventory", "materialItemCreated", "catalog"),
  rule(["PATCH", "PUT"], "materials/inventory/:id", "materialItemUpdated", "catalog"),
  rule(["DELETE"], "materials/inventory/:id", "materialItemDeactivated", "catalog", { softDelete: true }),
  rule(["PATCH", "PUT"], ["materials/config", "materials/config/:id"], "materialConfigUpdated", "catalog"),
  rule(["POST"], "materials/orders", "materialOrderCreated", "request"),
  rule(["POST"], "materials/receipts/:folio", "materialReceiptUploaded", "request"),
  rule(["POST"], ["resources", "resources/from-uploaded"], "resourceCreated", "catalog"),
  rule(["POST"], "resources/:id/restore", "resourceRestored", "catalog"),
  rule(["POST"], "resources/upload-url", "resourceUploadPrepared", "catalog"),
  rule(["POST"], "qr/scan", "qrScanned", "session"),
  rule(["POST"], "qr/validate", "qrValidated", "session"),
  rule(["PATCH", "PUT"], "system-config/:key", "systemSettingUpdated", "catalog"),
  rule(["PATCH", "PUT"], "investiture-pastor-quota", "investiturePastorQuotaUpdated", "catalog"),
  rule(["POST"], ["annual-ranking-configs", "ranking-weights", "member-ranking-weights"], "annualProgressConfigCreated", "catalog"),
  rule(["PATCH", "PUT"], ["annual-ranking-configs/:id", "ranking-weights/:id", "member-ranking-weights/:id"], "annualProgressConfigUpdated", "catalog"),
  rule(["DELETE"], "annual-ranking-configs/:id", "annualProgressConfigDeactivated", "catalog", { softDelete: true }),
  rule(["DELETE"], ["ranking-weights/:id", "member-ranking-weights/:id"], "annualProgressConfigDeleted", "catalog"),
  rule(["PATCH", "PUT"], "ranking-tiers/:id", "annualProgressLevelUpdated", "catalog"),
  rule(["POST"], "clubs", "clubCreated", "club"),
  rule(["PATCH", "PUT"], "clubs/:id", "clubUpdated", "club"),
  rule(["DELETE"], "clubs/:id", "clubDeactivated", "club", { softDelete: true }),
  rule(["PATCH", "PUT"], "club-roles/:id", "clubRoleUpdated", "clubSection"),
  rule(["DELETE"], "club-roles/:id", "clubRoleEnded", "clubSection"),
  rule(["PATCH", "PUT"], "class-counselor-assignments/:id", "counselorAssignmentUpdated", "clubSection"),
  rule(["DELETE"], "class-counselor-assignments/:id", "counselorAssignmentRemoved", "clubSection"),
  rule(["POST"], "camporee-event-templates", "camporeeEventTemplateCreated", "camporee"),
  rule(["PATCH", "PUT"], "camporee-event-templates/:id", "camporeeEventTemplateUpdated", "camporee"),
  rule(["DELETE"], "camporee-event-templates/:id", "camporeeEventTemplateDeactivated", "camporee", { softDelete: true }),
  rule(["PATCH", "PUT"], "camporee-events/:id", "camporeeEventUpdated", "camporee"),
  rule(["DELETE"], "camporee-events/:id", "camporeeEventDeactivated", "camporee", { softDelete: true }),
  rule(["PATCH", "PUT"], "camporee-judges/:id", "camporeeJudgeUpdated", "camporee"),
  rule(["DELETE"], "camporee-judges/:id", "camporeeJudgeDeactivated", "camporee", { softDelete: true }),
  rule(["PATCH", "PUT"], "camporee-event-judge-assignments/:id", "camporeeJudgeAssignmentUpdated", "camporee"),
  rule(["DELETE"], "camporee-event-judge-assignments/:id", "camporeeJudgeAssignmentRemoved", "camporee", { softDelete: true }),
  rule(["PATCH", "PUT"], "camporee-staff/:id", "camporeeStaffUpdated", "camporee"),
  rule(["DELETE"], "camporee-staff/:id", "camporeeStaffRemoved", "camporee", { softDelete: true }),
  rule(["PATCH", "PUT"], "camporee-venues/:id", "camporeeVenueUpdated", "camporee"),
  rule(["DELETE"], "camporee-venues/:id", "camporeeVenueDeactivated", "camporee", { softDelete: true }),
  rule(["PATCH", "PUT"], "camporee-order-product-options/:id", "camporeeProductOptionUpdated", "camporee"),
  rule(["PATCH", "PUT"], "insurance/:id", "insuranceUpdated", "user"),
  rule(["POST"], "resource-categories", "resourceCategoryCreated", "catalog"),
  rule(["PATCH", "PUT"], "resource-categories/:id", "resourceCategoryUpdated", "catalog"),
  rule(["DELETE"], "resource-categories/:id", "resourceCategoryDeleted", "catalog"),
  rule(["PATCH", "PUT"], "resources/:id", "resourceUpdated", "catalog"),
  rule(["DELETE"], "resources/:id", "resourceDeactivated", "catalog", { softDelete: true }),
];

const SUMMARY_PATTERN = /^([A-Z]+)\s+(\S+)$/;

/** The interceptor writes `[REDACTED]` in place of any id that looks like a token. */
const REDACTED = "[REDACTED]";

/** Every segment kind that stands for an id: `[REDACTED]`, numbers, UUIDs. */
export function isAuditIdSegment(segment: string): boolean {
  return (
    segment === REDACTED ||
    /^\d+$/.test(segment) ||
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(segment)
  );
}

function routeSegments(path: string): string[] {
  return (path.split("?")[0] ?? "")
    .split("/")
    .filter(Boolean)
    .filter((segment, index) => !(index === 0 && segment === "api") && !/^v\d+$/.test(segment));
}

/** A `:param` takes any segment (a redacted one included); a literal never takes an id. */
function matches(pattern: string, segments: string[]): boolean {
  const expected = pattern.split("/");
  return (
    expected.length === segments.length &&
    expected.every((part, index) => part.startsWith(":") || part === segments[index])
  );
}

export type AuditRequest = { method: string; path: string };

type RouteInput = {
  summary?: string | null;
  request_context?: Record<string, unknown> | null;
};

/**
 * `method`/`path` come from the row's `summary` (`"POST /api/v1/..."`) or, when
 * the summary is not a route, from the detail's `request_context`.
 */
export function parseAuditRequest(input: RouteInput): AuditRequest | null {
  const parsed = input.summary ? SUMMARY_PATTERN.exec(input.summary.trim()) : null;
  if (parsed?.[1] && parsed[2]) return { method: parsed[1], path: parsed[2] };
  if (input.request_context) {
    const { method, path } = input.request_context;
    if (typeof method === "string" && typeof path === "string" && method && path) {
      return { method: method.toUpperCase(), path };
    }
  }
  return null;
}

/** «POST /evidence-review/honor/37/approve»: the request without the `/api/v1` prefix. */
export function auditRawRoute(request: AuditRequest): string {
  return `${request.method} /${routeSegments(request.path).join("/")}`;
}

export type AuditGenericVerb = "create" | "update" | "delete" | "action" | "approve" | "reject";

const ACTION_WORDS: ReadonlySet<string> = new Set([
  "submit", "review", "revoke", "cancel", "confirm", "verify", "generate", "regenerate",
  "finalize", "complete", "redeem", "close", "reopen", "resubmit", "deliver", "evaluate",
  "enroll", "register", "copy", "read", "resolve", "send", "publish", "reactivate",
  "activate", "deactivate", "mark-paid", "process-ocr", "bulk-approve", "bulk-reject",
]);

/** What a route with no rule did, by method and last word: «create», «approve»... */
export function genericAuditVerb(request: AuditRequest): AuditGenericVerb {
  const segments = routeSegments(request.path);
  const last = segments[segments.length - 1] ?? "";
  const isWord = last !== "" && !isAuditIdSegment(last);
  switch (request.method) {
    case "POST":
      if (isWord && /(^|-)approve$/.test(last)) return "approve";
      if (isWord && /(^|-)reject$/.test(last)) return "reject";
      if (isWord && ACTION_WORDS.has(last)) return "action";
      return "create";
    case "PATCH":
    case "PUT":
      return "update";
    case "DELETE":
      return "delete";
    default:
      return "action";
  }
}

export function describeAuditRoute(input: RouteInput): AuditRouteInfo | null {
  const request = parseAuditRequest(input);
  if (!request) return null;
  const { method, path } = request;
  const segments = routeSegments(path);
  const found = RULES.find(
    (candidate) => candidate.methods.includes(method) &&
      candidate.paths.some((pattern) => matches(pattern, segments)),
  );
  return found ? found.info : null;
}

/** `-` is what the backend records when the route carries no id param. */
export function hasAuditEntityId(id: string | null | undefined): id is string {
  const trimmed = (id ?? "").trim();
  return trimmed !== "" && trimmed !== "-";
}

/** First 8 characters of a UUID-ish id, enough to tell rows apart in a list. */
export function shortAuditId(id: string): string {
  const trimmed = id.trim();
  return trimmed.length > 8 ? `${trimmed.slice(0, 8)}…` : trimmed;
}
