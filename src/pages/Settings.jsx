import React, { useEffect, useRef, useState } from "react";
import {
  Settings as SettingsIcon,
  Bell,
  Moon,
  Sun,
  RefreshCw,
  Info,
  Database,
  CheckCircle2,
  Smartphone,
  Image as ImageIcon,
  Video,
  RotateCcw,
  Upload,
  ShieldCheck,
  LockKeyhole,
  Eye,
  EyeOff,
  Download,
} from "lucide-react";
import "./../styles/Settings.css";
import { downloadBackup } from "../services/backupService";
import { getColorMode, setColorMode } from "../utils/colorMode";
import { useTheme } from "../context/ThemeContext";

import {
  getItemsFromFirestore,
  saveItemToFirestore,
  subscribeToFirestoreCollection,
} from "../firebase/firestore";

import {
  changePin,
  getPinStatus,
  setPinEnabled,
} from "../utils/pinLock";

const SETTINGS_COLLECTION = "settings";
const SETTINGS_DOCUMENT_ID = "settings";

const PROFILE_VIDEO_DB = "taskbar-background-assets";
const PROFILE_VIDEO_STORE = "videos";
const PROFILE_VIDEO_KEY = "profile-background-video";

const defaultSettings = {
  remindersEnabled: true,
  darkMode: false,
  autoSync: true,
};

function openVideoDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(PROFILE_VIDEO_DB, 1);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(PROFILE_VIDEO_STORE)) {
        db.createObjectStore(PROFILE_VIDEO_STORE);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function saveProfileVideo(file) {
  const db = await openVideoDatabase();

  await new Promise((resolve, reject) => {
    const transaction = db.transaction(
      PROFILE_VIDEO_STORE,
      "readwrite"
    );

    transaction
      .objectStore(PROFILE_VIDEO_STORE)
      .put(file, PROFILE_VIDEO_KEY);

    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
  });

  db.close();
}

async function removeProfileVideo() {
  try {
    const db = await openVideoDatabase();

    await new Promise((resolve, reject) => {
      const transaction = db.transaction(
        PROFILE_VIDEO_STORE,
        "readwrite"
      );

      transaction
        .objectStore(PROFILE_VIDEO_STORE)
        .delete(PROFILE_VIDEO_KEY);

      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
    });

    db.close();
  } catch (error) {
    console.error(
      "Failed to remove custom profile video:",
      error
    );
  }
}

async function hasProfileVideo() {
  try {
    const db = await openVideoDatabase();

    const exists = await new Promise((resolve, reject) => {
      const transaction = db.transaction(
        PROFILE_VIDEO_STORE,
        "readonly"
      );

      const request = transaction
        .objectStore(PROFILE_VIDEO_STORE)
        .getKey(PROFILE_VIDEO_KEY);

      request.onsuccess = () =>
        resolve(Boolean(request.result));

      request.onerror = () =>
        reject(request.error);
    });

    db.close();

    return exists;
  } catch {
    return false;
  }
}

function compressImage(
  file,
  maxSize = 1600,
  quality = 0.82
) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const objectUrl = URL.createObjectURL(file);

    image.onload = () => {
      URL.revokeObjectURL(objectUrl);

      const scale = Math.min(
        1,
        maxSize /
          Math.max(image.width, image.height)
      );

      const canvas = document.createElement(
        "canvas"
      );

      canvas.width = Math.max(
        1,
        Math.round(image.width * scale)
      );

      canvas.height = Math.max(
        1,
        Math.round(image.height * scale)
      );

      const context = canvas.getContext("2d");

      if (!context) {
        reject(
          new Error(
            "Could not process the image."
          )
        );
        return;
      }

      context.drawImage(
        image,
        0,
        0,
        canvas.width,
        canvas.height
      );

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(
              new Error(
                "Could not process the image."
              )
            );
            return;
          }

          const reader = new FileReader();

          reader.onload = () =>
            resolve(reader.result);

          reader.onerror = () =>
            reject(
              reader.error ||
                new Error(
                  "Could not read the image."
                )
            );

          reader.readAsDataURL(blob);
        },
        "image/jpeg",
        quality
      );
    };

    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);

      reject(
        new Error(
          "Could not load the image."
        )
      );
    };

    image.src = objectUrl;
  });
}

function BackupOption() {
  const [state, setState] = useState("");

  async function handleBackup() {
    setState("working");
    try {
      const count = await downloadBackup();
      setState(`Downloaded ${count} items ✓`);
    } catch (error) {
      setState(error.message || "Backup failed.");
    }
  }

  return (
    <div className="settings-option settings-option-modern">
      <div className="settings-option-info">
        <strong>Backup</strong>
        <span>
          Download all your data (tasks, money, cards, jobs, studios,
          challenges) as one file. Keep it safe.
        </span>
        {state && state !== "working" && (
          <span role="status">{state}</span>
        )}
      </div>

      <button
        type="button"
        className="primary-button"
        onClick={handleBackup}
        disabled={state === "working"}
      >
        <Download size={16} />
        {state === "working" ? "Preparing…" : "Download backup"}
      </button>
    </div>
  );
}

export default function Settings() {
  const [colorMode, setColorModeState] = useState(getColorMode);
  const { theme, setTheme, themes } = useTheme();

  const [settings, setSettings] =
    useState(defaultSettings);

  const [saved, setSaved] =
    useState(false);

  const [
    customPageBackground,
    setCustomPageBackground,
  ] = useState("");

  const [
    customProfileVideo,
    setCustomProfileVideo,
  ] = useState(false);

  const [
    backgroundError,
    setBackgroundError,
  ] = useState("");

  /* Change PIN state */
  const [
    currentPin,
    setCurrentPin,
  ] = useState("");

  const [
    newPin,
    setNewPin,
  ] = useState("");

  const [
    confirmNewPin,
    setConfirmNewPin,
  ] = useState("");

  const [
    pinError,
    setPinError,
  ] = useState("");

  const [
    pinSuccess,
    setPinSuccess,
  ] = useState(false);

  const [
    changingPin,
    setChangingPin,
  ] = useState(false);

  /* PIN protection ON/OFF state */
  const [
    pinEnabled,
    setPinEnabledState,
  ] = useState(true);

  const [
    pinStatusLoading,
    setPinStatusLoading,
  ] = useState(true);

  const [
    pinToggleLoading,
    setPinToggleLoading,
  ] = useState(false);

  const [
    showCurrentPin,
    setShowCurrentPin,
  ] = useState(false);

  const [
    showNewPin,
    setShowNewPin,
  ] = useState(false);

  const [
    showConfirmPin,
    setShowConfirmPin,
  ] = useState(false);

  const pageImageInputRef =
    useRef(null);

  const profileVideoInputRef =
    useRef(null);

  useEffect(() => {
    let mounted = true;

    async function loadSettings() {
      try {
        const items =
          await getItemsFromFirestore(
            SETTINGS_COLLECTION
          );

        if (!mounted) return;

        const stored =
          Array.isArray(items)
            ? items.find(
                (item) =>
                  String(item?.id) ===
                  SETTINGS_DOCUMENT_ID
              ) || items[0]
            : null;

        if (stored) {
          setSettings({
            ...defaultSettings,
            ...(stored.settings || {}),
          });

          setCustomPageBackground(
            stored.customPageBackground || ""
          );
        } else {
          /*
           * One-time migration from old
           * browser settings.
           */
          let legacySettings = null;
          let legacyBackground = "";

          try {
            const storedSettings =
              localStorage.getItem(
                "taskbar-settings"
              );

            if (storedSettings) {
              legacySettings =
                JSON.parse(
                  storedSettings
                );
            }

            legacyBackground =
              localStorage.getItem(
                "taskbar-custom-page-background"
              ) || "";
          } catch (legacyError) {
            console.error(
              "Failed to read legacy settings:",
              legacyError
            );
          }

          const migratedSettings = {
            ...defaultSettings,
            ...(legacySettings || {}),
          };

          await saveItemToFirestore(
            SETTINGS_COLLECTION,
            SETTINGS_DOCUMENT_ID,
            {
              id: SETTINGS_DOCUMENT_ID,
              settings:
                migratedSettings,
              customPageBackground:
                legacyBackground,
              updatedAt:
                new Date().toISOString(),
            }
          );

          if (!mounted) return;

          setSettings(
            migratedSettings
          );

          setCustomPageBackground(
            legacyBackground
          );

          try {
            localStorage.removeItem(
              "taskbar-settings"
            );

            localStorage.removeItem(
              "taskbar-custom-page-background"
            );
          } catch (cleanupError) {
            console.error(
              "Failed to remove legacy settings:",
              cleanupError
            );
          }
        }
      } catch (error) {
        console.error(
          "Failed to load settings:",
          error
        );
      }

      if (mounted) {
        hasProfileVideo().then(
          (exists) => {
            if (mounted) {
              setCustomProfileVideo(
                exists
              );
            }
          }
        );
      }
    }

    loadSettings();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    /*
     * Settings are persisted explicitly.
     */
  }, [settings]);

  function showSaved() {
    setSaved(true);

    window.setTimeout(() => {
      setSaved(false);
    }, 1500);
  }

  /* Load PIN protection status */
  useEffect(() => {
    let mounted = true;

    async function loadPinStatus() {
      try {
        const status = await getPinStatus();

        if (!mounted) return;

        setPinEnabledState(
          status.exists ? status.enabled : false
        );
      } catch (error) {
        console.error(
          "Failed to load PIN status:",
          error
        );

        if (mounted) {
          setPinEnabledState(false);
        }
      } finally {
        if (mounted) {
          setPinStatusLoading(false);
        }
      }
    }

    loadPinStatus();

    return () => {
      mounted = false;
    };
  }, []);

  /* PIN protection ON/OFF */
  async function handlePinToggle(event) {
    const nextValue = event.target.checked;

    if (pinToggleLoading) return;

    setPinToggleLoading(true);
    setPinError("");
    setPinSuccess(false);

    try {
      const savedValue =
        await setPinEnabled(nextValue);

      setPinEnabledState(savedValue);
      showSaved();
    } catch (error) {
      console.error(
        "PIN protection toggle error:",
        error
      );

      setPinError(
        error?.message ||
          "Could not update PIN protection. Please try again."
      );
    } finally {
      setPinToggleLoading(false);
    }
  }

  async function updateSetting(
    name,
    value
  ) {
    const updatedSettings = {
      ...settings,
      [name]: value,
    };

    setSettings(
      updatedSettings
    );

    try {
      await saveItemToFirestore(
        SETTINGS_COLLECTION,
        SETTINGS_DOCUMENT_ID,
        {
          id: SETTINGS_DOCUMENT_ID,
          settings:
            updatedSettings,
          customPageBackground,
          updatedAt:
            new Date().toISOString(),
        }
      );

      if (
        name ===
          "remindersEnabled" ||
        name === "autoSync" ||
        name === "darkMode"
      ) {
        window.dispatchEvent(
          new CustomEvent(
            "taskbar-settings-changed",
            {
              detail: {
                name,
                value,
              },
            }
          )
        );
      }

      showSaved();
    } catch (error) {
      console.error(
        "Failed to save setting:",
        error
      );

      alert(
        "Could not save this setting. Please try again."
      );
    }
  }

  /*
   * CHANGE PIN
   */
  function handlePinInput(
    value,
    setter
  ) {
    const cleanValue = value
      .replace(/\D/g, "")
      .slice(0, 4);

    setter(cleanValue);

    setPinError("");
    setPinSuccess(false);
  }

  async function handleChangePin() {
    if (changingPin) return;

    setPinError("");
    setPinSuccess(false);

    if (currentPin.length !== 4) {
      setPinError(
        "Enter your current 4-digit PIN."
      );
      return;
    }

    if (newPin.length !== 4) {
      setPinError(
        "Enter a new 4-digit PIN."
      );
      return;
    }

    if (confirmNewPin.length !== 4) {
      setPinError(
        "Confirm your new 4-digit PIN."
      );
      return;
    }

    if (newPin !== confirmNewPin) {
      setPinError(
        "New PINs do not match."
      );
      setConfirmNewPin("");
      return;
    }

    if (currentPin === newPin) {
      setPinError(
        "New PIN must be different from your current PIN."
      );
      return;
    }

    try {
      setChangingPin(true);

      await changePin(
        currentPin,
        newPin
      );

      setCurrentPin("");
      setNewPin("");
      setConfirmNewPin("");

      setPinSuccess(true);

      window.setTimeout(() => {
        setPinSuccess(false);
      }, 2500);
    } catch (error) {
      console.error(
        "Change PIN error:",
        error
      );

      setPinError(
        error?.message ||
          "Could not change PIN. Please try again."
      );
    } finally {
      setChangingPin(false);
    }
  }

  async function handlePageBackgroundChange(
    event
  ) {
    const file =
      event.target.files?.[0];

    event.target.value = "";

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setBackgroundError(
        "Please choose an image file."
      );
      return;
    }

    try {
      setBackgroundError("");

      const dataUrl =
        await compressImage(file);

      await saveItemToFirestore(
        SETTINGS_COLLECTION,
        SETTINGS_DOCUMENT_ID,
        {
          id: SETTINGS_DOCUMENT_ID,
          settings,
          customPageBackground:
            dataUrl,
          updatedAt:
            new Date().toISOString(),
        }
      );

      // Keep the existing App.jsx background reader working.
      // Firestore remains the persistent source of settings.
      try {
        localStorage.setItem(
          "taskbar-custom-page-background",
          dataUrl
        );
      } catch (storageError) {
        console.error(
          "Failed to update local background cache:",
          storageError
        );
      }

      setCustomPageBackground(
        dataUrl
      );

      window.dispatchEvent(
        new Event(
          "taskbar-background-changed"
        )
      );

      showSaved();
    } catch (error) {
      console.error(
        "Failed to save custom page background:",
        error
      );

      setBackgroundError(
        "The image could not be saved. Please try another image."
      );
    }
  }

  async function handleProfileVideoChange(
    event
  ) {
    const file =
      event.target.files?.[0];

    event.target.value = "";

    if (!file) return;

    if (!file.type.startsWith("video/")) {
      setBackgroundError(
        "Please choose a video file."
      );
      return;
    }

    try {
      setBackgroundError("");

      await saveProfileVideo(file);

      setCustomProfileVideo(
        true
      );

      window.dispatchEvent(
        new Event(
          "taskbar-profile-video-changed"
        )
      );

      showSaved();
    } catch (error) {
      console.error(
        "Failed to save custom profile video:",
        error
      );

      setBackgroundError(
        "The video could not be saved. Please try a smaller video file."
      );
    }
  }

  async function removePageBackground() {
    try {
      await saveItemToFirestore(
        SETTINGS_COLLECTION,
        SETTINGS_DOCUMENT_ID,
        {
          id: SETTINGS_DOCUMENT_ID,
          settings,
          customPageBackground: "",
          updatedAt:
            new Date().toISOString(),
        }
      );

      try {
        localStorage.removeItem(
          "taskbar-custom-page-background"
        );
      } catch (storageError) {
        console.error(
          "Failed to clear local background cache:",
          storageError
        );
      }

      setCustomPageBackground("");

      window.dispatchEvent(
        new Event(
          "taskbar-background-changed"
        )
      );

      showSaved();
    } catch (error) {
      console.error(
        "Failed to remove custom page background:",
        error
      );

      alert(
        "Could not remove the custom background. Please try again."
      );
    }
  }

  async function removeCustomProfileVideo() {
    await removeProfileVideo();

    setCustomProfileVideo(
      false
    );

    window.dispatchEvent(
      new Event(
        "taskbar-profile-video-changed"
      )
    );

    showSaved();
  }

  async function resetSettings() {
    const confirmed =
      window.confirm(
        "Reset all TASKBAR settings to default?"
      );

    if (!confirmed) return;

    try {
      await saveItemToFirestore(
        SETTINGS_COLLECTION,
        SETTINGS_DOCUMENT_ID,
        {
          id: SETTINGS_DOCUMENT_ID,
          settings:
            defaultSettings,
          customPageBackground: "",
          updatedAt:
            new Date().toISOString(),
        }
      );

      try {
        localStorage.removeItem(
          "taskbar-settings"
        );

        localStorage.removeItem(
          "taskbar-custom-page-background"
        );
      } catch (storageError) {
        console.error(
          "Failed to clear local settings cache:",
          storageError
        );
      }

      setSettings(
        defaultSettings
      );

      setCustomPageBackground("");

      window.dispatchEvent(
        new CustomEvent(
          "taskbar-settings-changed",
          {
            detail: {
              name: "reset",
              value:
                defaultSettings,
            },
          }
        )
      );

      showSaved();
    } catch (error) {
      console.error(
        "Failed to reset settings:",
        error
      );

      alert(
        "Could not reset settings. Please try again."
      );
    }
  }

  useEffect(() => {
    let unsubscribe;

    try {
      unsubscribe =
        subscribeToFirestoreCollection(
          SETTINGS_COLLECTION,
          (items) => {
            const stored =
              Array.isArray(items)
                ? items.find(
                    (item) =>
                      String(item?.id) ===
                      SETTINGS_DOCUMENT_ID
                  ) || items[0]
                : null;

            if (!stored) return;

            setSettings({
              ...defaultSettings,
              ...(stored.settings ||
                {}),
            });

            setCustomPageBackground(
              stored.customPageBackground ||
                ""
            );
          },
          (error) => {
            console.error(
              "Settings real-time sync error:",
              error
            );
          }
        );
    } catch (error) {
      console.error(
        "Failed to start settings real-time sync:",
        error
      );
    }

    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, []);

  return (
    <div className="page-container settings-page">
      {/* Header */}
      <div className="page-header settings-page-header">
        <div>
          <div className="settings-title-row">
            <div className="settings-title-icon">
              <SettingsIcon size={25} />
            </div>

            <div>
              <h1>Settings</h1>
              <p>
                Make TASKBAR feel like your own.
              </p>
            </div>
          </div>
        </div>

        {saved && (
          <div className="settings-saved settings-saved-modern">
            <CheckCircle2 size={17} />
            <span>Saved</span>
          </div>
        )}
      </div>

      {/* Notifications */}
      <div className="content-card settings-card">
        <div className="settings-section-header">
          <div className="settings-section-icon settings-icon-red">
            <Bell size={21} />
          </div>

          <div>
            <h2>Notifications</h2>
            <p>
              Stay informed without making TASKBAR feel noisy.
            </p>
          </div>
        </div>

        <div className="settings-option settings-option-modern">
          <div className="settings-option-info">
            <strong>
              Reminders & Smart Notifications
            </strong>

            <span>
              Allow TASKBAR to send reminders and useful daily
              notifications.
            </span>
          </div>

          <label
            className="settings-toggle settings-toggle-modern"
            aria-label="Enable reminders and notifications"
          >
            <input
              type="checkbox"
              checked={
                settings.remindersEnabled
              }
              onChange={(event) =>
                updateSetting(
                  "remindersEnabled",
                  event.target.checked
                )
              }
            />

            <span className="settings-toggle-track">
              <span className="settings-toggle-knob" />
            </span>

            <span className="settings-toggle-state">
              {settings.remindersEnabled
                ? "ON"
                : "OFF"}
            </span>
          </label>
        </div>

        <div className="settings-mini-note">
          <ShieldCheck size={16} />

          <span>
            You can turn notifications off anytime. Your saved
            reminders and tasks are not deleted.
          </span>
        </div>
      </div>

      {/* Security / Change PIN */}
      <div className="content-card settings-card">
        <div className="settings-section-header">
          <div className="settings-section-icon settings-icon-red">
            <LockKeyhole size={21} />
          </div>

          <div>
            <h2>Security</h2>

            <p>
              Manage your TASKBAR app PIN.
            </p>
          </div>
        </div>

        <div className="settings-pin-box">
          {/* PIN Protection ON/OFF */}
          <div className="settings-option settings-option-modern">
            <div className="settings-option-info">
              <strong>PIN Protection</strong>

              <span>
                Require your 4-digit PIN when opening TASKBAR.
                Turning this OFF keeps your existing PIN saved.
              </span>
            </div>

            <label
              className="settings-toggle settings-toggle-modern"
              aria-label="Enable PIN protection"
            >
              <input
                type="checkbox"
                checked={pinEnabled}
                disabled={
                  pinStatusLoading ||
                  pinToggleLoading
                }
                onChange={handlePinToggle}
              />

              <span className="settings-toggle-track">
                <span className="settings-toggle-knob" />
              </span>

              <span className="settings-toggle-state">
                {pinStatusLoading
                  ? "..."
                  : pinEnabled
                  ? "ON"
                  : "OFF"}
              </span>
            </label>
          </div>

          <div className="settings-mini-note settings-pin-note">
            <ShieldCheck size={16} />

            <span>
              {pinEnabled
                ? "PIN protection is currently enabled."
                : "PIN protection is currently disabled. Your existing PIN remains saved."}
            </span>
          </div>

          <div className="settings-pin-heading">
            <div>
              <strong>
                Change PIN
              </strong>

              <span>
                Change the 4-digit PIN used to unlock TASKBAR.
              </span>
            </div>
          </div>

          <div className="settings-pin-form">
            {/* Current PIN */}
            <div className="settings-pin-field">
              <label>
                Current PIN
              </label>

              <div className="settings-pin-input-wrap">
                <input
                  type={
                    showCurrentPin
                      ? "text"
                      : "password"
                  }
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={4}
                  value={currentPin}
                  onChange={(event) =>
                    handlePinInput(
                      event.target.value,
                      setCurrentPin
                    )
                  }
                  placeholder="••••"
                />

                <button
                  type="button"
                  onClick={() =>
                    setShowCurrentPin(
                      (value) => !value
                    )
                  }
                  aria-label={
                    showCurrentPin
                      ? "Hide current PIN"
                      : "Show current PIN"
                  }
                >
                  {showCurrentPin ? (
                    <EyeOff size={18} />
                  ) : (
                    <Eye size={18} />
                  )}
                </button>
              </div>
            </div>

            {/* New PIN */}
            <div className="settings-pin-field">
              <label>
                New PIN
              </label>

              <div className="settings-pin-input-wrap">
                <input
                  type={
                    showNewPin
                      ? "text"
                      : "password"
                  }
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={4}
                  value={newPin}
                  onChange={(event) =>
                    handlePinInput(
                      event.target.value,
                      setNewPin
                    )
                  }
                  placeholder="••••"
                />

                <button
                  type="button"
                  onClick={() =>
                    setShowNewPin(
                      (value) => !value
                    )
                  }
                  aria-label={
                    showNewPin
                      ? "Hide new PIN"
                      : "Show new PIN"
                  }
                >
                  {showNewPin ? (
                    <EyeOff size={18} />
                  ) : (
                    <Eye size={18} />
                  )}
                </button>
              </div>
            </div>

            {/* Confirm PIN */}
            <div className="settings-pin-field">
              <label>
                Confirm New PIN
              </label>

              <div className="settings-pin-input-wrap">
                <input
                  type={
                    showConfirmPin
                      ? "text"
                      : "password"
                  }
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={4}
                  value={confirmNewPin}
                  onChange={(event) =>
                    handlePinInput(
                      event.target.value,
                      setConfirmNewPin
                    )
                  }
                  placeholder="••••"
                />

                <button
                  type="button"
                  onClick={() =>
                    setShowConfirmPin(
                      (value) => !value
                    )
                  }
                  aria-label={
                    showConfirmPin
                      ? "Hide confirmation PIN"
                      : "Show confirmation PIN"
                  }
                >
                  {showConfirmPin ? (
                    <EyeOff size={18} />
                  ) : (
                    <Eye size={18} />
                  )}
                </button>
              </div>
            </div>

            {/* Change button */}
            <button
              type="button"
              className="settings-primary-button settings-change-pin-button"
              onClick={handleChangePin}
              disabled={changingPin}
            >
              <LockKeyhole size={17} />

              <span>
                {changingPin
                  ? "Changing PIN..."
                  : "Change PIN"}
              </span>
            </button>
          </div>

          {pinError && (
            <div className="settings-pin-message settings-pin-error">
              <Info size={17} />
              <span>{pinError}</span>
            </div>
          )}

          {pinSuccess && (
            <div className="settings-pin-message settings-pin-success">
              <CheckCircle2 size={17} />
              <span>
                PIN changed successfully.
              </span>
            </div>
          )}

          <div className="settings-mini-note settings-pin-note">
            <ShieldCheck size={16} />

            <span>
              Your PIN is stored securely on this device and is not
              saved in Firestore.
            </span>
          </div>
        </div>
      </div>

      {/* Appearance */}
      <div className="content-card settings-card">
        <div className="settings-section-header">
          <div className="settings-section-icon settings-icon-red">
            {colorMode === "dark" ? (
              <Moon size={21} />
            ) : (
              <Sun size={21} />
            )}
          </div>

          <div>
            <h2>Appearance</h2>

            <p>
              Choose the look and backgrounds of your TASKBAR.
            </p>
          </div>
        </div>

        <div className="settings-option settings-option-modern">
          <div className="settings-option-info">
            <strong>Light Mode</strong>

            <span>
              Use a bright look instead of the dark Spider-Man look (saved on this device).
            </span>
          </div>

          <label
            className="settings-toggle settings-toggle-modern"
            aria-label="Enable light mode"
          >
            <input
              type="checkbox"
              checked={colorMode === "light"}
              onChange={(event) => {
                const mode = event.target.checked ? "light" : "dark";
                setColorMode(mode);
                setColorModeState(mode);
              }}
            />

            <span className="settings-toggle-track">
              <span className="settings-toggle-knob" />
            </span>

            <span className="settings-toggle-state">
              {colorMode === "light"
                ? "ON"
                : "OFF"}
            </span>
          </label>
        </div>

        {/* Theme Customization */}
        <div className="settings-customizer">
          <div className="settings-customizer-heading">
            <div>
              <span className="settings-eyebrow">
                PERSONALIZE
              </span>

              <h3>Theme Customization</h3>

              <p>
                Choose a two-color gradient for the TASKBAR
                interface. Your Profile video remains separate.
              </p>
            </div>
          </div>

          <div className="settings-background-grid">
            {themes.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTheme(item.id)}
                aria-label={`Select ${item.name} theme`}
                aria-pressed={theme === item.id}
                style={{
                  position: "relative",
                  overflow: "hidden",
                  minHeight: "150px",
                  padding: "0",
                  border:
                    theme === item.id
                      ? "2px solid rgba(255, 255, 255, 0.95)"
                      : "1px solid rgba(255, 255, 255, 0.18)",
                  borderRadius: "18px",
                  background: "rgba(255, 255, 255, 0.08)",
                  color: "#ffffff",
                  cursor: "pointer",
                  textAlign: "left",
                  boxShadow:
                    theme === item.id
                      ? "0 0 0 2px rgba(255, 255, 255, 0.15), 0 12px 35px rgba(0, 0, 0, 0.28)"
                      : "0 10px 30px rgba(0, 0, 0, 0.18)",
                  transition:
                    "transform 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease",
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    background:
                      `linear-gradient(135deg, ${item.colors[0]} 0%, ${item.colors[1]} 100%)`,
                  }}
                />

                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    background:
                      "linear-gradient(180deg, rgba(0,0,0,0.04), rgba(0,0,0,0.55))",
                  }}
                />

                <div
                  style={{
                    position: "relative",
                    zIndex: 1,
                    minHeight: "150px",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "flex-end",
                    padding: "18px",
                  }}
                >
                  <strong
                    style={{
                      fontSize: "16px",
                      lineHeight: 1.2,
                    }}
                  >
                    {item.name}
                  </strong>

                  <span
                    style={{
                      marginTop: "6px",
                      fontSize: "12px",
                      opacity: 0.88,
                    }}
                  >
                    {item.description}
                  </span>

                  {theme === item.id && (
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        width: "fit-content",
                        marginTop: "10px",
                        padding: "5px 9px",
                        borderRadius: "999px",
                        background: "rgba(255, 255, 255, 0.18)",
                        border:
                          "1px solid rgba(255, 255, 255, 0.28)",
                        fontSize: "11px",
                        fontWeight: 700,
                        letterSpacing: "0.04em",
                      }}
                    >
                      ACTIVE
                    </span>
                  )}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Background Customization */}

        <div className="settings-customizer">
          <div className="settings-customizer-heading">
            <div>
              <span className="settings-eyebrow">
                PERSONALIZE
              </span>

              <h3>Backgrounds</h3>

              <p>
                Customize your normal pages and Profile separately.
                These controls are available only here in Settings.
              </p>
            </div>
          </div>

          <div className="settings-background-grid">
            {/* Normal page image */}
            <div className="settings-background-panel">
              <div className="settings-background-panel-header">
                <div className="settings-background-panel-icon">
                  <ImageIcon size={20} />
                </div>

                <div>
                  <h4>Other Pages</h4>

                  <span>
                    Home, Study, Career, Finance, etc.
                  </span>
                </div>
              </div>

              <div className="settings-background-preview">
                <div
                  className="settings-background-image-preview"
                  style={{
                    backgroundImage: `url("${
                      customPageBackground ||
                      "/spiderman-bg.jpg"
                    }")`,
                  }}
                />

                <div className="settings-background-preview-shade" />

                <span className="settings-background-preview-label">
                  {customPageBackground
                    ? "CUSTOM IMAGE"
                    : "SPIDER-MAN DEFAULT"}
                </span>
              </div>

              <div className="settings-background-actions">
                <button
                  type="button"
                  className="settings-primary-button"
                  onClick={() =>
                    pageImageInputRef.current?.click()
                  }
                >
                  <Upload size={17} />

                  <span>
                    Choose Image
                  </span>
                </button>

                {customPageBackground && (
                  <button
                    type="button"
                    className="settings-outline-button"
                    onClick={
                      removePageBackground
                    }
                  >
                    <RotateCcw size={17} />

                    <span>
                      Use Default
                    </span>
                  </button>
                )}
              </div>

              <input
                ref={pageImageInputRef}
                type="file"
                accept="image/*"
                onChange={
                  handlePageBackgroundChange
                }
                hidden
              />
            </div>

            {/* Profile video */}
            <div className="settings-background-panel">
              <div className="settings-background-panel-header">
                <div className="settings-background-panel-icon">
                  <Video size={20} />
                </div>

                <div>
                  <h4>Profile Video</h4>

                  <span>
                    Used only on your Profile page.
                  </span>
                </div>
              </div>

              <div className="settings-video-preview">
                <div className="settings-video-preview-glow">
                  <Video size={34} />
                </div>

                <div>
                  <strong>
                    {customProfileVideo
                      ? "Custom video active"
                      : "Default video active"}
                  </strong>

                  <span>
                    {customProfileVideo
                      ? "Your selected Profile video is saved."
                      : "TASKBAR is using /profile-video.mp4."}
                  </span>
                </div>

                <span className="settings-video-badge">
                  {customProfileVideo
                    ? "CUSTOM"
                    : "DEFAULT"}
                </span>
              </div>

              <div className="settings-background-actions">
                <button
                  type="button"
                  className="settings-primary-button"
                  onClick={() =>
                    profileVideoInputRef.current?.click()
                  }
                >
                  <Upload size={17} />

                  <span>
                    Choose Video
                  </span>
                </button>

                {customProfileVideo && (
                  <button
                    type="button"
                    className="settings-outline-button"
                    onClick={
                      removeCustomProfileVideo
                    }
                  >
                    <RotateCcw size={17} />

                    <span>
                      Use Default
                    </span>
                  </button>
                )}
              </div>

              <input
                ref={profileVideoInputRef}
                type="file"
                accept="video/*"
                onChange={
                  handleProfileVideoChange
                }
                hidden
              />
            </div>
          </div>

          {backgroundError && (
            <div className="settings-background-error">
              <Info size={18} />

              <div>
                <strong>
                  Could not update background
                </strong>

                <span>
                  {backgroundError}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Data & Sync */}
      <div className="content-card settings-card">
        <div className="settings-section-header">
          <div className="settings-section-icon settings-icon-red">
            <RefreshCw size={21} />
          </div>

          <div>
            <h2>Data & Sync</h2>

            <p>
              Manage how your TASKBAR data is synchronized.
            </p>
          </div>
        </div>

        <div className="settings-option settings-option-modern">
          <div className="settings-option-info">
            <strong>
              Automatic Sync
            </strong>

            <span>
              Keep your supported data synchronized automatically.
            </span>
          </div>

          <label
            className="settings-toggle settings-toggle-modern"
            aria-label="Enable automatic sync"
          >
            <input
              type="checkbox"
              checked={settings.autoSync}
              onChange={(event) =>
                updateSetting(
                  "autoSync",
                  event.target.checked
                )
              }
            />

            <span className="settings-toggle-track">
              <span className="settings-toggle-knob" />
            </span>

            <span className="settings-toggle-state">
              {settings.autoSync
                ? "ON"
                : "OFF"}
            </span>
          </label>
        </div>

        <div className="settings-info-box settings-info-box-modern">
          <Database size={19} />

          <div>
            <strong>
              Data Storage
            </strong>

            <p>
              TASKBAR application data is stored in Firebase Firestore
              for your account. Background video files remain stored
              locally on the device because they are media assets.
            </p>
          </div>
        </div>

        <BackupOption />
      </div>

      {/* App */}
      <div className="content-card settings-card">
        <div className="settings-section-header">
          <div className="settings-section-icon settings-icon-red">
            <Smartphone size={21} />
          </div>

          <div>
            <h2>App</h2>

            <p>
              TASKBAR application information.
            </p>
          </div>
        </div>

        <div className="settings-info-list settings-info-list-modern">
          <div className="settings-info-row">
            <span>
              Application
            </span>

            <strong>
              TASKBAR
            </strong>
          </div>

          <div className="settings-info-row">
            <span>
              Platform
            </span>

            <strong>
              Web / Android
            </strong>
          </div>

          <div className="settings-info-row">
            <span>
              Version
            </span>

            <strong>
              1.0.0
            </strong>
          </div>
        </div>
      </div>

      {/* About */}
      <div className="content-card settings-card">
        <div className="settings-section-header">
          <div className="settings-section-icon settings-icon-red">
            <Info size={21} />
          </div>

          <div>
            <h2>
              About TASKBAR
            </h2>

            <p>
              Your personal productivity and life-management app.
            </p>
          </div>
        </div>

        <p className="settings-about-text settings-about-modern">
          TASKBAR brings your study, career, productivity, wellness,
          finance, and personal activities together in one place.
        </p>
      </div>

      {/* Reset */}
      <div className="content-card settings-danger-card settings-reset-modern">
        <div>
          <span className="settings-eyebrow">
            CONTROL
          </span>

          <h2>
            Reset Settings
          </h2>

          <p>
            Restore notification, appearance, and sync preferences
            to their default values.
          </p>
        </div>

        <button
          type="button"
          className="settings-reset-button"
          onClick={resetSettings}
        >
          <RotateCcw size={17} />

          Reset Settings
        </button>
      </div>
    </div>
  );
}