INSERT INTO sensor_readings (sensor_id, shipment_id, temperature, humidity, recorded_at)
SELECT se.id, s.id, 5.2, 58, NOW() - INTERVAL '22 hours'
FROM sensors se JOIN shipments s ON s.id = se.shipment_id
WHERE se.sensor_code = 'SN-88291';

INSERT INTO sensor_readings (sensor_id, shipment_id, temperature, humidity, recorded_at)
SELECT se.id, s.id, 6.1, 57, NOW() - INTERVAL '18 hours'
FROM sensors se JOIN shipments s ON s.id = se.shipment_id
WHERE se.sensor_code = 'SN-88291';

INSERT INTO sensor_readings (sensor_id, shipment_id, temperature, humidity, recorded_at)
SELECT se.id, s.id, 7.2, 59, NOW() - INTERVAL '12 hours'
FROM sensors se JOIN shipments s ON s.id = se.shipment_id
WHERE se.sensor_code = 'SN-88291';

INSERT INTO sensor_readings (sensor_id, shipment_id, temperature, humidity, recorded_at)
SELECT se.id, s.id, 10.4, 58, NOW() - INTERVAL '2 hours'
FROM sensors se JOIN shipments s ON s.id = se.shipment_id
WHERE se.sensor_code = 'SN-88291';

INSERT INTO sensor_readings (sensor_id, shipment_id, temperature, humidity, recorded_at)
SELECT se.id, s.id, 5.8, 61, NOW() - INTERVAL '1 hour'
FROM sensors se JOIN shipments s ON s.id = se.shipment_id
WHERE se.sensor_code = 'SN-77124';

INSERT INTO sensor_readings (sensor_id, shipment_id, temperature, humidity, recorded_at)
SELECT se.id, s.id, 5.5, 60, NOW() - INTERVAL '30 minutes'
FROM sensors se JOIN shipments s ON s.id = se.shipment_id
WHERE se.sensor_code = 'SN-77124';

INSERT INTO sensor_readings (sensor_id, shipment_id, temperature, humidity, recorded_at)
SELECT se.id, s.id, -18.5, 48, NOW() - INTERVAL '1 hour'
FROM sensors se JOIN shipments s ON s.id = se.shipment_id
WHERE se.sensor_code = 'SN-66320';

INSERT INTO sensor_readings (sensor_id, shipment_id, temperature, humidity, recorded_at)
SELECT se.id, s.id, -18.2, 48, NOW() - INTERVAL '10 minutes'
FROM sensors se JOIN shipments s ON s.id = se.shipment_id
WHERE se.sensor_code = 'SN-66320';
