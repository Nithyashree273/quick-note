"""
Quick Note Flask Backend

Request-Response Flow:
1. Browser loads GET / -> Flask serves templates/index.html.
2. Frontend JS calls fetch('/api/notes') -> Flask queries SQLite -> returns JSON list -> UI renders cards.
3. User clicks Save Note -> JS sends POST /api/notes with JSON -> Flask validates & inserts into SQLite -> returns created note JSON (201) -> UI prepends card.
4. User clicks Delete -> JS sends DELETE /api/notes/<id> -> Flask deletes row from SQLite -> returns JSON confirmation -> UI removes card.
"""

from datetime import datetime, timezone
from pathlib import Path
import sqlite3

from flask import Flask, g, jsonify, render_template, request

BASE_DIR = Path(__file__).resolve().parent
DATABASE = BASE_DIR / "notes.db"

app = Flask(__name__)


def get_db() -> sqlite3.Connection:
    """Open (or reuse) a per-request SQLite connection with dict-like row access."""
    if "db" not in g:
        conn = sqlite3.connect(DATABASE)
        conn.row_factory = sqlite3.Row
        g.db = conn
    return g.db


@app.teardown_appcontext
def close_db(exception: BaseException | None = None) -> None:
    """Close the per-request SQLite connection when the app context tears down."""
    db = g.pop("db", None)
    if db is not None:
        db.close()


def init_db() -> None:
    """Auto-create the SQLite database file and notes table on first run."""
    with sqlite3.connect(DATABASE) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS notes (
                id INTEGER PRIMARY KEY,
                content TEXT NOT NULL,
                created_at DATETIME NOT NULL
            )
            """
        )
        conn.commit()


def serialize_note(row: sqlite3.Row) -> dict:
    """Convert a SQLite Row into a JSON-serializable dictionary."""
    return {
        "id": row["id"],
        "content": row["content"],
        "created_at": row["created_at"],
    }


@app.route("/", methods=["GET"])
def index():
    """Serve the single-page HTML shell."""
    return render_template("index.html")


@app.route("/api/notes", methods=["GET"])
def get_notes():
    """
    Fetch all notes ordered newest first.
    Flow: frontend GET /api/notes -> SQLite SELECT -> JSON array -> UI renders list.
    """
    try:
        db = get_db()
        rows = db.execute(
            "SELECT id, content, created_at FROM notes ORDER BY created_at DESC, id DESC"
        ).fetchall()
        return jsonify([serialize_note(row) for row in rows]), 200
    except sqlite3.Error:
        return jsonify({"error": "Failed to load notes from database."}), 500


@app.route("/api/notes", methods=["POST"])
def create_note():
    """
    Validate and save a new note.
    Flow: frontend POST /api/notes (JSON) -> validate -> SQLite INSERT -> JSON note (201) -> UI prepends card.
    """
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict) or not isinstance(payload.get("content"), str):
        return jsonify({"error": "Invalid request payload. Expected JSON with text content."}), 400

    content = payload["content"].strip()
    if not content:
        return jsonify({"error": "Please write a note before saving."}), 400

    created_at = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    try:
        db = get_db()
        cursor = db.execute(
            "INSERT INTO notes (content, created_at) VALUES (?, ?)",
            (content, created_at),
        )
        db.commit()

        row = db.execute(
            "SELECT id, content, created_at FROM notes WHERE id = ?",
            (cursor.lastrowid,),
        ).fetchone()
        return jsonify(serialize_note(row)), 201
    except sqlite3.Error:
        return jsonify({"error": "Failed to save note to database."}), 500


@app.route("/api/notes/<int:note_id>", methods=["DELETE"])
def delete_note(note_id: int):
    """
    Delete a note by id.
    Flow: frontend DELETE /api/notes/<id> -> SQLite DELETE -> JSON response -> UI removes card.
    """
    try:
        db = get_db()
        cursor = db.execute("DELETE FROM notes WHERE id = ?", (note_id,))
        db.commit()

        if cursor.rowcount == 0:
            return jsonify({"error": "Note not found."}), 404

        return jsonify({"deleted_id": note_id}), 200
    except sqlite3.Error:
        return jsonify({"error": "Failed to delete note from database."}), 500


# Ensure database and table exist even when launched via `flask run` or WSGI
init_db()

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)
