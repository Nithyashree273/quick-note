/**
 * Quick Note Frontend Logic
 *
 * Request-Response Flow:
 * - Page load: fetch('/api/notes') -> Flask GET /api/notes -> SQLite SELECT -> JSON array -> render cards.
 * - Save Note: fetch('/api/notes', POST) -> Flask validates & inserts -> JSON note (201) -> prepend card.
 * - Delete Note: fetch('/api/notes/<id>', DELETE) -> Flask deletes row -> JSON confirmation -> remove card.
 */

const noteForm = document.getElementById("note-form");
const noteInput = document.getElementById("note-input");
const saveBtn = document.getElementById("save-btn");
const notesList = document.getElementById("notes-list");
const emptyState = document.getElementById("empty-state");
const notesCount = document.getElementById("notes-count");
const errorBanner = document.getElementById("error-banner");
const errorMessage = document.getElementById("error-message");
const dismissErrorBtn = document.getElementById("dismiss-error");

function showError(message) {
  errorMessage.textContent = message;
  errorBanner.hidden = false;
}

function clearError() {
  errorMessage.textContent = "";
  errorBanner.hidden = true;
}

function formatTimestamp(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function syncListState() {
  const count = notesList.children.length;
  emptyState.hidden = count > 0;
  notesCount.textContent = count === 1 ? "1 note" : `${count} notes`;
}

/**
 * Shared fetch wrapper that parses JSON and surfaces server or network errors.
 */
async function requestJson(url, options = {}) {
  const response = await fetch(url, options);
  let data = null;

  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const serverMsg = data && typeof data.error === "string" ? data.error : null;
    throw new Error(serverMsg || `Request failed (${response.status})`);
  }

  return data;
}

/**
 * Build a card DOM element for a single note without using innerHTML for user content.
 */
function createNoteCard(note) {
  const card = document.createElement("article");
  card.className = "note-card";
  card.dataset.id = String(note.id);

  const contentEl = document.createElement("p");
  contentEl.className = "note-content";
  contentEl.textContent = note.content;

  const metaEl = document.createElement("div");
  metaEl.className = "note-meta";

  const timeEl = document.createElement("time");
  timeEl.className = "note-time";
  timeEl.dateTime = note.created_at;
  timeEl.textContent = formatTimestamp(note.created_at);

  const deleteBtn = document.createElement("button");
  deleteBtn.type = "button";
  deleteBtn.className = "btn-delete";
  deleteBtn.textContent = "Delete";
  deleteBtn.addEventListener("click", () => handleDelete(note.id, card, deleteBtn));

  metaEl.append(timeEl, deleteBtn);
  card.append(contentEl, metaEl);
  return card;
}

/**
 * Load all saved notes on startup (GET /api/notes -> SQLite -> JSON -> UI).
 */
async function loadNotes() {
  clearError();
  try {
    const notes = await requestJson("/api/notes");
    notesList.replaceChildren(...notes.map(createNoteCard));
    syncListState();
  } catch (err) {
    showError(err.message || "Could not load notes. Please try again.");
    syncListState();
  }
}

/**
 * Create a new note (POST /api/notes -> SQLite -> JSON -> prepend card).
 */
async function handleSave(event) {
  event.preventDefault();
  clearError();

  const content = noteInput.value.trim();
  if (!content) {
    showError("Please write a note before saving.");
    noteInput.focus();
    return;
  }

  saveBtn.disabled = true;
  saveBtn.textContent = "Saving...";

  try {
    const createdNote = await requestJson("/api/notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content }),
    });

    const card = createNoteCard(createdNote);
    notesList.prepend(card);
    noteInput.value = "";
    noteInput.focus();
    syncListState();
  } catch (err) {
    showError(err.message || "Failed to save note. Please try again.");
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = "Save Note";
  }
}

/**
 * Delete a note (DELETE /api/notes/<id> -> SQLite -> JSON -> remove card).
 */
async function handleDelete(noteId, cardEl, deleteBtn) {
  clearError();
  deleteBtn.disabled = true;
  deleteBtn.textContent = "Deleting...";

  try {
    await requestJson(`/api/notes/${encodeURIComponent(noteId)}`, {
      method: "DELETE",
    });
    cardEl.remove();
    syncListState();
  } catch (err) {
    deleteBtn.disabled = false;
    deleteBtn.textContent = "Delete";
    showError(err.message || "Failed to delete note. Please try again.");
  }
}

noteForm.addEventListener("submit", handleSave);
dismissErrorBtn.addEventListener("click", clearError);

noteInput.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
    noteForm.requestSubmit();
  }
});

document.addEventListener("DOMContentLoaded", loadNotes);
