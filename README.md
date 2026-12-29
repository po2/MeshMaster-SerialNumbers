# Mesh Master - Serial Numbers – MeshCentral plugin

Plugin za [MeshCentral](https://github.com/Ylianst/MeshCentral) za **pretragu serijskih brojeva računala**: serijski broj (BIOS), serijski broj kućišta i matične ploče, proizvođač, model, asset tag i UUID.

Izdvojen je iz plugina [Mesh Master](https://github.com/po2/mesh-master-plugin) i radi samostalno. Mogu biti instalirana oba plugina istovremeno.

## Kako radi

- **Otvaranje:** ikona barkoda na dnu lijevog izbornika MeshCentrala (novo i klasično sučelje). Stranica se otvara u MeshCentralu i ostaje otvorena nakon F5.
- **Pretraga:** po serijskom broju (svih vrsta), nazivu računala, proizvođaču, modelu, asset tagu i UUID-u. Razmaci, crtice, točke i kose crte se zanemaruju, a pronađeni dio je označen.
- **Popis:** računalo (s oznakom online/offline i OS-om), grupa, proizvođač, model, serijski brojevi i datum podataka. Sortira se klikom na zaglavlje.
- **Filter i akcije:** filter *samo bez serijskog broja*, **Preuzmi CSV** (prikazani redovi, za Excel: `;`, UTF-8) i **Osvježi**. Klik na računalo otvara ga u MeshCentralu.
- **Izvor podataka:** isti kao na kartici *Details* uređaja, koje MeshCentral sprema pri spajanju agenta. Na računalima se ništa ne pokreće, a uključena su i offline računala s posljednjim poznatim podacima.
- **Lažne vrijednosti** koje proizvođači upisuju umjesto serijskog broja (npr. „To be filled by O.E.M.“, „Default string“, „System Serial Number“, „0000000“) prikazuju se kao prazne.

## Prava

Stranica je dostupna **svim prijavljenim korisnicima**. Svaki korisnik vidi samo računala na kojima ima pravo **Device Details** (ili puna prava).

## Instalacija

1. U `meshcentral-data/config.json` uključite pluginove:
   ```json
   "settings": { "plugins": { "enabled": true } }
   ```
2. Ponovno pokrenite MeshCentral, zatim **My Server → Plugins → Download plugin** i upišite URL:
   `https://raw.githubusercontent.com/po2/MeshMaster-SerialNumbers/main/config.json`
3. Uključite plugin (**Enable**) i ponovno pokrenite MeshCentral server, zatim F5 u pregledniku.

Ručna instalacija (razvoj): kopirajte repozitorij u `meshcentral-data/plugins/meshmasterserials` i dodajte `"plugins": { "enabled": true, "list": ["meshmasterserials"] }` u `settings` (uz Mesh Master: `["meshmaster", "meshmasterserials"]`).

## Arhitektura

```
config.json              opis plugina za MeshCentral (shortName meshmasterserials)
meshmasterserials.js     plugin: stranica, stavka u lijevom izborniku, panel
lib/serials.js           čitanje serijskih brojeva iz MeshCentral baze (dokumenti sysinfo) i provjera prava
views/serials.html       stranica pretrage
test/serials.test.js     testovi (npm test)
```

Stranica je na `pluginadmin.ashx?pin=meshmasterserials`, a podaci (JSON) na `&api=serials`.

## Testovi

```bash
npm test
```

Potreban je Node.js 18 ili noviji, bez dodatnih paketa.

## Licenca

Apache-2.0
