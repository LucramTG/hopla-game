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

- `js/world.js`: de fem baners form og farver (`MAPS`). Flyt eller tilføj trampoliner, klodser og skumgrave her. Værten trækker en tilfældig bane for hvert løb.
- `js/secret.js`, `js/graveyard.js`: den hemmelige kirkegård (bane og jagt, udseende), som man når med 50 tricks i træk
- `js/fire.js`, `js/confetti.js`: ild på fødderne og konfetti i mål
- `js/shop.js`, `js/wear.js`: butikken (varer, lager, mønter) og tilbehørets udseende. Mønter og tøj gemmes kun i ens egen browser
- `js/merge.js`: samler faste ting i få tegnekald, så spillet kører hurtigere
- `js/player.js`, `js/body.js`: fysik, tricks og kludedukke
- `js/net.js`: forbindelser, `js/main.js`: løb, styring og skærm, `js/scene.js`: hal og lys, `js/crowd.js`: tilskuere, `js/flock.js`, `js/creatures.js`: flyvende fantasidyr (bevægelse og udseende), `js/audio.js`: musik, publikum og effekter
- `sounds/`: publikumsoptagelser, kilder og licenser i `sounds/CREDITS.md`
- `vendor/`, `fonts/`: three.js 0.188, PeerJS 1.5.5, Bungee og Rubik med licenser
