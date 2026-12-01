# Registrations Capability Spec

## Overview

Anmeldungsverwaltung für Weihnachtswünsche.

## Features

### F1: Anmeldung erfassen

- Klient erfasst Anmeldung
- Erfassung mehrerer Kinder
- Altersgruppe pro Kind
- Zusätzliche Informationen

### F2: Anmeldung bearbeiten

- Klient kann eigene Anmeldung bearbeiten
- Kinder hinzufügen/entfernen
- Altersgruppen anpassen

### F3: Status verfolgen

- Anzeige des aktuellen Status
- Berechtigungsprüfung-Status
- Wartelisten-Status

### F4: QR-Code

- Automatische Erzeugung nach Qualifikation
- Persönlicher QR-Code pro Anmeldung

## Data Model

### Registration

```typescript
interface Registration {
  id: string;
  status: 'pending' | 'qualified' | 'waitlisted' | 'cancelled';
  eligibilityStatus: 'pending' | 'eligible' | 'not_eligible';
  qrCode: string | null;
  pickupConfirmed: boolean;
  createdAt: string;
  updatedAt: string;
  children: Child[];
}
```

### Child

```typescript
interface Child {
  id: string;
  ageGroup: '0-2' | '3-6' | '7-12' | '13-17';
}
```

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/registrations` | List registrations |
| GET | `/api/registrations/{id}` | Get single registration |
| POST | `/api/registrations` | Create registration |
| PUT | `/api/registrations/{id}` | Update registration |
| DELETE | `/api/registrations/{id}` | Delete registration |

## Fachliche Regeln

- Eine Anmeldung kann mehrere Kinder enthalten
- Für jedes Kind wird genau eine Altersgruppe angegeben
- Altersgruppen sind fest vorgegeben
- Anmeldungen können jederzeit angepasst werden
- Anmeldung wird über Fairgate geprüft

### Admin-Filter für Wünsche ohne Erfüller

- Die Admin-Übersicht bietet die standardmässig deaktivierte Checkbox
  „Nur Wünsche ohne Erfüller“.
- Aktiviert zeigt sie nur Wunschzettel mit mindestens einem Wunsch ohne
  zugeordnete Erfüller-E-Mail. Ein noch nicht eingegangenes Geschenk mit
  zugeordnetem Erfüller zählt nicht dazu.
- Die Wunschzahlen zählen ausschliesslich die gefilterten Wünsche.
  Auch in der anschliessenden Wunschzettelbearbeitung werden nur diese
  Wünsche angezeigt.
- Der Filter wird lokal im bestehenden Suchformular-Store gehalten und
  mit E-Mail-, Zettelnummer-, Status- und Kategoriefiltern kombiniert.
  Navigation zur Bearbeitung und zurück behält ihn bei.
- Der vollständige Wunschzettel bleibt unverändert im Store und im
  Bearbeitungsformular. Ausgeblendete Wünsche werden weiterhin gespeichert,
  nicht entfernt. Deaktivieren stellt die vollständige Anzeige innerhalb
  der übrigen Filter wieder her.

### Gespeicherte Statusauswahl in der Admin-Übersicht

- Die Auswahl im Statusfilter wird lokal im Browser gespeichert und beim
  nächsten App-Start vor dem Laden der Übersicht wiederhergestellt,
  auch nach Abmelden oder Schliessen des Browsers.
- Eine leere Auswahl wird ebenfalls gespeichert. Ohne gespeicherte Auswahl
  oder bei ungültigen Speicherdaten gelten `released` und `in_review`.
- Blockierter Browser-Speicher darf die Übersicht und das Filtern nicht
  verhindern. Andere Filterwerte werden nicht dauerhaft gespeichert.

### Rückmeldung und Textprüfung auf dem Wunschzettel

- Bei bestehenden Wunschzetteln zeigt `/bestellung` den ursprünglichen
  Order-Text schreibgeschützt und getrennt von der aktuellen Fassung.
  Die aktuelle Fassung bleibt gemäss Bestellstatus bearbeitbar; der
  ursprüngliche Text ist kein Formularwert und wird nicht mitgeändert.
- Für neue Wunschzettel und Bestandsdaten ohne Originaltext wird kein
  leerer Originaltext-Bereich angezeigt.
- Bei `changes_requested` hat ein Prüfhinweis in der zentralen
  Informationszone Vorrang vor dem Fairgate-Hinweis. Die allgemeine
  Rückmeldung (`adminNotes`) wird dort als Text mit erhaltenen
  Zeilenumbrüchen ausgegeben, niemals als HTML.
- Fehlt eine allgemeine Rückmeldung, erscheint nur der Prüfauftrag.
  Ein Entwurf mit gespeicherter allgemeiner Rückmeldung zeigt den Hinweis
  beim erneuten Laden weiterhin. Nach erneutem Einreichen sowie in
  späteren Statuswerten wird keine alte Rückmeldung als aktueller
  Prüfauftrag angezeigt.
- Beim Betreten von `/bestellung`, auch nach Rückkehr aus der Wunschbearbeitung,
  wird der Hinweis aus dem geladenen Store wiederhergestellt. Dazu werden weder
  Daten erneut geladen noch ungespeicherte Formularänderungen zurückgesetzt.
  Bei fehlgeschlagenem initialem Laden bleibt die Fehlermeldung bestehen.
- Die Wunschübersicht zeigt keine Spalte für die persönliche Nachricht.
  Die Nachricht bleibt im Wunschformular erhalten.

### Rückmeldung und Textprüfung beim einzelnen Wunsch

- In `/bestellung/wunsch/:itemId` werden Originaltitel und
  Originalbeschreibung eines gespeicherten Wunsches schreibgeschützt
  getrennt von den bearbeitbaren aktuellen Fassungen angezeigt.
  Ungespeicherte Wünsche zeigen keine leeren Originalbereiche.
- Die Seitenüberschrift wird ausschliesslich durch die Page Shell angezeigt,
  nicht zusätzlich im Wunsch-Editor.
- Wunschbezogene Rückmeldungen werden sowohl beim betreffenden Wunsch
  in der Übersicht als auch in seiner Bearbeitung angezeigt. Sie sind
  keine Formularvalidierungsfehler und benötigen kein berührtes Feld.
- Die gemeinsame Store-Auswahl berücksichtigt nur nicht leere
  Rückmeldungen an Wünschen mit Status `rejected` oder `draft` in
  zurückgegebenen oder als Entwurf gespeicherten Wunschzetteln.
  Bereits akzeptierte Wünsche und erneut eingereichte Wunschzettel
  zeigen keine alten Rückmeldungen als aktuellen Prüfauftrag.
- Originale und Rückmeldungen bleiben ausserhalb der bearbeitbaren
  Formularwerte. Alle Freitexte werden als Text mit Zeilenumbrüchen
  dargestellt, nicht als HTML.

### E-Mail zur Prüfung der aktuellen Texte

- Während der Admin-Bearbeitung liegen ungespeicherte Änderungen nur im
  aktiven Wunschzettel-Formular. Der Wechsel zur Wunschbearbeitung und zurück
  erhält allgemeine Rückmeldung, Status, Familienangaben und alle Wunschänderungen.
  Ein Editor übernimmt nur das Formular des passenden Wunschzettels; ein neuer
  Listenabruf oder erfolgreiches Gesamtspeichern beendet diesen Bearbeitungsstand.

- Beim Übergang zu `changes_requested` wird die bestehende E-Mail versandt.
  Weiteres Speichern im gleichen Status löst keinen erneuten Versand aus.
- Die E-Mail enthält die allgemeine Rückmeldung sowie pro zurückgewiesenem
  Wunsch mit nicht leerer Rückmeldung dessen aktuelle Bezeichnung und
  Rückmeldung. Bereits akzeptierte Wünsche und leere Rückmeldungen werden
  nicht aufgeführt.
- Vorhandene Wunschnummern erscheinen als `<Zettelnummer>-<Wunschnummer>`.
  Vor Vergabe dieser Nummern wird die Position im Wunschzettel verwendet.
- Der Login-Link führt zur Plattform, wo Originale und aktuelle Fassungen
  verglichen und bei Bedarf geändert werden können. Die E-Mail fordert
  ausdrücklich zum erneuten Einreichen auf, nicht nur zum Zwischenspeichern.
  Vollständige Original- oder aktuelle Beschreibungen werden nicht dupliziert.
- Rückmeldungen erscheinen sicher escaped in HTML und auch im Klartext.
  Ein fehlgeschlagener Versand wird mit dem gerenderten Inhalt einschliesslich
  Rückmeldungen in der bestehenden Mail-Queue gespeichert.
- Der Admin-Testversand bietet zusätzlich zu Jahr und Login-URL optionale
  Felder für die allgemeine Rückmeldung und einen Beispielwunsch mit Nummer,
  bearbeitetem Titel und Rückmeldung.

### Kampagnenkapazität

- `maximum_orders_per_year` und `maximum_order_items_per_year` begrenzen nur
  Neuanlagen. Gezählt werden alle Bestellungen und Wünsche des Kampagnenjahres,
  Entwürfe eingeschlossen.
- Sobald ein Limit erreicht ist, liefern `POST /public/start` und
  `POST /client/order` für neue Bestellungen den Fehler
  `CAMPAIGN_CAPACITY_REACHED` (HTTP 403). Der Anmeldelink auf der Startseite
  wird durch einen Kapazitätshinweis ersetzt.
- Bestehende Bestellungen bleiben jederzeit editierbar und dürfen Wünsche für
  noch wunschlose Familienmitglieder erfassen, auch wenn das globale Limit
  dadurch überschritten wird.
- Der berechnete Status wird über `GET /public/configuration` als
  `campaign_availability_status` ausgeliefert (`open`, `not_started`, `ended`,
  `capacity_reached`).
- Der Erfüllerzugriff (`fulfiller_availability_status`) wird ausschliesslich
  über das Erfüller-Datumsfenster gesteuert, nicht über Kapazität.

## Implementation Status

| Component | Status |
|-----------|--------|
| Registration CRUD | ✗ Not implemented |
| Children management | ✗ Not implemented |
| Eligibility check (Fairgate) | ✗ Not implemented |
| QR code generation | ✗ Not implemented |
