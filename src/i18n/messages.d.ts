/**
 * Type-safe next-intl message declarations.
 *
 * AUTO-GENERATED from messages/es.json (the authoritative locale).
 * Do NOT edit manually — regenerate by running:
 *   node scripts/generate-messages-types.mjs
 *
 * HOW IT WORKS:
 *   next-intl v4+ reads this interface via TypeScript module augmentation.
 *   Registering IntlMessages via AppConfig activates STRICT MODE — every
 *   useTranslations(namespace) and t(key) call is type-checked against this
 *   interface, so unknown namespaces and keys produce compile-time errors.
 *
 * CONCURRENT AGENT NOTE (A3 / i18n native routing):
 *   Agent A3 may add new keys to messages/es.json for routing labels.
 *   After A3 merges, run the generator again so this file stays in sync.
 *   No conflict expected — A3 touches next.config.ts i18n routing block
 *   and src/proxy.ts; this file is standalone.
 */

// Strict mode active — every useTranslations(namespace) and t(key) call is
// type-checked against IntlMessages. Unknown namespaces/keys are compile errors.
// See: https://next-intl.dev/docs/workflows/typescript
declare module "next-intl" {
  interface AppConfig {
    Messages: IntlMessages;
  }
}

export interface IntlMessages {
  admin: {
    catalogs: {
      rail: {
        ariaLabel: string;
        description: string;
        emptyTitle: string;
        emptyDescription: string;
        groups: {
          territory: string;
          clubs: string;
          honors: string;
          health: string;
          operation: string;
        };
      };
      classDetail: {
        ariaLabel: string;
        modules: string;
        honors: string;
        prerequisites: string;
        honorsNote: string;
        prerequisitesNote: string;
      };
      masterHonor: {
        newTitle: string;
        fieldName: string;
        fieldActive: string;
        fieldActiveHint: string;
        sections: {
          data: string;
          scope: string;
          requirements: string;
        };
        scopeDescription: string;
        groupsSummary: string;
        groupsSummaryNone: string;
        recalculateWarning: string;
        recalculateFailed: string;
        savedRecalculated: string;
        saved: string;
        saveAndRecalculate: string;
        save: string;
        unsavedRequirements: string;
        phrase: {
          anyCategory: string;
          categoryCount: string;
          kindCategory: string;
          kindExplicit: string;
          explicitEmpty: string;
          explicitAll: string;
          explicitEither: string;
          explicitSome: string;
        };
      };
    };
    configuration: {
      rail: {
        description: string;
        ariaLabel: string;
        emptyTitle: string;
        emptyDescription: string;
        groups: {
          summary: string;
          investiture: string;
          evaluation: string;
          system: string;
        };
        items: {
          summary: string;
          investitureWindow: string;
          evidenceTemplates: string;
          achievements: string;
          scoringCategories: string;
          roleRequirements: string;
          variables: string;
        };
      };
      variables: {
        title: string;
        description: string;
        searchPlaceholder: string;
        noMatch: {
          title: string;
          description: string;
        };
        topics: {
          investiture: string;
          reports: string;
          ranking: string;
          membership: string;
          finance: string;
          notifications: string;
          other: string;
        };
        topicCount: string;
        dormant: {
          off: string;
          notTopN: string;
        };
        review: {
          title: string;
          body: string;
          highImpact: string;
        };
        save: string;
        saved: string;
        saveFailed: string;
        undo: string;
        values: {
          on: string;
          off: string;
          noFields: string;
          perType: string;
        };
        openInNotifications: string;
        onSave: string;
        readOnly: string;
        readers: {
          cron: string;
          panel: string;
          app: string;
        };
        lastChange: string;
        someone: string;
        neverChanged: string;
        history: {
          open: string;
          count: string;
          title: string;
          error: string;
          retry: string;
          empty: string;
          someone: string;
          none: string;
        };
        errors: {
          required: string;
          number: string;
          integer: string;
          range: string;
          option: string;
          json: string;
          fieldList: string;
        };
        units: {
          percent: string;
          days: string;
          minutes: string;
        };
        catalog: {
          activity_reminder_minutes_before: {
            label: string;
            unit: string;
            effect: string;
          };
          camporee_orders_expiry_days: {
            label: string;
            unit: string;
            effect: string;
          };
          field_payment_orders_expiry_days: {
            label: string;
            unit: string;
            effect: string;
          };
          field_payment_orders_v1: {
            label: string;
            effect: string;
          };
          investiture_min_approval_percentage: {
            label: string;
            unit: string;
            effect: string;
          };
          member_ranking_member_visibility: {
            label: string;
            options: {
              self_only: string;
              self_and_top_n: string;
              hidden: string;
            };
            effect: {
              self_only: string;
              self_and_top_n: string;
              hidden: string;
            };
          };
          member_ranking_recalculation_enabled: {
            label: string;
            effectOn: string;
            effectOff: string;
          };
          member_ranking_top_n: {
            label: string;
            unit: string;
            effect: string;
          };
          membership_pending_timeout_days: {
            label: string;
            unit: string;
            effect: string;
          };
          notifications_category_settings: {
            label: string;
            effect: string;
          };
          ranking_activities_registered_target: {
            label: string;
            unit: string;
            effect: string;
          };
          ranking_recalculation_enabled: {
            label: string;
            effectOn: string;
            effectOff: string;
          };
          reports_annual_auto_generate_enabled: {
            label: string;
            effectOn: string;
            effectOff: string;
          };
          reports_auto_generate_day: {
            label: string;
            unit: string;
            effect: string;
          };
          reports_auto_generate_enabled: {
            label: string;
            effectOn: string;
            effectOff: string;
          };
          reports_periodic_freeze_grace_days: {
            label: string;
            unit: string;
            effect: string;
          };
          reports_quarterly_auto_generate_enabled: {
            label: string;
            effectOn: string;
            effectOff: string;
          };
          reports_reminders_enabled: {
            label: string;
            effectOn: string;
            effectOff: string;
          };
          scoring_category_max_points_cap: {
            label: string;
            unit: string;
            effect: string;
          };
        };
      };
      summary: {
        title: string;
        subtitle: string;
        emptyTitle: string;
        emptyDescription: string;
        failed: string;
        readersLabel: string;
        readers: {
          clubsAsk: string;
          pastorsAuthorize: string;
          appAchievements: string;
          cron: string;
          panel: string;
          app: string;
        };
        investiture: {
          title: string;
          none: string;
          many: string;
          windowFailed: string;
          defaultDates: string;
          withoutPastor: string;
          andMore: string;
          allWithPastor: string;
          stalePastors: string;
          phase: {
            before: string;
            open: string;
            openLastDay: string;
            after: string;
            unset: string;
          };
        };
        achievements: {
          title: string;
          line: string;
        };
        variables: {
          title: string;
          total: string;
          lastChange: string;
          someone: string;
          noChanges: string;
        };
        outside: {
          lead: string;
          evidenceTemplates: string;
          scoringCategories: string;
          roleRequirements: string;
        };
      };
    };
    roles: {
      title: string;
      description: string;
      newRole: string;
      emptyTitle: string;
      emptyDescription: string;
      readOnly: string;
      inactive: string;
      protected: string;
      tabs: {
        roles: string;
        direct: string;
        catalog: string;
      };
      list: {
        label: string;
        search: string;
        family: string;
        familyAll: string;
        familyGlobal: string;
        familyClub: string;
        groupGlobal: string;
        groupClub: string;
        none: string;
        picker: string;
        people: string;
        draft: string;
      };
      detail: {
        scopeGlobal: string;
        scopeClub: string;
        reachApp: string;
        reachPanel: string;
        permissionsOf: string;
        changed: string;
        changedBy: string;
        deactivate: string;
        edit: string;
        copy: string;
        cancel: string;
        editing: string;
        protectedNote: string;
      };
      panes: {
        perms: string;
        people: string;
        history: string;
      };
      perms: {
        searchPlaceholder: string;
        areaFilter: string;
        allAreas: string;
        compareWith: string;
        compareAria: string;
        sensitive: string;
        areaCount: string;
        areaAll: string;
        areaNone: string;
        areaAllAria: string;
        areaNoneAria: string;
        editNote: string;
        emptyTitle: string;
        emptyDescription: string;
        choose: string;
        noMatchTitle: string;
        noMatchDescription: string;
        clearFilters: string;
        compareSummary: string;
        compareDiff: string;
        compareSame: string;
        legendLabel: string;
        legendSample: string;
        legendBoth: string;
        legendOnly: string;
        showLabel: string;
        showAll: string;
        showDiff: string;
        take: string;
        noDiffInArea: string;
        tallyOnly: string;
        tallyEqual: string;
      };
      savebar: {
        label: string;
        title: string;
        summary: string;
        peopleApp: string;
        peoplePanel: string;
        nobody: string;
        discard: string;
        review: string;
      };
      review: {
        title: string;
        summary: string;
        peopleApp: string;
        peoplePanel: string;
        nobody: string;
        riskAreaEmptied: string;
        riskSensitive: string;
        riskDelete: string;
        gain: string;
        lose: string;
        historyNote: string;
        cancel: string;
        confirm: string;
        saved: string;
      };
      copy: {
        title: string;
        description: string;
        from: string;
        option: string;
        summary: string;
        cancel: string;
        confirm: string;
      };
      deactivate: {
        title: string;
        body: string;
        noReactivate: string;
        blockedTitle: string;
        blockedBody: string;
        blockedUnknown: string;
        viewPeople: string;
        cancel: string;
        close: string;
        confirm: string;
      };
      holders: {
        searchPlaceholder: string;
        loading: string;
        retry: string;
        emptyTitle: string;
        emptyClub: string;
        emptyGlobal: string;
        noMatchTitle: string;
        noMatchDescription: string;
        listLabel: string;
        noEmail: string;
        pending: string;
        since: string;
        seeInUsers: string;
        seeInUsersAria: string;
        paginationLabel: string;
        page: string;
        previous: string;
        next: string;
      };
      history: {
        loading: string;
        retry: string;
        emptyTitle: string;
        emptyDescription: string;
        auditLink: string;
        system: string;
        created: string;
        deactivated: string;
        gains: string;
        losses: string;
        descriptionChanged: string;
        showDetail: string;
        hideDetail: string;
        before: string;
        after: string;
        empty: string;
        paginationLabel: string;
        page: string;
        previous: string;
        next: string;
      };
      direct: {
        heading: string;
        grant: string;
        searchPlaceholder: string;
        loading: string;
        retry: string;
        emptyTitle: string;
        emptyDescription: string;
        noMatchTitle: string;
        noMatchDescription: string;
        tableLabel: string;
        cols: {
          person: string;
          permission: string;
          area: string;
          since: string;
          actions: string;
        };
        noEmail: string;
        remove: string;
        removeTitle: string;
        removeBody: string;
        removeConfirm: string;
        removed: string;
        granted: string;
        cancel: string;
        paginationLabel: string;
        page: string;
        previous: string;
        next: string;
        dialog: {
          title: string;
          hint: string;
          person: string;
          personPlaceholder: string;
          search: string;
          results: string;
          select: string;
          selected: string;
          chosen: string;
          permission: string;
          permissionPlaceholder: string;
          noPeople: string;
          searchFailed: string;
          pickPerson: string;
          pickPermission: string;
          deletedAccount: string;
          noName: string;
          noEmail: string;
          anonymized: string;
          confirm: string;
        };
      };
      catalog: {
        note: string;
        searchPlaceholder: string;
        areaFilter: string;
        allAreas: string;
        count: string;
        tableLabel: string;
        cols: {
          permission: string;
          roles: string;
          who: string;
        };
        tagSensitive: string;
        tagDelete: string;
        noRole: string;
        andMore: string;
        emptyTitle: string;
        emptyDescription: string;
        noMatchTitle: string;
        noMatchDescription: string;
      };
      labels: {
        areas: {
          clubs: string;
          members: string;
          activities: string;
          classes: string;
          certs: string;
          folders: string;
          progress: string;
          camporees: string;
          money: string;
          ops: string;
          territory: string;
          admin: string;
          other: string;
        };
        resources: {
          clubs: string;
          club_instances: string;
          club_sections: string;
          units: string;
          club_enrollments: string;
          users: string;
          club_members: string;
          club_roles: string;
          dependents: string;
          registration: string;
          role_requirements: string;
          consent: string;
          post_registration: string;
          guardianship: string;
          health: string;
          emergency_contacts: string;
          activities: string;
          attendance: string;
          qr: string;
          classes: string;
          honors: string;
          honor_categories: string;
          user_honors: string;
          investiture: string;
          validation: string;
          certifications: string;
          user_certifications: string;
          service_credentials: string;
          annual_folders: string;
          annual_folder_templates: string;
          evidence_folders: string;
          folders: string;
          user_folders: string;
          award_categories: string;
          scoring_categories: string;
          rankings: string;
          member_rankings: string;
          section_rankings: string;
          ranking_weights: string;
          member_ranking_weights: string;
          mom: string;
          achievements: string;
          camporees: string;
          camporee_events: string;
          camporee_event_types: string;
          "camporee-orders": string;
          "camporee-supplies": string;
          finances: string;
          "field-payment-orders": string;
          insurance: string;
          inventory: string;
          materiales: string;
          reports: string;
          requests: string;
          coordination: string;
          notifications: string;
          resources: string;
          resource_categories: string;
          dashboard: string;
          countries: string;
          unions: string;
          local_fields: string;
          districts: string;
          churches: string;
          ecclesiastical_years: string;
          catalogs: string;
          roles: string;
          permissions: string;
          audit: string;
        };
        actions: {
          read: string;
          create: string;
          update: string;
          delete: string;
          review: string;
          manage: string;
          configure: string;
          submit: string;
          deliver: string;
          validate: string;
          write: string;
          evaluate: string;
          "upload-proof": string;
          approve: string;
          assign: string;
          read_club: string;
          read_division: string;
          read_global: string;
          read_lf: string;
          read_union: string;
          approve_late: string;
          "authorize-without-proof": string;
          "catalog-manage": string;
          distribute: string;
          "offering-configure": string;
          plan: string;
          "review-pay": string;
          register: string;
          register_active_section: string;
          certify: string;
          publish: string;
          submit_progress: string;
          list_pending: string;
          reject: string;
          revoke: string;
          verify: string;
          cancel: string;
          "manage-inventory": string;
          "upload-receipt": string;
          "validate-receipt": string;
          read_section: string;
          read_self: string;
          supervise: string;
          broadcast: string;
          club: string;
          read_history: string;
          send: string;
          recalculate: string;
          complete: string;
          download: string;
          bulk_create: string;
          read_detail: string;
          update_admin: string;
          update_profile: string;
          issue_self: string;
          view: string;
        };
      };
    };
    audit: {
      title: string;
    };
    system: {
      title: string;
      refresh: string;
      refreshing: string;
      updatedAt: string;
      finding: {
        calmLead: string;
        calmRest: string;
        tasks: string;
        jobs: string;
        alerts: string;
        tailStreak: string;
        tailOnce: string;
      };
      blocks: {
        attention: string;
        tasks: string;
        queues: string;
        history: string;
        hint: string;
      };
      attention: {
        title: string;
        calmTitle: string;
        calmBody: string;
        calmCheck: string;
        taskOnce: string;
        taskStreak: string;
        alertSent: string;
        next: string;
        alertDuration: string;
        alertConsecutive: string;
        alertRate: string;
        alertUnknown: string;
        alertConsecutiveDetail: string;
        alertConsecutiveDetailNoCount: string;
        alertDurationDetail: string;
        alertDurationDetailNoCount: string;
        alertRateDetail: string;
        alertRateDetailNoCount: string;
        alertUnknownDetail: string;
        recovered: string;
        jobOne: string;
        jobMany: string;
        inQueue: string;
        noReason: string;
        lastOne: string;
        lastAt: string;
        seeTask: string;
        resolve: string;
        seeJob: string;
        seeRetryJob: string;
        seeJobs: string;
        resolveAll: string;
        alertCount: string;
      };
      tasks: {
        title: string;
        filterLabel: string;
        filters: {
          all: string;
          failing: string;
          notifies: string;
          deletes: string;
        };
        columns: {
          task: string;
          last: string;
          next: string;
          failures: string;
        };
        groups: {
          frequent: string;
          daily: string;
          weekly: string;
          monthly: string;
          yearly: string;
          other: string;
        };
        emptyFailing: string;
        emptyFilter: string;
        showAll: string;
        noCatalog: string;
        noRecord: string;
        neverRan: string;
        failed: string;
        running: string;
        skipped: string;
        manual: string;
        noRuns: string;
        ofTotal: string;
        nextShort: string;
        rowLabel: string;
        noRunLog: string;
      };
      schedule: {
        everyMinutes: string;
        everyHour: string;
        everyHours: string;
        daily: string;
        weekly: string;
        monthly: string;
        yearly: string;
        custom: string;
        range: string;
        weekdays: {
          "0": string;
          "1": string;
          "2": string;
          "3": string;
          "4": string;
          "5": string;
          "6": string;
        };
        zone: string;
      };
      queues: {
        title: string;
        counts: string;
        delayed: string;
        failedState: string;
        activeState: string;
        waitingState: string;
        calm: string;
        openFailed: string;
        notifications: {
          label: string;
          what: string;
          keep: string;
          noun: string;
          hint: string;
        };
        emails: {
          label: string;
          what: string;
          keep: string;
          noun: string;
        };
        achievements: {
          label: string;
          what: string;
          keep: string;
          noun: string;
        };
        backgroundJobs: {
          label: string;
          what: string;
          keep: string;
          noun: string;
        };
        masterHonors: {
          label: string;
          what: string;
          keep: string;
          noun: string;
        };
        certificateOcr: {
          label: string;
          what: string;
          keep: string;
          noun: string;
        };
      };
      health: {
        title: string;
        up: string;
        uptimeDays: string;
        uptimeHours: string;
        uptimeMinutes: string;
        ok: string;
        bad: string;
        database: string;
        cache: string;
        fcm: string;
        sentry: string;
        lineOk: string;
        lineDown: string;
        lineConfigured: string;
        lineNotConfigured: string;
        lineNotStarted: string;
        error: string;
      };
      history: {
        title: string;
        count: string;
        filterTask: string;
        filterStatus: string;
        allTasks: string;
        allStatuses: string;
        statuses: {
          failed: string;
          completed: string;
          running: string;
          skipped: string;
        };
        columns: {
          start: string;
          task: string;
          result: string;
          detail: string;
          duration: string;
        };
        items: string;
        emptyTitle: string;
        emptyHint: string;
        clear: string;
        range: string;
        prev: string;
        next: string;
        rowLabel: string;
      };
      status: {
        completed: string;
        failed: string;
        running: string;
        skipped: string;
        manual: string;
      };
      sheet: {
        lockRetry: string;
        lockRun: string;
        technical: string;
        facts: string;
        reason: string;
        task: {
          context: string;
          notifies: string;
          deletes: string;
          whatItDoes: string;
          recent: string;
          recentLoading: string;
          recentError: string;
          recentEmpty: string;
          viewAll: string;
          run: string;
          running: string;
          nowNever: string;
          nowRunning: string;
          nowRunningQueued: string;
          nowFailed: string;
          nowFailedLastOk: string;
          nowSkipped: string;
          nowCompleted: string;
          nowCompletedItems: string;
          nextRun: string;
          when: string;
          expression: string;
          next: string;
          lastSuccess: string;
          lastFailure: string;
          failures7d: string;
          noneRecorded: string;
          noneThisWeek: string;
          alertCond: {
            consecutive_failures: string;
            duration: string;
            failure_rate: string;
            unknown: string;
          };
          nowNoLog: string;
          noLogNote: string;
        };
        confirmRun: {
          title: string;
          body: string;
          warnDeletes: string;
          warnNotifies: string;
          warnMemberOfMonth: string;
          cancel: string;
          confirm: string;
          confirmNotifies: string;
          confirmDeletes: string;
        };
        runResult: {
          completed: string;
          completedNoCount: string;
          skipped: string;
          failed: string;
          enqueued: string;
          detached: string;
        };
        runError: {
          notFound: string;
          forbidden: string;
          conflict: string;
          rateLimited: string;
          generic: string;
        };
        job: {
          context: string;
          sub: string;
          now: string;
          nowHint: string;
          queue: string;
          job: string;
          attempts: string;
          failedAt: string;
          id: string;
          sameReason: string;
          seeThatJob: string;
          privacy: string;
          retry: string;
          noReason: string;
          notRetryable: string;
        };
        jobs: {
          context: string;
          titleGroup: string;
          subGroup: string;
          titleQueue: string;
          subQueue: string;
          list: string;
          attempts: string;
          view: string;
          retry: string;
          note: string;
          partial: string;
          empty: string;
        };
        confirmRetry: {
          title: string;
          body: string;
          stillFails: string;
          warnEmails: string;
          warnNotifications: string;
          cancel: string;
          confirm: string;
        };
        retryResult: {
          ok: string;
        };
        retryError: {
          notFound: string;
          forbidden: string;
          conflict: string;
          rateLimited: string;
          generic: string;
        };
        run: {
          context: string;
          failed: string;
          running: string;
          skipped: string;
          completed: string;
          error: string;
          why: string;
          start: string;
          duration: string;
          items: string;
          noItems: string;
          how: string;
          manual: string;
          scheduled: string;
          run: string;
          viewTask: string;
        };
      };
      resolve: {
        ok: string;
        forbidden: string;
        notFound: string;
        rateLimited: string;
        generic: string;
        conflict: string;
        bulkOk: string;
        bulkPartial: string;
      };
      scope: {
        super: string;
        read: string;
      };
      jobNames: {
        sendToUser: string;
        sendToClubMembers: string;
        broadcastChunk: string;
        sendToSectionRole: string;
        sendToGlobalRole: string;
        realtimeInvalidate: string;
        emailDataExportReady: string;
        emailVerification: string;
        emailPasswordReset: string;
        emailInvitation: string;
        emailAccountDeletion: string;
        emailCronAlert: string;
        emailInvestitureNotice: string;
        emailMajorityRelease: string;
        achievementEvaluate: string;
        achievementRetroactive: string;
        monthlyReportsGenerate: string;
        monthlyReportPdf: string;
        financeCloseMonth: string;
        financeReminder: string;
        insuranceReminder: string;
        rankingsRecalculate: string;
        dataExportGenerate: string;
        masterHonorRecalculate: string;
        certificateRead: string;
      };
      cronJob: {
        activitiesReminder: {
          label: string;
          description: string;
        };
        investitureAuthReminders: {
          label: string;
          description: string;
        };
        investitureAchievementIntent: {
          label: string;
          description: string;
        };
        cronAlertCheck: {
          label: string;
          description: string;
        };
        membershipExpiry: {
          label: string;
          description: string;
        };
        insuranceDeadlineReminder: {
          label: string;
          description: string;
        };
        cleanupExpired: {
          label: string;
          description: string;
        };
        familyAgeTransitions: {
          label: string;
          description: string;
        };
        monthlyReportsReminders: {
          label: string;
          description: string;
        };
        monthlyReports: {
          label: string;
          description: string;
        };
        annualProgress: {
          label: string;
          description: string;
        };
        fcmCleanup: {
          label: string;
          description: string;
        };
        quarterlyReports: {
          label: string;
          description: string;
        };
        annualReports: {
          label: string;
          description: string;
        };
        dataExportCleanup: {
          label: string;
          description: string;
        };
        dependentProfilesPurge: {
          label: string;
          description: string;
        };
        auditLogsRetention: {
          label: string;
          description: string;
        };
        pendingTeenGuardian: {
          label: string;
          description: string;
        };
        ecclesiasticalYearClose: {
          label: string;
          description: string;
        };
        ecclesiasticalYearCut: {
          label: string;
          description: string;
        };
        familyMajorityRelease: {
          label: string;
          description: string;
        };
        fcmStaleCleanup: {
          label: string;
          description: string;
        };
        financeMonthEndReminder: {
          label: string;
          description: string;
        };
        financePeriod: {
          label: string;
          description: string;
        };
        memberOfMonth: {
          label: string;
          description: string;
        };
        generic: string;
      };
    };
    access: {
      login: {
        description: string;
        brandDescription: string;
        forgotLink: string;
        rateLimitedTitle: string;
        rateLimitedBody: string;
        passwordRequired: string;
      };
      forgot: {
        metaTitle: string;
        title: string;
        description: string;
        emailLabel: string;
        submit: string;
        submitLoading: string;
        sentTitle: string;
        sentBody: string;
        backToLogin: string;
        errors: {
          emailInvalid: string;
          tooManyAttempts: string;
          generic: string;
        };
      };
      reset: {
        requirementsLabel: string;
        requirements: {
          length: string;
          case: string;
          number: string;
          special: string;
        };
        requirementMet: string;
        requirementPending: string;
        invitationDescription: string;
        resetDescription: string;
        activatedBody: string;
        resetDoneBody: string;
        goToPanel: string;
        openApp: string;
      };
    };
  };
  evaluation: {
    evidence: {
      queue: {
        finding: string;
        findingYear: string;
        findingDeadline: string;
        templates: string;
        tabsLabel: string;
        tabs: {
          por_evaluar: string;
          en_union: string;
          con_el_club: string;
          lista_para_cerrar: string;
          cerrada: string;
        };
        hint: {
          por_evaluar: string;
          en_union: string;
          en_union_union: string;
          con_el_club: string;
          lista_para_cerrar: string;
          cerrada: string;
        };
        filters: {
          search: string;
          searchPlaceholder: string;
          clubType: string;
          allClubTypes: string;
          union: string;
          allUnions: string;
          localField: string;
          allLocalFields: string;
        };
        columns: {
          section: string;
          folder: string;
          sections: string;
          points: string;
          sent: string;
          deadline: string;
        };
        cell: {
          evaluated: string;
          evaluatedShort: string;
          toEvaluate: string;
          inUnion: string;
          nothingSent: string;
          missing: string;
          rejected: string;
          points: string;
          pointsGap: string;
          missedMinimum: string;
          noSends: string;
          today: string;
          yesterday: string;
          daysAgo: string;
          closed: string;
          deadlineLeft: string;
          deadlineToday: string;
          deadlinePast: string;
          noDate: string;
        };
        rowLabel: string;
        empty: {
          por_evaluar: {
            title: string;
            description: string;
          };
          en_union: {
            title: string;
            description: string;
          };
          con_el_club: {
            title: string;
            description: string;
          };
          lista_para_cerrar: {
            title: string;
            description: string;
          };
          cerrada: {
            title: string;
            description: string;
          };
          none: {
            title: string;
            description: string;
          };
          noResultsTitle: string;
          noResultsDescription: string;
          clearFilters: string;
        };
        note: string;
        noteReadOnly: string;
        error: {
          title: string;
          description: string;
        };
      };
      review: {
        back: string;
        backToList: string;
        listLabel: string;
        listSummary: string;
        forbidden: {
          title: string;
          description: string;
        };
        empty: {
          title: string;
          description: string;
          viewTemplates: string;
        };
        ago: {
          today: string;
          yesterday: string;
          daysAgo: string;
        };
        header: {
          subtitle: string;
          viewTemplate: string;
        };
        next: {
          porEvaluar: string;
          enUnion: string;
          since: string;
          conElClubNothing: string;
          missing: string;
          rejected: string;
          and: string;
          ready: string;
          closed: string;
        };
        stats: {
          label: string;
          points: string;
          pointsOf: string;
          gap: string;
          missedMinimum: string;
          sections: string;
          evaluatedOf: string;
          waitingUnion: string;
          minimum: string;
          fromTemplate: string;
          deadline: string;
          closedOn: string;
          daysLeft: string;
          dueToday: string;
          pastDue: string;
        };
        row: {
          pointsOf: string;
          worth: string;
          evidences: string;
          evidencesWord: string;
        };
        state: {
          notSent: string;
          toEvaluate: string;
          inUnion: string;
          validated: string;
          rejected: string;
          closedYear: string;
        };
        panel: {
          of: string;
          previous: string;
          next: string;
          subtitle: string;
          sent: string;
          fieldValidated: string;
          evidenceCount: string;
        };
        evidences: {
          title: string;
          none: string;
          noneOpen: string;
          noneClosed: string;
        };
        viewer: {
          noName: string;
          position: string;
          previous: string;
          next: string;
          strip: string;
          viewOnly: string;
          kind: {
            image: string;
            pdf: string;
            other: string;
          };
          noPreviewTitle: string;
          noPreviewDescription: string;
        };
        note: {
          club: string;
          label: string;
          add: string;
          edit: string;
          save: string;
          cancel: string;
          saved: string;
          removed: string;
          failed: string;
        };
        form: {
          title: string;
          points: string;
          of: string;
          quickMax: string;
          range: string;
          notes: string;
          notesHint: string;
          saveNext: string;
          reject: string;
          footUnion: string;
          footDone: string;
          errors: {
            required: string;
            integer: string;
            negative: string;
            max: string;
          };
        };
        reject: {
          title: string;
          label: string;
          hintField: string;
          hintUnion: string;
          tooShort: string;
          confirm: string;
          cancel: string;
        };
        union: {
          title: string;
          helpCan: string;
          helpCannot: string;
          confirm: string;
          reject: string;
          failed: string;
        };
        result: {
          validated: string;
          fieldValidated: string;
          countsAlready: string;
          pointsOfMax: string;
          notes: string;
          localField: string;
          union: string;
          rejectedLabel: string;
          rejectedPoints: string;
          rejectedByField: string;
          rejectedByUnion: string;
          rejectedHint: string;
          fieldNote: string;
          notSentTitle: string;
          notSent: string;
          notSentClosedTitle: string;
          notSentClosed: string;
          panelNeverSends: string;
          closedYearTitle: string;
          closedYear: string;
        };
        history: {
          title: string;
          anonymous: string;
          level: {
            club: string;
            local_field: string;
            union: string;
          };
          event: {
            submitted: string;
            validated: string;
            confirmed: string;
            rejected: string;
            rejectedNoReason: string;
            reopened: string;
          };
        };
        reopen: {
          action: string;
          title: string;
          description: string;
          descriptionPoints: string;
          confirm: string;
          hintValidated: string;
          hintRejected: string;
          failed: string;
        };
        close: {
          action: string;
          title: string;
          description: string;
          pastDue: string;
          lost: string;
          lostRequired: string;
          lostRejected: string;
          lostOptional: string;
          irreversible: string;
          notClosable: string;
          failed: string;
        };
        toasts: {
          validated: string;
          validatedUnion: string;
          rejectedField: string;
          rejectedUnion: string;
          confirmed: string;
          closed: string;
          saveFailed: string;
          rejectFailed: string;
          reopened: string;
        };
        footnote: string;
        footnoteReadOnly: string;
        error: {
          title: string;
          description: string;
        };
      };
      templates: {
        status: {
          draft: string;
          published: string;
          archived: string;
        };
        filters: {
          status: string;
          all: string;
          draft: string;
          published: string;
          archived: string;
        };
        count: string;
        columns: {
          sections: string;
        };
        actions: {
          edit: string;
          publish: string;
          copy: string;
          delete: string;
          addSection: string;
          editSection: string;
          deleteSection: string;
        };
        facts: {
          sections: string;
          closing: string;
        };
        readiness: {
          noConfig: string;
          ready: string;
          missing: string;
          excess: string;
        };
        sections: {
          order: string;
          name: string;
          required: string;
          points: string;
          minimum: string;
          yes: string;
          no: string;
          listLabel: string;
          locked: string;
        };
        publish: {
          title: string;
          description: string;
          confirm: string;
          done: string;
          failed: string;
          blocked: string;
        };
        copy: {
          title: string;
          description: string;
          noYear: string;
          confirm: string;
          done: string;
          failed: string;
        };
        delete: {
          title: string;
          description: string;
          confirm: string;
          done: string;
          failed: string;
        };
        error: {
          title: string;
          description: string;
        };
        refreshFailed: string;
      };
    };
    progress: {
      annual: {
        title: string;
        yearContext: string;
        live: string;
        closedAt: string;
        allSystem: string;
        crumbsLabel: string;
        noScope: {
          title: string;
          description: string;
        };
        noCatalogs: {
          title: string;
          description: string;
        };
        filters: {
          clubType: string;
          year: string;
          yearCurrent: string;
          moreActions: string;
          recalculate: string;
        };
        tabs: {
          label: string;
          clubs: string;
          sections: string;
          config: string;
        };
        recalc: {
          title: string;
          description: string;
          confirm: string;
          failed: string;
          queued: string;
          skipped: string;
          updated: string;
          done: string;
        };
        recognition: {
          none: string;
        };
        levels: {
          plural: {
            division: string;
            union: string;
            local_field: string;
          };
          singular: {
            all: string;
            division: string;
            union: string;
            local_field: string;
          };
        };
        clubsField: {
          title: string;
          metaAggregate: string;
          metaField: string;
          leadOf: string;
          leadText: string;
          clearText: string;
          clearFoot: string;
          barLabel: string;
          closeTitle: string;
          closeItem: string;
          closePoints: string;
          closeEmpty: string;
          closeUnavailable: string;
          footNoFolder: string;
          footAllEvaluated: string;
          noBudgetLead: string;
          noBudgetFoot: string;
          uncalculated: string;
          noFolder: string;
        };
        childTable: {
          title: string;
          hint: string;
          colClubs: string;
          colRecognized: string;
          colGold: string;
          colBudget: string;
          colNoFolder: string;
          colOpen: string;
          fieldsSub: string;
          recognizedOf: string;
          budgetHas: string;
          budgetAll: string;
          budgetNone: string;
          budgetPartial: string;
          emptyTitle: string;
          emptyDescription: string;
        };
        fieldTable: {
          title: string;
          meta: string;
          colClub: string;
          colPoints: string;
          colProgress: string;
          colRecognition: string;
          colNext: string;
          pointsOf: string;
          progressLabel: string;
          missing: string;
          top: string;
          noFolderGroup: string;
          noFolderRow: string;
          noBudgetTitle: string;
          noBudgetWriter: string;
          noBudgetReader: string;
          goToConfig: string;
          emptyTitle: string;
          emptyDescription: string;
        };
        sections: {
          fieldTitle: string;
          fieldMeta: string;
          leadText: string;
          band70: string;
          band50: string;
          bandLow: string;
          withoutScore: string;
          barLabel: string;
          needsSupport: string;
          needsSupportEmpty: string;
          foot: string;
          calculatedAt: string;
          clearTitle: string;
          clearDescription: string;
          tableTitle: string;
          tableMeta: string;
          colSection: string;
          colProgress: string;
          colMembers: string;
          colCalculated: string;
          colOpen: string;
          openSection: string;
          progressLabel: string;
          pickTitle: string;
          pickDescription: string;
          pickEmpty: string;
        };
        sheet: {
          leadText: string;
          leadLabel: string;
          byComponent: string;
          classes: string;
          investiture: string;
          camporees: string;
          componentLabel: string;
          noComposition: string;
          data: string;
          activeMembers: string;
          year: string;
          calculated: string;
          note: string;
          viewClub: string;
        };
        club: {
          fieldTitle: string;
          fieldMeta: string;
          leadOf: string;
          leadText: string;
          barLabel: string;
          missing: string;
          top: string;
          thresholdItem: string;
          missingTitle: string;
          missingNone: string;
          pendingCount: string;
          axisPoints: string;
          pendingTitle: string;
          pendingMeta: string;
          sectionsTitle: string;
          sectionsMeta: string;
          sectionsMetaNoDate: string;
          sectionsEmpty: string;
          composition: string;
          compositionMissing: string;
          sectionsSwitch: string;
          backToField: string;
          back: string;
          unavailableTitle: string;
          unavailableDescription: string;
        };
        breakdown: {
          pointsOf: string;
          dueDate: string;
          pending: {
            unsent: string;
            validation: string;
            union: string;
            review: string;
          };
          componentsTitle: string;
          componentsEmpty: string;
          pendingEmpty: string;
        };
        config: {
          fieldTitle: string;
          fieldMeta: string;
          pts: string;
          noBudget: string;
          ownField: string;
          inherited: string;
          unionWide: string;
          axesLabel: string;
          sourceTitle: string;
          perFieldTitle: string;
          sourceUnionActive: string;
          sourceFieldUsesUnion: string;
          sourceFieldOwn: string;
          sourceNone: string;
          foot: string;
          aggTitle: string;
          aggLead: string;
          aggText: string;
          aggBarLabel: string;
          aggFoot: string;
          withBudget: string;
          withoutBudget: string;
          byDivision: string;
          byUnion: string;
          completeChip: string;
          missingChip: string;
          budgetsTitleWriter: string;
          budgetsTitleReader: string;
          budgetsMeta: string;
          readOnlyBudgets: string;
          newBudget: string;
          budgetsEmptyTitle: string;
          budgetsEmptyWriter: string;
          budgetsEmptyReader: string;
          colScope: string;
          colType: string;
          colYear: string;
          colMax: string;
          colAxes: string;
          scopeUnion: string;
          scopeField: string;
          edit: string;
          delete: string;
          deleteTitle: string;
          deleteDescription: string;
          deleteConfirm: string;
          deleted: string;
          deleteFailed: string;
          tiersTitle: string;
          tiersMetaApplied: string;
          tiersMetaExample: string;
          editTiers: string;
          readOnlyTiers: string;
          colTier: string;
          colFrom: string;
          colOver: string;
          fromPct: string;
          fromPoints: string;
          belowPct: string;
          belowPoints: string;
          loadError: string;
          unionFallback: string;
        };
        formPages: {
          newTitle: string;
          newDescription: string;
          editTitle: string;
          editDescription: string;
          tiersTitle: string;
          tiersDescription: string;
          back: string;
        };
        tiersForm: {
          warning: string;
          fromLabel: string;
          range: string;
          descending: string;
          saveFailed: string;
          saved: string;
          cancel: string;
          save: string;
        };
        budgetForm: {
          steps: {
            scope: string;
            axes: string;
            components: string;
          };
          scope: string;
          scopePlaceholder: string;
          wholeUnion: string;
          year: string;
          clubType: string;
          maxPoints: string;
          maxPointsHint: string;
          editNote: string;
          unionOverrides: string;
          axesIntro: string;
          axes: {
            administrative: string;
            operational: string;
          };
          componentsIntro: string;
          axisOf: string;
          components: {
            annual_evidence_folder: string;
            monthly_reports_timeliness: string;
            finance_compliance: string;
            institutional_data_completeness: string;
            activities_registered: string;
            attendance_participation: string;
            camporee_events: string;
            class_investiture_progress: string;
            sacdia_operational_usage: string;
          };
          restComplete: string;
          restMissing: string;
          restOver: string;
          errors: {
            scope: string;
            year: string;
            clubType: string;
            maxPoints: string;
            duplicate: string;
            axesSum: string;
            axisEmpty: string;
            folderRequired: string;
            componentsSum: string;
            generic: string;
            saveFailed: string;
          };
          created: string;
          updated: string;
          cancel: string;
          saveEdit: string;
          saveCreate: string;
        };
        sectionState: {
          noMembers: string;
          notCalculated: string;
        };
      };
    };
    camporees: {
      list: {
        finding: string;
        findingNoneOpen: string;
        findingTotal: string;
        templates: string;
        newLocal: string;
        newUnion: string;
        tabsLabel: string;
        tabLocal: string;
        tabUnion: string;
        searchLabel: string;
        searchPlaceholder: string;
        rangeLabel: string;
        rangeUpcoming: string;
        rangePast: string;
        rangeAll: string;
        onlyThisPage: string;
        colName: string;
        colDates: string;
        colPlace: string;
        colRegistration: string;
        registration: {
          open: string;
          closed: string;
        };
        loadFailedTitle: string;
        emptyLocalTitle: string;
        emptyLocalDescription: string;
        emptyUnionTitle: string;
        emptyUnionDescription: string;
        noResultsTitle: string;
        noResultsDescription: string;
        clearFilters: string;
      };
      form: {
        sections: {
          data: string;
          dates: string;
          place: string;
          scope: string;
          orders: string;
        };
        noUnions: string;
        footerNote: string;
        perMember: string;
        ordersDescription: string;
        ordersSaveFailed: string;
        loadFailedTitle: string;
        ownersFailedTitle: string;
      };
      delete: {
        title: string;
        description: string;
        confirm: string;
      };
      registration: {
        closeConsequence: string;
      };
      pending: {
        membersTitle: string;
        clubsTitle: string;
        approve: string;
        reject: string;
        approveTitle: string;
        approveDescription: string;
        rejectTitle: string;
        rejectDescription: string;
        rejected: string;
        rejectFailed: string;
        emptyTitle: string;
        emptyDescription: string;
      };
      detail: {
        groupsLabel: string;
        viewsLabel: string;
      };
      views: {
        groups: {
          summary: string;
          registrations: string;
          money: string;
          program: string;
          scores: string;
        };
        withCount: string;
        views: {
          pending: string;
          members: string;
          clubs: string;
          payments: string;
          orders: string;
          merchandise: string;
          supplies: string;
          events: string;
          staff: string;
          judges: string;
          entry: string;
          results: string;
        };
      };
      errors: {
        members: string;
        clubs: string;
        payments: string;
        events: string;
        scores: string;
        pending: string;
      };
      summary: {
        kpiLabel: string;
        kpi: {
          clubs: string;
          enrolled: string;
          members: string;
          membersPending: string;
          collected: string;
          collectedOf: string;
          noCost: string;
          events: string;
          eventsScoring: string;
          unavailable: string;
        };
        pending: {
          title: string;
          members: string;
          clubs: string;
          payments: string;
          eventsWithoutJudge: string;
          none: string;
          assign: string;
          review: string;
          loadFailed: string;
        };
        deadlines: {
          title: string;
          clubs: string;
          members: string;
          payment: string;
          agenda: string;
          none: string;
          from: string;
          until: string;
        };
        data: {
          title: string;
          registration: string;
          closedAt: string;
        };
      };
    };
    camporeeEvents: {
      program: {
        filters: {
          search: string;
          searchPlaceholder: string;
          category: string;
          categoryAll: string;
          section: string;
          sectionAll: string;
          venue: string;
          venueAll: string;
          status: string;
          statusAll: string;
          clear: string;
        };
        categories: {
          espiritual: string;
          competencia: string;
          taller: string;
          ceremonial: string;
          social: string;
          logistico: string;
        };
        sections: {
          adventurers: string;
          pathfinders: string;
          master_guides: string;
        };
        statuses: {
          programado: string;
          publicado: string;
          en_curso: string;
          realizado: string;
          cancelado: string;
        };
        statusUnpublished: string;
        createEvent: string;
        summary: string;
        col: {
          time: string;
          event: string;
          venue: string;
          leader: string;
          points: string;
          status: string;
        };
        until: string;
        points: string;
        noLeader: string;
        dayCount: string;
        dayEmpty: string;
        addToDay: string;
        emptyTitle: string;
        emptyDescription: string;
        noResultsTitle: string;
        noResultsDescription: string;
        actions: {
          edit: string;
          cancel: string;
          delete: string;
        };
        cancelDialog: {
          title: string;
          description: string;
          confirm: string;
          back: string;
        };
        deleteDialog: {
          title: string;
          description: string;
          confirm: string;
        };
        cancelledToast: string;
        deletedToast: string;
      };
      form: {
        sections: {
          data: string;
          schedule: string;
          leader: string;
          points: string;
          attachments: string;
        };
        fields: {
          title: string;
          titlePlaceholder: string;
          description: string;
          category: string;
          eventType: string;
          eventTypePlaceholder: string;
          eventTypeHint: string;
          status: string;
          participants: string;
          participantsHint: string;
          venue: string;
          venueEmpty: string;
          venueCreateFirst: string;
          venueNone: string;
          venueCapacity: string;
          venueCreateNew: string;
          venueOpenForm: string;
          leaderHint: string;
          leaderMode: string;
          leaderUser: string;
          leaderExternal: string;
          leaderUserLabel: string;
          leaderUserPlaceholder: string;
          leaderNone: string;
          leaderExternalName: string;
          leaderExternalPlaceholder: string;
          leaderRole: string;
          leaderRolePlaceholder: string;
          honors: string;
          honorsHint: string;
          maxPoints: string;
          minPoints: string;
          minPointsOnlyPenalty: string;
          minPointsHint: string;
          penaltiesToggle: string;
          penaltiesToggleHint: string;
          penalties: string;
        };
        optional: string;
        errors: {
          title: string;
        };
        timeFormat: string;
        timeOrder: string;
        saveEdit: string;
        saveCreate: string;
        createNote: string;
        attachmentsCreateHint: string;
        dayLabel: string;
      };
      rubrics: {
        scoringTitle: string;
        scoringHint: string;
        scoringOn: string;
        scoringOff: string;
        sumMatch: string;
        sumUnder: string;
        sumOver: string;
        sumNone: string;
        colCriterion: string;
        colPoints: string;
        colActions: string;
        criterionAria: string;
        empty: string;
        addCriterion: string;
      };
      entry: {
        eventLabel: string;
        eventOption: string;
        fallbackHint: string;
        fallbackHintWithJudge: string;
        total: string;
        totalOf: string;
        overMax: string;
        submit: string;
      };
      results: {
        colSection: string;
        colPoints: string;
        colPercent: string;
        colCoverage: string;
        pointsOf: string;
        missing: string;
        orderHint: string;
      };
      judges: {
        removeTitle: string;
        removeDescription: string;
        removeConfirm: string;
      };
    };
    certYear: {
      certifications: {
        page: {
          title: string;
          listFinding: string;
          listLabel: string;
          listNote: string;
          loadFailed: string;
          emptyTitle: string;
          emptyText: string;
          programCrumb: string;
        };
        facts: {
          version: string;
          noVersion: string;
          durationRange: string;
          durationExact: string;
          durationMin: string;
          durationMax: string;
          structure: string;
          active: string;
          listLine: string;
          listLineNoVersion: string;
        };
        where: {
          field: string;
          ALL: string;
          DIVISION: string;
          UNION: string;
          LOCAL_FIELD: string;
          NONE: string;
        };
        links: {
          program: string;
          toQueue: string;
          toQueueCount: string;
          configure: string;
          noConfigure: string;
        };
        noVersion: string;
        figures: {
          label: string;
          revision: string;
          revisionLate: string;
          revisionNoneLate: string;
          participante: string;
          participanteSub: string;
          parado: string;
          paradoSub: string;
          ready: string;
          readySub: string;
          certified: string;
          certifiedSub: string;
        };
        controls: {
          fieldLabel: string;
          fieldAll: string;
          searchLabel: string;
          searchPlaceholder: string;
          activeFilter: string;
          clearFilter: string;
        };
        situations: {
          revision: {
            label: string;
            hint: string;
          };
          participante: {
            label: string;
            hint: string;
          };
          parado: {
            label: string;
            hint: string;
          };
          avanzando: {
            label: string;
            hint: string;
          };
          cerrado: {
            label: string;
            hint: string;
          };
        };
        columns: {
          person: string;
          now: string;
          ended: string;
          progress: string;
          wait: string;
          lastMove: string;
          closedOn: string;
          status: string;
        };
        row: {
          progress: string;
          sent: string;
          days: string;
          since: string;
          late: string;
          noClub: string;
          open: string;
        };
        next: {
          ago: string;
          certified: string;
          withdrawn: string;
          expired: string;
          finalReview: string;
          approved: string;
          closeoutChanges: string;
          readyForCloseout: string;
          submittedOne: string;
          submittedMany: string;
          changesOne: string;
          changesMany: string;
          idle: string;
          notStarted: string;
          next: string;
          nextDraft: string;
          allDone: string;
        };
        status: {
          ENROLLED: string;
          IN_PROGRESS: string;
          READY_FOR_CLOSEOUT: string;
          SUBMITTED_FOR_FINAL_REVIEW: string;
          APPROVED: string;
          CERTIFIED: string;
          WITHDRAWN: string;
          EXPIRED: string;
          CHANGES_REQUESTED: string;
        };
        requirementStatus: {
          NOT_STARTED: string;
          DRAFT: string;
          SUBMITTED: string;
          CHANGES_REQUESTED: string;
          APPROVED: string;
        };
        states: {
          loading: string;
          loadFailed: string;
          emptyTitle: string;
          emptyText: string;
          noScopeTitle: string;
          noScopeText: string;
          noMatchTitle: string;
          noMatchText: string;
          clearAll: string;
          quiet: string;
        };
        sheet: {
          where: string;
          enrolledOn: string;
          enrolledOnNoVersion: string;
          sumLabel: string;
          approved: string;
          approvedValue: string;
          submitted: string;
          changes: string;
          unsent: string;
          attention: string;
          moduleHeading: string;
          moduleCount: string;
          untitledModule: string;
          untitledRequirement: string;
          loadFailed: string;
          closedNoDetail: string;
          noRequirements: string;
          openInQueue: string;
          footNote: string;
          req: {
            approvedOn: string;
            approvedComment: string;
            sentWaiting: string;
            sentChanges: string;
            changesOn: string;
            draft: string;
            notStarted: string;
            optional: string;
            commentOn: string;
          };
          closeout: {
            heading: string;
            proof: string;
            proofMissing: string;
            proofUploaded: string;
            proofReturned: string;
            final: string;
            finalWaiting: string;
            finalApproved: string;
            certificate: string;
            certificatePending: string;
            certificateIssued: string;
            chipMissing: string;
            chipUploaded: string;
            chipChanges: string;
            chipInReview: string;
            chipApproved: string;
            chipNotIssued: string;
            chipIssued: string;
          };
        };
        withdraw: {
          action: string;
          title: string;
          description: string;
          reasonLabel: string;
          reasonPlaceholder: string;
          confirm: string;
          done: string;
          blocked: {
            noPermission: string;
            SUBMITTED_FOR_FINAL_REVIEW: string;
            APPROVED: string;
            CERTIFIED: string;
            WITHDRAWN: string;
            EXPIRED: string;
          };
          errors: {
            notAbandonable: string;
            notFound: string;
            forbidden: string;
            failed: string;
          };
        };
        program: {
          title: string;
          versionPublished: string;
          versionLine: string;
          duration: string;
          back: string;
          boardHeading: string;
          colModule: string;
          colComplete: string;
          colSubmitted: string;
          colChanges: string;
          colStuck: string;
          moduleHeading: string;
          moduleRequirements: string;
          completeOf: string;
          completeUnknown: string;
          barLabel: string;
          stuckCount: string;
          nobodyStuck: string;
          mobileSub: string;
          mobileComplete: string;
          mobileStuck: string;
          foot: string;
          footRight: string;
          boardFailed: string;
          boardEmptyTitle: string;
          boardEmptyText: string;
          requirementsHeading: string;
          required: string;
          optional: string;
          requirementApproved: string;
          noModules: string;
          note: string;
        };
      };
    };
  };
  people: {
    clubs: {
      form: {
        stepData: string;
        stepSections: string;
        stepLocation: string;
      };
      edit: {
        lockedHint: string;
        activeHint: string;
      };
      import: {
        crumb: string;
        heading: string;
        stepFile: string;
        stepReview: string;
        stepResult: string;
        fileHeading: string;
        limits: string;
        errors: {
          fileTooLarge: string;
          fileType: string;
          tooManyRows: string;
        };
        reviewSummary: string;
        reviewHint: string;
        reviewAllReady: string;
        reviewTabs: string;
        tabErrors: string;
        tabAll: string;
        colReview: string;
        rowReady: string;
        chooseAnother: string;
        backToReview: string;
        importAnother: string;
        goToClubs: string;
        resultCreated: string;
        resultFailed: string;
        resultSkipped: string;
        colResult: string;
        colOpen: string;
      };
    };
    clubDetail: {
      tabsLabel: string;
      activation: {
        deactivate: string;
        reactivate: string;
        deactivateTitle: string;
        deactivateDescription: string;
        deactivateConfirm: string;
        reactivateTitle: string;
        reactivateDescription: string;
        reactivateConfirm: string;
        deactivateMenu: string;
        reactivateMenu: string;
      };
      tabs: {
        sectionsAndMembers: string;
        clubData: string;
        general: string;
        sections: string;
        members: string;
        reports: string;
        history: string;
      };
      facts: {
        members: string;
        sections: string;
        sectionsOf: string;
        souls: string;
      };
      status: {
        active: string;
        inactive: string;
      };
      general: {
        sectionsHeading: string;
        sectionsHint: string;
        noDescription: string;
        sectionActive: string;
        sectionInactive: string;
        director: string;
        noDirector: string;
        viewSection: string;
        edit: string;
        registered: string;
        section: string;
        meeting: string;
        actions: string;
        sectionActions: string;
        enableShort: string;
        mapLabel: string;
        openInMaps: string;
      };
      workspace: {
        pickerLabel: string;
        allClub: string;
        membersCount: string;
        activeSections: string;
        director: string;
        noDirector: string;
        readiness: string;
        readinessValue: string;
        noClasses: string;
        peopleUnit: string;
        membersUnit: string;
        allClubHint: string;
        boardBySection: string;
        toEnroll: string;
        toEnrollNoYear: string;
        activeSectionsOf: string;
      };
      members: {
        viewLabel: string;
        viewAll: string;
        viewBoard: string;
        viewMembers: string;
        investiture: string;
        peopleOnly: string;
        peopleCount: string;
        plainMember: string;
        emptyTitle: string;
        emptyDescription: string;
        search: string;
        searchPlaceholder: string;
        section: string;
        allSections: string;
        role: string;
        allRoles: string;
        onlyMembers: string;
        allClasses: string;
        classYear: string;
        classColumn: string;
        noResultsTitle: string;
        noResultsDescription: string;
        clearFilters: string;
        person: string;
        viewProfile: string;
        age: string;
        allShort: string;
        filterBySection: string;
        filterByClass: string;
        openProfile: string;
        peopleInSections: string;
      };
      reports: {
        annualName: string;
        emptyTitle: string;
        emptyDescription: string;
        report: string;
        status: string;
        created: string;
        open: string;
        downloadError: string;
        loadError: string;
        quarterShort: string;
        annualShort: string;
        closedOn: string;
        closedNoDate: string;
        updatesDaily: string;
        beforeClub: string;
        notStarted: string;
        noReport: string;
        openLead: string;
        openLeadHint: string;
        currentYear: string;
        registeredOn: string;
        pastorNote: string;
        monthly: {
          summaryTitle: string;
          bandLabel: string;
          legendLabel: string;
          chipLabel: string;
          openChip: string;
          downloadChip: string;
          unknownSection: string;
          deliveredCount: string;
          capturingDetail: string;
          loadError: string;
          state: {
            future: string;
            none: string;
            closedUndelivered: string;
          };
          lateDetail: string;
          emptyDetail: string;
          closedUndeliveredDetail: string;
          lateItem: string;
          lateLead: string;
          lateLeadMany: string;
          noneDelivered: string;
        };
        perSectionNote: string;
        sectionRowsLabel: string;
        sectionNote: {
          missing: string;
          only: string;
          since: string;
        };
        openSectionReport: string;
        downloadSectionReport: string;
        unknownSection: string;
        noYears: string;
      };
      history: {
        filteringLoaded: string;
        noResultsTitle: string;
        noResultsDescription: string;
        system: string;
        someone: string;
        aRole: string;
        events: {
          roleAssigned: string;
          roleUpdated: string;
          roleRevoked: string;
          directorSucceeded: string;
          directorScheduled: string;
          directorReplaced: string;
          directorCancelled: string;
          sectionCreated: string;
          feeChanged: string;
          soulsChanged: string;
          sectionUpdated: string;
          sectionEnabled: string;
          sectionDisabled: string;
          clubUpdated: string;
          clubDeactivated: string;
          clubReactivated: string;
          clubCreated: string;
        };
        today: string;
        yesterday: string;
        allChanges: string;
        filterType: string;
        chipAll: string;
        chipClub: string;
        changedTo: string;
        types: {
          role: string;
          section: string;
          club: string;
        };
      };
      assign: {
        title: string;
        context: string;
        person: string;
        searchPlaceholder: string;
        noCandidates: string;
        searchDirector: string;
        registeredTitle: string;
        registeredHint: string;
        registeredLoading: string;
        registeredEmpty: string;
        registeredError: string;
        registeredMore: string;
        currentClub: string;
        noClub: string;
        incompleteProfile: string;
        keepsClub: string;
        checking: string;
        classPlaceholder: string;
        failed: string;
        cancel: string;
        submit: string;
      };
      designate: {
        title: string;
        nextYearFallback: string;
        person: string;
        personPlaceholder: string;
        infoChosen: string;
        infoChosenNoCurrent: string;
        infoGeneric: string;
        reasonsIntro: string;
        reasonActive: string;
        reasonGuideMajor: string;
        reasonConsent: string;
        failed: string;
        cancel: string;
        replace: string;
        submit: string;
      };
      succeed: {
        title: string;
        description: string;
        descriptionNoYear: string;
        person: string;
        personPlaceholder: string;
        historyNote: string;
        failed: string;
        cancel: string;
        submit: string;
      };
      continuations: {
        title: string;
        titleNoYear: string;
        description: string;
        suggestedClass: string;
        classPending: string;
        close: string;
        submit: string;
        retry: string;
      };
      positions: {
        counselorsLoadError: string;
        revoke: string;
        assign: string;
        assignFor: string;
        revokeTitle: string;
        revokeDescription: string;
        revokeDescriptionNoYear: string;
        revokeConfirm: string;
      };
      sections: {
        annualEnrollmentYear: string;
        moreActions: string;
        enableFailed: string;
        empty: string;
        pickerLabel: string;
        missingHeading: string;
        coordinatorScope: string;
        disable: string;
        enable: string;
        positionsHeading: string;
        positionsHeadingNoYear: string;
        designationHeading: string;
        designationHeadingNoYear: string;
        designationChange: string;
        designationDesignate: string;
        unknownPerson: string;
        designationWillBe: string;
        designationWillBeNoYear: string;
        members: string;
        toEnroll: string;
        toEnrollNoYear: string;
        annualEnrollment: string;
        succeedNow: string;
        disableTitle: string;
        disableDescription: string;
        disableConfirm: string;
        yearFallback: string;
        offNotice: string;
      };
      moreActions: string;
      editClub: string;
    };
    activities: {
      screen: {
        subtitle: string;
        readOnly: string;
        newInSection: string;
        newActivity: string;
        pickClub: string;
        sectionsLabel: string;
        allSections: string;
        viewsLabel: string;
        viewSection: string;
        viewCalendar: string;
        viewList: string;
        periodLabel: string;
        kindQuarter: string;
        kindMonth: string;
        kindYear: string;
        quarterLabel: string;
        monthLabel: string;
        yearLabel: string;
        range: string;
        previous: string;
        next: string;
        today: string;
        typeLabel: string;
        allTypes: string;
        noType: string;
        searchLabel: string;
        missingChip: string;
        removeFilter: string;
        clearFilters: string;
        summaryLabel: string;
        wholeClub: string;
        activities: string;
        activitiesSub: string;
        withRoll: string;
        withRollSub: string;
        missing: string;
        missingSubOff: string;
        seeWhich: string;
        missingSubOn: string;
        seeAll: string;
        missingNoneAll: string;
        missingNoneYet: string;
        average: string;
        averageSub: string;
        averageNone: string;
        percent: string;
        blockActivities: string;
        blockMissing: string;
        blockAllTaken: string;
        blockAverage: string;
        periodActivities: string;
        upcomingTitle: string;
        upcomingOf: string;
        upcomingNone: string;
        scheduleOne: string;
        online: string;
        placeAndOnline: string;
        colDate: string;
        colActivity: string;
        colSection: string;
        colAttendance: string;
        tableCaption: string;
        showing: string;
        seeAllCount: string;
        countActivities: string;
        countMissing: string;
        report: string;
        reportPickSection: string;
        upcomingSoon: string;
        missingChipRow: string;
        todayAt: string;
        takeRoll: string;
        takeRollFor: string;
        correctRoll: string;
        ofExpected: string;
        countAria: string;
        sectionCountAria: string;
        series: string;
        jointAll: string;
        multiDay: string;
        rowLabel: string;
        viewDetail: string;
        viewSeries: string;
        monthsLabel: string;
        prevMonthOfYear: string;
        nextMonthOfYear: string;
        monthOfYear: string;
        monthCount: string;
        legendMissing: string;
        legendToday: string;
        calendarHeading: string;
        nothingThisMonth: string;
        calendarFoot: string;
        continues: string;
        eventAria: string;
        peekAttendees: string;
        stateUpcoming: string;
        stateToday: string;
        stateTaken: string;
        dayToday: string;
        dayEmpty: string;
        loadingCalendar: string;
        sortChange: string;
        orderDate: string;
        orderDateDesc: string;
        orderName: string;
        orderNameDesc: string;
        orderAttAsc: string;
        orderAttDesc: string;
        listFoot: string;
        resetSort: string;
        loading: string;
        emptyClubTitle: string;
        emptyClubSection: string;
        emptyClubCalendar: string;
        emptyClubList: string;
        emptyPeriodTitle: string;
        emptyPeriodText: string;
        emptyMissingTitle: string;
        emptyMissingText: string;
        emptyMissingFiltered: string;
        emptyFilteredTitle: string;
        emptyFilteredText: string;
        noSections: string;
        theClub: string;
        errorLoad: string;
        blockMembers: string;
        seriesWeekly: string;
        seriesEvery: string;
        nextWhere: string;
        nextWhereIn: string;
      };
      modalities: {
        inPerson: string;
        virtual: string;
        hybrid: string;
      };
      list: {
        edit: string;
        delete: string;
      };
      delete: {
        title: string;
        titleSession: string;
        body: string;
        bodyRoll: string;
        bodySeries: string;
        cancelFuture: string;
        confirm: string;
        confirmSession: string;
        error: string;
        deleted: string;
        deletedSession: string;
      };
      detail: {
        data: string;
        ofTotal: string;
        shareOfSection: string;
        nobodyExpected: string;
        peopleExpected: string;
        missingExpected: string;
        missed: string;
        ofPeopleExpected: string;
        summaryLabel: string;
        reportNote: string;
        seeExpected: string;
        peopleExpectedLabel: string;
        rollOnDay: string;
        missingTitle: string;
        todayTitle: string;
        missingText: string;
        todayText: string;
        nobodyCame: string;
        cameMissed: string;
        eachSectionHint: string;
        attendance: string;
        tabCame: string;
        tabMissed: string;
        nobodyPresent: string;
        nobodyMissed: string;
        moreActions: string;
        deleteSession: string;
        seriesSession: string;
        countsIn: string;
        date: string;
        time: string;
        type: string;
        createdBy: string;
        audienceGroup: string;
        participate: string;
        section: string;
        participateSub: string;
        forWhom: string;
        helpAll: string;
        helpBoard: string;
        helpClasses: string;
        classes: string;
        placeGroup: string;
        mode: string;
        place: string;
        openMap: string;
        meetLink: string;
        noLink: string;
        seriesGroup: string;
        rule: string;
        ruleText: string;
        thisSession: string;
        sessionOf: string;
        sessionIndependent: string;
        image: string;
        imageAlt: string;
        errorLoad: string;
      };
      series: {
        ruleWeekly: string;
        ruleInterval: string;
      };
      form: {
        titleNew: string;
        titleEdit: string;
        steps: {
          what: string;
          when: string;
        };
        name: string;
        description: string;
        section: string;
        type: string;
        classesLoading: string;
        image: string;
        time: string;
        seriesTooMany: string;
        seriesNone: string;
        seriesDates: string;
        modality: string;
        link: string;
        linkOptional: string;
        place: string;
        placeHint: string;
        placeHintPinned: string;
        cancel: string;
      };
      validation: {
        nameRequired: string;
        nameTooShort: string;
        typeRequired: string;
        sectionRequired: string;
        classesRequired: string;
        imageInvalid: string;
        dateRequired: string;
        endBeforeStart: string;
        untilRequired: string;
        untilBeforeStart: string;
        linkRequired: string;
        linkInvalid: string;
        placeRequired: string;
        pinRequired: string;
      };
      roll: {
        title: string;
        correct: string;
        count: string;
        markAll: string;
        unmarkAll: string;
        searchPlaceholder: string;
        searchLabel: string;
        showLabel: string;
        filterAll: string;
        filterMissing: string;
        filterPresent: string;
        hintFirst: string;
        hintReplace: string;
        cancel: string;
        save: string;
        saveError: string;
        rosterError: string;
        emptyRoster: string;
        noMatch: string;
        nobodyPresent: string;
        nobodyMissing: string;
        alsoIn: string;
        rsvpGoing: string;
        rsvpNotGoing: string;
        discardTitle: string;
        discardText: string;
        discardKeep: string;
        discardConfirm: string;
        sheetSub: string;
      };
      nextBar: {
        label: string;
        saved: string;
        savedWith: string;
        remaining: string;
        noneLeft: string;
        dismiss: string;
        next: string;
        nextSub: string;
      };
      report: {
        title: string;
        heading: string;
        registered: string;
        colDate: string;
        colActivity: string;
        colAttendees: string;
        jointTag: string;
        srUpcoming: string;
        srMissing: string;
        none: string;
        noteDash: string;
        noteJoint: string;
        noteDelete: string;
        close: string;
      };
      seriesSheet: {
        sub: string;
        rule: string;
        until: string;
        sessions: string;
        sessionsCount: string;
        independent: string;
        extendUntil: string;
        extendTooLate: string;
        extendNone: string;
        extendSummary: string;
        extendAdd: string;
        extendCancel: string;
        extended: string;
        extendError: string;
        loadError: string;
        sessionsTitle: string;
        thisSession: string;
        cancelFuture: string;
        extend: string;
        close: string;
        cancelTitle: string;
        cancelText: string;
        cancelKeep: string;
        cancelNo: string;
        cancelled: string;
      };
    };
    users: {
      list: {
        searchLabel: string;
        clearFilters: string;
        registeredOn: string;
        empty: {
          title: string;
          description: string;
          action: string;
        };
        noResults: {
          title: string;
          description: string;
        };
        error: {
          title: string;
          description: string;
        };
        rowActions: {
          view: string;
          resend: string;
          deactivate: string;
          resendSuccess: string;
          resendFailure: {
            alreadyAccepted: string;
            cooldown: string;
            unavailable: string;
            forbidden: string;
            notFound: string;
            generic: string;
            notApplicable: string;
          };
          deactivateTitle: string;
          deactivateDescription: string;
          deactivateConfirm: string;
          deactivateSuccess: string;
          deactivateFailed: string;
        };
        noEmailChip: string;
        noSection: string;
        noClub: string;
      };
      new: {
        personSummary: string;
        serverErrors: {
          emailTaken: string;
          emailInvalid: string;
          roleForbidden: string;
          localFieldRequired: string;
          invalidField: string;
        };
      };
      bulk: {
        description: string;
        stepLine: string;
        steps: {
          file: string;
          review: string;
          result: string;
        };
        file: {
          dropTitle: string;
          dropHint: string;
          choose: string;
          reading: string;
          templateHint: string;
        };
        fileErrors: {
          type: string;
          size: string;
          empty: string;
          tooMany: string;
          headers: string;
          read: string;
        };
        template: {
          roleSlug: string;
          roleLabel: string;
          needsLocalField: string;
          yes: string;
          country: string;
          union: string;
          localField: string;
          sheetUsers: string;
          sheetRoles: string;
          sheetLocations: string;
          failed: string;
        };
        review: {
          tabsLabel: string;
          tabErrors: string;
          tabAll: string;
          noErrorsTitle: string;
          noErrorsDescription: string;
          colRow: string;
          colPerson: string;
          colRole: string;
          colReview: string;
          ready: string;
          summary: string;
          note: string;
          skipNote: string;
          chooseAnother: string;
          submit: string;
          sending: string;
        };
        result: {
          tabsLabel: string;
          tabFailed: string;
          noFailedTitle: string;
          noFailedDescription: string;
          summary: string;
          skipped: string;
          backToUsers: string;
        };
        sendErrors: {
          forbidden: string;
          generic: string;
        };
        issues: {
          missingRequired: string;
          emailInvalid: string;
          duplicateEmail: string;
          roleUnknown: string;
          roleNotAllowed: string;
          localFieldRequired: string;
          countryUnknown: string;
          unionUnknown: string;
          localFieldUnknown: string;
          unionOutsideCountry: string;
          localFieldOutsideUnion: string;
          ambiguous: string;
          tooLong: string;
        };
        fields: {
          email: string;
          name: string;
          paternal_last_name: string;
          maternal_last_name: string;
          role: string;
        };
        catalogsError: {
          title: string;
          description: string;
        };
      };
    };
    userDetail: {
      tabsLabel: string;
      actions: {
        deactivate: string;
        reactivate: string;
      };
      deactivate: {
        title: string;
        description: string;
        confirm: string;
      };
      reactivate: {
        title: string;
        description: string;
        confirm: string;
      };
      access: {
        sectionTitle: string;
        sectionDescription: string;
        activeLabel: string;
        activeDescription: string;
      };
      errors: {
        rolesTitle: string;
        rolesDescription: string;
        postRegistrationTitle: string;
        postRegistrationDescription: string;
      };
      post: {
        stateComplete: string;
        stateInProgress: string;
        allDone: string;
        missing: string;
        stepProfilePicture: string;
        stepPersonalInfo: string;
        stepClubSelection: string;
        stepDone: string;
        stepWaived: string;
        onlyThePerson: string;
        forceStep: string;
        forceTitle: string;
        forceDescription: string;
        forceConfirm: string;
        readonlyNotice: string;
        invitationTitle: string;
      };
      status: {
        inactive: string;
        invitationPending: string;
        postRegistration: string;
        consentPending: string;
        active: string;
      };
      header: {
        moreActions: string;
        ageYears: string;
        minor: string;
        familyProfile: string;
      };
      summary: {
        club: string;
        noClub: string;
        noClubHint: string;
        class: string;
        classUnknown: string;
        noClass: string;
        noClassHint: string;
        account: string;
        familyAccount: string;
        registeredOn: string;
        accountGroup: {
          on: string;
          todo: string;
          off: string;
        };
        contact: string;
        contactViaGuardian: string;
        noContact: string;
        noContactHint: string;
      };
      investiture: {
        chipLabel: string;
        title: string;
        description: string;
        current: string;
        states: {
          IN_PROGRESS: string;
          SUBMITTED_FOR_VALIDATION: string;
          CLUB_APPROVED: string;
          COORDINATOR_APPROVED: string;
          FIELD_APPROVED: string;
          APPROVED: string;
          INVESTIDO: string;
          REJECTED: string;
          EXPIRED: string;
        };
      };
      tabs: {
        perfil: string;
        formacion: string;
        cuenta: string;
        historial: string;
        consentPending: string;
      };
      profile: {
        noEmail: string;
        noEmailFamily: string;
        healthTitle: string;
        healthHidden: string;
        healthLocked: string;
      };
      confidential: {
        label: string;
        hide: string;
        show: string;
        hiddenTitle: string;
        lockedTitle: string;
      };
      actionErrors: {
        outranked: string;
        selfDeactivate: string;
        invitationNotApplicable: string;
        forbidden: string;
        notFound: string;
        generic: string;
        mfaNotEnabled: string;
        noCredential: string;
        weakPassword: string;
      };
      history: {
        today: string;
        yesterday: string;
        system: string;
        aRole: string;
        loadMore: string;
        emptyTitle: string;
        emptyDescription: string;
        fields: {
          active: string;
          access_app: string;
          access_panel: string;
          approval_status: string;
        };
        events: {
          accountActivated: string;
          accountDeactivated: string;
          updatedFields: string;
          updated: string;
          approved: string;
          rejected: string;
          sessionRevoked: string;
          sessionsRevokedAll: string;
          mfaReset: string;
          passwordSet: string;
          roleAssigned: string;
          roleRevoked: string;
          familyAdultClaimIssued: string;
          familyAdultClaimRedeemed: string;
          familyMajorityFrozen: string;
          familyMajorityReleased: string;
          familyMajorityBackfillReleased: string;
          familyPendingGuardianThawed: string;
          familyReleaseCompleted: string;
          familyReleaseEmailSet: string;
          familyReleaseThawed: string;
          familyOther: string;
          generic: string;
        };
      };
      security: {
        sectionTitle: string;
        sectionDescription: string;
        blockedLabel: string;
        blocked: {
          self: string;
          outranked: string;
          territory: string;
        };
        loading: string;
        loadError: string;
        retry: string;
        password: {
          label: string;
          description: string;
          action: string;
          socialOnly: string;
          noMethod: string;
          dialogTitle: string;
          dialogDescription: string;
          field: string;
          generate: string;
          copy: string;
          hint: string;
          tooShort: string;
          tooLong: string;
          weak: string;
          cancel: string;
          save: string;
          doneTitle: string;
          doneDescription: string;
          closeSessions: string;
          done: string;
          saved: string;
          sessionsClosed: string;
        };
        mfa: {
          label: string;
          active: string;
          inactive: string;
          chipActive: string;
          chipInactive: string;
          action: string;
          confirmTitle: string;
          confirmDescription: string;
          confirm: string;
          done: string;
        };
        sessions: {
          label: string;
          count: string;
          none: string;
          action: string;
          confirmTitle: string;
          confirmDescription: string;
          confirm: string;
          done: string;
        };
      };
      personalEdit: {
        action: string;
        actionLabel: string;
        title: string;
        name: string;
        paternal: string;
        maternal: string;
        birthday: string;
        gender: string;
        genderUnset: string;
        genderM: string;
        genderF: string;
        baptism: string;
        baptismDate: string;
        familyNotice: string;
        emailNote: string;
        cancel: string;
        save: string;
        saved: string;
        saveFailed: string;
        errors: {
          required: string;
          tooLong: string;
          invalidDate: string;
          futureDate: string;
          baptismDateRequired: string;
        };
      };
      healthEdit: {
        action: string;
        actionLabel: string;
        title: string;
        description: string;
        blood: string;
        bloodUnset: string;
        allergies: string;
        diseases: string;
        medicines: string;
        search: string;
        noMatches: string;
        catalogEmpty: string;
        selected: string;
        severity: string;
        severityLevels: {
          leve: string;
          media: string;
          alta: string;
        };
        loading: string;
        loadError: string;
        retry: string;
        cancel: string;
        save: string;
        saved: string;
        otherAllergy: string;
        otherMedicine: string;
        otherRequired: string;
        saveFailed: string;
      };
    };
    community: Record<never, never>;
  };
  ops: {
    club: {
      context: {
        noClub: string;
        allSections: string;
        hintPick: string;
        current: string;
        colClub: string;
        colGroup: string;
        colSections: string;
        colOpen: string;
        noSections: string;
        listLabel: string;
      };
      finances: {
        description: {
          month: string;
          year: string;
          loading: string;
        };
        periodLabel: string;
        periodWholeYear: string;
        closedNotice: string;
        table: {
          colMovement: string;
          listLabel: string;
          receipts: string;
        };
        form: {
          kindLabel: string;
          income: string;
          expense: string;
          categoryHintIncome: string;
          categoryHintExpense: string;
          countsIn: string;
          changeMonth: string;
        };
        delete: {
          closedTitle: string;
          closedNotice: string;
        };
        clubList: {
          description: string;
          descriptionClean: string;
          loading: string;
        };
        consolidated: {
          description: string;
        };
      };
    };
    paymentOrders: {
      finding: {
        none: string;
        pending: string;
        pendingRead: string;
        oldest: string;
      };
      readOnly: {
        who: string;
        line: string;
      };
      tabs: {
        waiting: string;
        rejected: string;
        all: string;
      };
      queue: {
        search: string;
        searchPlaceholder: string;
        allPurposes: string;
        waitLate: string;
        clubFilter: string;
        allClubs: string;
        colClub: string;
        colDue: string;
        colDeadline: string;
        colReason: string;
        rejectedOn: string;
        colWait: string;
        colActions: string;
        view: string;
        wait: string;
        noResultsTitle: string;
        noResultsDescription: string;
        clearFilters: string;
        empty: {
          review: {
            title: string;
            description: string;
          };
          waiting: {
            title: string;
            description: string;
          };
          rejected: {
            title: string;
            description: string;
          };
          all: {
            title: string;
            description: string;
          };
        };
        footer: {
          count: string;
          oldestFirst: string;
          dueFirst: string;
          newestFirst: string;
          longWaits: string;
          openHint: string;
        };
      };
      sheet: {
        context: string;
        totalToConfirm: string;
        total: string;
        perBeneficiary: string;
        noVoucher: string;
        sameUploader: string;
        rejectAction: string;
        approveAction: string;
        rejectExplain: string;
        rejectLabel: string;
        rejectHint: string;
        rejectTooShort: string;
        approveTitle: string;
        approveDescription: string;
        consequence: {
          INSURANCE: string;
          CAMPOREE: string;
        };
        proofAttempt: string;
        proofCaption: string;
        proofCaptionBy: string;
        viewLarge: string;
        facts: {
          title: string;
          purpose: string;
          issued: string;
          expires: string;
          waiting: string;
          since: string;
          deadline: string;
          deadlineLeft: string;
          expired: string;
        };
        rejection: {
          current: string;
          previous: string;
          noReason: string;
          on: string;
          afterRejected: string;
          afterResubmitted: string;
        };
        why: {
          cannotApprove: string;
          ISSUED: string;
          PROOF_REJECTED: string;
          APPROVED: string;
          CANCELLED: string;
          EXPIRED: string;
        };
      };
    };
    materials: {
      print: {
        sheet: string;
        receipt: string;
        blocked: string;
        blockedHint: string;
      };
      form: {
        product: {
          createTitle: string;
          createDescription: string;
          editTitle: string;
          editDescription: string;
          stepBasics: string;
          stepSale: string;
          stepEdit: string;
          sku: string;
          skuPlaceholder: string;
          skuLocked: string;
          skuRequired: string;
          skuTaken: string;
          name: string;
          namePlaceholder: string;
          nameRequired: string;
          description: string;
          optional: string;
          localField: string;
          selectLocalField: string;
          localFieldRequired: string;
          program: string;
          selectProgram: string;
          programRequired: string;
          programs: {
            "1": string;
            "2": string;
            "3": string;
          };
          category: string;
          selectCategory: string;
          categoryRequired: string;
          price: string;
          priceMin: string;
          initialStock: string;
          active: string;
          activeHint: string;
          create: string;
          save: string;
          created: string;
          updated: string;
          createError: string;
          updateError: string;
        };
        category: {
          createTitle: string;
          createDescription: string;
          editTitle: string;
          editDescription: string;
          slug: string;
          slugPlaceholder: string;
          slugHint: string;
          slugLocked: string;
          slugRequired: string;
          slugFormat: string;
          slugTaken: string;
          name: string;
          namePlaceholder: string;
          nameRequired: string;
          icon: string;
          iconPlaceholder: string;
          iconHint: string;
          optional: string;
          order: string;
          active: string;
          activeHint: string;
          create: string;
          save: string;
          created: string;
          updated: string;
          createError: string;
          updateError: string;
        };
      };
    };
    resources: {
      title: string;
      context: {
        all: string;
        division: string;
        union: string;
        local_field: string;
        open: string;
        openPlace: string;
        yourTerritory: string;
      };
      actions: {
        categories: string;
        upload: string;
      };
      finding: {
        published: string;
        byTerritory: string;
        canChange: string;
        new30d: string;
        trash: string;
      };
      readOnly: {
        roleReads: string;
        system: string;
        otherTerritory: string;
        restoreOther: string;
        noDelete: string;
      };
      levels: {
        system: string;
        division: string;
        union: string;
        local_field: string;
      };
      levelsLower: {
        division: string;
        union: string;
        local_field: string;
      };
      types: {
        document: string;
        audio: string;
        image: string;
        video_link: string;
        text: string;
      };
      typesPlural: {
        all: string;
        document: string;
        audio: string;
        image: string;
        video_link: string;
        text: string;
      };
      toolbar: {
        search: string;
        searchPlaceholder: string;
        type: string;
        category: string;
        categoryAll: string;
        scope: string;
        clubType: string;
        any: string;
        sort: string;
        sortRecent: string;
        sortName: string;
        sortSize: string;
      };
      list: {
        view: string;
        viewPublished: string;
        viewDeleted: string;
        library: string;
        libraryOf: string;
        keysHint: string;
        colResource: string;
        colScope: string;
        colClubType: string;
        colUploaded: string;
        allClubs: string;
        noCategory: string;
        wholeSystem: string;
        textInApp: string;
        deletedBy: string;
        deletedUnknown: string;
        restore: string;
        restoreLabel: string;
        restored: string;
        restoreFailed: string;
        more: string;
        remaining: string;
        moreError: string;
        refreshError: string;
        errorTitle: string;
        emptyTitle: string;
        emptyCreator: string;
        emptyReader: string;
        emptyFilteredTitle: string;
        emptyFilteredText: string;
        emptyTrashTitle: string;
        emptyTrashText: string;
        emptyTrashFilteredTitle: string;
        emptyTrashFilteredText: string;
        clearFilters: string;
      };
      sheet: {
        loadingTitle: string;
        error: string;
        retry: string;
        goneTitle: string;
        goneText: string;
        file: string;
        link: string;
        content: string;
        noFile: string;
        textInApp: string;
        textChars: string;
        download: string;
        openLink: string;
        copyText: string;
        copied: string;
        copyFailed: string;
        downloadFailed: string;
        replace: string;
        replaceDrop: string;
        replaceHint: string;
        replaceNote: string;
        replaceNoteNoFile: string;
        replaced: string;
        replaceFailed: string;
        data: string;
        editData: string;
        editing: string;
        description: string;
        noDescription: string;
        category: string;
        clubType: string;
        type: string;
        scope: string;
        level: string;
        territory: string;
        seenBy: string;
        seenByBefore: string;
        clubs: string;
        peopleInApp: string;
        member: string;
        memberMeta: string;
        memberAria: string;
        memberSearch: string;
        memberLine: string;
        memberLineSystem: string;
        memberDeleted: string;
        record: string;
        uploadedBy: string;
        date: string;
        modified: string;
        noChanges: string;
        unknownPerson: string;
        deletedTitle: string;
        deletedText: string;
        deletedTextUnknown: string;
        save: string;
        saved: string;
        saveFailed: string;
        cancel: string;
        restore: string;
        delete: string;
      };
      edit: {
        title: string;
        titleRequired: string;
        description: string;
        optional: string;
        url: string;
        urlInvalid: string;
        text: string;
        textRequired: string;
        category: string;
        noCategory: string;
        clubType: string;
        allClubs: string;
        fixedNote: string;
      };
      file: {
        choose: string;
        remove: string;
        errors: {
          extension: string;
          extensionNone: string;
          size: string;
          type: string;
        };
        typeWord: {
          document: string;
          audio: string;
          image: string;
        };
        exts: {
          document: string;
          audio: string;
          image: string;
        };
      };
      delete: {
        title: string;
        description: string;
        action: string;
        done: string;
      };
      upload: {
        title: string;
        description: string;
        what: string;
        kindFile: string;
        kindLink: string;
        kindText: string;
        drop: string;
        acceptHint: string;
        fileRequired: string;
        url: string;
        urlPlaceholder: string;
        urlHint: string;
        scope: string;
        level: string;
        territory: string;
        targetsError: string;
        noTargets: string;
        categoriesFailed: string;
        cancel: string;
        submit: string;
        submitting: string;
        done: string;
        failed: string;
      };
      categories: {
        title: string;
        description: string;
        summary: string;
        new: string;
        name: string;
        nameRequired: string;
        descriptionLabel: string;
        optional: string;
        cancel: string;
        save: string;
        create: string;
        resources: string;
        noResources: string;
        inactive: string;
        edit: string;
        deactivate: string;
        activate: string;
        delete: string;
        created: string;
        saved: string;
        deactivated: string;
        activated: string;
        deleted: string;
        failed: string;
        deactivateTitle: string;
        deactivateText: string;
        deactivateAction: string;
        inUseTitle: string;
        inUseText: string;
        inUseAction: string;
        deleteTitle: string;
        deleteText: string;
        deleteAction: string;
        readOnlyUploader: string;
        readOnlyReader: string;
        noDelete: string;
        emptyTitle: string;
        emptyText: string;
        error: string;
        retry: string;
      };
    };
  };
  queues: {
    requests: {
      common: {
        tabs: {
          pending: string;
          approved: string;
          rejected: string;
          all: string;
        };
        tabsLabel: string;
        waiting: string;
        longWaitHint: string;
        search: {
          label: string;
        };
        columns: {
          wait: string;
          reviewed: string;
          status: string;
          actions: string;
        };
        review: string;
        view: string;
        rejectAction: string;
        unexpected: string;
        empty: {
          noResultsTitle: string;
          noResultsDescription: string;
          clearFilters: string;
          viewApproved: string;
        };
      };
      sheet: {
        close: string;
        back: string;
        reasonLabel: string;
        reasonHint: string;
        reasonTooShort: string;
        reasonTooLong: string;
        unexpected: string;
      };
      transfers: {
        title: string;
        finding: {
          unknown: string;
          longWait: string;
          pending: string;
          none: string;
        };
        search: {
          placeholder: string;
        };
        filters: {
          destination: string;
          allDestinations: string;
        };
        columns: {
          person: string;
          move: string;
          reason: string;
        };
        selectPage: string;
        selectRow: string;
        listLabel: string;
        bulk: {
          label: string;
          selected: string;
          approve: string;
          clear: string;
          done: string;
          failed: string;
          confirmTitle: string;
          confirmDescription: string;
          progress: string;
        };
        toasts: {
          approved: string;
          rejected: string;
        };
        error: {
          title: string;
          description: string;
        };
        empty: {
          pending: {
            title: string;
            description: string;
          };
          approved: {
            title: string;
            description: string;
          };
          rejected: {
            title: string;
            description: string;
          };
          all: {
            title: string;
            description: string;
          };
        };
        sheet: {
          title: string;
          sent: string;
          sentOnly: string;
          approve: string;
          commentLabel: string;
          commentHint: string;
          rejectConfirm: string;
          rejectAudience: string;
          from: string;
          to: string;
          changesTo: string;
          reason: string;
          outcome: string;
          reviewedBy: string;
          comment: string;
        };
      };
      membership: {
        memberConsentOnly: string;
        verifyAction: string;
        reviewAction: string;
        consentPending: string;
        columns: {
          mark: string;
        };
        sheet: {
          title: string;
          description: string;
          approve: string;
          rejectAction: string;
          rejectConfirm: string;
          rejectAudience: string;
          person: string;
          role: string;
          expires: string;
          guardianForm: string;
          guardianFormVerified: string;
          ageConfirm: {
            title: string;
            description: string;
            descriptionNoAge: string;
            checkbox: string;
            cancel: string;
            confirm: string;
          };
        };
        verify: {
          descriptionMemberOnly: string;
          title: string;
          description: string;
          rejectAction: string;
          rejectConfirm: string;
          rejectAudience: string;
          reviewedHint: string;
          approveHint: string;
        };
        coordinator: {
          verifyAction: string;
          allChip: string;
        };
      };
      enrollments: {
        error: {
          title: string;
          description: string;
        };
        viewApproved: string;
        sheet: {
          rejectAudience: string;
        };
      };
    };
    classes: {
      title: string;
      tabsLabel: string;
      tabs: {
        honors: string;
        classes: string;
        classesShort: string;
        instructors: string;
        resolved: string;
      };
      hints: {
        honors: string;
        classes: string;
        instructors: string;
        resolved: string;
      };
      empty: {
        honors: {
          title: string;
          text: string;
        };
        classes: {
          title: string;
          text: string;
        };
        instructors: {
          title: string;
          text: string;
        };
        resolved: {
          title: string;
          text: string;
        };
      };
      filteredEmpty: string;
      loadError: string;
      loading: string;
      finding: {
        waiting: string;
        in: string;
        everywhere: string;
        nothing: string;
        late: string;
        onTime: string;
        loading: string;
      };
      start: string;
      search: {
        label: string;
        placeholder: string;
      };
      filters: {
        field: string;
        fieldAll: string;
        club: string;
        clubAll: string;
        type: string;
        typeAll: string;
        clear: string;
      };
      columns: {
        section: string;
        honor: string;
        member: string;
        requirements: string;
        instructor: string;
        sent: string;
        class: string;
        requirement: string;
        files: string;
        change: string;
        proposed: string;
        what: string;
        decision: string;
        who: string;
      };
      requirementsDone: string;
      requirementsMissing: string;
      requirementsShort: string;
      fileCount: string;
      signedFormat: string;
      outsideApp: string;
      instead: string;
      insteadNobody: string;
      proposes: string;
      rowLabel: string;
      rowLabelResolved: string;
      kinds: {
        honor: string;
        class: string;
        proposal: string;
      };
      resolved: {
        approved: string;
        rejected: string;
      };
      instructor: {
        none: string;
        unnamed: string;
        external: string;
      };
      age: {
        noDeadline: string;
        pastDue: string;
        daysLeft: string;
      };
      bulk: {
        selectAll: string;
        selectRow: string;
        region: string;
        selected: string;
        clear: string;
        approve: string;
        confirmTitle: string;
        confirmText: string;
        done: string;
        partial: string;
        allFailed: string;
        error: string;
      };
      toast: {
        approved: {
          honor: string;
          class: string;
          proposal: string;
        };
        rejected: {
          honor: string;
          class: string;
          proposal: string;
        };
        nothingLeft: string;
      };
      reject: {
        title: string;
        label: string;
        frequent: string;
        reasons: {
          evidence: string;
          photos: string;
          unreadable: string;
        };
        placeholder: string;
        hint: string;
        error: string;
        cancel: string;
        start: string;
        confirm: string;
      };
      approve: {
        andNext: string;
        last: string;
      };
      viewer: {
        requirementCaption: string;
        general: string;
        format: string;
        backRequirements: string;
        backFiles: string;
      };
      files: {
        open: string;
        image: string;
        pdf: string;
        file: string;
        position: string;
        previous: string;
        next: string;
        unsupported: string;
        download: string;
        strip: string;
      };
      state: {
        late: string;
        sentOn: string;
        left: string;
        proposed: string;
        previouslyRejected: string;
      };
      history: {
        show: string;
        submitted: string;
        approved: string;
        rejected: string;
        by: string;
      };
      sheet: {
        decideError: string;
      };
      honorSheet: {
        requirements: string;
        doneOf: string;
        files: string;
        noRequirements: string;
        missingOne: string;
        missingMany: string;
        missingHelp: string;
        requirementSr: string;
        srDone: string;
        srNotMarked: string;
        notMarked: string;
        notNeeded: string;
        requirementFiles: string;
        doneWritten: string;
        doneNoFile: string;
        general: string;
        format: string;
        formatAside: string;
        data: string;
        how: string;
        howInApp: string;
        howExternal: string;
        externalNote: string;
        howUndecided: string;
        instructor: string;
        finished: string;
        category: string;
      };
      classSheet: {
        files: string;
        noFiles: string;
        data: string;
        class: string;
        module: string;
        club: string;
      };
      proposalSheet: {
        title: string;
        current: string;
        proposed: string;
        externalNote: string;
        data: string;
        approvedOn: string;
        category: string;
      };
      resolvedSheet: {
        approved: string;
        rejected: string;
        by: string;
        reason: string;
        requirement: string;
        class: string;
        approvedNote: string;
        rejectedNote: string;
      };
    };
    investitures: {
      list: {
        title: string;
        description: string;
        yearPlaceholder: string;
        windowLink: string;
        lead: {
          waiting: string;
          nobody: string;
          windowOpen: string;
          windowOpenNoCount: string;
          windowClosed: string;
          windowNotStarted: string;
          overdue: string;
        };
        tabs: {
          label: string;
          pending: string;
          resolved: string;
        };
        view: {
          label: string;
          agenda: string;
          section: string;
        };
        filters: {
          district: string;
          allDistricts: string;
          field: string;
          allFields: string;
          search: string;
          searchLabel: string;
        };
        columns: {
          logo: string;
          where: string;
          district: string;
          people: string;
          presented: string;
          investiture: string;
          result: string;
          resolved: string;
          action: string;
        };
        tableLabel: {
          pending: string;
          resolved: string;
        };
        cells: {
          toDecide: string;
          noPastor: string;
          youPastor: string;
          ago: string;
          noValue: string;
          decide: string;
          view: string;
          result: {
            invested: string;
            rejected: string;
            system: string;
            removed: string;
            closedYear: string;
          };
          resolvedOn: string;
        };
        day: {
          overdue: string;
          people: string;
          afterWindow: string;
          afterWindowClosed: string;
          rel: {
            today: string;
            tomorrow: string;
            yesterday: string;
            inDays: string;
            daysAgo: string;
          };
        };
        authors: {
          noPastor: string;
          fieldAndPastors: string;
          youAndField: string;
          otherAndPastors: string;
        };
        lines: {
          today: string;
          windowOpen: string;
          windowOpenNote: string;
          windowClosed: string;
          windowClosedNote: string;
        };
        hint: {
          move: string;
          open: string;
        };
        empty: {
          pendingTitle: string;
          pendingText: string;
          seeResolved: string;
          resolvedTitle: string;
          resolvedText: string;
          filteredTitle: string;
          filteredText: string;
          clearFilters: string;
        };
        error: {
          title: string;
        };
        access: {
          pastorNoDistrict: {
            title: string;
            description: string;
          };
          notAuthorizer: {
            title: string;
            titleConfigure: string;
            description: string;
            link: string;
          };
          noField: {
            title: string;
            description: string;
          };
          noYear: {
            title: string;
            description: string;
          };
        };
      };
      detail: {
        titleFallback: string;
        breadcrumbList: string;
        backToList: string;
        nav: {
          position: string;
          keys: string;
          prev: string;
          next: string;
        };
        noValue: string;
        header: {
          district: string;
          presented: string;
          people: string;
          resolvedChip: string;
          classes: string;
          classPending: string;
          classResolved: string;
        };
        lead: {
          people: string;
          firstSoon: string;
          first: string;
          firstPast: string;
          windowOpen: string;
          windowClosing: string;
          windowClosed: string;
          windowNotStarted: string;
          resolved: string;
        };
        rail: {
          label: string;
        };
        who: {
          title: string;
          list: string;
          you: string;
          youBare: string;
          field: string;
          fieldBare: string;
          fieldRole: string;
          pastorRole: string;
          noteWithPastors: string;
          noteAlone: string;
          settings: string;
        };
        window: {
          title: string;
          closesIn: string;
          closedSince: string;
          opensOn: string;
          meter: string;
          noteOpen: string;
          noteClosed: string;
          noteNotStarted: string;
        };
        preview: {
          title: string;
          empty: string;
          toOne: string;
          toInvestedMany: string;
          toRejectedMany: string;
          toBoard: string;
          rejectNote: string;
          actorFallback: string;
        };
        clubRole: {
          director: string;
          secretary: string;
          secretary_treasurer: string;
        };
        pending: {
          title: string;
          investAll: string;
          investAllToast: string;
          list: string;
          sub: {
            one: string;
            oneLate: string;
            many: string;
          };
        };
        person: {
          meta: string;
          metaLate: string;
          noClass: string;
          noName: string;
        };
        decision: {
          groupLabel: string;
          invest: string;
          reject: string;
        };
        comment: {
          add: string;
          label: string;
          placeholder: string;
          hint: string;
        };
        reject: {
          label: string;
          placeholder: string;
          hint: string;
          tooShort: string;
        };
        resolved: {
          title: string;
          list: string;
          by: {
            you: string;
            youNoDate: string;
            person: string;
            personNoDate: string;
            somebody: string;
            system: string;
            systemNoDate: string;
            removed: string;
            removedNoDate: string;
            closedYear: string;
            closedYearNoDate: string;
          };
          notes: {
            system: string;
            reason: string;
            comment: string;
          };
          quote: string;
          sharedDate: string;
          byMany: {
            you: string;
            youNoDate: string;
            person: string;
            personNoDate: string;
            somebody: string;
            system: string;
            systemNoDate: string;
            removed: string;
            removedNoDate: string;
            closedYear: string;
            closedYearNoDate: string;
          };
        };
        bar: {
          region: string;
          summary: string;
          confirm: string;
          needMark: string;
          needReason: string;
        };
        blocked: {
          closed: string;
          closedCanConfigure: string;
          closedAskField: string;
          closedNow: string;
          notStarted: string;
          notYours: string;
          yearClosed: string;
        };
        confirm: {
          title: string;
          invest: string;
          reject: string;
          none: string;
          irreversible: string;
          action: string;
        };
        after: {
          banner: string;
          toast: string;
          invested: string;
          rejected: string;
          system: string;
          next: string;
        };
        unapplied: {
          title: string;
          alreadyResolved: string;
          dismiss: string;
          unknownPerson: string;
        };
      };
      settings: {
        title: string;
        description: string;
        selectField: {
          title: string;
          description: string;
        };
        pastors: {
          description: string;
          nobodyAuthorizes: string;
          nobodyHelp: string;
          onlyInactiveHelp: string;
        };
      };
    };
    kit: {
      age: {
        today: string;
        yesterday: string;
        daysAgo: string;
        late: string;
        expiresIn: string;
        slaHint: string;
        lateHint: string;
        expiresHint: string;
      };
      finding: {
        loading: string;
        pending: string;
        in: string;
        late: string;
        sla: string;
      };
      sort: {
        label: string;
        old: string;
        due: string;
        new: string;
      };
      sheet: {
        previous: string;
        next: string;
        previousKey: string;
        nextKey: string;
        position: string;
      };
      columns: {
        sent: string;
      };
    };
  };
  access: {
    page: {
      forbiddenTitle: string;
      forbiddenDescription: string;
      unconfiguredTerritoryTitle: string;
      unconfiguredTerritoryDescription: string;
    };
    modal: {
      forbiddenDetail: string;
    };
  };
  nav: {
    palette: {
      title: string;
      description: string;
      placeholder: string;
      empty: string;
      generalGroup: string;
      shortcutHint: string;
    };
    indexes: {
      catalogsDescription: string;
      configurationDescription: string;
      sections: {
        geography: string;
        clubs: string;
        health: string;
        business: string;
        honors: string;
        camporees: string;
        local_field: string;
        investiture_setup: string;
        camporee_config: string;
        evaluation: string;
        system: string;
        security: string;
      };
    };
    sections: {
      overview: string;
      pending: string;
      clubs_members: string;
      operation: string;
      evaluation_events: string;
      catalogs: string;
      administration: string;
      clubs: string;
      validation: string;
      communications: string;
      requests_reports: string;
      members: string;
      operations: string;
      materials: string;
      campamentos: string;
    };
    items: {
      dashboard: string;
      users: string;
      catalogs_root: string;
      geography_countries: string;
      geography_territory: string;
      geography_unions: string;
      geography_local_fields: string;
      geography_districts: string;
      geography_churches: string;
      allergies: string;
      diseases: string;
      medicines: string;
      relationship_types: string;
      ecclesiastical_years: string;
      club_types: string;
      club_ideals: string;
      honor_categories: string;
      activity_types: string;
      resources: string;
      resources_all: string;
      resources_categories: string;
      rbac: string;
      rbac_permissions: string;
      rbac_roles: string;
      configuration: string;
      settings_system: string;
      settings_scoring: string;
      jobs_queues: string;
      clubs: string;
      camporees: string;
      camporees_local: string;
      camporees_union: string;
      classes: string;
      enrollments: string;
      honors: string;
      achievements: string;
      activities: string;
      finances: string;
      inventory: string;
      certifications: string;
      insurance: string;
      insurance_by_section: string;
      validation: string;
      sla: string;
      year_end: string;
      notifications: string;
      notifications_send: string;
      notifications_history: string;
      evidence_review: string;
      evidence_folders: string;
      annual_folders: string;
      annual_folders_templates: string;
      annual_folders_evaluate: string;
      annual_folders_rankings: string;
      annual_folders_ranking_config: string;
      annual_folders_categories: string;
      section_rankings: string;
      requests: string;
      requests_transfers: string;
      requests_membership: string;
      reports: string;
      reports_mine: string;
      reports_supervision: string;
      reports_quarterly: string;
      reports_annual: string;
      support_reports: string;
      member_of_month: string;
      catalog_classes: string;
      catalog_class_modules: string;
      catalog_class_sections: string;
      catalog_folders: string;
      catalog_folder_modules: string;
      catalog_folder_sections: string;
      catalog_finance_categories: string;
      catalog_inventory_categories: string;
      catalog_honors: string;
      catalog_master_honors: string;
      subgroup_overview: string;
      subgroup_geography: string;
      subgroup_health: string;
      subgroup_clubs_cat: string;
      subgroup_academics: string;
      subgroup_business: string;
      subgroup_honors_cat: string;
      materials_inbox: string;
      materials_receipts: string;
      materials_inventory: string;
      materials_categories: string;
      certificate_bulk_imports: string;
      honor_instructor_proposals: string;
      institutional_certificate_requests: string;
      coordination: string;
      coordinator_hub: string;
      app_members: string;
      app_club: string;
      app_units: string;
      app_grouped_class: string;
      app_section_investiture: string;
      app_investiture_authorizer: string;
      app_materials: string;
      app_materials_new: string;
      app_classes: string;
      supervision_hub: string;
      supervision_enrollments: string;
      supervision_folders: string;
      supervision_requests: string;
      supervision_operations: string;
      supervision_clubs: string;
      supervision_reports: string;
      supervision_annual_progress: string;
      supervision_union_camporees: string;
      supervision_union_camporee_approvals: string;
      supervision_union_camporee_orders: string;
      geography_divisions: string;
      audit_logs: string;
      insurance_config: string;
      payment_orders: string;
      certifications_reviews: string;
      service_credentials_review: string;
      club_enrollments_review: string;
      role_requirements: string;
      campamentos_plantillas: string;
      campamentos_pedidos_catalogo: string;
      campamentos_pedidos_bandeja: string;
      notifications_categories: string;
      catalogs_certifications: string;
      catalogs_camporee_event_types: string;
      admin_campamentos_config_local: string;
      admin_campamentos_config_union: string;
      admin_system_jobs_history: string;
      investiture_requests: string;
      investiture_settings: string;
      investiture_pastors: string;
      materials_collection: string;
    };
    sidebar: {
      requests_consent_verify: string;
      home: string;
      classes_honors: string;
      certificates: string;
      institutional_certificate_requests: string;
      certifications_reviews: string;
      clubs_evidence_folders_templates: string;
      requests_transfers: string;
      requests_membership: string;
      finances: string;
      club_inventory: string;
      investiture_authorization: string;
      investiture_requests: string;
      investiture_settings: string;
      validations: string;
      validations_investitures: string;
      certificate_bulk_imports: string;
      clubs_evidence_folders: string;
      clubs_evidence_folders_list: string;
      certifications: string;
      certifications_list: string;
      annual_folders: string;
      annual_folders_evaluate: string;
      annual_folders_rankings: string;
      annual_folders_ranking_config: string;
      annual_folders_categories: string;
      section_rankings: string;
      reports_list: string;
      reports_supervision: string;
      reports_quarterly: string;
      reports_annual: string;
      campamentos: string;
      campamentos_list: string;
      campamentos_list_local: string;
      campamentos_list_union: string;
      materials: string;
      materials_inbox: string;
      materials_catalog: string;
      resources_list: string;
      notifications_hub: string;
      notifications_history: string;
      admin_catalogs: string;
      catalogs_geography: string;
      catalogs_clubs: string;
      catalogs_club_ideals: string;
      catalogs_health: string;
      catalogs_business: string;
      catalogs_finance_categories: string;
      catalogs_inventory_categories: string;
      catalogs_honors: string;
      catalogs_honor_categories: string;
      catalogs_campamentos: string;
      admin_campamentos_config: string;
      admin_settings: string;
      admin_settings_scoring_categories: string;
      admin_system: string;
      admin_system_variables: string;
      admin_system_matrix: string;
    };
    breadcrumbs: {
      home: string;
      dashboard: string;
      users: string;
      catalogs: string;
      geography: string;
      countries: string;
      unions: string;
      "local-fields": string;
      districts: string;
      churches: string;
      allergies: string;
      diseases: string;
      medicines: string;
      "relationship-types": string;
      "ecclesiastical-years": string;
      "club-types": string;
      "club-ideals": string;
      "honor-categories": string;
      clubs: string;
      new: string;
      instances: string;
      camporees: string;
      classes: string;
      honors: string;
      activities: string;
      finances: string;
      inventory: string;
      certifications: string;
      insurance: string;
      notifications: string;
      folders: string;
      rbac: string;
      permissions: string;
      roles: string;
      matrix: string;
      support: string;
      coordination: string;
    };
    themeToggle: {
      switchToLight: string;
      switchToDark: string;
      switchTheme: string;
      cycleLabel: string;
      modes: {
        light: string;
        dark: string;
        system: string;
      };
    };
    a11y: {
      skipToContent: string;
      pendingCount: string;
      badgeNew: string;
      badgeSoon: string;
    };
    profile: string;
    logout: string;
    userMenu: string;
    adminPanel: string;
    commandPalette: {
      title: string;
      description: string;
      triggerLabel: string;
      placeholder: string;
      empty: string;
      general: string;
      searchAriaLabel: string;
    };
    activeContext: {
      noClub: string;
      noYear: string;
      clubLabel: string;
      yearLabel: string;
      clear: string;
      loading: string;
      unavailable: string;
      changeFailed: string;
      triggerLabel: string;
    };
  };
  permissions: {
    groups: {
      users: string;
      roles: string;
      clubs: string;
      units: string;
      member_of_month: string;
      scoring_categories: string;
      requests: string;
      user_certifications: string;
      user_folders: string;
      geography: string;
      catalogs: string;
      classes_honors: string;
      activities: string;
      camporees: string;
      validation: string;
      finances: string;
      inventory: string;
      reports: string;
      notifications: string;
      resources: string;
      system: string;
    };
  };
  coordination: {
    page: {
      title: string;
    };
    header: {
      fieldContext: string;
      fieldsCount: string;
      newZone: string;
      assign: string;
      readOnly: string;
      crumbsLabel: string;
      allSystem: string;
      divisionFallback: string;
      unionFallback: string;
    };
    tabs: {
      label: string;
      zones: string;
      people: string;
    };
    actions: {
      cancel: string;
    };
    coverage: {
      with: string;
      onlyAll: string;
      none: string;
    };
    status: {
      current: string;
      ending: string;
      endingToday: string;
      scheduled: string;
      ended: string;
    };
    zoneStatus: {
      active: string;
      inactive: string;
    };
    scope: {
      general: string;
      zone: string;
      section: string;
    };
    dates: {
      since: string;
      sinceUntil: string;
    };
    summary: {
      title: string;
      today: string;
      unconfigured: string;
      ofTotal: string;
      leadText: string;
      leadShort: string;
      barLabel: string;
      barEmpty: string;
      generalHolder: string;
      generalHolderUntil: string;
      generalOnlyAll: string;
      generalScheduled: string;
      generalNobody: string;
      generalNobodySections: string;
      assignGeneral: string;
      suggestGeneral: string;
      gapsTitle: string;
      allCovered: string;
      gapSections: string;
      gapScheduled: string;
      gapDistrict: string;
      footPeople: string;
      footToday: string;
      footSuggest: string;
      seePeople: string;
      setupUnassigned: string;
      nextZonesTitle: string;
      nextZonesText: string;
      nextZonesAction: string;
      nextAssignTitle: string;
      nextAssignText: string;
      nextAssignAction: string;
    };
    zone: {
      noDistricts: string;
      counts: string;
      changeDistricts: string;
      rename: string;
      deactivate: string;
      emptyDistricts: string;
      addDistricts: string;
      tableCaption: string;
      colType: string;
      colCoordinates: string;
      colSections: string;
      colStatus: string;
      slotAssign: string;
      nobody: string;
      showClubs: string;
      showClubsOnly: string;
      clubsCaption: string;
      colClub: string;
      colDistrict: string;
      noSection: string;
      ownSuffix: string;
    };
    groups: {
      free: string;
      freeCount: string;
      freeEmpty: string;
      addToZone: string;
      showEmptyDistricts: string;
      chipWith: string;
      chipOnlyAll: string;
      chipNone: string;
      own: string;
      ownCount: string;
      ownEmpty: string;
      assignSection: string;
      inactive: string;
      inactiveCount: string;
      inactiveHeld: string;
      inactiveNone: string;
      activate: string;
    };
    assignmentActions: {
      replace: string;
      editDates: string;
      terminate: string;
      withdraw: string;
      addScope: string;
      scoped: string;
    };
    territory: {
      title: string;
      leadText: string;
      withoutGeneral: string;
      allGeneral: string;
      withoutZones: string;
      attentionTitle: string;
      attentionNone: string;
      attentionGeneral: string;
      attentionZones: string;
      allOk: string;
      tableTitle: string;
      tableMeta: string;
      caption: string;
      colField: string;
      colZones: string;
      colFree: string;
      colWith: string;
      colNone: string;
      colGeneral: string;
      colOpen: string;
      noZones: string;
      nobody: string;
      since: string;
      unionGroup: string;
      emptyTitle: string;
      emptyDescription: string;
    };
    people: {
      looseTitle: string;
      looseCount: string;
      assignLoose: string;
      looseFoot: string;
      suggest: string;
      segLabel: string;
      current: string;
      previous: string;
      search: string;
      searchPlaceholder: string;
      kind: string;
      allKinds: string;
      colPerson: string;
      colCoordinates: string;
      colSections: string;
      colSince: string;
      colScope: string;
      colUntil: string;
      colStatus: string;
      colBy: string;
      currentCaption: string;
      previousCaption: string;
      noMatchTitle: string;
      noMatchText: string;
      noPreviousTitle: string;
      noPreviousText: string;
      noCurrentTitle: string;
      noCurrentText: string;
    };
    roleHelp: {
      text: string;
      link: string;
    };
    person: {
      general: string;
      coordinates: string;
      noneCurrent: string;
      sees: string;
      willSee: string;
      createdBy: string;
      createdByNoDate: string;
      replace: string;
      editDates: string;
      terminate: string;
      withdraw: string;
      seesToday: string;
      notYet: string;
      none: string;
      previous: string;
      previousRange: string;
      noEnd: string;
      addScope: string;
      close: string;
    };
    assign: {
      title: string;
      titleReplace: string;
      person: string;
      personPlaceholder: string;
      personSearch: string;
      personLoading: string;
      personError: string;
      retry: string;
      personEmpty: string;
      personDirects: string;
      personScopes: string;
      personFree: string;
      personFooter: string;
      personTruncated: string;
      scope: string;
      generalHint: string;
      zone: string;
      zonePlaceholder: string;
      noZones: string;
      zoneNoDistricts: string;
      clubType: string;
      clubTypePlaceholder: string;
      taken: string;
      club: string;
      clubPlaceholder: string;
      clubSearch: string;
      clubEmpty: string;
      clubSections: string;
      section: string;
      sectionPlaceholder: string;
      sectionFirst: string;
      samePerson: string;
      held: string;
      heldUntil: string;
      heldScheduled: string;
      replaceLabel: string;
      replaceHint: string;
      replaceHintScheduled: string;
      directorConflict: string;
      previewField: string;
      previewClubs: string;
      previewMore: string;
      previewNoDistricts: string;
      previewNone: string;
      start: string;
      startHint: string;
      end: string;
      endHint: string;
      submit: string;
      submitReplace: string;
      errors: {
        person: string;
        zone: string;
        clubType: string;
        club: string;
        section: string;
        start: string;
        dates: string;
        occupied: string;
      };
    };
    terminate: {
      title: string;
      text: string;
      impactNone: string;
      impactGeneral: string;
      impactOnlyAll: string;
      impactNobody: string;
      whenLabel: string;
      today: string;
      todayHint: string;
      other: string;
      otherHint: string;
      dateLabel: string;
      errorDate: string;
      confirm: string;
      withdrawTitle: string;
      withdrawText: string;
      withdrawConfirm: string;
    };
    editDates: {
      title: string;
      submit: string;
    };
    zoneForm: {
      createTitle: string;
      name: string;
      namePlaceholder: string;
      nameRequired: string;
      districts: string;
      districtsHint: string;
      inZone: string;
      createHint: string;
      createSubmit: string;
      renameTitle: string;
      save: string;
      districtsTitle: string;
      impactHolders: string;
      impactFree: string;
      districtsSubmit: string;
      addTitle: string;
      zone: string;
      newZone: string;
      newZoneHint: string;
      continue: string;
    };
    zoneToggle: {
      deactivateTitle: string;
      activateTitle: string;
      freed: string;
      nobody: string;
      liveOnlyAll: string;
      liveNobody: string;
      reversible: string;
      activateText: string;
      deactivate: string;
      activate: string;
    };
    suggest: {
      title: string;
      loading: string;
      loadError: string;
      nobody: string;
      intro: string;
      personLabel: string;
      proposed: string;
      preview: string;
      previewGap: string;
      submit: string;
      generalTaken: string;
    };
    toast: {
      assigned: string;
      replaced: string;
      withdrawn: string;
      ended: string;
      endsOn: string;
      datesSaved: string;
      zoneCreated: string;
      zoneRenamed: string;
      zoneDistricts: string;
      added: string;
      removed: string;
      and: string;
      districtAdded: string;
      zoneDeactivated: string;
      zoneDeactivatedEmpty: string;
      zoneActivated: string;
      generalAssigned: string;
    };
    errors: {
      zone_name_taken: string;
      zone_inactive: string;
      general_slot_taken: string;
      zone_type_slot_taken: string;
      section_slot_taken: string;
      user_local_field_mismatch: string;
      assignment_already_ended: string;
      district_local_field_mismatch: string;
      zone_local_field_mismatch: string;
      section_local_field_mismatch: string;
      invalid_date_range: string;
      district_already_in_active_zone: string;
      director_coordinator_same_section_conflict: string;
      user_missing_coordinator_role: string;
      invalid_coordinator_assignment_shape: string;
      generic: string;
    };
    load: {
      title: string;
      fieldsTitle: string;
    };
  };
  catalogs: {
    actions: {
      create: string;
      edit: string;
      empty_state: string;
    };
    fields: {
      timezone: string;
      timezoneHelp: string;
      name: string;
      description: string;
      active: string;
      abbreviation: string;
      code: string;
      start_date: string;
      end_date: string;
      country: string;
      union: string;
      local_field: string;
      district: string;
      division: string;
      club_type: string;
      honor_category: string;
      honor_image: string;
      material_url: string;
      skill_level: string;
      skill_level_format: string;
      approval: string;
      year: string;
      ideal: string;
      ideal_order: string;
    };
    entities: {
      countries: {
        title: string;
        singular: string;
        description: string;
      };
      unions: {
        title: string;
        singular: string;
        description: string;
      };
      "local-fields": {
        title: string;
        singular: string;
        description: string;
      };
      districts: {
        title: string;
        singular: string;
        description: string;
      };
      churches: {
        title: string;
        singular: string;
        description: string;
      };
      "honor-categories": {
        title: string;
        singular: string;
        description: string;
      };
      honors: {
        title: string;
        singular: string;
        description: string;
        assets: {
          imageLabel: string;
          materialLabel: string;
          upload: string;
          replace: string;
          uploading: string;
          imageHint: string;
          materialHint: string;
          urlPlaceholder: string;
          viewFile: string;
          previewAlt: string;
          typeError: string;
          sizeError: string;
          uploaded: string;
          uploadError: string;
        };
      };
      "relationship-types": {
        title: string;
        singular: string;
        description: string;
      };
      allergies: {
        title: string;
        singular: string;
        description: string;
      };
      diseases: {
        title: string;
        singular: string;
        description: string;
      };
      medicines: {
        title: string;
        singular: string;
        description: string;
      };
      "ecclesiastical-years": {
        title: string;
        singular: string;
        description: string;
      };
      "club-types": {
        title: string;
        singular: string;
        description: string;
      };
      "club-ideals": {
        title: string;
        singular: string;
        description: string;
      };
      "activity-types": {
        title: string;
        singular: string;
        description: string;
      };
      divisions: {
        title: string;
        singular: string;
        description: string;
      };
    };
    errors: {
      entity_not_supported: string;
      read_only_catalog: string;
      op_create_failed: string;
      op_update_failed: string;
      op_delete_failed: string;
      load_data_failed: string;
      forbidden_mutation: string;
    };
    actionErrors: {
      invalidForm: string;
      invalidId: string;
      noPermissionCreate: string;
      noPermissionUpdate: string;
      noPermissionDelete: string;
      createFailed: string;
      updateFailed: string;
      deleteFailed: string;
    };
    validation: {
      delete_target_not_identified: string;
      field_required: string;
      field_invalid: string;
      field_min: string;
      field_select: string;
    };
    success: {
      op_create_title: string;
      op_create_description: string;
      op_update_title: string;
      op_update_description: string;
      op_delete_title: string;
      op_delete_description: string;
    };
    crudPage: {
      readOnly: string;
      noRecords: string;
      noResults: string;
      noResultsDesc: string;
      clearFilters: string;
      colStatus: string;
      colActions: string;
      statusActive: string;
      statusInactive: string;
      editRecord: string;
      deleteRecord: string;
      listOf: string;
      selectPlaceholder: string;
      edit: string;
      delete: string;
      editItem: string;
      deleteItem: string;
      saving: string;
      saveChanges: string;
      create: string;
    };
    deleteDialog: {
      title: string;
      description: string;
      cancel: string;
      delete: string;
      deleting: string;
    };
    filterBar: {
      removeFilter: string;
      of: string;
      records: string;
      recordsCount: string;
      statusAll: string;
      statusActive: string;
      statusInactive: string;
      filtersOf: string;
      searchIn: string;
      searchPlaceholder: string;
      filterByStatus: string;
      clearAllFilters: string;
      clear: string;
      activeFilters: string;
      filtersLabel: string;
      statusPlaceholder: string;
      activeFilterBadge: string;
      searchChip: string;
      clubTypeAll: string;
    };
    honorCategories: {
      pageTitle: string;
      pageDescription: string;
      createCategory: string;
      filtersTitle: string;
      filtersSubtitle: string;
      filterName: string;
      filterNamePlaceholder: string;
      filterStatus: string;
      statusAll: string;
      statusActive: string;
      statusInactive: string;
      noResults: string;
      noResultsDesc: string;
      emptyTitle: string;
      emptyDesc: string;
      colCategory: string;
      colDescription: string;
      colHonorsCount: string;
      colStatus: string;
      colActions: string;
      fieldName: string;
      fieldDescription: string;
      fieldDescriptionPlaceholder: string;
      fieldActive: string;
      createDialogTitle: string;
      createDialogDesc: string;
      editDialogTitle: string;
      deleteDialogTitle: string;
      deleteDialogDesc: string;
      edit: string;
      delete: string;
      cancel: string;
      create: string;
      saveChanges: string;
      noPermissions: string;
    };
    phaseE: {
      filtersTitle: string;
      filtersSubtitle: string;
      filterName: string;
      filterNamePlaceholder2: string;
      filterStatus: string;
      statusAll: string;
      statusActive: string;
      statusInactive: string;
      noResults: string;
      noResultsDesc: string;
      emptyTitle: string;
      emptyDesc: string;
      colName: string;
      colDescription: string;
      colStatus: string;
      colActions: string;
      fieldName: string;
      fieldNamePlaceholder: string;
      fieldDescription: string;
      fieldDescriptionPlaceholder: string;
      fieldActive: string;
      create: string;
      createSubmit: string;
      createDialogTitle: string;
      createDialogDesc: string;
      editDialogTitle: string;
      editDialogDesc: string;
      deleteDialogTitle: string;
      deleteDialogDesc: string;
      edit: string;
      delete: string;
      cancel: string;
      saveChanges: string;
      noPermissions: string;
      colDuration: string;
      colAvailability: string;
      classConfigTitle: string;
      classConfigDescription: string;
      fieldAvailableFromYear: string;
      fieldAvailableFromAny: string;
      fieldAvailableUntilYear: string;
      fieldAvailableUntilNone: string;
      fieldMinDurationYears: string;
      fieldMaxDurationYears: string;
      colClubType: string;
      filterClubType: string;
      filterClubTypeAll: string;
      fieldClubType: string;
      fieldClubTypePlaceholder: string;
      clubTypeFallback: string;
      colClass: string;
      filterClass: string;
      filterClassAll: string;
      fieldClass: string;
      fieldClassPlaceholder: string;
      classFallback: string;
      colModule: string;
      filterModule: string;
      filterModuleAll: string;
      fieldModule: string;
      fieldModulePlaceholder: string;
      moduleFallback: string;
      viewDetail: string;
    };
    shared: {
      editActionTitle: string;
      deleteActionTitle: string;
      configureScoringTitle: string;
    };
    pages: {
      countries: {
        title: string;
        description: string;
        metadataTitle: string;
        entityLabel: string;
        loadError: string;
      };
      churches: {
        title: string;
        description: string;
        metadataTitle: string;
        entityLabel: string;
        loadError: string;
        listTitle: string;
        createTitle: string;
        editTitle: string;
        entityLabelPlural: string;
        fieldName: string;
        fieldDistrict: string;
        fieldActive: string;
        fieldNamePlaceholder: string;
        fieldDistrictPlaceholder: string;
        buttonCreate: string;
        buttonSave: string;
        buttonCancel: string;
        buttonDelete: string;
        emptyTitle: string;
        emptyDescription: string;
        deleteConfirmTitle: string;
        deleteConfirmDesc: string;
        backToList: string;
        validationName: string;
        validationDistrict: string;
        colName: string;
        colDistrict: string;
        colStatus: string;
        colActions: string;
        statusActive: string;
        statusInactive: string;
      };
      districts: {
        title: string;
        description: string;
        metadataTitle: string;
        entityLabel: string;
        loadError: string;
        listTitle: string;
        createTitle: string;
        editTitle: string;
        entityLabelPlural: string;
        fieldName: string;
        fieldLocalField: string;
        fieldActive: string;
        fieldNamePlaceholder: string;
        fieldLocalFieldPlaceholder: string;
        buttonCreate: string;
        buttonSave: string;
        buttonCancel: string;
        buttonDelete: string;
        emptyTitle: string;
        emptyDescription: string;
        deleteConfirmTitle: string;
        deleteConfirmDesc: string;
        backToList: string;
        validationName: string;
        validationLocalField: string;
        colName: string;
        colLocalField: string;
        colStatus: string;
        colActions: string;
        statusActive: string;
        statusInactive: string;
      };
      unions: {
        title: string;
        description: string;
        metadataTitle: string;
        entityLabel: string;
        loadError: string;
        listTitle: string;
        createTitle: string;
        editTitle: string;
        entityLabelPlural: string;
        fieldName: string;
        fieldAbbreviation: string;
        fieldCountry: string;
        fieldActive: string;
        fieldNamePlaceholder: string;
        fieldAbbreviationPlaceholder: string;
        fieldCountryPlaceholder: string;
        buttonCreate: string;
        buttonSave: string;
        buttonCancel: string;
        buttonDelete: string;
        emptyTitle: string;
        emptyDescription: string;
        deleteConfirmTitle: string;
        deleteConfirmDesc: string;
        backToList: string;
        validationName: string;
        validationAbbreviation: string;
        validationCountry: string;
        colName: string;
        colAbbreviation: string;
        colCountry: string;
        colStatus: string;
        colActions: string;
        statusActive: string;
        statusInactive: string;
      };
      unionsDetail: {
        back: string;
        tabInfo: string;
        tabScoringCategories: string;
        cardTitle: string;
        labelName: string;
        labelAbbreviation: string;
        labelCountry: string;
        labelStatus: string;
        statusActive: string;
        statusInactive: string;
      };
      localFields: {
        title: string;
        description: string;
        metadataTitle: string;
        entityLabel: string;
        loadError: string;
        listTitle: string;
        createTitle: string;
        editTitle: string;
        entityLabelPlural: string;
        fieldName: string;
        fieldAbbreviation: string;
        fieldUnion: string;
        fieldActive: string;
        fieldNamePlaceholder: string;
        fieldAbbreviationPlaceholder: string;
        fieldUnionPlaceholder: string;
        buttonCreate: string;
        buttonSave: string;
        buttonCancel: string;
        buttonDelete: string;
        emptyTitle: string;
        emptyDescription: string;
        deleteConfirmTitle: string;
        deleteConfirmDesc: string;
        backToList: string;
        validationName: string;
        validationAbbreviation: string;
        validationUnion: string;
        colName: string;
        colAbbreviation: string;
        colUnion: string;
        colStatus: string;
        colActions: string;
        statusActive: string;
        statusInactive: string;
      };
      localFieldsDetail: {
        back: string;
        tabInfo: string;
        tabScoringCategories: string;
        cardTitle: string;
        labelName: string;
        labelAbbreviation: string;
        labelUnion: string;
        labelStatus: string;
        statusActive: string;
        statusInactive: string;
      };
      activityTypes: {
        title: string;
        description: string;
        metadataTitle: string;
        entityLabel: string;
        loadError: string;
      };
      folderSections: {
        title: string;
        description: string;
        entityLabel: string;
        loadError: string;
      };
      folderModules: {
        title: string;
        description: string;
        entityLabel: string;
        loadError: string;
      };
      catalogFolders: {
        title: string;
        description: string;
        entityLabel: string;
        loadError: string;
      };
      classSections: {
        title: string;
        description: string;
        entityLabel: string;
        loadError: string;
      };
      certificationCatalog: {
        title: string;
        description: string;
        crudPendingTitle: string;
        crudPendingDescription: string;
        emptyTitle: string;
        emptyDescription: string;
        loadError: string;
        detailDescription: string;
        back: string;
        statusActive: string;
        statusInactive: string;
        structureTitle: string;
        eligibilityNote: string;
      };
      classModules: {
        title: string;
        description: string;
        entityLabel: string;
        loadError: string;
      };
      classes: {
        title: string;
        description: string;
        entityLabel: string;
        loadError: string;
      };
      root: {
        title: string;
        description: string;
        sectionGeography: string;
        sectionReference: string;
        readOnly: string;
        cardCountries: string;
        cardCountriesDesc: string;
        cardUnions: string;
        cardUnionsDesc: string;
        cardLocalFields: string;
        cardLocalFieldsDesc: string;
        cardDistricts: string;
        cardDistrictsDesc: string;
        cardChurches: string;
        cardChurchesDesc: string;
        cardAllergies: string;
        cardAllergiesDesc: string;
        cardDiseases: string;
        cardDiseasesDesc: string;
        cardMedicines: string;
        cardMedicinesDesc: string;
        cardRelationshipTypes: string;
        cardRelationshipTypesDesc: string;
        cardEcclesiasticalYears: string;
        cardEcclesiasticalYearsDesc: string;
        cardClubTypes: string;
        cardClubTypesDesc: string;
        cardClubIdeals: string;
        cardClubIdealsDesc: string;
        cardHonorCategories: string;
        cardHonorCategoriesDesc: string;
      };
      financeCategories: {
        title: string;
        description: string;
        entityLabel: string;
        loadError: string;
        typeLabel: string;
        typePlaceholder: string;
        typeIncome: string;
        typeExpense: string;
      };
      inventoryCategories: {
        title: string;
        description: string;
        entityLabel: string;
        loadError: string;
      };
      honorsCatalog: {
        title: string;
        description: string;
        entityLabel: string;
        loadError: string;
      };
      masterHonors: {
        title: string;
        description: string;
        entityLabel: string;
        loadError: string;
      };
      honorCategoriesList: {
        forbidden: string;
        loadError: string;
      };
      honorCategoriesDetail: {
        forbidden: string;
        pageTitle: string;
        backButton: string;
        categorySubtitle: string;
        active: string;
        inactive: string;
        cardGeneralTitle: string;
        infoId: string;
        infoName: string;
        infoHonorsCount: string;
        infoStatus: string;
        cardDescriptionTitle: string;
        noDescription: string;
        cardHonorsTitle: string;
        noHonors: string;
        tableId: string;
        tableName: string;
        tableLevel: string;
        tableStatus: string;
      };
      diseases: {
        title: string;
        description: string;
        metadataTitle: string;
        entityLabel: string;
        loadError: string;
      };
      clubTypes: {
        title: string;
        description: string;
        metadataTitle: string;
        entityLabel: string;
        loadError: string;
      };
      medicines: {
        title: string;
        description: string;
        metadataTitle: string;
        entityLabel: string;
        loadError: string;
      };
      clubIdeals: {
        title: string;
        description: string;
        metadataTitle: string;
        listTitle: string;
        createTitle: string;
        editTitle: string;
        entityLabel: string;
        entityLabelPlural: string;
        fieldName: string;
        fieldIdeal: string;
        fieldClubType: string;
        fieldIdealOrder: string;
        fieldActive: string;
        fieldNamePlaceholder: string;
        fieldIdealPlaceholder: string;
        fieldClubTypePlaceholder: string;
        buttonCreate: string;
        buttonSave: string;
        buttonCancel: string;
        buttonDelete: string;
        emptyTitle: string;
        emptyDescription: string;
        deleteConfirmTitle: string;
        deleteConfirmDesc: string;
        backToList: string;
        loadError: string;
        validationName: string;
        validationIdeal: string;
        validationClubType: string;
        validationIdealOrder: string;
        colName: string;
        colClubType: string;
        colIdealOrder: string;
        colStatus: string;
        colActions: string;
        statusActive: string;
        statusInactive: string;
        editActionTitle: string;
        deleteActionTitle: string;
      };
      allergies: {
        title: string;
        description: string;
        metadataTitle: string;
        entityLabel: string;
        loadError: string;
      };
      relationshipTypes: {
        title: string;
        description: string;
        metadataTitle: string;
        entityLabel: string;
        loadError: string;
      };
      ecclesiasticalYears: {
        title: string;
        description: string;
        metadataTitle: string;
      };
      camporeeEventTypes: {
        title: string;
        description: string;
        metadataTitle: string;
        listTitle: string;
        createTitle: string;
        editTitle: string;
        entityLabel: string;
        entityLabelPlural: string;
        fieldName: string;
        fieldDescription: string;
        fieldCode: string;
        fieldDisplayOrder: string;
        fieldActive: string;
        fieldNamePlaceholder: string;
        fieldDescriptionPlaceholder: string;
        fieldCodePlaceholder: string;
        buttonCreate: string;
        buttonSave: string;
        buttonCancel: string;
        buttonDelete: string;
        emptyTitle: string;
        emptyDescription: string;
        deleteConfirmTitle: string;
        deleteConfirmDesc: string;
        backToList: string;
        loadError: string;
        validationName: string;
        validationCode: string;
        colName: string;
        colCode: string;
        colDisplayOrder: string;
        colStatus: string;
        colActions: string;
        statusActive: string;
        statusInactive: string;
      };
    };
    masterHonors: {
      colRulesSummary: string;
      rulesSummaryNoRules: string;
      rulesTitle: string;
      fieldPhilosophy: string;
      fieldPhilosophyPlaceholder: string;
      fieldNotes: string;
      fieldNotesPlaceholder: string;
      fieldApplicabilityScope: string;
      scopeSelectPlaceholder: string;
      scopeAll: string;
      scopeSelected: string;
      warningRecalculate: string;
      fieldDivisions: string;
      rulesGroupsTitle: string;
      rulesGroupsDescription: string;
      buttonAddGroup: string;
      groupLabel: string;
      buttonRemoveGroup: string;
      fieldGroupType: string;
      groupTypeExplicit: string;
      groupTypeCategory: string;
      fieldMinimumRequired: string;
      validationMinTooHigh: string;
      fieldMinimumRequiredHint: string;
      fieldDisplayOrder: string;
      fieldGroupTitle: string;
      fieldGroupTitlePlaceholder: string;
      fieldGroupDescription: string;
      fieldGroupDescriptionPlaceholder: string;
      fieldActive: string;
      fieldHonorCategory: string;
      fieldHonorCategoryPlaceholder: string;
      optionsTitle: string;
      optionsDescription: string;
      buttonAddOption: string;
      noOptions: string;
      optionLabel: string;
      buttonRemoveOption: string;
      fieldOptionLabel: string;
      fieldOptionLabelPlaceholder: string;
      fieldOptionOrder: string;
      fieldOptionActive: string;
      fieldOptionHonorIds: string;
      noHonors: string;
      noGroups: string;
      recalculateNow: string;
      summaryGroupCount: string;
      summaryMinimumTotal: string;
    };
    gate: {
      forbiddenTitle: string;
      forbiddenDescription: string;
    };
    territory: {
      title: string;
      description: string;
      finding: string;
      superAdminOnly: string;
      emptyTitle: string;
      emptyBody: string;
      loading: string;
      columnsLabel: string;
      selectedLabel: string;
      kind: {
        unions: string;
        localFields: string;
        districts: string;
        churches: string;
      };
      pathSeparator: string;
      timezone: string;
      noTimezone: string;
      clubs: string;
      noClubs: string;
      edit: string;
      deactivate: string;
      reactivate: string;
      back: string;
      inColumn: string;
      showInactive: string;
      hideInactive: string;
      understood: string;
      deactivateTitle: string;
      deactivateConfirm: string;
      deactivating: string;
      cancel: string;
      effectKeep: string;
      blockedTitle: string;
      reactivateBlockedTitle: string;
      parentInactiveGeneric: string;
      timezoneReason: string;
      staleBlocked: string;
      levels: {
        unions: {
          column: string;
          singular: string;
          inactive: string;
          inactiveCount: string;
          new: string;
          newIn: string;
          noneUnder: string;
          addFirst: string;
          effect: string;
          reactivateHint: string;
          deactivatedToast: string;
          reactivatedToast: string;
          blocked: string;
          viewKids: string;
          showInactiveLabel: string;
          hideInactiveLabel: string;
        };
        localFields: {
          column: string;
          singular: string;
          inactive: string;
          inactiveCount: string;
          new: string;
          newIn: string;
          choose: string;
          noneUnder: string;
          addFirst: string;
          effect: string;
          reactivateHint: string;
          deactivatedToast: string;
          reactivatedToast: string;
          blocked: string;
          viewKids: string;
          parentInactive: string;
          showInactiveLabel: string;
          hideInactiveLabel: string;
        };
        districts: {
          column: string;
          singular: string;
          inactive: string;
          inactiveCount: string;
          new: string;
          newIn: string;
          choose: string;
          noneUnder: string;
          addFirst: string;
          effect: string;
          reactivateHint: string;
          deactivatedToast: string;
          reactivatedToast: string;
          blocked: string;
          viewKids: string;
          parentInactive: string;
          showInactiveLabel: string;
          hideInactiveLabel: string;
        };
        churches: {
          column: string;
          singular: string;
          inactive: string;
          inactiveCount: string;
          new: string;
          newIn: string;
          choose: string;
          noneUnder: string;
          addFirst: string;
          effect: string;
          reactivateHint: string;
          deactivatedToast: string;
          reactivatedToast: string;
          blocked: string;
          parentInactive: string;
          showInactiveLabel: string;
          hideInactiveLabel: string;
        };
      };
    };
    status: {
      tabsLabel: string;
      tabActive: string;
      tabInactive: string;
      categoryAll: string;
      findingActive: string;
      findingInactive: string;
      findingEmpty: string;
      superAdminOnly: string;
      newEntity: string;
      searchPlaceholder: string;
      listOf: string;
      emptyActiveTitle: string;
      emptyActiveHint: string;
      emptyInactiveTitle: string;
      noResultsFilters: string;
      noResultsTitle: string;
      clearSearch: string;
      edit: string;
      viewKids: string;
      deactivate: string;
      reactivate: string;
      deactivateTitle: string;
      effectDefault: string;
      effectKeep: string;
      reactivateHint: string;
      deactivateConfirm: string;
      deactivating: string;
      cancel: string;
      blockedTitle: string;
      blockedGeneric: string;
      blockedNoCount: string;
      understood: string;
      deactivatedToast: string;
      reactivatedToast: string;
      createdToast: string;
      updatedToast: string;
    };
    words: {
      "activity-types": {
        one: string;
        many: string;
        gender: string;
        blocked: string;
      };
      allergies: {
        one: string;
        many: string;
        gender: string;
        blocked: string;
        effect: string;
      };
      "camporee-event-types": {
        one: string;
        many: string;
        gender: string;
        blocked: string;
      };
      "class-modules": {
        one: string;
        many: string;
        gender: string;
      };
      "class-sections": {
        one: string;
        many: string;
        gender: string;
      };
      classes: {
        one: string;
        many: string;
        gender: string;
      };
      diseases: {
        one: string;
        many: string;
        gender: string;
      };
      "finance-categories": {
        one: string;
        many: string;
        gender: string;
      };
      "inventory-categories": {
        one: string;
        many: string;
        gender: string;
      };
      "master-honors": {
        one: string;
        many: string;
        gender: string;
      };
      medicines: {
        one: string;
        many: string;
        gender: string;
      };
      "relationship-types": {
        one: string;
        many: string;
        gender: string;
        blocked: string;
      };
      countries: {
        one: string;
        many: string;
        gender: string;
      };
      divisions: {
        one: string;
        many: string;
        gender: string;
      };
      "club-types": {
        one: string;
        many: string;
        gender: string;
        blocked: string;
      };
      "club-ideals": {
        one: string;
        many: string;
        gender: string;
      };
      "honor-categories": {
        one: string;
        many: string;
        gender: string;
        blocked: string;
      };
      honors: {
        one: string;
        many: string;
        gender: string;
      };
      unions: {
        one: string;
        many: string;
        gender: string;
      };
      "ecclesiastical-years": {
        one: string;
        many: string;
        gender: string;
        blocked: string;
      };
      districts: {
        one: string;
        many: string;
        gender: string;
      };
      churches: {
        one: string;
        many: string;
        gender: string;
      };
      "local-fields": {
        one: string;
        many: string;
        gender: string;
      };
    };
  };
  auth: {
    reset_password: {
      meta_title: string;
      brand_subtitle: string;
      title: string;
      description: string;
      password_label: string;
      confirm_label: string;
      policy_hint: string;
      show_password: string;
      hide_password: string;
      submit_idle: string;
      submit_loading: string;
      success_title: string;
      success_body: string;
      invalid_title: string;
      invalid_body: string;
      policy: {
        required: string;
        min_length: string;
        max_length: string;
        uppercase: string;
        lowercase: string;
        number: string;
        special: string;
      };
      errors: {
        mismatch: string;
        link_invalid: string;
        too_many_attempts: string;
        password_rejected: string;
        generic: string;
      };
      invitation: {
        title: string;
        description: string;
        submit_idle: string;
        submit_loading: string;
        success_title: string;
        success_body: string;
        invalid_title: string;
        invalid_body: string;
      };
    };
    verify_email: {
      meta_title: string;
      title: string;
      description: string;
      submit_idle: string;
      submit_loading: string;
      success_title: string;
      success_body: string;
      invalid_title: string;
      invalid_body: string;
      errors: {
        too_many_attempts: string;
        generic: string;
      };
    };
    login: {
      brand_subtitle: string;
      welcome_title: string;
      welcome_description: string;
      eyebrow: string;
      email_label: string;
      email_placeholder: string;
      password_label: string;
      submit_idle: string;
      submit_loading: string;
      show_password: string;
      hide_password: string;
      verse_reference: string;
      verse_text: string;
      brand_description: string;
      version_label: string;
      region_label: string;
      session_refresh_unavailable: string;
    };
    validation: {
      email_invalid: string;
      password_min: string;
      credentials_invalid: string;
    };
    errors: {
      invalid_credentials: string;
      connection: string;
      session_no_permissions: string;
      server_unavailable: string;
      too_many_attempts: string;
      generic_login: string;
      login_failed: string;
      profile_validation_failed: string;
      admin_role_required: string;
      denied_no_admin_role: string;
      denied_incomplete_registration: string;
      denied_inactive: string;
      denied_email_unconfirmed: string;
      denied_unauthorized: string;
      denied_default: string;
    };
  };
  clubs: {
    errors: {
      create_club_failed: string;
      update_club_failed: string;
      create_section_failed: string;
      update_section_failed: string;
      sync_section_failed: string;
      create_role_assignment_failed: string;
      create_class_assignment_failed: string;
      update_class_assignment_failed: string;
      revoke_class_assignment_failed: string;
      update_role_failed: string;
      remove_assignment_failed: string;
      club_created_no_id: string;
      club_created_sections_failed: string;
      deactivate_club_failed: string;
      reactivate_club_failed: string;
    };
    validation: {
      field_required: string;
      field_invalid: string;
      coordinates_incomplete: string;
      coordinates_invalid: string;
      club_name_required: string;
      club_type_required: string;
      club_type_invalid: string;
      souls_target_positive: string;
      fee_positive: string;
      section_status_invalid: string;
      no_changes: string;
      no_changes_section: string;
      user_id_required: string;
      role_required: string;
      ecclesiastical_year_invalid: string;
      member_not_identified: string;
      assignment_not_identified: string;
      assignment_remove_not_identified: string;
      bulk_row_invalid: string;
      sections_required: string;
      no_catalog_types: string;
    };
    success: {
      section_created: string;
      section_created_short: string;
      section_updated: string;
      assignment_created: string;
      class_assignment_created: string;
      class_assignment_updated: string;
      class_assignment_revoked: string;
      assignment_removed: string;
      role_updated: string;
      retry_failed_sections: string;
      section_toggled: string;
      club_updated: string;
      club_deactivated: string;
      club_reactivated: string;
    };
    fields: {
      local_field: string;
      district: string;
      church: string;
      ecclesiastical_year: string;
      version: string;
    };
    locationPicker: {
      searchLabel: string;
      searchPlaceholder: string;
      hint: string;
      noPin: string;
      clear: string;
      missingApiKey: string;
      loadFailed: string;
    };
    form: {
      labelName: string;
      labelDescription: string;
      labelAddress: string;
      labelLatitude: string;
      labelLongitude: string;
      coordinatesTitle: string;
    };
    create: {
      cardTitle: string;
      cancel: string;
      stepIncomplete: string;
      submitButton: string;
      placeholderName: string;
      placeholderDescription: string;
      placeholderLocalField: string;
      localFieldLockedHint: string;
      placeholderDistrict: string;
      placeholderDistrictParent: string;
      placeholderChurch: string;
      placeholderChurchParent: string;
      placeholderAddress: string;
      sectionsTitle: string;
      sectionsDescription: string;
      sectionToggleHint: string;
      sectionMasterGuidesHint: string;
      prerequisites: {
        title: string;
        contactAdmin: string;
        "local-fields": string;
        "club-types": string;
        districts: string;
        churches: string;
        go: {
          "local-fields": string;
          "club-types": string;
          districts: string;
          churches: string;
        };
      };
    };
    edit: {
      cardTitle: string;
      submitButton: string;
      placeholderSelect: string;
      labelActive: string;
      coordinatesHint: string;
    };
    sections: {
      description: string;
      labelName: string;
      placeholderName: string;
      labelSoulsTarget: string;
      labelFee: string;
      labelMeetingDay: string;
      placeholderMeetingDay: string;
      labelMeetingTime: string;
      createButton: string;
      saveButton: string;
      notCreated: string;
      cancelButton: string;
      addButton: string;
      editButton: string;
      activateButton: string;
      deactivateButton: string;
      statusActive: string;
      statusInactive: string;
      infoType: string;
      infoSectionId: string;
      infoCuota: string;
      infoMembers: string;
      daysOfWeek: {
        Monday: string;
        Tuesday: string;
        Wednesday: string;
        Thursday: string;
        Friday: string;
        Saturday: string;
        Sunday: string;
      };
      workspace: {
        eyebrow: string;
        title: string;
        lead: string;
        editSection: string;
        assignResponsible: string;
        tabSections: string;
        tabResponsables: string;
        tabHistory: string;
        searchSection: string;
        searchSectionPlaceholder: string;
        selectSectionPrompt: string;
        sectionDetailLead: string;
        responsiblesRuleTitle: string;
        responsiblesRuleLead: string;
        viewResponsibles: string;
        noSectionsForAssignments: string;
        searchAssignments: string;
        searchAssignmentsPlaceholder: string;
        filterClubType: string;
        filterAll: string;
        clearFilters: string;
        responsablesTitle: string;
        responsablesLead: string;
        loadingAssignments: string;
        emptyAssignments: string;
        exceptionalTag: string;
        colSection: string;
        colClass: string;
        colResponsible: string;
        colRole: string;
        colJustification: string;
        colAction: string;
        assignFormTitle: string;
        assignFormLead: string;
        labelSection: string;
        placeholderSection: string;
        labelResponsible: string;
        placeholderResponsible: string;
        labelClass: string;
        placeholderClass: string;
        labelResponsibility: string;
        labelExceptional: string;
        labelExceptionalShort: string;
        labelJustification: string;
        placeholderJustification: string;
        assignButton: string;
        formErrorRequired: string;
        formErrorJustification: string;
        saveAssignment: string;
        revokeAssignment: string;
        historyTitle: string;
        historyLead: string;
        loadingHistory: string;
        historyError: string;
        retry: string;
        historyEmptyTitle: string;
        historyEmptyLead: string;
        loadMore: string;
        responsibilityPrimary: string;
        responsibilityAssistant: string;
        responsibilitySubstitute: string;
        responsibilityFallback: string;
      };
    };
    detail: {
      fallbackTitle: string;
      description: string;
      back: string;
      stats: {
        membersLabel: string;
        membersSub: string;
        sectionsLabel: string;
        sectionsRegistered: string;
        sectionsActive: string;
        sectionsActiveOfRegistered: string;
        sectionsEmpty: string;
        soulsLabel: string;
        soulsSub: string;
        reportsLabel: string;
        reportsSub: string;
        reportsEmpty: string;
      };
      sidebar: {
        dash: string;
      };
      tabs: {
        general: string;
        sections: string;
        roles: string;
        reports: string;
        history: string;
      };
      general: {
        clubInfoTitle: string;
        labelName: string;
        labelStatus: string;
        labelAddress: string;
        labelDescription: string;
        labelLocalField: string;
        labelDistrict: string;
        labelChurch: string;
        labelSoulsTarget: string;
        labelFee: string;
        labelMembers: string;
        statusActive: string;
        statusInactive: string;
        noSections: string;
        noMembers: string;
        membersCount: string;
      };
      sections: {
        notCreated: string;
        directorLabel: string;
        noDirector: string;
        active: string;
        inactive: string;
        typeEyebrow: string;
        enableLabel: string;
        disableLabel: string;
        masterGuidesLockedHint: string;
        enableMissing: string;
        labelSoulsTarget: string;
        labelFee: string;
        noPermission: string;
        counselorsLabel: string;
        unassigned: string;
        designatedHeading: string;
        designateNextYear: string;
        replaceDesignation: string;
        noDesignation: string;
        designateHint: string;
        designateWindowHint: string;
        lastAttempt: string;
        designationBlock: {
          DIRECTOR_ALREADY_ACTIVE: string;
          CLUB_ROLE_GUIDE_MAJOR_REQUIRED: string;
          MR_CONSENT_NOT_VERIFIED: string;
        };
        successionHeading: string;
        successionHint: string;
        succeedNow: string;
        succeedConfirm: string;
        successorLabel: string;
        succeedCancel: string;
        succeedConfirmAction: string;
        continuationsHeading: string;
        continuationsHint: string;
        continuationsLoading: string;
        continuationsEmpty: string;
        continuationsClass: string;
        continuationsPathComplete: string;
        continuationsBlocked: string;
        continuationsBlockedReasons: {
          MR_CONSENT_NOT_VERIFIED: string;
        };
        continuationsSubmit: string;
        continuationsLoadError: string;
        continuationsSubmitError: string;
        continuationsResult: string;
      };
      roles: {
        clubRolesTitle: string;
        assignRoleTitle: string;
        assignRoleDescription: string;
        assignmentsTitle: string;
        counselorsTitle: string;
        assignCounselorTitle: string;
        assignCounselorDescription: string;
        counselorsListTitle: string;
        sectionLabel: string;
        memberLabel: string;
        roleLabel: string;
        classLabel: string;
        responsibilityLabel: string;
        assignRole: string;
        roleBlockedGuideMajorRequired: string;
        roleBlockedMemberInGmSection: string;
        roleEligibilityError: string;
        assignCounselor: string;
        noAssignments: string;
        noCounselors: string;
        loadingCounselors: string;
        responsibilityPrimary: string;
        responsibilityAssistant: string;
        responsibilitySubstitute: string;
      };
      reports: {
        annualTitle: string;
        quarterlyTitle: string;
        yearLabel: string;
        quarterLabel: string;
        statusLabel: string;
        createdLabel: string;
        emptyAnnual: string;
        emptyQuarterly: string;
        loadErrorAnnual: string;
        loadErrorQuarterly: string;
      };
      history: {
        title: string;
        description: string;
        filterSection: string;
        allEvents: string;
        allSections: string;
        loading: string;
        loadError: string;
        emptyTitle: string;
        emptyDescription: string;
        loadMore: string;
        byActor: string;
        action: {
          CREATED: string;
          UPDATED: string;
          DELETED: string;
        };
        entity: {
          club: string;
          club_section: string;
          class_counselor_assignment: string;
          role_assignment: string;
        };
      };
      actions: {
        missingFields: string;
        roleAssigned: string;
        roleAssignFailed: string;
        roleRevoked: string;
        roleRevokeFailed: string;
        counselorAssigned: string;
        counselorAssignFailed: string;
        counselorRevoked: string;
        counselorRevokeFailed: string;
        sectionCreated: string;
        sectionCreateFailed: string;
        invalidClubType: string;
        invalidSoulsTarget: string;
        invalidFee: string;
        invalidSectionStatus: string;
        sectionUpdated: string;
        sectionUpdateFailed: string;
        masterGuidesLocked: string;
      };
    };
    pages: {
      list: {
        title: string;
      };
      import: {
        title: string;
        description: string;
        back: string;
        uploadCardTitle: string;
        uploadCardDescription: string;
        downloadTemplate: string;
        chooseFile: string;
        reset: string;
        expectedHeadersTitle: string;
        matchHint: string;
        previewTitle: string;
        previewSummary: string;
        colName: string;
        colLocalField: string;
        colDistrict: string;
        colChurch: string;
        colStatus: string;
        colMessage: string;
        openClub: string;
        rowValid: string;
        rowInvalid: string;
        rowCreated: string;
        rowFailed: string;
        submitButton: string;
        resultTitle: string;
        resultSummary: string;
        resultForbidden: string;
        validation: {
          missingName: string;
          missingLocalField: string;
          missingDistrict: string;
          missingChurch: string;
          unknownLocalField: string;
          unknownDistrict: string;
          unknownChurch: string;
          districtOutsideLocalField: string;
          churchOutsideDistrict: string;
          coordinatesInvalid: string;
        };
        errors: {
          emptyWorkbook: string;
          noRows: string;
          missingHeaders: string;
          parseFailed: string;
        };
      };
      new: {
        title: string;
        description: string;
        back: string;
      };
      edit: {
        title: string;
        description: string;
      };
      validations: {
        title: string;
        description: string;
        emptyTitle: string;
        emptyDescription: string;
        tabs: {
          honors: string;
          sections: string;
          certificates: string;
        };
        sections: {
          submissions: string;
          submissionsHonorsHint: string;
          evidence: string;
          evidenceHonorsHint: string;
        };
        errors: {
          honors: string;
          generic: string;
        };
      };
    };
    a11y: {
      deleteClub: string;
      actionsMenu: string;
      viewDetailTitle: string;
      viewClub: string;
      editActionTitle: string;
      editClub: string;
      deleteActionTitle: string;
    };
    list: {
      title: string;
      tabsLabel: string;
      tabs: {
        all: string;
        needs_action: string;
        no_director: string;
        no_director_next_year: string;
        to_enroll: string;
        vacancies: string;
        late_report: string;
      };
      finding: {
        noDirectorNextYear: string;
        toEnroll: string;
      };
      place: {
        clubs: string;
        clubsAll: string;
        sections: string;
        members: string;
      };
      create: {
        button: string;
        menuLabel: string;
        import: string;
        adminOnly: string;
      };
      readOnly: {
        union: string;
        division: string;
        coordinator: string;
        pastor: string;
      };
      filters: {
        searchLabel: string;
        searchPlaceholder: string;
        district: string;
        districtAll: string;
        field: string;
        fieldAll: string;
      };
      card: {
        title: string;
        countActive: string;
        count: string;
        caption: string;
      };
      rowActions: {
        view: string;
        edit: string;
      };
      cols: {
        club: string;
        sections: string;
        members: string;
        next: string;
        open: string;
      };
      membersUnit: string;
      groups: {
        needs: string;
        ready: string;
        inactive: string;
        show: string;
        hide: string;
      };
      chip: {
        no_director: string;
        no_director_next_year: string;
        to_enroll: string;
        to_enroll_noyear: string;
        vacancies: string;
        late_report: string;
        late_report_nodays: string;
        ready: string;
        inactive: string;
        noSections: string;
        more: string;
        sectionFallback: string;
      };
      sectionChip: {
        no_director: string;
        no_director_next_year: string;
        to_enroll: string;
        to_enroll_noyear: string;
        vacancies: string;
        late_report: string;
        late_report_nodays: string;
        ready: string;
      };
      empty: {
        needs_action: string;
        no_director: string;
        no_director_next_year: string;
        to_enroll: string;
        vacancies: string;
        late_report: string;
        all: string;
        nothingPending: string;
        filtered: string;
        clear: string;
        seeAll: string;
        late_report_nomonth: string;
      };
      noClubs: {
        title: string;
        default: string;
        field: string;
        coordinator: string;
        pastor: string;
      };
      error: {
        title: string;
        description: string;
        retry: string;
      };
      loading: string;
      sheet: {
        sections: string;
        membersCount: string;
        director: string;
        vacant: string;
        nextContinues: string;
        nextNone: string;
        nextDesignated: string;
        nextBlocked: string;
        toEnroll: string;
        toEnrollValue: string;
        toEnrollNone: string;
        report: string;
        reportSent: string;
        reportLate: string;
        reportPending: string;
        reportNone: string;
        inactiveSections: string;
        noActiveTitle: string;
        noActiveText: string;
        coordinatorNote: string;
        previous: string;
        next: string;
        position: string;
        open: string;
        actions: {
          no_director: string;
          no_director_next_year: string;
          to_enroll: string;
          vacancies: string;
          deputy_director: string;
          secretary: string;
          treasurer: string;
          post: string;
        };
        reportEmpty: string;
        reportCapture: string;
        reportClosed: string;
      };
    };
  };
  dashboardHub: {
    title: string;
    description: string;
    stats: {
      registeredUsers: string;
      pendingApproval: string;
      totalInSystem: string;
      activeClubs: string;
      totalClubs: string;
      activeClubsStatus: string;
      camporees: string;
      activeEvents: string;
      honors: string;
      totalClasses: string;
      totalHonors: string;
    };
    recentUsers: {
      title: string;
      description: string;
      viewAll: string;
      noRole: string;
      loadError: string;
      deletedAccount: string;
      anonymizedAccount: string;
    };
    relativeDate: {
      today: string;
      yesterday: string;
      daysAgo: string;
      weeksAgo: string;
    };
    roleChart: {
      title: string;
      description: string;
      noRolesFound: string;
      basedOn: string;
      userCount: string;
      noRoleChip: string;
    };
    quickLinks: {
      title: string;
      users: string;
      usersDesc: string;
      clubs: string;
      clubsDesc: string;
      classes: string;
      classesDesc: string;
      honors: string;
      honorsDesc: string;
    };
    roleLabels: {
      superAdmin: string;
      admin: string;
      assistantAdmin: string;
      coordinator: string;
      pastor: string;
      user: string;
      director: string;
      deputyDirector: string;
      secretary: string;
      treasurer: string;
      counselor: string;
      instructor: string;
      member: string;
      noRole: string;
    };
    operations: {
      errors: {
        forbiddenDescription: string;
        scopeMissingTitle: string;
        scopeMissingDescription: string;
        notFoundDescription: string;
        rateLimitedDescription: string;
        authDescription: string;
        badRequestDescription: string;
        serverDescription: string;
        goToLogin: string;
      };
    };
    birthday: {
      title: string;
      message: string;
      bibleMessage: string;
      thanks: string;
      dismissToday: string;
    };
    home: {
      title: string;
      context: {
        label: string;
        allSystem: string;
        mySections: string;
        year: string;
        reports: string;
        noReports: string;
        computed: string;
        cached: string;
        backToMyScope: string;
        breadcrumb: string;
      };
      queues: {
        names: {
          transfers: string;
          membership: string;
          consentVerify: string;
          enrollments: string;
          classes: string;
          investitures: string;
          gm: string;
          certImports: string;
          certifications: string;
          counseling: string;
          folders: string;
        };
        groups: {
          requests: string;
          validations: string;
          certificates: string;
          folders: string;
        };
        parts: {
          honors: string;
          evidence: string;
          instructor_proposals: string;
          certification_requirements: string;
          certification_final: string;
        };
        late: string;
        oldest: string;
      };
      work: {
        title: string;
        meta: string;
        lead: string;
        leadEmpty: string;
        barLabel: string;
        linesTitle: string;
        clearTitle: string;
        clearText: string;
        foot: string;
        start: string;
        lateMeta: string;
        narrowLinesTitle: string;
        narrowClear: string;
        seeAll: string;
        none: string;
        pastorAsideTitle: string;
        pastorFoot: string;
        errorTitle: string;
        errorText: string;
      };
      board: {
        title: string;
        compactTitle: string;
        meta: string;
        metaEmpty: string;
        allEmpty: string;
      };
      territory: {
        title: string;
        childrenCount: string;
        childrenWord: string;
        metaOf: string;
        leadValue: string;
        leadText: string;
        leadTextNoMonth: string;
        barLabel: string;
        withGap: string;
        upToDate: string;
        figuresLabel: string;
        reportsOf: string;
        reportsNoMonth: string;
        operationalClubs: string;
        valueOf: string;
        linesTitle: string;
        clearTitle: string;
        clearText: string;
        rule: string;
        seeChildren: string;
        reasonReports: string;
        reasonNonOperational: string;
        allSystemInline: string;
        noClubs: string;
      };
      clubsField: {
        title: string;
        superviseTitle: string;
        leadText: string;
        ok: string;
        missing: string;
        nonOperational: string;
        barLabel: string;
        linesTitle: string;
        linesTitleMore: string;
        clearText: string;
        lineReports: string;
        lineNonOperational: string;
        seeAll: string;
      };
      sectionsField: {
        title: string;
        meta: string;
        leadText: string;
        idleClubs: string;
        leadTextNoMonth: string;
        withReport: string;
        withoutReport: string;
        barLabel: string;
        linesTitle: string;
        clearText: string;
        line: string;
        seeAll: string;
      };
      childrenTable: {
        title: string;
        meta: string;
        colName: string;
        colReports: string;
        colReportsNoMonth: string;
        colOperational: string;
        colGap: string;
        colDrill: string;
        clubs: string;
        withGap: string;
        upToDate: string;
        empty: string;
        noClubs: string;
        operationalShort: string;
      };
      clubsTable: {
        titleMine: string;
        titleSections: string;
        titleOf: string;
        meta: string;
        colClub: string;
        colReport: string;
        colReportNoMonth: string;
        colOperation: string;
        missing: string;
        sentOf: string;
        sent: string;
        operational: string;
        nonOperational: string;
        shown: string;
        showAll: string;
        showLess: string;
        empty: string;
      };
      band: {
        title: string;
        recognized: string;
        recognizedText: string;
        noFolder: string;
        barLabel: string;
        open: string;
        error: string;
      };
      more: {
        title: string;
        summary: string;
        figuresLabel: string;
        people: string;
        enrollments: string;
        activities: string;
        honors: string;
        classesTitle: string;
        chartLabel: string;
        chartSummary: string;
        legendLabel: string;
        classesEmpty: string;
      };
      pastorClubs: {
        title: string;
        text: string;
      };
      error: {
        title: string;
        note: string;
      };
    };
  };
  post_registration: {
    errors: {
      step_failed: string;
    };
    success: {
      step_completed: string;
    };
  };
  admin_users: {
    errors: {
      invalid_decision_title: string;
      invalid_decision_description: string;
      too_many_requests_title: string;
      too_many_requests_description: string;
      forbidden_title: string;
      forbidden_description: string;
      endpoint_unavailable_title: string;
      endpoint_unavailable_description: string;
      processing_title: string;
      unexpected_title: string;
      unexpected_description: string;
    };
    success: {
      user_approved_title: string;
      user_rejected_title: string;
      decision_recorded: string;
    };
  };
  notifications: {
    page: {
      title: string;
      description: string;
      new: string;
      tabSent: string;
      tabNotices: string;
      tabsLabel: string;
      system: string;
      yourTerritory: string;
      contextSent: string;
      contextSentSystem: string;
      contextNotices: string;
      contextNoticesSystem: string;
    };
    common: {
      queued: string;
      readOf: string;
      people: string;
      retry: string;
      notFoundTitle: string;
      notFoundText: string;
    };
    dest: {
      kind: {
        user: string;
        territory_role: string;
        all: string;
        club_section: string;
      };
      audience: {
        membership: string;
        board: string;
        counselors: string;
        parents: string;
      };
      audienceShort: {
        membership: string;
        board: string;
        counselors: string;
        parents: string;
      };
      audienceHint: {
        membership: string;
        board: string;
        counselors: string;
        parents: string;
      };
      system: string;
      allSystem: string;
      allIn: string;
      audienceOfType: string;
      territoryShort: string;
      clubSectionWho: string;
    };
    summary: {
      title: string;
      meta: string;
      lead: string;
      noneLead: string;
      empty: string;
      error: string;
      barLabel: string;
      read: string;
      unread: string;
      queued: string;
      asideNote: string;
      asideTitle: string;
      asideValue: string;
      finding: string;
    };
    toolbar: {
      search: string;
      searchPlaceholder: string;
      origin: string;
      originManual: string;
      originAll: string;
      originAuto: string;
      dest: string;
      destAny: string;
      destUser: string;
      destTerritory: string;
      destAll: string;
      destClubSection: string;
      date: string;
      days7: string;
      days30: string;
      days90: string;
      days0: string;
    };
    list: {
      titleManual: string;
      titleAll: string;
      titleAuto: string;
      keysHint: string;
      colNotification: string;
      colSentBy: string;
      colPeople: string;
      colRead: string;
      today: string;
      yesterday: string;
      dayCount: string;
      autoGroup: string;
      autoCount: string;
      autoSends: string;
      namesMore: string;
      system: string;
      automatic: string;
      unknownSender: string;
      more: string;
      remaining: string;
      moreError: string;
      refreshError: string;
      errorTitle: string;
      emptyTitle: string;
      emptySender: string;
      emptyReader: string;
      emptyFilteredTitle: string;
      emptyFilteredText: string;
      clearFilters: string;
      newAction: string;
    };
    send: {
      loadingTitle: string;
      subtitle: string;
      error: string;
      facts: {
        people: string;
        read: string;
        readSub: string;
        unread: string;
        withApp: string;
        inboxOnlySub: string;
        inboxOnly: string;
        status: string;
        queued: string;
        queuedSub: string;
      };
      queuedNote: string;
      message: string;
      fullMessage: string;
      who: string;
      rows: {
        to: string;
        whom: string;
        territory: string;
        section: string;
        sentBy: string;
      };
      unknownSender: string;
      byTerritory: string;
      byTerritoryMeta: string;
      readsLabel: string;
      unattributed: string;
      others: string;
      duplicate: string;
    };
    recipients: {
      title: string;
      count: string;
      search: string;
      searchPlaceholder: string;
      filter: string;
      all: string;
      read: string;
      unread: string;
      readAt: string;
      notRead: string;
      queued: string;
      noClub: string;
      emptyTitle: string;
      emptyText: string;
      clear: string;
      error: string;
      range: string;
      page: string;
      prev: string;
      next: string;
    };
    auto: {
      loadingTitle: string;
      subtitle: string;
      error: string;
      facts: {
        people: string;
        peopleSystem: string;
        peopleIn: string;
        read: string;
        unread: string;
      };
      what: string;
      rows: {
        notice: string;
        when: string;
        whom: string;
        category: string;
        mandatory: string;
      };
      mandatoryYes: string;
      preview: string;
      byTerritory: string;
      byTerritoryEmpty: string;
      readOf: string;
      unattributed: string;
      others: string;
      note: string;
      configure: string;
    };
    preview: {
      inbox: string;
      label: string;
      titlePlaceholder: string;
      bodyPlaceholder: string;
      badge: {
        personal: string;
        announcement: string;
        club: string;
        field: string;
        agenda: string;
        achievement: string;
        review: string;
        date: string;
        system: string;
      };
    };
    sources: {
      activities_created: {
        label: string;
        when: string;
        to: string;
      };
      activities_reminder: {
        label: string;
        when: string;
        to: string;
      };
      achievements_unlock: {
        label: string;
        when: string;
        to: string;
      };
      achievements_retroactive: {
        label: string;
        when: string;
        to: string;
      };
      master_honors_awarded: {
        label: string;
        when: string;
        to: string;
      };
      master_honors_recovered: {
        label: string;
        when: string;
        to: string;
      };
      master_honors_not_current: {
        label: string;
        when: string;
        to: string;
      };
      units_member_of_month: {
        label: string;
        when: string;
        to: string;
      };
      units_member_of_month_director: {
        label: string;
        when: string;
        to: string;
      };
      investiture_invested: {
        label: string;
        when: string;
        to: string;
      };
      investiture_rejected: {
        label: string;
        when: string;
        to: string;
      };
      validation_honor_approved: {
        label: string;
        when: string;
        to: string;
      };
      validation_honor_submitted: {
        label: string;
        when: string;
        to: string;
      };
      validation_honor_rejected: {
        label: string;
        when: string;
        to: string;
      };
      requests_transfer_created: {
        label: string;
        when: string;
        to: string;
      };
      requests_transfer_approved: {
        label: string;
        when: string;
        to: string;
      };
      requests_transfer_rejected: {
        label: string;
        when: string;
        to: string;
      };
      requests_assignment_created: {
        label: string;
        when: string;
        to: string;
      };
      requests_assignment_approved: {
        label: string;
        when: string;
        to: string;
      };
      requests_assignment_rejected: {
        label: string;
        when: string;
        to: string;
      };
      membership_requests_new_request: {
        label: string;
        when: string;
        to: string;
      };
      club_enrollments_reviewed: {
        label: string;
        when: string;
        to: string;
      };
      monthly_reports_reminder: {
        label: string;
        when: string;
        to: string;
      };
      finances_reminder: {
        label: string;
        when: string;
        to: string;
      };
      camporees_late_payment: {
        label: string;
        when: string;
        to: string;
      };
      camporees_late_enrollment: {
        label: string;
        when: string;
        to: string;
      };
      family_custody_transferred: {
        label: string;
        when: string;
        to: string;
      };
      family_evidence_uploaded: {
        label: string;
        when: string;
        to: string;
      };
      certificate_imports_reviewed: {
        label: string;
        when: string;
        to: string;
      };
      family_consent_form_uploaded: {
        label: string;
        when: string;
        to: string;
      };
      family_consent_returned: {
        label: string;
        when: string;
        to: string;
      };
      family_consent_verified: {
        label: string;
        when: string;
        to: string;
      };
      family_security: {
        label: string;
        when: string;
        to: string;
      };
      family_guardian_linked: {
        label: string;
        when: string;
        to: string;
      };
      family_teen_reminder: {
        label: string;
        when: string;
        to: string;
      };
      family_age_nudge: {
        label: string;
        when: string;
        to: string;
      };
      family_majority_notice: {
        label: string;
        when: string;
        to: string;
      };
      family_majority_released: {
        label: string;
        when: string;
        to: string;
      };
      family_majority_reminder: {
        label: string;
        when: string;
        to: string;
      };
      family_majority_frozen: {
        label: string;
        when: string;
        to: string;
      };
      family_majority_handover: {
        label: string;
        when: string;
        to: string;
      };
      insurance_deadline_reminder_d30: {
        label: string;
        when: string;
        to: string;
      };
      insurance_deadline_reminder_d7: {
        label: string;
        when: string;
        to: string;
      };
      insurance_deadline_reminder_d0: {
        label: string;
        when: string;
        to: string;
      };
      insurance_deadline_reminder_after: {
        label: string;
        when: string;
        to: string;
      };
      insurance_deadline_summary: {
        label: string;
        when: string;
        to: string;
      };
      system_alert_cron_failure: {
        label: string;
        when: string;
        to: string;
      };
    };
    categories: {
      activities: {
        name: string;
        description: string;
      };
      achievements: {
        name: string;
        description: string;
      };
      approvals: {
        name: string;
        description: string;
      };
      invitations: {
        name: string;
        description: string;
      };
      reminders: {
        name: string;
        description: string;
      };
      investiture: {
        name: string;
        description: string;
      };
      validation: {
        name: string;
        description: string;
      };
      requests: {
        name: string;
        description: string;
      };
      camporees: {
        name: string;
        description: string;
      };
    };
    notices: {
      findingOn: string;
      findingOnText: string;
      findingLegacy: string;
      seeSent: string;
      note: string;
      listTitle: string;
      keysHint: string;
      colCategory: string;
      colReach: string;
      colLastChange: string;
      colApp: string;
      legacyGroup: string;
      legacyHint: string;
      legacyNoApp: string;
      legacyArrives: string;
      reserved: string;
      moreSources: string;
      unknownActor: string;
      noChanges: string;
      switchLabel: string;
      appOn: string;
      appOff: string;
      readOnly: string;
      errorTitle: string;
      emptyTitle: string;
      emptyText: string;
      errors: {
        save: string;
      };
      sheet: {
        missingTitle: string;
        facts: {
          reach: string;
          reachSub: string;
          reachOff: string;
          sent30: string;
          sent30Sub: string;
          read: string;
        };
        switches: string;
        switchesMeta: string;
        app: string;
        appOnText: string;
        appOffText: string;
        default: string;
        defaultOnText: string;
        defaultOffText: string;
        readOnly: string;
        sources: string;
        sourcesMeta: string;
        sourcesEmpty: string;
        legacyTitle: string;
        legacyText: string;
        legacySources: string;
        legacyNow: string;
        history: string;
        historyMeta: string;
        historyEmpty: string;
        historyError: string;
        change: {
          appOn: string;
          appOff: string;
          defaultOn: string;
          defaultOff: string;
        };
        changeBy: string;
        unknownActor: string;
        affected: string;
      };
      confirm: {
        appOffTitle: string;
        appOffText: string;
        appOffConsequence: string;
        appOffConfirm: string;
        appOnTitle: string;
        appOnText: string;
        appOnConsequence: string;
        appOnConfirm: string;
        defaultOnTitle: string;
        defaultOnText: string;
        defaultOnConfirm: string;
        defaultOffTitle: string;
        defaultOffText: string;
        defaultOffConfirm: string;
        defaultConsequence: string;
        impactLoading: string;
        impactError: string;
        audit: string;
        done: {
          appOn: string;
          appOff: string;
          defaultOn: string;
          defaultOff: string;
        };
      };
    };
    compose: {
      title: string;
      description: string;
      to: string;
      kindHint: {
        user: string;
        territory_role: string;
        all: string;
      };
      person: {
        label: string;
        placeholder: string;
        hint: string;
        results: string;
        loading: string;
        empty: string;
        error: string;
        hasApp: string;
        noApp: string;
        change: string;
      };
      territory: string;
      territoryLevel: {
        system: string;
        division: string;
        union: string;
        local_field: string;
        club: string;
      };
      territoryPick: string;
      territoryAll: string;
      territoryError: string;
      territoryUnavailable: string;
      section: string;
      sectionAll: string;
      audience: string;
      allSystem: string;
      allIn: string;
      reach: string;
      reachError: string;
      titleLabel: string;
      titlePlaceholder: string;
      bodyLabel: string;
      bodyPlaceholder: string;
      bodyHint: string;
      preview: string;
      previewClamp: string;
      now: string;
      footerReach: string;
      cancel: string;
      send: string;
      sentToast: string;
      queuedToast: string;
      confirm: {
        title: string;
        description: string;
        action: string;
        to: string;
      };
      errors: {
        person: string;
        territory: string;
        title: string;
        body: string;
        invalid: string;
        failed: string;
        NOTIF_AUDIENCE_EMPTY: string;
        NOTIF_TARGET_OUT_OF_SCOPE: string;
        NOTIF_TARGET_NOT_FOUND: string;
        NOTIF_RECIPIENT_INACTIVE: string;
        NOTIF_BROADCAST_QUEUE_UNAVAILABLE: string;
        NOTIF_SEND_FORBIDDEN: string;
        ADMIN_USER_SCOPE_MISSING: string;
      };
    };
  };
  units: {
    errors: {
      create_failed: string;
      update_failed: string;
    };
    validation: {
      name_required: string;
      club_type_required: string;
      club_section_required: string;
      member_required: string;
      member_invalid: string;
    };
    fields: {
      captain: string;
      secretary: string;
      advisor: string;
      substitute_advisor: string;
    };
  };
  honors: {
    errors: {
      no_permission_create: string;
      no_permission_update: string;
      no_permission_delete: string;
      create_failed: string;
      update_failed: string;
      delete_failed: string;
      unexpected: string;
      approve_failed: string;
      save_approve_failed: string;
      reject_failed: string;
      delete_requirement_failed: string;
    };
    validation: {
      honor_name_required: string;
      field_invalid: string;
      no_changes: string;
      honor_not_identified: string;
    };
    crud: {
      pageTitle: string;
      pageDescription: string;
      createButton: string;
      filtersTitle: string;
      filtersSubtitle: string;
      filterNameLabel: string;
      filterNamePlaceholder: string;
      filterCategoryLabel: string;
      filterCategoryPlaceholder: string;
      filterCategoryAll: string;
      filterClubTypeLabel: string;
      filterClubTypePlaceholder: string;
      filterClubTypeAll: string;
      filterLevelLabel: string;
      filterLevelPlaceholder: string;
      filterLevelAll: string;
      filterLevelItem: string;
      filterStatusLabel: string;
      filterStatusPlaceholder: string;
      filterStatusAll: string;
      filterStatusActive: string;
      filterStatusInactive: string;
      emptyTitle: string;
      emptyDescription: string;
      emptyFilterTitle: string;
      emptyFilterDescription: string;
      tableHeaderHonor: string;
      tableHeaderCategory: string;
      tableHeaderClubType: string;
      tableHeaderLevel: string;
      tableHeaderStatus: string;
      tableHeaderActions: string;
      badgeActive: string;
      badgeInactive: string;
      editButton: string;
      editAriaLabel: string;
      deleteButton: string;
      actionsButton: string;
      noPermissionBanner: string;
      deleteDialogTitle: string;
      deleteDialogDescription: string;
      deleteDialogCancel: string;
      deleteDialogConfirm: string;
      deleteAriaLabel: string;
      actionsAriaLabel: string;
    };
    form: {
      submitCreate: string;
      submitEdit: string;
      cancelButton: string;
      sectionDataTitle: string;
      sectionResourcesTitle: string;
      nameLabel: string;
      namePlaceholder: string;
      descriptionLabel: string;
      descriptionPlaceholder: string;
      categoryLabel: string;
      categoryPlaceholder: string;
      clubTypeLabel: string;
      clubTypePlaceholder: string;
      levelLabel: string;
      masterHonorLabel: string;
      activeLabel: string;
      imageLabel: string;
      imagePlaceholder: string;
      materialLabel: string;
      materialPlaceholder: string;
      yearLabel: string;
      yearPlaceholder: string;
    };
    pages: {
      list: {
        loadError: string;
      };
      new: {
        title: string;
        description: string;
        backButton: string;
      };
      detail: {
        title: string;
        backButton: string;
        active: string;
        inactive: string;
        cardGeneralTitle: string;
        infoId: string;
        infoCategory: string;
        infoClubType: string;
        infoLevel: string;
        infoRequirements: string;
        infoMaterial: string;
        openMaterial: string;
        downloadMaterial: string;
        cardDescriptionTitle: string;
        noDescription: string;
      };
      edit: {
        title: string;
        description: string;
        backButton: string;
      };
      requirements: {
        title: string;
        addButton: string;
        backButton: string;
        errorTitle: string;
        retryButton: string;
        invalidIdError: string;
      };
      requirementsReview: {
        title: string;
        description: string;
        backToList: string;
        reviewItemTitle: string;
        pendingBadge: string;
        filterAllHonors: string;
        filterAllCategories: string;
        perPage: string;
        pageOf: string;
        showing: string;
        selectedCount: string;
        selectedCountPlural: string;
        approveSelected: string;
        rejectSelected: string;
        selectAll: string;
        selectRequirement: string;
        prevPage: string;
        nextPage: string;
        colHonor: string;
        colLabel: string;
        colText: string;
        colActions: string;
        reviewButton: string;
        emptyTitle: string;
        emptyDescription: string;
        errorTitle: string;
        retryButton: string;
        batchError: string;
        loadError: string;
      };
    };
    components: {
      requirementEdit: {
        referencePlaceholder: string;
      };
      requirementsTree: {
        needsReviewAriaLabel: string;
      };
      reviewSplitView: {
        openMaterialAriaLabel: string;
        referencePlaceholder: string;
      };
    };
  };
  honor_categories: {
    errors: {
      no_permission_create: string;
      no_permission_update: string;
      no_permission_delete: string;
      create_failed: string;
      update_failed: string;
      delete_failed: string;
    };
    validation: {
      name_required: string;
      no_changes: string;
      category_not_identified_update: string;
      category_not_identified_delete: string;
    };
  };
  rbac: {
    userSearchPlaceholder: string;
    errors: {
      create_permission_failed: string;
      update_permission_failed: string;
      forbidden_super_admin: string;
      create_role_failed: string;
      update_role_failed: string;
      deactivate_role_failed: string;
      sync_permissions_failed: string;
      assign_role_failed: string;
      remove_role_failed: string;
      assign_permission_failed: string;
      remove_permission_failed: string;
      load_user_permissions_failed: string;
      load_holders_failed: string;
      load_history_failed: string;
      load_direct_failed: string;
    };
    validation: {
      permission_name_required: string;
      permission_name_format: string;
      role_name_required: string;
      role_name_format: string;
      role_name_reserved: string;
      description_min_length: string;
      description_max_length: string;
      role_category_invalid: string;
      role_required: string;
      permission_required: string;
      user_id_required: string;
      uuid_invalid: string;
    };
    success: {
      permissions_updated: string;
    };
    toasts: {
      role_assigned: string;
      role_removed: string;
      permission_assigned: string;
      permission_removed: string;
      role_deactivated: string;
      role_created: string;
    };
    roleForm: {
      generalInfo: string;
      generalInfoDesc: string;
      editGeneralInfoDesc: string;
      roleName: string;
      roleNamePlaceholder: string;
      roleNameTitle: string;
      roleNameHint: string;
      roleNameImmutableTooltip: string;
      category: string;
      categoryGlobal: string;
      categoryClub: string;
      categoryImmutableTooltip: string;
      description: string;
      descriptionPlaceholder: string;
      descriptionHint: string;
      permissions: string;
      permissionsDesc: string;
      editPermissionsDesc: string;
      cancel: string;
      creating: string;
      createRole: string;
      saving: string;
      saveChanges: string;
      copyFrom: string;
      copyFromNone: string;
      copyFromOption: string;
      copyFromHint: string;
    };
    userRolesPanel: {
      title: string;
      subtitle: string;
      assignRole: string;
      emptyState: string;
      removeRoleTitle: string;
      removeSrOnly: string;
      assignDialogTitle: string;
      assignDialogDesc: string;
      searchPlaceholder: string;
      noMatchingRoles: string;
      noAvailableRoles: string;
      categoryLabel: string;
      cancel: string;
      removeDialogTitle: string;
      removeDialogDescPre: string;
      removeDialogDescPost: string;
      remove: string;
      administrativeGroup: string;
      operationalGroup: string;
      otherGroup: string;
      readOnlyNote: string;
    };
    pages: {
      root: {
        title: string;
        description: string;
        sectionPermissions: string;
        sectionPermissionsDesc: string;
        sectionRoles: string;
        sectionRolesDesc: string;
        sectionUserPermissions: string;
        sectionUserPermissionsDesc: string;
        sectionMatrix: string;
        sectionMatrixDesc: string;
      };
      matrix: {
        title: string;
        description: string;
        emptyTitle: string;
        emptyDescription: string;
        loadError: string;
        permissionColumn: string;
        searchPlaceholder: string;
        saveChanges: string;
        saving: string;
        saveSuccess: string;
        saveError: string;
        permissionAddedTitle: string;
        permissionRemovedTitle: string;
        permissionToastDesc: string;
        toggleError: string;
        dirtyBadge: string;
        categoryGlobal: string;
        categoryClub: string;
        discard: string;
        noMatches: string;
        noMatchesDesc: string;
        readOnlyBanner: string;
        fullScreen: string;
        otherGroup: string;
        requiresRoles: string;
        bundleUpdatedTitle: string;
        bundleUpdatedDesc: string;
        bundleChangesAdded: string;
        bundleChangesRemoved: string;
        bundleChangesMore: string;
        requiresCapability: string;
      };
      permissions: {
        title: string;
        description: string;
        loadError: string;
        emptyLoadTitle: string;
        readOnlyBanner: string;
      };
      userPermissions: {
        title: string;
        description: string;
        loadError: string;
        emptyLoadTitle: string;
      };
      roles: {
        title: string;
        description: string;
        newRole: string;
        loadError: string;
        emptyLoadTitle: string;
        emptyTitle: string;
        emptyDescription: string;
      };
      rolesNew: {
        title: string;
        description: string;
        backAriaLabel: string;
        loadError: string;
      };
    };
    permissionGroups: {
      users: string;
      roles: string;
      clubs: string;
      units: string;
      member_of_month: string;
      scoring_categories: string;
      requests: string;
      user_certifications: string;
      user_folders: string;
      geography: string;
      catalogs: string;
      classes_honors: string;
      activities: string;
      camporees: string;
      validation: string;
      finances: string;
      inventory: string;
      reports: string;
      notifications: string;
      resources: string;
      system: string;
      achievements: string;
      activity_types: string;
      allergies: string;
      attendance: string;
      award_categories: string;
      camporee_event_types: string;
      camporee_events: string;
      certifications: string;
      churches: string;
      class_modules: string;
      class_sections: string;
      classes: string;
      club_ideals: string;
      club_members: string;
      club_roles: string;
      club_sections: string;
      club_types: string;
      coordination: string;
      countries: string;
      dashboard: string;
      diseases: string;
      districts: string;
      ecclesiastical_years: string;
      emergency_contacts: string;
      "field-payment-orders": string;
      finance_categories: string;
      guardianship: string;
      health: string;
      honor_categories: string;
      honors: string;
      insurance: string;
      inventory_categories: string;
      local_fields: string;
      master_honors: string;
      materiales: string;
      medicines: string;
      member_ranking_weights: string;
      member_rankings: string;
      mom: string;
      permissions: string;
      post_registration: string;
      ranking_weights: string;
      rankings: string;
      registration: string;
      relationship_types: string;
      resource_categories: string;
      section_rankings: string;
      unions: string;
      user_honors: string;
      certifications_admin: string;
      audit: string;
    };
    permissions: {
      "users:read": string;
      "users:read_detail": string;
      "users:update_profile": string;
      "users:update_admin": string;
      "health:read": string;
      "health:update": string;
      "emergency_contacts:read": string;
      "emergency_contacts:update": string;
      "guardianship:read": string;
      "guardianship:update": string;
      "post_registration:read": string;
      "registration:complete": string;
      "roles:read": string;
      "permissions:read": string;
      "permissions:assign": string;
      "clubs:read": string;
      "clubs:create": string;
      "clubs:update": string;
      "clubs:delete": string;
      "club_sections:read": string;
      "club_sections:create": string;
      "club_sections:update": string;
      "club_roles:read": string;
      "club_roles:assign": string;
      "club_roles:revoke": string;
      "coordination:manage": string;
      "club_members:approve": string;
      "club_members:reject": string;
      "club_members:list_pending": string;
      "units:read": string;
      "mom:read": string;
      "mom:supervise": string;
      "mom:evaluate": string;
      "scoring_categories:read": string;
      "scoring_categories:manage": string;
      "requests:read": string;
      "requests:review": string;
      "user_certifications:read": string;
      "user_certifications:manage": string;
      "user_folders:read": string;
      "user_folders:manage": string;
      "achievements:read": string;
      "achievements:manage": string;
      "rankings:read": string;
      "rankings:recalculate": string;
      "ranking_weights:read": string;
      "ranking_weights:write": string;
      "member_rankings:read_self": string;
      "member_rankings:read_section": string;
      "member_rankings:read_club": string;
      "member_rankings:read_lf": string;
      "member_rankings:read_union": string;
      "member_rankings:read_division": string;
      "member_rankings:read_global": string;
      "member_ranking_weights:read": string;
      "member_ranking_weights:write": string;
      "section_rankings:read_club": string;
      "section_rankings:read_lf": string;
      "section_rankings:read_union": string;
      "section_rankings:read_division": string;
      "section_rankings:read_global": string;
      "award_categories:create": string;
      "award_categories:read": string;
      "award_categories:update": string;
      "award_categories:delete": string;
      "countries:read": string;
      "countries:create": string;
      "countries:update": string;
      "countries:delete": string;
      "unions:read": string;
      "unions:create": string;
      "unions:update": string;
      "unions:delete": string;
      "local_fields:read": string;
      "local_fields:create": string;
      "local_fields:update": string;
      "local_fields:delete": string;
      "churches:read": string;
      "churches:create": string;
      "churches:update": string;
      "churches:delete": string;
      "catalogs:read": string;
      "catalogs:create": string;
      "catalogs:update": string;
      "catalogs:delete": string;
      "classes:read": string;
      "classes:submit_progress": string;
      "classes:manage": string;
      "class_modules:manage": string;
      "class_sections:manage": string;
      "honors:read": string;
      "honors:create": string;
      "honors:update": string;
      "honors:delete": string;
      "master_honors:manage": string;
      "user_honors:submit": string;
      "user_honors:validate": string;
      "honor_categories:read": string;
      "honor_categories:create": string;
      "honor_categories:update": string;
      "honor_categories:delete": string;
      "folders:manage": string;
      "folder_modules:manage": string;
      "folder_sections:manage": string;
      "finance_categories:manage": string;
      "inventory_categories:manage": string;
      "activities:read": string;
      "activities:create": string;
      "activities:update": string;
      "activities:delete": string;
      "attendance:read": string;
      "attendance:manage": string;
      "camporees:read": string;
      "camporees:create": string;
      "camporees:update": string;
      "camporees:delete": string;
      "validation:submit": string;
      "validation:review": string;
      "validation:read": string;
      "finances:read": string;
      "finances:create": string;
      "finances:update": string;
      "finances:delete": string;
      "inventory:read": string;
      "inventory:create": string;
      "inventory:update": string;
      "inventory:delete": string;
      "notifications:send": string;
      "notifications:broadcast": string;
      "notifications:club": string;
      "reports:read": string;
      "reports:download": string;
      "dashboard:view": string;
      "resources:read": string;
      "resources:create": string;
      "resources:update": string;
      "resources:delete": string;
      "resource_categories:read": string;
      "resource_categories:create": string;
      "resource_categories:update": string;
      "resource_categories:delete": string;
      "ecclesiastical_years:read": string;
      "ecclesiastical_years:create": string;
      "ecclesiastical_years:update": string;
      "certifications:configure": string;
      "certifications:publish": string;
      "activity_types:read": string;
      "activity_types:create": string;
      "activity_types:update": string;
      "activity_types:delete": string;
      "allergies:read": string;
      "allergies:create": string;
      "allergies:update": string;
      "allergies:delete": string;
      "camporee_event_types:read": string;
      "camporee_event_types:create": string;
      "camporee_event_types:update": string;
      "camporee_event_types:delete": string;
      "camporee_events:read": string;
      "camporee_events:create": string;
      "camporee_events:update": string;
      "camporee_events:delete": string;
      "certifications:review": string;
      "role_requirements:manage": string;
      "service_credentials:review": string;
      "club_enrollments:validate": string;
      "certifications:certify": string;
      "club_ideals:read": string;
      "club_ideals:create": string;
      "club_ideals:update": string;
      "club_ideals:delete": string;
      "club_types:read": string;
      "club_types:create": string;
      "club_types:update": string;
      "club_types:delete": string;
      "diseases:read": string;
      "diseases:create": string;
      "diseases:update": string;
      "diseases:delete": string;
      "districts:read": string;
      "districts:create": string;
      "districts:update": string;
      "districts:delete": string;
      "field-payment-orders:read": string;
      "field-payment-orders:review": string;
      "field-payment-orders:configure": string;
      "insurance:read": string;
      "insurance:review": string;
      "insurance:configure": string;
      "materiales:read": string;
      "materiales:create": string;
      "materiales:configure": string;
      "materiales:approve": string;
      "materiales:deliver": string;
      "materiales:manage-inventory": string;
      "materiales:upload-receipt": string;
      "materiales:validate-receipt": string;
      "medicines:read": string;
      "medicines:create": string;
      "medicines:update": string;
      "medicines:delete": string;
      "relationship_types:read": string;
      "relationship_types:create": string;
      "relationship_types:update": string;
      "relationship_types:delete": string;
      "audit:read": string;
      "users:create": string;
      "users:bulk_create": string;
      "users:update": string;
      "classes:update": string;
      "classes:validate": string;
      "qr:issue_self": string;
      "qr:validate": string;
      "notifications:read_history": string;
      "units:create": string;
      "units:update": string;
      "units:delete": string;
      "ecclesiastical_years:delete": string;
      "insurance:create": string;
      "insurance:update": string;
      "evidence_folders:read": string;
      "evidence_folders:update": string;
      "annual_folder_templates:create": string;
      "annual_folder_templates:read": string;
      "annual_folder_templates:update": string;
      "annual_folder_templates:delete": string;
      "annual_folders:evaluate": string;
      "annual_folders:read": string;
      "annual_folders:submit": string;
      "investiture:read": string;
      "certifications:read": string;
      "folders:read": string;
      "user_honors:read": string;
      "user_honors:create": string;
      "user_honors:update": string;
      "user_honors:delete": string;
      "dashboard:read": string;
      "reports:submit": string;
      "reports:update": string;
      "reports:write": string;
      "club_instances:create": string;
      "club_instances:read": string;
      "club_instances:update": string;
      "camporees:register": string;
      "camporees:register_active_section": string;
      "attendance:approve_late": string;
      "field-payment-orders:create": string;
      "field-payment-orders:upload-proof": string;
      "field-payment-orders:cancel": string;
      "camporee-orders:read": string;
      "camporee-orders:catalog-manage": string;
      "camporee-orders:offering-configure": string;
      "camporee-orders:create": string;
      "camporee-orders:upload-proof": string;
      "camporee-orders:review": string;
      "camporee-orders:authorize-without-proof": string;
      "camporee-orders:deliver": string;
      "camporee-orders:distribute": string;
      "camporee-supplies:read": string;
      "camporee-supplies:plan": string;
      "camporee-supplies:configure": string;
      "camporee-supplies:review-pay": string;
      "camporee-supplies:deliver": string;
      "dependents:create": string;
      "consent:verify": string;
    };
    userPermissionsPanel: {
      title: string;
      subtitle: string;
      addPermission: string;
      noPermissionsTitle: string;
      addDirectPermission: string;
      addDialogTitle: string;
      addDialogDescription: string;
      searchPlaceholder: string;
      noMatchesSearch: string;
      noPermissionsAvailable: string;
      cancelButton: string;
      assignButton: string;
      removePermission: string;
      removeSrOnly: string;
      removeDialogTitle: string;
      removeDialogDescription: string;
      removeCancel: string;
      removeConfirm: string;
    };
  };
  achievements: {
    toasts: {
      categoryCreated: string;
      categoryUpdated: string;
      categoryDeactivated: string;
      achievementCreated: string;
      achievementUpdated: string;
      achievementDeactivated: string;
    };
    errors: {
      create_category_failed: string;
      update_category_failed: string;
      delete_category_failed: string;
      create_achievement_failed: string;
      update_achievement_failed: string;
      delete_achievement_failed: string;
      category_has_active: string;
      retroactive_failed: string;
      retroactive_no_queue: string;
    };
    validation: {
      category_name_required: string;
      category_edit_not_identified: string;
      category_delete_not_identified: string;
      achievement_name_required: string;
      type_required: string;
      tier_required: string;
      scope_required: string;
      points_positive: string;
      criteria_invalid: string;
      achievement_edit_not_identified: string;
      achievement_delete_not_identified: string;
    };
    pages: {
      list: {
        loadError: string;
      };
      detail: {
        missingCategory: string;
        loadError: string;
        defaultCategoryName: string;
      };
      detailNew: {
        title: string;
        descriptionTemplate: string;
        breadcrumbRoot: string;
        breadcrumbNew: string;
        loadError: string;
        defaultName: string;
        defaultCategoryName: string;
      };
      detailEdit: {
        title: string;
        breadcrumbRoot: string;
        loadError: string;
        defaultName: string;
        defaultCategoryName: string;
        defaultAchievementName: string;
      };
    };
    imageUpload: {
      dropzoneAriaLabel: string;
      uploading: string;
      dropzonePrompt: string;
      dropzoneHint: string;
      previewAlt: string;
      previewTitle: string;
      tierLabel: string;
      noImageLabel: string;
      removeAriaLabel: string;
      toastSuccess: string;
      toastError: string;
      toastSaveFirst: string;
      validateTypeError: string;
      validateSizeError: string;
    };
    cards: {
      preview: {
        tierLabels: {
          BRONZE: string;
          SILVER: string;
          GOLD: string;
          PLATINUM: string;
          DIAMOND: string;
        };
        typeLabels: {
          THRESHOLD: string;
          STREAK: string;
          MILESTONE: string;
          COLLECTION: string;
          COMPOUND: string;
        };
        repeatableBadge: string;
        secretBadge: string;
        pointsSuffix: string;
        defaultName: string;
      };
    };
    forms: {
      category: {
        titleCreate: string;
        titleEdit: string;
        descriptionCreate: string;
        descriptionEdit: string;
        labelName: string;
        placeholderName: string;
        labelDescription: string;
        placeholderDescription: string;
        labelIcon: string;
        placeholderIcon: string;
        labelIconHint: string;
        labelOrder: string;
        placeholderOrder: string;
        labelActive: string;
        cancelButton: string;
        submitCreate: string;
        submitEdit: string;
      };
      achievement: {
        tabBasic: string;
        tabCriteria: string;
        tabMedia: string;
        labelName: string;
        placeholderName: string;
        labelDescription: string;
        placeholderDescription: string;
        labelPoints: string;
        labelTier: string;
        placeholderTier: string;
        labelType: string;
        placeholderType: string;
        labelScope: string;
        placeholderScope: string;
        labelCategory: string;
        placeholderCategory: string;
        labelPrerequisite: string;
        placeholderPrerequisite: string;
        labelRepeatable: string;
        labelMaxRepeats: string;
        labelSecret: string;
        labelActive: string;
        labelPreview: string;
        cancelButton: string;
        submitCreate: string;
        submitEdit: string;
        scopeLabels: {
          CLUB: string;
          SECTION: string;
          INDIVIDUAL: string;
          GLOBAL: string;
          CLUB_TYPE: string;
          ECCLESIASTICAL_YEAR: string;
        };
        defaultName: string;
        tierLabels: {
          BRONZE: string;
          SILVER: string;
          GOLD: string;
          PLATINUM: string;
          DIAMOND: string;
        };
        typeLabels: {
          THRESHOLD: string;
          STREAK: string;
          COMPOUND: string;
          MILESTONE: string;
          COLLECTION: string;
        };
      };
      criteria: {
        typeDescriptions: {
          THRESHOLD: string;
          STREAK: string;
          MILESTONE: string;
          COLLECTION: string;
          COMPOUND: string;
        };
        labelEvent: string;
        placeholderEvent: string;
        labelField: string;
        placeholderField: string;
        labelTarget: string;
        labelTargetValue: string;
        placeholderTargetValue: string;
        labelOperator: string;
        placeholderOperator: string;
        labelStreakTarget: string;
        labelUnit: string;
        placeholderUnit: string;
        labelGrace: string;
        labelGraceHint: string;
        labelDistinctField: string;
        placeholderDistinctField: string;
        labelQuantityTarget: string;
        labelLogic: string;
        logicAnd: string;
        logicOr: string;
        conditionLabel: string;
        addConditionButton: string;
        eventLabels: {
          CLASS_COMPLETED: string;
          HONOR_EARNED: string;
          INVESTITURE_ACHIEVED: string;
          CAMPOREE_ATTENDED: string;
          MEETING_ATTENDED: string;
          ACTIVITY_COMPLETED: string;
          REPORT_SUBMITTED: string;
          POINTS_EARNED: string;
          activity_attendance: string;
          honor_completed: string;
          class_completed: string;
          investiture_completed: string;
          camporee_attended: string;
          evidence_submitted: string;
          evidence_approved: string;
          consecutive_attendance: string;
          profile_completed: string;
          club_role_assigned: string;
        };
        operatorLabels: {
          gt: string;
          gte: string;
          lt: string;
          lte: string;
          eq: string;
          ne: string;
        };
        streakUnitLabels: {
          day: string;
          week: string;
          month: string;
        };
      };
    };
    crud: {
      list: {
        page: string;
        pageDescription: string;
        breadcrumbRoot: string;
        newButton: string;
        filtersTitle: string;
        filterName: string;
        filterNamePlaceholder: string;
        search: string;
        filterTier: string;
        filterTierPlaceholder: string;
        filterTierAll: string;
        filterType: string;
        filterTypePlaceholder: string;
        filterTypeAll: string;
        filterStatus: string;
        filterStatusPlaceholder: string;
        filterStatusAll: string;
        filterStatusActive: string;
        filterStatusInactive: string;
        tableColName: string;
        tableColBadge: string;
        tableColTier: string;
        tableColType: string;
        tableColPoints: string;
        tableColScope: string;
        tableColSecret: string;
        tableColStatus: string;
        tableColActions: string;
        ariaRepeatable: string;
        ariaSecret: string;
        ariaVisible: string;
        statusActive: string;
        statusInactive: string;
        active: string;
        tier: string;
        type: string;
        emptyNoFiltersTitle: string;
        emptyNoFiltersDescription: string;
        emptyFiltersTitle: string;
        emptyFiltersDescription: string;
        deleteTitle: string;
        deleteDescription: string;
        deleteCancelButton: string;
        deleteConfirmButton: string;
        actionEdit: string;
        actionDelete: string;
      };
      categories: {
        pageTitle: string;
        page: string;
        pageDescription: string;
        newButton: string;
        filtersTitle: string;
        filtersSubtitle: string;
        filterName: string;
        filterNamePlaceholder: string;
        search: string;
        q: string;
        filterStatus: string;
        filterStatusPlaceholder: string;
        filterStatusAll: string;
        filterStatusActive: string;
        filterStatusInactive: string;
        tableColName: string;
        tableColDescription: string;
        tableColIcon: string;
        tableColOrder: string;
        tableColStatus: string;
        tableColActions: string;
        statusActive: string;
        statusInactive: string;
        active: string;
        emptyNoFiltersTitle: string;
        emptyNoFiltersDescription: string;
        emptyFiltersTitle: string;
        emptyFiltersDescription: string;
        deleteTitle: string;
        deleteDescription: string;
        deleteCancelButton: string;
        deleteConfirmButton: string;
        actionEdit: string;
        actionDelete: string;
      };
    };
    rule: {
      and: string;
      types: {
        THRESHOLD: string;
        STREAK: string;
        COMPOUND: string;
        MILESTONE: string;
        COLLECTION: string;
      };
      typeOptions: {
        THRESHOLD: string;
        COMPOUND: string;
        STREAK: string;
        COLLECTION: string;
        MILESTONE: string;
      };
      events: {
        activity_attended: string;
        honor_started: string;
        honor_validated: string;
        class_started: string;
        class_completed: string;
        camporee_participated: string;
        member_of_month_awarded: string;
      };
      units: {
        activity_attended: string;
        honor_started: string;
        honor_validated: string;
        class_started: string;
        class_completed: string;
        camporee_participated: string;
        member_of_month_awarded: string;
      };
      words: {
        activity_attended: string;
        honor_started: string;
        honor_validated: string;
        class_started: string;
        class_completed: string;
        camporee_participated: string;
        member_of_month_awarded: string;
      };
      streak: {
        day: string;
        week: string;
        month: string;
      };
      distinct: string;
      milestone: string;
      withClub: string;
      clubTypeOther: string;
      clubTypes: {
        "1": string;
        "2": string;
        "3": string;
      };
    };
    screen: {
      title: string;
      description: string;
      categories: string;
      new: string;
      tabsLabel: string;
      tabs: {
        on: string;
        off: string;
      };
      searchPlaceholder: string;
      noCategory: string;
      empty: {
        title: string;
        description: string;
      };
      noneOff: {
        title: string;
        description: string;
      };
      noMatch: {
        title: string;
        description: string;
      };
      secret: string;
      noRule: string;
      moreConditions: string;
      after: string;
      points: string;
      haveIt: string;
      inProgress: string;
      turnedOn: string;
      turnedOff: string;
      turnOffDialog: {
        title: string;
        nobody: string;
        holders: string;
        dependents: string;
        confirm: string;
      };
    };
    sheet: {
      context: string;
      noCategory: string;
      sub: string;
      noDescription: string;
      how: string;
      noRule: string;
      allOf: string;
      needsBefore: string;
      askedBefore: string;
      who: string;
      facts: {
        earned: string;
        inProgress: string;
        type: string;
        points: string;
      };
      members: string;
      nobody: string;
      pointsNote: string;
      app: {
        title: string;
        secretTitle: string;
        earned: string;
        captionEarned: string;
        captionProgress: string;
      };
      readOnly: string;
      turnOff: string;
      turnOn: string;
      edit: string;
      retroactive: {
        hint: string;
        button: string;
        title: string;
        body: string;
        cancel: string;
        confirm: string;
        done: string;
      };
    };
    categoriesSheet: {
      title: string;
      description: string;
      empty: string;
      activeCount: string;
      moveUp: string;
      edit: string;
      remove: string;
      new: string;
      note: string;
      blocked: string;
      removed: string;
      confirm: {
        title: string;
        body: string;
        action: string;
      };
    };
    form: {
      createAria: string;
      editAria: string;
      steps: {
        what: string;
        how: string;
      };
      fields: {
        name: string;
        description: string;
        category: string;
        categoryPlaceholder: string;
        tier: string;
        points: string;
        type: string;
        prerequisite: string;
        nothingBefore: string;
        secret: string;
        secretHint: string;
      };
      errors: {
        nameRequired: string;
        descriptionRequired: string;
        nameTaken: string;
        points: string;
        target: string;
        event: string;
      };
      image: {
        title: string;
        current: string;
        none: string;
        hint: string;
        input: string;
        upload: string;
        change: string;
        typeError: string;
        sizeError: string;
      };
      imageFailed: string;
      conditions: {
        label: string;
        add: string;
        sentence: string;
        event: string;
        eventPlaceholder: string;
        atLeast: string;
        howMany: string;
        club: string;
        anyClub: string;
        ofClub: string;
        remove: string;
        milestone: string;
        streakBefore: string;
        streakAfter: string;
        streakWeeks: string;
        distinctBefore: string;
        distinctAfter: string;
        distinctCategories: string;
        inARow: string;
        streakUnits: {
          day: string;
          week: string;
          month: string;
        };
      };
      keepers: string;
      cancel: string;
      next: string;
      submitCreate: string;
      submitEdit: string;
    };
  };
  camporees: {
    toasts: {
      payment_updated: string;
      payment_created: string;
      camporee_deleted: string;
      union_camporee_updated: string;
      union_camporee_created: string;
      union_camporee_deleted: string;
      member_registered: string;
      camporee_updated: string;
      camporee_created: string;
      club_enrolled: string;
    };
    errors: {
      save_payment: string;
      load_list: string;
      approve_club: string;
      delete_camporee: string;
      save_camporee: string;
      register_member: string;
      unexpected: string;
      approve_member: string;
      approve_payment: string;
      enroll_club: string;
      create_failed: string;
      update_failed: string;
      register_member_failed: string;
      remove_member_failed: string;
    };
    clubRegistration: {
      statusOpen: string;
      statusClosed: string;
      closedAt: string;
      closeButton: string;
      reopenButton: string;
      closeTitle: string;
      closeDescription: string;
      closeConfirm: string;
      reopenTitle: string;
      reopenDescription: string;
      reopenConfirm: string;
      cancel: string;
      closing: string;
      reopening: string;
      closeSuccess: string;
      reopenSuccess: string;
      closeFailed: string;
      reopenFailed: string;
      noClubsHint: string;
      reopenBlockedHint: string;
      inactiveHint: string;
      scoringGateTitle: string;
      scoringGateBody: string;
      errors: {
        noEnrolledClubs: string;
        alreadyClosed: string;
        reopenBlocked: string;
        notActive: string;
      };
    };
    membersTab: {
      refreshListTitle: string;
      refreshLabel: string;
      previousPageAriaLabel: string;
      nextPageAriaLabel: string;
      countSingular: string;
      countPlural: string;
      visibleCount: string;
      registerMember: string;
      loadFailed: string;
      pageLabel: string;
      filterClub: string;
      filterClubAll: string;
      filterStatus: string;
      filterStatusAll: string;
      filterStatusRegistered: string;
      filterStatusApproved: string;
      filterStatusPending: string;
      filterStatusRejected: string;
      filterStatusCancelled: string;
      filterInsurance: string;
      filterInsuranceAll: string;
      filterInsuranceVerified: string;
      filterInsurancePending: string;
      filterInsuranceNone: string;
    };
    judgeAssignments: {
      eyebrow: string;
      title: string;
      manageJudges: string;
      description: string;
      listDescription: string;
      detailDescription: string;
      colEvent: string;
      colSections: string;
      colCovered: string;
      colPending: string;
      colPrimaryJudges: string;
      colActions: string;
      openEvent: string;
      backToList: string;
      noPrimaryJudges: string;
      primaryJudgesMore: string;
      eventLabel: string;
      eventAssignmentCount: string;
      statSections: string;
      statCovered: string;
      statCoveredHint: string;
      statPending: string;
      statPendingHint: string;
      matrixSectionColumn: string;
      matrixJudgesColumn: string;
      sectionLabel: string;
      judgeLabel: string;
      roleLabel: string;
      rolePrimary: string;
      roleAssistant: string;
      selectPlaceholder: string;
      assignButton: string;
      assignSlot: string;
      editAssignment: string;
      changeJudge: string;
      changeJudgeDescription: string;
      saveJudgeChange: string;
      cancelEdit: string;
      removeAssignment: string;
      assignFormTitle: string;
      assignFormDescription: string;
      primaryConflict: string;
      ownSectionOption: string;
      ownSectionConflict: string;
      changePrimaryCount: string;
      changePrimaryHint: string;
      missingPrimaryBadge: string;
      mutationFailed: string;
      toastAssigned: string;
      toastReplaced: string;
      toastRemoved: string;
      unknownClub: string;
      sectionFallback: string;
      emptyEventsTitle: string;
      emptyEventsDescription: string;
      emptySectionsTitle: string;
      emptySectionsDescription: string;
    };
    scoreEntry: {
      eyebrow: string;
      title: string;
      description: string;
      eventLabel: string;
      eventMeta: string;
      statCriteria: string;
      statSections: string;
      statTotal: string;
      sectionLabel: string;
      judgeFilterLabel: string;
      judgeFilterPlaceholder: string;
      judgeFilterAll: string;
      judgeFilterHint: string;
      assignedJudgeHint: string;
      noSectionsForJudge: string;
      selectPlaceholder: string;
      unknownClub: string;
      sectionFallback: string;
      maxPoints: string;
      awardedLabel: string;
      awardedAria: string;
      totalLive: string;
      notesLabel: string;
      notesPlaceholder: string;
      submitButton: string;
      submitCorrectionButton: string;
      savedOfficial: string;
      savedCorrection: string;
      notStarted: string;
      readOnlyHint: string;
      noRubrics: string;
      emptyEventsTitle: string;
      emptyEventsDescription: string;
      emptySectionsTitle: string;
      emptySectionsDescription: string;
      notesOverrideHint: string;
      notesOverridePlaceholder: string;
      scoreLoading: string;
      scoreLoadError: string;
    };
    leaderboard: {
      eyebrow: string;
      title: string;
      description: string;
      emptyTitle: string;
      emptyDescription: string;
      colRank: string;
      colClub: string;
      colSection: string;
      colAwarded: string;
      colMax: string;
      colPercent: string;
      colCoverage: string;
      coverageEvents: string;
      sectionFallback: string;
      visibilityFull: string;
      visibilityDistrict: string;
      visibilityOwn: string;
    };
    scoreBreakdown: {
      title: string;
      description: string;
      emptyTitle: string;
      emptyDescription: string;
      colSection: string;
      colTotal: string;
      maxPoints: string;
      noShow: string;
      cellLabel: string;
      sectionFallback: string;
      dialogTotal: string;
      colRubric: string;
      colPoints: string;
      minimumAdjustment: string;
      judgeComment: string;
      noJudgeComment: string;
      evaluatedBy: string;
      evaluatedByOn: string;
    };
    list: {
      countSingular: string;
      countPlural: string;
      refresh: string;
      newCamporee: string;
      loading: string;
      emptyTitle: string;
      emptyDescription: string;
      colName: string;
      colStartDate: string;
      colEndDate: string;
      colPlace: string;
      colStatus: string;
      statusActive: string;
      statusInactive: string;
      deleteTitle: string;
      deleteLabel: string;
      viewDetail: string;
    };
    form: {
      titleCreate: string;
      titleEdit: string;
      descriptionCreate: string;
      descriptionEdit: string;
      labelName: string;
      placeholderName: string;
      labelDescription: string;
      placeholderDescription: string;
      labelStartDate: string;
      labelEndDate: string;
      labelClubRegistrationDeadline: string;
      labelMemberRegistrationDeadline: string;
      labelPaymentDeadline: string;
      labelPlace: string;
      placeholderPlace: string;
      labelLatitude: string;
      labelLongitude: string;
      labelMap: string;
      helpMap: string;
      labelLocalFieldId: string;
      loadingLocalFields: string;
      emptyLocalFields: string;
      placeholderLocalField: string;
      labelRegistrationCost: string;
      labelIncludes: string;
      adventurers: string;
      pathfinders: string;
      masterGuides: string;
      cancel: string;
      saving: string;
      creating: string;
      saveChanges: string;
      createCamporee: string;
      labelAgendaVisibleFrom: string;
      helpAgendaVisibleFrom: string;
    };
    staffTab: {
      title: string;
      subtitle: string;
      addButton: string;
      emptyTitle: string;
      emptyDescription: string;
      emptyDescriptionReadOnly: string;
      readOnlyHint: string;
      colName: string;
      colCategory: string;
      colRole: string;
      colNotes: string;
      colStatus: string;
      active: string;
      rowActions: string;
      edit: string;
      deactivate: string;
      noRole: string;
      categories: {
        judge: string;
        administrative: string;
        kitchen: string;
        support: string;
        spiritual: string;
        leadership: string;
        other: string;
      };
      addTitle: string;
      addDescription: string;
      userLabel: string;
      userPlaceholder: string;
      userSearchPlaceholder: string;
      userSearchEmpty: string;
      noCandidates: string;
      alreadyStaff: string;
      categoryLabel: string;
      roleLabel: string;
      roleLabelPlaceholder: string;
      notesLabel: string;
      notesPlaceholder: string;
      cancel: string;
      saveAdd: string;
      editTitle: string;
      saveEdit: string;
      deactivateTitle: string;
      deactivateDescription: string;
      deactivateConfirm: string;
      toasts: {
        added: string;
        updated: string;
        deactivated: string;
        loadFailed: string;
        actionFailed: string;
      };
      errors: {
        duplicate: string;
        memberNotFound: string;
        scopeMismatch: string;
        userNotFound: string;
        forbidden: string;
      };
    };
    eventInstanceForm: {
      staffAssignments: {
        title: string;
        description: string;
        createHint: string;
        noResponsible: string;
        hasResponsible: string;
        rosterEmpty: string;
        rosterLink: string;
        loadFailed: string;
        empty: string;
        memberLabel: string;
        memberPlaceholder: string;
        roleLabel: string;
        add: string;
        remove: string;
        removeAria: string;
        save: string;
        saving: string;
        unsaved: string;
        saved: string;
        saveFailed: string;
        roles: {
          responsible: string;
          assistant: string;
          evaluator: string;
          support: string;
        };
        errors: {
          responsibleRequired: string;
          scopeMismatch: string;
          memberNotFound: string;
        };
        publishHint: string;
      };
      attachments: {
        title: string;
        description: string;
        empty: string;
        dropPrefix: string;
        pick: string;
        uploading: string;
        open: string;
        delete: string;
        deleteTitle: string;
        deleteDescription: string;
        cancel: string;
        confirmDelete: string;
        deleting: string;
        uploaded: string;
        deleted: string;
        uploadFailed: string;
        deleteFailed: string;
        loadFailed: string;
        errorType: string;
        errorSize: string;
        errorLimit: string;
        count: string;
      };
      titleCreate: string;
      titleEdit: string;
      descriptionCreate: string;
      descriptionEdit: string;
      backToEvents: string;
      descriptionPlaceholder: string;
      capacityPlaceholder: string;
      stepIncomplete: string;
      createdToast: string;
      updatedToast: string;
      rubricsWarningTitle: string;
      rubricsWarningDescription: string;
      steps: {
        general: string;
        schedule: string;
        leader: string;
        scoring: string;
      };
    };
    unionList: {
      countSingular: string;
      countPlural: string;
      refresh: string;
      newCamporee: string;
      loading: string;
      emptyTitle: string;
      emptyDescription: string;
      colName: string;
      colUnion: string;
      colStartDate: string;
      colEndDate: string;
      colPlace: string;
      colStatus: string;
      statusActive: string;
      statusInactive: string;
      editTitle: string;
      editLabel: string;
      deleteTitle: string;
      deleteLabel: string;
    };
    unionForm: {
      titleCreate: string;
      titleEdit: string;
      descriptionCreate: string;
      descriptionEdit: string;
      labelName: string;
      placeholderName: string;
      labelDescription: string;
      placeholderDescription: string;
      labelStartDate: string;
      labelEndDate: string;
      labelClubRegistrationDeadline: string;
      labelMemberRegistrationDeadline: string;
      labelPaymentDeadline: string;
      labelUnion: string;
      placeholderUnion: string;
      labelPlace: string;
      placeholderPlace: string;
      labelLatitude: string;
      labelLongitude: string;
      labelMap: string;
      helpMap: string;
      labelRegistrationCost: string;
      labelIncludes: string;
      adventurers: string;
      pathfinders: string;
      masterGuides: string;
      cancel: string;
      saving: string;
      creating: string;
      saveChanges: string;
      createCamporee: string;
      labelAgendaVisibleFrom: string;
      helpAgendaVisibleFrom: string;
    };
    clubsTab: {
      countSingular: string;
      countPlural: string;
      refreshListTitle: string;
      refreshLabel: string;
      enrollClub: string;
      loadFailed: string;
    };
    clubsPanel: {
      emptyTitle: string;
      emptyDescription: string;
      emptyDescriptionReadOnly: string;
      colSection: string;
      colStatus: string;
      colRegisteredBy: string;
      colDate: string;
      statusActive: string;
      statusApproved: string;
      statusPending: string;
      statusRejected: string;
      statusCancelled: string;
      fallbackSection: string;
      fallbackClub: string;
      clubLabel: string;
      sectionTypeLabel: string;
      noClubOrType: string;
      unknownRegistrar: string;
      registrarRoleLabel: string;
      noRegistrarRole: string;
      approveLabel: string;
      rejectLabel: string;
      cancelLabel: string;
      approvedWithName: string;
      approvedGeneric: string;
      cancelledWithName: string;
      cancelledGeneric: string;
      errorCancel: string;
      entityLabel: string;
    };
    membersPanel: {
      emptyTitle: string;
      emptyDescription: string;
      colMember: string;
      colClub: string;
      colStatus: string;
      colType: string;
      colInsurance: string;
      statusRegistered: string;
      statusApproved: string;
      statusPending: string;
      statusRejected: string;
      statusCancelled: string;
      insuranceNone: string;
      insuranceVerified: string;
      insurancePending: string;
      insuranceExpired: string;
      classLabel: string;
      roleLabel: string;
      noClassOrRole: string;
      typeLocal: string;
      typeUnion: string;
      fallbackMember: string;
      approveLabel: string;
      rejectLabel: string;
      removeLabel: string;
      approvedWithName: string;
      approvedGeneric: string;
      removedWithName: string;
      removedGeneric: string;
      errorRemove: string;
      errorNoMemberId: string;
      entityLabel: string;
    };
    paymentsPanel: {
      emptyTitle: string;
      emptyDescription: string;
      emptyLedgerDescription: string;
      summaryTotal: string;
      paymentTypeInscription: string;
      paymentTypeMaterials: string;
      paymentTypeOther: string;
      colMember: string;
      colAmount: string;
      colType: string;
      colStatus: string;
      colReference: string;
      colDate: string;
      statusApproved: string;
      statusPending: string;
      statusRejected: string;
      approveLabel: string;
      rejectLabel: string;
      editLabel: string;
      voucherAttachedLabel: string;
      approvedWithName: string;
      approvedGeneric: string;
      errorNoPaymentUuid: string;
      fallbackPayment: string;
      entityLabel: string;
    };
    paymentsBalance: {
      eyebrow: string;
      description: string;
      refresh: string;
      registerPayment: string;
      refreshError: string;
      statEnrolled: string;
      statUnitCost: string;
      statExpected: string;
      statExpectedHint: string;
      statCollected: string;
      statPendingReview: string;
      statOrdersHint: string;
      statOutstanding: string;
      statCoverage: string;
      membersTitle: string;
      membersDescription: string;
      emptyMembersTitle: string;
      emptyMembersDescription: string;
      colMember: string;
      colClub: string;
      colPaid: string;
      colStatus: string;
      unknownMember: string;
      statusPaid: string;
      statusPartial: string;
      statusPending: string;
      statusUnpaid: string;
      ledgerTitle: string;
      ledgerDescription: string;
    };
    enrollDialog: {
      title: string;
      description: string;
      labelClub: string;
      placeholderClub: string;
      loadingClubs: string;
      errorClubs: string;
      emptyClubs: string;
      labelSection: string;
      placeholderSection: string;
      placeholderSectionPickClub: string;
      loadingSections: string;
      errorSections: string;
      emptySections: string;
      labelSectionId: string;
      placeholderSectionId: string;
      helpSectionId: string;
      cancel: string;
      enrolling: string;
      enroll: string;
    };
    paymentDialog: {
      descriptionCreate: string;
      descriptionEdit: string;
      steps: {
        details: string;
        voucher: string;
      };
      titleCreate: string;
      titleEdit: string;
      labelMember: string;
      placeholderMember: string;
      emptyMembers: string;
      unknownMember: string;
      labelAmount: string;
      labelPaymentType: string;
      placeholderPaymentType: string;
      paymentTypeInscription: string;
      paymentTypeMaterials: string;
      paymentTypeOther: string;
      labelReference: string;
      placeholderReference: string;
      labelPaidAt: string;
      labelNotes: string;
      placeholderNotes: string;
      orderHint: string;
      orderHintUnknown: string;
      cancel: string;
      saving: string;
      registering: string;
      saveChanges: string;
      registerPayment: string;
    };
    paymentVoucher: {
      sectionTitle: string;
      empty: string;
      help: string;
      upload: string;
      replace: string;
      remove: string;
      removeConfirmTitle: string;
      removeConfirmDescription: string;
      removeConfirmAction: string;
      removeConfirmCancel: string;
      clearSelection: string;
      selected: string;
      uploadedAt: string;
      openPdf: string;
      openInNewTab: string;
      uploadedBadge: string;
      errorTooLarge: string;
      errorBadMime: string;
      errorUploadFailed: string;
      errorRemoveFailed: string;
      toastUploaded: string;
      toastRemoved: string;
      savedPendingVoucher: string;
      retryUpload: string;
    };
    registerMemberDialog: {
      title: string;
      insuranceErrorTitle: string;
      labelUserId: string;
      labelCamporeeType: string;
      placeholderCamporeeType: string;
      typeLocal: string;
      typeUnion: string;
      labelClubName: string;
      clubNameRequiredForUnion: string;
      placeholderClubName: string;
      labelInsuranceId: string;
      placeholderInsuranceId: string;
      helpInsurance: string;
      cancel: string;
      registering: string;
      register: string;
      description: string;
      labelClub: string;
      labelMember: string;
      placeholderMember: string;
      placeholderSelectClubFirst: string;
      insuranceLoading: string;
      insuranceActive: string;
      insuranceExpires: string;
      noInsuranceTitle: string;
      noInsuranceDescription: string;
    };
    pages: {
      list: {
        title: string;
        description: string;
        viewUnion: string;
        loadFailed: string;
        emptyTitle: string;
      };
      detail: {
        description: string;
        back: string;
        cardTitle: string;
        labelId: string;
        labelDatesKpi: string;
        labelStartDate: string;
        labelEndDate: string;
        labelPlace: string;
        labelCampLocation: string;
        labelCampLocationKpi: string;
        labelCost: string;
        costPerMember: string;
        labelLocalFieldId: string;
        labelLocalFieldKpi: string;
        labelUnionKpi: string;
        labelIncludes: string;
        labelDescription: string;
        coordinates: string;
        openInMaps: string;
        loadFailed: string;
        loadClubsFailed: string;
        loadPaymentsFailed: string;
      };
      union: {
        title: string;
        description: string;
        loadFailed: string;
        pageFailed: string;
        emptyTitle: string;
      };
    };
    validation: {
      member_required: string;
      amount_positive: string;
      name_required: string;
      start_date_required: string;
      end_date_required: string;
      union_required: string;
      place_required: string;
      coordinates_invalid: string;
      coordinates_pair_required: string;
      local_field_required: string;
      end_date_after_start: string;
      end_date_after_start_full: string;
      deadline_after_start: string;
      field_required: string;
      field_invalid: string;
      dates_required: string;
      no_changes: string;
      user_id_required: string;
      camporee_type_invalid: string;
      insurance_invalid: string;
      member_remove_not_identified: string;
    };
    fields: {
      local_field: string;
    };
    success: {
      member_registered: string;
      member_removed: string;
    };
    phase: {
      label: {
        preparation: string;
        registration_open: string;
        registration_closed: string;
        in_progress: string;
        finished: string;
      };
      help: {
        preparation: string;
        registration_open: string;
        registration_closed: string;
        in_progress: string;
        finished: string;
      };
      chipAria: string;
      sheetTitle: string;
      sheetDescription: string;
      now: string;
      footnote: string;
      since: string;
      until: string;
      range: string;
    };
    hub: {
      filterLabel: string;
      filterCurrent: string;
      filterDone: string;
      filterAll: string;
      scopeLabel: string;
      scopeAll: string;
      scopeLocal: string;
      scopeUnion: string;
      searchLabel: string;
      searchPlaceholder: string;
      colCamporee: string;
      colOrganizer: string;
      colDates: string;
      colSections: string;
      colPhase: string;
      colEnrolled: string;
      colPending: string;
      colOpen: string;
      fieldsCount: string;
      sectionsCount: string;
      peopleCount: string;
      pendingTitle: string;
      groupInProgress: string;
      groupRegistration: string;
      groupPreparation: string;
      groupFinished: string;
      loading: string;
      emptyTitle: string;
      emptyDescription: string;
      noResultsTitle: string;
      noResultsDescription: string;
      clearFilters: string;
      errorTitle: string;
      partialLocal: string;
      partialUnion: string;
      newCamporee: string;
      newLocal: string;
      newUnion: string;
      readOnlyLead: string;
      readOnlyBody: string;
    };
    panel: {
      tabs: {
        ahora: string;
        inscripciones: string;
        programa: string;
        logistica: string;
        puntuacion: string;
        datos: string;
      };
      views: {
        summary: string;
        pending: string;
        members: string;
        clubs: string;
        payments: string;
        agenda: string;
        staff: string;
        merchandise: string;
        orders: string;
      };
      lead: {
        preparation: {
          title: string;
          sub: string;
          subNoDate: string;
        };
        registration_open: {
          title: string;
          sub: string;
          subNoDate: string;
        };
        registration_closed: {
          title: string;
          sub: string;
        };
        in_progress: {
          title: string;
          sub: string;
          subNoDay: string;
        };
        finished: {
          title: string;
          sub: string;
        };
      };
      checklist: {
        title: string;
        dates: string;
        datesSet: string;
        datesMissing: string;
        venues: string;
        staff: string;
        people: string;
        unpublished: string;
        ofTotal: string;
        articles: string;
        hint: string;
      };
      pending: {
        title: string;
        noneTitle: string;
        noneText: string;
        lateMember: string;
        lateClub: string;
        latePayment: string;
        judgeGaps: string;
        judgeGapsHint: string;
        ordersToReview: string;
        ordersHint: string;
        unpaidPlans: string;
        unpaidPlansHint: string;
      };
      sections: {
        title: string;
        preparationTitle: string;
        preparationText: string;
        emptyTitle: string;
        emptyText: string;
        frozenOn: string;
        manage: string;
        countOf: string;
        showLess: string;
        showAll: string;
        approved: string;
        pending: string;
        rejected: string;
      };
      dates: {
        title: string;
        opens: string;
        clubDeadline: string;
        frozen: string;
        notYet: string;
        memberDeadline: string;
        paymentDeadline: string;
        agendaFrom: string;
        from: string;
        notSet: string;
      };
      data: {
        title: string;
        edit: string;
        dates: string;
        place: string;
        openMap: string;
        sections: string;
        cost: string;
        free: string;
        description: string;
      };
      money: {
        title: string;
        open: string;
        paidMembers: string;
        collected: string;
        ordersToReview: string;
        latePayments: string;
        hint: string;
      };
      venues: {
        title: string;
        add: string;
        loadFailed: string;
        emptyTitle: string;
        emptyText: string;
        unionVenue: string;
        capacity: string;
        events: string;
      };
      staff: {
        title: string;
        manage: string;
        loadFailed: string;
        emptyTitle: string;
        emptyText: string;
        hint: string;
      };
      orders: {
        title: string;
        openTray: string;
        seeOrders: string;
        unavailableTitle: string;
        unavailableText: string;
        toReview: string;
        toDeliver: string;
        delivered: string;
        consultHint: string;
      };
      agendaToday: {
        title: string;
        full: string;
        emptyTitle: string;
        emptyText: string;
        pts: string;
      };
      gate: {
        label: string;
        title: string;
        bodyOpen: string;
        bodyNotOpen: string;
      };
      roster: {
        title: string;
        viewAll: string;
        loadFailed: string;
        emptyTitle: string;
        emptyText: string;
        assignments: string;
        unassigned: string;
        countOf: string;
      };
      progress: {
        title: string;
        register: string;
        emptyTitle: string;
        emptyText: string;
        meter: string;
        startsOn: string;
        notStarted: string;
        sheetTitle: string;
        sheetDescription: string;
      };
      standings: {
        title: string;
        viewFull: string;
        emptyTitle: string;
        emptyText: string;
        partial: string;
        byEvent: string;
      };
      assign: {
        title: string;
        hint: string;
        colEvent: string;
        colJudges: string;
        eventMetaPoints: string;
        eventMeta: string;
        coverageAll: string;
        coverageNone: string;
        coverageGaps: string;
        sheetTitle: string;
      };
      supplies: {
        title: string;
      };
    };
  };
  users: {
    toasts: {
      access_updated: string;
      access_update_failed: string;
      approval_updated: string;
      approval_update_failed: string;
      mfa_reset: string;
      mfa_reset_failed: string;
      mfa_disabled: string;
      mfa_disable_failed: string;
      session_revoked: string;
      session_revoke_failed: string;
      all_sessions_revoked: string;
      all_sessions_revoke_failed: string;
    };
    errors: {
      mfa_reset_description: string;
      mfa_disable_description: string;
    };
    list: {
      ariaLabel: string;
      columns: {
        user: string;
        roles: string;
        status: string;
        registrationDate: string;
        club: string;
        position: string;
      };
      noRole: string;
      pendingRole: string;
      deletedAccount: string;
      anonymizedAccount: string;
    };
    filters: {
      searchPlaceholder: string;
      rolePlaceholder: string;
      allRoles: string;
      roleOptions: {
        superAdmin: string;
        admin: string;
        coordinator: string;
      };
      statusPlaceholder: string;
      statusAll: string;
      statusActive: string;
      statusInactive: string;
      scopeLabel: string;
      roleGroups: {
        global: string;
        club: string;
      };
      scopeTypes: {
        ALL: string;
        DIVISION: string;
        UNION: string;
        LOCAL_FIELD: string;
      };
    };
    approval: {
      statusApproved: string;
      statusRejected: string;
      statusUnknown: string;
      actionApprove: string;
      actionReject: string;
      dialogApproveTitle: string;
      dialogRejectTitle: string;
      dialogApproveDescription: string;
      dialogRejectDescription: string;
      rejectReasonLabel: string;
      rejectReasonPlaceholder: string;
      cancelButton: string;
    };
    mfa: {
      status_enabled: string;
      status_not_configured: string;
      not_configured_title: string;
      not_configured_description: string;
      card_title: string;
      status_label: string;
      status_description: string;
      method_label: string;
      method_description: string;
      admin_actions_title: string;
      admin_actions_description: string;
      reset_button: string;
      reset_dialog_title: string;
      reset_dialog_body1: string;
      reset_dialog_body2: string;
      reset_toast_description: string;
      reset_confirming: string;
      reset_confirm: string;
      disable_button: string;
      disable_dialog_title: string;
      disable_dialog_body1: string;
      disable_dialog_body2: string;
      disable_toast_description: string;
      disable_confirming: string;
      disable_confirm: string;
      cancel: string;
    };
    sessions: {
      card_title: string;
      session_count_one: string;
      session_count_other: string;
      refresh_title: string;
      revoke_all_button: string;
      revoke_all_dialog_title: string;
      revoke_all_dialog_description: string;
      revoke_all_confirm: string;
      revoke_session_title: string;
      revoke_dialog_title: string;
      revoke_dialog_description: string;
      revoke_confirm: string;
      cancel: string;
      current_session_label: string;
      status_active: string;
      device_on_os: string;
      unknown: string;
      ip_unknown: string;
      empty_title: string;
      empty_description: string;
      error_title: string;
      error_description: string;
      retry: string;
      col_device: string;
      col_ip: string;
      col_expires: string;
      col_created: string;
      col_status: string;
      relative_now: string;
      relative_minutes: string;
      relative_hours: string;
      relative_days: string;
    };
    access: {
      card_title: string;
      active_label: string;
      approval_label: string;
      approval_pending: string;
      approval_approved: string;
      approval_rejected: string;
    };
    postRegistration: {
      status_card_title: string;
      status_complete: string;
      status_in_progress: string;
      badge_complete: string;
      badge_pending: string;
      steps_card_title: string;
      step_label: string;
      step_label_full: string;
      step_status_complete: string;
      step_status_pending: string;
      step_status_optional: string;
      step_aria_complete: string;
      step_aria_pending: string;
      step_aria_optional: string;
      force_complete_button: string;
      force_dialog_title: string;
      force_dialog_description: string;
      force_dialog_detail: string;
      force_confirming: string;
      cancel: string;
      step3_note: string;
      photo_card_title: string;
      photo_has_label: string;
      photo_none_label: string;
      photo_has_description: string;
      photo_none_description: string;
      photo_badge_has: string;
      photo_badge_none: string;
      photo_aria_has: string;
      photo_aria_none: string;
      readonly_notice: string;
      step1_label: string;
      step1_description: string;
      step1_req1: string;
      step2_label: string;
      step2_description: string;
      step2_req1: string;
      step2_req2: string;
      step2_req3: string;
      step2_req4: string;
      step2_req5: string;
      step3_label: string;
      step3_description: string;
      step3_req1: string;
      step3_req2: string;
      step3_req3: string;
      status_completed_at: string;
      step_status_not_applicable: string;
      step3_not_applicable_description: string;
      panel_only_notice: string;
      account_access_title: string;
      resend_invitation_description: string;
      resend_invitation: string;
      resend_invitation_success: string;
      resend_invitation_already_accepted: string;
      resend_invitation_rate_limited: string;
      resend_invitation_unavailable: string;
      resend_invitation_failed: string;
      resend_invitation_not_applicable: string;
      resend_invitation_forbidden: string;
    };
    pages: {
      list: {
        title: string;
        description: string;
        cannotShow: string;
        emptyTitle: string;
        emptyDescription: string;
        actions: {
          addUser: string;
          bulkUpload: string;
        };
      };
      new: {
        title: string;
        description: string;
        breadcrumb: string;
        steps: {
          person: string;
          access: string;
        };
        fields: {
          name: string;
          paternal_last_name: string;
          maternal_last_name: string;
          email: string;
          role: string;
          country: string;
          union: string;
          local_field: string;
        };
        placeholders: {
          name: string;
          paternal_last_name: string;
          maternal_last_name: string;
          email: string;
          role: string;
          country: string;
          union: string;
          local_field: string;
        };
        help: {
          maternal_last_name: string;
          role: string;
          union: string;
          local_field: string;
        };
        actions: {
          submit: string;
          cancel: string;
          submitting: string;
        };
        toast: {
          success: string;
          inviteNotSent: string;
          emailExists: string;
          forbidden: string;
          validationFailed: string;
          localFieldRequired: string;
          generic: string;
        };
        validation: {
          nameRequired: string;
          paternalRequired: string;
          emailRequired: string;
          emailInvalid: string;
          roleRequired: string;
          countryRequired: string;
          unionRequired: string;
          localFieldRequired: string;
        };
      };
      detail: {
        title: string;
        restrictedTitle: string;
        restrictedDescription: string;
        honorsTab: {
          colImage: string;
          colHonor: string;
          colStatus: string;
          colStarted: string;
          colCompleted: string;
          emptyTitle: string;
          emptyDescription: string;
          loadError: string;
          unknownHonor: string;
          notCompleted: string;
          sectionAdventurers: string;
          sectionPathfinders: string;
          sectionMasterGuides: string;
          sectionOther: string;
          statusHonor: {
            IN_PROGRESS: string;
            PENDING_REVIEW: string;
            APPROVED: string;
            REJECTED: string;
          };
        };
        classesTab: {
          colClass: string;
          colClub: string;
          colYear: string;
          colStarted: string;
          colCompleted: string;
          colInvested: string;
          colStatus: string;
          emptyTitle: string;
          emptyDescription: string;
          loadError: string;
          unknownClass: string;
          clubUnknown: string;
          notCompleted: string;
          investedYes: string;
          investedNo: string;
          historicalNote: string;
          viewProof: string;
          archivedProgress: string;
          statusClass: {
            IN_PROGRESS: string;
            SUBMITTED_FOR_VALIDATION: string;
            CLUB_APPROVED: string;
            COORDINATOR_APPROVED: string;
            FIELD_APPROVED: string;
            APPROVED: string;
            REJECTED: string;
            INVESTIDO: string;
            EXPIRED: string;
          };
        };
        tenure: {
          years: string;
          months: string;
          days: string;
        };
        sidebar: {
          yes: string;
        };
        sections: {
          locationTitle: string;
          fullDataTitle: string;
          contactsTitle: string;
          contactsEmpty: string;
          contactsMissingPayload: string;
          healthBlockTitle: string;
          healthEmpty: string;
        };
        fields: {
          name: string;
          paternalLastName: string;
          maternalLastName: string;
          birthday: string;
          gender: string;
          baptism: string;
          baptismYes: string;
          baptismNo: string;
          email: string;
          country: string;
          union: string;
          localField: string;
          district: string;
          church: string;
          internalId: string;
          registrationDate: string;
          lastUpdate: string;
          bloodType: string;
          bloodUnspecified: string;
          allergies: string;
          diseases: string;
          medicines: string;
        };
        contacts: {
          principal: string;
          call: string;
        };
        deletedAccount: string;
        anonymizedAccount: string;
        rolesOverview: {
          globalTitle: string;
          globalDescription: string;
          administrativeTitle: string;
          administrativeDescription: string;
          operationalTitle: string;
          operationalDescription: string;
          clubSectionsTitle: string;
          clubSectionsDescription: string;
          clubColumn: string;
          sectionColumn: string;
          roleColumn: string;
          noRoleAssigned: string;
        };
      };
      bulk: {
        title: string;
        description: string;
        breadcrumb: string;
        downloadTemplate: string;
        dropZone: {
          title: string;
          subtitle: string;
          browse: string;
          accept: string;
          columns: string;
        };
        preview: {
          title: string;
          subtitle: string;
          showingRowsOf: string;
          moreColumns: string;
          headersOk: string;
          headersInvalid: string;
          emptyFile: string;
          tooManyRows: string;
        };
        actions: {
          submit: string;
          cancel: string;
          uploadAnother: string;
          filterAll: string;
          filterSuccess: string;
          filterError: string;
        };
        results: {
          totalLabel: string;
          succeededLabel: string;
          failedLabel: string;
          inviteSent: string;
          inviteNotSent: string;
          createdHeader: string;
          emailHeader: string;
          rowHeader: string;
          detailHeader: string;
          statusHeader: string;
        };
        statusBadges: {
          success: string;
          error: string;
        };
        errorCodes: {
          validationFailed: string;
          duplicateInFile: string;
          emailAlreadyInUse: string;
          invalidRole: string;
          forbiddenRoleForActor: string;
          internalError: string;
          localFieldRequired: string;
        };
        toast: {
          success: string;
          partialSuccess: string;
          allFailed: string;
          fileTooLarge: string;
          fileTypeInvalid: string;
          fileEmpty: string;
          tooManyRows: string;
          generic: string;
        };
      };
    };
  };
  annual_folders: {
    toasts: {
      section_deleted: string;
      section_evaluated: string;
      rankings_recalculated: string;
      rankings_recalc_queued: string;
      rankings_recalc_skipped: string;
      rankings_recalculated_generic: string;
      section_updated: string;
      section_created: string;
      category_deleted: string;
      category_updated: string;
      category_created: string;
      template_updated: string;
      template_created: string;
      owner_catalogs_load_failed: string;
    };
    errors: {
      recalculate_rankings: string;
      save_evaluation_failed: string;
      save_section_failed: string;
      save_template_failed: string;
    };
    statusBadge: {
      open: string;
      submitted: string;
      under_evaluation: string;
      evaluated: string;
      closed: string;
    };
    templates: {
      backTitle: string;
      yearFallback: string;
      noRankingConfig: string;
      rankingComponentAnnualFolder: string;
      backSrOnly: string;
      sectionSingular: string;
      sectionPlural: string;
      minPointsSuffix: string;
      closingDatePrefix: string;
      addSection: string;
      loadingSections: string;
      noSectionsTitle: string;
      noSectionsDescription: string;
      tableColOrder: string;
      tableColName: string;
      tableColDescription: string;
      tableColRequired: string;
      tableColMaxPts: string;
      tableColMinPts: string;
      tableColActions: string;
      noDescription: string;
      editSection: string;
      deleteSection: string;
      mobileListLabel: string;
      deleteSectionTitle: string;
      deleteSectionDescription: string;
      cancel: string;
      deleteSectionConfirm: string;
      deletingSectionLoading: string;
      countOf: string;
      templateSingular: string;
      templatePlural: string;
      refresh: string;
      newTemplate: string;
      filtersTitle: string;
      clearFilters: string;
      filterByName: string;
      filterByNamePlaceholder: string;
      filterOwnerTierLabel: string;
      filterOwnerTierAll: string;
      filterOwnerTierUnion: string;
      filterOwnerTierLocalField: string;
      noResultsTitle: string;
      noTemplatesTitle: string;
      noResultsDescription: string;
      noTemplatesDescription: string;
      tableColClubType: string;
      tableColEcclesiasticalYear: string;
      tableColOwner: string;
      tableColSections: string;
      tableColStatus: string;
      statusActive: string;
      statusInactive: string;
      editTemplate: string;
      mobileTemplatesLabel: string;
      openTemplateAriaLabel: string;
      errorLoadSections: string;
      errorDeleteSection: string;
      errorRefresh: string;
    };
    templateDialog: {
      titleCreate: string;
      titleEdit: string;
      fieldName: string;
      fieldNamePlaceholder: string;
      fieldClubType: string;
      fieldClubTypePlaceholder: string;
      fieldClubTypeNone: string;
      fieldYear: string;
      fieldYearPlaceholder: string;
      fieldYearNone: string;
      fieldYearActive: string;
      fieldOwner: string;
      fieldOwnerTierUnion: string;
      fieldOwnerTierLocalField: string;
      fieldUnion: string;
      fieldUnionPlaceholder: string;
      fieldUnionNone: string;
      fieldLocalField: string;
      fieldLocalFieldPlaceholder: string;
      fieldLocalFieldNone: string;
      fieldMinPoints: string;
      fieldClosingDate: string;
      fieldLoading: string;
      cancel: string;
      submitCreate: string;
      submitEdit: string;
      submittingCreate: string;
      submittingEdit: string;
      descriptionDraft: string;
      descriptionEdit: string;
      budgetTitle: string;
      budgetMissing: string;
      budgetResolved: string;
      budgetPending: string;
      submitDraft: string;
      submittingDraft: string;
    };
    sectionDialog: {
      titleCreate: string;
      titleEdit: string;
      fieldName: string;
      fieldNamePlaceholder: string;
      fieldDescription: string;
      fieldDescriptionPlaceholder: string;
      fieldOrder: string;
      fieldRequired: string;
      fieldRequiredDescription: string;
      fieldMaxPoints: string;
      fieldMinPoints: string;
      cancel: string;
      submitCreate: string;
      submitEdit: string;
      submittingCreate: string;
      submittingEdit: string;
    };
    page: {
      title: string;
      description: string;
      errorFolderFallback: string;
      errorEnrollmentFallback: string;
      emptyNotFoundTitle: string;
      emptyNotFoundDescription: string;
      emptyNoActiveClubTitle: string;
      emptyNoActiveClubDescription: string;
      emptyContextFolderTitle: string;
      emptyContextFolderDescription: string;
    };
    pageCategories: {
      title: string;
      description: string;
      errorFallback: string;
    };
    pageTemplates: {
      title: string;
      description: string;
      errorFallback: string;
    };
    pageEvaluate: {
      title: string;
      description: string;
    };
    pageFolders: {
      titleList: string;
      titleDetail: string;
      descriptionList: string;
    };
    awardCategoriesClient: {
      editCategoryTitle: string;
      deleteCategoryTitle: string;
      colOrder: string;
      colName: string;
      colClubType: string;
      colMinPoints: string;
      colMaxPoints: string;
      colMinPct: string;
      colMaxPct: string;
      colTier: string;
      colStatus: string;
      scopeClub: string;
      scopeSection: string;
      scopeMember: string;
      scopeTabsAria: string;
      statusTabsAria: string;
      tabActive: string;
      tabLegacy: string;
      legacyBadge: string;
      categoryCount: string;
      refresh: string;
      newCategory: string;
      emptyActiveTitle: string;
      emptyLegacyTitle: string;
      emptyActiveDescription: string;
      emptyLegacyDescription: string;
      noLimit: string;
      tierBRONZE: string;
      tierSILVER: string;
      tierGOLD: string;
      tierDIAMOND: string;
      statusActive: string;
      statusInactive: string;
      actionEdit: string;
      actionDelete: string;
      editSr: string;
      deleteSr: string;
      categoriesAria: string;
      minPtsShort: string;
      maxPtsShort: string;
      minPctShort: string;
      maxPctShort: string;
      allTypes: string;
      typeFallback: string;
      loadError: string;
      deleteError: string;
    };
    awardCategoryFormDialog: {
      descriptionPlaceholder: string;
      maxPointsPlaceholder: string;
      saveButton: string;
      createButton: string;
      savingLoading: string;
      creatingLoading: string;
    };
    templatesClientPage: {
      publishTemplateTitle: string;
      deleteDraftTitle: string;
      copyDraftButton: string;
      copyDraftLoading: string;
      deleteDraftButton: string;
      deleteDraftLoading: string;
      publishButton: string;
      publishLoading: string;
    };
    budgetConfigList: {
      emptyTitle: string;
      emptyDescription: string;
    };
    budgetConfigForm: {
      steps: {
        scope: string;
        sections: string;
      };
      sectionsAllocationLabel: string;
      toastUpdated: string;
      toastCreated: string;
      saveFailed: string;
      allSectionsAdded: string;
      noSubsectionsLeft: string;
      atLeastOneSection: string;
      atLeastOneSubsection: string;
    };
    rankingConfigValidation: {
      componentKeyRequired: string;
      componentLabelRequired: string;
      componentPointsRequired: string;
      componentPointsInteger: string;
      componentPointsPositive: string;
      axisKeyRequired: string;
      axisLabelRequired: string;
      axisPointsRequired: string;
      axisPointsInteger: string;
      axisPointsPositive: string;
      scopeRequired: string;
      unionRequired: string;
      localFieldRequired: string;
      yearRequired: string;
      clubTypeRequired: string;
      totalRequired: string;
      totalInteger: string;
      totalPositive: string;
      axesSumMismatch: string;
      componentsSumMismatch: string;
      tierNameRequired: string;
      tierPercentRequired: string;
      tierPercentPositive: string;
    };
    budgetSectionCard: {
      subsectionsAllocationLabel: string;
    };
    validation: {
      name_min: string;
      name_max: string;
      description_max: string;
      order_min: string;
      max_points_min: string;
      minimum_points_min: string;
      club_type_required: string;
      ecclesiastical_year_required: string;
      owner_union_required: string;
      owner_local_field_required: string;
      name_min_2: string;
      composite_pct_min: string;
      composite_pct_max: string;
      order_min_0: string;
      composite_pct_invalid: string;
    };
    dialogs: {
      deleteCategory: {
        title: string;
        description: string;
        confirm: string;
        confirmLoading: string;
        cancel: string;
      };
      recalculateRankings: {
        title: string;
        description: string;
        confirm: string;
        confirmLoading: string;
        cancel: string;
      };
    };
    setup: {
      title: string;
      contactAdmin: string;
      years: string;
      "club-types": string;
      templates: string;
      ranking: string;
      unions: string;
      emptyHint: string;
      go: {
        years: string;
        "club-types": string;
        templates: string;
        ranking: string;
        unions: string;
      };
    };
  };
  folders: {
    toasts: {
      deleted: string;
      updated: string;
      created: string;
    };
    statusBadge: {
      active: string;
      inactive: string;
    };
    management: {
      searchPlaceholder: string;
      refreshButton: string;
      folderCount: string;
      noDescription: string;
      noResultsTitle: string;
      noResultsDescription: string;
      emptyTitle: string;
      emptyDescription: string;
      tableHeaderName: string;
      tableHeaderDescription: string;
      tableHeaderModules: string;
      tableHeaderSections: string;
      tableHeaderStatus: string;
      ariaFolderLink: string;
      ariaList: string;
      modulesLabel: string;
      sectionsLabel: string;
    };
    detail: {
      backButton: string;
      backLabel: string;
      refreshButton: string;
      moduleCount: string;
      sectionCount: string;
      noDescription: string;
      tabStructure: string;
      tabInfo: string;
      noModulesTitle: string;
      noModulesDescription: string;
      tableHeaderModule: string;
      tableHeaderDescription: string;
      tableHeaderOrder: string;
      tableHeaderSections: string;
      sectionsBadge: string;
      noSectionsInModule: string;
      infoId: string;
      infoName: string;
      infoDescription: string;
      infoStatus: string;
      infoModules: string;
      infoTotalSections: string;
      infoCreated: string;
      infoUpdated: string;
    };
    errors: {
      refresh_failed: string;
      folder_refresh_failed: string;
    };
    page: {
      title: string;
      description: string;
      errorLoad: string;
    };
    pageDetail: {
      errorLoad: string;
    };
    validation: {
      name_min: string;
      name_max: string;
      description_max: string;
    };
  };
  scoring_categories: {
    deleteDialog: {
      title: string;
      description: string;
      cancel: string;
      delete: string;
      deleting: string;
    };
    dialog: {
      namePlaceholder: string;
    };
    toasts: {
      deleted: string;
    };
    validation: {
      name_required: string;
      name_max: string;
      points_invalid: string;
    };
    errors: {
      status_change_failed: string;
      delete_failed: string;
      save_failed: string;
    };
    table: {
      loadFailed: string;
      forbidden: string;
      maxPointsNote: string;
      retry: string;
      inheritedCount: string;
      ownCount: string;
      newCategory: string;
      emptyTitle: string;
      emptyDesc: string;
      colName: string;
      colMaxPoints: string;
      colOrigin: string;
      colStatus: string;
      colActions: string;
      origin: {
        division: string;
        union: string;
        local_field: string;
      };
      activate: string;
      deactivate: string;
      statusActive: string;
      statusInactive: string;
      edit: string;
      delete: string;
      readOnly: string;
    };
    divisionPage: {
      pageTitle: string;
      pageDescription: string;
    };
    localTab: {
      description: string;
    };
    unionTab: {
      description: string;
    };
  };
  requests: {
    errors: {
      unexpected: string;
      refresh: string;
    };
    status: {
      PENDING: string;
      APPROVED: string;
      REJECTED: string;
    };
    client: {
      count: string;
      refresh: string;
      tabs: {
        all: string;
        pending: string;
        approved: string;
        rejected: string;
      };
    };
    transfers: {
      table: {
        columns: {
          requester: string;
          from: string;
          to: string;
          reason: string;
          status: string;
          date: string;
          actions: string;
        };
        empty: {
          title: string;
          description: string;
        };
        actions: {
          approve: string;
          reject: string;
          approveAriaLabel: string;
          rejectAriaLabel: string;
        };
      };
      dialog: {
        approveTitle: string;
        rejectTitle: string;
        approveDescription: string;
        rejectDescription: string;
      };
    };
    assignments: {
      table: {
        columns: {
          targetUser: string;
          section: string;
          roleToAssign: string;
          requestedBy: string;
          status: string;
          date: string;
          actions: string;
        };
        empty: {
          title: string;
          description: string;
        };
        actions: {
          approve: string;
          reject: string;
          approveAriaLabel: string;
          rejectAriaLabel: string;
        };
      };
      dialog: {
        approveTitle: string;
        rejectTitle: string;
        approveDescription: string;
        rejectDescription: string;
      };
    };
    pageMembership: {
      title: string;
      description: string;
      errorLoad: string;
      emptyTitle: string;
      emptyDescription: string;
    };
    pageConsentVerify: {
      title: string;
      description: string;
      errorLoad: string;
      emptyTitle: string;
      emptyDescription: string;
    };
    pageTransfers: {
      title: string;
      description: string;
      errorLoad: string;
      emptyTitle: string;
      emptyDescription: string;
    };
    pageAssignments: {
      title: string;
      description: string;
      errorLoad: string;
      emptyTitle: string;
      emptyDescription: string;
    };
    validation: {
      comment_required: string;
    };
  };
  finances: {
    toasts: {
      categories_load_failed: string;
      transaction_updated: string;
      transaction_created: string;
      transaction_deleted: string;
    };
    validation: {
      section_required: string;
      note_invalid: string;
      amount_invalid: string;
      category_required: string;
      date_required: string;
    };
    errors: {
      delete_transaction_failed: string;
      update_transaction_failed: string;
      create_transaction_failed: string;
      upload_evidence_failed: string;
      closed_note_required: string;
      period_closed: string;
    };
    dashboard: {
      summaryLoadError: string;
      transactionsLoadError: string;
      newTransactionButton: string;
      showing: string;
      exportButton: string;
      exportExcel: string;
      exportPdf: string;
      exporting: string;
      exportYearRequired: string;
      exportFailed: string;
      exportForbidden: string;
      exported: string;
      pagination: string;
    };
    form: {
      titleNew: string;
      titleEdit: string;
      descriptionNew: string;
      descriptionEdit: string;
      categoryLabel: string;
      categoryPlaceholder: string;
      categoryLoading: string;
      dateLabel: string;
      amountLabel: string;
      yearLabel: string;
      monthLabel: string;
      sectionLabel: string;
      sectionPlaceholder: string;
      sectionEmpty: string;
      descriptionPlaceholder: string;
      cancelButton: string;
      saveButton: string;
      createButton: string;
      evidenceLabel: string;
      evidenceHint: string;
      evidenceCount: string;
      evidenceLimit: string;
      evidenceImageOnly: string;
      evidenceAdd: string;
      evidenceRemove: string;
      noteLabel: string;
    };
    evidenceViewer: {
      title: string;
      descriptionFallback: string;
      itemLabel: string;
      openExternal: string;
    };
    delete: {
      title: string;
      descriptionPre: string;
      cannotUndo: string;
      descriptionFallback: string;
      cancelButton: string;
      confirmButton: string;
      reasonLabel: string;
      reasonPlaceholder: string;
    };
    months: {
      january: string;
      february: string;
      march: string;
      april: string;
      may: string;
      june: string;
      july: string;
      august: string;
      september: string;
      october: string;
      november: string;
      december: string;
    };
    page: {
      title: string;
      empty_no_clubs_title: string;
      empty_no_clubs_description: string;
    };
    clubSelector: {
      emptyTitle: string;
      emptyDescription: string;
    };
    byCategory: {
      title: string;
      incomeTitle: string;
      expenseTitle: string;
      total: string;
      movements: string;
      empty: string;
      loadError: string;
      yearRequired: string;
      movementsSr: string;
    };
    overview: {
      title: string;
      description: string;
      filters: {
        localField: string;
        allLocalFields: string;
      };
      totals: {
        label: string;
        income: string;
        expenses: string;
        net: string;
        balance: string;
        movements: string;
      };
      table: {
        club: string;
        localField: string;
        income: string;
        expenses: string;
        net: string;
        balance: string;
        movements: string;
        missedMonths: string;
        lastMovement: string;
        openClub: string;
      };
      missed: {
        tooltip: string;
      };
      loadError: string;
      empty: {
        title: string;
        description: string;
      };
      list: {
        columnSections: string;
        sectionsLabel: string;
        sectionInactive: string;
        noSections: string;
        findingClubs: string;
        findingBalance: string;
        findingUnreported: string;
        findingNegativeOne: string;
        findingNegativeMany: string;
        periodOpen: string;
        periodClosed: string;
        periodMixed: string;
        nothingIn: string;
        searchLabel: string;
        searchClear: string;
        noMatchTitle: string;
        noMatchDescription: string;
        pageOnly: string;
        footerTotals: string;
        mobileNet: string;
        mobileMovements: string;
        mobileMissed: string;
        mobileLast: string;
      };
      yearChip: string;
      autoCloseNote: string;
    };
    history: {
      categoryFallback: string;
      change: string;
      empty: string;
      listLabel: string;
      loadError: string;
      noValue: string;
      unknownActor: string;
      action: {
        create: string;
        update: string;
        delete: string;
      };
      field: {
        amount: string;
        finance_date: string;
        finance_category_id: string;
        description: string;
      };
    };
    period: {
      label: string;
      wholeYear: string;
      open: string;
      closed: string;
    };
    state: {
      wholeYear: string;
      closed: string;
      closedOn: string;
      open: string;
      closedReadOnly: string;
      closedEvidence: string;
      closedLineAdmin: string;
      openLine: string;
      openLineView: string;
      yearLineAdmin: string;
      yearLineReadOnly: string;
      yearLineView: string;
    };
    figures: {
      label: string;
      opening: string;
      income: string;
      expenses: string;
      netMonth: string;
      netPeriod: string;
      netHint: string;
      balance: string;
      openingMonth: string;
      openingYear: string;
      closingMonth: string;
      closingOpenMonth: string;
      closingYear: string;
      closingToday: string;
      movements: string;
      churchYear: string;
      churchYearRange: string;
      churchYearTotals: string;
    };
    ledger: {
      allSections: string;
      movements: string;
      viewAll: string;
      viewIncome: string;
      viewExpense: string;
      viewAfter: string;
      typeFilter: string;
      searchLabel: string;
      searchPlaceholder: string;
      typeIncome: string;
      typeExpense: string;
      tableLabel: string;
      listLabel: string;
      colDate: string;
      colMovement: string;
      colSection: string;
      colCapturedBy: string;
      colEvidence: string;
      colAmount: string;
      openRow: string;
      deleted: string;
      deletedBy: string;
      deletedNoDetail: string;
      deletedNotCounted: string;
      changesChip: string;
      hasChanges: string;
      closedRow: string;
      photos: string;
      noPhotos: string;
      notCounted: string;
      unknownActor: string;
      emptyTitle: string;
      emptyDescription: string;
      emptyFilteredTitle: string;
      emptyFilteredDescription: string;
    };
    sheet: {
      context: string;
      typeIncome: string;
      typeExpense: string;
      data: string;
      date: string;
      period: string;
      section: string;
      category: string;
      record: string;
      capturedBy: string;
      modifiedBy: string;
      neverModified: string;
      history: string;
      noHistory: string;
      evidence: string;
      evidenceOf: string;
      viewPhoto: string;
      addPhoto: string;
      uploading: string;
      noPhotos: string;
      photosClosed: string;
      photosKept: string;
      evidenceLimit: string;
      evidenceInvalid: string;
      evidenceAdded: string;
      evidenceFailed: string;
      edit: string;
      delete: string;
      deleteAsk: string;
      close: string;
      closedNeedsNote: string;
    };
    libro: {
      crumbRoot: string;
      allSections: string;
      sectionsLabel: string;
      categoryFilter: string;
      allCategories: string;
      searchPlaceholder: string;
      colCapturedBy: string;
      colEvidence: string;
      capturedBy: string;
      modifiedBy: string;
      evidence: string;
      addPhoto: string;
      tableFooter: string;
      sum: string;
      categoryNote: string;
      closePending: string;
      allClubs: string;
      clubsFooter: string;
      findingUnreported: string;
      noteLeadMove: string;
      noteLeadClosed: string;
      noteTail: string;
      noteHelp: string;
      counter: string;
      kindLabel: string;
      amountHelp: string;
      dateHelp: string;
      categoryHelp: string;
      sectionReadOnly: string;
      descriptionLabel: string;
      savesIn: string;
    };
    formNotice: {
      monthMove: string;
      blockedTitle: string;
      blockedClosed: string;
    };
  };
  certifications: {
    list: {
      empty_title: string;
      empty_description: string;
      col_name: string;
      col_description: string;
      col_duration: string;
      col_modules: string;
      col_status: string;
      view_detail: string;
      status_active: string;
      status_inactive: string;
      duration_weeks: string;
    };
    tree: {
      no_modules: string;
      sections_count: string;
      modules_count: string;
      no_sections: string;
      required: string;
      expand_all: string;
      collapse_all: string;
    };
  };
  certificationsAdmin: {
    panelTitle: string;
    panelDescription: string;
    newCertificationButton: string;
    workbenchDescription: string;
    immutableNotice: string;
    versionLabel: string;
    status: {
      DRAFT: string;
      PUBLISHED: string;
      RETIRED: string;
    };
    table: {
      name: string;
      versions: string;
      loading: string;
      empty: string;
      noVersions: string;
      createDraft: string;
      creatingDraft: string;
    };
    toasts: {
      draftCreated: string;
      draftCreateFailed: string;
      listLoadFailed: string;
      versionLoadFailed: string;
    };
    createDialog: {
      title: string;
      description: string;
      fieldName: string;
      fieldNamePlaceholder: string;
      fieldDescription: string;
      fieldDescriptionPlaceholder: string;
      cancel: string;
      submit: string;
      submitting: string;
      validation: {
        nameMin: string;
        nameMax: string;
        descriptionMax: string;
      };
      toasts: {
        created: string;
        createFailed: string;
      };
    };
    metadata: {
      title: string;
      fieldTitle: string;
      fieldDescription: string;
      fieldMinDuration: string;
      fieldMaxDuration: string;
      save: string;
      saving: string;
      toasts: {
        saved: string;
        saveFailed: string;
      };
    };
    tabs: {
      eligibility: string;
      tree: string;
    };
    eligibility: {
      title: string;
      description: string;
      addRule: string;
      empty: string;
      ruleType: string;
      ruleTypeLabels: {
        MIN_AGE: string;
        BAPTIZED: string;
        INVESTED_CLASS: string;
        ACTIVE_CLUB_TYPE: string;
        ACTIVE_ROLE: string;
      };
      fields: {
        minAge: string;
        classId: string;
        clubTypeId: string;
        roleId: string;
      };
      noConfigNeeded: string;
      moveUp: string;
      moveDown: string;
      remove: string;
      save: string;
      saving: string;
      validation: {
        minAgeInvalid: string;
        classIdRequired: string;
        clubTypeIdRequired: string;
        roleIdRequired: string;
      };
      toasts: {
        saved: string;
        saveFailed: string;
      };
    };
    tree: {
      title: string;
      description: string;
      addModule: string;
      addSection: string;
      addComponent: string;
      empty: string;
      moveUp: string;
      moveDown: string;
      remove: string;
      save: string;
      saving: string;
      fields: {
        moduleName: string;
        moduleNamePlaceholder: string;
        description: string;
        sectionName: string;
        sectionNamePlaceholder: string;
        instructions: string;
        required: string;
        componentType: string;
        label: string;
        minLength: string;
        maxLength: string;
        maxFiles: string;
        allowedMimeTypes: string;
        honorId: string;
        activityTypeId: string;
        statement: string;
        criteria: string;
      };
      componentTypeLabels: {
        TEXT_RESPONSE: string;
        FILE_EVIDENCE: string;
        LINKED_HONOR: string;
        LINKED_ACTIVITY: string;
        ATTESTATION: string;
        AUTO_VALIDATION: string;
      };
      validation: {
        moduleNameRequired: string;
        sectionNameRequired: string;
        componentLabelRequired: string;
        honorIdRequired: string;
        activityTypeIdRequired: string;
        statementRequired: string;
        criteriaRequired: string;
      };
      toasts: {
        saved: string;
        saveFailed: string;
      };
    };
    publishDialog: {
      trigger: string;
      title: string;
      confirmDescription: string;
      notReadyDescription: string;
      readyHint: string;
      notReadyHint: string;
      cancel: string;
      confirm: string;
      publishing: string;
      toasts: {
        published: string;
        failed: string;
      };
    };
    retireDialog: {
      trigger: string;
      title: string;
      description: string;
      cancel: string;
      confirm: string;
      retiring: string;
      toasts: {
        retired: string;
        failed: string;
      };
    };
    cloneDialog: {
      trigger: string;
      title: string;
      description: string;
      cancel: string;
      confirm: string;
      cloning: string;
      toasts: {
        cloned: string;
        failed: string;
      };
    };
  };
  activities: {
    toasts: {
      updated: string;
      created: string;
      deleted: string;
    };
    series: {
      toggle: string;
      toggleHelp: string;
      sessionDate: string;
      firstDate: string;
      endDate: string;
      viewingBanner: string;
      clearFilter: string;
      countsLine: string;
      extendUntil: string;
      previewError: string;
      kindWeeklyHint: string;
      kindIntervalHint: string;
      kindWeekly: string;
      kindInterval: string;
      weekday: string;
      everyDays: string;
      until: string;
      untilLabel: string;
      previewTitle: string;
      previewMore: string;
      previewLoading: string;
      dateRequired: string;
      created: string;
      createOne: string;
      createMany: string;
      saving: string;
      creating: string;
      saveChanges: string;
      badge: string;
      viewSeries: string;
      cancelFuture: string;
      cancelFutureConfirmTitle: string;
      cancelFutureConfirmBody: string;
      cancelFutureAction: string;
      canceled: string;
      extend: string;
      extendTitle: string;
      extendBody: string;
      extendAction: string;
      extended: string;
      dismiss: string;
      weekdays: {
        "1": string;
        "2": string;
        "3": string;
        "4": string;
        "5": string;
        "6": string;
        "7": string;
      };
      weekdaysShort: {
        "1": string;
        "2": string;
        "3": string;
        "4": string;
        "5": string;
        "6": string;
        "7": string;
      };
      intervalDecrease: string;
      intervalIncrease: string;
    };
    errors: {
      save_failed: string;
      delete_failed: string;
    };
    view: {
      selectClubPlaceholder: string;
      allTypes: string;
      refresh: string;
      newActivity: string;
      loading: string;
      activitiesFoundOne: string;
      activitiesFoundOther: string;
      errors: {
        loadFailed: string;
        retry: string;
      };
      types: {
        regular: string;
        especial: string;
        camporee: string;
      };
    };
    page: {
      title: string;
      description: string;
      empty_no_clubs_title: string;
      empty_no_clubs_description: string;
      error_load_clubs: string;
    };
    audience: {
      label: string;
      all: string;
      board: string;
      classes: string;
      allHelp: string;
      boardHelp: string;
      classesHelp: string;
      classesRequired: string;
      classesError: string;
      classesEmpty: string;
    };
    placeholders: {
      name: string;
      description: string;
      selectType: string;
      selectClubType: string;
      selectSection: string;
      location: string;
      latitude: string;
      longitude: string;
      selectModality: string;
      meetUrl: string;
      externalUrl: string;
    };
  };
  year_end: {
    page: {
      title: string;
    };
    header: {
      context: string;
      today: string;
      backToCurrent: string;
    };
    empty: {
      noYearTitle: string;
      noYearText: string;
      noAccessTitle: string;
      noAccessText: string;
      yearNotFoundTitle: string;
      yearNotFoundText: string;
      loadError: string;
    };
    field: {
      title: string;
      scope: string;
      openLead: string;
      openText: string;
      daysLeft: string;
      lastDay: string;
      openLine: string;
      openStart: string;
      nextLine: string;
      computedAt: string;
      closingLead: string;
      closingTextRunning: string;
      closingTextWaiting: string;
      closingLine: string;
      closingLineWaiting: string;
      closedLead: string;
      closedTextSystem: string;
      closedText: string;
      closedNext: string;
      closedNextPending: string;
      closedNoNext: string;
      closedClean: string;
      closedIssues: string;
      noReopen: string;
    };
    noNext: {
      title: string;
      text: string;
      action: string;
    };
    plan: {
      title: string;
      noSections: string;
      mom: {
        title: string;
        text: string;
      };
      reports: {
        title: string;
        text: string;
        withData: string;
        withoutData: string;
        notOpened: string;
        annual: string;
        quarter: string;
        late: string;
      };
      finance: {
        title: string;
        text: string;
      };
      enrollments: {
        title: string;
        text: string;
        textNoNext: string;
        active: string;
        pending: string;
      };
      folders: {
        title: string;
        text: string;
        evaluated: string;
        unevaluated: string;
      };
      investitures: {
        title: string;
        text: string;
        textNoNext: string;
      };
      others: {
        title: string;
        text: string;
        membership: string;
        classValidations: string;
        insurance: string;
        successions: string;
      };
      next: {
        title: string;
        text: string;
        missingTitle: string;
        missingText: string;
      };
    };
    breakdown: {
      toggle: string;
      unions: string;
      anchor: string;
      created: string;
    };
    blockers: {
      title: string;
      meta: string;
      empty: string;
      not_opened: {
        title: string;
        text: string;
      };
      late: {
        title: string;
        text: string;
      };
      no_data: {
        title: string;
        text: string;
      };
      folders: {
        title: string;
        text: string;
      };
      investitures: {
        title: string;
        text: string;
      };
      enrollments: {
        title: string;
        text: string;
      };
      links: {
        reports: string;
        folders: string;
        investitures: string;
        enrollments: string;
      };
    };
    receipt: {
      title: string;
      clean: string;
      issues: string;
      status: {
        done: string;
        pending: string;
        failed: string;
      };
      waiting: string;
      attempts: string;
      finishedAt: string;
      failuresToggle: string;
      moreFailures: string;
      steps: {
        member_of_month: {
          title: string;
          sub: string;
        };
        monthly_reports: {
          title: string;
          sub: string;
        };
        periodic_reports: {
          title: string;
          sub: string;
        };
        finance_period: {
          title: string;
          sub: string;
        };
        commit: {
          title: string;
          sub: string;
        };
        notices: {
          title: string;
          sub: string;
        };
      };
      nextActive: {
        title: string;
        sub: string;
      };
      nextPending: {
        title: string;
        sub: string;
      };
      nextWaiting: {
        title: string;
        sub: string;
      };
    };
    leftover: {
      title: string;
      item: string;
      text: string;
    };
    history: {
      title: string;
      count: string;
      empty: string;
      loadError: string;
      bySystem: string;
      byUser: string;
      notFinished: string;
      totals: string;
      status: {
        running: string;
        failed: string;
      };
      open: string;
      current: string;
    };
  };
  inventory: {
    condition: {
      bueno: string;
      regular: string;
      malo: string;
    };
    form: {
      step_indicator: string;
      step_main: string;
      step_details: string;
      step_details_hint: string;
      next: string;
      back: string;
      condition: string;
      serial_number: string;
      purchase_date: string;
      estimated_value: string;
      location: string;
      assigned_to: string;
      notes: string;
    };
    validation: {
      name_min: string;
      name_max: string;
      description_max: string;
      category_required: string;
      amount_min_create: string;
      amount_min: string;
      serial_number_max: string;
      purchase_date_invalid: string;
      estimated_value_min: string;
      estimated_value_invalid: string;
      location_max: string;
      assigned_to_max: string;
      notes_max: string;
    };
    placeholders: {
      name: string;
      description: string;
      selectCategory: string;
      quantity: string;
      serial_number: string;
      estimated_value: string;
      location: string;
      assigned_to: string;
      notes: string;
    };
    landing: {
      metaTitle: string;
      title: string;
      breadcrumb: string;
      loading: string;
      finding: {
        attention: string;
        none: string;
        bad: string;
        scopeField: string;
        scopeMany: string;
        error: string;
      };
      columns: {
        club: string;
        sections: string;
        field: string;
        bad: string;
        lastChange: string;
        open: string;
        items: string;
        pieces: string;
        attention: string;
        value: string;
      };
      attention: {
        heading: string;
        label: string;
        showAll: string;
        showLess: string;
        bad: string;
        regular: string;
        mobileValue: string;
        mobileSub: string;
        rowLabel: string;
        emptyTitle: string;
        emptyText: string;
        error: string;
      };
      all: {
        heading: string;
        label: string;
        allFields: string;
        search: string;
        searchLabel: string;
        inBad: string;
        noInventory: string;
        allGood: string;
        mobileAttention: string;
        mobileSub: string;
        rowLabel: string;
        footerSort: string;
        footerSource: string;
        empty: string;
        searchEmpty: string;
        clearSearch: string;
      };
    };
    club: {
      metaTitle: string;
      register: string;
      registerIn: string;
      chooseSection: string;
      readOnly: string;
      footer: string;
      summary: {
        label: string;
        sections: string;
        items: string;
        pieces: string;
        attention: string;
        value: string;
        lastChange: string;
      };
      filters: {
        search: string;
        searchLabel: string;
        condition: string;
        all: string;
        category: string;
        allCategories: string;
        jump: string;
        matching: string;
        clear: string;
      };
      section: {
        meta: string;
        metaAttention: string;
        new: string;
        newIn: string;
        tableLabel: string;
        emptyTitle: string;
        emptyText: string;
        emptyTextCreate: string;
        filtered: string;
        error: string;
      };
      group: {
        items: string;
        bad: string;
        regular: string;
        noCategory: string;
      };
      columns: {
        photo: string;
        item: string;
        condition: string;
        amount: string;
        value: string;
        assigned: string;
        updated: string;
        actions: string;
      };
      row: {
        serial: string;
        noSerial: string;
        noPhoto: string;
        label: string;
      };
      menu: {
        label: string;
        history: string;
        edit: string;
        delete: string;
        deleteWhy: string;
      };
      condition: {
        title: string;
        trigger: string;
        note: string;
        saved: string;
      };
      amount: {
        title: string;
        has: string;
        label: string;
        decrease: string;
        increase: string;
        note: string;
        result: string;
        invalid: string;
        trigger: string;
        saved: string;
      };
      cancel: string;
      save: string;
      noChanges: string;
      notFound: {
        title: string;
        text: string;
        back: string;
      };
      error: {
        title: string;
      };
      errors: {
        territoryReadOnly: string;
        scopeMissing: string;
        notFound: string;
        forbidden: string;
        invalid: string;
        offline: string;
        generic: string;
      };
    };
    item: {
      context: string;
      noCategory: string;
      photos: string;
      photo: string;
      noPhotos: string;
      close: string;
      quick: {
        heading: string;
        amount: string;
        condition: string;
        decrease: string;
        increase: string;
        diffAmount: string;
        undo: string;
        save: string;
        saved: string;
      };
      data: {
        heading: string;
        amount: string;
        value: string;
        valueDetail: string;
        noValue: string;
        location: string;
        assigned: string;
        serial: string;
        purchased: string;
        description: string;
        notes: string;
      };
      history: {
        heading: string;
        created: string;
        deleted: string;
        system: string;
        loading: string;
        error: string;
        empty: string;
        byAt: string;
        empty_value: string;
        yes: string;
        no: string;
      };
      fields: {
        name: string;
        description: string;
        inventory_category_id: string;
        amount: string;
        condition: string;
        serial_number: string;
        purchase_date: string;
        estimated_value: string;
        location: string;
        assigned_to: string;
        notes: string;
        active: string;
      };
      edit: string;
      delete: string;
      readOnly: string;
      deleteWhy: string;
      form: {
        titleNew: string;
        titleEdit: string;
        where: string;
        name: string;
        description: string;
        category: string;
        amount: string;
        noCategories: string;
        addTo: string;
        valueHint: string;
        cancel: string;
        create: string;
        save: string;
        creating: string;
        saving: string;
        created: string;
        updated: string;
        titleEditFallback: string;
      };
    };
    delete: {
      title: string;
      text: string;
      sheetTitle: string;
      sheetText: string;
      sheetTextValue: string;
      confirm: string;
      cancel: string;
      deleting: string;
      done: string;
    };
  };
  units_admin: {
    validation: {
      member_required: string;
    };
    errors: {
      create_record_failed: string;
      add_member_failed: string;
      load_units_failed: string;
      remove_member_failed: string;
      update_value_failed: string;
      load_records_failed: string;
      deactivate_unit_failed: string;
    };
    toasts: {
      member_added: string;
      member_removed: string;
      weekly_record_created: string;
      unit_deactivated: string;
    };
    memberCombobox: {
      searchPlaceholder: string;
      loading: string;
      empty: string;
      clearSelection: string;
      loadError: string;
    };
    unitForm: {
      generalData: string;
      leaders: string;
      requiredHint: string;
      requiredHintSuffix: string;
      name: string;
      namePlaceholder: string;
      clubSection: string;
      clubSectionEmpty: string;
      clubType: string;
      captain: string;
      captainPlaceholder: string;
      secretary: string;
      secretaryPlaceholder: string;
      advisor: string;
      advisorPlaceholder: string;
      substituteAdvisor: string;
      substituteAdvisorOptional: string;
      substituteAdvisorPlaceholder: string;
      submitCreate: string;
      submitEdit: string;
      submittingCreate: string;
      submittingEdit: string;
      clubTypeAdventurers: string;
      clubTypePathfinders: string;
      clubTypeMasterGuides: string;
    };
    placeholders: {
      selectMember: string;
    };
    a11y: {
      removeMember: string;
      editUnit: string;
      deleteUnit: string;
    };
    weeklyRecords: {
      maxPointsTitle: string;
    };
  };
  system_config: {
    errors: {
      unexpected: string;
    };
    table: {
      col_key: string;
      col_value: string;
      col_description: string;
      col_type: string;
      col_actions: string;
      action_edit: string;
      action_edit_key: string;
      no_description: string;
      no_type: string;
      empty_title: string;
      empty_description: string;
    };
    client: {
      entry_count: string;
      btn_refresh: string;
      error_refresh: string;
    };
    groups: {
      investiture: string;
      reports: string;
      scoring: string;
      membership: string;
      member_ranking: string;
      ranking: string;
      activity_reminder_minutes_before: string;
      validation: string;
      activities: string;
      finances: string;
      notifications: string;
      field_payment_orders: string;
      general: string;
    };
    validation: {
      config_value_required: string;
    };
  };
  shared: {
    shell: {
      sidebar: {
        groupPending: string;
        toggleGroup: string;
      };
      userMenu: {
        trigger: string;
        role: string;
        profile: string;
        theme: string;
        themeLight: string;
        themeDark: string;
        themeSystem: string;
        language: string;
        compact: string;
        logout: string;
      };
      languages: {
        es: string;
        en: string;
        fr: string;
        "pt-BR": string;
      };
      search: {
        trigger: string;
        placeholder: {
          pages: string;
          clubs: string;
          people: string;
        };
        recent: string;
        pending: string;
        actions: string;
        general: string;
        empty: {
          pages: string;
          clubs: string;
          people: string;
        };
        newClub: string;
        newUser: string;
        newNotification: string;
        newActivity: string;
        hintMove: string;
        hintOpen: string;
        hintClose: string;
        people: string;
        allClubs: string;
        allPeople: string;
        inactive: string;
        searching: string;
        searchFailed: string;
      };
      errors: {
        crashTitle: string;
        crashDescription: string;
        notFoundTitle: string;
        notFoundDescription: string;
        search: string;
        goHome: string;
        forbiddenDescription: string;
        territoryTitle: string;
        territoryDescription: string;
        logout: string;
      };
    };
    kit: {
      errorState: {
        title: string;
        description: string;
        retry: string;
        copyDetail: string;
        copied: string;
        detail: string;
        forbiddenTitle: string;
        forbiddenDescription: string;
        offlineTitle: string;
        offlineDescription: string;
        rateLimitedTitle: string;
        rateLimitedDescription: string;
        notFoundTitle: string;
        notFoundDescription: string;
      };
      staleData: {
        message: string;
        retry: string;
      };
      toast: {
        retry: string;
      };
      confirm: {
        cancel: string;
        confirm: string;
        working: string;
        typed: string;
      };
      reason: {
        label: string;
        placeholder: string;
        hint: string;
        tooShort: string;
        counter: string;
      };
      steps: {
        stepline: string;
        next: string;
      };
      sectionForm: {
        sections: string;
        unsaved: string;
        save: string;
        cancel: string;
      };
      scope: {
        label: string;
        search: string;
        empty: string;
        all: string;
        change: string;
      };
      splitInbox: {
        saveNext: string;
        next: string;
        position: string;
        empty: string;
      };
      settings: {
        save: string;
        unsaved: string;
        cancel: string;
      };
      rail: {
        navLabel: string;
        select: string;
      };
    };
    pageSkeleton: {
      loading: string;
    };
    notFound: {
      title: string;
      description: string;
      backHome: string;
    };
    comingSoon: {
      title: string;
      description: string;
      backHome: string;
    };
    formModal: {
      discardTitle: string;
      discardText: string;
      discardKeep: string;
      discardConfirm: string;
      close: string;
      stepOf: string;
      back: string;
      continue: string;
      stepIncomplete: string;
    };
    errors: {
      unexpected: string;
      dashboardTitle: string;
      dashboardDescription: string;
      dashboardHeading: string;
      dashboardBody: string;
      dashboardRetry: string;
      dashboardGoHome: string;
      notFoundTitle: string;
      notFoundBody: string;
      notFoundGoHome: string;
    };
    pagination: {
      showing: string;
      perPage: string;
      pageOf: string;
      prevPage: string;
      nextPage: string;
    };
    sortable: {
      sortBy: string;
      sortedAscending: string;
      sortedDescending: string;
    };
    pageHeader: {
      breadcrumbNav: string;
    };
    errorBanner: {
      forbidden: string;
      missing: string;
      rateLimited: string;
      goToLogin: string;
      retry: string;
    };
    routeError: {
      title: string;
      description: string;
      retry: string;
      goHome: string;
    };
    errorRetry: {
      retry: string;
      loadClubScore: string;
      loadAttendance: string;
      loadLeadership: string;
    };
    appMetadata: {
      title: string;
      description: string;
    };
    uiPrimitives: {
      close: string;
      more: string;
      rowActions: string;
      rowActionsColumn: string;
      toggleSidebar: string;
      sidebarTitle: string;
      sidebarDescription: string;
    };
    actionErrors: {
      forbidden: string;
      unauthenticated: string;
    };
  };
  translations: {
    label_name: string;
    label_description: string;
    helper_optional: string;
    label_ideal: string;
    grid_title: string;
    grid_hint: string;
    grid_language: string;
    grid_translated: string;
    grid_untranslated: string;
    grid_name_in: string;
  };
  memberRankingWeights: {
    formDialog: {
      clasePercent: string;
      investiduraPercent: string;
      campanaPercent: string;
      allTypes: string;
      anoEclesiastico: string;
      allYears: string;
    };
    table: {
      fallbackClubType: string;
      fallbackYear: string;
      defaultCardTitle: string;
      defaultBadge: string;
      editDefaultTitle: string;
      editButton: string;
      labelClase: string;
      labelInvestidura: string;
      labelCampana: string;
      overridesHeading: string;
      createOverride: string;
      emptyTitle: string;
      emptyDescription: string;
      colClubType: string;
      colAnoEclesiastico: string;
      colClase: string;
      colInvestidura: string;
      colCampana: string;
      colSuma: string;
      colAcciones: string;
      editOverrideTitle: string;
      deleteOverrideTitle: string;
      deleteButton: string;
    };
    pages: {
      list: {
        title: string;
        description: string;
        breadcrumbLabel: string;
        cannotShow: string;
      };
      new: {
        title: string;
        description: string;
        breadcrumbLabel: string;
        back: string;
      };
      edit: {
        titleDefault: string;
        titleOverride: string;
        description: string;
        breadcrumbDefault: string;
        breadcrumbOverride: string;
        back: string;
        cannotLoad: string;
      };
    };
    weightsPage: {
      deleteTitle: string;
      deleteDescription: string;
      deleteCancel: string;
      deleteConfirm: string;
      deleteConfirmLoading: string;
      deleteSuccess: string;
    };
    sumIndicator: {
      label: string;
      valid: string;
      invalid: string;
    };
  };
  materials: {
    components: {
      categoriesTable: {
        editAriaLabel: string;
        deleteAriaLabel: string;
        statusActive: string;
        statusInactive: string;
      };
      inventoryTable: {
        editAriaLabel: string;
        deactivateAriaLabel: string;
        statusActive: string;
        statusInactive: string;
        colProduct: string;
        colLocalField: string;
        colProgram: string;
        colCategory: string;
        colPrice: string;
        colStock: string;
        colStatus: string;
        colActions: string;
      };
    };
    orders: {
      metaTitle: string;
      title: string;
      loading: string;
      finding: {
        operate: string;
        late: string;
        oldestOperate: string;
        superviseMany: string;
        superviseOne: string;
        oldestSupervise: string;
        steps: {
          review: string;
          receipt: string;
          deliver: string;
        };
        noneOperate: string;
        noneSupervise: string;
        waitingClub: string;
        error: string;
      };
      account: {
        single: string;
        singleText: string;
        many: string;
        manyCount: string;
        operateText: string;
        superviseText: string;
        register: string;
        view: string;
      };
      tabs: {
        label: string;
        todoOperate: string;
        todoSupervise: string;
        waiting: string;
        refunds: string;
        closed: string;
      };
      steps: {
        labelOperate: string;
        labelSupervise: string;
        all: string;
        operate: {
          review: string;
          receipt: string;
          deliver: string;
        };
        supervise: {
          review: string;
          receipt: string;
          deliver: string;
        };
      };
      filters: {
        field: string;
        allFields: string;
        club: string;
        allClubs: string;
        entrega: string;
        entregaAll: string;
        recoger: string;
        envio: string;
        search: string;
        searchLabel: string;
        closedLabel: string;
        closedAll: string;
        entregada: string;
        cancelada: string;
      };
      columns: {
        order: string;
        club: string;
        field: string;
        todoOperate: string;
        todoSupervise: string;
        pieces: string;
        total: string;
        inStep: string;
        action: string;
        unpaidSince: string;
        toRefund: string;
        waiting: string;
        reason: string;
        state: string;
        closedOn: string;
        paymentData: string;
      };
      row: {
        created: string;
        unresolved: string;
        soldOut: string;
        ready: string;
        receiptNth: string;
        receiptNew: string;
        envio: string;
        recoger: string;
        late: string;
        days: string;
        today: string;
        unpaidLong: string;
        waitingDays: string;
        cancelledOn: string;
        mobileUnpaid: string;
        mobileWaiting: string;
        label: string;
        shortage: string;
        mismatch: string;
        paymentInOrder: string;
        paymentMissing: string;
      };
      actions: {
        review: string;
        receipt: string;
        deliver: string;
        view: string;
        refund: string;
        refundAria: string;
      };
      notes: {
        readOnly: string;
        anchor: string;
        waiting: string;
        refundsOperate: string;
        refundsSupervise: string;
        panel: string;
      };
      footer: {
        count: string;
        lateRule: string;
      };
      empty: {
        noneOperate: string;
        noneSupervise: string;
        noneText: string;
        filtered: string;
        clearFilters: string;
        waiting: string;
        refunds: string;
        refundsText: string;
        closed: string;
      };
      scope: {
        title: string;
        description: string;
      };
      refund: {
        title: string;
        description: string;
        confirm: string;
        back: string;
        done: string;
      };
    };
    order: {
      metaTitle: string;
      breadcrumb: string;
      loadingTitle: string;
      subtitle: string;
      states: {
        en_revision: string;
        aprobada: string;
        pagada: string;
        entregada: string;
        cancelada: string;
      };
      chips: {
        refundPending: string;
        refundDone: string;
        late: string;
        matches: string;
        mismatch: string;
        soldOut: string;
        low: string;
      };
      cancelNote: {
        title: string;
        by: string;
      };
      lines: {
        title: string;
        meta: string;
        unresolved: string;
        markFit: string;
        markedToast: string;
        label: string;
        columns: {
          product: string;
          ordered: string;
          stockToday: string;
          availability: string;
          price: string;
          amount: string;
        };
        avail: {
          disponible: string;
          parcial: string;
          agotado: string;
          pendiente: string;
        };
        partialOf: string;
        partialThere: string;
        partialOfQty: string;
        partialHint: string;
        partialError: string;
        short: string;
        availabilityOf: string;
        partialLabel: string;
        inStock: string;
        saveHint: string;
        subtotal: string;
        shipping: string;
        shippingFrozen: string;
        notApplicable: string;
        total: string;
      };
      notes: {
        title: string;
      };
      receipt: {
        pendingTitle: string;
        nth: string;
        meta: string;
        viewLarge: string;
        older: string;
        listTitle: string;
        status: {
          pendiente: string;
          aprobado: string;
          rechazado: string;
        };
        rejectedBy: string;
        approvedBy: string;
        reason: string;
        viewFile: string;
        previewLabel: string;
        noPreview: string;
        someone: string;
      };
      rail: {
        label: string;
        state: string;
        viewStates: string;
        since: string;
        closedOn: string;
      };
      next: {
        resolveLines: string;
        soldOutOperate: string;
        soldOutSupervise: string;
        shortOperate: string;
        shortSupervise: string;
        noAccount: string;
        readyOperate: string;
        readySupervise: string;
        receiptOperate: string;
        receiptSupervise: string;
        awaiting: string;
        deliverEnvio: string;
        deliverRecoger: string;
        refundDone: string;
        refundPending: string;
        closed: string;
      };
      compare: {
        label: string;
        total: string;
        declared: string;
        diff: string;
        note: string;
      };
      totals: {
        total: string;
        pieces: string;
        shipping: string;
        shippingFrozen: string;
        refundPending: string;
        refundDone: string;
      };
      actions: {
        approve: string;
        approvePayment: string;
        reject: string;
        deliver: string;
        cancel: string;
        refund: string;
        refundHint: string;
        waitingClub: string;
        waitToday: string;
        waitDays: string;
        next: string;
        nextHint: string;
        back: string;
        backRefunds: string;
        noneLeft: string;
        stepLabel: {
          review: string;
          receipt: string;
          deliver: string;
        };
        stepLeft: {
          review: string;
          receipt: string;
          deliver: string;
        };
        toastLeft: string;
      };
      blocked: {
        unresolved: string;
        soldOut: string;
        short: string;
        shortOne: string;
        noAccount: string;
        noAccountLink: string;
      };
      supervise: {
        operates: string;
        waiting: string;
        refund: string;
        closed: string;
      };
      pay: {
        title: string;
        frozen: string;
        preview: string;
        bank: string;
        holder: string;
        clabe: string;
        copy: string;
        copyClabe: string;
        copyAll: string;
        copyAllWhat: string;
        copied: string;
        keeps: string;
        previewNote: string;
        noAccount: string;
        approvedWithout: string;
        cancelledBefore: string;
      };
      delivery: {
        title: string;
        mode: string;
        envio: string;
        recoger: string;
        where: string;
        noAddress: string;
      };
      approve: {
        title: string;
        description: string;
        shipping: string;
        confirm: string;
        back: string;
        done: string;
      };
      approvePayment: {
        title: string;
        description: string;
        mismatch: string;
        confirm: string;
        back: string;
        done: string;
      };
      reject: {
        label: string;
        placeholder: string;
        hint: string;
        tooShort: string;
        counter: string;
        back: string;
        confirm: string;
        done: string;
      };
      deliver: {
        title: string;
        envio: string;
        recoger: string;
        confirm: string;
        back: string;
        done: string;
      };
      cancel: {
        title: string;
        close: string;
        restoreStock: string;
        refund: string;
        seesReason: string;
        label: string;
        hint: string;
        tooShort: string;
        counter: string;
        confirm: string;
        back: string;
        done: string;
        doneRefund: string;
      };
      refund: {
        done: string;
      };
      statesSheet: {
        context: string;
        title: string;
        created: string;
        approved: string;
        receiptUploaded: string;
        receiptRejected: string;
        receiptApproved: string;
        paid: string;
        delivered: string;
        cancelled: string;
        refundDone: string;
        refundPendingExtra: string;
        note: string;
        label: string;
      };
      notFound: {
        title: string;
        back: string;
      };
      error: {
        title: string;
      };
      errors: {
        superviseOnly: string;
        panelScope: string;
        scopeMissing: string;
        accountMissing: string;
        folioAmbiguous: string;
        refundNotPending: string;
        cancelReasonTooShort: string;
        notFound: string;
        linesFrozen: string;
        unresolvedLines: string;
        insufficientStock: string;
        insufficientStockGeneric: string;
        stateChanged: string;
        cancelForbidden: string;
        forbidden: string;
        rejectReasonInvalid: string;
        offline: string;
        generic: string;
        stockNegative: string;
        variantRequired: string;
        stockQtyInvalid: string;
        productNotFound: string;
        skuDuplicate: string;
        hasOpenOrders: string;
        categoryShared: string;
        categoryInUse: string;
        categoryNotFound: string;
        slugDuplicate: string;
        overrideIncomplete: string;
        localFieldRequired: string;
        fieldNotFound: string;
      };
    };
    catalog: {
      metaTitle: string;
      title: string;
      loading: string;
      finding: {
        products: string;
        productsIn: string;
        agotados: string;
        pocas: string;
        none: string;
        chooseField: string;
        error: string;
      };
      newProduct: string;
      newCategory: string;
      tabs: {
        label: string;
        stock: string;
        categories: string;
      };
      filters: {
        field: string;
        chooseField: string;
        program: string;
        allPrograms: string;
        stock: string;
        all: string;
        out: string;
        low: string;
        status: string;
        active: string;
        inactive: string;
        allStatus: string;
        search: string;
        searchLabel: string;
      };
      table: {
        label: string;
        product: string;
        price: string;
        stock: string;
        status: string;
        actions: string;
      };
      group: {
        products: string;
        agotados: string;
        pocas: string;
      };
      row: {
        tallas: string;
        colores: string;
        option: string;
        label: string;
        labelInactive: string;
        pieces: string;
        inactive: string;
        out: string;
        low: string;
        menu: string;
        edit: string;
        deactivate: string;
        activate: string;
      };
      stock: {
        trigger: string;
        triggerOption: string;
        title: string;
        titleOption: string;
        line: string;
        mode: string;
        add: string;
        subtract: string;
        set: string;
        qty: string;
        result: string;
        integer: string;
        negative: string;
        cancel: string;
        save: string;
        saved: string;
        savedOption: string;
      };
      sheet: {
        context: string;
        figures: string;
        price: string;
        stock: string;
        byOption: string;
        total: string;
        pieces: string;
        optionsNote: string;
        data: string;
        program: string;
        category: string;
        field: string;
        description: string;
        noDescription: string;
        edit: string;
        deactivate: string;
        activate: string;
        readOnly: string;
      };
      toggle: {
        title: string;
        text: string;
        confirm: string;
        deactivated: string;
        activated: string;
      };
      footer: {
        count: string;
        tap: string;
        low: string;
      };
      notes: {
        readOnly: string;
        stock: string;
      };
      empty: {
        filtered: string;
        clearFilters: string;
        none: string;
        noneOperate: string;
        noneSupervise: string;
        chooseField: string;
      };
      categories: {
        intro: string;
        label: string;
        category: string;
        usedBy: string;
        usedByLine: string;
        nobody: string;
        products: string;
        order: string;
        status: string;
        action: string;
        active: string;
        inactive: string;
        edit: string;
        editLabel: string;
        locked: string;
        footer: string;
        empty: string;
        emptyText: string;
        error: string;
        activeLocked: string;
      };
      scope: {
        title: string;
        description: string;
      };
    };
    collection: {
      metaTitle: string;
      title: string;
      titleField: string;
      loading: string;
      breadcrumb: string;
      chip: {
        ready: string;
        missing: string;
      };
      finding: {
        source: string;
        missing: string;
        many: string;
        without: string;
        withoutCount: string;
        error: string;
      };
      readOnly: string;
      account: {
        heading: string;
        field: string;
        notUsed: string;
        bank: string;
        holder: string;
        clabe: string;
        account: string;
        unregistered: string;
        unusable: string;
        sharedRead: string;
        sharedEdit: string;
        switch: string;
        switchHint: string;
        materials: string;
        edit: string;
        uses: string;
        missingEdit: string;
        missingRead: string;
        usesWaiting: string;
        missingEditWaiting: string;
        missingReadWaiting: string;
      };
      form: {
        label: string;
        bank: string;
        holder: string;
        clabe: string;
        clabeHint: string;
        bankRequired: string;
        holderRequired: string;
        clabeLength: string;
        clabeEmpty: string;
        cancel: string;
        save: string;
        saved: string;
      };
      off: {
        title: string;
        text: string;
        textMissing: string;
        confirm: string;
        done: string;
      };
      delivery: {
        heading: string;
        shipping: string;
        pickup: string;
        noPickupHint: string;
        noPickup: string;
        note: string;
        updated: string;
        edit: string;
        title: string;
        subtitle: string;
        shippingCost: string;
        pickupAddress: string;
        shippingInvalid: string;
        pickupShort: string;
        cancel: string;
        save: string;
        saved: string;
      };
      table: {
        label: string;
        field: string;
        account: string;
        source: string;
        bank: string;
        clabe: string;
        shipping: string;
        updated: string;
        open: string;
        sourceField: string;
        sourceMaterials: string;
        rowLabel: string;
        noAccount: string;
        shippingShort: string;
      };
      footer: {
        order: string;
        tap: string;
      };
      noteEdit: string;
      noteRead: string;
      empty: string;
      outOfReach: string;
      back: string;
      error: string;
      scope: {
        title: string;
        description: string;
      };
    };
  };
  support: {
    pages: {
      reports: {
        title: string;
        description: string;
        loadError: string;
        emptyTitle: string;
        emptyDescription: string;
        summaryOpen: string;
        summaryInProgress: string;
        summaryResolved: string;
        filtersTitle: string;
        searchPlaceholder: string;
        searchButton: string;
        statusPlaceholder: string;
        statusAll: string;
        categoryPlaceholder: string;
        categoryAll: string;
        emptyFilteredTitle: string;
        emptyFilteredDescription: string;
        colReport: string;
        colUser: string;
        colCategory: string;
        colStatus: string;
        colDate: string;
        colAttention: string;
        technicalContext: string;
        noName: string;
        toastStatusUpdated: string;
        updateError: string;
        noData: string;
        contentError: string;
        statuses: {
          open: string;
          in_progress: string;
          resolved: string;
          closed: string;
        };
        categories: {
          bug: string;
          feature_request: string;
          account: string;
          data_issue: string;
          performance: string;
          other: string;
        };
      };
    };
  };
  classes: {
    relations: {
      selectHonorPlaceholder: string;
      selectClassPlaceholder: string;
      noModule: string;
      moduleOf: string;
      deleteAria: string;
      honorDeleteTitle: string;
      honorDeleteDescription: string;
      prerequisiteDeleteTitle: string;
      prerequisiteDeleteDescription: string;
      cancel: string;
      delete: string;
      deleting: string;
    };
    list: {
      empty_title: string;
      empty_description: string;
      col_order: string;
      col_name: string;
      col_club_type: string;
      col_modules: string;
      col_status: string;
      view_detail: string;
      col_duration: string;
      col_availability: string;
    };
    counselorAssignments: {
      responsibilityAriaLabel: string;
      justificationPlaceholder: string;
      responsibilityPrimary: string;
      responsibilityAssistant: string;
      responsibilitySubstitute: string;
      responsibilityFallback: string;
    };
    tree: {
      no_modules: string;
      sections_count: string;
      modules_count: string;
      no_sections: string;
      expand_all: string;
      collapse_all: string;
      section_fallback: string;
      module_fallback: string;
      status_inactive: string;
    };
    status: {
      active: string;
      inactive: string;
    };
    pages: {
      list: {
        title: string;
        description: string;
        loadFailed: string;
        countSingular: string;
        countPlural: string;
      };
      detail: {
        description: string;
        back: string;
        infoCardTitle: string;
        labelId: string;
        labelClubType: string;
        labelOrder: string;
        labelStatus: string;
        labelMaxPoints: string;
        labelMinPoints: string;
        statOrder: string;
        statModules: string;
        statSections: string;
        statPoints: string;
        tabStructure: string;
        structureCardTitle: string;
        modulesEndpointMissing: string;
        labelDuration: string;
        labelAvailableFrom: string;
        labelAvailableUntil: string;
        statDuration: string;
      };
    };
    expiration: {
      title: string;
      description: string;
      yearLabel: string;
      currentYearOption: string;
      dryRun: string;
      apply: string;
      modeDryRun: string;
      modeApply: string;
      result: string;
      confirmApply: string;
    };
    display: {
      yearSingular: string;
      yearPlural: string;
      yearFallback: string;
      availableFromAnyYear: string;
      noProgrammedExpiration: string;
      availableFromYear: string;
      availableUntilYear: string;
    };
  };
  membership: {
    pending: {
      description: string;
      no_active_sections_title: string;
      no_active_sections_description: string;
      section_label: string;
      section_placeholder: string;
      section_fallback: string;
      load_error: string;
    };
    table: {
      count_one: string;
      count_other: string;
      count_verify_only_one: string;
      count_verify_only_other: string;
      refresh: string;
      refresh_error: string;
      col_member: string;
      col_role: string;
      col_requested: string;
      col_expires: string;
      col_actions: string;
      empty_title: string;
      empty_description: string;
      empty_title_verify_only: string;
      empty_description_verify_only: string;
      aria_approve: string;
      aria_reject: string;
      tooltip_approve: string;
      tooltip_reject: string;
      declared_age: string;
    };
    dialogs: {
      reject: {
        title: string;
        description: string;
        reason_label: string;
        reason_placeholder: string;
        cancel: string;
        confirm: string;
        confirming: string;
      };
    };
    consent: {
      return: {
        action: string;
        confirm: string;
        audience: string;
        reason_label: string;
        toast: string;
      };
      badge_pending: string;
      expiry_extended_hint: string;
      badge_verified: string;
      approve_blocked: string;
      verify_action: string;
      verify_action_aria: string;
      verify_no_guardian: string;
      dialog: {
        member_only_note: string;
        title: string;
        description: string;
        guardians_label: string;
        guardian_primary: string;
        evidence_title: string;
        evidence_loading: string;
        evidence_none: string;
        evidence_none_verify_only: string;
        evidence_uploaded_at: string;
        evidence_uploaded_by: string;
        evidence_image_alt: string;
        evidence_open_pdf: string;
        evidence_open_new_tab: string;
        evidence_expiry_note: string;
        evidence_reload: string;
        upload: string;
        replace: string;
        uploading: string;
        upload_hint: string;
        confirm_checkbox: string;
        approve_checkbox: string;
        verify_only_note: string;
        cancel: string;
        confirm: string;
        confirming: string;
      };
      toasts: {
        evidence_uploaded: string;
        verified: string;
        verified_approved: string;
        approve_failed: string;
      };
      validation: {
        type: string;
        size: string;
      };
      errors: {
        return: string;
        GUARDIANSHIP_EVIDENCE_NOT_FOUND: string;
        GUARDIANSHIP_EVIDENCE_REQUIRED: string;
        GUARDIANSHIP_EVIDENCE_UNAVAILABLE: string;
        GUARDIANSHIP_CUSTODIAN_SELF_VERIFY: string;
        GUARDIANSHIP_GUARDIAN_SELF_VERIFY: string;
        GUARDIANSHIP_CONSENT_ALREADY_VERIFIED: string;
        GUARDIANSHIP_NOT_FOUND: string;
        MR_APPROVE_PERMISSION_REQUIRED: string;
        MR_CONSENT_CONFIRMATION_REQUIRED: string;
        MR_CONSENT_NOT_VERIFIED: string;
        MR_DECLARED_AGE_CONFIRMATION_REQUIRED: string;
        MR_NOT_FOUND: string;
        MR_ALREADY_PENDING: string;
        MR_ALREADY_PROCESSED: string;
        FILE_REQUIRED: string;
        FILE_TYPE_INVALID: string;
        FILE_TOO_LARGE: string;
        GUARD_PERMISSION_DENIED: string;
        GUARD_CLUB_SCOPE_REQUIRED: string;
        generic: string;
        upload: string;
        verify: string;
        approve: string;
        evidence_load: string;
      };
    };
    client: {
      section_label: string;
      section_placeholder: string;
      load_error_permission: string;
      pending_elsewhere: string;
      load_error_scope: string;
      load_error_generic: string;
      section_search_placeholder: string;
      section_search_empty: string;
      section_search_loading: string;
      section_search_error: string;
    };
    queue: {
      all_sections: string;
      summary_title: string;
      summary_hint: string;
      count_one: string;
      count_other: string;
      col_club: string;
      col_type: string;
      col_district: string;
      col_minor: string;
      col_form_uploaded: string;
      col_actions: string;
      empty_title: string;
      empty_description: string;
      error_permission: string;
      error_scope: string;
      error_generic: string;
      club_fallback: string;
      verify_aria: string;
      retry: string;
    };
    toasts: {
      approved: string;
      rejected: string;
    };
    errors: {
      approve: string;
      reject: string;
    };
  };
  guardianships: {
    title: string;
    description: string;
    asDependent: {
      title: string;
      empty: string;
    };
    asGuardian: {
      title: string;
      empty: string;
    };
    profile: {
      title: string;
      createdAt: string;
      createdBy: string;
      frozenAt: string;
      purgeAfter: string;
      active: string;
    };
    majority: {
      title: string;
      state: {
        notice: string;
        pending: string;
        completed: string;
        frozen: string;
      };
      hint: {
        notice: string;
        pending: string;
        completed: string;
        frozen: string;
      };
      noticeSentAt: string;
      releasedAt: string;
      deadlineAt: string;
      acceptedAt: string;
      notAccepted: string;
      completedAt: string;
    };
    fields: {
      guardian: string;
      email: string;
      custodianClub: string;
      externalName: string;
      relationship: string;
      status: string;
      method: string;
      verifiedAt: string;
      verifiedBy: string;
      evidence: string;
      createdAt: string;
      revokedAt: string;
      revokedReason: string;
      birthday: string;
    };
    badges: {
      primary: string;
      custodian: string;
      testData: string;
      revoked: string;
    };
    status: {
      pending: string;
      verified: string;
      revoked: string;
    };
    method: {
      director_paper_form: string;
      coordinator_paper_form: string;
      guardian_invite: string;
      legacy_import: string;
      test_placeholder: string;
    };
    revokedReason: {
      guardian_left: string;
      removed_by_primary: string;
      guardian_account_closed: string;
      claimed: string;
      admin: string;
      released: string;
    };
    evidence: {
      missing: string;
      view: string;
      loading: string;
      open: string;
      expiryNote: string;
      error: string;
      unavailable: string;
      notFound: string;
      denied: string;
    };
  };
  settings: {
    pages: {
      root: {
        title: string;
        description: string;
        loadFailed: string;
        emptyTitle: string;
        emptyDescription: string;
      };
      scoringCategories: {
        title: string;
        description: string;
        metadataTitle: string;
      };
    };
  };
  roles: {
    super_admin: string;
    admin: string;
    coordinator: string;
    zone_coordinator: string;
    general_coordinator: string;
    pastor: string;
    director: string;
    deputy_director: string;
    director_club: string;
    assistant_club: string;
    director_dia: string;
    assistant_dia: string;
    director_lf: string;
    assistant_lf: string;
    director_union: string;
    assistant_union: string;
    instructor: string;
    member: string;
    user: string;
    secretary: string;
    treasurer: string;
    counselor: string;
    secretary_treasurer: string;
    assistant_admin: string;
  };
  certificate_bulk_imports: {
    page: {
      title: string;
      description: string;
    };
    finding: {
      scopeAll: string;
      scopeField: string;
      open: string;
      age: string;
      none: string;
    };
    tabsLabel: string;
    tabs: {
      decide: string;
      member: string;
      done: string;
    };
    hints: {
      decide: string;
      member: string;
      done: string;
    };
    empty: {
      decide: {
        title: string;
        text: string;
      };
      member: {
        title: string;
        text: string;
      };
      done: {
        title: string;
        text: string;
      };
    };
    emptyAll: {
      title: string;
      text: string;
    };
    emptyFiltered: {
      title: string;
      text: string;
      clear: string;
    };
    loadError: {
      title: string;
      description: string;
    };
    filters: {
      search: string;
      searchLabel: string;
      field: string;
      fieldAll: string;
      clubType: string;
      clubTypeAll: string;
    };
    cols: {
      type: string;
      memberName: string;
      certificates: string;
      decide: {
        progress: string;
        when: string;
      };
      member: {
        progress: string;
        when: string;
      };
      done: {
        progress: string;
        when: string;
      };
    };
    row: {
      openOf: string;
      rejectedOf: string;
      resubmitted: string;
      approved: string;
      noneApproved: string;
      honors: string;
      classes: string;
      mobileDecide: string;
      mobileMember: string;
      label: string;
      noClub: string;
    };
    detail: {
      crumb: string;
      sentOn: string;
      files: string;
      filesAndPages: string;
      history: string;
      progressOpen: string;
      progressDone: string;
      unnamed: string;
      loadError: string;
      groupOpen: string;
      groupDecided: string;
      cardsLabel: string;
      proofLabel: string;
    };
    situation: {
      decide: string;
      member: string;
      done: string;
    };
    banner: {
      text: string;
      approvedCount: string;
      rejectedCount: string;
      next: string;
    };
    gm: {
      note: string;
    };
    status: {
      SUBMITTED: string;
      RESUBMITTED: string;
      APPROVED: string;
      REJECTED: string;
    };
    kind: {
      honor: string;
      honorNoCategory: string;
      class: string;
      classNoType: string;
    };
    compare: {
      says: string;
      readText: string;
      noText: string;
      page: string;
      pageIn: string;
      match: {
        okHonor: string;
        okClass: string;
        similar: string;
        different: string;
        failed: string;
        empty: string;
      };
      chosenOpen: string;
      honor: string;
      class: string;
      date: string;
      instructor: string;
      noInstructor: string;
      external: string;
      before: string;
    };
    notice: {
      corrected: string;
      correctedBy: string;
      correctedReason: string;
      beforeDate: string;
      cannotApprove: string;
      cannotApproveYet: string;
      age: string;
      ageNoNumbers: string;
      auth: string;
      authNoYear: string;
      year: string;
      other: string;
      impossibleDate: string;
      reconcile: string;
      reconcileYear: string;
      gm01: string;
      conflictOpen: string;
    };
    decision: {
      approve: string;
      reject: string;
      comment: string;
      commentLabel: string;
      commentHelp: string;
      reasonLabel: string;
      reasonHelp: string;
      reasonError: string;
      quickLabel: string;
      quick: {
        photo: string;
        date: string;
        honor: string;
        signature: string;
      };
      cancel: string;
      approvedToast: string;
      approvedConflictToast: string;
      rejectedToast: string;
      genericError: string;
    };
    mini: {
      approvedBy: string;
      keptInstructor: string;
    };
    history: {
      title: string;
      empty: string;
      reviewer: string;
      sent: string;
      approved: string;
      approvedComment: string;
      rejected: string;
      resent: string;
    };
    proof: {
      region: string;
      loading: string;
      unavailable: string;
      unavailableHint: string;
      noPreview: string;
      open: string;
      zoom: string;
      previousPage: string;
      nextPage: string;
      pageOf: string;
      fileOf: string;
      filesLabel: string;
      fileWithPages: string;
      zoomTitlePage: string;
      emptyTitle: string;
      emptyDescription: string;
      readingFailed: string;
    };
    errors: {
      authorization_pending: string;
      ended_year_field_forbidden: string;
    };
  };
  honor_instructor_proposals: {
    errors: {
      invalid: string;
      notPending: string;
      notFound: string;
      notApproved: string;
      forbidden: string;
      reasonInvalid: string;
      generic: string;
    };
  };
  campamentos: {
    pages: {
      judges: {
        title: string;
        description: string;
        breadcrumbRoot: string;
        scopeLabel: string;
        scopeLocal: string;
        scopeUnion: string;
        camporeeLabel: string;
        camporeePlaceholder: string;
        emptyTitle: string;
        emptyDescription: string;
        openCamporee: string;
        loadFailed: string;
        permissionDenied: string;
        rosterTitle: string;
        rosterSubtitle: string;
        rosterCount: string;
        emptyRosterTitle: string;
        emptyRosterDescription: string;
        statusActive: string;
        statusInactive: string;
        addTitle: string;
        addHint: string;
        userLabel: string;
        userPlaceholder: string;
        userSearchPlaceholder: string;
        userSearchEmpty: string;
        rolePrefix: string;
        positionPrefix: string;
        noPosition: string;
        noCandidates: string;
        notesLabel: string;
        notesPlaceholder: string;
        addButton: string;
        addingButton: string;
        addSuccess: string;
        closeAdd: string;
        rowActions: string;
        editNotes: string;
        editNotesTitle: string;
        editNotesDescription: string;
        removeJudge: string;
        removeConfirmTitle: string;
        removeConfirmDescription: string;
        removeConfirm: string;
        removeCancel: string;
        removeSuccess: string;
        cancelEdit: string;
        saveNotes: string;
      };
      configLocalField: {
        title: string;
        description: string;
        breadcrumbRoot: string;
        templatesCardTitle: string;
        templatesCardDescription: string;
        templatesCardAction: string;
        eventTypesCardTitle: string;
        eventTypesCardDescription: string;
      };
      configUnion: {
        title: string;
        description: string;
        breadcrumbRoot: string;
        templatesCardTitle: string;
        templatesCardDescription: string;
        templatesCardAction: string;
        eventTypesCardTitle: string;
        eventTypesCardDescription: string;
      };
    };
  };
  camporeeEvents: {
    editors: {
      rubricsEnableAria: string;
      rubricDescriptionAria: string;
      rubricPointsAria: string;
      rubricDeleteAria: string;
      penaltyFieldAria: string;
      scheduleDeleteAria: string;
      rubricTitlePlaceholder: string;
      rubricDescriptionPlaceholder: string;
    };
    templates: {
      title: string;
      description: string;
      listTitle: string;
      createTitle: string;
      editTitle: string;
      entityLabel: string;
      entityLabelPlural: string;
      fieldScope: string;
      fieldScopeUnion: string;
      fieldScopeLocalField: string;
      fieldScopePlaceholder: string;
      fieldUnion: string;
      fieldUnionPlaceholder: string;
      fieldLocalField: string;
      fieldLocalFieldPlaceholder: string;
      fieldEventType: string;
      fieldEventTypePlaceholder: string;
      fieldTitle: string;
      fieldTitlePlaceholder: string;
      fieldDescription: string;
      fieldDescriptionPlaceholder: string;
      fieldRequirements: string;
      fieldRequirementsPlaceholder: string;
      fieldDevelopment: string;
      fieldDevelopmentPlaceholder: string;
      fieldPrerequisites: string;
      fieldPrerequisitesPlaceholder: string;
      fieldMaterials: string;
      fieldMaterialsPlaceholder: string;
      fieldAuxiliaries: string;
      fieldAuxiliariesPlaceholder: string;
      fieldMaxPoints: string;
      fieldMinPoints: string;
      fieldPenalties: string;
      fieldParticipantsMode: string;
      fieldParticipantsModeCount: string;
      fieldParticipantsModeByClass: string;
      fieldParticipantsCount: string;
      fieldParticipantsByClass: string;
      fieldDurationSeconds: string;
      fieldActive: string;
      sectionIdentity: string;
      sectionContent: string;
      sectionScoring: string;
      sectionParticipants: string;
      sectionSettings: string;
      penaltyDescription: string;
      penaltyPoints: string;
      penaltyTime: string;
      buttonAddPenalty: string;
      buttonRemovePenalty: string;
      buttonCreate: string;
      buttonSave: string;
      buttonCancel: string;
      buttonDeactivate: string;
      emptyTitle: string;
      emptyDescription: string;
      deactivateConfirmTitle: string;
      deactivateConfirmDesc: string;
      backToList: string;
      stepIncomplete: string;
      loadError: string;
      filterScope: string;
      filterEventType: string;
      filterStatus: string;
      filterSearch: string;
      colTitle: string;
      colScope: string;
      colEventType: string;
      colMaxPoints: string;
      colParticipants: string;
      colStatus: string;
      colActions: string;
      statusActive: string;
      statusInactive: string;
      validationScope: string;
      validationEventType: string;
      validationTitle: string;
      validationMaxPoints: string;
      validationParticipantsMode: string;
      validationParticipantsCount: string;
      filterSearchPlaceholder: string;
      editActionTitle: string;
      deactivateActionTitle: string;
    };
    timeline: {
      toolbarSearchPlaceholder: string;
      catalogImportTitle: string;
      fromCatalogLabel: string;
    };
    venueCreateDialog: {
      capacityPlaceholder: string;
      notesPlaceholder: string;
    };
    instances: {
      title: string;
      listTitle: string;
      createTitle: string;
      editTitle: string;
      entityLabel: string;
      entityLabelPlural: string;
      buttonAddFromTemplate: string;
      buttonCreateCustom: string;
      buttonSave: string;
      buttonCancel: string;
      buttonDelete: string;
      emptyTitle: string;
      emptyDescription: string;
      deleteConfirmTitle: string;
      deleteConfirmDesc: string;
      loadError: string;
      dialogAddTemplateTitle: string;
      dialogAddTemplateDesc: string;
      colTitle: string;
      colEventType: string;
      colMaxPoints: string;
      colParticipants: string;
      colOrder: string;
      colStatus: string;
      colActions: string;
      statusActive: string;
      statusInactive: string;
      reorderUp: string;
      reorderDown: string;
    };
  };
  selectors: {
    ecclesiasticalYear: {
      placeholder: string;
      searchPlaceholder: string;
      loading: string;
      empty: string;
      loadError: string;
      clearSelection: string;
      activeBadge: string;
    };
    club: {
      placeholder: string;
      searchPlaceholder: string;
      loading: string;
      empty: string;
      loadError: string;
      clearSelection: string;
    };
    clubSection: {
      placeholder: string;
      placeholderNoClub: string;
      searchPlaceholder: string;
      loading: string;
      empty: string;
      loadError: string;
      clearSelection: string;
    };
  };
  certification_reviews: {
    page: {
      title: string;
      description: string;
    };
    tabs: {
      requirements: string;
      final: string;
    };
    tray: {
      empty: string;
      loading: string;
      refresh: string;
      filterStatus: string;
      filterAll: string;
      colParticipant: string;
      colCertification: string;
      colModule: string;
      colRequirement: string;
      colStatus: string;
      colSubmitted: string;
      openDetail: string;
    };
    status: {
      DRAFT: string;
      SUBMITTED: string;
      CHANGES_REQUESTED: string;
      APPROVED: string;
    };
    detail: {
      title: string;
      components: string;
      history: string;
      noResponse: string;
      attestationYes: string;
      attestationNo: string;
      linkedHonor: string;
      linkedActivity: string;
      viewEvidence: string;
      approve: string;
      requestChanges: string;
      commentLabel: string;
      commentPlaceholder: string;
      commentRequired: string;
      actionsDisabled: string;
      close: string;
    };
    final: {
      placeholder: string;
      empty: string;
      loading: string;
      colParticipant: string;
      colCertification: string;
      colStatus: string;
      colSubmitted: string;
      colEvidence: string;
      viewEvidence: string;
      approveEvidence: string;
      requestChanges: string;
      certify: string;
      certifyConfirmTitle: string;
      certifyConfirmDescription: string;
      certifyConfirm: string;
      certifyCancel: string;
      commentLabel: string;
      commentPlaceholder: string;
      commentRequired: string;
    };
    enrollmentStatus: {
      SUBMITTED_FOR_FINAL_REVIEW: string;
      APPROVED: string;
      CHANGES_REQUESTED: string;
      CERTIFIED: string;
    };
    componentType: {
      TEXT_RESPONSE: string;
      FILE_EVIDENCE: string;
      LINKED_HONOR: string;
      LINKED_ACTIVITY: string;
      ATTESTATION: string;
      AUTO_VALIDATION: string;
    };
    reviewEvents: {
      REQUIREMENT_SUBMITTED: string;
      REQUIREMENT_CHANGES_REQUESTED: string;
      REQUIREMENT_APPROVED: string;
      REQUIREMENT_RESUBMITTED: string;
      CLOSEOUT_SUBMITTED: string;
      CLOSEOUT_CHANGES_REQUESTED: string;
      CLOSEOUT_APPROVED: string;
      CERTIFIED: string;
      WITHDRAWN: string;
    };
    toasts: {
      approved: string;
      changesRequested: string;
      loadFailed: string;
      detailFailed: string;
      downloadFailed: string;
      actionFailed: string;
      closeoutApproved: string;
      closeoutChangesRequested: string;
      certified: string;
    };
    errors: {
      scopeForbidden: string;
      invalidTransition: string;
      concurrentUpdate: string;
      forbidden: string;
    };
    gate: {
      forbiddenTitle: string;
      forbiddenDescription: string;
    };
  };
  payment_orders: {
    page: {
      title: string;
      description: string;
    };
    gate: {
      forbiddenTitle: string;
      forbiddenDescription: string;
    };
    tabs: {
      orders: string;
    };
    tray: {
      filterPurpose: string;
      reviewQueue: string;
      refresh: string;
      loading: string;
      colFolio: string;
      colPurpose: string;
      colBeneficiaries: string;
      colTotal: string;
      colStatus: string;
      colIssued: string;
      openDetail: string;
    };
    purpose: {
      ALL: string;
      INSURANCE: string;
      CAMPOREE: string;
    };
    status: {
      ISSUED: string;
      PROOF_SUBMITTED: string;
      APPROVED: string;
      PROOF_REJECTED: string;
      CANCELLED: string;
      EXPIRED: string;
      ALL: string;
    };
    proofStatus: {
      SUBMITTED: string;
      APPROVED: string;
      REJECTED: string;
    };
    detail: {
      staffBadge: string;
      title: string;
      purpose: string;
      status: string;
      unitCost: string;
      total: string;
      issued: string;
      expires: string;
      beneficiaries: string;
      colBeneficiary: string;
      colAmount: string;
      proof: string;
      viewProof: string;
      makerCheckerWarning: string;
      approve: string;
      reject: string;
      rejectTitle: string;
      rejectDescription: string;
      rejectPlaceholder: string;
      confirmReject: string;
      approveTitle: string;
      approveDescription: string;
      confirmApprove: string;
      cancel: string;
      proofFileGeneric: string;
      proofFileJpeg: string;
      proofFilePdf: string;
      proofFilePng: string;
      unknownBeneficiary: string;
      downloadPdf: string;
      club: string;
      section: string;
      camporee: string;
      localField: string;
    };
    camporeeTab: {
      empty: string;
    };
    config: {
      description: string;
      localField: string;
      selectFieldPlaceholder: string;
      selectFieldHint: string;
      loadField: string;
      bankSection: string;
      bankName: string;
      bankHolder: string;
      bankAccount: string;
      bankClabe: string;
      cashSection: string;
      cashInstructions: string;
      cashPlaceholder: string;
      extraNotes: string;
      atLeastOneMethod: string;
      save: string;
      saved: string;
      action: string;
      sheetTitle: string;
      sheetDescription: string;
      missingNotice: string;
    };
    errors: {
      forbidden: string;
      invalidTransition: string;
      makerChecker: string;
      eligibilityFailed: string;
      proofNotFound: string;
      rejectReasonRequired: string;
      configInvalid: string;
    };
    toasts: {
      approved: string;
      rejected: string;
      actionFailed: string;
      loadFailed: string;
      downloadFailed: string;
    };
  };
  insurance_config: {
    page: {
      metaTitle: string;
      title: string;
      crumbInsurance: string;
      crumbConfig: string;
      descriptionField: string;
      descriptionOwn: string;
      descriptionPick: string;
      descriptionRead: string;
    };
    gate: {
      forbiddenTitle: string;
      forbiddenDescription: string;
    };
    loading: string;
    error: {
      title: string;
    };
    noYear: {
      title: string;
      text: string;
    };
    noPrice: string;
    clubsCount: string;
    deadline: {
      left: string;
      passed: string;
    };
    mine: {
      priceTitle: string;
      setPrice: string;
      edit: string;
      noClubs: string;
      missingNotice: string;
      deadlineLabel: string;
      noDeadline: string;
      validUntil: string;
      endOfYear: string;
      deadlineLocked: string;
      afterDeadline: string;
    };
    empty: {
      title: string;
      text: string;
    };
    instructions: {
      title: string;
      has: string;
      missing: string;
      missingText: string;
      where: string;
      linkEdit: string;
      linkAdd: string;
    };
    fields: {
      title: string;
      subtitle: string;
      colField: string;
      colDeadline: string;
      colInstructions: string;
      colOpen: string;
      noClubs: string;
      locked: string;
      back: string;
      editField: string;
      openField: string;
    };
    sheet: {
      context: string;
      description: string;
    };
    who: string;
    whoPick: string;
    yearNote: string;
    dialog: {
      title: string;
      description: string;
      clubsHint: string;
      emptyMeansNoPrice: string;
      paidNotice: string;
      priceNote: string;
      deadlineLabel: string;
      deadlineHint: string;
      deadlineWarning: string;
      deadlineLocked: string;
      saved: string;
      cancel: string;
      save: string;
      errors: {
        price_invalid: string;
        price_min: string;
        price_max: string;
        priceRequired: string;
        deadlineRange: string;
        nothingToSave: string;
        locked: string;
        noYear: string;
        forbidden: string;
        generic: string;
      };
    };
  };
  insurance_coverage: {
    page: {
      metaTitle: string;
      title: string;
      crumbCoverage: string;
      reviewPayments: string;
      loading: string;
      loadingClub: string;
    };
    gate: {
      forbiddenTitle: string;
      forbiddenDescription: string;
      scopeDescription: string;
    };
    where: {
      all: string;
      division: string;
      union: string;
      territory: string;
    };
    finding: {
      clubs: string;
      nobody: string;
      rejected: string;
      error: string;
    };
    year: {
      label: string;
      noPrice: string;
      price: string;
      priceRangeField: string;
      priceRangeType: string;
      until: string;
      passed: string;
      firstDeadline: string;
      left: string;
      gone: string;
      validUntil: string;
    };
    noYear: {
      title: string;
      text: string;
    };
    priceNotice: {
      noneMany: string;
      noneOne: string;
      some: string;
      fieldTypes: string;
      action: string;
      who: string;
    };
    figures: {
      label: string;
      labelClub: string;
      covered: string;
      coveredOf: string;
      coveredSub: string;
      coveredSubClub: string;
      nobody: string;
      nobodyClub: string;
      uninsured: string;
      uninsuredSub: string;
      none: string;
      process: string;
      processNone: string;
      free: string;
      freeSub: string;
      freeNone: string;
      inOrder: string;
      inReview: string;
      rejected: string;
      rejectedLong: string;
    };
    situation: {
      allCovered: string;
      nobodyTitle: string;
      nobodyText: string;
      nobodyTextDeadline: string;
    };
    controls: {
      field: string;
      allFields: string;
      search: string;
      searchLabel: string;
      pending: string;
      group: string;
      byClub: string;
      byField: string;
    };
    table: {
      labelClubs: string;
      labelFields: string;
      club: string;
      field: string;
      sections: string;
      covered: string;
      uninsured: string;
      process: string;
      free: string;
      mark: string;
      open: string;
      coveredOf: string;
      pct: string;
      clubsCount: string;
      openClub: string;
      openField: string;
      mobileUninsured: string;
      mobileProcess: string;
      mobileNone: string;
      footCount: string;
      footCountOf: string;
      footFields: string;
      footSort: string;
      totals: string;
    };
    mark: {
      noPrice: string;
      noPriceTypes: string;
      noInstructions: string;
      proofRejected: string;
      proofRejectedCount: string;
      nobodyCovered: string;
      freeUnused: string;
    };
    people: {
      title: string;
      seeAll: string;
      open: string;
      searching: string;
      error: string;
      retry: string;
    };
    empty: {
      noClubsTitle: string;
      noClubsText: string;
      noPendingTitle: string;
      noPendingText: string;
      noPendingFieldsTitle: string;
      noPendingFieldsText: string;
      showAll: string;
      noMatchTitle: string;
      noMatchText: string;
      noClubMatch: string;
      clearSearch: string;
    };
    error: {
      title: string;
      clubTitle: string;
    };
    foot: string;
    footClub: string;
    club: {
      crumbFallback: string;
      notFoundTitle: string;
      forbiddenTitle: string;
      outsideText: string;
      backToClubs: string;
      loadErrorTitle: string;
      subtitle: string;
      filters: string;
      filter: {
        all: string;
        uninsured: string;
        process: string;
        covered: string;
      };
      search: string;
      searchLabel: string;
      noPeopleTitle: string;
      noPeopleText: string;
      nothingNameTitle: string;
      nothingNameText: string;
      nothingStatusTitle: string;
      clearFilters: string;
    };
    group: {
      coveredOf: string;
      uninsured: string;
      process: string;
      allCovered: string;
      matches: string;
      price: string;
      noPriceNotice: string;
      noPriceWho: string;
      emptyTitle: string;
      emptyText: string;
    };
    person: {
      colPerson: string;
      colStatus: string;
      colDetail: string;
      colFolio: string;
      tableLabel: string;
      staff: string;
      noName: string;
      open: string;
      status: {
        covered: string;
        in_order: string;
        in_review: string;
        proof_rejected: string;
        uninsured: string;
      };
      origin: {
        paidHere: string;
        paidSameClub: string;
        paidElsewhere: string;
        paidOther: string;
        reassigned: string;
        reassignedShort: string;
      };
      expires: string;
      expiresSubOrder: string;
      expiresSubRejected: string;
      reviewDays: string;
      reviewSince: string;
      reviewing: string;
      reviewingSub: string;
      noPrice: string;
      noOrder: string;
    };
    sheet: {
      context: string;
      say: {
        covered: string;
        inOrder: string;
        inOrderNoDate: string;
        inReview: string;
        rejected: string;
        rejectedNoDate: string;
        noPrice: string;
        uninsured: string;
        uninsuredFree: string;
      };
      insurance: string;
      origin: string;
      originPaidHere: string;
      originPaidOther: string;
      originReassigned: string;
      where: string;
      order: string;
      approved: string;
      validUntil: string;
      term: string;
      late: string;
      reassignment: string;
      wasOf: string;
      passedBy: string;
      directiva: string;
      date: string;
      reason: string;
      orderGroup: string;
      folio: string;
      expires: string;
      rejectedTerm: string;
      inReview: string;
      inDays: string;
      openOrder: string;
      reviewWho: string;
    };
    rail: {
      free: string;
      freeEmpty: string;
      freeLeft: string;
      freeCan: string;
      freeNobody: string;
      freeFoot: string;
      reassign: string;
      reassignEmpty: string;
      passedTo: string;
      reassignBy: string;
      reassignAt: string;
    };
  };
  audit: {
    logs: {
      routes: {
        permissionCreated: string;
        permissionUpdated: string;
        permissionDeactivated: string;
        roleCreated: string;
        roleUpdated: string;
        roleDeactivated: string;
        rolePermissionsAdded: string;
        rolePermissionsReplaced: string;
        rolePermissionRemoved: string;
        userPermissionGranted: string;
        userPermissionRemoved: string;
        userRoleAssigned: string;
        userRoleRemoved: string;
        adminBootstrapped: string;
        sessionLogin: string;
        sessionLogout: string;
        contextChanged: string;
        legalAccepted: string;
        folderTemplateCreated: string;
        folderTemplateUpdated: string;
        folderTemplateCopied: string;
        folderTemplateDeleted: string;
        templateSectionAdded: string;
        templateSectionUpdated: string;
        templateSectionDeleted: string;
        folderSubmitted: string;
        folderClosed: string;
        folderSectionSubmitted: string;
        folderSectionEvaluated: string;
        folderSectionReopened: string;
        folderSectionUnionConfirmed: string;
        evidenceUploaded: string;
        achievementCreated: string;
        achievementUpdated: string;
        achievementDeactivated: string;
        achievementAwardedRetroactively: string;
        achievementCategoryCreated: string;
        achievementCategoryUpdated: string;
        achievementCategoryDeactivated: string;
        awardCategoryCreated: string;
        awardCategoryUpdated: string;
        awardCategoryDeactivated: string;
        financeCreated: string;
        financeUpdated: string;
        financeDeleted: string;
        activityCreated: string;
        activityUpdated: string;
        activityRsvp: string;
        activityDeleted: string;
        investitureRequestCreated: string;
        investiturePersonAdded: string;
        investiturePersonRemoved: string;
        investitureDatesUpdated: string;
        investitureRequestResolved: string;
        classEnrolled: string;
        classProgressUpdated: string;
        classSectionSubmitted: string;
        certificateBatchCreated: string;
        certificateBatchOcrStarted: string;
        certificateBatchSubmitted: string;
        certificateBatchDeleted: string;
        certificateItemAdded: string;
        certificateItemUpdated: string;
        certificateItemDeleted: string;
        certificateItemResubmitted: string;
        certificateBatchApproved: string;
        certificateBatchRejected: string;
        certificateItemApproved: string;
        certificateItemRejected: string;
        institutionalRequestCreated: string;
        institutionalRequestApproved: string;
        institutionalRequestRejected: string;
        honorProposalCreated: string;
        honorProposalWithdrawn: string;
        honorProposalApproved: string;
        honorProposalRejected: string;
        camporeeOrderCreated: string;
        camporeeOrderProofUploaded: string;
        camporeeOrderCancelled: string;
        camporeeOrderApproved: string;
        camporeeOrderRejected: string;
        camporeeOrderAuthorizedWithoutProof: string;
        camporeeOrderDelivered: string;
        camporeeOrderLineDelivered: string;
        supplyPlanSaved: string;
        supplyPlanSubmitted: string;
        supplyPlanLinesUpdated: string;
        supplyDeliveryRegistered: string;
        supplyPaymentMarkedPaid: string;
        monthlyReportCreated: string;
        monthlyReportGenerated: string;
        monthlyReportRegenerated: string;
        monthlyReportManualDataUpdated: string;
        monthlyReportSubmitted: string;
        adminUserCreated: string;
        adminUserUpdated: string;
        userApprovalChanged: string;
        adminUserMfaRemoved: string;
        accountRegistered: string;
        accountDeleted: string;
        profileUpdated: string;
        profilePictureChanged: string;
        postRegistrationStepCompleted: string;
        emergencyContactAdded: string;
        emergencyContactRemoved: string;
        allergyRemoved: string;
        clubSectionRoleAssigned: string;
        quarterlyReportsGenerated: string;
        annualReportsGenerated: string;
        quarterlyReportUpdated: string;
        annualReportUpdated: string;
        guardianLinkCodeRedeemed: string;
        dependentAdded: string;
        dependentLinkCodeCreated: string;
        dependentPairingTokenCreated: string;
        dependentConsentEvidenceUploaded: string;
        guardianshipRevoked: string;
        scoringCategoryRemoved: string;
        activityTypeCreated: string;
        activityTypeUpdated: string;
        activityTypeDeactivated: string;
        allergyCreated: string;
        allergyUpdated: string;
        allergyDeactivated: string;
        camporeeEventTypeCreated: string;
        camporeeEventTypeUpdated: string;
        camporeeEventTypeDeactivated: string;
        churchCreated: string;
        churchUpdated: string;
        churchDeactivated: string;
        classModuleCreated: string;
        classModuleUpdated: string;
        classModuleDeactivated: string;
        classSectionCatalogCreated: string;
        classSectionCatalogUpdated: string;
        classSectionCatalogDeactivated: string;
        classCatalogCreated: string;
        classCatalogUpdated: string;
        classCatalogDeactivated: string;
        classHonorCreated: string;
        classHonorUpdated: string;
        classHonorDeactivated: string;
        classPrerequisiteCreated: string;
        classPrerequisiteDeactivated: string;
        clubIdealCreated: string;
        clubIdealUpdated: string;
        clubIdealDeactivated: string;
        clubTypeCreated: string;
        clubTypeUpdated: string;
        clubTypeDeactivated: string;
        countryCreated: string;
        countryUpdated: string;
        countryDeactivated: string;
        diseaseCreated: string;
        diseaseUpdated: string;
        diseaseDeactivated: string;
        districtCreated: string;
        districtUpdated: string;
        districtDeactivated: string;
        divisionCreated: string;
        divisionUpdated: string;
        divisionDeactivated: string;
        ecclesiasticalYearCreated: string;
        ecclesiasticalYearUpdated: string;
        ecclesiasticalYearDeactivated: string;
        financeCategoryCreated: string;
        financeCategoryUpdated: string;
        financeCategoryDeactivated: string;
        honorCategoryCreated: string;
        honorCategoryUpdated: string;
        honorCategoryDeactivated: string;
        honorCatalogCreated: string;
        honorCatalogUpdated: string;
        honorCatalogDeactivated: string;
        inventoryCategoryCreated: string;
        inventoryCategoryUpdated: string;
        inventoryCategoryDeactivated: string;
        localFieldCreated: string;
        localFieldUpdated: string;
        localFieldDeactivated: string;
        masterHonorCreated: string;
        masterHonorUpdated: string;
        masterHonorDeactivated: string;
        medicineCreated: string;
        medicineUpdated: string;
        medicineDeactivated: string;
        relationshipTypeCreated: string;
        relationshipTypeUpdated: string;
        relationshipTypeDeactivated: string;
        unionCreated: string;
        unionUpdated: string;
        unionDeactivated: string;
        honorAssetUploaded: string;
        honorRequirementCreated: string;
        honorRequirementsReordered: string;
        honorRequirementUpdated: string;
        honorRequirementDeactivated: string;
        honorRequirementsReviewed: string;
        masterHonorRecalculated: string;
        catalogCacheRefreshed: string;
        roleRequirementUpdated: string;
        certificationCreated: string;
        certificationVersionCreated: string;
        certificationVersionUpdated: string;
        certificationVersionPublished: string;
        certificationVersionRetired: string;
        certificationEnrolled: string;
        certificationWithdrawn: string;
        certificationDraftSaved: string;
        certificationEvidencePrepared: string;
        certificationEvidenceUploaded: string;
        certificationEvidenceRemoved: string;
        certificationRequirementSubmitted: string;
        certificationFinalSubmitted: string;
        certificationRequirementApproved: string;
        certificationRequirementReturned: string;
        certificationCloseoutApproved: string;
        certificationReturned: string;
        certificationGranted: string;
        certificateFilePrepared: string;
        certificateFileUploaded: string;
        certificateFileRemoved: string;
        activityAttendanceSaved: string;
        activityImageUploaded: string;
        activitySeriesPreviewed: string;
        activitySeriesCreated: string;
        activitySeriesExtended: string;
        activitySeriesCancelled: string;
        annualReportRegenerated: string;
        quarterlyReportRegenerated: string;
        missingReportsGenerated: string;
        monthlyReportDeliveredLate: string;
        jobRetried: string;
        jobRunManually: string;
        systemAlertResolved: string;
        systemSettingUpdated: string;
        supportReportSent: string;
        supportReportStatusChanged: string;
        notificationCategoryUpdated: string;
        notificationSentToAll: string;
        notificationSentToTerritory: string;
        notificationSentToPerson: string;
        notificationSentToClub: string;
        notificationsAllRead: string;
        notificationPreferencesUpdated: string;
        pushDeviceRegistered: string;
        pushDeviceRemoved: string;
        coordinationAssignmentCreated: string;
        coordinationAssignmentUpdated: string;
        coordinationAssignmentEnded: string;
        coordinatorReplaced: string;
        coordinationAssignmentsMigrated: string;
        zoneCreated: string;
        zoneUpdated: string;
        zoneDistrictsReplaced: string;
        zoneDistrictAdded: string;
        zoneDistrictRemoved: string;
        invitationResent: string;
        linkedDeviceRevoked: string;
        userPasswordSet: string;
        userSessionsRevoked: string;
        userSessionRevoked: string;
        supervisedLoginDisabled: string;
        supervisedLoginEnabled: string;
        supervisedLoginReactivated: string;
        supervisedPasswordReset: string;
        adultClaimCodeIssued: string;
        dependentClaimCodeIssued: string;
        teenLinkCodeIssued: string;
        dependentRegisteredByDirector: string;
        adultClaimRedeemed: string;
        devicePaired: string;
        invitationAccepted: string;
        mfaDisabled: string;
        mfaEnrollmentStarted: string;
        mfaVerified: string;
        socialAccountDisconnected: string;
        socialSignIn: string;
        passwordResetRequested: string;
        passwordReset: string;
        passwordChanged: string;
        emailVerificationSent: string;
        emailVerified: string;
        allSessionsClosed: string;
        sessionClosed: string;
        usersBulkCreated: string;
        dataExportRequested: string;
        releaseEmailSet: string;
        allergiesUpdated: string;
        diseasesUpdated: string;
        diseaseRemoved: string;
        medicinesUpdated: string;
        medicineRemoved: string;
        emergencyContactUpdated: string;
        profilePictureRemoved: string;
        annualEnrollmentDone: string;
        membershipRequestCancelled: string;
        consentEvidenceUploaded: string;
        guardianOnlyRegistrationCompleted: string;
        consentReturned: string;
        consentVerified: string;
        userHonorAbandoned: string;
        honorEvidenceAdded: string;
        honorEvidenceRemoved: string;
        honorRequirementProgressed: string;
        classSectionFileRemoved: string;
        overdueEnrollmentsExpired: string;
        legacyInvestitureAttempted: string;
        legacyLocksReleased: string;
        investiturePastorAssigned: string;
        investiturePastorRemoved: string;
        investiturePastorQuotaUpdated: string;
        investitureWindowUpdated: string;
        validationReviewed: string;
        evidenceBulkApproved: string;
        evidenceBulkRejected: string;
        serviceCredentialCreated: string;
        serviceCredentialSubmitted: string;
        serviceCredentialWithdrawn: string;
        serviceCredentialApproved: string;
        serviceCredentialRejected: string;
        folderCreated: string;
        evidenceUpdated: string;
        evidenceDeleted: string;
        evidenceReviewerNoteSaved: string;
        annualProgressRecalculated: string;
        annualProgressConfigCreated: string;
        annualProgressConfigUpdated: string;
        annualProgressConfigDeactivated: string;
        annualProgressConfigDeleted: string;
        annualProgressLevelUpdated: string;
        clubCreated: string;
        clubUpdated: string;
        clubDeactivated: string;
        clubReactivated: string;
        clubSectionCreated: string;
        clubSectionUpdated: string;
        clubRoleUpdated: string;
        clubRoleEnded: string;
        counselorAssigned: string;
        counselorAssignmentUpdated: string;
        counselorAssignmentRemoved: string;
        directorAssigned: string;
        directorDesignated: string;
        directorDesignationChanged: string;
        directorDesignationCancelled: string;
        directorSucceeded: string;
        clubEnrollmentCreated: string;
        clubEnrollmentUpdated: string;
        clubEnrollmentApproved: string;
        clubEnrollmentRejected: string;
        annualContinuationRecorded: string;
        memberOfMonthCalculated: string;
        unitCreated: string;
        unitUpdated: string;
        unitDeactivated: string;
        unitMemberAdded: string;
        unitMemberRemoved: string;
        unitPointsRecorded: string;
        unitPointsUpdated: string;
        scoringCategoryCreated: string;
        scoringCategoryUpdated: string;
        scoringCategoryDeactivated: string;
        camporeeUnionCreated: string;
        camporeeUnionUpdated: string;
        camporeeDeactivated: string;
        camporeeRegistrationClosed: string;
        camporeeRegistrationReopened: string;
        camporeeClubEnrolled: string;
        camporeeSectionRegistered: string;
        camporeeClubCancelled: string;
        camporeeClubApproved: string;
        camporeeClubRejected: string;
        camporeeMemberRegistered: string;
        camporeeMemberRemoved: string;
        camporeeMemberApproved: string;
        camporeeMemberRejected: string;
        camporeePaymentRecorded: string;
        camporeePaymentUpdated: string;
        camporeePaymentApproved: string;
        camporeePaymentRejected: string;
        camporeeVoucherUploaded: string;
        camporeeVoucherRemoved: string;
        camporeeEventTemplateCreated: string;
        camporeeEventTemplateUpdated: string;
        camporeeEventTemplateDeactivated: string;
        camporeeEventCreated: string;
        camporeeEventUpdated: string;
        camporeeEventDeactivated: string;
        camporeeEventReordered: string;
        camporeeAttachmentUploaded: string;
        camporeeAttachmentRemoved: string;
        camporeeRubricsSaved: string;
        camporeeScheduleSaved: string;
        camporeeEventStaffSaved: string;
        camporeeJudgeAdded: string;
        camporeeJudgeUpdated: string;
        camporeeJudgeDeactivated: string;
        camporeeJudgeAssigned: string;
        camporeeJudgeAssignmentUpdated: string;
        camporeeJudgeAssignmentRemoved: string;
        camporeeStaffAdded: string;
        camporeeStaffUpdated: string;
        camporeeStaffRemoved: string;
        camporeeVenueCreated: string;
        camporeeVenueUpdated: string;
        camporeeVenueDeactivated: string;
        camporeeProductCreated: string;
        camporeeProductUpdated: string;
        camporeeProductOptionAdded: string;
        camporeeProductOptionUpdated: string;
        camporeeOfferingsSaved: string;
        camporeeOrderSettingsUpdated: string;
        camporeeSupplySettingsUpdated: string;
        camporeeSupplySlotCreated: string;
        camporeeSupplySlotUpdated: string;
        paymentOrderConfigSaved: string;
        paymentOrderProofUploaded: string;
        paymentOrderRejected: string;
        paymentOrderCancelled: string;
        camporeeUnionPaymentOrderCreated: string;
        financeEvidenceUploaded: string;
        insuranceCreated: string;
        insuranceUpdated: string;
        insuranceAnnualConfigSaved: string;
        insuranceCycleCreated: string;
        insuranceCycleUpdated: string;
        insuranceProductCreated: string;
        insuranceProductUpdated: string;
        insuranceReassignmentRequested: string;
        insuranceReassignmentApproved: string;
        insuranceReassignmentRejected: string;
        clubInventoryCreated: string;
        clubInventoryUpdated: string;
        clubInventoryDeactivated: string;
        clubInventoryEvidenceUploaded: string;
        materialCategoryCreated: string;
        materialCategoryUpdated: string;
        materialCategoryDeactivated: string;
        materialItemCreated: string;
        materialItemUpdated: string;
        materialItemDeactivated: string;
        materialStockAdjusted: string;
        materialConfigUpdated: string;
        materialOrderCreated: string;
        materialOrderApproved: string;
        materialOrderCancelled: string;
        materialOrderDelivered: string;
        materialOrderLinesUpdated: string;
        materialRefundDone: string;
        materialReceiptUploaded: string;
        materialReceiptApproved: string;
        materialReceiptRejected: string;
        resourceCategoryCreated: string;
        resourceCategoryUpdated: string;
        resourceCategoryDeleted: string;
        resourceCreated: string;
        resourceUpdated: string;
        resourceDeactivated: string;
        resourceRestored: string;
        resourceUploadPrepared: string;
        qrScanned: string;
        qrValidated: string;
        userHonorStarted: string;
        userHonorUpdated: string;
        honorRequirementsProgressed: string;
        honorFileUploaded: string;
        classSectionFileUploaded: string;
        membershipRequestApproved: string;
        membershipRequestRejected: string;
        transferRequested: string;
        transferReviewed: string;
        assignmentRequested: string;
        assignmentReviewed: string;
        achievementImageUploaded: string;
        camporeeScoresSaved: string;
        camporeeRegistered: string;
        camporeeCreated: string;
        camporeeUpdated: string;
        notificationRead: string;
        validationSubmitted: string;
        evidenceApproved: string;
        evidenceRejected: string;
        paymentOrderApproved: string;
        camporeePaymentOrderCreated: string;
        insurancePaymentOrderCreated: string;
      };
    };
    screen: {
      legacy: {
        roleCreated: string;
        roleUpdated: string;
        roleDeactivated: string;
        roleReactivated: string;
        rolePermissionsUpdated: string;
        rolePermissionRemoved: string;
        directPermissionAssigned: string;
        directPermissionReactivated: string;
        directPermissionRemoved: string;
        roleAssigned: string;
        roleRemoved: string;
        reportCaptured: string;
        reportLate: string;
        jobRun: string;
        yearClosed: string;
        yearEndNotice: string;
        directorChanged: string;
        directorPlanned: string;
        directorPlanReplaced: string;
        directorPlanCancelled: string;
        annualEnrollment: string;
      };
      position: {
        assigned: string;
        updated: string;
        revoked: string;
      };
      title: string;
      finding: {
        loading: string;
        empty: string;
        summary: string;
        failedLogins: string;
        entered: string;
        denied: string;
        summaryNoPeople: string;
      };
      tabs: {
        label: string;
        changes: string;
        failed: string;
        sessions: string;
        all: string;
      };
      periods: {
        today: string;
        "7d": string;
        "30d": string;
        all: string;
      };
      filters: {
        search: string;
        searchLabel: string;
        period: string;
        who: string;
        whoAll: string;
        whoNone: string;
        whoOne: string;
        cat: string;
        catAll: string;
        club: string;
        clubAll: string;
        clear: string;
        chipsLabel: string;
        removeChip: string;
        chipAbout: string;
        chipAboutUnknown: string;
        chipIp: string;
        chipEntity: string;
        chipCorr: string;
        chipFrom: string;
        chipTo: string;
        chipRange: string;
      };
      categories: {
        access: string;
        permissions: string;
        people: string;
        family: string;
        clubs: string;
        activities: string;
        certificates: string;
        finance: string;
        system: string;
        other: string;
      };
      columns: {
        time: string;
        what: string;
        who: string;
        topic: string;
        from: string;
      };
      clients: {
        panel: string;
        app: string;
        system: string;
        other: string;
        unknown: string;
      };
      clientLabel: {
        panelFull: string;
        panelBrowser: string;
        panel: string;
        appDevice: string;
        app: string;
        system: string;
        other: string;
        unknown: string;
      };
      day: {
        today: string;
        yesterday: string;
        events: string;
        failed: string;
      };
      sentence: {
        loginFailed: string;
        loginFailedNoId: string;
        login: string;
        logout: string;
      };
      subline: {
        failed: string;
        failedPlain: string;
        changes: string;
        reactivable: string;
      };
      code: {
        "200": string;
        "201": string;
        "400": string;
        "401": string;
        "403": string;
        "404": string;
        "409": string;
        "500": string;
      };
      actor: {
        nobody: string;
        system: string;
        guardianActing: string;
        guardianActingNoName: string;
        supervised: string;
        systemJob: string;
        linkedDevice: string;
        attempt: string;
        noSession: string;
      };
      list: {
        label: string;
        rowLabel: string;
        rowLabelFailed: string;
        failed: string;
        more: string;
        shown: string;
        end: string;
        scope: string;
        loading: string;
      };
      empty: {
        filteredTitle: string;
        filteredText: string;
        filteredTextQuery: string;
        noneTitle: string;
        noneText: string;
        changes: string;
        failed: string;
        sessions: string;
        tabHint: string;
        seeAll: string;
      };
      error: {
        title: string;
        description: string;
      };
      sheet: {
        event: string;
        loadingDetail: string;
        detailError: string;
        retry: string;
        saved: string;
        savedServer: string;
        savedRequest: string;
        savedSession: string;
        loginFailed: string;
        denied: string;
        failed: string;
        failedPlain: string;
        noChange: string;
        whenToday: string;
        whenYesterday: string;
        whenOther: string;
        changes: string;
        facts: string;
        trail: string;
        diff: {
          data: string;
          before: string;
          after: string;
          empty: string;
          yes: string;
          no: string;
          noneFailed: string;
          noneSession: string;
          noneRequest: string;
          noneRequestSoft: string;
          addedList: string;
          removedList: string;
          items: string;
        };
        fact: {
          who: string;
          onBehalf: string;
          about: string;
          club: string;
          when: string;
          whenZone: string;
          from: string;
          ip: string;
          request: string;
          requestMeta: string;
          requestMetaCode: string;
          record: string;
          recordAction: string;
        };
        pivot: {
          actor: string;
          target: string;
          entity: string;
          ip: string;
          correlation: string;
          count: string;
          applied: string;
          whatEntity: string;
          whatCorrelation: string;
        };
        lock: string;
        copyLink: string;
        linkCopied: string;
        linkFailed: string;
        field: {
          status: string;
          reason: string;
          expires_at: string;
          approved_at: string;
          resolved_at: string;
          created_at: string;
          updated_at: string;
          name: string;
          description: string;
          title: string;
          notes: string;
          comment: string;
          active: string;
          role_id: string;
          role_ids: string;
          permission_id: string;
          permission_ids: string;
          club_id: string;
          user_id: string;
          section_id: string;
          class_id: string;
          honor_id: string;
          amount: string;
          email: string;
          phone: string;
          start_date: string;
          end_date: string;
          year: string;
        };
        state: {
          PENDING: string;
          PENDING_REVIEW: string;
          IN_REVIEW: string;
          SUBMITTED: string;
          APPROVED: string;
          REJECTED: string;
          ACTIVE: string;
          INACTIVE: string;
          DRAFT: string;
          OPEN: string;
          CLOSED: string;
          COMPLETED: string;
          IN_PROGRESS: string;
          CANCELLED: string;
          EXPIRED: string;
          REVOKED: string;
          VALIDATED: string;
          PAID: string;
          DELIVERED: string;
          FAILED: string;
        };
      };
      generic: {
        create: string;
        update: string;
        delete: string;
        action: string;
        approve: string;
        reject: string;
      };
      genericNoTopic: {
        create: string;
        update: string;
        delete: string;
        action: string;
        approve: string;
        reject: string;
      };
    };
  };
  camporee_orders: {
    catalogPage: {
      title: string;
      description: string;
    };
    reviewPage: {
      title: string;
      description: string;
    };
    gate: {
      forbiddenTitle: string;
      forbiddenDescription: string;
    };
    tray: {
      refresh: string;
      loading: string;
      empty: string;
      colFolio: string;
      colLines: string;
      colTotal: string;
      colStatus: string;
      colIssued: string;
      openDetail: string;
    };
    status: {
      ISSUED: string;
      PROOF_SUBMITTED: string;
      PROOF_REJECTED: string;
      PAID: string;
      DELIVERED: string;
      CANCELLED: string;
      EXPIRED: string;
    };
    distribution: {
      NOT_STARTED: string;
      PARTIAL: string;
      COMPLETE: string;
    };
    detail: {
      title: string;
      status: string;
      total: string;
      issued: string;
      expires: string;
      summary: string;
      namedLines: string;
      colProduct: string;
      colSize: string;
      colQty: string;
      colSubtotal: string;
      colBeneficiary: string;
      colMemberDelivery: string;
      pendingMemberDelivery: string;
      proof: string;
      viewProof: string;
      downloadPdf: string;
      approve: string;
      reject: string;
      authorizeWithoutProof: string;
      deliverToSection: string;
      authorizedWithoutProof: string;
      distributionStatus: string;
      rejectTitle: string;
      rejectDescription: string;
      rejectPlaceholder: string;
      confirmReject: string;
      authorizeTitle: string;
      authorizeDescription: string;
      authorizeWarning: string;
      authorizePlaceholder: string;
      confirmAuthorize: string;
      cancel: string;
      approveConfirmTitle: string;
      approveConfirmDescription: string;
      approveConfirmAction: string;
    };
    catalog: {
      empty: string;
      createProduct: string;
      createTitle: string;
      editTitle: string;
      colTitle: string;
      colOwner: string;
      colSizes: string;
      colOptions: string;
      colStatus: string;
      readOnly: string;
      inactive: string;
      active: string;
      activate: string;
      activated: string;
      deactivateConfirmTitle: string;
      deactivateConfirmDescription: string;
      edit: string;
      deactivate: string;
      save: string;
      created: string;
      updated: string;
      deactivated: string;
      fieldTitle: string;
      fieldDescription: string;
      fieldSizeScheme: string;
      fieldOwnerScope: string;
      fieldOwnerTerritory: string;
      ownerTerritoryPlaceholder: string;
      ownerHint: string;
      ownerDivision: string;
      ownerUnion: string;
      ownerLocalField: string;
      options: {
        button: string;
        dialogTitle: string;
        dialogDescriptionLetter: string;
        dialogDescriptionNumeric: string;
        noneHint: string;
        empty: string;
        readOnly: string;
        colLabel: string;
        colOrder: string;
        colStatus: string;
        active: string;
        inactive: string;
        addLabel: string;
        addPlaceholderLetter: string;
        addPlaceholderNumeric: string;
        orderLabel: string;
        add: string;
        addPresets: string;
        presetsHint: string;
        invalidNumeric: string;
        invalidLength: string;
        duplicateLocal: string;
        edit: string;
        save: string;
        cancel: string;
        deactivate: string;
        activate: string;
        close: string;
        deactivateTitle: string;
        deactivateDescription: string;
        toasts: {
          added: string;
          presetsAdded: string;
          updated: string;
          deactivated: string;
          activated: string;
        };
      };
      sizeScheme: {
        LETTER: string;
        NUMERIC: string;
        NONE: string;
      };
    };
    settings: {
      title: string;
      description: string;
      enabled: string;
      opensAt: string;
      deadline: string;
      offeringsTitle: string;
      offeringsEmpty: string;
      priceLabel: string;
      save: string;
      saved: string;
    };
    camporeeTab: {
      empty: string;
    };
    toasts: {
      approved: string;
      rejected: string;
      authorized: string;
      delivered: string;
      loadFailed: string;
      actionFailed: string;
      downloadFailed: string;
    };
    errors: {
      forbidden: string;
      invalidTransition: string;
      makerChecker: string;
      proofNotFound: string;
      rejectReasonRequired: string;
      authorizationReasonRequired: string;
      ordersDisabled: string;
      ordersNotOpen: string;
      ordersClosed: string;
      productScopeInvalid: string;
      optionForbidden: string;
    };
    inbox: {
      views: {
        review: string;
        deliver: string;
        rejected: string;
        waiting: string;
        closed: string;
      };
      viewLabel: string;
      loading: string;
      errorTitle: string;
      searchLabel: string;
      searchPlaceholder: string;
      camporeeFilter: string;
      allCamporees: string;
      camporeeFallback: string;
      today: string;
      yesterday: string;
      articles: string;
      cols: {
        order: string;
        issuedBy: string;
        received: string;
      };
      empty: {
        reviewTitle: string;
        reviewDescription: string;
        otherTitle: string;
        otherDescription: string;
      };
      sheet: {
        rejectReason: string;
        rejectedNoReason: string;
        proofFile: string;
        proofUploaded: string;
        viewProof: string;
        compareHint: string;
        linesHint: string;
        size: string;
        pieces: string;
        orderBlock: string;
        issuedBy: string;
        section: string;
        collects: string;
        deliveredNote: string;
        opensNext: string;
        reject: string;
        approve: string;
        authorize: string;
        deliver: string;
        close: string;
      };
      reject: {
        title: string;
        description: string;
        label: string;
        confirm: string;
      };
      authorize: {
        title: string;
        description: string;
        label: string;
        confirm: string;
      };
      toasts: {
        approved: string;
        rejected: string;
        authorized: string;
        delivered: string;
      };
    };
  };
  payment_obligations: {
    page: {
      title: string;
      description: string;
    };
    tabs: {
      pending: string;
    };
    tray: {
      refresh: string;
      loading: string;
      empty: string;
      colFolio: string;
      colSource: string;
      colPurpose: string;
      colTotal: string;
      colStatus: string;
      colCreated: string;
    };
    source: {
      CAMPOREE_ORDER: string;
      FIELD_PAYMENT_ORDER: string;
      MATERIAL_ORDER: string;
      CAMPOREE_SUPPLY_CHARGE: string;
      CAMPOREE_SUPPLY_REFUND: string;
    };
    purpose: {
      CAMPOREE_MATERIALS: string;
      CAMPOREE: string;
      INSURANCE: string;
      MATERIALS: string;
      CAMPOREE_SUPPLIES: string;
    };
    status: {
      PAYMENT_DUE: string;
      UNDER_REVIEW: string;
      PROOF_REJECTED: string;
      ORDER_REVIEW: string;
    };
    actions: {
      "camporee-order": {
        UPLOAD_PROOF: string;
        WAIT_REVIEW: string;
        RESUBMIT_PROOF: string;
        WAIT_APPROVAL: string;
      };
      inscription: {
        UPLOAD_PROOF: string;
        WAIT_REVIEW: string;
        RESUBMIT_PROOF: string;
        WAIT_APPROVAL: string;
      };
      materials: {
        UPLOAD_PROOF: string;
        WAIT_REVIEW: string;
        RESUBMIT_PROOF: string;
        WAIT_APPROVAL: string;
      };
      "camporee-supplies": {
        PAY_AT_CAMP: string;
        PROCESS_REFUND: string;
        UPLOAD_PROOF: string;
        WAIT_REVIEW: string;
        RESUBMIT_PROOF: string;
        WAIT_APPROVAL: string;
      };
    };
  };
  camporee_supplies: {
    loading: string;
    actions: {
      refresh: string;
      saveCutoff: string;
      addSlot: string;
      addProduct: string;
      deactivate: string;
      activate: string;
      openDetail: string;
      close: string;
      deliver: string;
      markPaid: string;
      markPaidConfirmTitle: string;
      markPaidConfirmDescription: string;
      markPaidConfirmAction: string;
      cancel: string;
    };
    catalog: {
      title: string;
      hint: string;
      cutoff: string;
      slotLabel: string;
      slotTime: string;
      productName: string;
      uom: string;
      unitPrice: string;
      active: string;
      yes: string;
      no: string;
      emptySlots: string;
      emptyProducts: string;
    };
    plans: {
      title: string;
      hint: string;
      empty: string;
      colClub: string;
      colStatus: string;
      colNet: string;
      colFolio: string;
      colDate: string;
      colSlot: string;
      colProduct: string;
      colQty: string;
      colDelivered: string;
      colKind: string;
      colTotal: string;
      colPayStatus: string;
      deliverQty: string;
      deliverQtyInvalid: string;
      deliverQtyExceeds: string;
      lineDelivered: string;
    };
    reports: {
      kitchen: string;
      cash: string;
      date: string;
      principal: string;
      charges: string;
      refunds: string;
      net: string;
      outstanding: string;
      emptyKitchen: string;
      emptyCash: string;
    };
    status: {
      DRAFT: string;
      SUBMITTED: string;
    };
    kind: {
      PRINCIPAL: string;
      CHARGE: string;
      REFUND: string;
    };
    payStatus: {
      ISSUED: string;
      PAID: string;
      CANCELLED: string;
    };
    uom: {
      KG: string;
      L: string;
      BAG: string;
      UNIT: string;
    };
    errors: {
      forbidden: string;
      priceLocked: string;
      dayLocked: string;
      bypassReasonRequired: string;
      cutoffInvalid: string;
      overDelivery: string;
      qtyInvalid: string;
    };
    toasts: {
      loadFailed: string;
      actionFailed: string;
      cutoffSaved: string;
      slotCreated: string;
      productCreated: string;
      markedPaid: string;
      delivered: string;
    };
  };
  institutional_certificate_requests: {
    page: {
      title: string;
      description: string;
      loadError: {
        title: string;
        description: string;
      };
      searchPlaceholder: string;
      tabsLabel: string;
      tabs: {
        pending: string;
        approved: string;
        rejected: string;
        all: string;
      };
      findingCount: string;
      findingOldest: string;
      findingTail: string;
      findingNone: string;
      waits: {
        today: string;
        one: string;
        days: string;
      };
      searchLabel: string;
      classLabel: string;
      classAll: string;
      fieldLabel: string;
      fieldAll: string;
      total: string;
      tableLabel: string;
      columns: {
        badge: string;
        person: string;
        class: string;
        certificateDate: string;
        age: string;
        attempt: string;
        state: string;
        sent: string;
        decided: string;
      };
      ageWithMin: string;
      attemptFirst: string;
      attemptN: string;
      mobileAge: string;
      rowAria: string;
      empty: {
        all: {
          title: string;
          description: string;
        };
        pending: {
          title: string;
          description: string;
        };
        other: {
          title: string;
          description: string;
        };
      };
      noResults: {
        title: string;
        description: string;
        clear: string;
      };
      note: string;
    };
    status: {
      PENDING_REVIEW: string;
      APPROVED: string;
      REJECTED: string;
    };
    detail: {
      title: string;
      breadcrumbList: string;
      subtitle: string;
      reject: string;
      approve: string;
      rejectWithReason: string;
      approveAnyway: string;
      selfReview: string;
      proof: {
        unavailable: string;
        noBatch: string;
      };
      state: {
        title: string;
        sent: string;
        decided: string;
        decidedNoName: string;
        reasonReceived: string;
        comment: string;
        history: string;
      };
      when: {
        today: string;
        yesterday: string;
        daysAgo: string;
      };
      cotejo: {
        title: string;
        progress: string;
        mismatchTitle: string;
        mismatchBody: string;
        match: string;
        no: string;
        fields: {
          name: string;
          class: string;
          date: string;
          sign: string;
        };
        signValue: string;
      };
      checks: {
        title: string;
        birthdayOk: string;
        birthdayOkSub: string;
        birthdayMissing: string;
        birthdayMissingSub: string;
        ageOk: string;
        ageSub: string;
        ageUnknown: string;
        ageUnknownSub: string;
        ageNoMin: string;
        ageNoMinSub: string;
        yearOk: string;
        yearOkSub: string;
        yearMissing: string;
        yearMissingSub: string;
        gmOk: string;
        gmOkSub: string;
        gmNone: string;
        gmNoneSub: string;
      };
      previous: {
        title: string;
        meta: string;
        metaNoName: string;
        noReason: string;
        seeFile: string;
        sheetContext: string;
        sheetSub: string;
      };
      request: {
        title: string;
        class: string;
        certificateDate: string;
        birthday: string;
        club: string;
        guideMajor: string;
        guideMajorInvested: string;
        guideMajorNone: string;
        source: string;
        sourceOcr: string;
        sourceManual: string;
        sent: string;
        sentValue: string;
      };
      effect: {
        title: string;
        text: string;
      };
      next: {
        after: string;
        follows: string;
        open: string;
        only: string;
        none: string;
        back: string;
      };
      history: {
        context: string;
        sub: string;
        empty: string;
        by: string;
        actions: {
          REQUEST_SUBMITTED: string;
          REQUEST_APPROVED: string;
          REQUEST_REJECTED: string;
        };
      };
    };
    dialog: {
      cancel: string;
      summary: string;
      effect: string;
      approve: {
        title: string;
        cta: string;
        commentLabel: string;
        optional: string;
        hint: string;
        counter: string;
        tooLong: string;
      };
      reject: {
        title: string;
        cta: string;
        reasonLabel: string;
        quickLabel: string;
        hint: string;
        tooShort: string;
        tooLong: string;
      };
      quick: {
        illegible: string;
        otherClass: string;
        differentDate: string;
        otherName: string;
      };
      approved: string;
      rejected: string;
      generic: string;
    };
    reasons: {
      illegible: string;
      otherClass: string;
      differentDate: string;
      otherName: string;
      signature: string;
      dateRequired: string;
      ageBelowMinimum: string;
    };
    errors: {
      actions: {
        reload: string;
        reject: string;
        profile: string;
      };
      BIRTHDAY_REQUIRED: string;
      DATE_REQUIRED: string;
      CLASS_MINIMUM_AGE_REQUIRED: string;
      AGE_BELOW_MINIMUM: string;
      YEAR_NOT_FOUND: string;
      YEAR_AMBIGUOUS: string;
      AUTHORIZATION_PENDING: string;
      REVISION_CONFLICT: string;
      DECISION_IMMUTABLE: string;
      INSTITUTIONAL_SELF_REVIEW: string;
      INSTITUTIONAL_FORBIDDEN: string;
      FILE_NOT_CONFIRMED: string;
      STATUS_INVALID: string;
      REQUEST_NOT_FOUND: string;
      REJECTION_REASON_REQUIRED: string;
      CATALOG_NOT_FOUND: string;
      AGE_BELOW_MINIMUM_DETAIL: string;
    };
  };
  investiture_requests: {
    errors: {
      forbidden: string;
      generic: string;
      duration_min_not_met: string;
      duration_expired: string;
      window_edit_closed: string;
      window_field_not_found: string;
      window_year_not_found: string;
      window_date_invalid: string;
      window_outside_year: string;
      window_start_after_end: string;
      pastor_quota_invalid: string;
      pastor_quota_below_assignments: string;
      pastor_quota_full: string;
      pastor_already_assigned: string;
      pastor_role_required: string;
      pastor_field_mismatch: string;
      pastor_user_not_found: string;
      pastor_district_not_found: string;
      pastor_club_not_found: string;
      pastor_church_not_found: string;
      pastor_not_assigned: string;
      request_forbidden: string;
      time_zone_invalid: string;
      section_not_found: string;
      outside_section: string;
      window_closed: string;
      window_closed_authorize: string;
      date_outside_window: string;
      date_outside_year: string;
      date_invalid: string;
      year_closed: string;
      not_eligible: string;
      class_not_eligible: string;
      already_invested: string;
      legacy_pipeline_active: string;
      active_exists: string;
      not_operational: string;
      not_pending: string;
      progress_locked: string;
      not_found: string;
      empty: string;
      stale: string;
      already_resolved: string;
      reason_required: string;
      conflicting_decision: string;
      text_too_long: string;
    };
    status: {
      pending: string;
      invested: string;
      rejected_by_person: string;
      rejected_by_system: string;
      removed: string;
      closed_year: string;
    };
  };
  investiture_config: {
    settings: {
      title: string;
      description: string;
      breadcrumbHome: string;
      breadcrumbGroup: string;
      yearPlaceholder: string;
      localFieldLabel: string;
      localFieldPlaceholder: string;
      selectLocalFieldTitle: string;
      selectLocalFieldDescription: string;
      noYearTitle: string;
      noYearDescription: string;
      localFieldsLoadError: string;
      yearsLoadError: string;
      window: {
        title: string;
        description: string;
        range: string;
        notOperational: string;
        defaultNotice: string;
        startLabel: string;
        endLabel: string;
        save: string;
        saving: string;
        readOnly: string;
        required: string;
        startAfterEnd: string;
        outsideYear: string;
        saved: string;
        today: string;
        phase: {
          before: string;
          open: string;
          openLastDay: string;
          after: string;
          unset: string;
        };
        confirm: {
          openTitle: string;
          openBody: string;
          openAction: string;
          closeTitle: string;
          closeBody: string;
          closeAction: string;
        };
      };
    };
    pastors: {
      title: string;
      description: string;
      breadcrumbHome: string;
      breadcrumbGroup: string;
      localFieldLabel: string;
      localFieldPlaceholder: string;
      selectLocalFieldTitle: string;
      selectLocalFieldDescription: string;
      noDistrictsTitle: string;
      noDistrictsDescription: string;
      quota: {
        title: string;
        description: string;
        label: string;
        current: string;
        readOnly: string;
        save: string;
        saving: string;
        saved: string;
        invalid: string;
        change: string;
        dialogTitle: string;
        dialogSub: string;
        mustBePositive: string;
        conflict: string;
        cancel: string;
      };
      district: {
        count: string;
        empty: string;
        full: string;
        assign: string;
        assignAria: string;
      };
      pastor: {
        canAuthorize: string;
        roleMissing: string;
        accountInactive: string;
        inactiveHelp: string;
        noName: string;
        noEmail: string;
        remove: string;
        removeAria: string;
      };
      removeDialog: {
        title: string;
        description: string;
        cancel: string;
        confirm: string;
        removing: string;
        removed: string;
        clubs: string;
        waiting: string;
        leavesEmpty: string;
      };
      assignDialog: {
        title: string;
        description: string;
        hint: string;
        fieldLabel: string;
        placeholder: string;
        searchPlaceholder: string;
        minChars: string;
        searching: string;
        noResults: string;
        searchError: string;
        cancel: string;
        assign: string;
        assigning: string;
        assigned: string;
      };
      forbiddenQuiet: string;
      withoutPastor: string;
      andMore: string;
    };
  };
  familyAccess: {
    title: string;
    description: string;
    supervision: {
      label: string;
      active: string;
      pending_guardian: string;
      none: string;
    };
    login: {
      title: string;
      empty: string;
      status: {
        active: string;
        pending_guardian: string;
        disabled: string;
      };
      fields: {
        status: string;
        method: string;
        handle: string;
        origin: string;
        enabledBy: string;
        enabledByGuardian: string;
        enabledAt: string;
        passwordSetBy: string;
        pendingSince: string;
        disabledAt: string;
        disabledReason: string;
      };
      method: {
        email: string;
        handle: string;
      };
      origin: {
        self_registered: string;
        guardian_enabled: string;
      };
      passwordSetBy: {
        guardian: string;
        self: string;
      };
      disabledReason: {
        guardian: string;
        admin: string;
        unlinked_purged: string;
      };
      disable: string;
      disableAria: string;
    };
    devices: {
      title: string;
      empty: string;
      columns: {
        device: string;
        pairedBy: string;
        lastSeen: string;
        status: string;
        actions: string;
      };
      platform: {
        ios: string;
        android: string;
      };
      status: {
        active: string;
        revoked: string;
      };
      appVersion: string;
      expiresOn: string;
      revokedOn: string;
      revoke: string;
      revokeAria: string;
    };
    dialog: {
      disableTitle: string;
      disableDescription: string;
      revokeTitle: string;
      revokeDescription: string;
      reasonLabel: string;
      reasonHint: string;
      reasonPlaceholder: string;
      reasonTooShort: string;
      cancel: string;
      disableConfirm: string;
      revokeConfirm: string;
      working: string;
    };
    sessions: {
      title: string;
      load: string;
      loading: string;
      empty: string;
      error: string;
      retry: string;
      deviceBadge: string;
      userBadge: string;
      linkedDevice: string;
      createdAt: string;
      expiresAt: string;
      ip: string;
      agent: string;
    };
    toasts: {
      disabled: string;
      revoked: string;
    };
    errors: {
      ADMIN_USER_NOT_FOUND: string;
      SUPERVISED_LOGIN_NOT_FOUND: string;
      DEVICE_NOT_FOUND: string;
      forbidden: string;
      invalid_reason: string;
      generic: string;
    };
  };
  service_credentials: {
    page: {
      title: string;
      description: string;
    };
    tabs: {
      label: string;
      pending: string;
      approved: string;
      rejected: string;
    };
    search: {
      label: string;
      placeholder: string;
    };
    field: {
      label: string;
      all: string;
    };
    validityFilter: {
      label: string;
      all: string;
      expiring: string;
      expired: string;
    };
    finding: {
      none: string;
      pending: string;
      pendingOnly: string;
      late: string;
      approved: string;
    };
    table: {
      person: string;
      section: string;
      club: string;
      completed: string;
      file: string;
      before: string;
      wait: string;
      approvedOn: string;
      approvedBy: string;
      validity: string;
      rejectedOn: string;
      reason: string;
      after: string;
      actions: string;
      review: string;
      view: string;
    };
    file: {
      pdf: string;
      image: string;
    };
    before: {
      first: string;
      PENDING_REVIEW: string;
      APPROVED: string;
      REJECTED: string;
      on: string;
    };
    after: {
      none: string;
      PENDING_REVIEW: string;
      APPROVED: string;
      REJECTED: string;
      on: string;
    };
    wait: {
      days: string;
      since: string;
      lateHint: string;
    };
    validity: {
      none: string;
      until: string;
      expiresIn: string;
      expiredOn: string;
      ago: string;
    };
    sections: {
      aventureros: string;
      conquistadores: string;
      "guias-mayores": string;
    };
    scope: string;
    status: {
      PENDING_REVIEW: string;
      APPROVED: string;
      REJECTED: string;
    };
    empty: {
      pending: {
        title: string;
        description: string;
      };
      approved: {
        title: string;
        description: string;
      };
      rejected: {
        title: string;
        description: string;
      };
      noResultsTitle: string;
      noResultsSearch: string;
      noResultsFilters: string;
      clearFilters: string;
    };
    error: {
      title: string;
      retry: string;
    };
    detail: {
      title: string;
      loadFailed: string;
      now: {
        pending: string;
        pendingNote: string;
        rejected: string;
        rejectedNoName: string;
        afterNone: string;
        afterPending: string;
        afterApproved: string;
        afterRejected: string;
        approvedHead: string;
        approvedHeadNoName: string;
        expired: string;
        expiredNote: string;
        expiring: string;
        expiringNote: string;
        valid: string;
        validNone: string;
        validUntil: string;
        ago: string;
      };
      blocks: {
        document: string;
        data: string;
        others: string;
      };
      facts: {
        type: string;
        typeValue: string;
        completed: string;
        submitted: string;
        role: string;
        club: string;
        field: string;
        approvedBy: string;
        rejectedBy: string;
        decidedOn: string;
        validity: string;
      };
      others: {
        first: string;
        sentOn: string;
        pendingSince: string;
        approvedBy: string;
        rejectedBy: string;
        approvedOn: string;
        rejectedOn: string;
        view: string;
      };
      preview: {
        loading: string;
        failed: string;
        enlarge: string;
        download: string;
        imageAlt: string;
        pdfTitle: string;
        enlargedTitle: string;
        linkExpires: string;
      };
      approve: {
        action: string;
        actionNext: string;
        yearOpen: string;
        yearMissing: string;
      };
      reject: {
        action: string;
        reasonLabel: string;
        reasonNote: string;
        reasonHint: string;
        reasonTooShort: string;
        reasonTooLong: string;
        reasonsLabel: string;
        counter: string;
        cancel: string;
        confirm: string;
        reasons: {
          unreadable: string;
          missingSignature: string;
          nameMismatch: string;
          notTenHours: string;
        };
      };
      decided: string;
    };
    roles: {
      director: string;
      "deputy-director": string;
      secretary: string;
      treasurer: string;
      "secretary-treasurer": string;
      counselor: string;
      instructor: string;
      member: string;
      "director-lf": string;
      "assistant-lf": string;
      coordinator: string;
      "zone-coordinator": string;
      "general-coordinator": string;
      pastor: string;
      admin: string;
      "super-admin": string;
    };
    toasts: {
      approved: string;
      rejected: string;
      listFailed: string;
    };
    errors: {
      notFound: string;
      notPending: string;
      selfReview: string;
      dateInvalid: string;
      forbidden: string;
      generic: string;
    };
  };
  club_enrollments: {
    page: {
      title: string;
      description: string;
    };
    tabs: {
      label: string;
      pending: string;
      approved: string;
      rejected: string;
    };
    search: {
      label: string;
      placeholder: string;
    };
    filters: {
      year: string;
      currentYear: string;
      localField: string;
      allLocalFields: string;
      clubType: string;
      allClubTypes: string;
    };
    table: {
      club: string;
      localField: string;
      director: string;
      submitted: string;
      reviewer: string;
      reviewedAt: string;
      actions: string;
      review: string;
      view: string;
    };
    status: {
      pending_validation: string;
      active: string;
      rejected: string;
    };
    roles: {
      director: string;
      "deputy-director": string;
      secretary: string;
      treasurer: string;
      "secretary-treasurer": string;
      counselor: string;
      "director-lf": string;
      "assistant-lf": string;
      coordinator: string;
      "zone-coordinator": string;
      "general-coordinator": string;
      pastor: string;
      admin: string;
      "super-admin": string;
    };
    empty: {
      pending: {
        title: string;
        description: string;
      };
      approved: {
        title: string;
        description: string;
      };
      rejected: {
        title: string;
        description: string;
      };
      noResultsTitle: string;
      noResultsDescription: string;
      clearFilters: string;
    };
    detail: {
      title: string;
      description: string;
      close: string;
      unassigned: string;
      openMap: string;
      feeYes: string;
      feeNo: string;
      feeWithAmount: string;
      sections: {
        meetings: string;
        goal: string;
        board: string;
        submission: string;
        review: string;
      };
      boardHint: string;
      fields: {
        address: string;
        days: string;
        schedule: string;
        soulsTarget: string;
        fee: string;
        director: string;
        deputies: string;
        secretary: string;
        treasurer: string;
        secretaryTreasurer: string;
        submittedBy: string;
        submittedAt: string;
        status: string;
        reviewedBy: string;
        reviewedAt: string;
        reason: string;
      };
      approve: {
        action: string;
      };
      reject: {
        action: string;
        title: string;
        description: string;
        reasonLabel: string;
        reasonHint: string;
        reasonTooShort: string;
        reasonTooLong: string;
        cancel: string;
        confirm: string;
      };
    };
    toasts: {
      approved: string;
      rejected: string;
      listFailed: string;
    };
    errors: {
      notFound: string;
      notPending: string;
      selfReview: string;
      forbidden: string;
      generic: string;
    };
  };
  role_requirements: {
    page: {
      title: string;
      description: string;
    };
    table: {
      role: string;
      clubType: string;
      requirement: string;
      mode: string;
      effectiveFrom: string;
      equivalent: string;
      actions: string;
      edit: string;
      allClubTypes: string;
      none: string;
      immediate: string;
    };
    requirementType: {
      COUNSELOR_TRAINING: string;
    };
    modes: {
      INFO: string;
      WARN: string;
      BLOCK: string;
    };
    modeHints: {
      INFO: string;
      WARN: string;
      BLOCK: string;
    };
    empty: {
      title: string;
      description: string;
    };
    error: {
      title: string;
      retry: string;
    };
    edit: {
      title: string;
      description: string;
      modeLabel: string;
      effectiveLabel: string;
      effectiveHint: string;
      effectiveBlockHint: string;
      equivalentLabel: string;
      equivalentNone: string;
      equivalentHint: string;
      equivalentUnavailable: string;
      cancel: string;
      save: string;
    };
    blockConfirm: {
      title: string;
      descriptionOnDate: string;
      descriptionImmediate: string;
      cancel: string;
      confirm: string;
    };
    toasts: {
      saved: string;
    };
    errors: {
      notFound: string;
      certificationInvalid: string;
      dateInvalid: string;
      forbidden: string;
      generic: string;
    };
  };
  reportsBoard: {
    title: string;
    metaTitle: {
      monthly: string;
      quarterly: string;
      annual: string;
    };
    crumbs: {
      nav: string;
      all: string;
    };
    kinds: {
      label: string;
      monthly: string;
      quarterly: string;
      annual: string;
    };
    kindName: {
      monthly: string;
      quarterly: string;
      annual: string;
    };
    period: {
      label: string;
      prev: {
        monthly: string;
        quarterly: string;
        annual: string;
      };
      next: {
        monthly: string;
        quarterly: string;
        annual: string;
      };
      annualLabel: string;
      monthlyCapture: string;
      monthlyCaptureYearEnd: string;
      monthlyDelivered: string;
      monthlyDeliveredYearEnd: string;
      periodicClosed: string;
      periodicRunning: string;
    };
    context: {
      coordinator: string;
      club: string;
      territory: string;
    };
    levels: {
      plural: {
        division: string;
        union: string;
        local_field: string;
        club: string;
        section: string;
      };
      singular: {
        division: string;
        union: string;
        local_field: string;
        club: string;
        section: string;
      };
    };
    parts: {
      captured: string;
      draftEmpty: string;
      notOpened: string;
      late: string;
      deliveredWithData: string;
      deliveredEmpty: string;
      capture: string;
      complete: string;
      incomplete: string;
    };
    field: {
      monthlyTitle: string;
      monthlyTitleYear: string;
      quarterlyTitle: string;
      annualTitle: string;
      leadCapture: string;
      leadDelivered: string;
      leadPeriodic: string;
      leadNone: string;
      lineCapture: string;
      lineCaptureYearEnd: string;
      lineDelivered: string;
      lineDeliveredYearEnd: string;
      lineClosed: string;
      lineClosedYearEnd: string;
      lineRunning: string;
      lineRunningYearEnd: string;
      asideTitle: string;
      asideEmpty: string;
      asideCoordinatorEmpty: string;
      computedAt: string;
      seeAttention: string;
    };
    work: {
      allName: string;
      coordinatorName: string;
      viewLabel: string;
      viewTerritory: string;
      viewAttention: string;
      viewAll: string;
      sectionsTitle: string;
      sectionsMeta: string;
      sectionsCount: string;
      attentionTitle: string;
      attentionMeta: string;
      coordinatorTitle: string;
      childrenTitle: string;
      childrenMeta: string;
    };
    table: {
      notCounted: string;
      share: string;
      pending: string;
      drill: string;
      ofTotal: string;
      childSub: string;
      clubNotOperating: string;
      noSections: string;
      goodCapture: string;
      goodMonthly: string;
      goodPeriodic: string;
      section: string;
      state: string;
      delivery: string;
      members: string;
      activities: string;
      actions: string;
      monthsDelivered: string;
      closingBalance: string;
      calculation: string;
      viewReport: string;
      moreActions: string;
      generateNow: string;
      recalculate: string;
      groupSections: string;
      pdf: string;
      pdfOf: string;
    };
    pager: {
      label: string;
      position: string;
      prev: string;
      next: string;
    };
    sheet: {
      nav: string;
      prev: string;
      next: string;
      position: string;
      monthlyWhat: string;
      monthlySub: string;
      periodicWhat: string;
      periodicSub: string;
      openFull: string;
    };
    chips: {
      delivered: string;
      empty: string;
      capture: string;
      late: string;
      running: string;
      closed: string;
      notGenerated: string;
      winner: string;
      tie: string;
      none: string;
      notEvaluated: string;
      notified: string;
      unnotified: string;
      notStarted: string;
      noneGenerated: string;
    };
    exceptions: {
      late: string;
      empty: string;
      notOpened: string;
      draftEmpty: string;
      incomplete: string;
      notGenerated: string;
      none: string;
      unnotified: string;
      notEvaluated: string;
    };
    nothingPending: string;
    dialogs: {
      deliver: {
        action: string;
        title: string;
        text: string;
        confirm: string;
        done: string;
        errors: {
          delivered: string;
          yearClosed: string;
          periodOpen: string;
          generic: string;
        };
      };
      generateOne: {
        action: string;
        done: string;
        generic: string;
      };
      recalculate: {
        action: string;
        title: string;
        text: string;
        confirm: string;
        done: string;
        generic: string;
      };
      generate: {
        action: string;
        title: string;
        text: string;
        confirm: string;
        done: string;
        partial: string;
        generic: string;
      };
      pdfError: string;
    };
    status: {
      how: {
        cut: string;
        year_end: string;
        manual: string;
        user: string;
      };
      delivered: {
        title: string;
        text: string;
      };
      empty: {
        title: string;
        text: string;
      };
      lateYearClosed: {
        title: string;
        text: string;
      };
      late: {
        title: string;
        enrollmentPending: string;
        default: string;
      };
      lateNote: string;
      capture: {
        title: string;
        titleYearEnd: string;
        not_opened: string;
        generated: string;
        with_data: string;
        empty: string;
      };
      notGenerated: {
        title: string;
        text: string;
      };
      running: {
        title: string;
        text: string;
        textYearEnd: string;
      };
      closed: {
        title: string;
        titleYearEnd: string;
        text: string;
        textYearEnd: string;
        recalculated: string;
        assistantNote: string;
      };
    };
    facts: {
      members: string;
      activities: string;
      honorsCompleted: string;
      monthResult: string;
      monthsDelivered: string;
      ofTotal: string;
      closingBalance: string;
    };
    groups: {
      clubData: string;
      clubDataMeta: string;
      noClubDataCapture: string;
      noClubDataLate: string;
      noClubData: string;
      yes: string;
      no: string;
      fields: {
        planningMeetings: string;
        parentMeetings: string;
        youthCouncil: string;
        churchBoard: string;
        soulTarget: string;
        unbaptized: string;
        bibleStudiesReceiving: string;
        weeklyBible: string;
        bibleStudiesGiven: string;
        literature: string;
        baptizedMonth: string;
        baptizedTotal: string;
        certificates: string;
        booklet: string;
        bookletSigned: string;
        participation: string;
        service: string;
      };
      finances: string;
      income: string;
      expenses: string;
      monthResult: string;
      transactions: string;
      noFinances: string;
      activities: string;
      activitiesCount: string;
      noActivities: string;
      honors: string;
      started: string;
      completed: string;
      validated: string;
      inReview: string;
      club: string;
      clubName: string;
      section: string;
      field: string;
      members: string;
      meetingDays: string;
      directiva: string;
      people: string;
      noDirectiva: string;
      sectionGroup: string;
      openingBalance: string;
      periodResult: string;
      closingBalance: string;
      meetings: string;
      meetingsMeta: string;
      baptized: string;
      camporees: string;
      topAchievers: string;
      topAchieversMeta: string;
      noAchievers: string;
      told: string;
      noTold: string;
    };
    monthsLine: {
      closed: string;
      running: string;
      empty: string;
      late: string;
      capture: string;
      nothing: string;
      more: string;
      deliveredOn: string;
      lateDays: string;
      notDelivered: string;
      cut: string;
      notStarted: string;
    };
    delivery: {
      by: {
        cut: string;
        year_end: string;
        manual: string;
        user: string;
      };
      notDelivered: string;
      yearClosedBefore: string;
      lateDays: string;
      cut: string;
      yearEnd: string;
      capture: {
        not_opened: string;
        generated: string;
        with_data: string;
        empty: string;
      };
    };
    months: {
      missingLate: string;
      inCapture: string;
      toCome: string;
      allDelivered: string;
      ofTotal: string;
    };
    calc: {
      recalculated: string;
      closed: string;
      last: string;
    };
    empty: {
      clubTitle: string;
      clubText: string;
      attentionTitle: string;
      attentionText: string;
      sectionsTitle: string;
      sectionsText: string;
      noScopeTitle: string;
      noScopeText: string;
      outOfScopeTitle: string;
      outOfScopeText: string;
      backToMine: string;
    };
    page: {
      metaTitle: string;
      sectionSwitch: string;
      noAccessTitle: string;
      noAccessText: string;
      back: string;
    };
  };
  memberOfMonthBoard: {
    title: string;
    period: {
      evaluated: string;
      notEvaluated: string;
      evaluatesAt: string;
      evaluatesAtYearEnd: string;
    };
    parts: {
      winner: string;
      tie: string;
      none: string;
      notEvaluated: string;
    };
    field: {
      title: string;
      titleYear: string;
      titlePending: string;
      lead: string;
      leadNone: string;
      leadPending: string;
      leadPendingYearEnd: string;
      linePending: string;
      lineEvaluated: string;
      lineNotEvaluated: string;
      lineUnnotified: string;
      foot: string;
    };
    aside: {
      none: string;
      unnotified: string;
      notEvaluated: string;
    };
    work: {
      attentionMeta: string;
    };
    empty: {
      attentionTitle: string;
      attentionText: string;
    };
    table: {
      good: string;
      section: string;
      member: string;
      points: string;
      result: string;
      notice: string;
      history: string;
      historyOf: string;
      nobody: string;
      oneWinner: string;
      andMore: string;
      groupSections: string;
    };
    sheet: {
      sub: string;
      historySub: string;
      evaluation: string;
      when: string;
      auto: string;
      manual: string;
      manualNoName: string;
      noneNote: string;
      notEvaluatedNote: string;
      pendingNote: string;
      points: string;
      tie: string;
      unnotifiedNote: string;
      previous: string;
      noPrevious: string;
      nobody: string;
      notEvaluated: string;
    };
  };
}
