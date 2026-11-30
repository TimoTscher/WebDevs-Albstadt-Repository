const laden = document.getElementById("laden");
const fehler = document.getElementById("fehler");
const fehlerText = document.getElementById("fehler-text");
const erfolg = document.getElementById("erfolg");
const daten = document.getElementById("daten");
const neuLaden = document.getElementById("neu-laden");

const id = new URLSearchParams(window.location.search).get("id");

function zeigeBuchung(buchung) {
    zeigeDaten(daten, buchung, true);
    fuegeZeileHinzu(daten, "Reservierungs-Nr.:", String(buchung.id));
    if (buchung.tischid) {
        fuegeZeileHinzu(daten, "Tisch:", String(buchung.tischid));
    }
    laden.hidden = true;
    fehler.hidden = true;
    erfolg.hidden = false;
}

function zeigeFehler(text, erneut) {
    laden.hidden = true;
    erfolg.hidden = true;
    fehlerText.textContent = text;
    neuLaden.hidden = !erneut;
    fehler.hidden = false;
}

async function ladeBuchung() {
    laden.hidden = false;
    fehler.hidden = true;

    let antwort;
    try {
        antwort = await fetch(API_BASE_URL + "/gib/" + encodeURIComponent(id));
    } catch (err) {
        zeigeFehler("Die Buchung konnte nicht geladen werden. Bitte versuchen Sie es erneut.", true);
        return;
    }

    if (antwort.status === 404) {
        zeigeFehler("Diese Buchung wurde nicht gefunden.", false);
        return;
    }

    let buchung = null;
    try {
        buchung = await antwort.json();
    } catch (err) {
        buchung = null;
    }

    if (!antwort.ok || !buchung || buchung.id === undefined || !buchung.datum || !buchung.uhrzeit) {
        zeigeFehler("Die Buchung konnte nicht geladen werden. Bitte versuchen Sie es erneut.", true);
        return;
    }

    zeigeBuchung(buchung);
}

neuLaden.addEventListener("click", ladeBuchung);

if (!/^\d+$/.test(id || "")) {
    zeigeFehler("Es wurde keine gültige Buchungsnummer übergeben.", false);
} else {
    ladeBuchung();
}
