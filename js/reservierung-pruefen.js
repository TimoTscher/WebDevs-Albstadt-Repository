const keinEntwurf = document.getElementById("kein-entwurf");
const pruefung = document.getElementById("pruefung");
const daten = document.getElementById("daten");
const meldung = document.getElementById("meldung");
const zeitwahlLink = document.getElementById("zeitwahl-link");
const bestaetigen = document.getElementById("bestaetigen");

let sendet = false;

function ladeEntwurf() {
    try {
        const entwurf = JSON.parse(sessionStorage.getItem(DRAFT_KEY));
        if (!entwurf || typeof entwurf !== "object") {
            return null;
        }
        for (const feld of PFLICHTFELDER) {
            if (entwurf[feld] === undefined || entwurf[feld] === null || String(entwurf[feld]).trim() === "") {
                return null;
            }
        }
        return entwurf;
    } catch (err) {
        return null;
    }
}

const entwurf = ladeEntwurf();

if (!entwurf) {
    keinEntwurf.hidden = false;
} else {
    pruefung.hidden = false;
    zeigeDaten(daten, entwurf, false);
}

function baueAnfrage() {
    const anfrage = {};
    for (const [key] of FELDER) {
        anfrage[key] = entwurf[key] === undefined || entwurf[key] === null ? "" : entwurf[key];
    }
    anfrage.personenanzahl = Number(anfrage.personenanzahl);
    return anfrage;
}

function zeigeFehler(text, mitZeitwahl) {
    zeigeMeldung(meldung, text);
    zeitwahlLink.hidden = !mitZeitwahl;
    sendet = false;
    bestaetigen.disabled = false;
    bestaetigen.textContent = "ERNEUT VERSUCHEN";
}

async function senden() {
    if (sendet) {
        return;
    }
    sendet = true;
    bestaetigen.disabled = true;
    bestaetigen.textContent = "WIRD GESENDET...";
    meldung.hidden = true;
    zeitwahlLink.hidden = true;

    let antwort;
    try {
        antwort = await fetch(API_BASE_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(baueAnfrage())
        });
    } catch (err) {
        zeigeMeldung(
            meldung,
            "Es wurde keine Bestätigung empfangen. Ob die Reservierung gespeichert wurde, ist unklar. Bitte senden Sie sie nicht erneut ab und kontaktieren Sie uns."
        );
        bestaetigen.textContent = "STATUS UNKLAR";
        return;
    }   

    let body = null;
    try {
        body = await antwort.json();
    } catch (err) {
        body = null;
    }

    if (antwort.ok && body && body.id !== undefined && body.id !== null) {
        sessionStorage.removeItem(DRAFT_KEY);
        window.location.href = "reservierung-bestaetigung.html?id=" + encodeURIComponent(body.id);
        return;
    }

    const serverText = body && body.fehler && body.nachricht ? body.nachricht : null;

    if (antwort.status === 409) {
        zeigeFehler(serverText || "Für diesen Zeitraum ist kein Tisch mehr frei.", true);
    } else if (antwort.status === 400) {
        zeigeFehler(serverText || "Die Angaben sind ungültig. Bitte korrigieren Sie sie.", false);
    } else {
        zeigeMeldung(
            meldung,
            "Die Reservierung konnte nicht bestätigt werden. Ihr Buchungsstatus ist unklar. Bitte senden Sie die Anfrage nicht erneut ab und kontaktieren Sie uns."
        );
        bestaetigen.textContent = "STATUS UNKLAR";
    }
}

bestaetigen.addEventListener("click", senden);
