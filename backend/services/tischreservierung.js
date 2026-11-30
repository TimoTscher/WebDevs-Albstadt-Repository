const express = require('express');
const TischreservierungDao = require('../dao/tischreservierungDao.js');

const serviceRouter = express.Router();
const TIMEZONE = 'Europe/Berlin';

console.log('- Service Tischreservierung');

function getBerlinNowParts(date = new Date()) {
    const formatter = new Intl.DateTimeFormat('en-CA', {
        timeZone: TIMEZONE,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
    });

    const parts = {};
    for (const part of formatter.formatToParts(date)) {
        if (part.type !== 'literal') {
            parts[part.type] = part.value;
        }
    }

    const hour = Number(parts.hour === '24' ? '00' : parts.hour);
    const minute = Number(parts.minute);
    const second = Number(parts.second);
    const datum = `${parts.year}-${parts.month}-${parts.day}`;

    return { datum, hour, minute, second };
}

function getBerlinNowIsoString(date = new Date()) {
    const { datum, hour, minute, second } = getBerlinNowParts(date);
    const pad = (n) => String(n).padStart(2, '0');
    return `${datum}T${pad(hour)}:${pad(minute)}:${pad(second)}`;
}

function isValidCalendarDate(datum) {
    if (typeof datum !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(datum)) {
        return false;
    }
    const [yStr, mStr, dStr] = datum.split('-');
    const year = Number(yStr);
    const month = Number(mStr);
    const day = Number(dStr);
    if (month < 1 || month > 12 || day < 1 || day > 31) {
        return false;
    }
    const check = new Date(Date.UTC(year, month - 1, day));
    return (
        check.getUTCFullYear() === year &&
        check.getUTCMonth() === month - 1 &&
        check.getUTCDate() === day
    );
}

function getDaySchedule(datum) {
    const [yStr, mStr, dStr] = datum.split('-');
    const utcDate = new Date(Date.UTC(Number(yStr), Number(mStr) - 1, Number(dStr)));
    const dayOfWeek = utcDate.getUTCDay(); // 0 = Sun, 6 = Sat
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

    if (isWeekend) {
        return {
            openHour: 11,
            closeHour: 23,
            lastStartHour: 21 // 21:00 - 23:00
        };
    }

    return {
        openHour: 12,
        closeHour: 22,
        lastStartHour: 20 // 20:00 - 22:00
    };
}

function formatHourSlot(hour) {
    return `${String(hour).padStart(2, '0')}:00`;
}

function isSlotInPastOrStarted(datum, startHour) {
    const now = getBerlinNowParts();
    if (datum < now.datum) {
        return true;
    }
    if (datum > now.datum) {
        return false;
    }

    return startHour <= now.hour;
}

function isValidEmail(email) {
    if (typeof email !== 'string') {
        return false;
    }
    const trimmed = email.trim();
    return /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(trimmed);
}

serviceRouter.get('/tischreservierung/gib/:id', (request, response) => {
    const rawId = request.params.id;
    if (!/^\d+$/.test(rawId)) {
        response.status(400).json({
            fehler: true,
            nachricht: 'Ungültige Reservierungs-ID'
        });
        return;
    }

    const dao = new TischreservierungDao(request.app.locals.dbConnection);
    try {
        const record = dao.loadById(Number(rawId));
        response.status(200).json(record);
   } catch (ex) {
        const status = ex.statusCode === 404 ? 404 : 500;

        if (status === 500) {
            console.error('Fehler beim Laden der Reservierung:', ex);
        }

        response.status(status).json({
            fehler: true,
            nachricht: status === 404
                ? ex.message
                : 'Reservierung konnte nicht geladen werden'
        });
    }
});

serviceRouter.get('/tischreservierung/verfuegbarkeit', (request, response) => {
    const datum = typeof request.query.datum === 'string' ? request.query.datum.trim() : '';
    const sitzbereich = typeof request.query.sitzbereich === 'string' ? request.query.sitzbereich.trim() : '';

    if (!isValidCalendarDate(datum)) {
        response.status(400).json({
            fehler: true,
            nachricht: 'Parameter "datum" muss ein gültiges Datum im Format YYYY-MM-DD sein'
        });
        return;
    }

    if (sitzbereich !== 'drinnen' && sitzbereich !== 'draussen') {
        response.status(400).json({
            fehler: true,
            nachricht: 'Parameter "sitzbereich" muss "drinnen" oder "draussen" sein'
        });
        return;
    }

    const personenRaw = request.query.personenanzahl;
    let personenanzahl = 1;
    if (personenRaw !== undefined && String(personenRaw).trim() !== '') {
        const parsed = Number(personenRaw);
        if (!Number.isInteger(parsed) || parsed < 1 || parsed > 6) {
            response.status(400).json({
                fehler: true,
                nachricht: 'Parameter "personenanzahl" muss eine Ganzzahl zwischen 1 und 6 sein'
            });
            return;
        }
        personenanzahl = parsed;
    }

    const dao = new TischreservierungDao(request.app.locals.dbConnection);
    try {
        const schedule = getDaySchedule(datum);
        const slots = [];

        for (let hour = schedule.openHour; hour <= schedule.lastStartHour; hour++) {
            const uhrzeit = formatHourSlot(hour);
            const pastOrStarted = isSlotInPastOrStarted(datum, hour);
            const freeTable = pastOrStarted
                ? null
                : dao.findAvailableTable(datum, sitzbereich, personenanzahl, hour, 2);

            slots.push({
                uhrzeit,
                ende: formatHourSlot(hour + 2),
                verfuegbar: Boolean(freeTable)
            });
        }

        response.status(200).json({
            datum,
            sitzbereich,
            personenanzahl,
            slots
        });
    } catch (ex) {
        console.error('Service Tischreservierung: Fehler bei Verfügbarkeitsprüfung:', ex.message);
        response.status(500).json({
            fehler: true,
            nachricht: 'Fehler beim Prüfen der Verfügbarkeit'
        });
    }
});

serviceRouter.post('/tischreservierung', (request, response) => {
    const body = request.body || {};
    const errors = [];

    const vorname = typeof body.vorname === 'string' ? body.vorname.trim() : '';
    const nachname = typeof body.nachname === 'string' ? body.nachname.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim() : '';
    const telefon = body.telefon === undefined || body.telefon === null ? '' : String(body.telefon).trim();
    const anmerkung = body.anmerkung === undefined || body.anmerkung === null ? '' : String(body.anmerkung).trim();
    const datum = typeof body.datum === 'string' ? body.datum.trim() : '';
    const uhrzeit = typeof body.uhrzeit === 'string' ? body.uhrzeit.trim() : '';
    const sitzbereich = typeof body.sitzbereich === 'string' ? body.sitzbereich.trim() : '';
    const personenanzahl = Number(body.personenanzahl);

    if (!vorname) {
        errors.push('vorname fehlt');
    }
    if (!nachname) {
        errors.push('nachname fehlt');
    }
    if (!email || !isValidEmail(email)) {
        errors.push('email ist ungültig');
    }
    if (!Number.isInteger(personenanzahl) || personenanzahl < 1 || personenanzahl > 6) {
        errors.push('personenanzahl muss zwischen 1 und 6 liegen');
    }
    if (!isValidCalendarDate(datum)) {
        errors.push('datum muss ein gültiges Datum im Format YYYY-MM-DD sein');
    }
    if (!/^(?:[01]\d|2[0-3]):00$/.test(uhrzeit)) {
        errors.push('uhrzeit muss im Format HH:mm zur vollen Stunde liegen');
    }
    if (sitzbereich !== 'drinnen' && sitzbereich !== 'draussen') {
        errors.push('sitzbereich muss "drinnen" oder "draussen" sein');
    }

    if (errors.length > 0) {
        response.status(400).json({
            fehler: true,
            nachricht: 'Ungültige Reservierungsdaten: ' + errors.join(', ')
        });
        return;
    }

    const startHour = Number(uhrzeit.slice(0, 2));
    const schedule = getDaySchedule(datum);
    if (startHour < schedule.openHour || startHour > schedule.lastStartHour) {
        response.status(400).json({
            fehler: true,
            nachricht: `Uhrzeit ${uhrzeit} liegt außerhalb der buchbaren Zeiten (${formatHourSlot(schedule.openHour)}-${formatHourSlot(schedule.lastStartHour)})`
        });
        return;
    }

    if (isSlotInPastOrStarted(datum, startHour)) {
        response.status(400).json({
            fehler: true,
            nachricht: 'Der gewählte Zeitpunkt liegt in der Vergangenheit oder hat bereits begonnen'
        });
        return;
    }

    const dao = new TischreservierungDao(request.app.locals.dbConnection);
    try {
        const created = dao.createAtomic(
            {
                vorname,
                nachname,
                email,
                telefon,
                personenanzahl,
                datum,
                uhrzeit,
                anmerkung,
                sitzbereich
            },
            startHour,
            getBerlinNowIsoString()
        );

        response.status(201).json(created);
    } catch (ex) {
        if (ex.statusCode === 409) {
            response.status(409).json({
                fehler: true,
                nachricht: ex.message
            });
            return;
        }
        console.error('Service Tischreservierung: Fehler beim Speichern:', ex.message);
        response.status(500).json({
            fehler: true,
            nachricht: 'Reservierung konnte nicht gespeichert werden'
        });
    }
});

module.exports = serviceRouter;