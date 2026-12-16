CREATE TABLE customers (
 id SERIAL PRIMARY KEY, first_name VARCHAR(100) NOT NULL, last_name VARCHAR(100) NOT NULL,
 email VARCHAR(255) NOT NULL UNIQUE, phone VARCHAR(30), created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, deleted_at TIMESTAMP(3),
 CHECK (length(trim(first_name)) > 0 AND length(trim(last_name)) > 0)
);
CREATE TABLE membership_types (
 id SERIAL PRIMARY KEY, name VARCHAR(100) NOT NULL UNIQUE, duration_days INTEGER NOT NULL CHECK (duration_days > 0),
 price DECIMAL(10,2) NOT NULL CHECK (price > 0)
);
CREATE TABLE memberships (
 id SERIAL PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 membership_type_id INTEGER NOT NULL REFERENCES membership_types(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 start_date DATE NOT NULL, end_date DATE NOT NULL, status VARCHAR(20) NOT NULL DEFAULT 'active',
 version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
 CHECK (end_date >= start_date), CHECK (status IN ('active','frozen','cancelled','expired'))
);
CREATE TABLE instructors (
 id SERIAL PRIMARY KEY, first_name VARCHAR(100) NOT NULL, last_name VARCHAR(100) NOT NULL, specialty VARCHAR(120) NOT NULL
);
CREATE TABLE rooms (
 id SERIAL PRIMARY KEY, name VARCHAR(100) NOT NULL UNIQUE, capacity INTEGER NOT NULL CHECK (capacity > 0)
);
CREATE TABLE equipment (
 id SERIAL PRIMARY KEY, name VARCHAR(100) NOT NULL UNIQUE
);
CREATE TABLE room_equipment (
 room_id INTEGER NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 equipment_id INTEGER NOT NULL REFERENCES equipment(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 quantity INTEGER NOT NULL CHECK (quantity > 0), PRIMARY KEY (room_id,equipment_id)
);
CREATE TABLE classes (
 id SERIAL PRIMARY KEY, instructor_id INTEGER NOT NULL REFERENCES instructors(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 room_id INTEGER NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 name VARCHAR(120) NOT NULL, capacity INTEGER NOT NULL CHECK (capacity > 0),
 starts_at TIMESTAMP(3) NOT NULL, duration_mins INTEGER NOT NULL CHECK (duration_mins > 0)
);
CREATE TABLE enrollments (
 id SERIAL PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 status VARCHAR(20) NOT NULL DEFAULT 'booked' CHECK (status IN ('booked','cancelled','attended')),
 booked_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(customer_id,class_id)
);
CREATE TABLE payments (
 id SERIAL PRIMARY KEY, membership_id INTEGER NOT NULL REFERENCES memberships(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 amount DECIMAL(10,2) NOT NULL CHECK (amount > 0), method VARCHAR(20) NOT NULL CHECK (method IN ('card','cash','bank_transfer')),
 status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','completed','failed','refunded')),
 paid_at TIMESTAMP(3), CHECK (status NOT IN ('completed','refunded') OR paid_at IS NOT NULL)
);
CREATE INDEX customers_last_name_first_name_idx ON customers(last_name,first_name);
CREATE INDEX memberships_customer_id_status_idx ON memberships(customer_id,status);
CREATE INDEX classes_starts_at_idx ON classes(starts_at);
CREATE INDEX classes_room_id_starts_at_idx ON classes(room_id,starts_at);
CREATE INDEX enrollments_class_id_status_idx ON enrollments(class_id,status);
CREATE INDEX payments_paid_at_idx ON payments(paid_at);
