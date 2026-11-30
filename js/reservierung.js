const API_BASE_URL = "http://localhost:8000/api/tischreservierung";

const calendarMonth = document.querySelector(".calendar-month");
const calendarGrid = document.querySelector(".calendar-grid");
const nextMonthButton = document.querySelector(".cal-arrow.next");
const prevMonthButton = document.querySelector(".cal-arrow.prev");
const timeSlots = document.querySelector(".time-slots");
const reservationForm = document.querySelector(".reservation-form");
const formError = document.querySelector(".form-error");
const earlierTimeButton = document.querySelector(".time-arrow.up");
const laterTimeButton = document.querySelector(".time-arrow.down");
const guestCountSelect = document.querySelector("#guest-count");
const submitButton = document.querySelector(".btn-submit");

const dateFormatter = new Intl.DateTimeFormat("de-DE", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
});

const monthFormatter = new Intl.DateTimeFormat("de-DE", {
    month: "long",
    year: "numeric",
    timeZone: "Europe/Berlin"
});

const today = new Date();
const dateParts = dateFormatter.formatToParts(today);

const todayYear = Number(dateParts.find(part => part.type === "year").value);
const todayMonth = Number(dateParts.find(part => part.type === "month").value) - 1;
const todayDay = Number(dateParts.find(part => part.type === "day").value);
const todayDate = Date.UTC(todayYear, todayMonth, todayDay);

let displayedYear = todayYear;
let displayedMonth = todayMonth;
let selectedDate = todayDate;
let selectedArea = document.querySelector('input[name="seating"]:checked').value;
let selectedTime = null;
let currentSlots = [];
let availabilityRequestId = 0;
let isLoadingAvailability = false;

function formatDateForApi(dateValue) {
    return new Date(dateValue).toISOString().slice(0, 10);
}

function getSelectedGuests() {
    const raw = Number(guestCountSelect ? guestCountSelect.value : 1);
    if (Number.isInteger(raw) && raw >= 1 && raw <= 6) {
        return raw;
    }
    return 1;
}

function isSlotInFuture(dateValue, hour) {
    const formatter = new Intl.DateTimeFormat("de-DE", {
        timeZone: "Europe/Berlin",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23"
    });

    const parts = formatter.formatToParts(new Date());
    const getPart = type => Number(parts.find(part => part.type === type).value);

    const currentDate = Date.UTC(
        getPart("year"),
        getPart("month") - 1,
        getPart("day")
    );

    const currentMinutes = getPart("hour") * 60 + getPart("minute");

    return dateValue > currentDate ||
        (dateValue === currentDate && hour * 60 > currentMinutes);
}

function showFormError(message) {
    formError.textContent = message;
    formError.hidden = false;
}

function clearFormError() {
    formError.textContent = "";
    formError.hidden = true;
}

function renderCalendar() {
    calendarMonth.textContent = monthFormatter.format(
        new Date(Date.UTC(displayedYear, displayedMonth, 1, 12))
    );

    const daysInMonth = new Date(
        Date.UTC(displayedYear, displayedMonth + 1, 0, 12)
    ).getUTCDate();

    const firstWeekday = new Date(
        Date.UTC(displayedYear, displayedMonth, 1, 12)
    ).getUTCDay();

    const emptyCells = (firstWeekday + 6) % 7;

    calendarGrid.replaceChildren();

    for (let i = 0; i < emptyCells; i++) {
        const emptyCell = document.createElement("span");
        calendarGrid.append(emptyCell);
    }

    for (let day = 1; day <= daysInMonth; day++) {
        const dayButton = document.createElement("button");
        dayButton.type = "button";
        dayButton.classList.add("cal-day");

        const buttonDate = Date.UTC(displayedYear, displayedMonth, day);

        if (buttonDate < todayDate) {
            dayButton.classList.add("muted");
            dayButton.disabled = true;
        } else if (buttonDate === selectedDate) {
            dayButton.classList.add("selected");
        } else {
            dayButton.classList.add("available");
        }
        dayButton.textContent = day;

        dayButton.addEventListener("click", () => {
            selectedDate = buttonDate;
            clearFormError();
            updateAvailability();
            renderCalendar();
        });

        calendarGrid.append(dayButton);
    }
}

async function fetchAvailabilityFromApi(dateValue, area, guests) {
    const datum = formatDateForApi(dateValue);
    const params = new URLSearchParams({
        datum,
        sitzbereich: area,
        personenanzahl: String(guests)
    });

    const response = await fetch(`${API_BASE_URL}/verfuegbarkeit?${params.toString()}`);
    const data = await response.json();

    if (!response.ok || data.fehler) {
        throw new Error(data.nachricht || "Verfügbarkeit konnte nicht geladen werden.");
    }

    return Array.isArray(data.slots) ? data.slots : [];
}

function renderTimeSlots(slots) {
    const scrollPosition = timeSlots.scrollTop;
    timeSlots.replaceChildren();

    slots.forEach(slot => {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = slot.uhrzeit;
        button.classList.add("time-slot");

        if (!slot.verfuegbar) {
            button.classList.add("muted");
            button.disabled = true;
        } else {
            if (slot.uhrzeit === selectedTime) {
                button.classList.add("selected");
            } else {
                button.classList.add("available");
            }

            button.addEventListener("click", () => {
                selectedTime = slot.uhrzeit;
                clearFormError();
                renderTimeSlots(slots);
            });
        }

        timeSlots.append(button);
    });
    timeSlots.scrollTop = scrollPosition;
}

async function updateAvailability(preferredTime = null) {
    selectedTime = null;
    currentSlots = [];
    timeSlots.scrollTop = 0;

    renderTimeSlots([]);

    if (selectedDate === null) {
        renderTimeSlots([]);
        return;
    }



    const requestId = ++availabilityRequestId;
    const guests = getSelectedGuests();

    isLoadingAvailability = true;
    submitButton.disabled = true;
    submitButton.textContent = "WIRD GELADEN...";

    try {
        const slots = await fetchAvailabilityFromApi(selectedDate, selectedArea, guests);
        if (requestId !== availabilityRequestId) {
            return;
        }
        currentSlots = slots;

        if (
            preferredTime &&
            slots.some(slot => slot.uhrzeit === preferredTime && slot.verfuegbar)
        ) {
            selectedTime = preferredTime;
        }

        renderTimeSlots(currentSlots);
    } catch (err) {
        if (requestId !== availabilityRequestId) {
            return;
        }
        selectedTime = null;
        currentSlots = [];
        renderTimeSlots([]);
        showFormError(err.message);
    }finally {
        if (requestId === availabilityRequestId) {
            isLoadingAvailability = false;
            submitButton.disabled = false;
            submitButton.textContent = "WEITER";
        }
    }
}

nextMonthButton.addEventListener("click", () => {
    displayedMonth++;
    if (displayedMonth > 11) {
        displayedMonth = 0;
        displayedYear++;
    }
    renderCalendar();
});

prevMonthButton.addEventListener("click", () => {
    displayedMonth--;
    if (displayedMonth < 0) {
        displayedMonth = 11;
        displayedYear--;
    }
    renderCalendar();
});

earlierTimeButton.addEventListener("click", () => {
    timeSlots.scrollBy({ top: -100, behavior: "smooth" });
});

laterTimeButton.addEventListener("click", () => {
    timeSlots.scrollBy({ top: 100, behavior: "smooth" });
});

document.querySelectorAll('input[name="seating"]').forEach(radio => {
    radio.addEventListener("change", () => {
        selectedArea = radio.value;
        clearFormError();
        updateAvailability();
    });
});

if (guestCountSelect) {
    guestCountSelect.addEventListener("change", () => {
        if (selectedDate !== null) {
            clearFormError();
            updateAvailability();
        }
    });
}

reservationForm.addEventListener("submit", async event => {
    event.preventDefault();
     if (isLoadingAvailability) {
    return;
    }
    clearFormError();

    if (selectedDate === null) {
        showFormError("Bitte wählen Sie ein Datum.");
        return;
    }

    if (selectedTime === null) {
        showFormError("Bitte wählen Sie eine Uhrzeit.");
        return;
    }

    const selectedHour = Number(selectedTime.split(":")[0]);
    if (!isSlotInFuture(selectedDate, selectedHour)) {
        await updateAvailability();
        renderCalendar();
        showFormError("Bitte wählen Sie einen zukünftigen Termin.");
        return;
    }

    const formData = new FormData(reservationForm);
    const personenanzahl = Number(formData.get("guests"));

    const reservationDraft = {
        vorname: String(formData.get("vorname") || "").trim(),
        nachname: String(formData.get("nachname") || "").trim(),
        email: String(formData.get("email") || "").trim(),
        telefon: String(formData.get("phone") || "").trim(),
        personenanzahl,
        datum: formatDateForApi(selectedDate),
        uhrzeit: selectedTime,
        sitzbereich: selectedArea,
        anmerkung: String(formData.get("notes") || "").trim()
    };

    if (!reservationDraft.vorname || !reservationDraft.nachname) {
        showFormError("Bitte geben Sie Ihren Vor- und Nachnamen ein.");
        return;
    }

    if (!Number.isInteger(personenanzahl) || personenanzahl < 1 || personenanzahl > 6) {
        showFormError("Bitte wählen Sie eine Personenanzahl zwischen 1 und 6.");
        return;
    }

    try {
        const slots = await fetchAvailabilityFromApi(
            selectedDate,
            selectedArea,
            personenanzahl
        );
        const stillAvailable = slots.some(
            slot => slot.uhrzeit === selectedTime && slot.verfuegbar
        );

        if (!stillAvailable) {
            currentSlots = slots;
            selectedTime = null;
            renderTimeSlots(currentSlots);
            showFormError("Dieser Zeitslot ist inzwischen belegt. Bitte wählen Sie eine andere Uhrzeit.");
            return;
        }
    } catch (err) {
        showFormError(err.message);
        return;
    }

    sessionStorage.setItem("reservationDraft", JSON.stringify(reservationDraft));
    window.location.href = "reservierung-pruefen.html";
});

renderCalendar();
renderTimeSlots([]);

const savedDraft = sessionStorage.getItem("reservationDraft");
if (savedDraft !== null) {
    const draft = JSON.parse(savedDraft);
    reservationForm.elements.namedItem("vorname").value = draft.vorname || "";
    reservationForm.elements.namedItem("nachname").value = draft.nachname || "";
    reservationForm.elements.namedItem("email").value = draft.email || "";
    reservationForm.elements.namedItem("phone").value = draft.telefon || "";
    if (draft.personenanzahl) {
        reservationForm.elements.namedItem("guests").value = String(draft.personenanzahl);
    }
    reservationForm.elements.namedItem("notes").value = draft.anmerkung || "";

    if (draft.sitzbereich === "drinnen" || draft.sitzbereich === "draussen") {
        reservationForm.elements.namedItem("seating").value = draft.sitzbereich;
        selectedArea = draft.sitzbereich;
    }

    if (draft.datum) {
        const [year, month, day] = draft.datum.split("-").map(Number);
        const restoredDate = Date.UTC(year, month - 1, day);

        if (restoredDate >= todayDate) {
            selectedDate = restoredDate;
            displayedYear = year;
            displayedMonth = month - 1;
            renderCalendar();
            updateAvailability(draft.uhrzeit);
        } else {
            showFormError("Bitte wählen Sie ein neues Datum und eine Uhrzeit.");
        }
    }
}

if (selectedDate === todayDate && currentSlots.length === 0 && !isLoadingAvailability) {
    updateAvailability();
}