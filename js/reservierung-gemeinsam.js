const API_BASE_URL = "http://localhost:8000/api/tischreservierung";
const DRAFT_KEY = "reservationDraft";

const FELDER = [
    ["vorname", "Vorname:"],
    ["nachname", "Nachname:"],
    ["email", "E-Mail:"],
    ["telefon", "Telefonnummer:"],
    ["datum", "Datum:"],
    ["uhrzeit", "Uhrzeit:"],
    ["personenanzahl", "Personenanzahl:"],
    ["sitzbereich", "Sitzbereich:"],
    ["anmerkung", "Anmerkung:"]
];

const PFLICHTFELDER = ["vorname", "nachname", "email", "personenanzahl", "datum", "uhrzeit", "sitzbereich"];

function formatDatum(iso) {
    const teile = String(iso).split("-");
    if (teile.length !== 3) {
        return String(iso);
    }
    return teile[2] + "." + teile[1] + "." + teile[0];
}

function formatUhrzeit(uhrzeit, mitEnde) {
    if (!mitEnde) {
        return uhrzeit + " Uhr";
    }
    const teile = String(uhrzeit).split(":");
    const ende = String(Number(teile[0]) + 2).padStart(2, "0") + ":" + teile[1];
    return uhrzeit + " – " + ende + " Uhr";
}

function formatWert(key, wert, mitEnde) {
    if (wert === undefined || wert === null || String(wert).trim() === "") {
        return "Nicht angegeben";
    }
    if (key === "datum") {
        return formatDatum(wert);
    }
    if (key === "uhrzeit") {
        return formatUhrzeit(wert, mitEnde);
    }
    if (key === "sitzbereich") {
        return wert === "drinnen" ? "Drinnen" : "Draußen";
    }
    return String(wert);
}

function fuegeZeileHinzu(container, label, text) {
    const dt = document.createElement("dt");
    dt.textContent = label;
    const dd = document.createElement("dd");
    dd.textContent = text;
    container.append(dt, dd);
}

function zeigeDaten(container, daten, mitEnde) {
    container.replaceChildren();
    for (const [key, label] of FELDER) {
        fuegeZeileHinzu(container, label, formatWert(key, daten[key], mitEnde));
    }
}

function zeigeMeldung(element, text) {
    element.textContent = text;
    element.hidden = false;
}
