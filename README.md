# Hopla! Trampolinløb

Multiplayer-trampolinløb i 3D til browseren. Først i mål vinder. Tricks giver point og turbo.

## Kør lokalt

    python3 -m http.server 8765

Åbn http://localhost:8765. Der er intet byggetrin. Test: `node --test` (Node 22+).

## Multiplayer

Del linket til banen (`#KODE`). Op til 12 spillere forbindes direkte mellem browserne med WebRTC.
Den første i banen er vært, og en anden overtager automatisk, hvis værten går.

- PeerJS' gratis, offentlige server bruges til at finde hinanden. Den er uden driftsgaranti.
- Spillerne kan teknisk set se hinandens IP-adresser, som ved al peer-to-peer.
- Meget lukkede netværk, fx nogle skoler og firmaer, kan blokere forbindelsen.
- Tider og point beregnes hos spilleren selv, så der er ingen reel beskyttelse mod snyd.

## Filer

- `js/world.js`: banens form. Flyt eller tilføj trampoliner, klodser og skumgrave her.
- `js/player.js`, `js/body.js`: fysik, tricks og kludedukke
- `js/net.js`: forbindelser, `js/main.js`: løb, styring og skærm, `js/scene.js`: hal og lys, `js/crowd.js`: tilskuere, `js/flock.js`, `js/creatures.js`: flyvende fantasidyr (bevægelse og udseende), `js/audio.js`: musik, publikum og effekter
- `sounds/`: publikumsoptagelser, kilder og licenser i `sounds/CREDITS.md`
- `vendor/`, `fonts/`: three.js 0.188, PeerJS 1.5.5, Bungee og Rubik med licenser
