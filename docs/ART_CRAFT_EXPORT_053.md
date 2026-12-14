# ART Craft Export 0.5.3 – ikony Seed of Life a obrysové nastavení

## Tlačítka v liště ChatGPT

**ART Šablony** používají barevný ikonografický symbol Seed of Life
odvozený z původního podkladu ART-Seed-of-Life.svg
(SHA-256 originálu: 3a982dbd8c9373620df746a0686d86d1ab2a98d0b03ba05118c7c99f805fab28).
Podkladem pro barvy je ART-Manual-barev.pdf, návrh 1.0,
10. 12. 2026.

**⚙ Nastavení ART Šablony** používá klasické symetrické
osmizubé ozubené kolo tvořené jen obrysovými tahy.
SVG má atributy fill="none", stroke="currentColor".
Přizpůsobí se světlému a tmavému režimu bez vlastní výplně.

### Seed of Life – sedm barevných kruhů

Pro malé tlačítko (21 px) byla z původní 1200×1200 SVG mapy
zachována geometrie kruhů (včetně jejich pořadí) a barevnost
akcentů 300 / tmavších ploch 700. Malá ikona je odvozenou
zjednodušenou verzí bez drobných názvů a bez dalších modulových
popisků; nejde o nové firemní logo.

| Aplikace | Barva 300 | Plocha 700 |
|---|---|---|
| ART Docs | #F2A5B5 | #523438 |
| ART Taxes | #F3CBAB | #59463A |
| ART Units | #F6EEA2 | #5E593F |
| ART Sports | #B3EFAE | #3C5944 |
| ART Books | #A7D5F4 | #3C5062 |
| ART Pics | #BCB6F0 | #3F4057 |
| ART Kids | #D5B0EB | #7A6F9C |

Originální podklad má označení Návrh 1.0, proto tyto barvy
neprohlašujeme bez dalšího za nově schválený corporate identity manuál.

### Zdrojové SVG pro případné další použití

- [Ikona ART Seed of Life](../assets/brand/art-seed-of-life-toolbar.svg)
- [Obrysové ozubené kolo](../assets/brand/settings-outline.svg)

Tlačítka používají stejná SVG inline bez dalších externích
požadavků. Nevyžadují nová oprávnění prohlížeče.

### Testování

- Sedm kruhů a přesné pořadí sedmi akcentových barev.
- Původní geometrie podle 1200×1200 vektorové předlohy.
- Nastavení: žádná výplň, jen obrys ozubeného kola a vnitřní kružnice.
- Kontrast a barvy na světlém i tmavém pozadí Chrome.
- Zachování popisku ART Šablony a přístupného popisku
  Nastavení ART Šablony.
- Regrese DOCX a PDF včetně vícestránkových tabulek.

Ikony neovlivňují logiku exportu, sazbu ani dostupnost nativních
aplikací WordCraft a PdfCraft.
