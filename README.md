# Terapeutický systém – zápisy z konzultace

## Nová funkce: Zápisy z konzultace (notes)

Terapeut může ke každému klientovi přidávat zápisy z konzultace (poznámky). Tyto zápisy jsou viditelné pouze terapeutovi a jsou dostupné v záložce **Zápis** v dashboardu terapeuta.

### Backend

- **Přidání poznámky:**
  - `POST /api/therapists/clients/:clientId/notes`
  - Tělo: `{ note: "text poznámky" }`
  - Poznámka se uloží do pole `notes` u daného klienta.

- **Získání všech poznámek klienta:**
  - `GET /api/therapists/clients/:clientId/notes`
  - Vrací pole všech poznámek (notes) klienta, seřazené od nejnovější.

### Frontend

- V záložce **Zápis** v dashboardu terapeuta je formulář pro přidání nové poznámky.
- Pod tímto formulářem jsou vypsány všechny předchozí poznámky k danému klientovi.
- Po přidání nové poznámky se seznam automaticky aktualizuje.

---

## Spuštění projektu

1. Backend:
   - `npm install`
   - `npm start`
2. Frontend (ve složce `client`):
   - `npm install`
   - `npm start`

Aplikace poběží na [http://localhost:3000](http://localhost:3000) (frontend) a [http://localhost:5000](http://localhost:5000) (backend).

---

Pro více informací viz README v `client/` složce pro React část projektu. 