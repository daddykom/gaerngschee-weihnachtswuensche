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
| QR verification | ✗ Not implemented |
| Pickup confirmation | ✗ Not implemented |
| Delivery history | ✗ Not implemented |
| Admin-only undo | ✗ Not implemented |
