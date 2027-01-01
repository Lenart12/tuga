# Tuga counter of doom: plan

Tarok counter za pitje. Soba je ena žurka, igralci zapisujejo pijače sebi in prijateljem, lestvica se osvežuje v živo na telefonih in na projektorju, konec leta pride Tuga Wrapped.

## Kaj je pokazala raziskava

| Ugotovitev | Posledica v aplikaciji |
| --- | --- |
| V študiji [Drunk User Interfaces (CHI 2018)](https://faculty.washington.edu/wobbrock/pubs/chi-18.01.pdf) je alkohol v krvi od posameznih nalog najbolje napovedala **izbira med štirimi polji** (r > 0,9). Tipkanje, vlečenje, ravnotežje in preprosta reakcija niso presegli 0,75. | Najprej **manj izbir**, šele nato večji gumbi. Več ko spiješ, manj pijač je na prvem zaslonu. |
| Pri tipkanju so bili med najpovednejšimi znaki oddaljenost od sredine tipke in trajanje dotika, pri vlečenju pa hitrost in sunkovitost giba. | Na žurki nič tipkanja, vlečenja, dolgega pritiska ali dvojnega dotika. Samo dotik na velike, razmaknjene ploskve. |
| Terence Eden v [UI for Drunks](https://shkspr.mobi/blog/2014/01/ui-for-drunks/) na primeru Untappda našteje slab kontrast, premajhne gumbe, podobna gumba drug ob drugem in dejanja brez razveljavitve. | Velika pisava in močan kontrast. »Zame« in »Za prijatelja« sta različnih barv. Namesto vprašanja »Ali ste prepričani?« je povsod Razveljavi. |
| [Beer Buddy](https://apps.apple.com/us/app/beer-buddy-drink-with-me/id1487915470) ima slike in mesečno lestvico, Drunklog skupne seje s slikami. V opisih, ki sem jih našel, nihče ne omenja pisanja za prijatelja brez telefona, združenega seznama pijač ali projektorja. | To troje je jedro aplikacije. |
| [NIJZ](https://nijz.si/wp-content/uploads/2018/06/ali_vem_pri_cem_sem_s_svojim_zepna-mar2012-web.pdf): 1 enota = 10 g alkohola = 1 dl vina = 2,5 dl piva = 0,3 dl žganja. | Lestvica privzeto šteje **enote**, da kratka in veliko pivo nista enaka. Število pijač je drug zavihek. |
| Wrapped deluje kot zgodba: ena misel na zaslon, osebnost in kartica za deljenje ([pregled UX](https://uxdesign.cc/why-is-spotify-wrapped-so-popular-5c503e79a3ee)). | Zgodba na dotik, »pivska osebnost« in slika za deljenje. |

Študija je majhna (14 ljudi, do 0,08 % alkohola), Edenov zapis pa je mnenje. Zanesljiv preizkus bo šele prava žurka.

## Kaj je drugače kot pri taroku

- **Strežnik je edini vir resnice.** Tarok pošilja celotno stanje sobe, zato bi pri desetih ljudeh, ki pišejo hkrati, zadnji povozil ostale. Tukaj je vsaka pijača svoj zapis.
- **SQLite** (vgrajen v Node) namesto JSON datotek, ker Wrapped in leveli potrebujejo podatke čez vse sobe.
- **Brez prijave na začetku.** Skeniraš QR, vpišeš ime, si notri. E-pošta s kodo je neobvezna in ohrani profil ob menjavi telefona.
- **Dela tudi s slabim signalom.** Pijača gre v čakalno vrsto na telefonu in se pošlje kasneje. Ista pijača se zaradi lastnega ID-ja ne more zapisati dvakrat.

## Zasloni

1. **Soba:** lestvica (enote, pijače, XP nocoj), dogajanje s slikami in spodaj HUD v slogu Dooma z obrazom, ki se s pitjem kvari. Pod njim so trije gumbi: **Zame**, **Za druge** in **Incident reportaža**. Voda se šteje kot vsaka druga pijača, brez svojega števca.
2. **Kaj piješ:** bližnjice s tvojimi najpogostejšimi pijačami, nato razmerje in kozarec. Običajno razmerje in kozarec sta že izbrana, Tuga ju razbere iz zadnjih petih zapisov. Pivo se iz bližnjice zapiše takoj. Voda in brezalkoholno sta samo pod »Vse pijače«. Slika je neobvezna, pred zapisom ali po njem. Slikanje in snemanje (do 2 minuti) sta v aplikaciji. Če brskalnik kamere ne dovoli, se ponudi kamera telefona.
3. **Incident reportaža:** slika ali video in opis smešnega dogodka. Dovolj je eno od tega. Objava se pokaže v dogajanju in kot izredna novica čez cel projektor. Izbriše jo avtor ali gostitelj.
4. **Projektor** `/tv/KODA`: samo za gledanje, brez prijave. Lestvica v živo z menjavami mest, zadnja pijača s sliko, skupni števci, QR za vstop, objava levelov, nov naziv z velikim napisom. Pri več igralcih se strani menjajo same. Gostitelj lahko slike in posnetke na projektorju izklopi.
5. **Meni žurke:** vsaka žurka ima svoj meni, pod »Vse pijače« ga lahko ureja vsak v sobi. Nova žurka prevzame meni zadnje gostiteljeve žurke, najbolj pite pijače so prve. Kar je kdo dodal drugje, pride z njim. Pijača je ime, moč, dodatek z razmerjem in kozarec. Spremembe ne vplivajo na že zapisano. Začetni meni je v `src/lib/starter.ts`. Prazno žurko lahko gostitelj zapre v ☰, kar jo izbriše za vse.
6. **Lestvica:** ljudje, s katerimi si že žural.
7. **Tuga Wrapped:** od 20. decembra do 31. januarja na prvi strani, sicer predogled v profilu.

## Pijan način

| Enote v zadnjih 4 urah | Pijač na prvem zaslonu |
| --- | --- |
| do 4 | 7 |
| 4 do 8 | 4, večje ploskve |
| nad 8 | 2, še večje |

Vse pijače ostanejo dosegljive z enim dotikom. Način se da vklopiti ali izklopiti ročno.

## XP in leveli

| Za kaj | XP |
| --- | --- |
| Prihod na žurko, enkrat na noč | 20 |
| Alkohol | 10 na enoto |
| Voda in brezalkoholno | 10 na pijačo |
| Slika pijače, za tistega, ki slika (runda šteje enkrat) | 5 |
| Pijača, ki je še nisi pil | 15 |
| Voznik: alkoholna pijača drugega na žurki | 5 |
| Zapis za prijatelja | 3 |
| Barman: pijača, ki jo prineseš komu drugemu | 5 |

Voznik je vloga za eno noč, vklopi se v meniju ☰. Assiste dobi za pijače drugih v času, ko vozi. Za vsako noč na žurki šteje, česar je več: assistov ali XP iz njegovega alkohola. XP na noč ni omejen. Noč traja do 8. zjutraj. Vsak level je 75 XP, prvi level gor je po približno treh pijačah. Po simulaciji je pri hudih žurkah (15 enot, 3 vode, 4 slike) level 10 po treh, level 50 po 16 in **level 100 »Pitje boss«** po približno 32. Pri običajnih (8 enot) je level 100 po približno 47.

Barmana pove tisti, ki pijačo zapiše, ali tisti, ki jo pije: na potrditvi po zapisu izbere, kdo je šel po pijačo. Barman je lahko kdorkoli razen tistega, ki pijačo pije, tudi gost brez telefona. Piše v dogajanju, barman pa dobi obvestilo.

XP se vedno izračuna iz zapisov, zato Razveljavi vzame tudi XP.

## Varnost in zasebnost

- Brez ocene promilov: številka bi koga prepričala, da lahko vozi.
- Kdor ti zapiše pijačo, tega ne naredi skrivaj: dobiš obvestilo z gumbom »Ni res«.
- Slike vidijo člani sobe in projektor. Telefon jih pred pošiljanjem pomanjša, kar odstrani tudi lokacijo. Iz videa lokacijo izbriše strežnik.
- Naložiš lahko video do 500 MB. Prevelike in neobičajne (npr. 4K, HEVC, HDR) strežnik stisne na 720p H.264, enega naenkrat in z najnižjo prioriteto. Shranjen ima največ 100 MB, vsi incidenti skupaj 10 GB, da ne zapolnijo diska. Mejo spremeniš v `src/lib/server/incidents.ts`.

## Za kasneje

- Preizkus na pravi žurki, nato popravki ploskev in vrstnega reda pijač.
- Samodejno prepoznavanje pijače s slike.
- Delovanje brez signala tudi po ponovnem zagonu brskalnika.
