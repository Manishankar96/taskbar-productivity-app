import { useCallback, useMemo, useState } from "react";
import { CheckSquare, Pencil, Pin, PinOff, Plus, Search, Square, StickyNote, Trash2, X } from "lucide-react";
import GlassModal from "../../components/common/GlassModal";
import { deleteItemFromFirestore, saveItemToFirestore } from "../../firebase/firestore";
import { useMoneyCollection as useCollection } from "../../services/moneyStore";
import useOpenCreateForm from "../../hooks/useOpenCreateForm";
import "../../styles/Notes.css";

const QUICK_NOTES_COLLECTION = "quickNotes";

const NOTE_COLORS = [
  { id: "none", label: "Default", value: "rgba(255,255,255,0.06)" },
  { id: "red", label: "Red", value: "#7f1d1d" },
  { id: "blue", label: "Blue", value: "#1e3a8a" },
  { id: "green", label: "Green", value: "#14532d" },
  { id: "yellow", label: "Yellow", value: "#713f12" },
  { id: "purple", label: "Purple", value: "#581c87" },
  { id: "pink", label: "Pink", value: "#831843" },
];

const colorValue = (id) => (NOTE_COLORS.find((c) => c.id === id) || NOTE_COLORS[0]).value;
const newItemId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
const emptyForm = () => ({ title: "", content: "", color: "none", checklist: [] });

function NoteCard({ note, onSave, onEdit, onRemove }) {
  const list = note.checklist || [];
  const doneCount = list.filter((i) => i.done).length;
  return (
    <article className="note-card" style={{ "--note": colorValue(note.color) }}>
      <header>
        <h3>{note.title}</h3>
        <button
          type="button"
          className={`note-icon ${note.pinned ? "is-on" : ""}`}
          aria-label={note.pinned ? "Unpin note" : "Pin note"}
          title={note.pinned ? "Unpin" : "Pin to top"}
          onClick={() => onSave({ ...note, pinned: !note.pinned })}
        >
          {note.pinned ? <PinOff size={15} /> : <Pin size={15} />}
        </button>
      </header>
      {note.content && <p className="note-text">{note.content}</p>}
      {list.length > 0 && (
        <>
          <ul className="note-checklist">
            {list.map((item) => (
              <li key={item.id}>
                <button type="button" className={`note-tick ${item.done ? "is-on" : ""}`} aria-pressed={item.done === true} onClick={() => onSave({ ...note, checklist: list.map((i) => (i.id === item.id ? { ...i, done: !i.done } : i)) })}>
                  {item.done ? <CheckSquare size={16} /> : <Square size={16} />}
                  <span>{item.text}</span>
                </button>
              </li>
            ))}
          </ul>
          <small className="note-count">
            {doneCount}/{list.length} done
          </small>
        </>
      )}
      <footer>
        <small>{note.updatedAt ? new Date(note.updatedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : ""}</small>
        <div>
          <button type="button" className="note-icon" aria-label={`Edit ${note.title}`} onClick={() => onEdit(note)}>
            <Pencil size={15} />
          </button>
          <button type="button" className="note-icon note-delete" aria-label={`Delete ${note.title}`} onClick={() => onRemove(note)}>
            <Trash2 size={15} />
          </button>
        </div>
      </footer>
    </article>
  );
}


export default function QuickNotes() {
  const [notes, loading] = useCollection(QUICK_NOTES_COLLECTION);
  const [form, setForm] = useState(null);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  const openNew = useCallback(() => setForm(emptyForm()), []);
  useOpenCreateForm(openNew);

  const shown = useMemo(() => {
    const query = search.trim().toLowerCase();
    return notes
      .filter((note) => {
        if (!query) return true;
        const text = [note.title, note.content, ...(note.checklist || []).map((i) => i.text)].join(" ").toLowerCase();
        return text.includes(query);
      })
      .sort((a, b) => Number(b.pinned === true) - Number(a.pinned === true) || String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
  }, [notes, search]);

  const pinned = shown.filter((n) => n.pinned);
  const others = shown.filter((n) => !n.pinned);

  async function save(note) {
    setError("");
    try {
      const id = String(note.id || Date.now());
      await saveItemToFirestore(QUICK_NOTES_COLLECTION, id, { ...note, id, updatedAt: new Date().toISOString() });
      return true;
    } catch (err) {
      setError(err.message || "Could not save the note.");
      return false;
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const checklist = (form.checklist || []).map((i) => ({ ...i, text: i.text.trim() })).filter((i) => i.text);
    if (!form.title.trim() && !form.content.trim() && !checklist.length) {
      setError("Write something first.");
      return;
    }
    const ok = await save({
      ...form,
      title: form.title.trim() || "Untitled Note",
      content: form.content.trim(),
      checklist,
      createdAt: form.createdAt || new Date().toISOString(),
    });
    if (ok) setForm(null);
  }

  async function remove(note) {
    if (!window.confirm(`Delete "${note.title}"?`)) return;
    try {
      await deleteItemFromFirestore(QUICK_NOTES_COLLECTION, String(note.id));
    } catch (err) {
      setError(err.message || "Could not delete the note.");
    }
  }

  const edit = (note) => setForm({ ...emptyForm(), ...note, checklist: [...(note.checklist || [])] });

  const setItem = (itemId, patch) =>
    setForm((f) => ({ ...f, checklist: f.checklist.map((i) => (i.id === itemId ? { ...i, ...patch } : i)) }));

  return (
    <div className="module-page notes-page">
      <div className="page-header">
        <div>
          <h1>📝 Quick Notes</h1>
          <p>Pin important notes, colour them, and keep small checklists.</p>
        </div>
        <button type="button" className="add-topic-button" onClick={() => setForm({ ...emptyForm() })}>
          <Plus size={18} /> New Note
        </button>
      </div>

      <label className="notes-search">
        <Search size={18} aria-hidden="true" />
        <input type="text" placeholder="Search notes…" aria-label="Search notes" value={search} onChange={(e) => setSearch(e.target.value)} />
        <span>{shown.length} of {notes.length}</span>
      </label>

      {error && !form && <p className="money-error" role="alert">{error}</p>}
      {loading && <p role="status">Loading notes…</p>}

      {!loading && notes.length === 0 && (
        <div className="notes-empty">
          <StickyNote size={34} />
          <p>No notes yet.</p>
          <button type="button" className="add-topic-button" onClick={() => setForm({ ...emptyForm() })}>
            <Plus size={16} /> Write your first note
          </button>
        </div>
      )}
      {!loading && notes.length > 0 && shown.length === 0 && <p className="notes-none">No notes match your search.</p>}

      {pinned.length > 0 && (
        <>
          <h2 className="notes-heading">
            <Pin size={15} /> Pinned
          </h2>
          <div className="notes-grid">
            {pinned.map((note) => (
              <NoteCard key={note.id} note={note} onSave={save} onEdit={edit} onRemove={remove} />
            ))}
          </div>
        </>
      )}
      {others.length > 0 && (
        <>
          {pinned.length > 0 && <h2 className="notes-heading">Others</h2>}
          <div className="notes-grid">
            {others.map((note) => (
              <NoteCard key={note.id} note={note} onSave={save} onEdit={edit} onRemove={remove} />
            ))}
          </div>
        </>
      )}

      {form && (
        <GlassModal title={form.id ? "Edit note" : "New note"} onClose={() => { setForm(null); setError(""); }} onSubmit={handleSubmit} error={error} submitLabel={form.id ? "Save changes" : "Save note"}>
          <div className="money-field">
            <label htmlFor="note-title">Title</label>
            <input id="note-title" autoFocus maxLength={120} placeholder="Example: Spring interview notes" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
          <div className="money-field">
            <label htmlFor="note-content">Note</label>
            <textarea id="note-content" rows={5} placeholder="Write your note here…" value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} />
          </div>

          <fieldset className="note-form-list">
            <legend>Checklist (optional)</legend>
            {form.checklist.map((item, index) => (
              <div key={item.id} className="note-form-item">
                <input type="checkbox" checked={item.done === true} aria-label={`Item ${index + 1} done`} onChange={(e) => setItem(item.id, { done: e.target.checked })} />
                <input value={item.text} maxLength={120} placeholder={`Item ${index + 1}`} aria-label={`Item ${index + 1}`} onChange={(e) => setItem(item.id, { text: e.target.value })} />
                <button type="button" className="note-icon" aria-label={`Remove item ${index + 1}`} onClick={() => setForm({ ...form, checklist: form.checklist.filter((i) => i.id !== item.id) })}>
                  <X size={14} />
                </button>
              </div>
            ))}
            <button type="button" className="secondary-button note-add-item" onClick={() => setForm({ ...form, checklist: [...form.checklist, { id: newItemId(), text: "", done: false }] })}>
              + Add item
            </button>
          </fieldset>

          <div className="note-colors" role="radiogroup" aria-label="Note colour">
            {NOTE_COLORS.map((c) => (
              <button
                type="button"
                key={c.id}
                role="radio"
                aria-checked={form.color === c.id}
                aria-label={c.label}
                title={c.label}
                className={form.color === c.id ? "is-on" : ""}
                style={{ "--swatch": c.value }}
                onClick={() => setForm((f) => ({ ...f, color: c.id }))}
              />
            ))}
            <label className="note-pin-toggle">
              <input type="checkbox" checked={form.pinned === true} onChange={(e) => { const pinned = e.target.checked; setForm((f) => ({ ...f, pinned })); }} /> Pin to top
            </label>
          </div>
        </GlassModal>
      )}
    </div>
  );
}
