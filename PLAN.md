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

1. **Soba:** lestvica (enote, pijače, voda, XP nocoj), dogajanje s slikami in spodaj HUD v slogu Dooma z obrazom, ki se s pitjem kvari. Pod njim sta samo dva gumba: **Zame** in **Za prijatelja**.
2. **Kaj piješ:** tvoje najpogostejše pijače, voda vedno na istem mestu. En dotik zapiše. Slika je neobvezna, pred klasifikacijo ali po njej.
3. **Projektor** `/tv/KODA`: samo za gledanje, brez prijave. Lestvica v živo z menjavami mest, zadnja pijača s sliko, skupni števci, QR za vstop, objava levelov. Pri več igralcih se strani menjajo same. Gostitelj lahko slike na projektorju izklopi.
4. **Moje pijače:** osebni seznam. V sobi se privzete pijače in seznami vseh članov združijo, enake se pokažejo enkrat.
5. **Lestvica:** ljudje, s katerimi si že žural.
6. **Tuga Wrapped:** od 20. decembra do 31. januarja na prvi strani, sicer predogled v profilu.

## Pijan način

| Enote v zadnjih 4 urah | Pijač na prvem zaslonu |
| --- | --- |
| do 4 | 6 + voda |
| 4 do 8 | 4 + voda, večje ploskve |
| nad 8 | 2 + voda, še večje, gumb »Nekdo ni v redu« je viden ves čas |

Vse pijače ostanejo dosegljive z enim dotikom. Način se da vklopiti ali izklopiti ročno.

## XP in leveli

| Za kaj | XP | Omejitev na noč |
| --- | --- | --- |
| Prihod na žurko | 20 | 1× |
| Alkohol | 10 na enoto | 60 |
| Voda in brezalkoholno | 10 na pijačo | 60 |
| Slika | 5 | 25 |
| Pijača, ki je še nisi pil | 15 | 30 |
| Zapis za prijatelja | 3 | 15 |

Noč traja do 8. zjutraj. Za level L je potrebnih `5 × (L − 1)^1,7` XP: level 10 po dveh do treh žurkah, level 50 po 25 do 40, **level 100 »Pitje boss«** po 80 do 130. V simulaciji je redna žurerka z 22 žurkami na leto prišla na level 36.

XP za alkohol se ustavi pri 6 enotah na noč. Lestvica šteje naprej, level pa nagrajuje redne žurerje in ne najhujšega večera, zato ga ni mogoče nabiti z enim nevarnim. XP se vedno izračuna iz zapisov, zato Razveljavi vzame tudi XP.

## Varnost in zasebnost

- Brez ocene promilov: številka bi koga prepričala, da lahko vozi.
- »Nekdo ni v redu« odpre velik gumb za 112 in kratka navodila ([HSE](https://www2.hse.ie/living-well/alcohol/health/how-alcohol-can-affect-everyday-life/alcohol-poisoning/), [St John Ambulance](https://www.sja.org.uk/first-aid-advice/alcohol-poisoning/)).
- Kdor ti zapiše pijačo, tega ne naredi skrivaj: dobiš obvestilo z gumbom »Ni res«.
- Slike vidijo člani sobe in projektor. Telefon jih pred pošiljanjem pomanjša, kar odstrani tudi lokacijo.

## Za kasneje

- Preizkus na pravi žurki, nato popravki ploskev in vrstnega reda pijač.
- Samodejno prepoznavanje pijače s slike.
- Delovanje brez signala tudi po ponovnem zagonu brskalnika.
