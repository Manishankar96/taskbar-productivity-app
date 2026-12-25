// src/utils/db.js

import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  deleteDoc,
} from "firebase/firestore";

import { auth } from "../firebase/auth";
import { db } from "../firebase/firestore";

import { safeNumber } from "./calculations";
const STORES = {
  topics: "topics", goals: "goals", diet: "diet",
  water: "water", screenTime: "screenTime", activities: "activities",
  assessments: "assessments", streak: "streak",
  profile: "profile", dailyReports: "dailyReports", quickNotes: "quickNotes",
  dailyTargets: "dailyTargets", reminders: "reminders", todoList: "todoList",
  studySessions: "studySessions", jobPreparation: "jobPreparation",
  applications: "applications", savedJobs: "savedJobs", resumes: "resumes",
  interviews: "interviews", projects: "projects", income: "income",
  expenses: "expenses", budget: "budget", settings: "settings",
};

function requireUser() {
  const user = auth.currentUser;
  if (!user) throw new Error("User is not logged in.");
  return user;
}

function getCollection(storeName) {
  const user = requireUser();
  return collection(db, "users", user.uid, storeName);
}

function getDocument(storeName, id) {
  const user = requireUser();
  return doc(db, "users", user.uid, storeName, String(id));
}

/* Serialize mutations per user/store so concurrent read/modify/write operations
   cannot overlap and allow an older operation to finish after a newer one. */
const writeQueues = new Map();

function enqueueWrite(storeName, operation) {
  const user = requireUser();
  const key = `${user.uid}:${storeName}`;
  const previous = writeQueues.get(key) || Promise.resolve();
  const current = previous.catch(() => {}).then(operation);

  writeQueues.set(
    key,
    current.finally(() => {
      if (writeQueues.get(key) === current) {
        writeQueues.delete(key);
      }
    })
  );

  return current;
}

/* =========================================================
   FIREBASE CRUD
========================================================= */

export async function getItems(storeName) {
  const snapshot = await getDocs(getCollection(storeName));
  return snapshot.docs.map((item) => ({ ...item.data(), id: item.id }));
}

export async function getItem(storeName, id) {
  // Read just this one document (reading the whole list was slow).
  const snapshot = await getDoc(getDocument(storeName, id));
  return snapshot.exists() ? { ...snapshot.data(), id: snapshot.id } : null;
}

export async function putItem(storeName, item) {
  if (!item || item.id === undefined || item.id === null) {
    throw new Error(`A valid item.id is required for ${storeName}.`);
  }

  return enqueueWrite(storeName, async () => {
    await setDoc(getDocument(storeName, item.id), item, { merge: true });
    return item;
  });
}

export const addItem = putItem;
export const updateItem = putItem;

export async function deleteItem(storeName, id) {
  return enqueueWrite(storeName, async () => {
    const documentRef = getDocument(storeName, id);

    await deleteDoc(documentRef);

    // Verify the exact document is really gone before reporting success.
    const verifySnapshot = await getDoc(documentRef);

    if (verifySnapshot.exists()) {
      throw new Error(
        `Delete verification failed for ${storeName}/${String(id)}.`
      );
    }

    return true;
  });
}

// True when every field of `item` already has the same value in `saved`.
function sameFields(item, saved) {
  if (!saved) return false;
  return Object.keys(item).every((key) => sameValue(item[key], saved[key]));
}

function sameValue(a, b) {
  if (a === b) return true;
  if (a === null || b === null || typeof a !== "object" || typeof b !== "object") return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) return false;
  return keys.every((key) => sameValue(a[key], b[key]));
}

export async function saveItems(storeName, items) {
  if (!Array.isArray(items)) throw new Error("saveItems expects an array");

  return enqueueWrite(storeName, async () => {
    // Read only after all earlier mutations for this collection have finished.
    const snapshot = await getDocs(getCollection(storeName));
    const incomingIds = new Set(
      items
        .map((item) => item?.id)
        .filter((id) => id !== undefined && id !== null)
        .map(String)
    );

    await Promise.all(
      snapshot.docs
        .filter((item) => !incomingIds.has(String(item.id)))
        .map((item) => deleteDoc(item.ref))
    );

    // Only write items that are new or changed. Pages save their whole list,
    // so writing every item each time made big lists (like Learning) slow.
    const existing = new Map(snapshot.docs.map((doc) => [String(doc.id), doc.data()]));

    await Promise.all(
      items.map((item) => {
        if (!item || item.id === undefined || item.id === null) {
          throw new Error(`A valid item.id is required for ${storeName}.`);
        }
        if (sameFields(item, existing.get(String(item.id)))) return null;
        return setDoc(getDocument(storeName, item.id), item, { merge: true });
      })
    );

    return items;
  });
}

export async function clearStore(storeName) {
  return enqueueWrite(storeName, async () => {
    const snapshot = await getDocs(getCollection(storeName));
    await Promise.all(snapshot.docs.map((item) => deleteDoc(item.ref)));
    return true;
  });
}

/* =========================================================
   EXISTING PAGE HELPERS
========================================================= */

export const getTopics = () => getItems(STORES.topics);
export const saveTopics = (items) => saveItems(STORES.topics, items);

export const getGoals = () => getItems(STORES.goals);
export const saveGoals = (items) => saveItems(STORES.goals, items);

export const getDiet = () => getItems(STORES.diet);
export const saveDiet = (items) => saveItems(STORES.diet, items);

export const getWater = () => getItems(STORES.water);
export const saveWater = (items) => saveItems(STORES.water, items);

export const getScreenTime = () => getItems(STORES.screenTime);
export const saveScreenTime = (items) =>
  saveItems(STORES.screenTime, items);

export const getActivities = () => getItems(STORES.activities);
export const saveActivities = (items) =>
  saveItems(STORES.activities, items);

export const getAssessments = () => getItems(STORES.assessments);
export const saveAssessments = (items) =>
  saveItems(STORES.assessments, items);

export const getStreak = () => getItems(STORES.streak);
export const saveStreak = (items) => saveItems(STORES.streak, items);

export const getQuickNotes = () => getItems(STORES.quickNotes);
export const saveQuickNotes = (items) =>
  saveItems(STORES.quickNotes, items);

export const addQuickNote = (note) =>
  putItem(STORES.quickNotes, note);

export const updateQuickNote = (note) =>
  putItem(STORES.quickNotes, note);

export const deleteQuickNote = (id) =>
  deleteItem(STORES.quickNotes, id);

export const getDailyTargets = () =>
  getItems(STORES.dailyTargets);

export const saveDailyTargets = (items) =>
  saveItems(STORES.dailyTargets, items);

export const addDailyTarget = (item) =>
  putItem(STORES.dailyTargets, item);

export const updateDailyTarget = (item) =>
  putItem(STORES.dailyTargets, item);

export const deleteDailyTarget = (id) =>
  deleteItem(STORES.dailyTargets, id);

export const getReminders = () =>
  getItems(STORES.reminders);

export const saveReminders = (items) =>
  saveItems(STORES.reminders, items);

export const addReminder = (item) =>
  putItem(STORES.reminders, item);

export const updateReminder = (item) =>
  putItem(STORES.reminders, item);

export const deleteReminder = (id) =>
  deleteItem(STORES.reminders, id);

export const getTodoList = () =>
  getItems(STORES.todoList);

export const saveTodoList = (items) =>
  saveItems(STORES.todoList, items);

export const addTodoItem = (item) =>
  putItem(STORES.todoList, item);

export const updateTodoItem = (item) =>
  putItem(STORES.todoList, item);

export const deleteTodoItem = (id) =>
  deleteItem(STORES.todoList, id);

export const getStudySessions = () =>
  getItems(STORES.studySessions);

// Study Sessions must use individual document writes.
// Collection-wide saveItems() is intentionally disabled here because a stale
// session array can delete or recreate other Study Session documents.
export const saveStudySessions = () => {
  throw new Error(
    "saveStudySessions is disabled. Use addStudySession/updateStudySession for individual Study Sessions."
  );
};

export const addStudySession = (item) =>
  putItem(STORES.studySessions, item);

export const updateStudySession = (item) =>
  putItem(STORES.studySessions, item);

export const deleteStudySession = (id) =>
  deleteItem(STORES.studySessions, id);

export const getJobPreparation = () =>
  getItems(STORES.jobPreparation);

export const saveJobPreparation = (items) =>
  saveItems(STORES.jobPreparation, items);

export const addJobPreparation = (item) =>
  putItem(STORES.jobPreparation, item);

export const updateJobPreparation = (item) =>
  putItem(STORES.jobPreparation, item);

export const deleteJobPreparation = (id) =>
  deleteItem(STORES.jobPreparation, id);

export const getApplications = () =>
  getItems(STORES.applications);

export const saveApplications = (items) =>
  saveItems(STORES.applications, items);

export const addApplication = (item) =>
  putItem(STORES.applications, item);

export const updateApplication = (item) =>
  putItem(STORES.applications, item);

export const deleteApplication = (id) =>
  deleteItem(STORES.applications, id);

export const getSavedJobs = () =>
  getItems(STORES.savedJobs);

export const saveSavedJobs = (items) =>
  saveItems(STORES.savedJobs, items);

export const addSavedJob = (item) =>
  putItem(STORES.savedJobs, item);

export const updateSavedJob = (item) =>
  putItem(STORES.savedJobs, item);

export const deleteSavedJob = (id) =>
  deleteItem(STORES.savedJobs, id);

export const getResumes = () =>
  getItems(STORES.resumes);

export const saveResumes = (items) =>
  saveItems(STORES.resumes, items);

export const addResume = (item) =>
  putItem(STORES.resumes, item);

export const updateResume = (item) =>
  putItem(STORES.resumes, item);

export const deleteResume = (id) =>
  deleteItem(STORES.resumes, id);

export const getInterviews = () =>
  getItems(STORES.interviews);

export const saveInterviews = (items) =>
  saveItems(STORES.interviews, items);

export const addInterview = (item) =>
  putItem(STORES.interviews, item);

export const updateInterview = (item) =>
  putItem(STORES.interviews, item);

export const deleteInterview = (id) =>
  deleteItem(STORES.interviews, id);

export const getProjects = () =>
  getItems(STORES.projects);

export const saveProjects = (items) =>
  saveItems(STORES.projects, items);

export const addProject = (item) =>
  putItem(STORES.projects, item);

export const updateProject = (item) =>
  putItem(STORES.projects, item);

export const deleteProject = (id) =>
  deleteItem(STORES.projects, id);

export const getIncome = () =>
  getItems(STORES.income);

export const saveIncome = (items) =>
  saveItems(STORES.income, items);

export const addIncome = (item) =>
  putItem(STORES.income, item);

export const updateIncome = (item) =>
  putItem(STORES.income, item);

export const deleteIncome = (id) =>
  deleteItem(STORES.income, id);

export const getExpenses = () =>
  getItems(STORES.expenses);

export const saveExpenses = (items) =>
  saveItems(STORES.expenses, items);

export const addExpense = (item) =>
  putItem(STORES.expenses, item);

export const updateExpense = (item) =>
  putItem(STORES.expenses, item);

export const deleteExpense = (id) =>
  deleteItem(STORES.expenses, id);

export const getBudget = () =>
  getItems(STORES.budget);

export const saveBudget = (items) =>
  saveItems(STORES.budget, items);

export const addBudget = (item) =>
  putItem(STORES.budget, item);

export const updateBudget = (item) =>
  putItem(STORES.budget, item);

export const deleteBudget = (id) =>
  deleteItem(STORES.budget, id);

/* =========================================================
   SETTINGS
========================================================= */

export async function getSettings() {
  return getItem(STORES.settings, "settings");
}

export async function saveSettings(settings) {
  if (!settings) throw new Error("Settings data is required");
  return putItem(STORES.settings, {
    ...settings,
    id: "settings",
  });
}

export const updateSettings = saveSettings;

/* =========================================================
   PROFILE
========================================================= */

export async function getProfile() {
  return getItem(STORES.profile, "profile");
}

export async function saveProfile(profile) {
  if (!profile) throw new Error("Profile data is required");

  const profileData = {
    ...profile,
    id: "profile",

    customShortcuts: Array.isArray(
      profile.customShortcuts
    )
      ? profile.customShortcuts
          .filter(
            (shortcut) =>
              shortcut?.name?.trim() &&
              shortcut?.url?.trim()
          )
          .slice(0, 4)
      : [],
  };

  return putItem(
    STORES.profile,
    profileData
  );
}

/* =========================================================
   DATE HELPERS
========================================================= */

function getLocalDateString(
  date = new Date()
) {
  const year =
    date.getFullYear();

  const month =
    String(
      date.getMonth() + 1
    ).padStart(2, "0");

  const day =
    String(
      date.getDate()
    ).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function normalizeDate(value) {
  if (!value) {
    return null;
  }

  if (
    value instanceof Date &&
    !Number.isNaN(
      value.getTime()
    )
  ) {
    return getLocalDateString(
      value
    );
  }

  if (
    typeof value !== "string"
  ) {
    return null;
  }

  if (
    /^\d{4}-\d{2}-\d{2}$/.test(
      value
    )
  ) {
    return value;
  }

  const parsed =
    new Date(value);

  if (
    Number.isNaN(
      parsed.getTime()
    )
  ) {
    return null;
  }

  return getLocalDateString(
    parsed
  );
}

function itemMatchesDate(
  item,
  targetDate
) {
  if (!item || !targetDate) {
    return false;
  }

  const fields = [
    "date",
    "createdAt",
    "completedAt",
    "updatedAt",
    "targetDate",
    "assessmentDate",
    "scheduledDate",
    "startDate",
    "endDate",
  ];

  return fields.some(
    (field) => {
      return (
        normalizeDate(
          item[field]
        ) === targetDate
      );
    }
  );
}


/* =========================================================
   STUDY SESSION HELPERS
========================================================= */

function getStudySessionMinutes(
  session
) {
  if (!session) {
    return 0;
  }

  const directDuration =
    safeNumber(
      session.duration ??
        session.durationMinutes ??
        session.minutes
    );

  if (
    directDuration > 0
  ) {
    return directDuration;
  }

  if (
    session.startTime &&
    session.endTime
  ) {
    const startParts =
      String(
        session.startTime
      )
        .split(":")
        .map(Number);

    const endParts =
      String(
        session.endTime
      )
        .split(":")
        .map(Number);

    if (
      startParts.length >= 2 &&
      endParts.length >= 2 &&
      Number.isFinite(
        startParts[0]
      ) &&
      Number.isFinite(
        startParts[1]
      ) &&
      Number.isFinite(
        endParts[0]
      ) &&
      Number.isFinite(
        endParts[1]
      )
    ) {
      const start =
        startParts[0] * 60 +
        startParts[1];

      const end =
        endParts[0] * 60 +
        endParts[1];

      let difference =
        end - start;

      if (
        difference < 0
      ) {
        difference +=
          24 * 60;
      }

      return Math.max(
        0,
        difference
      );
    }
  }

  return 0;
}

function getStudySessionsForDate(
  studySessions,
  targetDate
) {
  return studySessions.filter(
    (session) =>
      itemMatchesDate(
        session,
        targetDate
      )
  );
}

/* =========================================================
   DAILY REPORTS
========================================================= */

export async function getDailyReports() {
  const reports =
    await getItems(
      STORES.dailyReports
    );

  return reports.sort(
    (a, b) =>
      String(
        b.date
      ).localeCompare(
        String(a.date)
      )
  );
}

export async function getDailyReport(
  date
) {
  const dateString =
    normalizeDate(date);

  if (!dateString) {
    return null;
  }

  return getItem(
    STORES.dailyReports,
    dateString
  );
}

export async function deleteDailyReport(
  date
) {
  const dateString =
    normalizeDate(date);

  if (!dateString) {
    return false;
  }

  return deleteItem(
    STORES.dailyReports,
    dateString
  );
}

/* =========================================================
   SAVE DAILY REPORT
========================================================= */

export async function saveDailyReport(
  report,
  { trim = true } = {}
) {
  if (
    !report ||
    !report.date
  ) {
    throw new Error(
      "Daily report date is required"
    );
  }

  const date =
    normalizeDate(
      report.date
    );

  if (!date) {
    throw new Error(
      "Invalid daily report date"
    );
  }

  const reportData = {
    ...report,
    id: date,
    date,
  };

  await putItem(
    STORES.dailyReports,
    reportData
  );

  if (!trim) {
    return reportData;
  }

  const reports =
    await getDailyReports();

  if (
    reports.length > 50
  ) {
    const oldReports =
      reports.slice(50);

    for (
      const oldReport of oldReports
    ) {
      await deleteItem(
        STORES.dailyReports,
        oldReport.id
      );
    }
  }

  return reportData;
}
/* =========================================================
   DAILY REPORT BUILDER
========================================================= */

export async function createDailyReportForDate(
  targetDate,
  prefetched = null,
  options = {}
) {
  const date =
    normalizeDate(
      targetDate
    );

  if (!date) {
    throw new Error(
      "Invalid date"
    );
  }

  const [
    topics,
    goals,
    diet,
    water,
    screenTime,
    activities,
    assessments,
    streak,
    studySessions,
  ] = prefetched
    ? [
        prefetched.topics,
        prefetched.goals,
        prefetched.diet,
        prefetched.water,
        prefetched.screenTime,
        prefetched.activities,
        prefetched.assessments,
        prefetched.streak,
        prefetched.studySessions,
      ]
    : await Promise.all([
        getTopics(),
        getGoals(),
        getDiet(),
        getWater(),
        getScreenTime(),
        getActivities(),
        getAssessments(),
        getStreak(),
        getStudySessions(),
      ]);

  /* -------------------------
     LEARNING
  ------------------------- */

  const dailyTopics =
    topics.filter(
      (item) =>
        itemMatchesDate(
          item,
          date
        )
    );

  const learningCompleted =
    dailyTopics.filter(
      (item) =>
        item.completed === true ||
        item.status ===
          "completed" ||
        item.isCompleted === true
    ).length;

  const learningTime =
    dailyTopics.reduce(
      (total, item) =>
        total +
        safeNumber(
          item.timeSpent ??
            item.studyTime ??
            item.minutes ??
            item.duration
        ),
      0
    );

  /* -------------------------
     STUDY SESSIONS
  ------------------------- */

  const dailyStudySessions =
    getStudySessionsForDate(
      studySessions,
      date
    );

  const studySessionMinutes =
    dailyStudySessions.reduce(
      (total, session) =>
        total +
        getStudySessionMinutes(
          session
        ),
      0
    );

  /* -------------------------
     GOALS
  ------------------------- */

  const goalsCompleted =
    goals.filter(
      (goal) =>
        goal.status ===
          "completed" ||
        goal.completed === true ||
        goal.isCompleted === true
    ).length;

  const goalProgressValues =
    goals
      .map((goal) =>
        safeNumber(
          goal.progress ??
            goal.progressPercentage ??
            goal.percentage
        )
      )
      .filter(
        (value) =>
          value >= 0
      );

  const averageGoalProgress =
    goalProgressValues.length >
    0
      ? Math.round(
          goalProgressValues.reduce(
            (sum, value) =>
              sum + value,
            0
          ) /
            goalProgressValues.length
        )
      : 0;

  /* -------------------------
     DIET
  ------------------------- */

  const dailyDiet =
    diet.filter(
      (item) =>
        itemMatchesDate(
          item,
          date
        )
    );

  const healthyDiet =
    dailyDiet.filter(
      (item) =>
        item.healthy === true ||
        item.isHealthy === true ||
        item.type === "healthy"
    ).length;

  /* -------------------------
     WATER
  ------------------------- */

  const dailyWater =
    water.filter(
      (item) =>
        itemMatchesDate(
          item,
          date
        )
    );

  const dailyWaterRecord =
    dailyWater.find(
      (item) =>
        item?.consumed !==
          undefined ||
        item?.consumedMl !==
          undefined
    );

  const waterConsumed =
    dailyWaterRecord
      ? Math.max(
          0,
          safeNumber(
            dailyWaterRecord.consumed ??
              dailyWaterRecord.consumedMl
          )
        )
      : dailyWater.reduce(
          (total, item) =>
            total +
            safeNumber(
              item.amountMl ??
                item.amount ??
                item.water ??
                item.quantity ??
                item.ml
            ),
          0
        );

  /* -------------------------
     SCREEN TIME
  ------------------------- */

  const dailyScreenTime =
    screenTime.filter(
      (item) =>
        itemMatchesDate(
          item,
          date
        )
    );

  const totalScreenMinutes =
    dailyScreenTime.reduce(
      (total, item) =>
        total +
        safeNumber(
          item.minutes ??
            item.duration ??
            item.time
        ),
      0
    );

  const codingMinutes =
    dailyScreenTime
      .filter((item) => {
        const category =
          String(
            item.category ??
              item.type ??
              item.name ??
              ""
          ).toLowerCase();

        return category.includes(
          "coding"
        );
      })
      .reduce(
        (total, item) =>
          total +
          safeNumber(
            item.minutes ??
              item.duration ??
              item.time
          ),
        0
      );

  /* -------------------------
     ACTIVITIES
  ------------------------- */

  const dailyActivities =
    activities.filter(
      (item) =>
        itemMatchesDate(
          item,
          date
        )
    );

  const activityMinutes =
    dailyActivities.reduce(
      (total, item) =>
        total +
        safeNumber(
          item.duration ??
            item.minutes ??
            item.time
        ),
      0
    );

  /* -------------------------
     ASSESSMENTS
  ------------------------- */

  const dailyAssessments =
    assessments.filter(
      (item) =>
        itemMatchesDate(
          item,
          date
        )
    );

  const assessmentsCompleted =
    dailyAssessments.filter(
      (item) =>
        item.status ===
          "completed" ||
        item.completed === true ||
        item.isCompleted === true
    ).length;

  const assessmentsMissed =
    dailyAssessments.filter(
      (item) =>
        item.status === "missed" ||
        item.missed === true
    ).length;

  /* =========================================================
     PRODUCTIVITY SCORE
  ========================================================= */

  const waterTarget =
    Math.max(
      ...dailyWater.map(
        (item) =>
          safeNumber(
            item?.target ??
              item?.targetMl ??
              item?.dailyTargetMl
          )
      ),
      0
    );

  const waterPercentage =
    waterTarget > 0
      ? Math.min(
          100,
          Math.round(
            (waterConsumed /
              waterTarget) *
              100
          )
        )
      : 0;

  const learningScore =
    learningCompleted > 0
      ? 25
      : 0;

  const goalScore =
    Math.round(
      averageGoalProgress *
        0.20
    );

  const taskScore = 0;

  const waterScore =
    Math.round(
      waterPercentage *
        0.15
    );

  const activityScore =
    activityMinutes > 0
      ? 10
      : 0;

  const studyScore =
    studySessionMinutes > 0
      ? 10
      : 0;

  const productivityScore =
    Math.min(
      100,
      Math.max(
        0,
        learningScore +
          goalScore +
          taskScore +
          waterScore +
          activityScore +
          studyScore
      )
    );

  /* -------------------------
     STREAK
  ------------------------- */

  const streakData =
    Array.isArray(streak)
      ? streak[0] || {}
      : streak || {};

  const currentStreak =
    safeNumber(
      streakData.currentStreak ??
        streakData.current ??
        streakData.streak
    );

  const bestStreak =
    safeNumber(
      streakData.bestStreak ??
        streakData.best
    );

  /* =========================================================
     FINAL REPORT
  ========================================================= */

  const report = {
    id: date,

    date,

    createdAt:
      new Date().toISOString(),

    productivityScore,

    learning: {
      total:
        dailyTopics.length,

      completed:
        learningCompleted,

      studyMinutes:
        learningTime,
    },

    studySessions: {
      count:
        dailyStudySessions.length,

      minutes:
        studySessionMinutes,
    },

    goals: {
      total:
        goals.length,

      completed:
        goalsCompleted,

      averageProgress:
        averageGoalProgress,
    },

    diet: {
      total:
        dailyDiet.length,

      healthy:
        healthyDiet,

      other:
        Math.max(
          0,
          dailyDiet.length -
            healthyDiet
        ),
    },

    water: {
      consumedMl:
        waterConsumed,
    },

    screenTime: {
      totalMinutes:
        totalScreenMinutes,

      codingMinutes:
        codingMinutes,
    },

    activities: {
      count:
        dailyActivities.length,

      durationMinutes:
        activityMinutes,
    },

    assessments: {
      total:
        dailyAssessments.length,

      completed:
        assessmentsCompleted,

      missed:
        assessmentsMissed,
    },

    streak: {
      current:
        currentStreak,

      best:
        bestStreak,
    },

    summary: {
      totalTrackedItems:
        dailyTopics.length +
        dailyDiet.length +
        dailyActivities.length +
        dailyAssessments.length +
        dailyStudySessions.length,

      totalCompleted:
        learningCompleted +
        assessmentsCompleted,

      studyMinutes:
        studySessionMinutes,

      studySessionMinutes:
        studySessionMinutes,

      screenMinutes:
        totalScreenMinutes,

      waterConsumed:
        waterConsumed,

      activityMinutes:
        activityMinutes,

      learningCompleted:
        learningCompleted,

      productivityScore:
        productivityScore,
    },
  };

  // Nothing changed since the last save: skip the write.
  const existing = options.existing;
  if (existing && sameReport(report, existing)) {
    return existing;
  }

  return saveDailyReport(
    report,
    { trim: options.trim !== false }
  );
}

function sameReport(a, b) {
  const { createdAt: _a, ...restA } = a || {};
  const { createdAt: _b, ...restB } = b || {};
  return sameValue(restA, restB);
}
/* =========================================================
   DAILY HISTORY
========================================================= */

/*
  IMPORTANT:

  Every historical date containing data
  is rebuilt.

  We DO NOT trust an old productivityScore.

  The report is recalculated from the
  actual data.
*/

let historyRun = null;
let historyRunAt = 0;
const HISTORY_MIN_GAP_MS = 10 * 60 * 1000;
const HISTORY_KEEP = 50;

// Rebuilding history is heavy. Share one run between callers (App start and
// Reports) and do not repeat it more than once every 10 minutes.
export function ensureDailyReportHistory({ force = false } = {}) {
  if (historyRun) return historyRun;
  if (!force && historyRunAt && Date.now() - historyRunAt < HISTORY_MIN_GAP_MS) {
    return Promise.resolve(null);
  }
  historyRun = rebuildDailyReportHistory()
    .finally(() => {
      historyRunAt = Date.now();
      historyRun = null;
    });
  return historyRun;
}

async function rebuildDailyReportHistory() {
  const today =
    getLocalDateString();

  // Download everything once and reuse it for every date.
  const [
    topics,
    goals,
    diet,
    water,
    screenTime,
    activities,
    assessments,
    studySessions,
    streak,
    savedReports,
  ] = await Promise.all([
    getTopics(),
    getGoals(),
    getDiet(),
    getWater(),
    getScreenTime(),
    getActivities(),
    getAssessments(),
    getStudySessions(),
    getStreak(),
    getDailyReports(),
  ]);

  const prefetched = {
    topics,
    goals,
    diet,
    water,
    screenTime,
    activities,
    assessments,
    streak,
    studySessions,
  };

  const savedByDate = new Map(
    savedReports.map((report) => [report.date, report])
  );

  const allItems = [
    ...topics,
    ...goals,
    ...diet,
    ...water,
    ...screenTime,
    ...activities,
    ...assessments,
    ...studySessions,
  ];

  const datesWithData =
    new Set();

  allItems.forEach((item) => {
    const fields = [
      "date",
      "createdAt",
      "completedAt",
      "updatedAt",
      "targetDate",
      "assessmentDate",
      "scheduledDate",
      "startDate",
      "endDate",
    ];

    fields.forEach((field) => {
      const date =
        normalizeDate(
          item?.[field]
        );

      if (
        date &&
        date <= today
      ) {
        datesWithData.add(
          date
        );
      }
    });
  });

  /*
    Only the newest 50 reports are kept, so rebuild just the newest
    50 dates (with data, or with a saved report). Older ones would be
    deleted straight after.
  */

  savedReports.forEach((report) => {
    if (report?.date && report.date <= today) {
      datesWithData.add(report.date);
    }
  });

  const datesToUpdate =
    [...datesWithData].sort().slice(-HISTORY_KEEP);

  for (
    const date of datesToUpdate
  ) {
    await createDailyReportForDate(
      date,
      prefetched,
      { existing: savedByDate.get(date), trim: false }
    );
  }

  /*
    Keep newest 50 reports.
  */

  const reports =
    await getDailyReports();

  if (
    reports.length > HISTORY_KEEP
  ) {
    await Promise.all(
      reports
        .slice(HISTORY_KEEP)
        .map((report) => deleteItem(STORES.dailyReports, report.id))
    );
  }

  return getDailyReports();
}

/* =========================================================
   BACKUP / RESTORE
========================================================= */

export async function exportAllData() {
  const [
    topics,
    goals,
    diet,
    water,
    screenTime,
    activities,
    assessments,
    streak,
    profile,
    dailyReports,

    // PHASE 1
    quickNotes,
    dailyTargets,
    reminders,
    todoList,
    studySessions,

    jobPreparation,
    applications,
    savedJobs,
    resumes,
    interviews,
    projects,
    income,
    expenses,
    budget,
    settings,
  ] = await Promise.all([
    getTopics(),
    getGoals(),
    getDiet(),
    getWater(),
    getScreenTime(),
    getActivities(),
    getAssessments(),
    getStreak(),
    getProfile(),
    getDailyReports(),

    getQuickNotes(),
    getDailyTargets(),
    getReminders(),
    getTodoList(),
    getStudySessions(),

    getJobPreparation(),
    getApplications(),
    getSavedJobs(),
    getResumes(),
    getInterviews(),
    getProjects(),
    getIncome(),
    getExpenses(),
    getBudget(),
    getSettings(),
  ]);

  return {
    version:
      1,

    exportedAt:
      new Date().toISOString(),

    topics,
    goals,
    diet,
    water,
    screenTime,
    activities,
    assessments,
    streak,

    profile,

    dailyReports,

    // PHASE 1
    quickNotes,
    dailyTargets,
    reminders,
    todoList,
    studySessions,

    jobPreparation,
    applications,
    savedJobs,
    resumes,
    interviews,
    projects,
    income,
    expenses,
    budget,
    settings,
  };
}

/* =========================================================
   BACKUP VALIDATION
========================================================= */

export function validateBackup(data) {
  if (
    !data ||
    typeof data !== "object"
  ) {
    return false;
  }

  const arrayStores = [
    "topics",
    "goals",
    "diet",
    "water",
    "screenTime",
    "activities",
    "assessments",
    "streak",
    "dailyReports",

    // PHASE 1
    "quickNotes",
    "dailyTargets",
    "reminders",
    "todoList",
    "studySessions",

    "jobPreparation",
    "applications",
    "savedJobs",
    "resumes",
    "interviews",
    "projects",
    "income",
    "expenses",
    "budget",
  ];

  for (
    const key of arrayStores
  ) {
    if (
      data[key] !== undefined &&
      !Array.isArray(
        data[key]
      )
    ) {
      return false;
    }
  }

  if (
    data.profile !== undefined &&
    data.profile !== null &&
    typeof data.profile !== "object"
  ) {
    return false;
  }

  if (
    data.settings !== undefined &&
    data.settings !== null &&
    typeof data.settings !== "object"
  ) {
    return false;
  }

  return true;
}

/* =========================================================
   IMPORT ALL DATA
========================================================= */

export async function importAllData(data) {
  if (
    !validateBackup(data)
  ) {
    throw new Error(
      "Invalid backup data"
    );
  }

  const arrayStores = [
    "topics",
    "goals",
    "diet",
    "water",
    "screenTime",
    "activities",
    "assessments",
    "streak",
    "dailyReports",

    // PHASE 1
    "quickNotes",
    "dailyTargets",
    "reminders",
    "todoList",
    "studySessions",

    "jobPreparation",
    "applications",
    "savedJobs",
    "resumes",
    "interviews",
    "projects",
    "income",
    "expenses",
    "budget",
  ];

  for (
    const key of arrayStores
  ) {
    if (
      Array.isArray(
        data[key]
      )
    ) {
      await clearStore(
        STORES[key]
      );

      if (key === "studySessions") {
        // Restore Study Sessions one document at a time.
        // Do not use collection-wide saveItems() for normal Study Session
        // persistence because it can recreate/delete sessions from stale arrays.
        for (const session of data[key]) {
          await putItem(
            STORES.studySessions,
            session
          );
        }
      } else {
        await saveItems(
          STORES[key],
          data[key]
        );
      }
    }
  }

  if (data.profile) {
    await clearStore(
      STORES.profile
    );

    await saveProfile({
      ...data.profile,

      id: "profile",
    });
  }

  if (data.settings) {
    await clearStore(
      STORES.settings
    );

    await saveSettings({
      ...data.settings,
      id: "settings",
    });
  }

  return true;
}

/* =========================================================
   EXPORTS
========================================================= */

export {
  STORES
};