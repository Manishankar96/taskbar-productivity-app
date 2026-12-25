import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./styles/MobileFixes.css";

import {
  BrowserRouter,
  NavLink,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";

import {
  Home as HomeIcon,
  BookOpen,
  CalendarDays,
  Target,
  Droplets,
  Activity,
  ClipboardCheck,
  Zap,
  BarChart3,
  StickyNote,
  ListTodo,
  Bell,
  Clock3,
  BriefcaseBusiness,
  HeartPulse,
  ChevronDown,
  ChevronRight,
  Menu,
  X,
  Wallet,
  TrendingUp,
  TrendingDown,
  Settings as SettingsIcon,
  Plus,
  MoreHorizontal,
  Clapperboard,
  CreditCard,
  Sun,
  Search,
  Stethoscope,
  Star,
  PiggyBank,
} from "lucide-react";

import "./styles/Career.css";
import "./styles/Finance.css";
import "./styles/Study.css";
import "./styles/Wellness.css";
import "./styles/Productivity.css";

// Pages load only when opened (faster start).
// Home
const Home = lazy(() => import("./pages/Home"));

// Study
const Learning = lazy(() => import("./pages/Study/Learning"));
const Goals = lazy(() => import("./pages/Study/Goals"));
const Assessments = lazy(() => import("./pages/Study/Assessments"));
const StudySessions = lazy(() => import("./pages/Study/StudySessions"));

// Wellness
const Water = lazy(() => import("./pages/Wellness/Water"));
const Health = lazy(() => import("./pages/Wellness/Health"));
const Activities = lazy(() => import("./pages/Wellness/Activities"));
const Challenges = lazy(() => import("./pages/Challenges"));

// Productivity
const QuickTasks = lazy(() => import("./pages/Productivity/QuickTasks"));
const QuickNotes = lazy(() => import("./pages/Productivity/QuickNotes"));
const DailyTargets = lazy(() => import("./pages/Productivity/DailyTargets"));
const Reminders = lazy(() => import("./pages/Productivity/Reminders"));
const TodoList = lazy(() => import("./pages/Productivity/TodoList"));
const Reports = lazy(() => import("./pages/Productivity/Reports"));

// Reviews
const DailyReview = lazy(() => import("./pages/DailyReview"));
const WeeklyReview = lazy(() => import("./pages/WeeklyReview"));

// Career
const JobPreparation = lazy(() => import("./pages/Career/JobPreparation"));
const Applications = lazy(() => import("./pages/Career/Applications"));
const SavedJobs = lazy(() => import("./pages/Career/SavedJobs"));
const Resumes = lazy(() => import("./pages/Career/Resumes"));
const Interviews = lazy(() => import("./pages/Career/Interviews"));
const Projects = lazy(() => import("./pages/Career/Projects"));

// Finance
const Income = lazy(() => import("./pages/Finance/Income"));
const Expenses = lazy(() => import("./pages/Finance/Expenses"));
const Budget = lazy(() => import("./pages/Finance/Budget"));
const Cards = lazy(() => import("./pages/Finance/Cards"));
const Today = lazy(() => import("./pages/Today"));
import CommandPalette, { OPEN_SEARCH_EVENT } from "./components/common/CommandPalette";
import HomeWidgetSync from "./components/common/HomeWidgetSync";
const Savings = lazy(() => import("./pages/Finance/Savings"));

// Profile and settings
const Profile = lazy(() => import("./pages/Profile"));
const Settings = lazy(() => import("./pages/Settings"));

// Calendars and creative studios
const CalendarView = lazy(() => import("./components/calendar/CalendarView"));
const CreativeCalendar = lazy(() => import("./pages/CreativeCalendar"));
const YouTubeStudio = lazy(() => import("./pages/YouTubeStudio"));
const StoryStudio = lazy(() => import("./pages/StoryStudio"));

// Authentication and PIN
import Login from "./pages/Login";
import PinLock from "./pages/PinLock";
import ForgotPin from "./pages/ForgotPin";
import PinSetup from "./pages/PinSetup";

import { useAuth } from "./context/AuthContext";
import { getLocalDateKey } from "./utils/calculations";
import { ThemeProvider } from "./context/ThemeContext";
import { getPinStatus } from "./utils/pinLock";

// Data and notifications
import {
  ensureDailyReportHistory,
  createDailyReportForDate,
} from "./utils/db";

import { getItemsFromFirestore } from "./firebase/firestore";

import {
  initializeSmartNotifications,
  cancelSmartNotifications,
} from "./utils/notificationService";

/* =========================================================
   PREVIOUS LOCAL DATE
========================================================= */

function getPreviousLocalDateKey() {
  const date = new Date();
  date.setDate(date.getDate() - 1);
  return getLocalDateKey(date);
}

/* =========================================================
   DAILY REPORT MANAGER
========================================================= */

function DailyReportManager() {
  useEffect(() => {
    let cancelled = false;

    async function updateDailyReports() {
      try {
        await ensureDailyReportHistory();

        if (cancelled) {
          return;
        }

        const previousDate =
          getPreviousLocalDateKey();

        await createDailyReportForDate(
          previousDate
        );
      } catch (error) {
        console.error(
          "Failed to update daily reports:",
          error
        );
      }
    }

    // Let the first page load before this background work starts.
    const timer = setTimeout(updateDailyReports, 4000);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, []);

  return null;
}

/* =========================================================
   SMART NOTIFICATION MANAGER
========================================================= */

function SmartNotificationManager() {
  const { user } = useAuth();

  const [
    remindersEnabled,
    setRemindersEnabled,
  ] = useState(() => {
    try {
      const stored = localStorage.getItem(
        "taskbar-settings"
      );

      if (!stored) {
        return true;
      }

      const parsed = JSON.parse(stored);

      return parsed?.remindersEnabled !== false;
    } catch {
      return true;
    }
  });

  useEffect(() => {
    function handleSettingsChange(event) {
      if (
        event?.detail?.name ===
        "remindersEnabled"
      ) {
        setRemindersEnabled(
          event.detail.value !== false
        );

        return;
      }

      try {
        const stored = localStorage.getItem(
          "taskbar-settings"
        );

        const parsed = stored
          ? JSON.parse(stored)
          : {};

        setRemindersEnabled(
          parsed?.remindersEnabled !== false
        );
      } catch {
        setRemindersEnabled(true);
      }
    }

    window.addEventListener(
      "taskbar-settings-changed",
      handleSettingsChange
    );

    return () => {
      window.removeEventListener(
        "taskbar-settings-changed",
        handleSettingsChange
      );
    };
  }, []);

  useEffect(() => {
    if (!user) {
      return;
    }

    let cancelled = false;

    async function updateNotifications() {
      try {
        if (!remindersEnabled) {
          await cancelSmartNotifications();

          if (!cancelled) {
            console.log(
              "Taskbar reminders and smart notifications are OFF."
            );
          }

          return;
        }

        console.log(
          "Starting Taskbar smart notifications..."
        );

        const result =
          await initializeSmartNotifications();

        if (cancelled) {
          return;
        }

        if (result.enabled) {
          console.log(
            `Taskbar smart notifications active. Scheduled: ${result.scheduled}`
          );

          if (Array.isArray(result.plan)) {
            console.log(
              "Today's smart notification plan:",
              result.plan
            );
          }
        } else {
          console.log(
            "Taskbar smart notifications are not enabled."
          );
        }
      } catch (error) {
        console.error(
          "Taskbar smart notification initialization failed:",
          error
        );
      }
    }

    updateNotifications();

    return () => {
      cancelled = true;
    };
  }, [user, remindersEnabled]);

  return null;
}

/* =========================================================
   DAILY REVIEW ROUTE
========================================================= */

function DailyReviewRoute() {
  const [data, setData] = useState({
    tasks: [],
    learning: [],
    goals: [],
    assessments: [],
    applications: [],
    interviews: [],
    studySessions: [],
    activities: [],
  });

  useEffect(() => {
    let cancelled = false;

    async function loadDailyReviewData() {
      try {
        const [
          tasks,
          learning,
          goals,
          assessments,
          applications,
          interviews,
          studySessions,
          activities,
        ] = await Promise.all([
          getItemsFromFirestore("todoList"),
          getItemsFromFirestore("topics"),
          getItemsFromFirestore("goals"),
          getItemsFromFirestore("assessments"),
          getItemsFromFirestore("applications"),
          getItemsFromFirestore("interviews"),
          getItemsFromFirestore("studySessions"),
          getItemsFromFirestore("activities"),
        ]);

        if (cancelled) {
          return;
        }

        setData({
          tasks: Array.isArray(tasks)
            ? tasks
            : [],

          learning: Array.isArray(learning)
            ? learning
            : [],

          goals: Array.isArray(goals)
            ? goals
            : [],

          assessments: Array.isArray(assessments)
            ? assessments
            : [],

          applications: Array.isArray(applications)
            ? applications
            : [],

          interviews: Array.isArray(interviews)
            ? interviews
            : [],

          studySessions: Array.isArray(studySessions)
            ? studySessions
            : [],

          activities: Array.isArray(activities)
            ? activities
            : [],
        });
      } catch (error) {
        console.error(
          "Failed to load Daily Review data:",
          error
        );
      }
    }

    loadDailyReviewData();

    return () => {
      cancelled = true;
    };
  }, []);

  return <DailyReview {...data} />;
}

/* =========================================================
   DESKTOP AND MOBILE MAIN NAVIGATION
========================================================= */

const navigation = [
  {
    type: "single",
    label: "Home",
    path: "/",
    icon: HomeIcon,
  },

  {
    type: "single",
    label: "Today",
    path: "/today",
    icon: Sun,
  },

  {
    type: "group",
    id: "study",
    label: "Study",
    icon: BookOpen,
    items: [
      {
        label: "Learning",
        path: "/learning",
        icon: BookOpen,
      },
      {
        label: "Calendar View",
        path: "/calendar",
        icon: CalendarDays,
      },
      {
        label: "Assessments",
        path: "/assessments",
        icon: ClipboardCheck,
      },
      {
        label: "Study Sessions",
        path: "/study-sessions",
        icon: Clock3,
      },
    ],
  },

  {
    type: "group",
    id: "career",
    label: "Career",
    icon: BriefcaseBusiness,
    items: [
      {
        label: "Job Preparation",
        path: "/job-preparation",
        icon: BriefcaseBusiness,
      },
      {
        label: "Applications",
        path: "/applications",
        icon: ClipboardCheck,
      },
      {
        label: "Saved Jobs",
        path: "/saved-jobs",
        icon: BriefcaseBusiness,
      },
      {
        label: "Resumes",
        path: "/resumes",
        icon: BookOpen,
      },
      {
        label: "Interviews",
        path: "/interviews",
        icon: CalendarDays,
      },
      {
        label: "Projects",
        path: "/projects",
        icon: Zap,
      },
    ],
  },

  {
    type: "group",
    id: "productivity",
    label: "Productivity",
    icon: Target,
    items: [
      {
        label: "To-Do List",
        path: "/todo-list",
        icon: ListTodo,
      },
      {
        label: "Goals",
        path: "/goals",
        icon: Target,
      },
      {
        label: "Quick Notes",
        path: "/quick-notes",
        icon: StickyNote,
      },
      {
        label: "Reminders",
        path: "/reminders",
        icon: Bell,
      },
    ],
  },

  {
    type: "group",
    id: "wellness",
    label: "Wellness",
    icon: HeartPulse,
    items: [
      {
        label: "Health",
        path: "/health",
        icon: Stethoscope,
      },
      {
        label: "Water",
        path: "/water",
        icon: Droplets,
      },
      {
        label: "Activities",
        path: "/activities",
        icon: Activity,
      },
      {
        label: "Challenges",
        path: "/challenges",
        icon: Target,
      },
    ],
  },

  {
    type: "group",
    id: "finance",
    label: "Finance",
    icon: Wallet,
    items: [
      {
        label: "Income",
        path: "/income",
        icon: TrendingUp,
      },
      {
        label: "Expenses",
        path: "/expenses",
        icon: TrendingDown,
      },
      {
        label: "Budget",
        path: "/budget",
        icon: Wallet,
      },
      {
        label: "My Cards",
        path: "/cards",
        icon: CreditCard,
      },
      {
        label: "Savings & Lending",
        path: "/savings",
        icon: PiggyBank,
      },
    ],
  },

  {
    type: "group",
    id: "insights",
    label: "Insights",
    icon: BarChart3,
    items: [
      {
        label: "Reports",
        path: "/reports",
        icon: BarChart3,
      },
      {
        label: "Daily Review",
        path: "/daily-review",
        icon: ClipboardCheck,
      },
      {
        label: "Weekly Review",
        path: "/weekly-review",
        icon: CalendarDays,
      },
    ],
  },

  {
    type: "group",
    id: "creative",
    label: "Creative",
    icon: Clapperboard,
    items: [
      {
        label: "YouTube Studio",
        path: "/youtube-studio",
        icon: Clapperboard,
      },
      {
        label: "Story Studio",
        path: "/story-studio",
        icon: BookOpen,
      },
      {
        label: "Creative Calendar",
        path: "/creative-calendar",
        icon: CalendarDays,
      },
    ],
  },

  {
    type: "single",
    label: "Settings",
    path: "/settings",
    icon: SettingsIcon,
  },
];

// Desktop shows Challenges as its own item; mobile keeps the existing menus.
const desktopNavigation = navigation.flatMap((item) => {
  if (item.id !== "wellness") return [item];
  return [
    {
      ...item,
      items: item.items.filter((child) => child.path !== "/challenges"),
    },
    {
      type: "single",
      label: "Challenges",
      path: "/challenges",
      icon: Target,
    },
  ];
});

/* =========================================================
   MOBILE NAVIGATION ITEMS
========================================================= */

const mobilePrimaryNavigation = [
  {
    label: "Home",
    path: "/",
    icon: HomeIcon,
  },
  {
    label: "Study",
    path: "/learning",
    icon: BookOpen,
  },
  {
    label: "Career",
    path: "/job-preparation",
    icon: BriefcaseBusiness,
  },
];

// Every page, for Ctrl+K search and sidebar favourites.
const ALL_PAGES = navigation.flatMap((entry) =>
  entry.type === "group"
    ? entry.items.map(({ label, path, icon }) => ({ label, path, icon, groupId: entry.id }))
    : [{ label: entry.label, path: entry.path, icon: entry.icon }]
);

const SEARCH_PAGES = ALL_PAGES.map(({ label, path }) => ({ label, path }));

const FAVOURITES_KEY = "taskbar-nav-favourites";

function useNavFavourites() {
  const [favourites, setFavourites] = useState(() => {
    try {
      const value = JSON.parse(localStorage.getItem(FAVOURITES_KEY));
      return Array.isArray(value) ? value : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem(FAVOURITES_KEY, JSON.stringify(favourites));
  }, [favourites]);

  const toggle = (path) =>
    setFavourites((list) =>
      list.includes(path)
        ? list.filter((item) => item !== path)
        : [...list, path]
    );

  return [favourites, toggle];
}

const mobileMoreNavigation = [
  {
    label: "Today",
    path: "/today",
    icon: Sun,
  },
  {
    label: "Quick Tasks",
    path: "/quick-tasks",
    icon: ListTodo,
  },
  {
    label: "Quick Notes",
    path: "/quick-notes",
    icon: StickyNote,
  },
  {
    label: "Reminders",
    path: "/reminders",
    icon: Bell,
  },
  {
    label: "Calendar",
    path: "/calendar",
    icon: CalendarDays,
  },
  {
    label: "Assessments",
    path: "/assessments",
    icon: ClipboardCheck,
  },
  {
    label: "Study Sessions",
    path: "/study-sessions",
    icon: Clock3,
  },
  {
    label: "To-Do List",
    path: "/todo-list",
    icon: ListTodo,
  },
  {
    label: "Health",
    path: "/health",
    icon: Stethoscope,
  },
  {
    label: "Water",
    path: "/water",
    icon: Droplets,
  },
  {
    label: "Activities",
    path: "/activities",
    icon: Activity,
  },
  {
    label: "Challenges",
    path: "/challenges",
    icon: Target,
  },
  {
    label: "Income",
    path: "/income",
    icon: TrendingUp,
  },
  {
    label: "Expenses",
    path: "/expenses",
    icon: TrendingDown,
  },
  {
    label: "Budget",
    path: "/budget",
    icon: Wallet,
  },
  {
    label: "My Cards",
    path: "/cards",
    icon: CreditCard,
  },
  {
    label: "Savings & Lending",
    path: "/savings",
    icon: PiggyBank,
  },
  {
    label: "Reports",
    path: "/reports",
    icon: BarChart3,
  },
  {
    label: "Daily Review",
    path: "/daily-review",
    icon: ClipboardCheck,
  },
  {
    label: "Weekly Review",
    path: "/weekly-review",
    icon: CalendarDays,
  },
  {
    label: "YouTube Studio",
    path: "/youtube-studio",
    icon: Clapperboard,
  },
  {
    label: "Story Studio",
    path: "/story-studio",
    icon: BookOpen,
  },
  {
    label: "Creative Calendar",
    path: "/creative-calendar",
    icon: CalendarDays,
  },
  {
    label: "Settings",
    path: "/settings",
    icon: SettingsIcon,
  },
];

/* =========================================================
   MOBILE MAIN MENU
========================================================= */

function MobileMainMenu({
  isOpen,
  openGroups,
  onToggleGroup,
  onNavigate,
}) {
  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="mobile-main-menu"
      role="navigation"
      aria-label="Main navigation"
    >
      <div className="mobile-main-menu-inner">
        {navigation.map((item) => {
          const Icon = item.icon;

          if (item.type === "single") {
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === "/"}
                className={({ isActive }) =>
                  `mobile-main-link ${
                    isActive ? "active" : ""
                  }`
                }
                onClick={onNavigate}
              >
                <span className="mobile-main-link-left">
                  <Icon size={20} />
                  <span>{item.label}</span>
                </span>

                <ChevronRight size={18} />
              </NavLink>
            );
          }

          const expanded = Boolean(
            openGroups[item.id]
          );

          return (
            <div
              key={item.id}
              className={`mobile-main-group ${
                expanded ? "open" : ""
              }`}
            >
              <button
                type="button"
                className="mobile-main-link mobile-main-group-button"
                onClick={() =>
                  onToggleGroup(item.id)
                }
                aria-expanded={expanded}
              >
                <span className="mobile-main-link-left">
                  <Icon size={20} />
                  <span>{item.label}</span>
                </span>

                {expanded ? (
                  <ChevronDown size={18} />
                ) : (
                  <ChevronRight size={18} />
                )}
              </button>

              {expanded && (
                <div className="mobile-main-submenu">
                  {item.items.map(
                    ({
                      label,
                      path,
                      icon: SubIcon,
                    }) => (
                      <NavLink
                        key={path}
                        to={path}
                        className={({ isActive }) =>
                          `mobile-main-sub-link ${
                            isActive ? "active" : ""
                          }`
                        }
                        onClick={onNavigate}
                      >
                        <SubIcon size={16} />
                        <span>{label}</span>
                      </NavLink>
                    )
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* =========================================================
   SIDEBAR GROUP
========================================================= */

function SidebarGroup({
  group,
  isOpen,
  onToggle,
  onNavigate,
  favourites = [],
  onToggleFavourite,
}) {
  const location = useLocation();
  const GroupIcon = group.icon;

  const hasActiveItem = group.items.some(
    (item) =>
      location.pathname === item.path ||
      location.pathname.startsWith(
        `${item.path}/`
      )
  );

  return (
    <div className="sidebar-group">
      <button
        type="button"
        className={`sidebar-group-header ${
          hasActiveItem ? "has-active-item" : ""
        }`}
        onClick={() => onToggle(group.id)}
        aria-expanded={Boolean(isOpen)}
      >
        <span className="sidebar-group-title">
          <GroupIcon size={19} />
          <span>{group.label}</span>
        </span>

        {isOpen ? (
          <ChevronDown size={17} />
        ) : (
          <ChevronRight size={17} />
        )}
      </button>

      {isOpen && (
        <div className="sidebar-group-items">
          {group.items.length === 0 ? (
            <div className="sidebar-coming-soon">
              Coming soon
            </div>
          ) : (
            group.items.map(
              ({ label, path, icon: Icon }) => (
                <NavLink
                  key={path}
                  to={path}
                  className={({ isActive }) =>
                    `sidebar-link sidebar-sub-link ${
                      isActive ? "active" : ""
                    }`
                  }
                  onClick={onNavigate}
                >
                  <Icon size={17} />
                  <span>{label}</span>
                  {onToggleFavourite && (
                    <button
                      type="button"
                      className={`sidebar-fav ${favourites.includes(path) ? "is-on" : ""}`}
                      aria-label={`${favourites.includes(path) ? "Remove" : "Add"} ${label} ${favourites.includes(path) ? "from" : "to"} favourites`}
                      title={favourites.includes(path) ? "Remove from favourites" : "Add to favourites"}
                      onClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        onToggleFavourite(path);
                      }}
                    >
                      <Star size={13} />
                    </button>
                  )}
                </NavLink>
              )
            )
          )}
        </div>
      )}
    </div>
  );
}

/* =========================================================
   MOBILE MORE MENU
========================================================= */

function MobileMoreMenu({
  isOpen,
  onClose,
}) {
  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="mobile-more-menu"
      role="dialog"
      aria-modal="true"
      aria-label="More navigation"
    >
      <div className="mobile-more-menu-header">
        <div>
          <h2>More</h2>
          <span>Taskbar</span>
        </div>

        <button
          type="button"
          className="mobile-more-close"
          onClick={onClose}
          aria-label="Close more menu"
        >
          <X size={22} />
        </button>
      </div>

      <nav className="mobile-more-menu-list">
        {mobileMoreNavigation.map(
          ({ label, path, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              end={path === "/profile"}
              className={({ isActive }) =>
                `mobile-more-link ${
                  isActive ? "active" : ""
                }`
              }
              onClick={onClose}
            >
              <span className="mobile-more-link-icon">
                <Icon size={20} />
              </span>

              <span>{label}</span>
            </NavLink>
          )
        )}
      </nav>
    </div>
  );
}

/* =========================================================
   MOBILE BOTTOM NAVIGATION
========================================================= */

function MobileBottomNavigation({
  onMore,
  moreOpen,
  onAdd,
  addOpen,
}) {
  const location = useLocation();

  const studyPaths = [
    "/learning",
    "/calendar",
    "/assessments",
    "/study-sessions",
  ];

  const careerPaths = [
    "/job-preparation",
    "/applications",
    "/saved-jobs",
    "/resumes",
    "/interviews",
    "/projects",
  ];

  const matchesPath = (path) =>
    location.pathname === path ||
    location.pathname.startsWith(`${path}/`);

  const isMoreRoute = mobileMoreNavigation.some(
    (item) => matchesPath(item.path)
  );

  return (
    <nav
      className="mobile-bottom-navigation"
      aria-label="Mobile navigation"
    >
      {mobilePrimaryNavigation.map(
        ({ label, path, icon: Icon }) => {
          let isActive;

          if (path === "/") {
            isActive = location.pathname === "/";
          } else if (path === "/learning") {
            isActive = studyPaths.some(matchesPath);
          } else if (path === "/job-preparation") {
            isActive = careerPaths.some(matchesPath);
          } else {
            isActive = matchesPath(path);
          }

          return (
            <NavLink
              key={path}
              to={path}
              end={path === "/"}
              className={`mobile-bottom-nav-item ${
                isActive ? "active" : ""
              }`}
            >
              <Icon size={21} />
              <span>{label}</span>
            </NavLink>
          );
        }
      )}

      <button
        type="button"
        className={`mobile-bottom-nav-item mobile-bottom-add ${
          addOpen ? "active" : ""
        }`}
        onClick={onAdd}
        aria-expanded={addOpen}
        aria-label="Add to TASKBAR"
      >
        {addOpen ? (
          <X size={21} />
        ) : (
          <Plus size={22} />
        )}

        <span>Add</span>
      </button>

      <button
        type="button"
        className={`mobile-bottom-nav-item ${
          moreOpen || isMoreRoute
            ? "active"
            : ""
        }`}
        onClick={onMore}
        aria-expanded={moreOpen}
        aria-label="Open more navigation"
      >
        {moreOpen ? (
          <X size={21} />
        ) : (
          <MoreHorizontal size={24} />
        )}

        <span>More</span>
      </button>
    </nav>
  );
}

/* =========================================================
   PAGE BACKGROUND
========================================================= */

function PageBackground() {
  const location = useLocation();

  const isProfilePage =
    location.pathname === "/profile";

  const [
    backgroundImage,
    setBackgroundImage,
  ] = useState(() => {
    try {
      return (
        localStorage.getItem(
          "taskbar-custom-page-background"
        ) || "/spiderman-bg.jpg"
      );
    } catch {
      return "/spiderman-bg.jpg";
    }
  });

  useEffect(() => {
    function loadBackground() {
      try {
        setBackgroundImage(
          localStorage.getItem(
            "taskbar-custom-page-background"
          ) || "/spiderman-bg.jpg"
        );
      } catch {
        setBackgroundImage(
          "/spiderman-bg.jpg"
        );
      }
    }

    loadBackground();

    window.addEventListener(
      "taskbar-background-changed",
      loadBackground
    );

    window.addEventListener(
      "storage",
      loadBackground
    );

    return () => {
      window.removeEventListener(
        "taskbar-background-changed",
        loadBackground
      );

      window.removeEventListener(
        "storage",
        loadBackground
      );
    };
  }, []);

  if (isProfilePage) {
    return null;
  }

  return (
    <div
      className="taskbar-spiderman-background"
      style={{
        "--taskbar-page-background":
          `url("${backgroundImage}")`,
      }}
      aria-hidden="true"
    />
  );
}

/* =========================================================
   ADD ACTION MENU
========================================================= */

function AddActionMenu({ isOpen, onClose }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const dialog = dialogRef.current;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [isOpen]);

  const actions = [
    { label: "Add Task", description: "Create a personal task", path: "/todo-list", icon: ListTodo, direct: true },
    { label: "Add Goal", description: "Open your goals", path: "/goals", icon: Target },
    { label: "Add Note", description: "Open quick notes", path: "/quick-notes", icon: StickyNote },
    { label: "Add Reminder", description: "Set a date and time", path: "/reminders", icon: Bell, direct: true },
    { label: "Add Expense", description: "Record an expense", path: "/expenses", icon: Wallet, direct: true },
  ];

  if (!isOpen) return null;
  return createPortal(
    <dialog ref={dialogRef} className="tb-create-dialog" aria-labelledby="tb-create-title"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose();
      }}>
      <header className="tb-create-heading">
        <div><h2 id="tb-create-title">Add something</h2><p>Choose what you want to add.</p></div>
        <button type="button" onClick={onClose} aria-label="Close add menu"><X size={22} /></button>
      </header>
      <nav className="tb-create-actions" aria-label="Create an item">
        {actions.map(({ label, description, path, icon: Icon, direct }) => (
          <NavLink key={path} to={path} state={direct ? { openCreateForm: true } : null}
            className="tb-create-action" onClick={onClose}>
            <Icon size={24} aria-hidden="true" />
            <span><strong>{label}</strong><small>{description}</small></span>
            <ChevronRight size={18} aria-hidden="true" />
          </NavLink>
        ))}
      </nav>
    </dialog>, document.body
  );
}

/* =========================================================
   APP HEADER
========================================================= */

function AppHeader({
  isProfilePage,
  onMenuToggle,
  sidebarOpen,
  mobileMainMenuOpen,
}) {
  const location = useLocation();

  const [
    headerProfile,
    setHeaderProfile,
  ] = useState(null);

  useEffect(() => {
    let active = true;

    async function loadHeaderProfile() {
      try {
        const items =
          await getItemsFromFirestore("profile");

        const profile = Array.isArray(items)
          ? items[0] || null
          : items || null;

        if (active) {
          setHeaderProfile(profile);
        }
      } catch (error) {
        console.error(
          "Failed to load header profile:",
          error
        );
      }
    }

    loadHeaderProfile();

    const handleProfileChanged = (event) => {
      if (active && event?.detail) {
        setHeaderProfile(event.detail);
      }
    };

    window.addEventListener(
      "taskbar-profile-changed",
      handleProfileChanged
    );

    return () => {
      active = false;

      window.removeEventListener(
        "taskbar-profile-changed",
        handleProfileChanged
      );
    };
  }, []);

  const pageTitles = {
    "/": "Home",
    "/today": "Today",
    "/health": "Health",
    "/learning": "Learning",
    "/calendar": "Calendar",
    "/assessments": "Assessments",
    "/study-sessions": "Study Sessions",
    "/todo-list": "To-Do List",
    "/goals": "Goals",
    "/quick-notes": "Quick Notes",
    "/reminders": "Reminders",
    "/water": "Water",
    "/activities": "Activities",
    "/challenges": "Challenges",
    "/income": "Income",
    "/expenses": "Expenses",
    "/budget": "Budget",
    "/cards": "My Cards",
    "/savings": "Savings & Lending",
    "/reports": "Reports",
    "/daily-review": "Daily Review",
    "/weekly-review": "Weekly Review",
    "/job-preparation": "Job Preparation",
    "/applications": "Applications",
    "/saved-jobs": "Saved Jobs",
    "/resumes": "Resumes",
    "/interviews": "Interviews",
    "/projects": "Projects",
    "/settings": "Settings",
    "/profile": "Profile",
    "/creative-calendar": "Creative Calendar",
    "/youtube-studio": "YouTube Studio",
    "/story-studio": "Story Studio",
  };

  const exactTitle =
    pageTitles[location.pathname];

  const fallbackPath = Object.keys(pageTitles)
    .filter(
      (path) =>
        path !== "/" &&
        location.pathname.startsWith(`${path}/`)
    )
    .sort(
      (a, b) => b.length - a.length
    )[0];

  const title =
    exactTitle ||
    pageTitles[fallbackPath] ||
    "TASKBAR";

  const menuOpen =
    sidebarOpen || mobileMainMenuOpen;

  const profileInitial = (
    headerProfile?.name?.trim()?.charAt(0) ||
    "P"
  ).toUpperCase();

  return (
    <header
      className={`taskbar-header ${
        isProfilePage ? "profile-header" : ""
      }`}
    >
      <div className="taskbar-header-left">
        <button
          type="button"
          className="taskbar-header-menu"
          onClick={onMenuToggle}
          aria-label={
            menuOpen
              ? "Close navigation"
              : "Open navigation"
          }
          aria-expanded={menuOpen}
        >
          {menuOpen ? (
            <X size={21} />
          ) : (
            <Menu size={21} />
          )}
        </button>

        <div className="taskbar-header-brand">
          <span
            className="taskbar-header-logo-mark"
            aria-hidden="true"
          >
            <Zap
              size={30}
              fill="currentColor"
            />
          </span>

          <strong>TASKBAR</strong>
          <span>{title}</span>
        </div>
      </div>

      <div className="taskbar-header-right">
        <div className="taskbar-header-page-title">
          {title}
        </div>

        <button
          type="button"
          className="taskbar-header-search"
          aria-label="Search (Ctrl+K)"
          title="Search (Ctrl+K)"
          onClick={() => window.dispatchEvent(new Event(OPEN_SEARCH_EVENT))}
        >
          <Search size={22} />
        </button>

        <NavLink
          to="/reminders"
          className="taskbar-header-notification"
          aria-label="Open reminders"
        >
          <Bell size={25} />

          <span
            className="taskbar-notification-dot"
            aria-hidden="true"
          />
        </NavLink>

        <NavLink
          to="/profile"
          className={`taskbar-header-profile ${
            isProfilePage ? "active" : ""
          }`}
          aria-label="Open profile"
        >
          <span
            className="taskbar-header-avatar"
            aria-hidden="true"
          >
            {headerProfile?.photo ? (
              <img
                src={headerProfile.photo}
                alt=""
              />
            ) : (
              profileInitial
            )}
          </span>

          <span className="taskbar-header-profile-copy">
            <strong>
              {headerProfile?.name?.trim() ||
                "Profile"}
            </strong>
          </span>
        </NavLink>
      </div>
    </header>
  );
}

/* =========================================================
   APP LAYOUT
========================================================= */

function AppLayout() {
  const location = useLocation();

  const [
    sidebarOpen,
    setSidebarOpen,
  ] = useState(() =>
    typeof window !== "undefined"
      ? window.innerWidth >= 701
      : true
  );

  const [
    addMenuOpen,
    setAddMenuOpen,
  ] = useState(false);

  const [
    mobileMoreOpen,
    setMobileMoreOpen,
  ] = useState(false);

  const [
    mobileMainMenuOpen,
    setMobileMainMenuOpen,
  ] = useState(false);

  const [
    mobileMainOpenGroups,
    setMobileMainOpenGroups,
  ] = useState({
    study: false,
    career: false,
    productivity: false,
    wellness: false,
    finance: false,
    insights: false,
    creative: false,
  });

  const [
    openGroups,
    setOpenGroups,
  ] = useState(() => {
    const active = ALL_PAGES.find(
      (page) => page.groupId && location.pathname.startsWith(page.path)
    );
    return active ? { [active.groupId]: true } : {};
  });

  const [favourites, toggleFavourite] = useNavFavourites();

  // Open the group of the page you are on; others stay as you left them.
  useEffect(() => {
    const active = ALL_PAGES.find(
      (page) => page.groupId && location.pathname.startsWith(page.path)
    );
    if (active) {
      setOpenGroups((previous) =>
        previous[active.groupId] ? previous : { ...previous, [active.groupId]: true }
      );
    }
  }, [location.pathname]);

  const isProfilePage =
    location.pathname === "/profile";

  useEffect(() => {
    setMobileMoreOpen(false);
    setAddMenuOpen(false);
    setMobileMainMenuOpen(false);

    setMobileMainOpenGroups({
      study: false,
      career: false,
      productivity: false,
      wellness: false,
      finance: false,
      insights: false,
      creative: false,
    });
  }, [location.pathname]);

  function toggleGroup(groupId) {
    setOpenGroups((previous) => ({
      ...previous,
      [groupId]: !previous[groupId],
    }));
  }

  function toggleMobileMainGroup(groupId) {
    setMobileMainOpenGroups((previous) => ({
      ...previous,
      [groupId]: !previous[groupId],
    }));
  }

  function closeMobileMainMenu() {
    setMobileMainMenuOpen(false);
  }

  function handleHeaderMenuToggle() {
    if (
      typeof window !== "undefined" &&
      window.innerWidth <= 700
    ) {
      setMobileMainMenuOpen(
        (previous) => !previous
      );

      setMobileMoreOpen(false);
      setAddMenuOpen(false);
      return;
    }

    setSidebarOpen(
      (previous) => !previous
    );
  }

  function closeSidebar() {
    if (
      typeof window !== "undefined" &&
      window.innerWidth <= 700
    ) {
      setSidebarOpen(false);
    }
  }

  function toggleMobileMore() {
    setMobileMoreOpen(
      (previous) => !previous
    );
  }

  function closeMobileMore() {
    setMobileMoreOpen(false);
  }

  return (
    <>
      <PageBackground />

      <AppHeader
        isProfilePage={isProfilePage}
        onMenuToggle={handleHeaderMenuToggle}
        sidebarOpen={sidebarOpen}
        mobileMainMenuOpen={mobileMainMenuOpen}
      />

      <MobileMainMenu
        isOpen={mobileMainMenuOpen}
        openGroups={mobileMainOpenGroups}
        onToggleGroup={toggleMobileMainGroup}
        onNavigate={closeMobileMainMenu}
      />

      <MobileMoreMenu
        isOpen={mobileMoreOpen}
        onClose={closeMobileMore}
      />

      <AddActionMenu
        isOpen={addMenuOpen}
        onClose={() => setAddMenuOpen(false)}
      />

      <div
        className={[
          "app-shell",
          sidebarOpen
            ? "sidebar-open"
            : "sidebar-closed",
          isProfilePage
            ? "profile-route-active"
            : "normal-route-active",
        ].join(" ")}
      >
        <aside
          className={`sidebar ${
            sidebarOpen
              ? "sidebar-mobile-open"
              : ""
          }`}
        >
          <div className="sidebar-brand">
            <h1>Taskbar</h1>
            <span>Personal Dashboard</span>
          </div>

          <nav className="sidebar-nav">
            {favourites.length > 0 && (
              <div className="sidebar-favourites">
                <p className="sidebar-favourites-title">
                  <Star size={13} /> Favourites
                </p>
                {favourites
                  .map((path) => ALL_PAGES.find((page) => page.path === path))
                  .filter(Boolean)
                  .map(({ label, path, icon: Icon }) => (
                    <NavLink
                      key={`fav-${path}`}
                      to={path}
                      className={({ isActive }) =>
                        `sidebar-link sidebar-sub-link ${isActive ? "active" : ""}`
                      }
                      onClick={closeSidebar}
                    >
                      <Icon size={17} />
                      <span>{label}</span>
                    </NavLink>
                  ))}
              </div>
            )}

            {desktopNavigation.map((item) => {
              if (item.type === "single") {
                const Icon = item.icon;

                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.path === "/"}
                    className={({ isActive }) =>
                      `sidebar-link ${
                        isActive ? "active" : ""
                      }`
                    }
                    onClick={closeSidebar}
                  >
                    <Icon size={19} />
                    <span>{item.label}</span>
                  </NavLink>
                );
              }

              return (
                <SidebarGroup
                  key={item.id}
                  group={item}
                  isOpen={openGroups[item.id]}
                  onToggle={toggleGroup}
                  onNavigate={closeSidebar}
                  favourites={favourites}
                  onToggleFavourite={toggleFavourite}
                />
              );
            })}
          </nav>
        </aside>

        <main
          className={`main-content ${
            isProfilePage
              ? "profile-main-content"
              : "normal-main-content"
          }`}
        >
          <Suspense fallback={<div className="page-loading" role="status">Loading…</div>}>
          <Routes>
            {/* HOME */}

            <Route
              path="/"
              element={<Home />}
            />

            {/* STUDY */}

            <Route
              path="/learning"
              element={<Learning />}
            />

            <Route
              path="/assessments"
              element={<Assessments />}
            />

            <Route
              path="/study-sessions"
              element={<StudySessions />}
            />

            {/* PRODUCTIVITY */}

            <Route
              path="/todo-list"
              element={<TodoList />}
            />

            <Route
              path="/goals"
              element={<Goals />}
            />

            <Route
              path="/quick-notes"
              element={<QuickNotes />}
            />

            <Route
              path="/reminders"
              element={<Reminders />}
            />

            <Route
              path="/quick-tasks"
              element={<QuickTasks />}
            />

            <Route
              path="/daily-targets"
              element={<DailyTargets />}
            />

            {/* WELLNESS */}

            <Route
              path="/water"
              element={<Water />}
            />

            <Route
              path="/activities"
              element={<Activities />}
            />

            <Route
              path="/challenges"
              element={<Challenges />}
            />

            {/* CREATIVE STUDIOS */}

            <Route
              path="/youtube-studio"
              element={<YouTubeStudio />}
            />

            <Route
              path="/story-studio"
              element={<StoryStudio />}
            />

            <Route
              path="/creative-calendar"
              element={<CreativeCalendar />}
            />

            {/* EXISTING CALENDAR */}

            <Route
              path="/calendar"
              element={<CalendarView />}
            />

            {/* INSIGHTS AND REVIEWS */}

            <Route
              path="/insights"
              element={<Reports />}
            />

            <Route
              path="/reports"
              element={<Reports />}
            />

            <Route
              path="/daily-review"
              element={<DailyReviewRoute />}
            />

            <Route
              path="/weekly-review"
              element={<WeeklyReview />}
            />

            {/* PROFILE AND SETTINGS */}

            <Route
              path="/profile"
              element={<Profile />}
            />

            <Route
              path="/settings"
              element={<Settings />}
            />

            {/* CAREER */}

            <Route
              path="/career"
              element={
                <Navigate
                  to="/job-preparation"
                  replace
                />
              }
            />

            <Route
              path="/job-preparation"
              element={<JobPreparation />}
            />

            <Route
              path="/applications"
              element={<Applications />}
            />

            <Route
              path="/saved-jobs"
              element={<SavedJobs />}
            />

            <Route
              path="/resumes"
              element={<Resumes />}
            />

            <Route
              path="/interviews"
              element={<Interviews />}
            />

            <Route
              path="/projects"
              element={<Projects />}
            />

            {/* FINANCE */}

            <Route
              path="/finance"
              element={
                <Navigate
                  to="/income"
                  replace
                />
              }
            />

            <Route
              path="/income"
              element={<Income />}
            />

            <Route
              path="/expenses"
              element={<Expenses />}
            />

            <Route
              path="/budget"
              element={<Budget />}
            />

            <Route
              path="/health"
              element={<Health />}
            />

            <Route
              path="/today"
              element={<Today />}
            />

            <Route
              path="/cards"
              element={<Cards />}
            />

            <Route
              path="/savings"
              element={<Savings />}
            />
          </Routes>
          </Suspense>
        </main>
      </div>

      <CommandPalette pages={SEARCH_PAGES} />

      <HomeWidgetSync />

      <MobileBottomNavigation
        onMore={toggleMobileMore}
        moreOpen={mobileMoreOpen}
        onAdd={() =>
          setAddMenuOpen(
            (previous) => !previous
          )
        }
        addOpen={addMenuOpen}
      />
    </>
  );
}

/* =========================================================
   PIN GATE
========================================================= */

function PinGate() {
  const { user } = useAuth();

  const [
    pinState,
    setPinState,
  ] = useState("checking");

  useEffect(() => {
    let cancelled = false;

    async function checkPin() {
      if (!user) {
        return;
      }

      setPinState("checking");

      try {
        const pinStatus =
          await getPinStatus();

        if (cancelled) {
          return;
        }

        if (!pinStatus.exists) {
          setPinState("setup");
        } else if (!pinStatus.enabled) {
          setPinState("unlocked");
        } else {
          setPinState("locked");
        }
      } catch (error) {
        console.error(
          "PIN status check failed:",
          error
        );

        if (!cancelled) {
          setPinState("setup");
        }
      }
    }

    checkPin();

    return () => {
      cancelled = true;
    };
  }, [user]);

  if (pinState === "checking") {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0f0f0f",
          color: "#ffffff",
          fontSize: "18px",
        }}
      >
        Loading Taskbar...
      </div>
    );
  }

  if (pinState === "setup") {
    return (
      <PinSetup
        onComplete={() =>
          setPinState("unlocked")
        }
      />
    );
  }

  if (pinState === "locked") {
    return (
      <PinLock
        onSuccess={() =>
          setPinState("unlocked")
        }
        onForgotPin={() =>
          setPinState("forgot")
        }
      />
    );
  }

  if (pinState === "forgot") {
    return (
      <ForgotPin
        onBack={() =>
          setPinState("locked")
        }
        onComplete={() =>
          setPinState("locked")
        }
      />
    );
  }

  return (
    <>
      <DailyReportManager />
      <SmartNotificationManager />
      <AppLayout />
    </>
  );
}

/* =========================================================
   PROTECTED APP
========================================================= */

function ProtectedApp() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0f0f0f",
          color: "#ffffff",
          fontSize: "18px",
        }}
      >
        Loading Taskbar...
      </div>
    );
  }

  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
      />
    );
  }

  return <PinGate />;
}

/* =========================================================
   MAIN APP
========================================================= */

function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <Routes>
          <Route
            path="/login"
            element={<Login />}
          />

          <Route
            path="/*"
            element={<ProtectedApp />}
          />
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default App;