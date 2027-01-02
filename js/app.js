// ==========================
// Mirador Santa Rosalia
// app.js
// ==========================

const SUPPORTED_LANGUAGES = ["nl", "en", "de", "fr", "es", "pl"];

const LOCALES = {
    nl: "nl-NL",
    en: "en-GB",
    de: "de-DE",
    fr: "fr-FR",
    es: "es-ES",
    pl: "pl-PL"
};

const pageTitles = {

    nl: "Mirador Santa Rosalia | Luxe Appartement Spanje",

    en: "Mirador Santa Rosalia | Luxury Apartment Spain",

    de: "Mirador Santa Rosalia | Luxus Apartment Spanien",

    fr: "Mirador Santa Rosalia | Appartement de Luxe Espagne",

    es: "Mirador Santa Rosalia | Apartamento de Lujo España",

    pl: "Mirador Santa Rosalia | Luksusowy Apartament Hiszpania"

};

const calendarState = {
    initialized: false,
    viewDate: null,
    checkIn: null,
    checkOut: null
};

const calendarElements = {};

const availabilityState = {
    blocked: new Set()
};

function getTranslation(lang, key) {

    return translations[lang]
        ? translations[lang][key]
        : undefined;

}

function escapeHtml(value) {

    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);

}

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

function isDateBlocked(date) {

    return availabilityState.blocked.has(toISODate(date));

}

function rangeContainsBlocked(from, to) {

    const end = startOfDay(to);

    let cursor = startOfDay(from);

    while (cursor.getTime() < end.getTime()) {

        if (isDateBlocked(cursor)) {
            return true;
        }

        cursor = addDays(cursor, 1);

    }

    return false;

}

function loadAvailability() {

    return fetch(`data/availability.json?v=${Date.now()}`, { cache: "no-store" })
        .then(response => response.ok ? response.json() : null)
        .then(data => {

            if (!data || !Array.isArray(data.blocked)) {
                return;
            }

            data.blocked.forEach(entry => {

                if (!entry || !entry.from || !entry.to) {
                    return;
                }

                const from = entry.from <= entry.to ? entry.from : entry.to;
                const to = entry.from <= entry.to ? entry.to : entry.from;

                let cursor = parseISODate(from);
                const end = parseISODate(to);

                while (cursor.getTime() <= end.getTime()) {

                    availabilityState.blocked.add(toISODate(cursor));
                    cursor = addDays(cursor, 1);

                }

            });

        })
        .catch(() => {
            // Zonder beschikbaarheidsbestand blijft de kalender volledig open.
        });

}

function dayDifference(from, to) {

    const utc = date => Date.UTC(
        date.getFullYear(),
        date.getMonth(),
        date.getDate()
    );

    return Math.round((utc(to) - utc(from)) / 86400000);

}

function sameDay(a, b) {

    return a.getFullYear() === b.getFullYear() &&
        a.getMonth() === b.getMonth() &&
        a.getDate() === b.getDate();

}

function currentLocale() {

    const lang = document.documentElement.lang;

    return LOCALES[lang] || LOCALES.en;

}

function applyLanguage(lang) {

    if (!translations[lang]) {
        lang = "en";
    }

    try {
        localStorage.setItem("preferredLanguage", lang);
    } catch (error) {
        // Taal wordt niet onthouden als opslag geblokkeerd is.
    }

    document.documentElement.lang = lang;

    const apply = (selector, attribute, datasetKey) => {

        document
            .querySelectorAll(selector)
            .forEach(element => {

                const value =
                    getTranslation(lang, element.dataset[datasetKey]);

                if (value !== undefined) {
                    element.setAttribute(attribute, value);
                }

            });

    };

    document
        .querySelectorAll("[data-i18n]")
        .forEach(element => {

            const value =
                getTranslation(lang, element.dataset.i18n);

            if (value !== undefined) {
                element.textContent = value;
            }

        });

    apply("[data-i18n-placeholder]", "placeholder", "i18nPlaceholder");
    apply("[data-i18n-alt]", "alt", "i18nAlt");
    apply("[data-i18n-title]", "title", "i18nTitle");
    apply("[data-i18n-aria-label]", "aria-label", "i18nAriaLabel");

    document
        .querySelectorAll("[data-lang]")
        .forEach(button => {

            const isActive =
                button.dataset.lang === lang;

            button.classList.toggle("active", isActive);
            button.setAttribute("aria-pressed", String(isActive));

        });

    document.title =
        pageTitles[lang] || pageTitles.en;

    renderCalendar();

}

function detectLanguage() {

    let storedLanguage = null;

    try {
        storedLanguage = localStorage.getItem("preferredLanguage");
    } catch (error) {
        storedLanguage = null;
    }

    if (
        storedLanguage &&
        SUPPORTED_LANGUAGES.includes(storedLanguage)
    ) {
        return storedLanguage;
    }

    const browserLanguage =
        (
            navigator.language ||
            navigator.userLanguage ||
            "en"
        )
        .substring(0, 2)
        .toLowerCase();

    return SUPPORTED_LANGUAGES.includes(browserLanguage)
        ? browserLanguage
        : "en";

}

function setCurrentYear() {

    const yearElement =
        document.getElementById("currentYear");

    if (yearElement) {
        yearElement.textContent =
            new Date().getFullYear();
    }

}

function setupHeader() {

    const header =
        document.getElementById("siteHeader");

    if (!header) {
        return;
    }

    const update = () => {
        header.classList.toggle("scrolled", window.scrollY > 10);
    };

    update();
    window.addEventListener("scroll", update, { passive: true });

}

function setupBookingForm() {

    const form =
        document.getElementById("bookingForm");

    if (!form) {
        return;
    }

    const arrival =
        document.getElementById("aankomst");

    const departure =
        document.getElementById("vertrek");

    if (arrival && departure) {

        const todayISO = toISODate(startOfDay(new Date()));

        arrival.min = todayISO;
        departure.min = todayISO;

        arrival.addEventListener("change", () => {

            departure.min = arrival.value || todayISO;

            if (
                departure.value &&
                arrival.value &&
                departure.value < arrival.value
            ) {
                departure.value = "";
            }

        });

    }

    form.addEventListener("submit", event => {

        event.preventDefault();

        if (!form.checkValidity()) {
            form.reportValidity();
            return;
        }

        const lang =
            document.documentElement.lang;

        const label = key =>
            getTranslation(lang, key) || key;

        const data =
            new FormData(form);

        const lines = [

            `${label("formName")}: ${data.get("naam") || ""}`,
            `${label("formEmail")}: ${data.get("email") || ""}`,
            `${label("formArrival")}: ${data.get("aankomst") || "-"}`,
            `${label("formDeparture")}: ${data.get("vertrek") || "-"}`,
            `${label("formPersons")}: ${data.get("personen") || "-"}`,
            "",
            `${label("formMessage")}:`,
            data.get("bericht") || "-"

        ];

        const subject =
            `${label("bookingTitle")} - Mirador Santa Rosalia`;

        const mailto =
            "mailto:info@miradorsantarosalia.nl" +
            `?subject=${encodeURIComponent(subject)}` +
            `&body=${encodeURIComponent(lines.join("\n"))}`;

        window.location.href = mailto;

        const status =
            document.getElementById("formStatus");

        if (status) {
            status.textContent =
                getTranslation(lang, "formStatus") || "";
        }

    });

}

function setupCalendar() {

    const grid =
        document.getElementById("calendarGrid");

    if (!grid) {
        return;
    }

    calendarElements.grid = grid;
    calendarElements.month = document.getElementById("calendarMonth");
    calendarElements.summary = document.getElementById("calendarSummary");
    calendarElements.prev = document.getElementById("calendarPrev");
    calendarElements.next = document.getElementById("calendarNext");
    calendarElements.clear = document.getElementById("calendarClear");
    calendarElements.continueButton = document.getElementById("calendarContinue");

    const today = startOfDay(new Date());

    calendarState.viewDate =
        new Date(today.getFullYear(), today.getMonth(), 1);

    calendarState.initialized = true;

    calendarElements.prev.addEventListener("click", () => shiftMonth(-1));
    calendarElements.next.addEventListener("click", () => shiftMonth(1));
    calendarElements.clear.addEventListener("click", clearCalendar);
    calendarElements.continueButton.addEventListener("click", continueToBooking);

    grid.addEventListener("click", event => {

        const button =
            event.target.closest("button[data-date]");

        if (!button || button.disabled) {
            return;
        }

        selectDate(parseISODate(button.dataset.date));

    });

    renderCalendar();

}

function shiftMonth(delta) {

    const next = new Date(
        calendarState.viewDate.getFullYear(),
        calendarState.viewDate.getMonth() + delta,
        1
    );

    const today = startOfDay(new Date());

    const currentMonthStart =
        new Date(today.getFullYear(), today.getMonth(), 1);

    if (next.getTime() < currentMonthStart.getTime()) {
        return;
    }

    calendarState.viewDate = next;
    renderCalendar();

}

function selectDate(date) {

    if (
        !calendarState.checkIn ||
        (calendarState.checkIn && calendarState.checkOut)
    ) {

        calendarState.checkIn = date;
        calendarState.checkOut = null;

    } else if (date.getTime() <= calendarState.checkIn.getTime()) {

        calendarState.checkIn = date;
        calendarState.checkOut = null;

    } else if (rangeContainsBlocked(calendarState.checkIn, date)) {

        calendarState.checkIn = date;
        calendarState.checkOut = null;

    } else {

        calendarState.checkOut = date;

    }

    renderCalendar();

}

function clearCalendar() {

    calendarState.checkIn = null;
    calendarState.checkOut = null;

    renderCalendar();

}

function continueToBooking() {

    if (!calendarState.checkIn || !calendarState.checkOut) {
        return;
    }

    const arrival =
        document.getElementById("aankomst");

    const departure =
        document.getElementById("vertrek");

    if (arrival) {
        arrival.value = toISODate(calendarState.checkIn);
    }

    if (departure) {
        departure.value = toISODate(calendarState.checkOut);
    }

    const contact =
        document.getElementById("contact");

    const reduceMotion =
        window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (contact) {
        contact.scrollIntoView({
            behavior: reduceMotion ? "auto" : "smooth",
            block: "start"
        });
    }

    if (arrival) {
        window.setTimeout(() => {
            arrival.focus({ preventScroll: true });
        }, reduceMotion ? 0 : 400);
    }

}

function renderCalendar() {

    if (!calendarState.initialized || !calendarElements.grid) {
        return;
    }

    const lang = document.documentElement.lang;
    const locale = currentLocale();
    const today = startOfDay(new Date());

    const monthFormatter = new Intl.DateTimeFormat(locale, {
        month: "long",
        year: "numeric"
    });

    const weekdayShort = new Intl.DateTimeFormat(locale, {
        weekday: "short"
    });

    const weekdayLong = new Intl.DateTimeFormat(locale, {
        weekday: "long"
    });

    const dayFormatter = new Intl.DateTimeFormat(locale, {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
    });

    const rangeFormatter = new Intl.DateTimeFormat(locale, {
        day: "numeric",
        month: "short",
        year: "numeric"
    });

    const view = calendarState.viewDate;

    calendarElements.month.textContent =
        monthFormatter.format(view);

    const firstDay = new Date(view.getFullYear(), view.getMonth(), 1);

    const startIndex = (firstDay.getDay() + 6) % 7;

    const daysInMonth =
        new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();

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
            `<th scope="col"><abbr title="${escapeHtml(weekdayLong.format(sample))}">${escapeHtml(weekdayShort.format(sample))}</abbr></th>`
        );

    }

    let rows = "";

    for (let index = 0; index < cells.length; index += 7) {

        rows += "<tr>";

        for (let offset = 0; offset < 7; offset += 1) {

            const date = cells[index + offset];

            if (!date) {
                rows += '<td class="calendar-cell is-empty"></td>';
                continue;
            }

            const isPast = date.getTime() < today.getTime();
            const isBlocked = isDateBlocked(date);
            const isToday = sameDay(date, today);
            const isStart =
                calendarState.checkIn && sameDay(date, calendarState.checkIn);
            const isEnd =
                calendarState.checkOut && sameDay(date, calendarState.checkOut);
            const isInRange =
                calendarState.checkIn &&
                calendarState.checkOut &&
                date.getTime() > calendarState.checkIn.getTime() &&
                date.getTime() < calendarState.checkOut.getTime();

            let classes = "calendar-day";

            if (isPast) {
                classes += " is-past";
            }

            if (isBlocked) {
                classes += " is-blocked";
            }

            if (isToday) {
                classes += " is-today";
            }

            if (isInRange) {
                classes += " is-in-range";
            }

            if (isStart || isEnd) {
                classes += " is-selected";
            }

            if (isStart) {
                classes += " is-start";
            }

            if (isEnd) {
                classes += " is-end";
            }

            const unavailableLabel =
                getTranslation(lang, "calendarUnavailable");

            const ariaLabel = escapeHtml(
                isBlocked && unavailableLabel
                    ? `${dayFormatter.format(date)} — ${unavailableLabel}`
                    : dayFormatter.format(date)
            );

            const pressed =
                isStart || isEnd ? ' aria-pressed="true"' : "";

            const current =
                isToday ? ' aria-current="date"' : "";

            const disabled =
                isPast || isBlocked ? " disabled" : "";

            rows +=
                `<td class="calendar-cell"><button type="button" class="${classes}" data-date="${toISODate(date)}" aria-label="${ariaLabel}"${pressed}${current}${disabled}>${date.getDate()}</button></td>`;

        }

        rows += "</tr>";

    }

    calendarElements.grid.innerHTML =
        `<table class="calendar-table" aria-labelledby="calendarMonth"><thead><tr>${weekdays.join("")}</tr></thead><tbody>${rows}</tbody></table>`;

    const currentMonthStart =
        new Date(today.getFullYear(), today.getMonth(), 1);

    calendarElements.prev.disabled =
        view.getTime() <= currentMonthStart.getTime();

    let summary;

    if (!calendarState.checkIn) {

        summary = getTranslation(lang, "calendarHintStart");

    } else if (!calendarState.checkOut) {

        summary =
            `${rangeFormatter.format(calendarState.checkIn)} · ${getTranslation(lang, "calendarHintEnd")}`;

    } else {

        const nights =
            dayDifference(calendarState.checkIn, calendarState.checkOut);

        const unit = getTranslation(
            lang,
            nights === 1 ? "calendarNight" : "calendarNights"
        );

        summary =
            `${rangeFormatter.format(calendarState.checkIn)} – ${rangeFormatter.format(calendarState.checkOut)} · ${nights} ${unit}`;

    }

    calendarElements.summary.textContent = summary || "";

    calendarElements.continueButton.disabled =
        !(calendarState.checkIn && calendarState.checkOut);

}

function setupLightbox() {

    const lightbox =
        document.getElementById("lightbox");

    if (!lightbox) {
        return;
    }

    const image =
        document.getElementById("lightboxImage");

    const closeButton =
        lightbox.querySelector(".lightbox-close");

    const triggers = [
        ...document.querySelectorAll(".gallery-item, .resort-photo-button")
    ];

    let lastTrigger = null;

    const open = trigger => {

        const source =
            trigger.querySelector("img");

        if (!source) {
            return;
        }

        lastTrigger = trigger;
        image.src = trigger.dataset.full || source.src;
        image.alt = source.alt;

        lightbox.hidden = false;
        document.body.classList.add("lightbox-open");
        closeButton.focus();

    };

    const close = () => {

        lightbox.hidden = true;
        document.body.classList.remove("lightbox-open");
        image.src = "";

        if (lastTrigger) {
            lastTrigger.focus();
        }

    };

    triggers.forEach(trigger => {
        trigger.addEventListener("click", () => open(trigger));
    });

    closeButton.addEventListener("click", close);

    lightbox.addEventListener("click", event => {
        if (event.target === lightbox) {
            close();
        }
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape" && !lightbox.hidden) {
            close();
        }
    });

}

document.addEventListener("DOMContentLoaded", () => {

    setCurrentYear();
    applyLanguage(detectLanguage());
    setupHeader();
    setupBookingForm();
    setupLightbox();

    loadAvailability().finally(() => {
        setupCalendar();
    });

});
