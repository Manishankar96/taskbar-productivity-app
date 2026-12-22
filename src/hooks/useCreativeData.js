import { useEffect, useMemo, useState } from "react";

import {
  collection,
  onSnapshot,
} from "firebase/firestore";

import { db } from "../firebase/firestore";
import { useAuth } from "../context/AuthContext";

import {
  COLLECTIONS,
  buildCalendarEvents,
  getChannels,
} from "../services/creativeModel";

// Empty data for a signed-out user or a new subscription.
const empty = () => ({
  videos: [],
  stories: [],
  settings: [],
  legacy: [],
  tasks: [],
});

export default function useCreativeData() {
  const { user, loading: authLoading } = useAuth();

  const uid = user?.uid;

  const [snapshot, setSnapshot] = useState({
    uid: null,
    data: empty(),
    pending: [],
    errors: {},
  });

  // Listen for changes to the signed-in user's collections.
  useEffect(() => {
    if (!uid) {
      setSnapshot({
        uid: null,
        data: empty(),
        pending: [],
        errors: {},
      });

      return;
    }

    let active = true;

    setSnapshot({
      uid,
      data: empty(),
      pending: Object.keys(COLLECTIONS),
      errors: {},
    });

    const finish = (key, items, error) => {
      if (!active) {
        return;
      }

      setSnapshot((current) => ({
        uid,

        data: {
          ...current.data,
          [key]: items,
        },

        pending: current.pending.filter(
          (value) => value !== key
        ),

        errors: {
          ...current.errors,
          [key]: error || "",
        },
      }));
    };

    const unsubscribers = Object.entries(
      COLLECTIONS
    ).map(([key, collectionName]) => {
      try {
        const collectionRef = collection(
          db,
          "users",
          uid,
          collectionName
        );

        return onSnapshot(
          collectionRef,

          (value) => {
            const items = value.docs.map(
              (document) => ({
                ...document.data(),
                id: document.id,
              })
            );

            finish(key, items);
          },

          (error) => {
            finish(
              key,
              [],
              `${collectionName}: ${error.message}`
            );
          }
        );
      } catch (error) {
        finish(
          key,
          [],
          `${collectionName}: ${error.message}`
        );

        return () => {};
      }
    });

    // Stop old subscriptions when the user changes
    // or the component closes.
    return () => {
      active = false;

      unsubscribers.forEach((unsubscribe) => {
        unsubscribe();
      });
    };
  }, [uid]);

  // Do not show another user's previous data.
  const data = useMemo(
    () => (
      snapshot.uid === uid
        ? snapshot.data
        : empty()
    ),
    [snapshot, uid]
  );

  const channels = useMemo(
    () => getChannels(data.settings),
    [data.settings]
  );

  // Generate calendar activities directly from the records.
  const events = useMemo(
    () =>
      buildCalendarEvents({
        ...data,
        channels,
      }),
    [data, channels]
  );

  const loading =
    authLoading ||
    (
      !!uid &&
      (
        snapshot.uid !== uid ||
        snapshot.pending.length > 0
      )
    );

  const error =
    !authLoading && !uid
      ? "Please sign in."
      : Object.values(snapshot.errors)
          .filter(Boolean)
          .join(" • ");

  return {
    ...data,
    channels,
    events,
    user,
    loading,
    error,
  };
}