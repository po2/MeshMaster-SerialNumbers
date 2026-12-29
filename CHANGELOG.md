# Changelog

## 0.1.1
- Greška baze: korisnik vidi općenitu poruku, a tehnički detalji ostaju u ispisu servera.
- Manje opterećenje: podaci se iz baze čitaju najviše jednom u 10 sekundi. Prava se i dalje provjeravaju pri svakom zahtjevu.

## 0.1.0
- Prva verzija: pretraga serijskih brojeva računala izdvojena iz plugina Mesh Master (0.13.0) u zaseban plugin.
- Vlastita ikona (barkod) u lijevom izborniku. Stranica se otvara u MeshCentral panelu i ostaje otvorena nakon F5.
- Pretraga, sortiranje, filter „samo bez serijskog broja“, CSV i otvaranje računala rade kao u Mesh Masteru. Vide se samo računala s pravom „Device Details“.
- Može se instalirati uz Mesh Master.
