# AniQuiz
Wymagany jest istniejący schemat portalu. Zastosuj raz identity.sql i encore.sql, jeśli funkcje jeszcze nie istnieją. Wdróż verify.ts jako aq-verify z własną kontrolą sesji Auth. W Supabase Auth dodaj adresy przekierowań dla /randomizer/?profil i /randomizer/?profil&reset na domenie portalu. Plik plus.js musi ładować się przed katalogiem i aplikacją.
 
## Zgłoszenia
Na Windows z Pythonem 3.10+ i Tk uruchom AniQuiz.py i wybierz własny plik startowy. Skrypt tworzy skojarzenie aniquiz:// dla bieżącego użytkownika. Przeglądarka może poprosić o zgodę na uruchomienie aplikacji. Polecenie python AniQuiz.py --remove usuwa skojarzenie. Pliki w %LOCALAPPDATA%/AniQuizBridge pozostają na dysku.

Nowy link unieważnia poprzedni. Pobranie zapisuje bieżącą kolejkę w requests.json i otwiera okno obok programu. Wpisy zachowują status do ręcznej decyzji. Nie ma automatycznego importu do wewnętrznej bazy programu ani pobierania multimediów. Do integracji natywnej potrzebny jest lokalny backend.
