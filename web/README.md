# IPcalc Web

Interfaccia statica sperimentale per il fork [danielegobbo/ipcalc](https://github.com/danielegobbo/ipcalc). I calcoli vengono eseguiti localmente nel browser; il programma Perl e il wrapper CGI originali restano separati.

## Avvio locale

Aprire `index.html` in un browser moderno oppure servire la directory con un server statico:

```sh
python3 -m http.server 8000
```

Poi visitare `http://localhost:8000/web/`.

## Pubblicazione su GitHub Pages

La cartella `web/` contiene solo file statici. Può essere pubblicata selezionando questa directory come sorgente tramite un workflow Pages; la configurazione di Pages non viene modificata dal presente commit.

## Funzioni

- Calcolo IPv4 e IPv6, con prefisso CIDR e netmask IPv4.
- Rete, netmask, wildcard, broadcast e intervallo host IPv4.
- Intervallo e dimensione del prefisso IPv6.
- Rappresentazione binaria espandibile.
- Suddivisione in subnet fino a 20 righe visualizzate e calcolo supernet.
- Copia dei singoli valori o del riepilogo.

Il progetto conserva i file, i crediti e le note di licenza del fork originale.
