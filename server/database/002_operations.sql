CREATE TABLE IF NOT EXISTS sensors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sensor_code VARCHAR(40) UNIQUE NOT NULL,
  shipment_id UUID REFERENCES shipments(id) ON DELETE SET NULL,
  temperature NUMERIC(5,2),
  humidity NUMERIC(5,2),
  battery_percentage INTEGER NOT NULL DEFAULT 100,
  signal_strength VARCHAR(20) NOT NULL DEFAULT 'strong'
    CHECK (signal_strength IN ('strong', 'good', 'weak', 'offline')),
  status VARCHAR(20) NOT NULL DEFAULT 'online'
    CHECK (status IN ('online', 'offline', 'low_battery', 'calibration_due')),
  last_reading_at TIMESTAMPTZ,
  calibration_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sensor_readings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sensor_id UUID NOT NULL REFERENCES sensors(id) ON DELETE CASCADE,
  shipment_id UUID REFERENCES shipments(id) ON DELETE CASCADE,
  temperature NUMERIC(5,2) NOT NULL,
  humidity NUMERIC(5,2),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id UUID REFERENCES shipments(id) ON DELETE CASCADE,
  sensor_id UUID REFERENCES sensors(id) ON DELETE SET NULL,
  type VARCHAR(40) NOT NULL,
  severity VARCHAR(20) NOT NULL
    CHECK (severity IN ('critical', 'warning')),
  message TEXT NOT NULL,
  current_value NUMERIC(8,2),
  allowed_value VARCHAR(60),
  status VARCHAR(20) NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'acknowledged', 'resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  acknowledged_at TIMESTAMPTZ,
  resolved_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_sensors_status ON sensors(status);
CREATE INDEX IF NOT EXISTS idx_sensor_readings_shipment ON sensor_readings(shipment_id);
CREATE INDEX IF NOT EXISTS idx_alerts_status ON alerts(status);
CREATE INDEX IF NOT EXISTS idx_alerts_shipment ON alerts(shipment_id);

INSERT INTO hubs (name, city, address, status)
SELECT 'Bengaluru Hub', 'Bengaluru', 'Bengaluru, Karnataka', 'active'
WHERE NOT EXISTS (
  SELECT 1 FROM hubs WHERE name = 'Bengaluru Hub'
);

INSERT INTO shipments (
  tracking_code, product_name, product_category, source, destination,
  status, min_temperature, max_temperature, current_temperature, humidity, eta
)
SELECT
  'CCG-48207', 'Insulin glargine', 'Medicine', 'Hyderabad', 'Bengaluru',
  'at_risk', 2, 8, 10.4, 58, NOW() + INTERVAL '5 hours'
WHERE NOT EXISTS (
  SELECT 1 FROM shipments WHERE tracking_code = 'CCG-48207'
);

INSERT INTO shipments (
  tracking_code, product_name, product_category, source, destination,
  status, min_temperature, max_temperature, current_temperature, humidity, eta
)
SELECT
  'CCG-48192', 'Vaccines', 'Medicine', 'Pune', 'Ludhiana',
  'in_transit', 2, 8, 5.8, 61, NOW() + INTERVAL '12 hours'
WHERE NOT EXISTS (
  SELECT 1 FROM shipments WHERE tracking_code = 'CCG-48192'
);

INSERT INTO shipments (
  tracking_code, product_name, product_category, source, destination,
  status, min_temperature, max_temperature, current_temperature, humidity, eta
)
SELECT
  'CCG-48176', 'Frozen plasma', 'Medical supply', 'Delhi', 'Jaipur',
  'in_transit', -25, -15, -18.2, 48, NOW() + INTERVAL '7 hours'
WHERE NOT EXISTS (
  SELECT 1 FROM shipments WHERE tracking_code = 'CCG-48176'
);

INSERT INTO sensors (
  sensor_code, shipment_id, temperature, humidity, battery_percentage,
  signal_strength, status, last_reading_at, calibration_date
)
SELECT
  'SN-88291', id, 10.4, 58, 82, 'strong', 'online', NOW(), CURRENT_DATE + 60
FROM shipments
WHERE tracking_code = 'CCG-48207'
AND NOT EXISTS (SELECT 1 FROM sensors WHERE sensor_code = 'SN-88291');

INSERT INTO sensors (
  sensor_code, shipment_id, temperature, humidity, battery_percentage,
  signal_strength, status, last_reading_at, calibration_date
)
SELECT
  'SN-77124', id, 5.8, 61, 22, 'good', 'low_battery', NOW(), CURRENT_DATE + 45
FROM shipments
WHERE tracking_code = 'CCG-48192'
AND NOT EXISTS (SELECT 1 FROM sensors WHERE sensor_code = 'SN-77124');

INSERT INTO sensors (
  sensor_code, shipment_id, temperature, humidity, battery_percentage,
  signal_strength, status, last_reading_at, calibration_date
)
SELECT
  'SN-66320', id, -18.2, 48, 76, 'strong', 'online', NOW(), CURRENT_DATE + 70
FROM shipments
WHERE tracking_code = 'CCG-48176'
AND NOT EXISTS (SELECT 1 FROM sensors WHERE sensor_code = 'SN-66320');

INSERT INTO alerts (
  shipment_id, sensor_id, type, severity, message,
  current_value, allowed_value, status
)
SELECT
  s.id, se.id, 'temperature_exceeded', 'critical',
  'Temperature above safe range', 10.4, '2–8°C', 'open'
FROM shipments s
JOIN sensors se ON se.shipment_id = s.id
WHERE s.tracking_code = 'CCG-48207'
AND NOT EXISTS (
  SELECT 1 FROM alerts a
  WHERE a.shipment_id = s.id AND a.type = 'temperature_exceeded'
);

INSERT INTO alerts (
  shipment_id, sensor_id, type, severity, message,
  current_value, allowed_value, status
)
SELECT
  s.id, se.id, 'battery_low', 'warning',
  'Sensor battery low', 22, 'Above 25%', 'open'
FROM shipments s
JOIN sensors se ON se.shipment_id = s.id
WHERE s.tracking_code = 'CCG-48192'
AND NOT EXISTS (
  SELECT 1 FROM alerts a
  WHERE a.shipment_id = s.id AND a.type = 'battery_low'
);
