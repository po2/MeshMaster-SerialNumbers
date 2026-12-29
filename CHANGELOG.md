# Changelog

## 0.1.1
- Greška baze: korisnik vidi općenitu poruku, a tehnički detalji ostaju u ispisu servera.
- Manje opterećenje: podaci se iz baze čitaju najviše jednom u 10 sekundi. Prava se i dalje provjeravaju pri svakom zahtjevu.

## 0.1.0
- Prva verzija: pretraga serijskih brojeva računala (BIOS, kućište, matična ploča), proizvođača i modela.
- Vlastita ikona (barkod) u lijevom izborniku. Stranica se otvara u MeshCentral panelu i ostaje otvorena nakon F5.
- Pretraga, sortiranje, filter „samo bez serijskog broja“, CSV i otvaranje računala u MeshCentralu. Vide se samo računala s pravom „Device Details“.
