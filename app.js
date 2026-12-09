require("dotenv").config();

const express = require("express");
const cookieParser = require("cookie-parser");
const app = express();

const connectDB = require("./config/db.config.js");

// Routes
const authRoutes = require("./routes/auth/auth.routes.js");
const donationRoutes = require("./routes/donations/donation.routes.js");
const requestRoutes = require("./routes/requests/request.routes.js");
const dashboardRoutes = require("./routes/dashboard/dashboard.route.js");
const notificationRoutes = require("./routes/notifications/notification.routes.js");
const hospitalRoutes = require("./routes/hospitals/hospital.routes.js");
const hospitalPortalRoutes = require("./routes/hospital_portal/hospital_portal.routes.js");
const statsRoutes = require("./routes/stats/stats.routes");
const donorRoutes = require("./routes/donor/donor.routes.js");

const errorHandler = require("./middleware/error.middleware.js");

app.set("trust proxy", 1);

app.use(express.json());

app.use(cookieParser());

app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch {
    const error = new Error("Database unavailable");
    error.status = 503;
    next(error);
  }
});

app.get("/", (req, res) => {
  res.status(200).json({
    status: 200,
    message: "API RUN SUCCESSFULLY",
    data: null,
  });
});

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/donations", donationRoutes);
app.use("/api/requests", requestRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/hospitals", hospitalRoutes);
app.use("/api/hospital", hospitalPortalRoutes);
app.use("/api/stats", statsRoutes);
app.use("/api/donor", donorRoutes);
// Not Found
app.use((req, res) => {
  res.status(404).json({
    status: 404,
    message: "ROUTE NOT FOUND !",
    data: null,
  });
});

app.use(errorHandler);

module.exports = app;
