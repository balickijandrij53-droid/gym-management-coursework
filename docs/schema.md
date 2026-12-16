# Схема бази даних

PostgreSQL 16. Десять таблиць.

```mermaid
erDiagram
  customers ||--o{ memberships : buys
  membership_types ||--o{ memberships : defines
  memberships ||--o{ payments : receives
  customers ||--o{ enrollments : books
  classes ||--o{ enrollments : contains
  instructors ||--o{ classes : teaches
  rooms ||--o{ classes : hosts
  rooms ||--o{ room_equipment : contains
  equipment ||--o{ room_equipment : assigned
```

## Колонки та обмеження

Усі поля NOT NULL, якщо не зазначено NULL. id кожної основної таблиці має тип SERIAL та є PK. FK використовують ON DELETE RESTRICT і ON UPDATE CASCADE.

| Таблиця | Колонки, крім id | Обмеження |
|---|---|---|
| customers | first_name VARCHAR(100), last_name VARCHAR(100), email VARCHAR(255), phone VARCHAR(30) NULL, created_at TIMESTAMP(3), deleted_at TIMESTAMP(3) NULL | UNIQUE email; непорожні імена |
| membership_types | name VARCHAR(100), duration_days INTEGER, price DECIMAL(10,2) | UNIQUE name; тривалість і ціна > 0 |
| memberships | customer_id INTEGER, membership_type_id INTEGER, start_date DATE, end_date DATE, status VARCHAR(20), version INTEGER | FK customers, membership_types; end_date >= start_date; version > 0; active/frozen/cancelled/expired |
| instructors | first_name VARCHAR(100), last_name VARCHAR(100), specialty VARCHAR(120) | PK |
| rooms | name VARCHAR(100), capacity INTEGER | UNIQUE name; capacity > 0 |
| equipment | name VARCHAR(100) | UNIQUE name |
| room_equipment | room_id INTEGER, equipment_id INTEGER, quantity INTEGER | Складений PK (room_id, equipment_id); FK rooms, equipment; quantity > 0 |
| classes | instructor_id INTEGER, room_id INTEGER, name VARCHAR(120), capacity INTEGER, starts_at TIMESTAMP(3), duration_mins INTEGER | FK instructors, rooms; capacity і duration_mins > 0 |
| enrollments | customer_id INTEGER, class_id INTEGER, status VARCHAR(20), booked_at TIMESTAMP(3) | FK customers, classes; UNIQUE(customer_id,class_id); booked/cancelled/attended |
| payments | membership_id INTEGER, amount DECIMAL(10,2), method VARCHAR(20), status VARCHAR(20), paid_at TIMESTAMP(3) NULL | FK memberships; amount > 0; card/cash/bank_transfer; pending/completed/failed/refunded; дата обов'язкова для completed/refunded |

created_at та booked_at мають DEFAULT CURRENT_TIMESTAMP. Початкові статуси: active, booked, pending відповідно; version = 1.

## Індекси

| Колонки | Призначення |
|---|---|
| customers(last_name, first_name) | Сортування клієнтів |
| memberships(customer_id, status) | Пошук абонементів |
| classes(starts_at) | Розклад |
| classes(room_id, starts_at) | Розклад за залом |
| enrollments(class_id, status) | Підрахунок зайнятих місць |
| payments(paid_at) | Фільтрація оплат за датою |

PK та UNIQUE також створюють власні індекси. Додаткові індекси прискорюють читання ціною витрат на запис. Фактичний вибір плану залежить від обсягу даних.

## Нормалізація та рішення

1НФ: атомарні значення, обладнання і записи на заняття винесені в окремі рядки.
2НФ: кількість обладнання залежить від обох частин складеного ключа room_equipment.
3НФ: тип абонемента, тренер і зал зберігаються окремо. Оплата посилається на абонемент, а не дублює клієнта. Сума оплати є історичним фактом, а не поточною ціною тарифу.

Місткість заняття задається окремо від фізичної місткості залу. Контроль їх відповідності при створенні занять не реалізовано, оскільки API створення занять не входить до поточного обсягу.

## Цілісність та конкурентність

Реєстрація створює клієнта, абонемент і оплату в одній транзакції. Зміна статусу перевіряє version та збільшує її. Запис на заняття блокує рядки клієнта і заняття через FOR UPDATE. М'яке видалення клієнта скасовує активні абонементи та записи, але зберігає фінансову історію. Жорстке видалення дозволено для скасованих записів.
