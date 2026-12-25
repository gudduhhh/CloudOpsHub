const API = process.env.API_URL || "http://localhost:4000/api";
const email = process.env.TEST_EMAIL || "gudduhh.yadav@gmail.com";
const password = process.env.TEST_PASSWORD || "Guddu@12345";

async function request(path: string, options: RequestInit = {}): Promise<any> {
  const response = await fetch(`${API}${path}`, options);
  const data: any = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(`${path} failed: ${response.status} ${JSON.stringify(data)}`);
  }

  return data;
}

const health = await request("/health");

if (health.status !== "healthy" || health.database !== "connected") {
  throw new Error("Health check failed");
}

const login = await request("/auth/login", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email, password }),
});

if (!login.token) throw new Error("Login token missing");

const headers = {
  Authorization: `Bearer ${login.token}`,
};

const shipments = await request("/shipments", { headers });

if (!Array.isArray(shipments.shipments)) {
  throw new Error("Shipments response is invalid");
}

const alerts = await request("/alerts", { headers });

if (!Array.isArray(alerts.alerts)) {
  throw new Error("Alerts response is invalid");
}

const sensors = await request("/sensors", { headers });

if (!Array.isArray(sensors.sensors)) {
  throw new Error("Sensors response is invalid");
}

const trackCode = shipments.shipments[0]?.tracking_code || "CCG-48207";

const publicTracking = await request("/public/shipments/track", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ trackingCode: trackCode }),
});

if (!publicTracking.shipment) {
  throw new Error("Public tracking response is invalid");
}

console.log("API smoke tests passed.");
console.log(`Shipments: ${shipments.shipments.length}`);
console.log(`Alerts: ${alerts.alerts.length}`);
console.log(`Sensors: ${sensors.sensors.length}`);
console.log(`Tracked: ${publicTracking.shipment.trackingCode}`);
