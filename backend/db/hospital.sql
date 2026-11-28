

BEGIN;


CREATE TABLE hospitals (
  id SERIAL PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  address TEXT,
  city VARCHAR(100) NOT NULL,
  phone VARCHAR(30),
  latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE (name, city)
);
CREATE INDEX idx_hospitals_city ON hospitals(city);



CREATE TABLE doctor_hospitals (
  doctor_id INTEGER NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
  hospital_id INTEGER NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
  PRIMARY KEY (doctor_id, hospital_id)
);
CREATE INDEX idx_doctor_hospitals_hospital ON doctor_hospitals(hospital_id);


ALTER TABLE doctor_availability
  ADD COLUMN hospital_id INTEGER REFERENCES hospitals(id) ON DELETE CASCADE;
CREATE INDEX idx_availability_hospital ON doctor_availability(hospital_id);



ALTER TABLE appointments
  ADD COLUMN hospital_id INTEGER REFERENCES hospitals(id);
CREATE INDEX idx_appointments_hospital ON appointments(hospital_id);

COMMIT;
