CREATE TABLE IF NOT EXISTS Tisch (
    id TEXT NOT NULL PRIMARY KEY,
    sitzbereich TEXT NOT NULL CHECK (sitzbereich IN ('drinnen', 'draussen')),
    kapazitaet INTEGER NOT NULL DEFAULT 6 CHECK (kapazitaet BETWEEN 1 AND 6)
);

CREATE TABLE IF NOT EXISTS Tischreservierung (
    id INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    vorname TEXT NOT NULL,
    nachname TEXT NOT NULL,
    email TEXT NOT NULL,
    telefon TEXT NOT NULL DEFAULT '',
    personenanzahl INTEGER NOT NULL CHECK (personenanzahl BETWEEN 1 AND 6),
    datum TEXT NOT NULL,
    uhrzeit TEXT NOT NULL,
    anmerkung TEXT NOT NULL DEFAULT '',
    tischid TEXT NOT NULL,
    erstelltam TEXT NOT NULL,
    CONSTRAINT fk_Tischreservierung_Tisch FOREIGN KEY (tischid) REFERENCES Tisch(id)
);

INSERT OR IGNORE INTO Tisch (id, sitzbereich, kapazitaet) VALUES
    ('101', 'drinnen', 6),
    ('102', 'drinnen', 6),
    ('103', 'drinnen', 6),
    ('104', 'drinnen', 6),
    ('105', 'drinnen', 6),
    ('106', 'drinnen', 6),
    ('107', 'drinnen', 6),
    ('108', 'drinnen', 6),
    ('109', 'drinnen', 6),
    ('110', 'drinnen', 6),
    ('A01', 'draussen', 6),
    ('A02', 'draussen', 6),
    ('A03', 'draussen', 6),
    ('A04', 'draussen', 6),
    ('A05', 'draussen', 6),
    ('A06', 'draussen', 6),
    ('A07', 'draussen', 6),
    ('A08', 'draussen', 6);