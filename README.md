# Karácsonyi bingó

Telefonra tervezett bingókártya az ünnepekre. Mind a 143 mező mindenkinél szerepel, 12 kártyán (3×4 mező, az utolsón 11), mindenkinél ugyanabban a sorrendben, a témák szerint egyenletesen elosztva. Egy kártyán egy teljes sor vagy oszlop a bingó. A pipák a böngészőben maradnak meg.

## Elemek szerkesztése

Minden szöveg a [`src/items.ts`](src/items.ts) fájlban van. Ha a lista változik, a megmaradt elemek pipái megmaradnak. Ha a darabszám nem osztható 12-vel, az utolsó kártya rövidebb lesz.

## Fejlesztés

```bash
npm install
npm run dev
```

## Közzététel

A `main` ágra kerülő módosításokat a GitHub Actions teszi ki GitHub Pagesre. Egyszeri beállítás: Settings → Pages → Source: **GitHub Actions**.

## Szintek, témák, megosztható kép

A szintek és jelvények a `src/progress.ts` fájlban vannak, mindig a táblából számolódnak. A mezők témái (a radar tengelyei) a `src/topics.ts` fájlban vannak. A karácsonyfa (`src/tree.ts`) a képességfa: témánként egy ág, amelyen a pipák az időpontjuk (`at`) sorrendjében gyújtják meg a díszeket. Az első indításkor látható bemutató a `src/Tutorial.tsx`. A négyféle megosztható kártyát a `src/shareImage.ts` rajzolja a böngészőben, a `src/themes.ts` palettáiból és mintáiból véletlenszerűen választott stílusban.

## Mentés és okos kereső (Cloudflare)

A pipák mindig megmaradnak az adott böngészőben. Ha a szerver is be van állítva, a bemutató végén (vagy legkésőbb az első pipánál) magától létrejön egy szerveres mentés és a saját link. A saját linkkel (QR-kóddal) másik telefonon is folytatható a játék. A kereső a szerverrel jelentés alapján is talál.

- `src/search.ts`: a böngészőben futó kereső (ragozás, elírás, rokon szavak a `src/keywords.ts`-ből).
- `worker/`: Cloudflare Worker D1 adatbázissal és a Workers AI `bge-m3` modelljével.

Beállítás: a repó Settings → Secrets and variables → Actions oldalán kell egy `CLOUDFLARE_API_TOKEN` és egy `CLOUDFLARE_ACCOUNT_ID`. A tokennek Workers Scripts (Edit), D1 (Edit) és Workers AI (Read) jog kell. A többit a workflow elvégzi. Titkok nélkül az oldal a szerver funkciói nélkül épül meg.

## Biztonság

- A mentést egy 256 bites belépőkulcs vagy a 128 bites saját link nyitja; az adatbázisban csak a lenyomatuk van. Kiszivárgott link a felületen érvényteleníthető.
- A szerver csak ismert mezőket tárol, korlátozza a kérések méretét és számát, és csak a játék oldalának engedi a böngészős hívásokat.
- Az oldal tartalombiztonsági szabállyal (CSP) épül meg, ezt a `vite.config.ts` állítja be. Új külső hoszt használatához ott kell engedélyezni.
- A Cloudflare-kulcsot csak a szervert telepítő lépés látja, és a csomagok telepítő szkriptjei nem futnak le.

## Felhasznált komponensek

A `src/react-bits` mappában a [React Bits](https://reactbits.dev) négy komponense található (ClickSpark, PixelSnow, ShinyText, StarBorder), a mellékelt licenc szerint.
