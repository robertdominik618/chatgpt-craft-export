# ART Šablony 0.5.1 – vizuální galerie a ozubené kolečko

## Kde je nastavení

Na konci lišty konkrétní odpovědi v ChatGPT jsou nově tlačítka
**WordCraft**, **PdfCraft**, **ART Šablony** a samostatné ozubené
kolečko **⚙**. Kolečko má popisek *Nastavení ART Šablony*.

- Kliknutím na **ART Šablony** otevřete velkou galerii dokumentů.
- Kliknutím na **⚙** otevřete podrobná nastavení exportu.
- I v nastavení je nahoře vizuální výběr šablon v kompaktní
  horizontálně posuvné galerii.
- Z obou zobrazení lze přepnout na druhé pomocí záložek v dialogu.

## Vizuální vzory

![Galerie vzorů ART Šablony](images/art-sablony-galerie-051.png)

![Nastavení s vizuálními šablonami](images/art-sablony-nastaveni-051.png)

Každá šablona obsahuje názornou miniaturu návrhu stránky a stručné
vysvětlení použití. Náhledy vznikají **lokálně z HTML/CSS**, nejedná se
o stáhnuté obrázky. Jde o schematické náčrty typického uspořádání –
skutečný vzhled konkrétního dokumentu ověřte přes **Náhled a kontrola**.

### Nabízené šablony

1. Profesionální zpráva – titul, souhrn, kapitoly.
2. Smlouva a právní dokument – články, odstavce, podpisy.
3. Analýza a tabulky – metriky, graf a rozpočet.
4. Prezentace a infografika – obrazové bloky.
5. ART Kids – rodinný plán a kalendář.
6. ART Pics – galerie fotografií a popisků.
7. ART Books – knižní kapitoly.
8. ART Docs – evidence dokumentů.
9. ART Taxes – účetní sestavy.
10. ART Units – nemovitosti a zprávy SVJ.
11. ART Sports – statistiky a výsledky.

Zvýraznění zvolené miniatury se okamžitě synchronizuje s rozbalovací
volbou „Šablona“ a s barevnou předvolbou. Barvy v miniaturách jsou
pracovní orientační návrhy; nejsou deklarovány za schválenou
firemní barevnou identitu Seeds of Life.

## Ovládání

- Karty jsou běžná přístupná tlačítka: fungují myší i klávesnicí.
- Vybraná šablona má zřetelný rámeček a označení.
- Galerie má filtry Všechny, Dokumenty a ART aplikace.
- V nastavení se vybraná miniatura automaticky posune do viditelné
  části horizontální galerie.
- Samostatný výběr formátu, režimu, orientace, rozsahu, archivu
  a ochrany údajů je ve stejné nabídce v záložce Nastavení exportu.
- Zvolená šablona a preference se ukládají do lokálního úložiště
  rozšíření; texty dokumentů se do těchto předvoleb neukládají.

## Testy

- Chrome: samostatné tlačítko ⚙, popisek a otevření nastavení.
- Chrome: otevření velké galerie pomocí tlačítka ART Šablony.
- Počet všech 11 miniatur, existence typových ukázek a správné
  přepínání zvolené karty i barevné předvolby.
- Test rozložení: galerie jako mřížka, nastavení jako horizontálně
  posuvný pás; filtry a klávesové ovládání.
- Zpětná kompatibilita exportu DOCX/PDF včetně kontrol WordCraft,
  PDFKit a čitelných tabulek.

Další funkce exportního systému, archivace, anonymizace a omezení
PDF/A/PDF/UA jsou dokumentována v
[ART Craft Export 0.5.0](ART_CRAFT_EXPORT_050.md).
