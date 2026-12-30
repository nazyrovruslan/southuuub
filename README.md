# South HUB 2027 — Парадоксы C-level в IT

23–27 июня 2027, парк-отель «Конаково Ривер Клаб».

Откройте `index.html` или разместите каталог на статическом хостинге с HTTPS. Сборка не требуется.
[Макет фона](https://www.figma.com/design/o6qy8BHvleSEL7xH0enSdE/South-Hub-App?node-id=14593-2571).

## Анимация

Первый экран остаётся на месте на протяжении 75% высоты окна. При прокрутке граница вытягивания движется с 0% до 75,68% высоты фото. Обратная прокрутка возвращает исходный кадр. При включённом сокращении движения закрепление и анимация отключены.

- `js/pixel-stretch.js` содержит исходный шейдер Figma и его функции WebGPU.
- `js/river.js` кадрирует фото, передаёт параметры шейдеру и рисует запасной вариант в Canvas 2D при отсутствии WebGPU или потере устройства.
- `js/warmth.js` рисует тёплый след при прокрутке и движении указателя. Верхний кадр остаётся чистым.
- `js/main.js` управляет меню, роликом, буквами и виджетом билетов.

Перед публикацией укажите абсолютный URL фото в метатегах соцсетей. По умолчанию бронирование ведёт на главную ЛК, как в макете.

## Ссылки и билеты без правки разметки (например, из Django)

Перед `</body>` можно вставить настройки, и скрипт сам заменит ссылки с таким `data-link`:

```html
<script id="site-config" type="application/json">
  {"ticketLink": "https://lk.southhub.ru/…", "loginLink": "https://lk.southhub.ru/accounts/login/"}
</script>
```

В Django это `{{ frontend_config|json_script:"site-config" }}`.

Ключи: `ticketLink`, `snowLink`, `loginLink`, `askLink`, `telegramInviteLink`, `telegramChannelLink`, `contactUsLink`,
`youtubeLink`, `linkedinLink`, `medianLink`, `siteLink`, `confidentialLink`, `cookiesLink`, `pdLink`.

Если добавить `"ticketsApiUrl"` (и при желании `"ticketsEventId"`, по умолчанию `sh2027`), появится блок
«Билеты» с тарифами из API: `GET <ticketsApiUrl>?event=<ticketsEventId>` →

```json
{ "tickets": [{ "id": "standard", "title": "Стандарт", "price": 150000, "currency": "RUB",
                "description": "…", "url": "https://lk.southhub.ru/…", "available": true }] }
```

Без `ticketsApiUrl` блок скрыт и никаких запросов нет.
