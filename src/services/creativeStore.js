import { doc, setDoc, deleteDoc } from "firebase/firestore";

import { auth } from "../firebase/auth";
import { db } from "../firebase/firestore";

import {
  COLLECTIONS,
  validateItem,
} from "./creativeModel";

// Get a document belonging to the signed-in user.
function reference(collectionName, id) {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("Please sign in before saving.");
  }

  return doc(
    db,
    "users",
    user.uid,
    collectionName,
    id
  );
}

// Save a video or story.
export async function saveCreativeItem(kind, item) {
  const error = validateItem(item, kind);

  if (error) {
    throw new Error(error);
  }

  const id = item.id || crypto.randomUUID();
  const now = new Date().toISOString();

  const record = { ...item };

  // This field is only used by the form.
  delete record.isNewDraft;

  const collectionName =
    kind === "youtube"
      ? COLLECTIONS.videos
      : COLLECTIONS.stories;

  // Replace only this item's document.
  // This also removes milestone dates cleared in the form.
  await setDoc(
    reference(collectionName, id),
    {
      ...record,
      id,
      title: item.title.trim(),
      editor: (item.editor || "").trim(),
      notes: (item.notes || "").trim(),
      link: (item.link || "").trim(),
      createdAt: item.createdAt || now,
      updatedAt: now,
    }
  );

  return id;
}

// Delete a video or story.
// Its automatically generated calendar activities disappear too.
export function deleteCreativeItem(kind, id) {
  const collectionName =
    kind === "youtube"
      ? COLLECTIONS.videos
      : COLLECTIONS.stories;

  return deleteDoc(reference(collectionName, id));
}

// Save the names of your three YouTube channels.
export function saveChannels(channels) {
  return setDoc(
    reference(COLLECTIONS.settings, "channels"),
    { channels }
  );
}

// Save a manually created calendar event.
// Existing calendar events use this same collection.
export function saveManualEvent(item) {
  const id = item.id || crypto.randomUUID();

  return setDoc(
    reference(COLLECTIONS.legacy, id),
    {
      ...item,
      id,
      updatedAt: new Date().toISOString(),
    }
  );
}

// Delete a manually created calendar event.
export function deleteManualEvent(id) {
  return deleteDoc(
    reference(COLLECTIONS.legacy, id)
  );
}