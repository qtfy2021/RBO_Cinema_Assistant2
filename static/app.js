let films = [];
let currentSessionId = null;
let chatHistory = [];

async function init() {
    await loadFilms();
    await loadToday();
    await loadSessions();
    setupEventListeners();
}

async function loadFilms() {
    const res = await fetch("/api/films");
    const data = await res.json();
    films = data.films || [];
    populateFilmSelects();
    if (films.length > 0) showFilmDetails(films[0].title_en);
}

async function loadToday() {
    const res = await fetch("/api/today");
    const data = await res.json();
    const today = data.today;
    document.getElementById("from-date").value = today;
    const until = new Date(today);
    until.setDate(until.getDate() + 14);
    document.getElementById("until-date").value = until.toISOString().slice(0, 10);
}

function populateFilmSelects() {
    const exploreSelect = document.getElementById("film-select");
    const screeningSelect = document.getElementById("screening-film");
    exploreSelect.innerHTML = "";
    screeningSelect.innerHTML = "";
    films.forEach(f => {
        const opt1 = document.createElement("option");
        opt1.value = f.title_en;
        opt1.textContent = f.title_en;
        exploreSelect.appendChild(opt1);
        const opt2 = document.createElement("option");
        opt2.value = f.title_en;
        opt2.textContent = f.title_en;
        screeningSelect.appendChild(opt2);
    });
}

async function showFilmDetails(title) {
    const res = await fetch(`/api/films/${encodeURIComponent(title)}`);
    const data = await res.json();
    if (!data.found) return;
    const film = data.film;
    const container = document.getElementById("film-details");
    container.innerHTML = `
        <div class="film-field"><span class="film-label">${film.company} · ${film.type}</span></div>
        <div class="film-field">${film.synopsis}</div>
        <div class="film-field">${film.runtime}</div>
        <div class="film-field">${film.creative}</div>
        <div class="film-field">${film.age}</div>
        ${film.warnings.length ? `<div class="film-field">${film.warnings.join(" ")}</div>` : ""}
        <div class="film-field"><span class="film-label">${film.broadcast}</span></div>
        <div class="film-field">
            <a href="${film.source}" target="_blank" class="film-link">Production details</a> ·
            <a href="${film.finder}" target="_blank" class="film-link">Find local screenings</a>
        </div>
    `;
}

function toggleSection(bodyId) {
    const body = document.getElementById(bodyId);
    body.classList.toggle("collapsed");
    const title = body.previousElementSibling || body.parentElement.querySelector(".section-title");
    if (body.classList.contains("collapsed")) {
        title.textContent = title.textContent.replace("▾", "▸");
    } else {
        title.textContent = title.textContent.replace("▸", "▾");
    }
}

async function findScreenings() {
    const mode = document.querySelector('input[name="mode"]:checked').value;
    const film = document.getElementById("screening-film").value;
    const location = document.getElementById("location-input").value;
    const people = parseInt(document.getElementById("people-input").value);
    const children = parseInt(document.getElementById("children-input").value);
    const startDate = document.getElementById("from-date").value;
    const deadline = document.getElementById("until-date").value;
    const period = document.getElementById("period-select").value;

    const timeMap = {
        "Any time": ["", ""],
        "Before noon": ["", "11:59"],
        "Afternoon": ["12:00", "17:59"],
        "Evening": ["18:00", ""]
    };
    const [earliestTime, latestTime] = timeMap[period];

    if (children > people || !location.trim()) {
        document.getElementById("screening-results").innerHTML =
            '<p class="info-msg">Enter a location and check the group size.</p>';
        return;
    }

    const args = {
        film, location, people, deadline,
        start_date: startDate, earliest_time: earliestTime, latest_time: latestTime
    };

    const btn = document.getElementById("find-screenings-btn");
    btn.disabled = true;
    btn.textContent = "Searching...";

    try {
        let result;
        if (mode === "listings") {
            const res = await fetch("/api/screenings/listings", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(args)
            });
            result = await res.json();
            renderListings(result, people);
        } else {
            const res = await fetch("/api/screenings/search", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ...args, children })
            });
            result = await res.json();
            renderDemoScreenings(result);
        }
    } catch (e) {
        document.getElementById("screening-results").innerHTML =
            '<p class="info-msg">Search failed. Please try again.</p>';
    } finally {
        btn.disabled = false;
        btn.textContent = "Find screenings";
    }
}

function renderListings(result, people) {
    const container = document.getElementById("screening-results");
    if (!result.ok) {
        container.innerHTML = `<p class="info-msg">${result.error}</p>`;
        return;
    }
    let html = `<p class="caption">Selected venue listings checked ${result.checked}. Confirm seats for your group of ${people} and the final price with the cinema.</p>`;
    if (result.results && result.results.length > 0) {
        result.results.forEach(row => {
            const label = row.link_kind === "session" ? "Open this screening" : "Check times and seats";
            html += `<div class="screening-row">
                <div class="venue">${row.venue}</div>
                <div class="meta">${row.date} at ${row.time}</div>
                <a href="${row.booking_url}" target="_blank" class="film-link">${label}</a>
            </div>`;
        });
    } else {
        html += '<p>No matching local screening in this guide. Check the full listings for your area.</p>';
    }
    html += `<a href="${result.finder}" target="_blank" class="film-link">Search all cinemas for ${result.film}</a>`;
    container.innerHTML = html;
}

function renderDemoScreenings(result) {
    const container = document.getElementById("screening-results");
    let html = '<p class="caption">Fictional campaign examples. Distances are between city centres. Prices are estimates.</p>';
    if (!result.ok || !result.results || result.results.length === 0) {
        html += `<p class="info-msg">${result.error || result.message || "No matching screenings."}</p>`;
    } else {
        result.results.forEach(row => {
            html += `<div class="screening-row">
                <div class="venue">${row.venue}</div>
                <div class="meta">${row.distance_km} km · £${row.estimated_total_gbp.toFixed(2)} for your group</div>
                <div class="meta">${row.screenings.map(s => `${s.date} at ${s.time}`).join(" · ")}</div>
            </div>`;
        });
    }
    const filmData = films.find(f => f.title_en === result.film);
    if (filmData) {
        html += `<a href="${filmData.finder}" target="_blank" class="film-link">Check real screenings for ${result.film}</a>`;
    }
    container.innerHTML = html;
}

async function loadSessions() {
    const res = await fetch("/api/sessions");
    const sessions = await res.json();
    const container = document.getElementById("session-list");
    if (sessions.length === 0) {
        container.innerHTML = '<p class="caption">No saved conversations yet.</p>';
        return;
    }
    container.innerHTML = `<p class="caption">${sessions.length} saved conversation(s)</p>`;
    sessions.forEach(s => {
        const item = document.createElement("div");
        item.className = "session-item";
        if (s.session_id === currentSessionId) item.classList.add("current");
        item.innerHTML = `
            <div class="session-title">${s.session_id === currentSessionId ? "▶ " : ""}${s.title}</div>
            <button class="del-btn" data-id="${s.session_id}">🗑</button>
        `;
        item.querySelector(".session-title").addEventListener("click", () => loadSession(s.session_id));
        item.querySelector(".del-btn").addEventListener("click", (e) => {
            e.stopPropagation();
            deleteSession(s.session_id);
        });
        container.appendChild(item);
    });
}

async function loadSession(sessionId) {
    const res = await fetch(`/api/sessions/${sessionId}`);
    const data = await res.json();
    if (data.messages) {
        currentSessionId = sessionId;
        chatHistory = data.messages;
        renderChatMessages();
        await loadSessions();
    }
}

async function deleteSession(sessionId) {
    await fetch(`/api/sessions/${sessionId}`, { method: "DELETE" });
    if (sessionId === currentSessionId) {
        const res = await fetch("/api/sessions", { method: "POST" });
        const data = await res.json();
        currentSessionId = data.session_id;
        chatHistory = [];
        renderChatMessages();
    }
    await loadSessions();
}

async function newConversation() {
    const res = await fetch("/api/sessions", { method: "POST" });
    const data = await res.json();
    currentSessionId = data.session_id;
    chatHistory = [];
    renderChatMessages();
    await loadSessions();
}

function clearChat() {
    chatHistory = [];
    renderChatMessages();
}

function renderChatMessages() {
    const container = document.getElementById("chat-messages");
    container.innerHTML = "";
    chatHistory.forEach(msg => {
        const div = document.createElement("div");
        div.className = `chat-msg ${msg.role}`;
        div.innerHTML = `<div class="role-label">${msg.role === "user" ? "You" : "Guide"}</div>${msg.content}`;
        container.appendChild(div);
    });
    container.scrollTop = container.scrollHeight;
}

async function sendChat() {
    const input = document.getElementById("chat-input");
    const btn = document.getElementById("chat-send-btn");
    const prompt = input.value.trim();
    if (!prompt) return;

    chatHistory.push({ role: "user", content: prompt });
    renderChatMessages();
    input.value = "";
    btn.disabled = true;

    const spinnerMsg = document.createElement("div");
    spinnerMsg.className = "chat-msg assistant";
    spinnerMsg.innerHTML = '<div class="role-label">Guide</div><span class="spinner"></span> Checking the guide…';
    document.getElementById("chat-messages").appendChild(spinnerMsg);

    try {
        const res = await fetch("/api/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ messages: chatHistory, session_id: currentSessionId })
        });
        const data = await res.json();
        spinnerMsg.remove();
        if (data.reply) {
            chatHistory.push({ role: "assistant", content: data.reply });
            currentSessionId = data.session_id;
            renderChatMessages();
            await loadSessions();
        } else if (data.error) {
            chatHistory.push({ role: "assistant", content: data.error });
            renderChatMessages();
        }
    } catch (e) {
        spinnerMsg.remove();
        chatHistory.push({ role: "assistant", content: "Connection error. Please try again." });
        renderChatMessages();
    } finally {
        btn.disabled = false;
    }
}

function setupEventListeners() {
    document.getElementById("film-select").addEventListener("change", (e) => showFilmDetails(e.target.value));
    document.getElementById("find-screenings-btn").addEventListener("click", findScreenings);
    document.getElementById("new-conversation-btn").addEventListener("click", newConversation);
    document.getElementById("clear-chat-btn").addEventListener("click", clearChat);

    const chatInput = document.getElementById("chat-input");
    const chatSendBtn = document.getElementById("chat-send-btn");
    if (chatSendBtn) {
        chatSendBtn.addEventListener("click", sendChat);
        chatInput.addEventListener("keydown", (e) => {
            if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                sendChat();
            }
        });
    }
}

init();