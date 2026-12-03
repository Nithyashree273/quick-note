# Quick Note

A clean, single-page note-taking web application built with **Python Flask**, **SQLite**, and **plain HTML/CSS/vanilla JavaScript**.

## Features

- Create and save notes without page reloads (`POST /api/notes`)
- Rejects empty notes with clear validation feedback
- Persists notes in SQLite (`notes.db`) with auto-generated IDs and UTC timestamps
- Displays saved notes newest first on load and immediately after saving (`GET /api/notes`)
- Delete notes from both the database and UI in one click (`DELETE /api/notes/<id>`)
- Responsive card-based UI with empty state and visible error handling

## Project Structure

```text
quick-note/
├── app.py               # Flask routes and SQLite database logic
├── requirements.txt     # Python dependencies
├── README.md            # Setup and usage instructions
├── templates/
│   └── index.html       # Single-page HTML shell
└── static/
    ├── style.css        # Responsive card styling
    └── script.js        # Vanilla JS fetch() requests and DOM updates
```

## Setup & Run

1. Install dependencies:

   ```bash
   pip install -r requirements.txt
   ```

2. Start the Flask server (this automatically creates `notes.db` and the `notes` table on first run):

   ```bash
   python app.py
   ```

3. Open your browser and visit:

   ```text
   http://127.0.0.1:5000
   ```

## API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/` | Serves the single-page HTML interface |
| `GET` | `/api/notes` | Returns all notes as JSON, newest first |
| `POST` | `/api/notes` | Validates JSON `{ "content": "..." }` and creates a note |
| `DELETE` | `/api/notes/<id>` | Deletes the note with the given `id` |
