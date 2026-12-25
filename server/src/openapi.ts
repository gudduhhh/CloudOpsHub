export const openApiDocument = {
  openapi: "3.0.3",
  info: {
    title: "CloudOpsHub API",
    version: "1.0.0",
    description: "Cold-chain shipment, sensor, alert and authentication API.",
  },
  servers: [
    {
      url: "http://localhost:4000/api",
      description: "Local API",
    },
  ],
  tags: [
    { name: "Health" },
    { name: "Authentication" },
    { name: "Shipments" },
    { name: "Sensors" },
    { name: "Alerts" },
  ],
  paths: {
    "/health": {
      get: {
        tags: ["Health"],
        summary: "API and database health",
        responses: {
          "200": { description: "Healthy API" },
          "503": { description: "Unhealthy API" },
        },
      },
    },
    "/auth/login": {
      post: {
        tags: ["Authentication"],
        summary: "Sign in with email and password",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["email", "password"],
                properties: {
                  email: { type: "string", format: "email" },
                  password: { type: "string", format: "password" },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "Login successful" },
          "401": { description: "Invalid credentials" },
        },
      },
    },
    "/shipments": {
      get: {
        tags: ["Shipments"],
        summary: "List active shipments",
        security: [{ bearerAuth: [] }],
        responses: {
          "200": { description: "Shipment list" },
          "401": { description: "Authentication required" },
        },
      },
    },
    "/sensors": {
      get: {
        tags: ["Sensors"],
        summary: "List sensors",
        security: [{ bearerAuth: [] }],
        responses: {
          "200": { description: "Sensor list" },
          "401": { description: "Authentication required" },
        },
      },
    },
    "/alerts": {
      get: {
        tags: ["Alerts"],
        summary: "List alerts",
        security: [{ bearerAuth: [] }],
        responses: {
          "200": { description: "Alert list" },
          "401": { description: "Authentication required" },
        },
      },
    },
  },
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
      },
    },
  },
} as const;
