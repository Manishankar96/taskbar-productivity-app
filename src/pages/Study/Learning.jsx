import { useEffect, useMemo, useState } from "react";
import { getTopics, saveTopics } from "../../utils/db";
import Modal from "../../components/common/Modal";
import { ROADMAP_KEY, ROADMAP_TOPIC_COUNT, buildRoadmapTopics } from "../../data/pythonFullStackRoadmap";

import {
  BookOpen,
  CheckCircle,
  Clock,
  Circle,
  ListTodo,
  Plus,
  X,
  Pencil,
  Trash2,
  Route,
} from "lucide-react";

import {
  calculatePercentage,
  getTodayLocalDateKey,
  formatMinutes,
} from "../../utils/calculations";

const INITIAL_TOPICS = [
  {
    id: 1,
    skill: "Java",
    name: "Collections",
    status: "completed",
    timeSpent: 90,
    plannedDate: "",
    completedAt: getTodayLocalDateKey(),
  },
  {
    id: 2,
    skill: "Java",
    name: "Exception Handling",
    status: "completed",
    timeSpent: 60,
    plannedDate: "",
    completedAt: getTodayLocalDateKey(),
  },
  {
    id: 3,
    skill: "Java",
    name: "Java 8 Features",
    status: "in-progress",
    timeSpent: 30,
    plannedDate: "",
  },
  {
    id: 4,
    skill: "Java",
    name: "Multithreading",
    status: "remaining",
    timeSpent: 0,
    plannedDate: "",
  },

  {
    id: 5,
    skill: "SQL",
    name: "Joins",
    status: "completed",
    timeSpent: 45,
    plannedDate: "",
    completedAt: getTodayLocalDateKey(),
  },
  {
    id: 6,
    skill: "SQL",
    name: "Subqueries",
    status: "completed",
    timeSpent: 40,
    plannedDate: "",
    completedAt: getTodayLocalDateKey(),
  },
  {
    id: 7,
    skill: "SQL",
    name: "Normalization",
    status: "remaining",
    timeSpent: 0,
    plannedDate: "",
  },

  {
    id: 8,
    skill: "Spring",
    name: "IoC",
    status: "remaining",
    timeSpent: 0,
    plannedDate: "",
  },
  {
    id: 9,
    skill: "Spring",
    name: "Dependency Injection",
    status: "remaining",
    timeSpent: 0,
    plannedDate: "",
  },
  {
    id: 10,
    skill: "Spring",
    name: "Spring Beans",
    status: "remaining",
    timeSpent: 0,
    plannedDate: "",
  },

  {
    id: 11,
    skill: "React",
    name: "Components",
    status: "future",
    timeSpent: 0,
    plannedDate: "",
  },
  {
    id: 12,
    skill: "React",
    name: "Props and State",
    status: "future",
    timeSpent: 0,
    plannedDate: "",
  },
];

const LEARNING_INITIALIZED_KEY =
  "taskbar-learning-initialized";

const HISTORY_CATEGORY = "Learning";
const HISTORY_DELAY_DAYS = 2;
const HISTORY_DELAY_MS =
  HISTORY_DELAY_DAYS * 24 * 60 * 60 * 1000;

function getCompletedTimestamp(topic) {
  if (!topic?.completedAtTimestamp && !topic?.completedAt) {
    return null;
  }

  const value =
    topic.completedAtTimestamp ||
    `${topic.completedAt}T00:00:00`;

  const timestamp = new Date(value).getTime();

  return Number.isNaN(timestamp) ? null : timestamp;
}

function isReadyForHistory(topic) {
  if (topic?.status !== "completed") {
    return false;
  }

  const completedTimestamp =
    getCompletedTimestamp(topic);

  if (!completedTimestamp) {
    return false;
  }

  return (
    Date.now() - completedTimestamp >=
    HISTORY_DELAY_MS
  );
}

function isVisibleInLearning(
  topic,
  now = Date.now()
) {
  if (topic?.status !== "completed") {
    return true;
  }

  if (!getCompletedTimestamp(topic)) {
    return true;
  }

  return (
    now -
      getCompletedTimestamp(topic) <
    HISTORY_DELAY_MS
  );
}

function Learning() {
  const [topics, setTopics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [historyNow, setHistoryNow] = useState(Date.now());

  const [filter, setFilter] = useState("all");
  const [skillQuery, setSkillQuery] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [addingRoadmap, setAddingRoadmap] = useState(false);
  const [editingTopic, setEditingTopic] =
    useState(null);

  const [topicForm, setTopicForm] = useState({
    name: "",
    skill: "",
    status: "remaining",
    timeSpent: 0,
    plannedDate: "",
  });

  // ========================================
  // LOAD TOPICS FROM FIREBASE
  // ========================================

  useEffect(() => {
    async function loadTopics() {
      try {
        const savedTopics = await getTopics();

        /*
          An empty Firestore collection can mean
          the user intentionally deleted all topics.

          Therefore we do not use an empty array
          as the first-time setup signal.

          A local initialization flag is used only
          to determine whether starter topics have
          already been created.
        */

        const initialized =
          localStorage.getItem(
            LEARNING_INITIALIZED_KEY
          ) === "true";

        if (savedTopics.length > 0) {
          /*
            Existing Firebase data always wins.

            Completed topics stay in the Learning page
            for 2 days. After 2 days they are eligible
            for History.

            The topic is never removed from Firebase.
          */

          const normalizedTopics = savedTopics.map((topic) => {
            if (topic.status !== "completed") {
              return topic;
            }

            return {
              ...topic,
              historyCategory:
                topic.historyCategory || HISTORY_CATEGORY,
              completedAtTimestamp:
                topic.completedAtTimestamp ||
                (topic.completedAt
                  ? new Date(
                      `${topic.completedAt}T00:00:00`
                    ).toISOString()
                  : new Date().toISOString()),
            };
          });

          const needsHistoryMigration =
            normalizedTopics.some(
              (topic, index) =>
                topic.status === "completed" &&
                (
                  !savedTopics[index].historyCategory ||
                  !savedTopics[index].completedAtTimestamp
                )
            );

          if (needsHistoryMigration) {
            await saveTopics(normalizedTopics);
          }

          setTopics(normalizedTopics);

          if (!initialized) {
            localStorage.setItem(
              LEARNING_INITIALIZED_KEY,
              "true"
            );
          }
        } else if (!initialized) {
          /*
            Genuine first-time setup.

            Create starter topics once.
          */

          const starterTopics =
            INITIAL_TOPICS.map((topic) => ({
              ...topic,
            }));

          await saveTopics(starterTopics);

          setTopics(starterTopics);

          localStorage.setItem(
            LEARNING_INITIALIZED_KEY,
            "true"
          );
        } else {
          /*
            Initialized + empty Firebase collection
            means the user intentionally removed all
            topics.

            Keep the list empty.
          */

          setTopics([]);
        }
      } catch (error) {
        console.error(
          "Failed to load topics:",
          error
        );

        /*
          Do not recreate starter data when
          Firebase loading fails.
        */

        setTopics([]);
      } finally {
        setLoading(false);
      }
    }

    loadTopics();
  }, []);

  // ========================================
  // 2-DAY HISTORY TIMER
  // ========================================

  useEffect(() => {
    const interval = setInterval(() => {
      setHistoryNow(Date.now());
    }, 60 * 1000);

    return () => clearInterval(interval);
  }, []);

  // ========================================
  // STATISTICS
  // ========================================

  const stats = useMemo(() => {
    const trackableTopics = topics.filter(
      (topic) => topic.status !== "future"
    );

    const completed = trackableTopics.filter(
      (topic) => topic.status === "completed"
    ).length;

    const inProgress = trackableTopics.filter(
      (topic) => topic.status === "in-progress"
    ).length;

    const remaining = trackableTopics.filter(
      (topic) => topic.status === "remaining"
    ).length;

    const future = topics.filter(
      (topic) => topic.status === "future"
    ).length;

    return {
      total: trackableTopics.length,
      completed,
      inProgress,
      remaining,
      future,
      progress: calculatePercentage(
        completed,
        trackableTopics.length
      ),
    };
  }, [topics]);

  // ========================================
  // FILTER
  // ========================================

  const filteredTopics =
    topics
      // "Completed" must show all completed topics so old completed
      // topics can still be opened, edited, or permanently deleted.
      .filter((topic) =>
        filter === "completed"
          ? topic.status === "completed"
          : isVisibleInLearning(topic, historyNow)
      )
      .filter(
        (topic) =>
          filter === "all" ||
          topic.status === filter
      )
      .filter((topic) =>
        skillQuery.trim() === ""
          ? true
          : topic.skill
              .toLowerCase()
              .includes(
                skillQuery
                  .trim()
                  .toLowerCase()
              ) ||
            topic.name
              .toLowerCase()
              .includes(
                skillQuery
                  .trim()
                  .toLowerCase()
              )
      );

  // ========================================
  // SKILL PROGRESS
  // ========================================

  const skillProgress = useMemo(() => {
    const map = new Map();

    topics
      .filter((topic) => topic.status !== "future")
      .forEach((topic) => {
      if (!map.has(topic.skill)) {
        map.set(topic.skill, {
          skill: topic.skill,
          total: 0,
          completed: 0,
          timeSpent: 0,
        });
      }

      const entry = map.get(topic.skill);

      entry.total += 1;

      if (
        topic.status ===
        "completed"
      ) {
        entry.completed += 1;
      }

      entry.timeSpent +=
        Number(topic.timeSpent) || 0;
    });

    return Array.from(map.values())
      .map((entry) => ({
        ...entry,
        progress:
          calculatePercentage(
            entry.completed,
            entry.total
          ),
      }))
      .sort(
        (a, b) =>
          b.total - a.total
      );
  }, [topics]);

  // ========================================
  // OPEN ADD FORM
  // ========================================

  function openAddForm() {
    setEditingTopic(null);

    setTopicForm({
      name: "",
      skill: "",
      status: "remaining",
      timeSpent: 0,
      plannedDate: "",
    });

    setShowForm(true);
  }

  // ========================================
  // OPEN EDIT FORM
  // ========================================

  function openEditForm(topic) {
    setEditingTopic(topic);

    setTopicForm({
      name: topic.name,
      skill: topic.skill,
      status: topic.status,
      timeSpent:
        topic.timeSpent || 0,
      plannedDate:
        topic.plannedDate ||
        topic.date ||
        "",
    });

    setShowForm(true);
  }

  // ========================================
  // CLOSE FORM
  // ========================================

  function closeForm() {
    setShowForm(false);
    setEditingTopic(null);
  }

  // ========================================
  // SAVE ADD / EDIT
  // ========================================

  async function handleSubmit(event) {
    event.preventDefault();

    if (
      !topicForm.name.trim() ||
      !topicForm.skill.trim()
    ) {
      return;
    }

    let updatedTopics;
    let changedTopic;

    const timeSpent = Math.max(
      0,
      Number(topicForm.timeSpent) || 0
    );

    // ========================================
    // EDIT
    // ========================================

    if (editingTopic) {
      const wasCompleted =
        editingTopic.status ===
        "completed";

      const nowCompleted =
        topicForm.status ===
        "completed";

      const existingTopic =
        topics.find(
          (topic) =>
            topic.id ===
            editingTopic.id
        );

      if (!existingTopic) {
        return;
      }

      changedTopic = {
        ...existingTopic,

        name:
          topicForm.name.trim(),

        skill:
          topicForm.skill.trim(),

        status:
          topicForm.status,

        timeSpent,

        plannedDate:
          topicForm.plannedDate,

        updatedAt:
          new Date().toISOString(),
      };

      /*
        IMPORTANT:

        Never send completedAt: undefined
        to Firestore.

        If the topic is completed, keep its
        existing completion date or create
        today's date.

        If it is not completed, simply do
        not add completedAt to the object.
      */

      if (nowCompleted) {
        const completedAt =
          wasCompleted && existingTopic.completedAt
            ? existingTopic.completedAt
            : getTodayLocalDateKey();

        changedTopic.completedAt = completedAt;
        changedTopic.historyCategory = HISTORY_CATEGORY;

        if (
          wasCompleted &&
          existingTopic.completedAtTimestamp
        ) {
          changedTopic.completedAtTimestamp =
            existingTopic.completedAtTimestamp;
        } else {
          changedTopic.completedAtTimestamp =
            new Date().toISOString();
        }
      } else {
        delete changedTopic.completedAt;
        delete changedTopic.completedAtTimestamp;
        delete changedTopic.historyCategory;
      }

      updatedTopics = topics.map(
        (topic) =>
          topic.id ===
          editingTopic.id
            ? changedTopic
            : topic
      );
    }

    // ========================================
    // ADD
    // ========================================

    else {
      changedTopic = {
        id: Date.now(),

        name:
          topicForm.name.trim(),

        skill:
          topicForm.skill.trim(),

        status:
          topicForm.status,

        timeSpent,

        plannedDate:
          topicForm.plannedDate,

        updatedAt:
          new Date().toISOString(),
      };

      /*
        IMPORTANT FIRESTORE FIX:

        Do not use:

        completedAt: undefined

        Firestore rejects undefined values.

        Only add completedAt when the topic
        is actually completed.
      */

      if (
        topicForm.status ===
        "completed"
      ) {
        changedTopic.completedAt =
          getTodayLocalDateKey();
        changedTopic.completedAtTimestamp =
          new Date().toISOString();
        changedTopic.historyCategory =
          HISTORY_CATEGORY;
      }

      updatedTopics = [
        ...topics,
        changedTopic,
      ];
    }

    // ========================================
    // SAVE TO FIREBASE
    // ========================================

    try {
      await saveTopics(
        updatedTopics
      );

      setTopics(
        updatedTopics
      );

      localStorage.setItem(
        LEARNING_INITIALIZED_KEY,
        "true"
      );

      closeForm();
    } catch (error) {
      console.error(
        "Failed to save topic:",
        error
      );

      alert(
        `Failed to save topic.\n\n${
          error?.message ||
          "Please try again."
        }`
      );
    }
  }

  // ========================================
  // DELETE TOPIC
  // ========================================

  async function deleteTopic(topic) {
    const confirmed =
      window.confirm(
        `Delete "${topic.name}"?\n\nThis topic will be permanently removed.`
      );

    if (!confirmed) {
      return;
    }

    const updatedTopics =
      topics.filter(
        (item) =>
          item.id !== topic.id
      );

    try {
      /*
        saveTopics() replaces the Firebase
        topics collection with the updated list.

        Therefore the deleted topic is removed
        from Firestore as well.
      */

      await saveTopics(
        updatedTopics
      );

      setTopics(
        updatedTopics
      );

      localStorage.setItem(
        LEARNING_INITIALIZED_KEY,
        "true"
      );
    } catch (error) {
      console.error(
        "Failed to delete topic:",
        error
      );

      alert(
        `Failed to delete topic.\n\n${
          error?.message ||
          "Please try again."
        }`
      );
    }
  }

  // ========================================
  // UPDATE STATUS
  // ========================================

  async function updateTopicStatus(
    id,
    newStatus
  ) {
    const updatedTopics =
      topics.map((topic) => {
        if (topic.id !== id) {
          return topic;
        }

        const updatedTopic = {
          ...topic,

          status:
            newStatus,

          updatedAt:
            new Date().toISOString(),
        };

        /*
          IMPORTANT:

          Do not store undefined in Firestore.
        */

        if (
          newStatus ===
          "completed"
        ) {
          updatedTopic.completedAt =
            topic.completedAt ||
            getTodayLocalDateKey();

          updatedTopic.historyCategory =
            HISTORY_CATEGORY;

          updatedTopic.completedAtTimestamp =
            topic.completedAtTimestamp ||
            new Date().toISOString();
        } else {
          delete updatedTopic.completedAt;
          delete updatedTopic.completedAtTimestamp;
          delete updatedTopic.historyCategory;
        }

        return updatedTopic;
      });

    try {
      await saveTopics(
        updatedTopics
      );

      setTopics(
        updatedTopics
      );

      localStorage.setItem(
        LEARNING_INITIALIZED_KEY,
        "true"
      );
    } catch (error) {
      console.error(
        "Failed to update topic status:",
        error
      );

      alert(
        `Failed to update topic.\n\n${
          error?.message ||
          "Please try again."
        }`
      );
    }
  }

  // ========================================
  // PYTHON FULL STACK ROADMAP
  // ========================================

  const missingRoadmapTopics = useMemo(
    () => (loading ? [] : buildRoadmapTopics(topics)),
    [topics, loading]
  );

  async function addRoadmap() {
    const added = buildRoadmapTopics(topics);
    if (added.length === 0 || addingRoadmap) return;

    const ok = window.confirm(
      `Add ${added.length} Python Full Stack topics to Learning?\n\nThey start as "Remaining". Topics you already have are skipped.`
    );
    if (!ok) return;

    setAddingRoadmap(true);
    const updatedTopics = [...topics, ...added];

    try {
      await saveTopics(updatedTopics);
      setTopics(updatedTopics);
      localStorage.setItem(LEARNING_INITIALIZED_KEY, "true");
    } catch (error) {
      console.error("Failed to add roadmap:", error);
      alert(`Failed to add the roadmap.\n\n${error?.message || "Please try again."}`);
    } finally {
      setAddingRoadmap(false);
    }
  }

  // ========================================
  // LOADING
  // ========================================

  if (loading) {
    return (
      <div className="learning-page">

        <h1>
          📚 Learning
        </h1>

        <p>
          Loading topics...
        </p>

      </div>
    );
  }

  // ========================================
  // UI
  // ========================================

  return (
    <div className="learning-page">

      {/* ==================================
          HEADER
      ================================== */}

      <div
        className="page-header"
        style={{
          position: "relative",
          zIndex: 1000,
        }}
      >

        <div>

          <h1>
            📚 Learning
          </h1>

          <p>
            Track your skills,
            topics and learning
            progress.
          </p>

        </div>

        {/* ==================================
            ADD TOPIC BUTTON
        ================================== */}

        <div className="learning-header-actions">
        {missingRoadmapTopics.length > 0 && (
          <button
            type="button"
            className="secondary-button learning-roadmap-button"
            onClick={addRoadmap}
            disabled={addingRoadmap}
            title={`Adds ${missingRoadmapTopics.length} of ${ROADMAP_TOPIC_COUNT} topics`}
          >
            <Route size={18} />
            {addingRoadmap
              ? "Adding…"
              : !topics.some((topic) => topic.roadmap === ROADMAP_KEY)
                ? "Add Python Full Stack roadmap"
                : `Add ${missingRoadmapTopics.length} missing roadmap topics`}
          </button>
        )}

        <button
          type="button"
          className="add-topic-button"
          onClick={openAddForm}
          onMouseDown={(event) => {
            event.stopPropagation();
          }}
          style={{
            position: "relative",
            zIndex: 9999,
            pointerEvents: "auto",
            cursor: "pointer",
          }}
        >

          <Plus size={18} />

          Add Topic

        </button>
        </div>

      </div>

      {/* ==================================
          ADD / EDIT FORM
      ================================== */}

      {showForm && (
        <Modal
          isOpen={showForm}
          onClose={closeForm}
          showCloseButton={false}
          className="learning-form-modal"
        >
          <section className="add-topic-card">
<div className="add-topic-header">

            <h2>
              {editingTopic
                ? "Edit Topic"
                : "Add New Topic"}
            </h2>

            <button
              type="button"
              className="close-button"
              onClick={closeForm}
            >

              <X size={20} />

            </button>

          </div>

          <form
            onSubmit={handleSubmit}
          >

            {/* TOPIC NAME */}

            <div className="form-group">

              <label>
                Topic Name
              </label>

              <input
                type="text"
                placeholder="Example: Spring MVC"
                value={
                  topicForm.name
                }
                onChange={(event) =>
                  setTopicForm({
                    ...topicForm,
                    name:
                      event.target
                        .value,
                  })
                }
              />

            </div>

            {/* SKILL */}

            <div className="form-group">

              <label>
                Skill
              </label>

              <input
                type="text"
                placeholder="Example: Spring"
                value={
                  topicForm.skill
                }
                onChange={(event) =>
                  setTopicForm({
                    ...topicForm,
                    skill:
                      event.target
                        .value,
                  })
                }
              />

            </div>

            {/* STATUS */}

            <div className="form-group">

              <label>
                Status
              </label>

              <select
                value={
                  topicForm.status
                }
                onChange={(event) =>
                  setTopicForm({
                    ...topicForm,
                    status:
                      event.target
                        .value,
                  })
                }
              >

                <option value="remaining">
                  Remaining
                </option>

                <option value="in-progress">
                  In Progress
                </option>

                <option value="completed">
                  Completed
                </option>

                <option value="future">
                  Future
                </option>

              </select>

            </div>

            {/* TIME SPENT */}

            <div className="form-group">

              <label>
                Time Spent
                (minutes)
              </label>

              <input
                type="number"
                min="0"
                placeholder="0"
                value={
                  topicForm.timeSpent
                }
                onChange={(event) =>
                  setTopicForm({
                    ...topicForm,
                    timeSpent:
                      event.target
                        .value,
                  })
                }
              />

            </div>

            {/* PLANNED DATE */}

            <div
              className="form-group"
              style={{
                minWidth: 0,
                display: "block",
              }}
            >

              <label
                htmlFor="learning-planned-date"
                style={{
                  display: "block",
                  marginBottom: "8px",
                }}
              >
                Planned Date
              </label>

              <input
                id="learning-planned-date"
                type="date"
                value={
                  topicForm.plannedDate
                }
                onChange={(event) =>
                  setTopicForm({
                    ...topicForm,
                    plannedDate:
                      event.target
                        .value,
                  })
                }
              />

            </div>

            {/* SAVE TOPIC */}

            <button
              type="submit"
              className="save-topic-button"
            >

              {editingTopic
                ? "Save Changes"
                : "Add Topic"}

            </button>

          </form>

        </section>
        </Modal>
      )}

      {/* ==================================
          OVERALL PROGRESS
      ================================== */}

      <section className="learning-overview">

        <div className="learning-progress-header">

          <div>

            <span>
              Overall Learning
              Progress
            </span>

            <h2>
              {stats.progress}%
            </h2>

          </div>

          <BookOpen size={40} />

        </div>

        <div className="progress-bar large">

          <div
            className="progress-fill"
            style={{
              width:
                `${stats.progress}%`,
            }}
          />

        </div>

        <p>
          {stats.completed} of {stats.total} topics completed
        </p>

        {stats.progress === 100 && stats.total > 0 && (
          <p>
            🎉 All topics completed!
          </p>
        )}

      </section>

      {/* ==================================
          STATISTICS
      ================================== */}

      <section className="learning-stats">

        <div className="learning-stat">

          <CheckCircle
            size={25}
          />

          <span>
            Completed
          </span>

          <strong>
            {stats.completed}
          </strong>

        </div>

        <div className="learning-stat">

          <Clock size={25} />

          <span>
            In Progress
          </span>

          <strong>
            {stats.inProgress}
          </strong>

        </div>

        <div className="learning-stat">

          <ListTodo
            size={25}
          />

          <span>
            Remaining
          </span>

          <strong>
            {stats.remaining}
          </strong>

        </div>

        <div className="learning-stat">

          <Circle size={25} />

          <span>
            Future
          </span>

          <strong>
            {stats.future}
          </strong>

        </div>

      </section>

      {/* ==================================
          SKILL PROGRESS
      ================================== */}

      {skillProgress.length > 0 && (
        <section className="learning-section skill-progress-section">

          <div className="topic-header">

            <div>

              <h2>
                Skill Progress
              </h2>

              <p>
                How far along
                each skill is.
              </p>

            </div>

          </div>

          <div className="skill-progress-list">

            {skillProgress.map(
              (skill) => (

                <div
                  className="skill-progress-row"
                  key={skill.skill}
                >

                  <div className="skill-progress-info">

                    <strong>
                      {skill.skill}
                    </strong>

                    <span>

                      {skill.completed}
                      /
                      {skill.total}
                      {" "}
                      topics

                      {skill.timeSpent >
                        0 &&
                        ` • ${formatMinutes(
                          skill.timeSpent
                        )} spent`}

                    </span>

                  </div>

                  <div className="skill-progress-bar-wrap">

                    <div className="progress-bar">

                      <div
                        className="progress-fill"
                        style={{
                          width:
                            `${skill.progress}%`,
                        }}
                      />

                    </div>

                    <span className="skill-progress-percent">

                      {skill.progress}%

                    </span>

                  </div>

                </div>

              )
            )}

          </div>

        </section>
      )}

      {/* ==================================
          TOPIC TRACKER
      ================================== */}

      <section className="learning-section">

        <div className="topic-header">

          <div>

            <h2>
              Topic Tracker
            </h2>

            <p>
              Manage your
              learning topics.
            </p>

          </div>

          {/* SEARCH */}

          <input
            type="text"
            className="skill-search-input"
            placeholder="Search by skill or topic..."
            value={
              skillQuery
            }
            onChange={(event) =>
              setSkillQuery(
                event.target
                  .value
              )
            }
          />

          {/* FILTER */}

          <select
            value={filter}
            onChange={(event) =>
              setFilter(
                event.target
                  .value
              )
            }
          >

            <option value="all">
              Active & Recently Completed
            </option>

            <option value="completed">
              Completed (All)
            </option>

            <option value="in-progress">
              In Progress
            </option>

            <option value="remaining">
              Remaining
            </option>

            <option value="future">
              Future
            </option>

          </select>

        </div>

        {/* ==================================
            TOPIC LIST
        ================================== */}

        <div className="topic-list">

          {filteredTopics.map(
            (topic) => (

              <div
                className="topic-row"
                key={topic.id}
              >

                <div className="topic-information">

                  <strong>
                    {topic.name}
                  </strong>

                  <span>

                    {topic.skill}

                    {topic.timeSpent >
                      0 &&
                      ` • ${formatMinutes(
                        topic.timeSpent
                      )}`}

                    {topic.plannedDate &&
                      ` • Planned: ${new Date(
                        `${topic.plannedDate}T00:00:00`
                      ).toLocaleDateString(
                        "en-IN"
                      )}`}

                  </span>

                </div>

                <div className="topic-actions">

                  {/* STATUS */}

                  <select
                    value={
                      topic.status
                    }
                    onChange={(event) =>
                      updateTopicStatus(
                        topic.id,
                        event.target
                          .value
                      )
                    }
                  >

                    <option value="completed">
                      Completed
                    </option>

                    <option value="in-progress">
                      In Progress
                    </option>

                    <option value="remaining">
                      Remaining
                    </option>

                    <option value="future">
                      Future
                    </option>

                  </select>

                  {/* EDIT */}

                  <button
                    type="button"
                    className="edit-button"
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      openEditForm(topic);
                    }}
                    onMouseDown={(event) => {
                      event.stopPropagation();
                    }}
                    title="Edit topic"
                  >

                    <Pencil
                      size={17}
                    />

                  </button>

                  {/* DELETE */}

                  <button
                    type="button"
                    className="delete-button"
                    onClick={() =>
                      deleteTopic(
                        topic
                      )
                    }
                    title="Delete topic"
                  >

                    <Trash2
                      size={17}
                    />

                  </button>

                </div>

              </div>

            )
          )}

          {filteredTopics.length ===
            0 && (

            <p className="empty-topics">
              No topics found.
            </p>

          )}

        </div>

      </section>

    </div>
  );
}

export default Learning;