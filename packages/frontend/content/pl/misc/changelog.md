# Dziennik zmian

## Recent changes

- **Sprawiedliwsze tasowanie**: W rozdaniach używane jest teraz nieobciążone tasowanie, dzięki czemu każda karta ma taką samą szansę na znalezienie się na dowolnej pozycji.

## [2026.12.1] - 2026-12-13

- **Pokaż stół**: Podglądanie stołu z ekranu wyników nie powoduje już zawieszania gry, a wyniki powracają po zakończeniu rundy.
- **Stuknięcia w karty na ręce**: Karty na ręce ulegają przyciemnieniu podczas oczekiwania, w tym podczas tury przeciwnika i Twojego własnego dociągu, komunikat o turze pojawia się, gdy tylko nadejdzie Twoja kolej, a stuknięcie tuż po odrzuceniu karty nie może zmienić dociąganej karty.

## [2026.12.0] - 2026-12-06

- **Ostatnia karta rundy**: Gdy przeciwnik skompletuje yaku ostatnią kartą w swojej ręce, runda jest teraz punktowana, zamiast kończyć się remisem, a przeciwnik nie zatrzymuje się już, aby podjąć decyzję o koi-koi.
- **Zasoby gry**: Karty, muzyka i awatary (w tym wcześniej zapisane awatary) ładują się teraz bezpośrednio z naszego dedykowanego hosta zasobów.
- **Stosy zebranych kart**: Karty zdobyte przez szczęśliwą rękę w pierwszej rundzie nie pozostają już w stosach zebranych kart po rozpoczęciu kolejnej rundy.
- **Podpowiedź o Twojej turze**: Komunikat nad Twoją ręką nie przesuwa już kart, gdy nadchodzi Twoja kolej na wybór jednej z nich.
- **Plansza gry na telefonie**: Ręka przeciwnika nie nachodzi na górny pasek, a dodatkowa przestrzeń na wysokim telefonie jest rozdzielana w dół planszy.

## [2026.11.0] - 2026-11-14

### Poprawki błędów
- **Koniec rundy**: Runda, w której zostaną zużyte wszystkie karty z obu rąk, kończy się remisem, zamiast powodować błąd aplikacji po wyczerpaniu talii.
- **Plansza gry na telefonie**: Karty w ręku, pole gry i zdobyte karty mieszczą się teraz na ekranie telefonu bez konieczności przewijania w bok.
- **Stosy zdobytych kart na telefonach**: Stosy zdobytych kart pozostają w jednym nakładającym się rzędzie, zamiast zawijać się na pole gry.
- **Logowanie w Safari**: Formularz logowania pozostaje w pełni widoczny w Safari.
- **Logowanie na iPhone**: Formularz logowania zachowuje układ pionowy na ekranie iPhone.
- **Resetowanie hasła**: Linki do resetowania hasła kończą teraz działanie wewnątrz aplikacji, zamiast zgłaszać błąd na zewnętrznej stronie resetowania.
- **Logowanie przez Google i GitHub**: Formularz logowania informuje, że te konta nie mają hasła, a nieudane logowanie przez e-mail sugeruje użycie tych przycisków lub opcji „Nie pamiętam hasła”.
- **Hasła do nowych kont**: Tworzenie konta wymaga teraz spełnienia wymagań dotyczących hasła przedstawionych na formularzu.
- **Aktualizacje zainstalowanej aplikacji**: Nowa wersja jest wdrażana, gdy nie uczestniczysz w aktywnej grze, dzięki czemu trwający mecz nie zostanie przeładowany.
- **Długość opinii**: Komentarze dłuższe niż 2000 znaków pozostają w formularzu, a podziękowanie pojawia się dopiero po zapisaniu komentarza.
- **Polubienia ogłoszeń**: Polubienie lub cofnięcie polubienia wykonane na jednym urządzeniu jest widoczne na innych Twoich urządzeniach.

### Ulepszenia interfejsu i komfortu gry
- **Miejsca remisowe**: Gracze z takim samym wynikiem w tabeli liderów zajmują to samo miejsce.

### Prywatność
- **Adresy e-mail graczy**: Tabele wyników i inne publicznie dostępne dane nie zawierają już adresów e-mail graczy. Publiczne profile w tabeli liderów pokazują nazwę, awatar i bilans gier.
- **Publiczne rankingi**: Niezalogowani użytkownicy mogą przeglądać rankingi.
- **Reakcje na ogłoszenia**: Publiczne statystyki wyświetleń i polubień zostały ukryte. Polubienie jest zapisywane na Twoim koncie zamiast we wspólnym liczniku.

## [2026.4.0] - 2026-04-05

### Nowe funkcje
- **Multiplayer w czasie rzeczywistym (Otwarta Beta)**: Wyzwij przyjaciół na rozgrywki Koi-Koi na żywo za pomocą kodów zaproszeń. Twórz lub dołączaj do gier z udostępnianym kodem, z autozapisem umożliwiającym wznowienie po rozłączeniu.
- **Strona wyników po meczu**: Nowy ekran ze szczegółowymi statystykami po każdej grze.
- **Formularz opinii multiplayer**: Podziel się swoimi wrażeniami i zgłoś problemy bezpośrednio po każdym meczu multiplayer, z kopią zapasową w Firestore.
- **Poddanie się i dostępność**: Opcja poddania się w meczach multiplayer oraz ulepszenia dostępności w interfejsie multiplayer.
- **Osobne zasady meczu**: Gry multiplayer mają teraz własną konfigurację zasad, niezależną od preferencji trybu jednoosobowego.
- **Baner ogłoszeń**: Zastąpienie okna modalnego ogłoszeń dyskretnym, trwałym banerem powiadomień, który pozostaje widoczny do jawnego zamknięcia.

### Ulepszenia wydajności i techniczne
- **Poprawione wyniki Lighthouse**: Ulepszenie wyników CLS, dostępności i wydajności.
- **Restrukturyzacja na monorepo**: Restrukturyzacja projektu na monorepo pnpm dla lepszej organizacji.

## [2026.2.0] - 2026-02-20

### Naprawione błędy
- **Wybór projektu talii dla anonimowych graczy**: Naprawiono problem, w którym anonimowi (nieuwierzytelnieni) gracze mogli wybierać projekty talii kart wymagające konta. Zablokowane projekty są teraz prawidłowo ograniczone tylko do zalogowanych graczy.

## [2025.12.0] - 2025-12-07

### Ulepszenia interfejsu i doświadczenia
- **Widoczność wyników rundy**: Poprawiono widoczność tekstu na ekranie wyników rundy dla lepszej czytelności.

### Naprawione błędy
- **Ochrona interakcji z ręką**: Dodano dodatkowe zabezpieczenie uniemożliwiające interakcję z kartami w ręce poza fazą wyboru gracza, zapewniając, że akcje gry są możliwe tylko w odpowiednim czasie.

## [2025.11.5] - 2025-11-28

### Nowe funkcje
- **Zdalne zapisy gry**: Wdrożono synchronizację w chmurze dla zapisów gier jednoosobowych. Uwierzytelnieni gracze mogą teraz synchronizować swoje zapisane gry na wszystkich urządzeniach, zapewniając, że postęp nigdy nie zostanie utracony. System automatycznie przesyła zapisy do chmury i może je przywrócić na dowolnym urządzeniu, na którym jesteś zalogowany.
- **Obsługa responsywnych obrazów**: Dodano obsługę responsywnych obrazów z atrybutami srcset we wszystkich komponentach, automatycznie serwując obrazy o odpowiednim rozmiarze w zależności od możliwości urządzenia. To znacznie zmniejsza zużycie przepustowości na urządzeniach mobilnych, zachowując jednocześnie wysoką jakość wizualną na większych ekranach.

### Ulepszenia interfejsu i doświadczenia
- **Aktualizacje stylu menu**: Dopracowano padding, animacje i kolory zakładek w komponentach menu dla lepszej spójności wizualnej i płynniejszych interakcji.
- **Ulepszenia panelu ustawień**: Zwiększono dolny padding panelu ustawień dla lepszego odstępu i czytelności.

### Naprawione błędy
- **Inicjalizacja profilu**: Naprawiono problem, w którym ustawienia gry i preferencje dotyczące projektu kart mogły nie ładować się poprawnie przed rozpoczęciem gry. Ustawienia i wybory projektów są teraz prawidłowo inicjalizowane podczas ładowania profili, zapewniając, że Twoje preferencje są stosowane od początku.
- **Aktualizacje yaku Tsuki-fuda**: Naprawiono problem, w którym karty yaku tsuki-fuda mogły nie aktualizować się poprawnie, gdy zmienia się liczba rund. Lista yaku teraz prawidłowo odzwierciedla aktualną konfigurację gry.

### Ulepszenia wydajności i techniczne
- **Wstępne ładowanie czcionek**: Dodano wstępne ładowanie czcionek pomocniczych w celu poprawy wydajności renderowania tekstu i zmniejszenia przesunięć układu.
- **Fundament gry wieloosobowej**: Położono fundamenty pod przyszłą funkcjonalność gry wieloosobowej z infrastrukturą synchronizacji współdzielonego stanu gry.

## [2025.11.4] - 2025-11-20

### Nowe funkcje
- **Obsługa języka francuskiego**: Dodano kompleksowe wsparcie dla języka francuskiego (fr) z pełnymi tłumaczeniami dla całej zawartości gry, menu, elementów interfejsu użytkownika i zlokalizowanych informacji o projektach kart. Gracze francuskojęzyczni mogą teraz cieszyć się pełnym doświadczeniem gry w swoim języku ojczystym.
- **Ulepszone powiadomienia toast**: Zastąpiono system powiadomień powiadomieniami toast Sonner, zapewniając bardziej dopracowane i spójne doświadczenie powiadomień w całej grze.

### Ulepszenia interfejsu i doświadczenia
- **Wyjaśnienie strony rankingów**: Dodano notatkę o wymaganym minimum gier dla rankingu najlepszego wskaźnika zwycięstw, pomagając graczom zrozumieć kryteria pojawiania się na listach rankingowych.

### Naprawione błędy
- **Ochrona profilu gościa**: Naprawiono problem, w którym profile gości mogły być nadpisywane, gdy operacje pobierania profilu zdalnego nie powiodły się. Profile gości są teraz prawidłowo chronione podczas procesów uwierzytelniania.

### Ulepszenia wydajności i techniczne
- **Aktualizacje biblioteki komponentów**: Zaktualizowano shadcn-nuxt do wersji 2.3.2 i rozwiązano powiązane problemy z komponentami w celu poprawy stabilności i kompatybilności.

## [2025.11.3] - 2025-11-11

### Nowe funkcje
- **Animowany okrzyk KOI-KOI**: Dodano animowany komponent okrzyku, który wyświetla się, gdy gracz wywołuje "KOI-KOI", zawierający awatar gracza i animowaną ikonę monety dla bardziej angażującego doświadczenia wizualnego.

### Naprawione błędy
- **Link logowania**: Naprawiono problem z linkiem logowania.
- **Runda po dobraniu**: Naprawiono postęp rundy po dobraniu kart.
- **Kolejność wyświetlania arkusza kart**: Naprawiono kolejność wyświetlania kart w arkuszu kart i poprawiono widoczność ikony wyzwalacza.

## [2025.11.2] - 2025-11-09

### Nowe funkcje
- **Inteligentna pauza audio**: Muzyka w tle automatycznie zatrzymuje się, gdy przełączasz się na inną kartę lub minimalizujesz okno, i wznawia się, gdy wracasz do gry. Pomaga to oszczędzać zasoby systemowe i zapewnia lepsze wrażenia podczas wielozadaniowości.
- **Ulepszony interfejs kolekcji kart**: Kolekcja kart zawiera teraz widoki siatki i podgląd arkusza kart, ułatwiając przeglądanie i przeglądanie kolekcji.
- **Ulepszona strona rankingów**: Strona rankingów zawiera teraz nowe wykresy i wyświetla pozycję bieżącego gracza, zapewniając lepszy kontekst dla twojej pozycji.
- **Ulepszone czasowanie efektów dźwiękowych**: Efekty dźwiękowe odtwarzają się teraz z lepszym czasowaniem dla bardziej responsywnego doświadczenia audio.

### Ulepszenia UI i doświadczenia użytkownika
- **Aktualizacje strony rankingów**: Zaktualizowano kolory i układ na stronie rankingów dla lepszej spójności wizualnej i czytelności.
- **Ulepszenia wykresów statystyk**: Naprawiono kolory tła wykresów kołowych i poprawiono wypełnienie segmentów wykresów dla lepszej przejrzystości wizualnej.
- **Stylizacja panelu opcji**: Ulepszono stylizację nawigacji zakładek w panelu opcji gry dla bardziej dopracowanego interfejsu.
- **Udoskonalenia animacji kart**: Wyodrębniono style animacji kart do globalnej klasy narzędziowej dla lepszej spójności i łatwości utrzymania.

### Naprawione błędy
- **Naprawa nakładki modala**: Naprawiono składnię stylu nieprzezroczystości nakładki modala dla prawidłowego renderowania.
- **Bezpieczeństwo typów i linki artystów**: Poprawiono bezpieczeństwo typów i naprawiono problemy z widocznością linków artystów.

### Ulepszenia wydajności i techniczne
- **Konsolidacja zestawów ikon**: Skonsolidowano zestawy ikon i zaktualizowano konfigurację dla lepszej organizacji i wsparcia offline.
- **Aktualizacje frameworków**: Zaktualizowano do Nuxt v4 i Tailwind CSS v4 dla lepszej wydajności, lepszego doświadczenia deweloperskiego i dostępu do najnowszych funkcji.

## [2025.11.1] - 2025-11-03

### Nowe funkcje
- **Wsparcie Progressive Web App (PWA)**: New Hanafuda można teraz zainstalować jako samodzielną aplikację na urządzeniu! Ciesz się natywnym doświadczeniem aplikacji z możliwością gry offline i zwiększoną wydajnością dzięki inteligentnemu buforowaniu zasobów.
- **Ulepszone modale statystyk**: Modale statystyk wyświetlają teraz zakresy dat dla śledzonych danych i zawierają wskaźnik sukcesu Koi-Koi w centrum wykresu kołowego, zapewniając lepszy kontekst dla metryk wydajności w czasie.
- **Wsparcie ikon offline**: Wszystkie zestawy ikon zostały skonsolidowane i skonfigurowane dla dostępu offline, zapewniając płynne doświadczenie nawet bez połączenia z internetem.

### Ulepszenia UI i doświadczenia użytkownika
- **Optymalizacja mobilna**: Urządzenia mobilne domyślnie używają teraz małego rozmiaru kart dla optymalnego wykorzystania ekranu.
- **Inteligentne wstępne ładowanie multimediów**: Pliki audio i obrazy kart są teraz inteligentnie wstępnie ładowane przy rozpoczęciu gry, skracając czas ładowania i zapewniając płynniejszą rozgrywkę.
- **Synchronizacja trybu kolorów**: Preferencja trybu ciemnego synchronizuje się teraz prawidłowo podczas uruchamiania aplikacji w trybie samodzielnym PWA.

### Ulepszenia wydajności i techniczne
- **Nowoczesny Service Worker**: Zaimplementowano Service Worker oparty na Workbox z inteligentnymi strategiami buforowania dla szybszego ładowania i niezawodnej funkcjonalności offline.
- **Zoptymalizowane ładowanie zasobów**: Usunięto lazy-loading z komponentów, aby poprawić stabilność trybu offline i przewidywalne zachowanie ładowania.

### Ulepszenia UI i wizualne
- **Udoskonalony schemat kolorów**: Zaktualizowano paletę kolorów w panelach statystyk dla lepszej spójności wizualnej i czytelności.

## [2025.11.0] - 2025-11-02

### Nowe funkcje
- **Ulepszony panel statystyk**: Przeprojektowano statystyki gracza z interaktywnymi wizualizacjami. Wszystkie karty statystyk zawierają teraz mini wykresy kołowe pokazujące rozkład danych na pierwszy rzut oka, a kliknięcie dowolnej karty otwiera szczegółowy modal z pełnymi podziałami. Dodano śledzenie "Rozegranych Gier" obok "Rozegranych Rund", aby rozróżnić ogólne wyniki meczów od wyników poszczególnych rund. Kategorie statystyk obejmują: Zdobyte Karty według typu, Ukończone Yaku, wyniki Wywołań Koi-Koi, wyniki Rozegranych Rund i wyniki Rozegranych Gier.

### Naprawione błędy
- **Rekordy Gry**: Naprawiono problem, w którym ukończenie gry nieprawidłowo zapisywało zarówno wygraną, jak i przegraną, powodując niedokładne statystyki. Zakończenie gry teraz prawidłowo aktualizuje rekord tylko raz z poprawnym wynikiem.
- **Bezpieczeństwo Zapisanej Gry**: Ulepszona funkcjonalność zapisu gry z zaszyfrowanymi danymi kart, aby zapobiec widoczności zwykłego tekstu i potencjalnej manipulacji zapisanymi stanami gry.

## [2025.10.1] - 2025-10-30

### Aktualizacje projektu
- **Schemat wersjonowania**: Migracja z semantycznego wersjonowania (SemVer) do kalendarzowego wersjonowania (CalVer) w formacie YYYY.MM.MICRO. Numery wersji teraz odzwierciedlają datę wydania i sekwencję w danym miesiącu.

### Nowe funkcje
- **System profilu lokalnego**: Zaimplementowano fundamentalną architekturę local-first dla profili graczy. Gra działa teraz przede wszystkim na danych lokalnych z ulepszoną infrastrukturą synchronizacji profili, poprawioną rozdzielczością konfliktów ze śledzeniem źródeł oraz bardziej niezawodnymi przejściami z konta gościa na konto uwierzytelnione. Ta podstawa zapewnia lepszą integralność danych i przygotowuje grunt pod przyszłe możliwości pracy offline.
- **Śledzenie statystyk gracza**: Dodano kompleksowy system śledzenia statystyk, który rejestruje i wyświetla metryki wydajności gracza. Śledź swoje wygrane, przegrane, wskaźnik wygranych, ulubione kombinacje yaku oraz historię gier w czasie. Statystyki są automatycznie zapisywane i synchronizowane między urządzeniami dla uwierzytelnionych graczy.

## [2.6.1] - 2025-09-25

### Naprawione błędy
- **Zarządzanie stanem gry**: Naprawiono problem, w którym poddanie gry i rozpoczęcie nowej pozostawiało sklepy gier w niespójnym stanie, powodując wyłączenie elementów interfejsu użytkownika, takich jak przycisk wylogowania, oraz uszkodzenie stanu gry. Wszystkie sklepy gier są teraz prawidłowo resetowane do stanu początkowego przy rozpoczynaniu nowej gry.

## [2.6.0] - 2025-09-21

### Nowe funkcje
- **Dziennik zdarzeń na ekranie**: Dodano zmienny, składany panel dziennika zdarzeń, który śledzi wszystkie akcje gry w czasie rzeczywistym. Gracze mogą teraz monitorować swoje ruchy, dobieranie kart, dopasowania i ukończenie yaku z oznaczeniami czasowymi i wizualnymi wskaźnikami kart. Panel może być przesuwany, składany lub całkowicie ukryty w zależności od preferencji gracza, z ustawieniami automatycznie zapisywanymi między sesjami.

## [2.5.1] - 2025-09-03

### Naprawione błędy i ulepszenia
- **Zarządzanie stanem gry**: Naprawiono problem, w którym gry mogły być zapisywane podczas tury przeciwnika, zapewniając że funkcja zapisu jest dostępna tylko podczas tury gracza.
- **Wznowienie autopilota**: Naprawiono funkcjonalność auto-przeciwnika, aby prawidłowo uruchomić się przy wznowieniu gry po odświeżeniu strony.
- **Trwałość gry**: Wyjaśniono dokumentację dotyczącą zachowania trwałości zapisów gry.

### Ulepszenia interfejsu użytkownika i wizualne  
- **Ulepszenie modali**: Ulepszone tła modali i wizualizacje przycisków dla poprawy doświadczenia użytkownika.

## [2.5.0] - 2025-08-31

### Nowe funkcje
- **Zapisywanie i wznawianie gry**: Kompletny system trwałości stanu gry, pozwalający graczom na zapisywanie postępów i ich późniejsze wznowienie. Funkcje zapobiegające oszustwom z pojedynczym slotem zapisu, który automatycznie czyści zapisy po wznowieniu.
- **Obsługa języka rosyjskiego**: Dodano język rosyjski (ru) jako nową opcję językową z kompleksowymi tłumaczeniami całej zawartości gry, menu i elementów interfejsu użytkownika.

### Ulepszenia wydajności i techniczne
- **Optymalizacja zasobów statycznych**: Poprawiono wydajność ładowania poprzez serwowanie zasobów statycznych z dedykowanego segmentu przechowywania, skracając czas ładowania i zużycie przepustowości.

### Ulepszenia interfejsu użytkownika i doświadczenia
- **Ulepszenie ekranu startowego**: Zastąpiono statyczny obraz „Zagraj teraz” stylizowanym, przetłumaczalnym przyciskiem w celu poprawy obsługi internacjonalizacji i dostępności.
- **Responsywne skalowanie kart**: Ustawienia rozmiaru kart są stosowane globalnie, zachowując jednocześnie specyficzne układy dla komponentów interfejsu użytkownika, zapewniając spójne wrażenia użytkownika na różnych rozmiarach ekranu.

## [2.4.2] - 2025-08-27

### Analityka i prywatność
- **Integracja z PostHog**: Zastąpiono Firebase Analytics przez PostHog w celu zapewnienia lepszej, skoncentrowanej na prywatności analityki i wglądu w zachowania użytkowników.

### Ulepszenia systemu audio
- **Integracja z kontrolkami mediów**: Muzyka w tle wyświetla teraz metadane utworu w kontrolkach mediów urządzenia (iOS/Android/desktop).
- **Wydajność audio**: Dodano zapasowe formaty audio dla lepszej kompatybilności z przeglądarkami oraz dodatkowe efekty dźwiękowe kart.

## [2.4.1] - 2025-08-20

### Naprawione błędy
- **Projekt kart**: Wybrany projekt kart jest teraz poprawnie zachowywany między sesjami.
- **Lokalizacja**: Dodano brakujące tłumaczenia komunikatów toastowych i naprawiono routing oparty na lokalizacji.

## [2.4.0] - 2025-08-20

### Internacjonalizacja i treść
- **Wsparcie dla języka polskiego**: Dodano język polski (pl) jako nową opcję językową.
- **Zlokalizowane strony treści**: Wdrożono tłumaczenia dla statycznych stron treści.
- **Tłumaczenia metadanych stron**: Dodano wsparcie i18n dla metadanych stron.
- **Tłumaczenia stopek**: Dodano brakujące tłumaczenia dla stopek stron.
- **Struktura treści**: Zaktualizowano strukturę katalogu treści, aby lepiej wspierać tłumaczenia.

### Interfejs użytkownika i doświadczenie
- **Przejścia między stronami**: Usunięto globalne przejścia między stronami i płynne przewijanie, aby zapewnić bardziej natywne odczucia.

## [2.3.3] - 2025-08-16

### Ulepszenia systemu audio

- **Udoskonalenie systemu audio**: Wprowadzono oddzielne sterowanie głośnością i wyłączaniem dla muzyki w tle (BGM) i efektów dźwiękowych (SFX).
- **Optymalizacja zasobów**: Funkcję wyciszania zastąpiono opcją „wyłącz”, aby zapobiec odtwarzaniu ścieżek audio w tle, gdy są wyłączone.
- **Ulepszone wznawianie dźwięku**: Naprawiono problem, w którym muzyka w tle nie wznawiała się po ponownym włączeniu ze stanu wyłączonego.

## [2.3.2] - 2025-07-27

### Nowe funkcje
- **Nowy projekt kart**: Dodano projekt kart „Shou Suisaiga” autorstwa użytkownika Discorda Vulume.

## [2.3.1] - 2025-07-23

### Naprawione błędy
- **Tłumaczenia**: Dodano brakujące tłumaczenia dla typów kart.
- **Interfejs użytkownika**: Poprawiono odstępy w komunikacie modalnym wyników.
- **Interfejs użytkownika**: Zaktualizowano przyciski ekranu startowego, aby zminimalizować ich stłoczenie.
- **Ranking**: Naprawiono przewijanie tabeli na urządzeniach mobilnych.

## [2.3.0] - 2025-07-22

### Nowe funkcje
- **Rankingi graczy**: Dodano nową stronę do wyświetlania rankingów graczy.

### Naprawione błędy
- **Atrybucje**: Poprawiono literówkę w nazwisku współtwórcy na stronie atrybucji.

## [2.2.0] - 2025-07-20

### Nowe funkcje
- **Internacjonalizacja**: Pełne wsparcie lokalizacji w języku angielskim i japońskim z płynnym przełączaniem języków.
- **Ulepszenie Tsuki-fuda**: Karty są teraz wyświetlane w artystycznym układzie zamierzonym przez oryginalnego projektanta.
- **System tłumaczeń**: Kompleksowe pokrycie tłumaczeń dla opcji przeglądania, opisów yaku i komponentów kolekcji.

### Ulepszenia interfejsu użytkownika i doświadczenia
- **Responsywność mobilna**: Ulepszone doświadczenie mobilne dzięki poprawionemu pozycjonowaniu modali, skalowaniu paska stanu i obsłudze przepełnienia ręki.
- **Dopracowanie interfejsu**: Zaktualizowano ikony pełnoekranowe, dopracowano układy modali i poprawiono prezentację komponentów kolekcji.

### Naprawione błędy
- **System awatarów**: Naprawiono problemy z wyborem awatarów i losowym przypisywaniem.
- **Sterowanie grą**: Rozwiązano problemy z widocznością przycisków w stanach końcowych gry.
- **Poprawki układu**: Skorygowano różne problemy z pozycjonowaniem i przepełnieniem na różnych rozmiarach ekranu.

### Wydajność i techniczne
- **Optymalizacja obrazów**: Kontynuacja konwersji do WebP w celu poprawy wydajności ładowania.
- **Jakość kodu**: Zrefaktoryzowano zarządzanie stanem awatarów i zaktualizowano zależności.

## [2.1.1] - 2025-07-19

### Ulepszenia
- **Wydajność**: Zoptymalizowano obrazy kart i tła, konwertując je na WebP i przenosząc zasoby do statycznego zasobnika w celu szybszego ładowania.
- **Responsywny interfejs użytkownika**: Pasek stanu skaluje się teraz bardziej efektywnie na różnych rozmiarach ekranu.
- **Zarządzanie awatarami**: Zrefaktoryzowano zarządzanie stanem awatarów dla lepszej spójności.

### Naprawione błędy
- **Wybór awatara**: Przywrócono pełen zakres opcji awatarów.

### Różne
- **Narzędzia**: Dodano skrypt narzędziowy do przesyłania zasobów.

## [2.1.0] - 2025-07-17

### Ulepszenia interfejsu użytkownika i układu
- **Uproszczony układ**: Główny układ gry został usprawniony, aby zapewnić czystszą i bardziej intuicyjną prezentację.
- **Ulepszone paski przewijania**: Style pasków przewijania zostały zaktualizowane dla lepszej spójności i bardziej nowoczesnego wyglądu.
- **Dostosowane wypełnienie**: Wypełnienie zostało precyzyjnie dostrojone w różnych komponentach, aby poprawić równowagę wizualną.
- **Szerszy modal kolekcji**: Modal do przeglądania kolekcji kart jest teraz szerszy, co ułatwia przeglądanie kart.
- **Kredyty artystów**: Dodano dedykowany komponent do prawidłowego przypisywania artystów projektów kart.

### Ulepszenia rozgrywki
- **Dostęp do listy Yaku**: Gracze mogą teraz otworzyć listę Yaku podczas decyzji o wywołaniu „koi-koi”, aby przejrzeć potencjalne układy.

### Naprawione błędy
- **Przycisk „Pokaż planszę”**: Naprawiono problem, w którym przycisk „Pokaż planszę” w grze nie działał poprawnie.

## [2.0.0] - 2025-07-10

### Ogłoszenia i społeczność
- **System ogłoszeń „Co nowego”** ze śledzeniem wyświetleń/polubień
- **Funkcjonalność polubienia/usunięcia polubienia** dla ogłoszeń z wykorzystaniem pamięci lokalnej

### Doświadczenie audio
- **Adaptacyjna muzyka w tle**, która reaguje na stan rozgrywki
- **Przejścia audio z cross-fade** między muzyką menu a muzyką z rozgrywki

### Projekt wizualny i personalizacja
- **Projekt kart Otwarte Karty** – przyjazny dla początkujących i piękny
- **Lepsza organizacja projektów** ze strukturą Nowe → Odblokowane → Zablokowane
- **Regulowane rozmiary kart** dopasowane do różnych ekranów i preferencji
- **Ulepszony projekt wizualny** z poprawionym tłem i spójnością interfejsu użytkownika
- **Hierarchia wizualna** w projektach kart dla łatwiejszego rozpoznawania

### Ulepszenia rozgrywki
- **Przeglądanie kolekcji** z przyciskiem lupy i obsługą podwójnego kliknięcia
- **Komponent DeckShowcase** z funkcją automatycznego odkrywania
- **Widoczność i prominentność kart** podczas rozgrywki
- **Doświadczenie przeglądania kolekcji** z rozszerzonymi opcjami wyświetlania

### Interfejs i dostępność
- **Układy menu i modali** dla lepszej użyteczności i dostępności
- **Dostępność** na wszystkich typach urządzeń

---
