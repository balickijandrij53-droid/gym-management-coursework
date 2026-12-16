# Аналітичні SQL-запити

Запити виконуються через параметризований Prisma `$queryRaw`. Приклади нижче ілюстративні, не результати фактичного запуску.

## 1. revenue

Дохід за місяцями та типами абонементів. Три таблиці, групування, мінімальний поріг виручки.

```sql
SELECT TO_CHAR(DATE_TRUNC('month', p.paid_at), 'YYYY-MM') AS month,
 mt.name AS membership_type, COUNT(DISTINCT m.id)::int AS memberships,
 SUM(p.amount) AS revenue
FROM payments p JOIN memberships m ON m.id=p.membership_id
JOIN membership_types mt ON mt.id=m.membership_type_id
WHERE p.status='completed'
GROUP BY DATE_TRUNC('month',p.paid_at),mt.name
HAVING SUM(p.amount)>=:minimum
ORDER BY month DESC,revenue DESC,mt.name;
```

Приклад формату результату:

```text
month | membership_type | memberships | revenue
2026-12 | Місячний | 2 | 2400.00
```

## 2. popularClasses

Рейтинг видів тренувань у кожного тренера за кількістю активних записів. CTE та ROW_NUMBER.

```sql
WITH totals AS (
 SELECT i.id AS instructor_id, CONCAT(i.first_name,' ',i.last_name) AS instructor,
 c.name AS class_name, COUNT(e.id)::int AS bookings
 FROM instructors i JOIN classes c ON c.instructor_id=i.id
 LEFT JOIN enrollments e ON e.class_id=c.id AND e.status IN ('booked','attended')
 GROUP BY i.id,i.first_name,i.last_name,c.name
), ranked AS (
 SELECT *, ROW_NUMBER() OVER(PARTITION BY instructor_id ORDER BY bookings DESC,class_name)::int AS rank
 FROM totals
)
SELECT * FROM ranked WHERE rank<=:top ORDER BY instructor_id,rank;
```

Приклад формату результату:

```text
instructor_id | instructor | class_name | bookings | rank
1 | Марія Іваненко | Йога | 3 | 1
```

## 3. customerSpending

Сегментація активних клієнтів за фактичними завершеними оплатами. CTE, JOIN, CASE.

```sql
WITH totals AS (
 SELECT c.id, CONCAT(c.first_name,' ',c.last_name) AS customer,
 COUNT(DISTINCT m.id)::int AS memberships, SUM(p.amount) AS spent
 FROM customers c JOIN memberships m ON m.customer_id=c.id
 JOIN payments p ON p.membership_id=m.id AND p.status='completed'
 WHERE c.deleted_at IS NULL GROUP BY c.id,c.first_name,c.last_name
)
SELECT *, CASE WHEN spent>=10000 THEN 'VIP' WHEN spent>=3000 THEN 'Regular' ELSE 'Basic' END AS segment
FROM totals WHERE spent>=:minimum ORDER BY spent DESC,id;
```

Приклад формату результату:

```text
id | customer | memberships | spent | segment
1 | Ірина Бондар | 1 | 10000.00 | VIP
```
