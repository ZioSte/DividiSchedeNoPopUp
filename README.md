# DividiSchedeNoPopUp

Estensione per Chrome e Microsoft Edge che divide le schede aperte per dominio registrabile e crea un gruppo di schede per ogni dominio.

## Utilizzo

Fai clic sull'icona dell'estensione: le schede web con lo stesso dominio registrabile (per esempio `mail.example.co.uk` e `www.example.co.uk`) vengono spostate in una nuova finestra e raccolte in un gruppo intitolato con il dominio. Le pagine interne del browser e le schede senza URL web non vengono spostate.

Il raggruppamento usa la Public Suffix List inclusa nell'estensione, quindi non richiede una connessione di rete per determinare il dominio. La lista è distribuita secondo la licenza Mozilla Public License 2.0, indicata nell'intestazione di `public_suffix_list.dat`.

## Installazione

Carica la cartella dell'estensione come estensione non pacchettizzata nelle impostazioni di Chrome o Edge (sezione Estensioni, attivando la modalità sviluppatore).

## Test

Con Node.js installato, esegui:

```sh
node --test
```
