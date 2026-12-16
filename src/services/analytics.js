import { db } from '../database.js';
import { z } from 'zod';

export function revenue(query={}) {
  const minimum=z.coerce.number().finite().min(0).default(0).parse(query.minimum);
  return db.$queryRaw`SELECT TO_CHAR(DATE_TRUNC('month', p.paid_at), 'YYYY-MM') AS month,
 mt.name AS membership_type, COUNT(DISTINCT m.id)::int AS memberships,
 SUM(p.amount) AS revenue
FROM payments p JOIN memberships m ON m.id=p.membership_id
JOIN membership_types mt ON mt.id=m.membership_type_id
WHERE p.status='completed'
GROUP BY DATE_TRUNC('month',p.paid_at),mt.name
HAVING SUM(p.amount)>=${minimum}
ORDER BY month DESC,revenue DESC,mt.name`;
}

export function popularClasses(query={}) {
  const top=z.coerce.number().int().min(1).max(100).default(3).parse(query.top);
  return db.$queryRaw`WITH totals AS (
 SELECT i.id AS instructor_id, CONCAT(i.first_name,' ',i.last_name) AS instructor,
 c.name AS class_name, COUNT(e.id)::int AS bookings
 FROM instructors i JOIN classes c ON c.instructor_id=i.id
 LEFT JOIN enrollments e ON e.class_id=c.id AND e.status IN ('booked','attended')
 GROUP BY i.id,i.first_name,i.last_name,c.name
), ranked AS (
 SELECT *, ROW_NUMBER() OVER(PARTITION BY instructor_id ORDER BY bookings DESC,class_name)::int AS rank
 FROM totals
)
SELECT * FROM ranked WHERE rank<=${top} ORDER BY instructor_id,rank`;
}

export function customerSpending(query={}) {
  const minimum=z.coerce.number().finite().min(0).default(0).parse(query.minimum);
  return db.$queryRaw`WITH totals AS (
 SELECT c.id, CONCAT(c.first_name,' ',c.last_name) AS customer,
 COUNT(DISTINCT m.id)::int AS memberships, SUM(p.amount) AS spent
 FROM customers c JOIN memberships m ON m.customer_id=c.id
 JOIN payments p ON p.membership_id=m.id AND p.status='completed'
 WHERE c.deleted_at IS NULL GROUP BY c.id,c.first_name,c.last_name
)
SELECT *, CASE WHEN spent>=10000 THEN 'VIP' WHEN spent>=3000 THEN 'Regular' ELSE 'Basic' END AS segment
FROM totals WHERE spent>=${minimum} ORDER BY spent DESC,id`;
}
