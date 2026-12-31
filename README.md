# Gała na WF-ie

Plastelinowa piłka na szkolnej sali gimnastycznej. Mecz z komputerem, trening i mecz online 1 na 1 (pokój z kodem albo linkiem).

## Publikacja na Render (tak jak Familiada)

1. Na github.com utwórz nowe repozytorium, np. `gala-na-wfie`.
2. Kliknij **Add file → Upload files** i przeciągnij **zawartość** tego folderu razem z folderem `public`. Kliknij **Commit changes**.
3. Na render.com kliknij **New → Blueprint**, wybierz repozytorium i zatwierdź (**Apply**). Resztę Render odczyta z `render.yaml`.
4. Po kilku minutach dostaniesz adres gry. Ten link wysyłasz znajomym.

Darmowy serwer zasypia, gdy nikt nie gra, więc pierwsze wejście może potrwać około minuty.

## Uruchomienie u siebie

```bash
npm install
npm start     # http://localhost:3000
```

## Jak działa mecz online

- Serwer trzyma pokoje i poznaje graczy ze sobą. Sam mecz leci wprost między przeglądarkami (WebRTC).
- Gdy sieć blokuje połączenie bezpośrednie, mecz idzie przez serwer. W rogu widać wtedy „przez serwer”.
- Jeden komputer liczy mecz. Drugi przewiduje ruch od razu u siebie i poprawia się, gdy przyjdzie prawdziwy stan.
- Próba gorszego łącza: dopisz do adresu `?lag=40&jit=10&loss=3` (ms w jedną stronę, wahania, % strat) albo `?relay` (tylko przez serwer).
