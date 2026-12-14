# ART Craft Export 0.4.0 — implementované funkce a hranice

## Přehled
Craft Export zůstává lokálním rozšířením prohlížeče ChatGPT s nativním macOS mostem
pro WordCraft a PdfCraft. Stávající tlačítka mají zachovanou funkci rychlého exportu.
Nové ovládací prvky „DOCX + PDF“ a „Nastavení exportu“ dovolují oba formáty
z jediného zachycení a otevření rozšířeného panelu.

## Rozšířené možnosti
- Výstup: DOCX, PDF, oba současně.
- Šablona: standardní zpráva, smlouva, analýza, prezentace.
- Režim: Hybrid Smart Export, Professional Edit, Visual Fidelity.
- Orientace: A4 automaticky, na výšku, na šířku.
- Rozsah: závěrečná odpověď, vybrané načtené odpovědi, všechny načtené odpovědi.
  Rozsah zahrnuje jen odpovědi aktuálně dostupné v DOM otevřené stránky;
  nemůže zaručit historii, která nebyla prohlížečem načtena. Stavové bloky v
  rámci každého tahu se záměrně vylučují.
- Náhled: dvě lokální statické HTML podoby — zachycená odpověď a tisková sazba.
- Kontrolní archiv volitelně: ZIP s manifestem JSON, obsahem HTML a SHA-256 textu.

## Sdílený obsahový model
Schéma art.craft.export.v1 obsahuje název, okamžik exportu a URL otevřené
konverzace, jazyk cs-CZ, volby exportu, počty slov, nadpisů, tabulek,
buněk, médií a odkazů, text, strukturu tabulek, odkazy a obrazový inventář.
Model je vytvořen až na základě uživatelského úkonu, nikoli průběžným
skenováním veškerého obsahu. Nevkládají se nové částky ani se nepřepisují právní
formulace.

## Automatická sazba
- A4 na výšku je základní režim.
- Při osmi a více sloupcích tabulky se v automatickém režimu volí A4 na šířku.
- DOCX tabulkové mřížky mají celkovou šířku odpovídající zvolenému A4.
- PDF používá stejné rozměry stránky a poměrné rozložení sloupců.
- Česká typografie, styly a sazba vycházejí z existující verze 0.3.10.
- Šablony mění pouze styl, nikoliv text nebo ekonomické údaje.

## Kontrola kvality (Preflight)
Před exportem se kontroluje neprázdnost textu, počet médií, nezachycené obrázky,
tabulky, zvláště široké tabulky, jazyk a počet odkazů. Neúplný prvek vyvolá
upozornění; prázdný dokument export blokuje.

Native Messaging bridge po zápisu DOCX provádí kontrolu struktury ZIP/OOXML
a kontrolu obrazových vztahů. Je-li dostupné WordCraft CLI, spustí se i jeho
validace a výsledek se přenese ve zprávě z mostu.

Tato kontrola není plně automatizované obrazové porovnání pixelů a nezaručuje
dokonalou reprodukci interaktivních komponent. Náhled je informativní a není
samostatným PDF renderovacím enginem.

## Bezpečnost a soukromí
- Žádné automatické cloudové nahrávání ani telemetrie.
- Nastavení se ukládá do úložiště rozšíření storage.local.
- Získávání dalších odpovědí a archivační balíček vyžadují výslovný výběr uživatele.
- Obsah náhledu je izolován sandboxem; skripty a event handlery jsou odstraněny.
- Archiv může obsahovat důvěrné texty i data obrázků — jde o lokální výstup.

## Testy
- npm test a npm run build.
- Test normální závěrečné odpovědi a test osmisloupcové tabulky.
- Test rozšířeného panelu, náhledu, souběžného exportu do DOCX a PDF.
- Ověření platného DOCX ve WordCraft CLI a výsledného PDF.
- Test konzistence SHA-256 kontrolního archivu.

## Nedokončené funkce
Tato verze nezaručuje pixelovou totožnost všech interaktivních prvků,
univerzální nativně editovatelné grafy, PDF/A nebo PDF/UA, právní anonymizaci,
nenačtenou historii konverzace, synchronizaci s DMS/iCloud ani úplný obrazový
diff. Tyto funkce lze doplňovat nad společným modelem bez přepisování základního
exportu.
