# AniQuiz – profile i randomizer

Strona działa w GitHub Pages. Pliki dla przeglądarki znajdują się w katalogu głównym i w randomizer/. Nie trzeba uruchamiać Next.js. Kod źródłowy pochodzi z Januszowego Randomizera 1.3.3.

## Budowanie

W _source wykonaj npm ci, node test.mjs i node build.mjs. Skopiuj wygenerowane www/randomizer/app.js oraz app.css do ../randomizer/. Pliki HTML i grafiki są już w katalogu publikacji. Test smoke.cjs wymaga Playwright, CHROME_BIN oraz lokalnego serwera repozytorium pod 127.0.0.1:8517. Parametr ?demo działa wyłącznie lokalnie.

## Baza

Projekt AniQuiz Online ma już migracje migration.sql, collection.sql, admin.sql i aliases.sql, w tej kolejności. Nie uruchamiaj ponownie. Testy tworzą osobną bazę w pamięci. authorize.ts odpowiada funkcji aq-organizer. Funkcja wymaga potwierdzonego konta Supabase Auth oraz tokenu administratora sprawdzanego przez aniquiz-api. Profil 48857 może zostać przypisany tylko raz. Administrator przyznaje innym użytkownikom rolę prowadzącego na 24 godziny.

## Pierwsze uruchomienie

Załóż konto w Profilu gracza, potwierdź e-mail i zaloguj się. W tej samej karcie wejdź na stronę główną, podaj dotychczasowe hasło administratora, wróć do profilu i wybierz Połącz L3SIU z kontem. Sprawdź adres e-mail przed potwierdzeniem. Pozostali gracze wybierają profil, podają AniList i wstawiają kod do opisu AniList. Zatwierdzaj zgłoszenia dopiero po porównaniu kodu i tożsamości gracza. Po akceptacji można usunąć kod.

Moja baza przechowuje odwołania do utworów, bez nagrań. Obecność dodaje bilety według setlisty. Własny awatar jest publiczny. Archiwum konkursów zaczyna się od zera. Powrót do poprzedniego interfejsu jest możliwy przez przywrócenie poprzedniego index.html bez kasowania danych.
