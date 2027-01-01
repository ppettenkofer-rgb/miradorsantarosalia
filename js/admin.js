// ==========================
// Mirador Santa Rosalia
// admin.js — beschikbaarheid beheren
// ==========================

const ADMIN_SALT = "mirador-sr-admin-v1";

// SHA-256 van ADMIN_SALT + wachtwoord.
// Standaardwachtwoord: Mirador2026!
// Wijzig het wachtwoord via de instructie in README of door deze hash te vervangen.
const ADMIN_PASSWORD_HASH =
    "a1dad076dca6951d64a80e1a9602d631a3bf0b5c56e72436146ac7a06d36ad7e";

const STORAGE_KEY = "msrAvailability";
const SESSION_KEY = "msrAdminSession";

const adminState = {
    blocked: new Set(),
    selectionStart: null,
    viewDate: null,
    loaded: false
};

const adminElements = {};

function startOfDay(date) {

    return new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate()
    );

}

function toISODate(date) {

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;

}

function parseISODate(value) {

    const parts = value.split("-").map(Number);

    return new Date(parts[0], parts[1] - 1, parts[2]);

}

function addDays(date, amount) {

    return new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate() + amount
    );

}

function eachDayISO(from, to, callback) {

    let cursor = parseISODate(from);
    const end = parseISODate(to);

    while (cursor.getTime() <= end.getTime()) {
        callback(toISODate(cursor));
        cursor = addDays(cursor, 1);
    }

}

function normalizeRange(from, to) {

    return from <= to
        ? { from, to }
        : { from: to, to: from };

}

function addRangeToSet(set, from, to) {

    const range = normalizeRange(from, to);

    eachDayISO(range.from, range.to, iso => set.add(iso));

}

function removeRangeFromSet(set, from, to) {

    const range = normalizeRange(from, to);

    eachDayISO(range.from, range.to, iso => set.delete(iso));

}

function rangeFullyBlocked(from, to) {

    const range = normalizeRange(from, to);
    let fullyBlocked = true;

    eachDayISO(range.from, range.to, iso => {
        if (!adminState.blocked.has(iso)) {
            fullyBlocked = false;
        }
    });

    return fullyBlocked;

}

function compressBlocked() {

    const dates = [...adminState.blocked].sort();
    const ranges = [];

    let start = null;
    let previous = null;

    dates.forEach(iso => {

        if (!start) {
            start = iso;
            previous = iso;
            return;
        }

        const expected = toISODate(addDays(parseISODate(previous), 1));

        if (iso === expected) {
            previous = iso;
            return;
        }

        ranges.push({ from: start, to: previous });
        start = iso;
        previous = iso;

    });

    if (start) {
        ranges.push({ from: start, to: previous });
    }

    return ranges;

}

// Compacte SHA-256 implementatie, zodat inloggen ook werkt
// zonder https-context (bijvoorbeeld bij lokaal testen via file://).

function sha256Fallback(ascii) {

    function rightRotate(value, amount) {
        return (value >>> amount) | (value << (32 - amount));
    }

    const mathPow = Math.pow;
    const maxWord = mathPow(2, 32);

    let result = "";
    const words = [];

    const asciiBitLength = ascii.length * 8;

    let hash = sha256Fallback.h = sha256Fallback.h || [];
    const k = sha256Fallback.k = sha256Fallback.k || [];

    let primeCounter = k.length;
    const isComposite = {};

    for (let candidate = 2; primeCounter < 64; candidate += 1) {

        if (!isComposite[candidate]) {

            for (let i = 0; i < 313; i += candidate) {
                isComposite[i] = candidate;
            }

            hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
            k[primeCounter] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
            primeCounter += 1;

        }

    }

    ascii += "\x80";

    while (ascii.length % 64 - 56) {
        ascii += "\x00";
    }

    for (let i = 0; i < ascii.length; i += 1) {

        const code = ascii.charCodeAt(i);

        if (code >> 8) {
            return "";
        }

        words[i >> 2] |= code << (((3 - i) % 4) * 8);

    }

    words[words.length] = (asciiBitLength / maxWord) | 0;
    words[words.length] = asciiBitLength;

    for (let j = 0; j < words.length;) {

        const w = words.slice(j, j += 16);
        const oldHash = hash;
        hash = hash.slice(0, 8);

        for (let i = 0; i < 64; i += 1) {

            const w15 = w[i - 15];
            const w2 = w[i - 2];

            const a = hash[0];
            const e = hash[4];

            const temp1 = hash[7] +
                (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
                ((e & hash[5]) ^ ((~e) & hash[6])) +
                k[i] +
                (w[i] = i < 16 ? w[i] : (
                    w[i - 16] +
                    (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                    w[i - 7] +
                    (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))
                ) | 0);

            const temp2 =
                (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
                ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));

            hash = [(temp1 + temp2) | 0].concat(hash);
            hash[4] = (hash[4] + temp1) | 0;

        }

        for (let i = 0; i < 8; i += 1) {
            hash[i] = (hash[i] + oldHash[i]) | 0;
        }

    }

    for (let i = 0; i < 8; i += 1) {

        for (let j = 3; j + 1; j -= 1) {

            const value = (hash[i] >> (j * 8)) & 255;

            result += (value < 16 ? "0" : "") + value.toString(16);

        }

    }

    return result;

}

async function sha256Hex(text) {

    if (
        window.crypto &&
        window.crypto.subtle &&
        window.isSecureContext
    ) {

        const data = new TextEncoder().encode(text);
        const buffer = await window.crypto.subtle.digest("SHA-256", data);

        return Array.from(new Uint8Array(buffer))
            .map(byte => byte.toString(16).padStart(2, "0"))
            .join("");

    }

    return sha256Fallback(text);

}

function hasSession() {

    try {
        return sessionStorage.getItem(SESSION_KEY) === "1";
    } catch (error) {
        return false;
    }

}

function setStatus(message) {

    if (adminElements.status) {
        adminElements.status.textContent = message;
    }

}

function saveAvailability() {

    const payload = {
        updated: new Date().toISOString(),
        blocked: compressBlocked()
    };

    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (error) {
        setStatus("Let op: de wijzigingen konden niet lokaal worden opgeslagen.");
    }

    return payload;

}

async function loadAvailabilityData() {

    if (adminState.loaded) {
        return;
    }

    let data = null;

    try {
        const stored = localStorage.getItem(STORAGE_KEY);

        if (stored) {
            data = JSON.parse(stored);
        }
    } catch (error) {
        data = null;
    }

    if (!data) {

        try {
            const response = await fetch(
                `data/availability.json?v=${Date.now()}`,
                { cache: "no-store" }
            );

            if (response.ok) {
                data = await response.json();
            }
        } catch (error) {
            data = null;
        }

    }

    adminState.blocked = new Set();

    if (data && Array.isArray(data.blocked)) {

        data.blocked.forEach(entry => {

            if (entry && entry.from && entry.to) {
                addRangeToSet(adminState.blocked, entry.from, entry.to);
            }

        });

    }

    adminState.loaded = true;

}

function renderAdminCalendar() {

    const grid = adminElements.calendar;

    if (!grid) {
        return;
    }

    const today = startOfDay(new Date());

    if (!adminState.viewDate) {
        adminState.viewDate = new Date(today.getFullYear(), today.getMonth(), 1);
    }

    const view = adminState.viewDate;

    const monthFormatter = new Intl.DateTimeFormat("nl-NL", {
        month: "long",
        year: "numeric"
    });

    const weekdayFormatter = new Intl.DateTimeFormat("nl-NL", {
        weekday: "short"
    });

    const dayFormatter = new Intl.DateTimeFormat("nl-NL", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
    });

    adminElements.month.textContent = monthFormatter.format(view);

    const firstDay = new Date(view.getFullYear(), view.getMonth(), 1);
    const startIndex = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();

    const cells = [];

    for (let i = 0; i < startIndex; i += 1) {
        cells.push(null);
    }

    for (let day = 1; day <= daysInMonth; day += 1) {
        cells.push(new Date(view.getFullYear(), view.getMonth(), day));
    }

    while (cells.length % 7 !== 0) {
        cells.push(null);
    }

    const weekdays = [];

    for (let i = 0; i < 7; i += 1) {

        const sample = new Date(2024, 0, 1 + i);

        weekdays.push(
            `<th scope="col"><abbr title="${weekdayFormatter.format(sample)}">${weekdayFormatter.format(sample)}</abbr></th>`
        );

    }

    let rows = "";

    for (let index = 0; index < cells.length; index += 7) {

        rows += "<tr>";

        for (let offset = 0; offset < 7; offset += 1) {

            const date = cells[index + offset];

            if (!date) {
                rows += '<td class="admin-cell is-empty"></td>';
                continue;
            }

            const iso = toISODate(date);
            const isBlocked = adminState.blocked.has(iso);
            const isSelected =
                adminState.selectionStart &&
                toISODate(adminState.selectionStart) === iso;
            const isToday =
                date.getFullYear() === today.getFullYear() &&
                date.getMonth() === today.getMonth() &&
                date.getDate() === today.getDate();

            let classes = "admin-day";

            if (isBlocked) {
                classes += " is-blocked";
            }

            if (isSelected) {
                classes += " is-selected";
            }

            if (isToday) {
                classes += " is-today";
            }

            const label = isBlocked
                ? `${dayFormatter.format(date)} — geblokkeerd`
                : dayFormatter.format(date);

            rows +=
                `<td class="admin-cell"><button type="button" class="${classes}" data-date="${iso}" aria-label="${label}" aria-pressed="${isBlocked}">${date.getDate()}</button></td>`;

        }

        rows += "</tr>";

    }

    grid.innerHTML =
        `<table class="admin-table"><thead><tr>${weekdays.join("")}</tr></thead><tbody>${rows}</tbody></table>`;

}

function formatRange(range) {

    const formatter = new Intl.DateTimeFormat("nl-NL", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });

    const from = parseISODate(range.from);
    const to = parseISODate(range.to);

    if (range.from === range.to) {
        return formatter.format(from);
    }

    return `${formatter.format(from)} – ${formatter.format(to)}`;

}

function renderBlockedList() {

    const list = adminElements.list;
    const empty = adminElements.empty;

    if (!list || !empty) {
        return;
    }

    const ranges = compressBlocked();

    list.innerHTML = ranges
        .map(range => {

            const nights = Math.round(
                (parseISODate(range.to) - parseISODate(range.from)) / 86400000
            ) + 1;

            const label = nights === 1
                ? "1 dag"
                : `${nights} dagen`;

            return `<li class="admin-list-item">
<span class="admin-list-text"><strong>${formatRange(range)}</strong><span>${label}</span></span>
<button type="button" class="admin-remove" data-from="${range.from}" data-to="${range.to}" aria-label="Verwijder ${formatRange(range)}">Verwijderen</button>
</li>`;

        })
        .join("");

    empty.hidden = ranges.length > 0;

}

function handleDayClick(date) {

    const iso = toISODate(date);

    if (!adminState.selectionStart) {
        adminState.selectionStart = date;
        renderAdminCalendar();
        return;
    }

    const start = adminState.selectionStart;
    const from = toISODate(start) <= iso ? toISODate(start) : iso;
    const to = toISODate(start) <= iso ? iso : toISODate(start);

    if (from === to) {

        if (adminState.blocked.has(from)) {
            adminState.blocked.delete(from);
        } else {
            adminState.blocked.add(from);
        }

    } else if (rangeFullyBlocked(from, to)) {

        removeRangeFromSet(adminState.blocked, from, to);

    } else {

        addRangeToSet(adminState.blocked, from, to);

    }

    adminState.selectionStart = null;

    saveAvailability();
    renderAdminCalendar();
    renderBlockedList();
    setStatus("Wijzigingen opgeslagen op dit apparaat. Vergeet niet te publiceren.");

}

function shiftMonth(delta) {

    const base = adminState.viewDate || new Date();

    adminState.viewDate = new Date(
        base.getFullYear(),
        base.getMonth() + delta,
        1
    );

    renderAdminCalendar();

}

function exportAvailability() {

    const payload = saveAvailability();

    const blob = new Blob(
        [JSON.stringify(payload, null, 2)],
        { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "availability.json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);

    setStatus("Bestand gedownload. Upload availability.json naar de map data/ op de server.");

}

function importAvailability(event) {

    const file = event.target.files && event.target.files[0];

    if (!file) {
        return;
    }

    const reader = new FileReader();

    reader.onload = () => {

        try {

            const data = JSON.parse(reader.result);

            if (!data || !Array.isArray(data.blocked)) {
                throw new Error("Ongeldig bestand");
            }

            adminState.blocked = new Set();

            data.blocked.forEach(entry => {

                if (entry && entry.from && entry.to) {
                    addRangeToSet(adminState.blocked, entry.from, entry.to);
                }

            });

            adminState.selectionStart = null;

            saveAvailability();
            renderAdminCalendar();
            renderBlockedList();
            setStatus("Bestand geïmporteerd.");

        } catch (error) {

            setStatus("Ongeldig bestand. Kies een geldig availability.json bestand.");

        }

        event.target.value = "";

    };

    reader.readAsText(file);

}

function resetAvailability() {

    if (!window.confirm("Weet je zeker dat je alle geblokkeerde periodes wilt wissen?")) {
        return;
    }

    adminState.blocked = new Set();
    adminState.selectionStart = null;

    saveAvailability();
    renderAdminCalendar();
    renderBlockedList();
    setStatus("Alle geblokkeerde periodes zijn gewist.");

}

function cacheElements() {

    adminElements.login = document.getElementById("adminLogin");
    adminElements.panel = document.getElementById("adminPanel");
    adminElements.loginForm = document.getElementById("loginForm");
    adminElements.password = document.getElementById("adminPassword");
    adminElements.loginError = document.getElementById("loginError");
    adminElements.logout = document.getElementById("logoutButton");
    adminElements.calendar = document.getElementById("adminCalendar");
    adminElements.month = document.getElementById("adminMonth");
    adminElements.prev = document.getElementById("adminPrev");
    adminElements.next = document.getElementById("adminNext");
    adminElements.list = document.getElementById("blockedList");
    adminElements.empty = document.getElementById("blockedEmpty");
    adminElements.export = document.getElementById("exportButton");
    adminElements.import = document.getElementById("importInput");
    adminElements.reset = document.getElementById("resetButton");
    adminElements.status = document.getElementById("adminStatus");

}

function showLogin() {

    adminElements.login.hidden = false;
    adminElements.panel.hidden = true;

    if (adminElements.password) {
        adminElements.password.focus();
    }

}

async function startAdmin() {

    adminElements.login.hidden = true;
    adminElements.panel.hidden = false;

    await loadAvailabilityData();

    renderAdminCalendar();
    renderBlockedList();
    setStatus("Klaar om de beschikbaarheid te beheren.");

}

async function handleLogin(event) {

    event.preventDefault();

    const password = adminElements.password.value;
    const error = adminElements.loginError;

    error.hidden = true;

    if (!password) {
        error.textContent = "Voer het wachtwoord in.";
        error.hidden = false;
        return;
    }

    const hash = await sha256Hex(ADMIN_SALT + password);

    if (hash === ADMIN_PASSWORD_HASH) {

        try {
            sessionStorage.setItem(SESSION_KEY, "1");
        } catch (sessionError) {
            // Sessie wordt niet onthouden als opslag geblokkeerd is.
        }

        adminElements.password.value = "";
        startAdmin();

    } else {

        error.textContent = "Onjuist wachtwoord.";
        error.hidden = false;
        adminElements.password.value = "";
        adminElements.password.focus();

        await new Promise(resolve => window.setTimeout(resolve, 400));

    }

}

function logout() {

    try {
        sessionStorage.removeItem(SESSION_KEY);
    } catch (error) {
        // Negeer.
    }

    window.location.reload();

}

document.addEventListener("DOMContentLoaded", () => {

    cacheElements();

    adminElements.loginForm.addEventListener("submit", handleLogin);
    adminElements.logout.addEventListener("click", logout);

    adminElements.prev.addEventListener("click", () => shiftMonth(-1));
    adminElements.next.addEventListener("click", () => shiftMonth(1));

    adminElements.calendar.addEventListener("click", event => {

        const button = event.target.closest("button[data-date]");

        if (!button) {
            return;
        }

        handleDayClick(parseISODate(button.dataset.date));

    });

    adminElements.list.addEventListener("click", event => {

        const button = event.target.closest("button[data-from]");

        if (!button) {
            return;
        }

        removeRangeFromSet(
            adminState.blocked,
            button.dataset.from,
            button.dataset.to
        );

        saveAvailability();
        renderAdminCalendar();
        renderBlockedList();
        setStatus("Periode verwijderd.");

    });

    adminElements.export.addEventListener("click", exportAvailability);
    adminElements.import.addEventListener("change", importAvailability);
    adminElements.reset.addEventListener("click", resetAvailability);

    if (hasSession()) {
        startAdmin();
    } else {
        showLogin();
    }

});
