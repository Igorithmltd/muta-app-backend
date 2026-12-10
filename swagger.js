// swagger.js or part of app.js
const swaggerJsDoc = require("swagger-jsdoc");
const swaggerUi = require("swagger-ui-express");
// const { SavingSchema } = require("./models/saving.model");

// Swagger definition
const swaggerOptions = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "Muta App API",
      version: "1.0.0",
      description: "API documentation for your Muta App",
    },
    servers: [
      {
        url: "https://muta-app-backend.onrender.com/api",
      },
    ],
    components: {
      // Referenced by older route docs; kept loose so Swagger UI resolves them.
      schemas: {
        User: {
          type: "object",
          properties: {
            _id: { type: "string" },
            firstName: { type: "string" },
            lastName: { type: "string" },
            email: { type: "string" },
            userType: { type: "string", enum: ["user", "coach", "admin"] },
            isVerifiedCoach: { type: "boolean" },
            specialty: { type: "array", items: { type: "string" } },
          },
        },
        Plan: {
          type: "object",
          properties: { _id: { type: "string" }, title: { type: "string" }, categories: { type: "array", items: { type: "object" } } },
        },
        Product: {
          type: "object",
          properties: {
            _id: { type: "string" },
            title: { type: "string" },
            price: { type: "number" },
            images: { type: "array", items: { type: "object" } },
          },
        },
        Message: {
          type: "object",
          properties: {
            _id: { type: "string" },
            roomId: { type: "string" },
            senderId: { type: "string" },
            message: { type: "string" },
            isFlagged: { type: "boolean" },
            createdAt: { type: "string", format: "date-time" },
          },
        },
      },
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
        },
      },
    },
    security: [
      {
        bearerAuth: [],
      },
    ],
  },
  apis: ["./routes/*.js"],
};


const swaggerSpec = swaggerJsDoc(swaggerOptions);

const setupSwagger = (app) => {
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
};

module.exports = setupSwagger;
