// Shared workflows, date helpers, and calendar logic.
// This file does not write anything to Firebase.

export const CHANNELS = [
  { id: "channel-1", name: "YouTube Channel 1" },
  { id: "channel-2", name: "YouTube Channel 2" },
  { id: "channel-3", name: "YouTube Channel 3" },
];

export const VIDEO_STAGES = [
  "Idea Ready",
  "Voice-over",
  "Editing",
  "Ready",
  "Published",
];

export const STORY_STAGES = [
  "Idea",
  "Started",
  "In Progress",
  "Completed",
  "Ready to Publish",
  "Published",
];

export const COLLECTIONS = {
  videos: "creativeVideos",
  stories: "creativeStories",
  settings: "creativeSettings",
  legacy: "creativeCalendarEvents",
  tasks: "todoList",
};

// Return a local date as YYYY-MM-DD.
export const dateKey = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(date.getDate()).padStart(2, "0")}`;

// Read and validate a YYYY-MM-DD date.
export function parseDay(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) {
    return null;
  }

  const [year, month, day] = value.split("-").map(Number);

  const date = new Date(year, month - 1, day, 12);

  return dateKey(date) === value ? date : null;
}

export function displayDate(value) {
  const date = parseDay(value);

  return date
    ? date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "Not scheduled";
}

// Only allow normal website links.
export function safeLink(value) {
  try {
    const url = new URL(value);

    return ["http:", "https:"].includes(url.protocol)
      ? url.href
      : "";
  } catch {
    return "";
  }
}

// Keep channel IDs unchanged when channel names are edited.
export function getChannels(settings = []) {
  const custom =
    settings.find((item) => item.id === "channels")?.channels || [];

  return CHANNELS.map((channel) => ({
    ...channel,
    name:
      custom
        .find((item) => item.id === channel.id)
        ?.name?.trim() || channel.name,
  }));
}

// Create the initial form values for a video or story.
export function newCreativeItem(
  kind,
  channelId = CHANNELS[0].id
) {
  const status = kind === "youtube" ? "Idea Ready" : "Idea";

  return {
    title: "",
    channelId: kind === "youtube" ? channelId : "",
    status,
    editor: "",
    notes: "",
    link: "",
    plannedPublishDate: "",
    milestones: {
      [status]: dateKey(),
    },
  };
}

// Changing status records today's date if that stage has no date.
// Existing stage dates are preserved.
export function changeStage(item, status, today = dateKey()) {
  return {
    ...item,
    status,
    milestones: {
      ...item.milestones,
      [status]: item.milestones?.[status] || today,
    },
  };
}

export function validateItem(item, kind) {
  if (!item.title?.trim()) {
    return "Enter a title.";
  }

  const stages =
    kind === "youtube" ? VIDEO_STAGES : STORY_STAGES;

  if (!stages.includes(item.status)) {
    return "Choose a valid status.";
  }

  if (
    kind === "youtube" &&
    !CHANNELS.some((channel) => channel.id === item.channelId)
  ) {
    return "Choose a channel.";
  }

  if (item.link?.trim() && !safeLink(item.link.trim())) {
    return "Use a complete http:// or https:// link.";
  }

  if (
    item.plannedPublishDate &&
    !parseDay(item.plannedPublishDate)
  ) {
    return "Choose a valid planned publishing date.";
  }

  for (const value of Object.values(item.milestones || {})) {
    if (value && !parseDay(value)) {
      return "Choose valid activity dates.";
    }
  }

  if (!parseDay(item.milestones?.[item.status])) {
    return "Set a date for the current status.";
  }

  if (
    item.milestones?.Published &&
    item.milestones.Published > dateKey()
  ) {
    return (
      "Actual publishing date cannot be in the future. " +
      "Use the planned publishing date instead."
    );
  }

  return "";
}

// A story can appear in more than one section,
// while still being saved as one record.
export function inStorySection(
  item,
  section,
  today = dateKey()
) {
  if (section === "ideas") {
    return item.status === "Idea";
  }

  if (section === "current") {
    return !["Idea", "Published"].includes(item.status);
  }

  if (section === "upcoming") {
    return (
      item.status !== "Published" &&
      !!parseDay(item.plannedPublishDate) &&
      item.plannedPublishDate >= today
    );
  }

  if (section === "published") {
    return item.status === "Published";
  }

  return true;
}

// Build calendar activities directly from saved records.
// Stable IDs prevent duplicate automatic calendar entries.
export function buildCalendarEvents({
  videos = [],
  stories = [],
  legacy = [],
  tasks = [],
  channels = CHANNELS,
}) {
  const result = new Map();

  const add = (event) => {
    if (parseDay(event.date)) {
      result.set(event.id, event);
    }
  };

  const groups = [
    ["youtube", videos, VIDEO_STAGES],
    ["story", stories, STORY_STAGES],
  ];

  for (const [kind, records, stages] of groups) {
    for (const item of records) {
      const studioPath =
        kind === "youtube"
          ? "/youtube-studio"
          : "/story-studio";

      const base = {
        sourceId: item.id,
        type: kind,
        title: item.title,
        notes: item.notes || "",
        link: safeLink(item.link),
        channelId: item.channelId || "",
        channelName:
          channels.find(
            (channel) => channel.id === item.channelId
          )?.name || "",
        editor: item.editor || "",
        currentStatus: item.status,
        time: "",
        href: `${studioPath}?item=${encodeURIComponent(
          item.id
        )}`,
      };

      for (const stage of stages) {
        const date = item.milestones?.[stage];

        if (date) {
          add({
            ...base,
            id: `${kind}:${item.id}:stage:${stage}`,
            date,
            activity: stage,
            status: stage,
            isHistory:
              stage !== item.status || stage === "Published",
            source: "studio",
          });
        }
      }

      // Once published, show the actual publishing activity
      // instead of the planned publishing marker.
      if (
        item.status !== "Published" &&
        item.plannedPublishDate
      ) {
        add({
          ...base,
          id: `${kind}:${item.id}:planned`,
          date: item.plannedPublishDate,
          activity: "Planned publishing",
          status: "Planned",
          isHistory: false,
          source: "studio",
        });
      }
    }
  }

  // Preserve events created in your previous Creative Calendar.
  for (const item of legacy) {
    add({
      ...item,
      id: `legacy:${item.id}`,
      sourceId: item.id,
      source: "legacy",
      type: item.type || "personal",
      channelName:
        channels.find(
          (channel) => channel.id === item.channelId
        )?.name || "",
      link: safeLink(item.link),
      isHistory: ["Published", "Completed", "Live"].includes(
        item.status
      ),
    });
  }

  // Include personal To-Do tasks.
  // Skip mirrored study and goal tasks.
  for (const item of tasks) {
    if (item.source) {
      continue;
    }

    add({
      id: `task:${item.id}`,
      sourceId: item.id,
      source: "task",
      type: "personal",
      title: item.title || "Personal task",
      date: item.date || item.dueDate,
      time: item.time || "",
      notes: item.notes || "",
      status: item.completed ? "Completed" : "Planned",
      activity: "Personal task",
      isHistory: !!item.completed,
      href: "/todo-list",
    });
  }

  return [...result.values()].sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      (a.time || "").localeCompare(b.time || "") ||
      a.id.localeCompare(b.id)
  );
}