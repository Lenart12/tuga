# Tuga counter of doom

Števec pijač za žurke. Kaj zna in zakaj je tak, piše v [PLAN.md](PLAN.md).

Potrebuje Node 22.17 ali novejši. Za stiskanje videov potrebuje še `ffmpeg`, brez njega ostanejo takšni, kot jih naloži telefon.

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
| `ORIGIN` | Naslov, ki ga ljudje odprejo, na primer `https://tuga.example.si` ali `http://192.168.1.10:3000`. Brez njega prijava prek domačega omrežja ne ostane shranjena. |
| `PORT`, `HOST` | Privzeto 3000 in 0.0.0.0. |
| `DATA_DIR` | Baza, slike, posnetki incidentov in ključ za seje. Privzeto `data`. To mapo varnostno kopiraj. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` | Pošiljanje kod za prijavo. Brez `SMTP_HOST` se koda izpiše v konzolo strežnika. |

Na `tuga.wgn.si` teče kot Komodo stack `tuga` ([compose.yaml](compose.yaml)). Sliko zgradi build `tuga` iz veje `main`. Podatki so v volumnu `tuga_data`.

Projektor: na televiziji odpri `/tv` in vpiši kodo iz sobe (☰).

```bash
npm test
npm run check
```
