"""Flask entry point for the Christmas campaign."""
import os
from datetime import timedelta

from flask import Flask, render_template, request, jsonify, session

import service
import chat_storage

app = Flask(__name__)
app.secret_key = os.environ.get("FLASK_SECRET_KEY", "rbo-cinema-dev-key")

API_KEY = os.environ.get("ZHIPU_API_KEY", "")


@app.route("/")
def index():
    chat_storage.cleanup_empty_sessions()
    if "current_session_id" not in session:
        sessions = chat_storage.list_sessions()
        if sessions:
            session["current_session_id"] = sessions[0]["session_id"]
        else:
            session["current_session_id"] = chat_storage.create_session()
    return render_template("index.html", api_key_configured=bool(API_KEY))


@app.route("/api/films")
def api_films():
    catalogue = request.args.get("catalogue", "false").lower() == "true"
    return jsonify(service.get_film_info(catalogue=catalogue))


@app.route("/api/films/<title>")
def api_film_info(title):
    return jsonify(service.get_film_info(title))


@app.route("/api/screenings/listings", methods=["POST"])
def api_venue_listings():
    data = request.get_json(force=True)
    result = service.lookup_venue_listings(**data)
    return jsonify(result)


@app.route("/api/screenings/search", methods=["POST"])
def api_search_screenings():
    data = request.get_json(force=True)
    result = service.search_screenings(**data)
    return jsonify(result)


@app.route("/api/sessions")
def api_list_sessions():
    sessions = chat_storage.list_sessions()
    sessions = [s for s in sessions if s["message_count"] > 0]
    return jsonify(sessions)


@app.route("/api/sessions", methods=["POST"])
def api_create_session():
    sid = chat_storage.create_session()
    session["current_session_id"] = sid
    return jsonify({"session_id": sid})


@app.route("/api/sessions/<session_id>")
def api_load_session(session_id):
    loaded = chat_storage.load_session(session_id)
    if loaded:
        session["current_session_id"] = session_id
        return jsonify(loaded)
    return jsonify({"error": "Session not found"}), 404


@app.route("/api/sessions/<session_id>", methods=["DELETE"])
def api_delete_session(session_id):
    chat_storage.delete_session(session_id)
    if session.get("current_session_id") == session_id:
        session["current_session_id"] = chat_storage.create_session()
    return jsonify({"ok": True})


@app.route("/api/chat", methods=["POST"])
def api_chat():
    if not API_KEY:
        return jsonify({"error": "Chat requires a configured GLM key."}), 403
    data = request.get_json(force=True)
    messages = data.get("messages", [])
    sid = data.get("session_id") or session.get("current_session_id")
    if not sid:
        sid = chat_storage.create_session()
        session["current_session_id"] = sid
    chat_storage.save_messages(sid, messages)
    reply, trace = service.run_chat(messages, API_KEY)
    messages.append({"role": "assistant", "content": reply})
    chat_storage.save_messages(sid, messages)
    return jsonify({"reply": reply, "trace": trace, "session_id": sid})


@app.route("/api/today")
def api_today():
    return jsonify({"today": service.today().isoformat()})


@app.template_filter("timedelta_days")
def timedelta_days_filter(days):
    return service.today() + timedelta(days=days)


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=True)
