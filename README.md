# Tuga counter of doom

Števec pijač za žurke. Kaj zna in zakaj je tak, piše v [PLAN.md](PLAN.md).

Potrebuje Node 22.17 ali novejši. Za videe potrebuje še `ffmpeg`.

```bash
npm install
npm run dev
```

Produkcija:

```bash
npm run build
ORIGIN=https://tuga.example.si npm start
```

| Spremenljivka | Pomen |
| --- | --- |
| `ORIGIN` | Naslov, ki ga ljudje odprejo, na primer `https://tuga.example.si`. Mora biti HTTPS (ali `localhost`), sicer zapisovanje in kamera ne delata. |
| `PORT`, `HOST` | Privzeto 3000 in 0.0.0.0. |
| `DATA_DIR` | Baza, slike, posnetki incidentov in ključ za seje. Privzeto `data`. To mapo varnostno kopiraj. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` | Pošiljanje kod za prijavo. Obvezno, brez njih prijava z e-pošto ne dela. |

Na `tuga.wgn.si` teče kot Komodo stack `tuga` ([compose.yaml](compose.yaml)). Sliko zgradi build `tuga` iz veje `main`. Podatki so v volumnu `tuga_data`.

Projektor: na televiziji odpri `/tv` in vpiši kodo iz sobe (☰).

```bash
npm test
npm run check
```
