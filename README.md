# WebDevs-Albstadt-Repository
Repository für Timo Tscherkassow, Bohdan Krol und Simon Schmid

## Stand des dynamischen Prototyps

Die Tischreservierung ist über eine REST-API mit einer SQLite-Datenbank verbunden.

Implementiert sind:
- Kalender und Auswahl verfügbarer Uhrzeiten
- Auswahl des Sitzbereichs und der Personenanzahl
- Prüfung und Bearbeitung der eingegebenen Daten
- Speicherung der Reservierung mit automatischer Tischzuweisung
- Bestätigung mit Reservierungsnummer und Druckfunktion

## Installation und Start

Das Projekt entpacken. Anschließend zwei Terminals öffnen.
Alle folgenden Pfade beziehen sich auf den Projektordner Datscha.

### Terminal 1: Backend

Im Projektordner ausführen:

    cd backend
    npm ci
    npm start

Das Backend läuft unter http://localhost:8000.

### Terminal 2: Frontend

Im Projektordner ausführen:

    npm ci
    npm start

Das Frontend läuft unter http://localhost:3000.

Danach http://localhost:3000 im Browser öffnen.
Beide Server müssen während der Nutzung laufen.

Unter Windows PowerShell kann bei Problemen mit npm.ps1
statt npm der Befehl npm.cmd verwendet werden.

Server mit Strg + C beenden.

## Datenbank

Die vorbereitete SQLite-Datenbank liegt unter:

    backend/db/database.sqlite

Sie enthält die Tabellen Tisch und Tischreservierung.
Einrichtungsskripte liegen zusätzlich unter backend/db.

Reservierungen bleiben nach einem Neustart erhalten.

## Regeln der Reservierung

- 10 Tische im Innenbereich und 8 im Außenbereich
- 1 bis 6 Gäste pro Reservierung
- Eine Reservierung belegt einen Tisch für 2 Stunden
- Beginn jeweils zur vollen Stunde
- Montag bis Freitag: Beginn von 12:00 bis 20:00 Uhr
- Samstag und Sonntag: Beginn von 11:00 bis 21:00 Uhr
- Zeitzone: Europe/Berlin

Der Server berücksichtigt zeitliche Überschneidungen und weist
automatisch einen freien Tisch im gewählten Bereich zu.

## Reservierung testen

1. Das Reservierungsformular über die Navigation öffnen.
2. Testdaten und einen zukünftigen Termin auswählen.
3. Angaben auf der Prüfseite kontrollieren oder bearbeiten.
4. Die Reservierung bestätigen.
5. Reservierungsnummer und Daten auf der Bestätigungsseite prüfen.
6. Bei Bedarf die Druckvorschau über „DRUCKEN“ öffnen.

Eine E-Mail-Benachrichtigung ist momentan noch nicht implementiert.

## Projektstruktur

    backend/              REST-API und SQLite-Datenbank
    css/                  Stylesheets
    images/               Bilder und Logo
    js/                   JavaScript für das Frontend
    *.html                Seiten der Webseite
    frontend-server.js    Separater Express-Server für das Frontend
    package.json          Abhängigkeiten und Startbefehl des Frontends

## Relevante Dateien

Die wichtigsten Dateien der dynamischen Tischreservierung:

### Frontend
- `js/reservierung.js`: Kalender, Zeitauswahl, Verfügbarkeitsabfrage,
  Formularprüfung und Speicherung des Entwurfs.
- `js/reservierung-pruefen.js`: Prüfung der Angaben und Übermittlung
  der Reservierung an das Backend.
- `js/reservierung-bestaetigung.js`: Laden und Anzeigen der gespeicherten
  Reservierung anhand ihrer ID.
- `js/reservierung-gemeinsam.js`: Gemeinsame Funktionen zur Darstellung
  der Reservierungsdaten.
- `frontend-server.js`: Separater Express-Webserver für das Frontend.

### Backend
- `backend/services/tischreservierung.js`: REST-Endpunkte und
  serverseitige Prüfung der Anfragen.
- `backend/dao/tischreservierungDao.js`: Datenbankzugriffe,
  Prüfung zeitlicher Überschneidungen und Zuweisung eines freien Tisches.
- `backend/db/tischreservierung_init.sql`: SQL-Skript zur Einrichtung
  der zusätzlichen Tabellen und Tische.
- `backend/db/database.sqlite`: Vorbereitete SQLite-Datenbank.

Das bereitgestellte Backend wurde um die Tischreservierung erweitert.
Der neue Service wird in `backend/server.js` eingebunden.