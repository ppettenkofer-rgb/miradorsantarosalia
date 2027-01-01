# miradorsantarosalia

Statische website voor het vakantieappartement Mirador Santa Rosalia.

## Beschikbaarheid beheren

De beheerpagina staat op `admin.html` en is niet gelinkt vanaf de website. De pagina heeft `noindex,nofollow` en vraagt om een wachtwoord.

- Het standaardwachtwoord staat in de beheerinstructie. Wijzig dit wachtwoord voordat de website live gaat.
- De beheerder kan datums of periodes blokkeren en weer vrijgeven.
- Wijzigingen worden lokaal opgeslagen in de browser.
- Klik op **Download availability.json** en upload het bestand naar `data/availability.json` op de server. Bezoekers zien de geblokkeerde datums daarna in de kalender.

### Wachtwoord wijzigen

Genereer een SHA-256 hash van de salt plus het nieuwe wachtwoord:

```bash
printf '%s' 'mirador-sr-admin-v1JOUW_NIEUWE_WACHTWOORD' | sha256sum
```

Vervang de waarde van `ADMIN_PASSWORD_HASH` in `js/admin.js` door de gegenereerde hash.

## Lokaal bekijken

```bash
python3 -m http.server 8000
```

Open daarna `http://localhost:8000/` of `http://localhost:8000/admin.html`.
