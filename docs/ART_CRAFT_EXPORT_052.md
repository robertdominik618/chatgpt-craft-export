# ART Šablony 0.5.2 – kompaktní náhled a kontrola

## Co se změnilo

Dřívější režim obsahoval dva iframe náhledy o pevné výšce 420 px
a pod nimi ještě samostatnou galerii stránek PDF. To vedlo
k vnitřním posuvníkům a dlouhému dialogu.

Nový režim **Náhled a kontrola** používá menší samostatnou
obrazovku: při aktivaci se skryje galerie šablon i formulář.
Zůstanou nadpis, stručná kontrola obsahu, tlačítka a
dva zmenšené náhledy. Levý je vizuální výřez zdrojového
obsahu, pravý skutečná stránka PDF vykreslená pomocí PDFKit.
Na stránce PDF jsou ovládací šipky pro přepínání náhledů.

![Kompaktní náhled bez posuvníků](images/art-compact-preview-052.png)

Na úzkých obrazovkách se místo dvou miniaturních sloupců
zobrazí jeden panel a uživatel přepíná **Zdroj / PDF**.
K návratu do nastavení slouží **Zpět k nastavení**.

## Důležité chování

- Iframe zdroje slouží jen jako zmenšený výřez začátku
  dokumentu, nikoliv k editaci či procházení všech stran.
- Skutečné PDF je zobrazené po jedné stránce, bez galerie,
  která by zvětšovala dialog. Nativní PDFKit vrací první tři
  náhledy. Pokud má dokument stran více, uživateli se
  ukáže informativní poznámka. Úplný dokument lze otevřít
  po exportu ve WordCraftu/PdfCraftu.
- Obsahové kontroly, volby šablony, anonymizace a všechny
  exportní formáty zůstávají beze změny.
- Dialog v režimu náhledu nemá vnitřní ani vnější posuvníky,
  pokud se vejde do podporované velikosti prohlížeče.

## Ověření

Testováno v Chrome při velikostech 1440 × 900,
1024 × 768, 1024 × 600 a 500 × 700.
Všechny testy ověřují nepřetékání dialogu,
vypnuté posuvníky iframe, správný přepínač na
úzké obrazovce a funkčnost šipek mezi stranami PDF.
Samostatně proběhla regrese DOCX a PDF včetně tabulek
a obrazového obsahu.

Toto zmenšení náhledu neznamená zmenšení výsledného
dokumentu ani změnu jeho kvality.
