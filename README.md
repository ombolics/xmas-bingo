# Karácsonyi bingó

Telefonra tervezett bingókártya az ünnepekre. Mind a 133 mező mindenkinél szerepel, 11 darab 3×4-es kártyán és egy ráadás mezőben, telefononként más sorrendben. Egy kártyán egy teljes sor vagy oszlop a bingó. A pipák a böngészőben maradnak meg.

## Elemek szerkesztése

Minden szöveg a [`src/items.ts`](src/items.ts) fájlban van. Ha a lista változik, a megmaradt elemek pipái megmaradnak. Ha a darabszám nem osztható 12-vel, a maradék a „Ráadás” részbe kerül.

## Fejlesztés

```bash
npm install
npm run dev
```

## Közzététel

A `main` ágra kerülő módosításokat a GitHub Actions teszi ki GitHub Pagesre. Egyszeri beállítás: Settings → Pages → Source: **GitHub Actions**.

## Felhasznált komponensek

A `src/react-bits` mappában a [React Bits](https://reactbits.dev) három komponense található (ClickSpark, PixelSnow, ShinyText), a mellékelt licenc szerint.
