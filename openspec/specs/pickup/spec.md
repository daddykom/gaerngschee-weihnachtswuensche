# Pickup Capability Spec

## Overview

Auslieferung eines vollständig eingetroffenen Wunschzettels an die
zugehörige wunschbestellende Person durch Mitarbeitende.

Die Umsetzung erfolgt in unabhängig prüfbaren Schritten. Nach jedem Schritt
werden die relevanten Tests ausgeführt und die Änderung zur Prüfung und zum
Commit an den Benutzer übergeben. Der nächste Schritt beginnt erst nach dessen
ausdrücklicher Freigabe.

## Features

### F1: QR-Code prüfen

- Die normale Kamera des Mobiltelefons liest die bereits versandte QR-URL.
- Die URL öffnet die geschützte Abholseite; ein integrierter Kamerascanner und
  zusätzliche Scanner-Abhängigkeiten sind nicht erforderlich.
- Nach der Anmeldung wird der ausgewählte Wunschzettel angezeigt.
- Die Anwendung führt durch das Öffnen der URL keine Auslieferung automatisch
  aus.

### F2: Anmeldung anzeigen

- Suche über Wunschzettelnummer oder QR-Token ist für `user` und `admin`
  möglich.
- Angezeigt werden nur die für die Auslieferung benötigten Daten,
  insbesondere Vor- und Nachname aus Fairgate, sofern verfügbar, sowie die
  Wünsche und deren Geschenkeingang.
- Ist Fairgate nicht erreichbar, bleibt der Wunschzettel sichtbar und
  auslieferbar. Der Name wird nicht angezeigt und es wird eine zentrale
  Informationsmeldung ausgegeben.

### F3: Abgabe bestätigen

- Es wird immer der gesamte Wunschzettel ausgeliefert; Teilabholungen sind
  nicht möglich.
- Ausliefern dürfen `user` und `admin`.
- Die Auslieferung ist nur möglich, wenn alle erforderlichen Geschenke
  eingetroffen sind.
- Die Auslieferung erzeugt eine Bestätigungsmail mit den tatsächlich
  ausgelieferten Wünschen, ihrem vollständigen Wunschzettel-/Wunschnummern,
  aktuellen Titeln und aktuellen Beschreibungen.
- Eine Auslieferung kann ausschließlich durch `admin` rückgängig gemacht
  werden. Eine Rücknahme erzeugt keine E-Mail.
- Nach einer Rücknahme ist eine erneute Auslieferung möglich und erzeugt eine
  neue Bestätigungsmail.

## Data Model

### Pickup

```typescript
interface Pickup {
  id: string;
  orderId: string;
  confirmedAt: string;
  confirmedBy: string;
  undoneAt: string | null;
  undoneBy: string | null;
}

interface PickupItem {
  id: string;
  pickupId: string;
  orderItemId: string;
}
```

Die Auslieferungshistorie wird durch die Phinx-Migration
`20261207120000_create_pickup_deliveries.php` gespeichert. Ein
`pickup_deliveries`-Datensatz repräsentiert einen vollständigen
Auslieferungsvorgang. `pickup_delivery_items` hält die dabei tatsächlich
ausgelieferten Wünsche fest. Mehrere Vorgänge für denselben Wunschzettel sind
nach einer Rücknahme möglich; die Zuordnung eines Wunsches ist innerhalb eines
Vorgangs eindeutig.

## Vorgesehene API-Schnittstellen

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | geschützte Wunschzettel-Suche | Find by order number or QR token |
| POST | geschützte Auslieferung | Confirm complete delivery |
| POST | geschützte Rücknahme | Undo delivery (admin only) |

## Fachliche Regeln

- Ein QR-Code identifiziert genau einen Wunschzettel.
- Ein Wunschzettel kann mehrere Weihnachtswünsche enthalten.
- Eine Auslieferung umfasst immer den vollständigen, vollständig eingetroffenen
  Wunschzettel.
- Die QR-URL dient nur zum Auffinden des Wunschzettels und löst keine
  Auslieferung aus.
- Fairgate ist eine ergänzende Datenquelle. Ein Fairgate-Ausfall verhindert
  weder die Anzeige der Wünsche noch die Auslieferung.
- Jede tatsächliche Auslieferung wird mit Zeitpunkt und ausführendem Benutzer
  gespeichert.
- Rücknahmen sind ausschließlich für `admin` zulässig und werden
  nachvollziehbar gespeichert.
- Für jede erneute Auslieferung nach einer Rücknahme wird ein neuer
  Auslieferungsvorgang mit neuer Bestätigungsmail angelegt.

## Implementation Status

| Component | Status |
|-----------|--------|
| Delivery lookup and Fairgate enrichment | ✓ Implemented |
| Delivery history | ✓ Implemented |
| Read-only pickup page and QR entry | ✓ Implemented |
| Pickup confirmation | ✓ Implemented |
| Delivery email | ✓ Implemented |
| Admin-only undo | ✓ Implemented |

## Umsetzungsschritte und aktueller Stand

1. **Arbeitsweise und Fachregeln dokumentieren – abgeschlossen.**
   Schrittweise Umsetzung, Review-/Commit-Haltepunkte, keine
   Produktionszugriffe, QR-URL ohne automatische Auslieferung, vollständige
   Auslieferung, Fairgate-Ausfall, Admin-Rücknahme und erneute Auslieferung
   sind dokumentiert.
2. **Auslieferungsdaten speichern – abgeschlossen.**
   Die Migration `20261207120000_create_pickup_deliveries.php` speichert
   Auslieferungsvorgänge, Rücknahmen und die konkret ausgelieferten Wünsche.
   Bestehende Bestellungen und Wünsche bleiben unverändert.
3. **Wunschzettel suchen und Fairgate-Daten laden – abgeschlossen.**
   Geschützte Suche per Wunschzettelnummer oder QR-Token, konfiguriertes
   Kampagnenjahr bei Nummernsuche, Name aus Fairgate, fehlertolerantes
   Fairgate-Verhalten und Statusdaten werden als Backend-Schnittstelle
   umgesetzt.
4. **Lesende Abholseite und QR-Einstieg – abgeschlossen.**
   Eine gemeinsame Seite für `user` und `admin` nimmt Nummern entgegen,
   verarbeitet geschützte QR-URLs nach dem Login und zeigt Wunschzettel,
   Namen, Geschenkeingang und Auslieferungsstatus ohne Aktion an.
 5. **Auslieferungsbestätigung per E-Mail – abgeschlossen.**
   HTML-/Klartextvorlage, Übersetzungen, Admin-Testauswahl und gespeicherte
   Wunschdaten für eine Bestätigungsmail werden ergänzt und getestet.
6. **Auslieferung bestätigen und E-Mail versenden – abgeschlossen.**
   Vollständiger Geschenkeingang, Berechtigungen, atomare Speicherung,
   Idempotenz, Mail-Queue, unmittelbarer Versand und Fairgate-Ausfall werden
   implementiert und integriert getestet.
7. **Admin-Rücknahme und erneute Auslieferung – abgeschlossen.**
   Rücknahme wird ausschließlich serverseitig für `admin` erlaubt,
   ausstehende Mails werden behandelt und eine erneute Auslieferung erzeugt
   einen neuen Vorgang und eine neue Bestätigungsmail.
 8. **Gesamtabnahme und Dokumentationsabschluss – abgeschlossen (automatisiert).**
    Zusammenspiel mit Geschenkeingang, Statuswegen, Kennzahlen, Mail-Batch,
    Bedienungsanleitung, Routenübersichten, Unit-, Backend-, E2E- und
    Integrationstests wird geprüft. Produktionssysteme bleiben unangetastet.

### Abnahmeprotokoll

- Backend-Pickup- und Berechtigungstests: erfolgreich.
- PHPUnit-Gesamtlauf: 594 Tests, ein unabhängiger bestehender Fehler in
  `FulfillerReminderMigrationTest`.
- Frontend-Build: erfolgreich.
- Playwright-E2E: 164 Tests erfolgreich.
- Integration mit MariaDB, Mailpit und echtem HTTP: 55 Tests erfolgreich.
- Frontend-Unit-Gesamtlauf: bestehende Fehler in
  `image-transfers.effects.spec.ts`; der Pickup-Bereich bleibt erfolgreich.
- Eine manuelle QR-Prüfung mit einem physischen Mobiltelefon wurde in dieser
  Umgebung nicht durchgeführt. Der automatisierte QR-Einstieg und die
  geschützte Zielroute sind abgedeckt.

Vor dem ersten produktiven Schreibzugriff müssen die Migrationen
`20261113083756_add_order_pickup_fields.php` und
`20261207120000_create_pickup_deliveries.php` in der jeweiligen Umgebung
ausgeführt sein.
