INSERT INTO sensors (
  sensor_code,
  shipment_id,
  battery_percentage,
  signal_strength,
  status,
  calibration_date
)
SELECT
  'SN-44807',
  NULL,
  95,
  'strong',
  'online',
  CURRENT_DATE + 90
WHERE NOT EXISTS (
  SELECT 1 FROM sensors WHERE sensor_code = 'SN-44807'
);
