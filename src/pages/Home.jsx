import { CHART, CHART_TOOLTIP } from "../utils/chartTheme";
import HomeCustomize, { useHiddenHomeCards } from "../components/home/HomeCustomize";
import {
  useEffect,
  useMemo,
  useState,
} from "react";

import { Link } from "react-router-dom";

import useCreativeData from "../hooks/useCreativeData";

import TodayPlanner from "../components/planner/TodayPlanner";
import FocusMode from "../components/planner/FocusMode";
import CalendarView from "../components/calendar/CalendarView";

import {
  BookOpen,
  CalendarDays,
  Clock3,
  Flame,
  Target,
  Droplets,
  CheckSquare,
  ClipboardCheck,
  Activity as ActivityIcon,
  BarChart3,
  Lightbulb,
  AlertCircle,
  CheckCircle2,
  Search,
} from "lucide-react";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";

import {
  getItemsFromFirestore,
  saveItemToFirestore,
  subscribeToFirestoreCollection,
} from "../firebase/firestore";

import {
  calculatePercentage,
  calculateWaterPercentage,
  calculateDaysRemaining,
  formatDaysRemaining,
  formatMinutes,
  formatLitres,
  getTodayLocalDateKey,
  getLastNLocalDateKeys,
  getWeekdayLabel,
  sumBy,
} from "../utils/calculations";

const TOPICS_COLLECTION = "topics";
const GOALS_COLLECTION = "goals";
const WATER_COLLECTION = "water";
const ACTIVITIES_COLLECTION = "activities";
const ASSESSMENTS_COLLECTION = "assessments";
const PROFILE_COLLECTION = "profile";
const STUDY_SESSIONS_COLLECTION = "studySessions";
const STREAK_COLLECTION = "streak";
const TODO_COLLECTION = "todoList";
const JOB_PREPARATION_COLLECTION = "jobPreparation";
const APPLICATIONS_COLLECTION = "applications";
const SAVED_JOBS_COLLECTION = "savedJobs";
const INTERVIEWS_COLLECTION = "interviews";
const REMINDERS_COLLECTION = "reminders";

function LiveClock() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <span>
      {now.toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })}
    </span>
  );
}

function Home() {
  const [hiddenCards, setHiddenCards] = useHiddenHomeCards();
  const show = (key) => !hiddenCards.includes(key);
  const {
    events: creativeEvents,
    error: creativeError,
    loading: creativeLoading,
  } = useCreativeData();

  const [currentTime, setCurrentTime] = useState(
    () => new Date()
  );

  const [loading, setLoading] = useState(true);

  const [topics, setTopics] = useState([]);
  const [goals, setGoals] = useState([]);
  const [water, setWater] = useState([]);
  const [studySessions, setStudySessions] = useState([]);
  const [activities, setActivities] = useState([]);
  const [assessments, setAssessments] = useState([]);
  const [profile, setProfile] = useState(null);
  const [reminders, setReminders] = useState([]);
  const [centralTasks, setCentralTasks] = useState([]);
  const [globalSearch, setGlobalSearch] = useState("");

  /* =====================================================
     CLOCK
  ===================================================== */

  // The page only needs the minute (date, greeting). The ticking
  // seconds live in <LiveClock />, so the whole page does not redraw
  // every second.
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 60 * 1000);

    return () => clearInterval(timer);
  }, []);

  /* =====================================================
     LOAD DASHBOARD DATA
  ===================================================== */

  useEffect(() => {
    let active = true;

    async function loadAll() {
      try {
        const [
          topicsData,
          goalsData,
          waterData,
          studySessionsData,
          activitiesData,
          assessmentsData,
          profileData,
        ] = await Promise.all([
          getItemsFromFirestore(TOPICS_COLLECTION),
          getItemsFromFirestore(GOALS_COLLECTION),
          getItemsFromFirestore(WATER_COLLECTION),
          getItemsFromFirestore(STUDY_SESSIONS_COLLECTION),
          getItemsFromFirestore(ACTIVITIES_COLLECTION),
          getItemsFromFirestore(ASSESSMENTS_COLLECTION),
          getItemsFromFirestore(PROFILE_COLLECTION),
        ]);

        if (!active) {
          return;
        }

        setTopics(
          Array.isArray(topicsData) ? topicsData : []
        );

        setGoals(
          Array.isArray(goalsData) ? goalsData : []
        );

        setWater(
          Array.isArray(waterData) ? waterData : []
        );

        setStudySessions(
          Array.isArray(studySessionsData)
            ? studySessionsData
            : []
        );

        setActivities(
          Array.isArray(activitiesData)
            ? activitiesData
            : []
        );

        setAssessments(
          Array.isArray(assessmentsData)
            ? assessmentsData
            : []
        );

        setProfile(
          Array.isArray(profileData)
            ? profileData[0] || null
            : profileData || null
        );
      } catch (error) {
        console.error(
          "Failed to load dashboard data:",
          error
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadAll();

    const subscriptions = [
      [TOPICS_COLLECTION, setTopics],
      [GOALS_COLLECTION, setGoals],
      [WATER_COLLECTION, setWater],
      [STUDY_SESSIONS_COLLECTION, setStudySessions],
      [ACTIVITIES_COLLECTION, setActivities],
      [ASSESSMENTS_COLLECTION, setAssessments],
    ];

    const unsubscribers = subscriptions.map(
      ([collectionName, setter]) =>
        subscribeToFirestoreCollection(
          collectionName,
          (items) => {
            if (active) {
              setter(Array.isArray(items) ? items : []);
            }
          },
          (error) => {
            console.error(
              `Home real-time sync error (${collectionName}):`,
              error
            );
          }
        )
    );

    return () => {
      active = false;

      unsubscribers.forEach((unsubscribe) => {
        if (typeof unsubscribe === "function") {
          unsubscribe();
        }
      });
    };
  }, []);

  /* =====================================================
     LOAD REMINDERS
  ===================================================== */

  useEffect(() => {
    let active = true;

    async function loadReminders() {
      try {
        const items = await getItemsFromFirestore(
          REMINDERS_COLLECTION
        );

        if (active) {
          setReminders(
            Array.isArray(items) ? items : []
          );
        }
      } catch (error) {
        console.error(
          "Failed to load reminders for Daily Planner:",
          error
        );

        if (active) {
          setReminders([]);
        }
      }
    }

    loadReminders();

    const refresh = () => loadReminders();

    window.addEventListener(
      "taskbarRemindersUpdated",
      refresh
    );

    window.addEventListener("storage", refresh);

    return () => {
      active = false;

      window.removeEventListener(
        "taskbarRemindersUpdated",
        refresh
      );

      window.removeEventListener("storage", refresh);
    };
  }, []);

  /* =====================================================
     DATE, TIME, AND GREETING
  ===================================================== */

  const today = getTodayLocalDateKey();

  const date = currentTime.toLocaleDateString(
    "en-IN",
    {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }
  );

  const greeting = useMemo(() => {
    const hour = currentTime.getHours();

    if (hour < 12) {
      return "Good morning";
    }

    if (hour < 17) {
      return "Good afternoon";
    }

    return "Good evening";
  }, [currentTime]);

  /* =====================================================
     LEARNING SUMMARY
  ===================================================== */

  const learningStats = useMemo(() => {
    const activeTopics = topics.filter(
      (topic) => topic.status !== "future"
    );

    const completed = activeTopics.filter(
      (topic) => topic.status === "completed"
    ).length;

    const inProgress = activeTopics.filter(
      (topic) => topic.status === "in-progress"
    ).length;

    const remaining = activeTopics.filter(
      (topic) => topic.status === "remaining"
    ).length;

    const future = topics.filter(
      (topic) => topic.status === "future"
    ).length;

    return {
      total: activeTopics.length,
      completed,
      inProgress,
      remaining,
      future,
      progress: calculatePercentage(
        completed,
        activeTopics.length
      ),
    };
  }, [topics]);

  /* =====================================================
     ACTIVITY STREAK
  ===================================================== */

  const streak = useMemo(() => {
    const dateSet = new Set();

    function addDate(value) {
      if (!value) {
        return;
      }

      const raw = String(value);
      const match = raw.match(/^(\d{4}-\d{2}-\d{2})/);

      if (match) {
        dateSet.add(match[1]);
        return;
      }

      const parsed = new Date(value);

      if (!Number.isNaN(parsed.getTime())) {
        const year = parsed.getFullYear();

        const month = String(
          parsed.getMonth() + 1
        ).padStart(2, "0");

        const day = String(
          parsed.getDate()
        ).padStart(2, "0");

        dateSet.add(`${year}-${month}-${day}`);
      }
    }

    topics.forEach((topic) => {
      if (topic.status === "completed") {
        addDate(topic.completedAt || topic.date);
      }
    });

    water.forEach((record) => {
      if (
        record &&
        (
          record.consumed !== undefined ||
          record.consumedMl !== undefined ||
          record.amountMl !== undefined ||
          record.amount !== undefined ||
          record.water !== undefined ||
          record.quantity !== undefined ||
          record.ml !== undefined
        )
      ) {
        addDate(record.date || record.id);
      }
    });

    activities.forEach((activity) => {
      addDate(
        activity.date ||
        activity.createdAt ||
        activity.completedAt
      );
    });

    assessments.forEach((assessment) => {
      if (
        assessment.status === "completed" ||
        assessment.status === "complete"
      ) {
        addDate(
          assessment.completedAt ||
          assessment.completedDate ||
          assessment.date
        );
      }
    });

    studySessions.forEach((session) => {
      const minutes = Number(
        session.duration ??
        session.minutes ??
        session.time ??
        0
      );

      if (minutes > 0) {
        addDate(session.date || session.createdAt);
      }
    });

    const dates = Array.from(dateSet).sort();

    if (dates.length === 0) {
      return {
        current: 0,
        best: 0,
      };
    }

    function toDate(key) {
      const [year, month, day] = key
        .split("-")
        .map(Number);

      return new Date(year, month - 1, day);
    }

    function getDateKey(value) {
      return (
        `${value.getFullYear()}-` +
        `${String(value.getMonth() + 1).padStart(2, "0")}-` +
        String(value.getDate()).padStart(2, "0")
      );
    }

    function dayDiff(a, b) {
      return Math.round(
        (
          toDate(b).getTime() -
          toDate(a).getTime()
        ) / 86400000
      );
    }

    let best = 1;
    let run = 1;

    for (let index = 1; index < dates.length; index += 1) {
      if (
        dayDiff(
          dates[index - 1],
          dates[index]
        ) === 1
      ) {
        run += 1;
        best = Math.max(best, run);
      } else {
        run = 1;
      }
    }

    let current = 0;

    const yesterdayDate = toDate(today);

    yesterdayDate.setDate(
      yesterdayDate.getDate() - 1
    );

    const yesterdayKey = getDateKey(yesterdayDate);

    if (dateSet.has(today)) {
      const cursor = toDate(today);

      while (dateSet.has(getDateKey(cursor))) {
        current += 1;
        cursor.setDate(cursor.getDate() - 1);
      }
    } else if (dateSet.has(yesterdayKey)) {
      const cursor = toDate(yesterdayKey);

      while (dateSet.has(getDateKey(cursor))) {
        current += 1;
        cursor.setDate(cursor.getDate() - 1);
      }
    }

    return {
      current,
      best: Math.max(best, current),
    };
  }, [
    topics,
    water,
    activities,
    assessments,
    studySessions,
    today,
  ]);

  useEffect(() => {
    if (loading) {
      return;
    }

    saveItemToFirestore(
      STREAK_COLLECTION,
      "streak",
      {
        id: "streak",
        current: streak.current,
        best: streak.best,
      }
    ).catch((error) => {
      console.error(
        "Failed to persist streak:",
        error
      );
    });
  }, [streak, loading]);

  /* =====================================================
     STUDY TIME TODAY
  ===================================================== */

  const studyMinutesToday = useMemo(() => {
    return studySessions
      .filter(
        (session) => session?.date === today
      )
      .reduce((total, session) => {
        const minutes = Number(
          session?.duration ??
          session?.minutes ??
          session?.time ??
          0
        );

        return (
          total +
          (
            Number.isFinite(minutes)
              ? Math.max(0, minutes)
              : 0
          )
        );
      }, 0);
  }, [studySessions, today]);

  /* =====================================================
     WATER SUMMARY
  ===================================================== */

  const todayWaterRecord = useMemo(() => {
    return water.find(
      (record) =>
        record &&
        (
          record.id === today ||
          record.date === today
        ) &&
        (
          record.consumed !== undefined ||
          record.consumedMl !== undefined
        )
    );
  }, [water, today]);

  const waterTarget = useMemo(() => {
    if (
      todayWaterRecord &&
      Number(todayWaterRecord.target) > 0
    ) {
      return Number(todayWaterRecord.target);
    }

    return 2500;
  }, [todayWaterRecord]);

  const consumedToday = useMemo(() => {
    if (todayWaterRecord) {
      const consumed = Number(
        todayWaterRecord.consumed ??
        todayWaterRecord.consumedMl
      );

      return Number.isFinite(consumed)
        ? Math.max(0, consumed)
        : 0;
    }

    return water
      .filter((record) => record?.date === today)
      .reduce((total, record) => {
        const amount = Number(
          record?.amountMl ??
          record?.amount ??
          record?.water ??
          record?.quantity ??
          record?.ml ??
          0
        );

        return (
          total +
          (
            Number.isFinite(amount)
              ? amount
              : 0
          )
        );
      }, 0);
  }, [water, today, todayWaterRecord]);

  const waterPercent = calculateWaterPercentage(
    Math.max(0, consumedToday),
    waterTarget
  );

  /* =====================================================
     CURRENT GOAL
  ===================================================== */

  const currentGoal = useMemo(() => {
    return goals
      .filter((goal) => goal.status !== "completed")
      .sort(
        (a, b) =>
          calculateDaysRemaining(a.targetDate) -
          calculateDaysRemaining(b.targetDate)
      )[0];
  }, [goals]);

  /* =====================================================
     ASSESSMENTS AND ACTIVITIES
  ===================================================== */

  const upcomingAssessments = useMemo(() => {
    return assessments
      .filter(
        (assessment) => assessment.status === "upcoming"
      )
      .sort((a, b) =>
        (a.date || "").localeCompare(b.date || "")
      )
      .slice(0, 3);
  }, [assessments]);

  const todaysActivities = useMemo(() => {
    return activities.filter(
      (activity) => activity.date === today
    );
  }, [activities, today]);

  const activityMinutesToday = sumBy(
    todaysActivities,
    "duration"
  );

  /* =====================================================
     WEEKLY ANALYTICS
  ===================================================== */

  const weeklyChart = useMemo(() => {
    const keys = getLastNLocalDateKeys(7);

    return keys.map((key) => {
      const studyMinutes = studySessions
        .filter((session) => session?.date === key)
        .reduce((total, session) => {
          const minutes = Number(
            session?.duration ??
            session?.minutes ??
            session?.time ??
            0
          );

          return (
            total +
            (
              Number.isFinite(minutes)
                ? Math.max(0, minutes)
                : 0
            )
          );
        }, 0);

      const activityMinutes = sumBy(
        activities.filter(
          (activity) => activity.date === key
        ),
        "duration"
      );

      return {
        day: getWeekdayLabel(key),
        studyTimeHrs:
          Math.round((studyMinutes / 60) * 10) / 10,
        activityHrs:
          Math.round((activityMinutes / 60) * 10) / 10,
      };
    });
  }, [studySessions, activities, today]);

  /* =====================================================
     CENTRAL TASKS
  ===================================================== */

  useEffect(() => {
    let active = true;

    async function loadCentralTasksForHome() {
      try {
        const [
          topicsData,
          goalsData,
          assessmentsData,
          todoData,
          jobPreparationData,
          applicationsData,
          savedJobsData,
          interviewsData,
        ] = await Promise.all([
          getItemsFromFirestore(TOPICS_COLLECTION),
          getItemsFromFirestore(GOALS_COLLECTION),
          getItemsFromFirestore(ASSESSMENTS_COLLECTION),
          getItemsFromFirestore(TODO_COLLECTION),
          getItemsFromFirestore(JOB_PREPARATION_COLLECTION),
          getItemsFromFirestore(APPLICATIONS_COLLECTION),
          getItemsFromFirestore(SAVED_JOBS_COLLECTION),
          getItemsFromFirestore(INTERVIEWS_COLLECTION),
        ]);

        const todayKey = getTodayLocalDateKey();
        const tasks = [];

        // Learning
        (
          Array.isArray(topicsData)
            ? topicsData
            : []
        ).forEach((topic) => {
          if (!topic?.plannedDate) {
            return;
          }

          tasks.push({
            id: `learning-${topic.id}`,
            title: topic.name || "Learning Topic",
            date: topic.plannedDate,
            completed: topic.status === "completed",
            source: "Learning",
          });
        });

        // Goals
        (
          Array.isArray(goalsData)
            ? goalsData
            : []
        ).forEach((goal) => {
          if (!goal?.targetDate) {
            return;
          }

          tasks.push({
            id: `goal-${goal.id}`,
            title: goal.title || goal.name || "Goal",
            date: goal.targetDate,
            completed: goal.status === "completed",
            source: "Goals",
          });
        });

        // Assessments
        (
          Array.isArray(assessmentsData)
            ? assessmentsData
            : []
        ).forEach((assessment) => {
          if (!assessment?.date) {
            return;
          }

          tasks.push({
            id: `assessment-${assessment.id}`,
            title: `Assessment: ${
              assessment.title || "Assessment"
            }`,
            date: assessment.date,
            completed:
              assessment.status === "completed" ||
              assessment.status === "complete",
            source: "Assessments",
          });
        });

        // Personal To-Do
        (
          Array.isArray(todoData)
            ? todoData
            : []
        ).forEach((task) => {
          tasks.push({
            id: `todo-${task.id}`,
            title: task.title || task.task || "Task",
            date: task.date || task.dueDate || "",
            completed:
              task.completed === true ||
              task.status === "completed" ||
              task.status === "complete",
            source: "To-Do",
          });
        });

        // Job preparation
        const preparationTasks = (
          Array.isArray(jobPreparationData)
            ? jobPreparationData
            : []
        ).flatMap((item) =>
          Array.isArray(item?.tasks)
            ? item.tasks
            : [item]
        );

        preparationTasks.forEach((task) => {
          if (!task?.id || !task?.dueDate) {
            return;
          }

          tasks.push({
            id: `job-preparation-${task.id}`,
            title: task.title || "Job Preparation Task",
            date: task.dueDate,
            completed: task.completed === true,
            source: "Job Preparation",
          });
        });

        // Application follow-ups
        (
          Array.isArray(applicationsData)
            ? applicationsData
            : []
        ).forEach((application) => {
          if (!application?.followUpDate) {
            return;
          }

          const closed = [
            "Rejected",
            "Withdrawn",
            "Selected",
          ].includes(application.status);

          tasks.push({
            id: `application-follow-up-${application.id}`,
            title:
              `Follow up: ${application.role || "Job Application"}` +
              ` – ${application.company || "Company"}`,
            date: application.followUpDate,
            completed:
              closed ||
              application.followUpCompleted === true,
            source: "Applications",
          });
        });

        // Saved jobs scheduled for today
        (
          Array.isArray(savedJobsData)
            ? savedJobsData
            : []
        ).forEach((job) => {
          if (job?.actionDate !== todayKey) {
            return;
          }

          tasks.push({
            id: `saved-job-action-${job.id}`,
            title:
              `Apply: ${job.role || "Job"}` +
              ` – ${job.company || "Company"}`,
            date: job.actionDate,
            completed: job.actionCompleted === true,
            source: "Saved Jobs",
          });
        });

        // Interviews
        (
          Array.isArray(interviewsData)
            ? interviewsData
            : []
        ).forEach((interview) => {
          if (!interview?.date) {
            return;
          }

          const completedStatuses = [
            "Completed",
            "Passed",
            "Failed",
            "Cancelled",
          ];

          tasks.push({
            id: `interview-${interview.id}`,
            title:
              `Interview – ${interview.company || "Company"}` +
              ` – ${interview.role || "Job Role"}`,
            date: interview.date,
            completed: completedStatuses.includes(
              interview.status
            ),
            source: "Interviews",
          });
        });

        const uniqueTasks = Array.from(
          new Map(
            tasks.map((task) => [
              task.id,
              task,
            ])
          ).values()
        );

        if (active) {
          setCentralTasks(uniqueTasks);
        }
      } catch (error) {
        console.error(
          "Failed to load Smart Suggestions:",
          error
        );

        if (active) {
          setCentralTasks([]);
        }
      }
    }

    loadCentralTasksForHome();

    const refresh = () =>
      loadCentralTasksForHome();

    const events = [
      "taskbarTodoUpdated",
      "taskbarJobPreparationUpdated",
      "taskbarApplicationsUpdated",
      "taskbarSavedJobsUpdated",
      "taskbarInterviewsUpdated",
      "taskbarTopicsUpdated",
      "taskbarGoalsUpdated",
      "taskbarAssessmentsUpdated",
      "storage",
    ];

    events.forEach((eventName) => {
      window.addEventListener(eventName, refresh);
    });

    return () => {
      active = false;

      events.forEach((eventName) => {
        window.removeEventListener(eventName, refresh);
      });
    };
  }, [today]);

  /* =====================================================
     SMART SUGGESTIONS
  ===================================================== */

  const smartSuggestions = useMemo(() => {
    const overdue = centralTasks
      .filter(
        (task) =>
          task.date &&
          task.date < today &&
          !task.completed
      )
      .sort((a, b) =>
        a.date.localeCompare(b.date)
      );

    const todayPending = centralTasks.filter(
      (task) =>
        task.date === today &&
        !task.completed
    );

    const todayCompleted = centralTasks.filter(
      (task) =>
        task.date === today &&
        task.completed
    );

    const suggestions = [];

    if (overdue.length > 0) {
      suggestions.push({
        type: "overdue",
        icon: <AlertCircle size={19} />,
        title:
          `${overdue.length} overdue task` +
          `${overdue.length === 1 ? "" : "s"} need attention`,
        detail:
          overdue.length === 1
            ? overdue[0].title
            : overdue
                .slice(0, 3)
                .map((task) => task.title)
                .join(" • "),
      });
    }

    if (todayPending.length > 0) {
      suggestions.push({
        type: "today",
        icon: <CheckSquare size={19} />,
        title:
          `${todayPending.length} task` +
          `${todayPending.length === 1 ? "" : "s"} pending today`,
        detail: todayPending
          .slice(0, 5)
          .map((task) => task.title)
          .join(" • "),
      });
    }

    if (todayCompleted.length > 0) {
      suggestions.push({
        type: "completed",
        icon: <CheckCircle2 size={19} />,
        title:
          `${todayCompleted.length} task` +
          `${todayCompleted.length === 1 ? "" : "s"} completed today`,
        detail:
          "Completed tasks are counted automatically.",
      });
    }

    if (
      todayPending.length === 0 &&
      overdue.length === 0
    ) {
      suggestions.push({
        type: "clear",
        icon: <Lightbulb size={19} />,
        title:
          "No pending Central To-Do tasks right now",
        detail:
          "Your scheduled tasks are clear.",
      });
    }

    return {
      overdue,
      todayPending,
      todayCompleted,
      suggestions: suggestions.slice(0, 4),
    };
  }, [centralTasks, today]);

  /* =====================================================
     GLOBAL SEARCH
  ===================================================== */

  const globalSearchResults = useMemo(() => {
    const query = globalSearch.trim().toLowerCase();

    if (!query) {
      return [];
    }

    const sources = [
      ...topics.map((item) => ({
        id: `topic-${item.id}`,
        title: item.name || item.title || "Learning Topic",
        source: "Learning",
        details: item.status || "",
        path: "/learning",
      })),

      ...goals.map((item) => ({
        id: `goal-${item.id}`,
        title: item.title || item.name || "Goal",
        source: "Goals",
        details: item.status || "",
        path: "/goals",
      })),

      ...assessments.map((item) => ({
        id: `assessment-${item.id}`,
        title: item.title || "Assessment",
        source: "Assessments",
        details: item.date || "",
        path: "/assessments",
      })),

      ...reminders.map((item) => ({
        id: `reminder-${item.id}`,
        title:
          item.title ||
          item.name ||
          item.reminder ||
          "Reminder",
        source: "Reminders",
        details: item.date || item.time || "",
        path: "/reminders",
      })),

      ...centralTasks.map((item) => ({
        id: `central-${item.id}`,
        title: item.title || "Task",
        source: item.source || "To-Do",
        details: item.date || "",
        path: "/todo-list",
      })),
    ];

    const seen = new Set();

    return sources
      .filter((item) => {
        const haystack = (
          `${item.title} ${item.source} ${item.details}`
        ).toLowerCase();

        if (!haystack.includes(query)) {
          return false;
        }

        if (seen.has(item.id)) {
          return false;
        }

        seen.add(item.id);
        return true;
      })
      .slice(0, 12);
  }, [
    globalSearch,
    topics,
    goals,
    assessments,
    reminders,
    centralTasks,
  ]);

  /* =====================================================
     UPCOMING CREATIVE ACTIVITIES
  ===================================================== */

  const upcomingCreativeEvents = useMemo(() => {
    const todayDate = new Date(
      currentTime.getFullYear(),
      currentTime.getMonth(),
      currentTime.getDate()
    );

    return creativeEvents
      .filter((event) => {
        const status = String(
          event.status || "Planned"
        ).toLowerCase();

        if (
          event.isHistory ||
          event.type === "personal" ||
          ["published", "live", "completed"].includes(status)
        ) {
          return false;
        }

        const [year, month, day] = String(event.date)
          .slice(0, 10)
          .split("-")
          .map(Number);

        const eventDate = new Date(
          year,
          month - 1,
          day
        );

        return (
          !Number.isNaN(eventDate.getTime()) &&
          eventDate >= todayDate
        );
      })
      .sort(
        (a, b) =>
          String(a.date).localeCompare(String(b.date)) ||
          String(a.time || "").localeCompare(
            String(b.time || "")
          )
      )
      .slice(0, 5);
  }, [creativeEvents, currentTime]);

  function getCreativeEventCountdown(eventDate) {
    const [year, month, day] = String(eventDate || "")
      .slice(0, 10)
      .split("-")
      .map(Number);

    const target = new Date(year, month - 1, day);

    const todayDate = new Date(
      currentTime.getFullYear(),
      currentTime.getMonth(),
      currentTime.getDate()
    );

    const daysLeft = Math.round(
      (target - todayDate) / 86400000
    );

    if (daysLeft === 0) {
      return "Today";
    }

    if (daysLeft === 1) {
      return "Tomorrow";
    }

    return `${daysLeft} days left`;
  }

  /* =====================================================
     SAVE FOCUS SESSION AND COMPLETE ITS SOURCE TASK
  ===================================================== */

  async function handleFocusSessionComplete({
    task,
    minutes,
    duration,
    elapsedSeconds,
    completed,
  }) {
    const sessionId = `focus-${Date.now()}`;
    const completedAt = new Date().toISOString();

    await saveItemToFirestore(
      STUDY_SESSIONS_COLLECTION,
      sessionId,
      {
        id: sessionId,
        date: today,
        title:
          task?.title ||
          task?.activity ||
          task?.name ||
          "Focus Session",
        taskId: task?.id || null,
        source: "focusMode",
        duration:
          Number(duration) ||
          Number(minutes) ||
          0,
        minutes: Number(minutes) || 0,
        elapsedSeconds: Number(elapsedSeconds) || 0,
        completed: completed === true,
        completedAt,
      }
    );

    if (completed !== true || !task?.id) {
      return;
    }

    const taskId = String(task.id);

    try {
      if (taskId.startsWith("learning-")) {
        const sourceId = taskId.slice(
          "learning-".length
        );

        const items = await getItemsFromFirestore(
          TOPICS_COLLECTION
        );

        const sourceItem = items.find(
          (item) => String(item.id) === sourceId
        );

        if (sourceItem) {
          await saveItemToFirestore(
            TOPICS_COLLECTION,
            sourceItem.id,
            {
              ...sourceItem,
              status: "completed",
              completedAt:
                sourceItem.completedAt || completedAt,
            }
          );
        }
      } else if (taskId.startsWith("goal-")) {
        const sourceId = taskId.slice("goal-".length);

        const items = await getItemsFromFirestore(
          GOALS_COLLECTION
        );

        const sourceItem = items.find(
          (item) => String(item.id) === sourceId
        );

        if (sourceItem) {
          await saveItemToFirestore(
            GOALS_COLLECTION,
            sourceItem.id,
            {
              ...sourceItem,
              status: "completed",
            }
          );
        }
      } else if (taskId.startsWith("assessment-")) {
        const sourceId = taskId.slice(
          "assessment-".length
        );

        const items = await getItemsFromFirestore(
          ASSESSMENTS_COLLECTION
        );

        const sourceItem = items.find(
          (item) => String(item.id) === sourceId
        );

        if (sourceItem) {
          await saveItemToFirestore(
            ASSESSMENTS_COLLECTION,
            sourceItem.id,
            {
              ...sourceItem,
              status: "completed",
              completedAt:
                sourceItem.completedAt || completedAt,
            }
          );
        }
      } else if (taskId.startsWith("todo-")) {
        const sourceId = taskId.slice("todo-".length);

        const items = await getItemsFromFirestore(
          TODO_COLLECTION
        );

        const sourceItem = items.find(
          (item) => String(item.id) === sourceId
        );

        if (sourceItem) {
          await saveItemToFirestore(
            TODO_COLLECTION,
            sourceItem.id,
            {
              ...sourceItem,
              completed: true,
              completedAt:
                sourceItem.completedAt || completedAt,
            }
          );
        }
      } else if (taskId.startsWith("job-preparation-")) {
        const sourceId = taskId.slice(
          "job-preparation-".length
        );

        const items = await getItemsFromFirestore(
          JOB_PREPARATION_COLLECTION
        );

        for (const parentItem of items) {
          const parentTasks = Array.isArray(
            parentItem?.tasks
          )
            ? parentItem.tasks
            : [parentItem];

          const containsTask = parentTasks.some(
            (item) => String(item?.id) === sourceId
          );

          if (!containsTask) {
            continue;
          }

          const updatedParent = Array.isArray(
            parentItem?.tasks
          )
            ? {
                ...parentItem,
                tasks: parentItem.tasks.map((item) =>
                  String(item?.id) === sourceId
                    ? {
                        ...item,
                        completed: true,
                        completedAt:
                          item.completedAt || completedAt,
                      }
                    : item
                ),
              }
            : {
                ...parentItem,
                completed: true,
                completedAt:
                  parentItem.completedAt || completedAt,
              };

          await saveItemToFirestore(
            JOB_PREPARATION_COLLECTION,
            parentItem.id,
            updatedParent
          );

          break;
        }
      } else if (
        taskId.startsWith("application-follow-up-")
      ) {
        const sourceId = taskId.slice(
          "application-follow-up-".length
        );

        const items = await getItemsFromFirestore(
          APPLICATIONS_COLLECTION
        );

        const sourceItem = items.find(
          (item) => String(item.id) === sourceId
        );

        if (sourceItem) {
          await saveItemToFirestore(
            APPLICATIONS_COLLECTION,
            sourceItem.id,
            {
              ...sourceItem,
              followUpCompleted: true,
              followUpCompletedAt:
                sourceItem.followUpCompletedAt ||
                completedAt,
            }
          );
        }
      } else if (
        taskId.startsWith("saved-job-action-")
      ) {
        const sourceId = taskId.slice(
          "saved-job-action-".length
        );

        const items = await getItemsFromFirestore(
          SAVED_JOBS_COLLECTION
        );

        const sourceItem = items.find(
          (item) => String(item.id) === sourceId
        );

        if (sourceItem) {
          await saveItemToFirestore(
            SAVED_JOBS_COLLECTION,
            sourceItem.id,
            {
              ...sourceItem,
              actionCompleted: true,
              actionCompletedAt:
                sourceItem.actionCompletedAt ||
                completedAt,
            }
          );
        }
      } else if (taskId.startsWith("interview-")) {
        const sourceId = taskId.slice(
          "interview-".length
        );

        const items = await getItemsFromFirestore(
          INTERVIEWS_COLLECTION
        );

        const sourceItem = items.find(
          (item) => String(item.id) === sourceId
        );

        if (sourceItem) {
          await saveItemToFirestore(
            INTERVIEWS_COLLECTION,
            sourceItem.id,
            {
              ...sourceItem,
              status: "Completed",
            }
          );
        }
      }

      setCentralTasks((currentTasks) =>
        currentTasks.map((item) =>
          String(item.id) === taskId
            ? {
                ...item,
                completed: true,
              }
            : item
        )
      );
    } catch (error) {
      console.error(
        "Failed to complete the Focus Mode source task:",
        error
      );

      throw error;
    }
  }

  /* =====================================================
     LOADING
  ===================================================== */

  if (loading) {
    return (
      <div className="home-page">
        <p className="loading-text">
          Loading dashboard...
        </p>
      </div>
    );
  }

  /* =====================================================
     DASHBOARD
  ===================================================== */

  return (
    <div className="home-page">
      <style>{`
        .home-page .task-item,
        .home-page .assessment-item,
        .home-page .home-list-item {
          padding: 12px 16px;
          box-sizing: border-box;
        }

        .home-page .task-item > span,
        .home-page .assessment-item > span,
        .home-page .home-list-item > span {
          min-width: 0;
        }
      `}</style>

      {/* HEADER */}

      <header className="home-header">
        <div>
          <p className="home-greeting">
            {greeting} 👋
          </p>

          <h1>
            Welcome back
            {profile?.name
              ? `, ${profile.name}`
              : ""}
            !
          </h1>

          <p className="home-subtitle">
            Here's your personal progress overview.
          </p>
        </div>

        <HomeCustomize hidden={hiddenCards} onChange={setHiddenCards} />
      </header>

      {/* DATE AND TIME */}
      {show("datetime") && (<>

      <section className="datetime-card" aria-label="Date and time">
        <div>
          <CalendarDays size={22} />
          <span>{date}</span>
        </div>

        <div>
          <Clock3 size={22} />
          <LiveClock />
        </div>
      </section>
      </>)}

      {/* CREATIVE CALENDAR COUNTDOWNS */}
      {show("countdowns") && (<>

      <section
        className="section-card"
        style={{
          marginBottom: "24px",
          padding: "22px",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
            flexWrap: "wrap",
            marginBottom: "16px",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
            }}
          >
            <CalendarDays size={22} />

            <div>
              <h2 style={{ margin: 0 }}>
                Creative Calendar
              </h2>

              <p
                style={{
                  margin: "4px 0 0",
                  opacity: 0.75,
                }}
              >
                Upcoming videos, stories, and creative deadlines
              </p>
            </div>
          </div>

          <Link
            to="/creative-calendar"
            style={{ textDecoration: "none" }}
          >
            Open calendar →
          </Link>
        </div>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "16px",
            marginBottom: "16px",
          }}
        >
          <Link to="/youtube-studio">
            YouTube Studio →
          </Link>

          <Link to="/story-studio">
            Story Studio →
          </Link>
        </div>

        {creativeError && (
          <p
            role="alert"
            style={{ color: "#b83a4a" }}
          >
            {creativeError}
          </p>
        )}

        {creativeLoading ? (
          <p role="status">
            Loading creative activities…
          </p>
        ) : upcomingCreativeEvents.length === 0 ? (
          <p
            style={{
              margin: 0,
              opacity: 0.75,
            }}
          >
            No upcoming creative events. Add a planned
            publishing date in YouTube Studio or Story
            Studio to see its countdown here.
          </p>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit, minmax(min(100%, 220px), 1fr))",
              gap: "12px",
            }}
          >
            {upcomingCreativeEvents.map((event) => (
              <article
                key={event.id}
                style={{
                  border:
                    "1px solid var(--border-color, rgba(128,128,128,0.25))",
                  borderRadius: "14px",
                  padding: "15px",
                  minWidth: 0,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: "10px",
                  }}
                >
                  <span
                    style={{
                      fontSize: "12px",
                      opacity: 0.8,
                      textTransform: "uppercase",
                      letterSpacing: "0.04em",
                    }}
                  >
                    {event.type === "story"
                      ? "Story"
                      : event.channelName || "YouTube"}
                  </span>

                  <span
                    style={{
                      fontSize: "12px",
                      fontWeight: 700,
                      borderRadius: "999px",
                      padding: "5px 9px",
                      background:
                        "rgba(147, 51, 234, 0.12)",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {getCreativeEventCountdown(
                      event.date
                    )}
                  </span>
                </div>

                <h3
                  style={{
                    margin: "12px 0 6px",
                    overflowWrap: "anywhere",
                  }}
                >
                  {event.title || "Untitled event"}
                </h3>

                <p
                  style={{
                    margin: "0 0 8px",
                    fontSize: "13px",
                    opacity: 0.8,
                  }}
                >
                  {new Date(
                    `${String(event.date).slice(0, 10)}T12:00:00`
                  ).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}

                  {event.time
                    ? ` · ${event.time}`
                    : ""}
                </p>

                <p
                  style={{
                    margin: 0,
                    fontSize: "13px",
                    opacity: 0.8,
                  }}
                >
                  {event.activity ||
                    event.status ||
                    "Planned"}

                  {event.activity === "Editing" &&
                    event.editor &&
                    ` · ${event.editor}`}
                </p>

                {event.href && (
                  <Link
                    to={event.href}
                    style={{
                      display: "inline-block",
                      marginTop: "10px",
                      fontSize: "13px",
                    }}
                  >
                    Open {event.type === "story"
                      ? "story"
                      : "video"} →
                  </Link>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
      </>)}

      {/* GLOBAL SEARCH */}
      {show("search") && (<>

      <section
        className="section-card global-search-card"
        style={{
          marginBottom: "24px",
          padding: "24px",
          overflow: "hidden",
        }}
      >
        <div
          className="section-title"
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
            marginBottom: "14px",
          }}
        >
          <Search size={22} />

          <h2 style={{ margin: 0 }}>
            Global Search
          </h2>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
            width: "100%",
          }}
        >
          <Search
            size={19}
            style={{ flex: "0 0 auto" }}
          />

          <input
            type="search"
            value={globalSearch}
            onChange={(event) =>
              setGlobalSearch(event.target.value)
            }
            placeholder="Search your TASKBAR data..."
            aria-label="Search TASKBAR"
            style={{
              width: "100%",
              minWidth: 0,
              padding: "12px 14px",
              borderRadius: "10px",
              border:
                "1px solid rgba(255, 255, 255, 0.14)",
              background:
                "rgba(255, 255, 255, 0.05)",
              color: "inherit",
            }}
          />
        </div>

        {globalSearch.trim() && (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "10px",
              marginTop: "16px",
            }}
          >
            {globalSearchResults.length === 0 ? (
              <p
                className="empty-topics"
                style={{ margin: 0 }}
              >
                No matching TASKBAR items found.
              </p>
            ) : (
              globalSearchResults.map((result) => (
                <Link
                  key={result.id}
                  to={result.path}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "14px",
                    padding: "13px 15px",
                    borderRadius: "10px",
                    background:
                      "rgba(255, 255, 255, 0.04)",
                    border:
                      "1px solid rgba(255, 255, 255, 0.10)",
                    color: "inherit",
                    textDecoration: "none",
                    minWidth: 0,
                  }}
                >
                  <span style={{ minWidth: 0 }}>
                    <strong
                      style={{
                        display: "block",
                        overflowWrap: "anywhere",
                      }}
                    >
                      {result.title}
                    </strong>

                    <span
                      style={{
                        display: "block",
                        marginTop: "4px",
                        opacity: 0.72,
                        fontSize: "0.9rem",
                      }}
                    >
                      {result.source}

                      {result.details
                        ? ` • ${result.details}`
                        : ""}
                    </span>
                  </span>

                  <span
                    style={{ flex: "0 0 auto" }}
                  >
                    →
                  </span>
                </Link>
              ))
            )}
          </div>
        )}
      </section>
      </>)}

      {/* DAILY PLANNER */}
      {show("planner") && (<>

      <TodayPlanner
        tasks={centralTasks}
        reminders={reminders}
        studySessions={studySessions}
        currentGoal={currentGoal}
        today={today}
      />
      </>)}

      {/* EXISTING PERSONAL CALENDAR */}
      {show("calendar") && (<>

      <section
        className="section-card home-calendar-section"
        style={{
          marginBottom: "24px",
          padding: "24px",
          overflow: "hidden",
        }}
      >
        <CalendarView
          tasks={centralTasks}
          today={today}
        />
      </section>
      </>)}

      {/* FOCUS MODE */}
      {show("focus") && (<>

      <FocusMode
        tasks={centralTasks}
        onSessionComplete={
          handleFocusSessionComplete
        }
      />
      </>)}

      {/* SMART SUGGESTIONS */}
      {show("suggestions") && (<>

      <section
        className="section-card smart-suggestions-card"
        style={{
          padding: "24px",
          marginBottom: "24px",
          overflow: "hidden",
        }}
      >
        <div
          className="section-title"
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
            marginBottom: "8px",
          }}
        >
          <Lightbulb size={22} />

          <h2 style={{ margin: 0 }}>
            Smart Suggestions
          </h2>
        </div>

        <p
          className="home-subtitle"
          style={{
            margin: "0 0 18px",
            lineHeight: 1.5,
          }}
        >
          Based on your Central To-Do list for today.
        </p>

        <div
          className="smart-suggestions-list"
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "12px",
          }}
        >
          {smartSuggestions.suggestions.map(
            (suggestion, index) => (
              <div
                className={
                  "smart-suggestion-item " +
                  `smart-suggestion-${suggestion.type}`
                }
                key={`${suggestion.type}-${index}`}
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: "12px",
                  padding: "14px 16px",
                  borderRadius: "12px",
                  background:
                    "rgba(255, 255, 255, 0.04)",
                  border:
                    "1px solid rgba(255, 255, 255, 0.10)",
                  minWidth: 0,
                }}
              >
                <div
                  className="smart-suggestion-icon"
                  style={{
                    flex: "0 0 auto",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: "34px",
                    height: "34px",
                    borderRadius: "9px",
                    background:
                      "rgba(255, 0, 0, 0.12)",
                  }}
                >
                  {suggestion.icon}
                </div>

                <div
                  className="smart-suggestion-content"
                  style={{
                    minWidth: 0,
                    flex: "1 1 auto",
                    display: "flex",
                    flexDirection: "column",
                    gap: "5px",
                    lineHeight: 1.45,
                  }}
                >
                  <strong
                    style={{
                      display: "block",
                      margin: 0,
                      lineHeight: 1.35,
                    }}
                  >
                    {suggestion.title}
                  </strong>

                  <span
                    style={{
                      display: "block",
                      margin: 0,
                      lineHeight: 1.45,
                      whiteSpace: "normal",
                      overflowWrap: "anywhere",
                    }}
                  >
                    {suggestion.detail}
                  </span>
                </div>
              </div>
            )
          )}
        </div>

        <div
          className="smart-todo-summary"
          style={{
            display: "flex",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "12px 20px",
            marginTop: "18px",
            paddingTop: "16px",
            borderTop:
              "1px solid rgba(255, 255, 255, 0.10)",
          }}
        >
          <span style={{ whiteSpace: "nowrap" }}>
            Today:{" "}
            <strong>
              {smartSuggestions.todayPending.length}
            </strong>{" "}
            pending
          </span>

          <span style={{ whiteSpace: "nowrap" }}>
            <strong>
              {smartSuggestions.todayCompleted.length}
            </strong>{" "}
            completed
          </span>

          <span style={{ whiteSpace: "nowrap" }}>
            <strong>
              {smartSuggestions.overdue.length}
            </strong>{" "}
            overdue
          </span>

          <Link
            to="/todo-list"
            className="view-button"
            style={{
              marginLeft: "auto",
              whiteSpace: "nowrap",
            }}
          >
            Open Central To-Do →
          </Link>
        </div>
      </section>
      </>)}

      {/* SUMMARY CARDS */}
      {show("summary") && (<>

      <section className="home-grid">
        <div className="home-card">
          <div className="card-icon">
            <BookOpen size={22} />
          </div>

          <p>Learning Progress</p>

          <h2>{learningStats.progress}%</h2>

          <span>
            {learningStats.completed} of{" "}
            {learningStats.total} active topics
          </span>
        </div>

        <div className="home-card">
          <div className="card-icon">
            <Clock3 size={22} />
          </div>

          <p>Study Time</p>

          <h2>
            {formatMinutes(studyMinutesToday)}
          </h2>

          <span>From Study Sessions</span>
        </div>

        <div className="home-card">
          <div className="card-icon">
            <Flame size={22} />
          </div>

          <p>Learning Streak</p>

          <h2>{streak.current} days</h2>

          <span>
            Best: {streak.best} days
          </span>
        </div>
      </section>
      </>)}

      {/* WATER AND CURRENT GOAL */}
      {show("water") && (<>

      <section className="two-column">
        <div className="section-card">
          <div className="section-title">
            <Droplets size={22} />
            <h2>Water</h2>
          </div>

          <h3>
            {formatLitres(
              Math.max(0, consumedToday)
            )}{" "}
            / {formatLitres(waterTarget)}
          </h3>

          <div className="progress-bar">
            <div
              className="progress-fill"
              style={{
                width: `${waterPercent}%`,
              }}
            />
          </div>

          <p>
            {waterPercent}% of today's target
          </p>

          <Link
            to="/water"
            className="view-button"
          >
            Open water tracker →
          </Link>
        </div>

        <div className="section-card">
          <div className="section-title">
            <Target size={22} />
            <h2>Current Goal</h2>
          </div>

          {currentGoal ? (
            <>
              <h3>{currentGoal.title}</h3>

              <p>
                {formatDaysRemaining(
                  calculateDaysRemaining(
                    currentGoal.targetDate
                  )
                )}
              </p>

              <div className="progress-bar">
                <div
                  className="progress-fill"
                  style={{
                    width: `${
                      Math.min(
                        100,
                        Math.max(
                          0,
                          Number(currentGoal.progress) || 0
                        )
                      )
                    }%`,
                  }}
                />
              </div>

              <p>
                {Number(currentGoal.progress) || 0}%
                {" "}completed
              </p>
            </>
          ) : (
            <p className="empty-topics">
              No active goals yet.
            </p>
          )}

          <Link
            to="/goals"
            className="view-button"
          >
            View all goals →
          </Link>
        </div>
      </section>
      </>)}

      {/* UPCOMING ASSESSMENTS */}
      {show("assessments") && (<>

      <section className="two-column">
        <div className="section-card">
          <div className="section-title">
            <ClipboardCheck size={22} />
            <h2>Upcoming Assessments</h2>
          </div>

          {upcomingAssessments.length === 0 && (
            <p className="empty-topics">
              Nothing scheduled right now.
            </p>
          )}

          {upcomingAssessments.map((assessment) => (
            <div
              className="assessment-item"
              key={assessment.id}
            >
              <strong>
                {assessment.title}
              </strong>

              <span>
                {new Date(
                  `${assessment.date}T00:00:00`
                ).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                })}

                {" • "}

                {formatDaysRemaining(
                  calculateDaysRemaining(
                    assessment.date
                  )
                )}
              </span>
            </div>
          ))}

          <Link
            to="/assessments"
            className="view-button"
          >
            View all assessments →
          </Link>
        </div>
      </section>
      </>)}

      {/* ACTIVITY SUMMARY */}
      {show("activity") && (<>

      <section className="two-column">
        <div className="section-card">
          <div className="section-title">
            <ActivityIcon size={22} />
            <h2>Activity Summary</h2>
          </div>

          <h3>
            {formatMinutes(activityMinutesToday)}
          </h3>

          <p>
            {todaysActivities.length}{" "}
            {todaysActivities.length === 1
              ? "activity"
              : "activities"}{" "}
            logged today
          </p>

          <Link
            to="/activities"
            className="view-button"
          >
            Open activities →
          </Link>
        </div>
      </section>
      </>)}

      {/* WEEKLY ANALYTICS */}
      {show("weekly") && (<>

      <section className="section-card">
        <div className="section-title">
          <BarChart3 size={22} />
          <h2>Weekly Analytics</h2>
        </div>

        <div
          style={{
            width: "100%",
            height: 240,
          }}
        >
          <ResponsiveContainer>
            <LineChart data={weeklyChart}>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
              />

              <XAxis dataKey="day" />

              <YAxis />

              <Tooltip contentStyle={CHART_TOOLTIP} />

              <Line
                type="monotone"
                dataKey="studyTimeHrs"
                name="Study time (h)"
                stroke={CHART.one}
              />

              <Line
                type="monotone"
                dataKey="activityHrs"
                name="Activity (h)"
                stroke={CHART.two}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>      </>)}


    </div>
  );
}

export default Home;