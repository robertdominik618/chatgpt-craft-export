# ART Craft Export 0.5.0 – ART Šablony

## Současná realizace (14. 12. 2026)

Tlačítko **ART Šablony** nahrazuje starší DOCX + PDF a otevírá profesionální
výběr šablony. Původní rychlá tlačítka WordCraft a PdfCraft zůstávají.
Výchozím nastavením panelu je vytvoření obou souborů z jednoho zachycení.

### Funkce
1. Vedle zpráv, smluv, analýz a prezentací lze vybrat šablony pro
   ART Tyx, ART Pix, ART Boox, ART Dox, ART Tax, ART Homex a ART Jox.
   Barevný odstín lze zvolit. Schválené firemní odstíny určuje platný
   manuál vizuální identity.
2. Hybridní, editovatelný a vizuální režim; stránka A4 automaticky na šířku,
   pokud má tabulka osm a více sloupců.
3. Základní předtisková kontrola přímo v prohlížeči a skutečný render
   PDFKit na macOS, včetně náhledu tří stran, počtu stran a orientační
   lexikální shody mezi zdrojovým a exportovaným textem.
4. Generování DOCX, PDF, volitelně samostatného ZIP archivu.
   ZIP obsahuje HTML, strukturovaná metadata JSON, samostatné obrázky,
   CSV podklady ke zdrojovým tabulkám, odkazy a kontrolní součty SHA-256.
5. Uživatel může zapnout obsah a přílohu zdrojových hypertextových odkazů.
6. Volitelná anonymizace textových kontaktů a bankovních údajů pracuje
   s kopií dokumentu, nikoliv se zdrojovou odpovědí.
   Citlivá data vložená jako součást obrázku nejsou automaticky zakryta.
7. Výběr odpovědí načtených v aktuální stránce a místní import
   souboru conversations.json z uživatelsky exportovaného archivu
   ChatGPT. Rozsah importu je omezen na textové části zpráv uživatele
   a finálních odpovědí; přiložené soubory v záloze se automaticky
   neobnovují. Rozhraní samo neprochází nenahranou soukromou historii.
8. Lokální ukládání do Stažených nebo po výslovném výběru
   do iCloud Drive/ART Docs/Exporty.
9. Místní historie exportů, verze dokumentů, SHA-256 souborů a
   porovnání textových změn dvou exportů stejného dokumentu.
10. Native Messaging kontroluje ZIP/OOXML a vazby obrázků.
    Je-li dostupné WordCraft CLI, spustí jeho validaci.
11. Architektura zůstává local-first bez analytiky a bez vlastní
    cloudové konverzní služby.

### Bezpečnost
- Prohlížečové rozšíření přistupuje pouze k vykresleným částem
  odpovědi při akci uživatele. Export dalších načtených odpovědí,
  import zálohy i archivace jsou volitelné.
- Vstup PDF HTML je očištěn o skripty, iframe, nebezpečné atributy
  a používá omezenou bezpečnostní politiku obsahu.
- Native bridge zapisuje pouze do předem určených cílů,
  nikoliv do libovolné uživatelem zadávané cesty.
- Porovnání verzí pracuje pouze s ID souborů v místním rejstříku.

### Kontroly
- JavaScript syntax, statické kontroly a sestavení Chrome/Firefox.
- Regrese původních rychlých tlačítek, plného textu, grafů a tabulek.
- Headless Chrome test panelu ART Šablony včetně anonymizace,
  obou formátů, obsahu, zdrojů, barvy a ZIP.
- WordCraft CLI validate a render --strict; PDFKit kontrola skutečného PDF.
- Nativní unittesty historie, porovnání, lokálního ZIP a
  oprávněných cílů souborů.
- Test lokálního importu uživatelského JSON souboru.

### Normativní omezení
Tato verze **neprohlašuje** PDF/A ani PDF/UA shodu bez nezávislé validace
a certifikačních podkladů. Interaktivní mapy, grafy a vizualizace jsou
primárně převáděny do obrázkové reprezentace; pokud jsou k dispozici
tabulková data, ZIP je přikládá v CSV, ale nativní editovatelnost každého
vektorového objektu Wordu není zaručena. Nelze garantovat absolutní
pixelovou identitu libovolného interaktivního obsahu. Obrazová
anonymizace se provádí pouze ruční kontrolou. Všechny tyto výjimky
jsou uvedeny v aplikaci, nikoliv tiše vydávány za hotové.
