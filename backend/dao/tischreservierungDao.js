const helper = require('../helper.js');

class TischreservierungDao {
    constructor(dbConnection) {
        this._conn = dbConnection;
    }

    getConnection() {
        return this._conn;
    }

    loadById(id) {
        const sql = `
            SELECT
                r.id,
                r.vorname,
                r.nachname,
                r.email,
                r.telefon,
                r.personenanzahl,
                r.datum,
                r.uhrzeit,
                r.anmerkung,
                r.tischid,
                t.sitzbereich,
                r.erstelltam
            FROM Tischreservierung r
            LEFT JOIN Tisch t ON r.tischid = t.id
            WHERE r.id = ?
        `;
        const row = this._conn.prepare(sql).get(id);
        if (helper.isUndefined(row)) {
            const error = new Error(
                'Keine Tischreservierung mit id=' + id + ' gefunden'
            );
            error.statusCode = 404;
            throw error;
        }
        return row;
    }

    getReservationsForDateAndZone(datum, sitzbereich) {
        const sql = `
            SELECT
                r.id,
                r.uhrzeit,
                r.personenanzahl,
                r.tischid
            FROM Tischreservierung r
            INNER JOIN Tisch t ON r.tischid = t.id
            WHERE r.datum = ?
              AND t.sitzbereich = ?
        `;
        return this._conn.prepare(sql).all(datum, sitzbereich);
    }

    findAvailableTable(datum, sitzbereich, personenanzahl, startHour, durationHours = 2) {
        const endHour = startHour + durationHours;
        const tablesSql = `
            SELECT id, sitzbereich, kapazitaet
            FROM Tisch
            WHERE sitzbereich = ?
              AND kapazitaet >= ?
            ORDER BY id ASC
        `;
        const candidateTables = this._conn.prepare(tablesSql).all(sitzbereich, personenanzahl);

        const existingSql = `
            SELECT tischid, uhrzeit
            FROM Tischreservierung r
            INNER JOIN Tisch t ON r.tischid = t.id
            WHERE r.datum = ?
              AND t.sitzbereich = ?
        `;
        const existingReservations = this._conn.prepare(existingSql).all(datum, sitzbereich);

        for (const table of candidateTables) {
            const hasConflict = existingReservations.some((res) => {
                if (res.tischid !== table.id) {
                    return false;
                }
                const match = /^(\d{2}):(\d{2})$/.exec(String(res.uhrzeit || '').trim());
                if (!match) {
                    return false;
                }
                const existingStart = Number(match[1]) + Number(match[2]) / 60;
                const existingEnd = existingStart + durationHours;
                return existingStart < endHour && existingEnd > startHour;
            });

            if (!hasConflict) {
                return table;
            }
        }

        return null;
    }

    createAtomic(data, startHour, erstelltam) {
        const tx = this._conn.transaction((payload, hour, createdAt) => {
            const freeTable = this.findAvailableTable(
                payload.datum,
                payload.sitzbereich,
                payload.personenanzahl,
                hour,
                2
            );

            if (!freeTable) {
                const conflictError = new Error('Kein freier Tisch für den gewählten Zeitraum verfügbar');
                conflictError.statusCode = 409;
                throw conflictError;
            }

            const insertSql = `
                INSERT INTO Tischreservierung (
                    vorname,
                    nachname,
                    email,
                    telefon,
                    personenanzahl,
                    datum,
                    uhrzeit,
                    anmerkung,
                    tischid,
                    erstelltam
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `;

            const result = this._conn.prepare(insertSql).run(
                payload.vorname,
                payload.nachname,
                payload.email,
                payload.telefon,
                payload.personenanzahl,
                payload.datum,
                payload.uhrzeit,
                payload.anmerkung,
                freeTable.id,
                createdAt
            );

            if (result.changes !== 1) {
                throw new Error('Reservierung konnte nicht gespeichert werden');
            }

            return this.loadById(result.lastInsertRowid);
        });

        return tx(data, startHour, erstelltam);
    }
}

module.exports = TischreservierungDao;