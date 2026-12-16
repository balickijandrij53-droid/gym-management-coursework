# Gym Management System

Курсова робота з баз даних. REST API для управління спортивним залом: клієнти, абонементи, оплати та групові тренування.

Автор: Олійник Андрій Михайлович. Індивідуальна робота.

## Технології

Node.js 22, Express 4, PostgreSQL 16, Prisma 6, Jest 29, Docker Compose.

## Запуск

Потрібні Git та Docker Desktop.

```bash
git clone -b coursework-initial-setup https://github.com/balickijandrij53-droid/gym-management-coursework.git
cd gym-management-coursework
docker compose up -d --build
docker compose exec app npm run db:seed
```

API: http://localhost:3000/health. Міграції основної БД застосовуються при старті контейнера. Демонстраційні дані додаються окремою командою.

Налаштування середовища наведені в .env.example. Основна БД доступна на порту 5434, тестова на 5435. Дані основної БД зберігаються у Docker volume. Паролі за замовчуванням призначені лише для локальної розробки.

## Тести

```bash
docker compose exec app npm run db:test:migrate
docker compose exec app npm test
docker compose exec app npm run test:integration
docker compose exec app npm run test:integration -- gym.test.js
```

Тести очищають лише окрему тестову БД перед кожним сценарієм. Фактичне покриття визначається звітом Jest.

## API

| Метод | Шлях | Призначення |
|---|---|---|
| GET | /health | Стан API |
| POST | /customers | Клієнт, абонемент і оплата |
| PATCH | /memberships/:id | Зміна статусу з контролем версії |
| POST | /classes/:id/enrollments | Запис на заняття |
| DELETE | /customers/:id | М'яке видалення |
| DELETE | /enrollments/:id | Видалення скасованого запису |
| GET | /customers?limit=10&offset=0 | Список клієнтів |
| GET | /classes | Розклад |
| GET | /analytics/revenue?minimum=1000 | Виручка |
| GET | /analytics/popular-classes?top=3 | Рейтинг |
| GET | /analytics/customer-spending | Сегментація |

Приклад POST /customers (Content-Type: application/json):

```json
{"firstName":"Іван","lastName":"Петренко","email":"ivan@example.com","membershipTypeId":1,"method":"card"}
```

Ідентифікатор типу має існувати в БД. Приклад PATCH /memberships/1:

```json
{"status":"frozen","version":1}
```

Успішна реєстрація повертає 201 і клієнта з абонементом та оплатою. Помилки валідації повертають 400, відсутні сутності 404, конфлікти 409.

## Структура

- src/services: бізнес-логіка та аналітика.
- src/app.js: HTTP API.
- prisma: моделі, SQL-міграції, демонстраційні дані.
- tests/integration: інтеграційні тести.
- scripts: підготовка тестової БД.
- docs: [схема](docs/schema.md), [запити](docs/queries.md).

## Стан перевірки

Код і конфігурація підготовлені. Фактичний запуск Docker та звіт покриття ще потрібно підтвердити.
