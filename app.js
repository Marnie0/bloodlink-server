require("dotenv").config();
const express = require("express");
const cookieParser = require("cookie-parser");
const app = express();
const connectDB = require("./config/db.config.js");
const authRoutes = require("./routes/auth/auth.routes");
const donationRoutes = require("./routes/donations/donation.routes");
const requestRoutes = require("./routes/requests/request.routes");
const dashboardRoutes = require("./routes/dashboard/dashboard.routes");
const notificationRoutes = require("./routes/notifications/notification.routes");
const hospitalRoutes = require("./routes/hospitals/hospital.routes");
const errorHandler = require("./middleware/error.middleware");

// The frontend calls this API through a proxy (Vercel rewrite) instead of calling it directly with CORS.
// Reason: the login cookie would be a third-party cookie on a different domain, and Safari (iPhone and Mac)
// blocks third-party cookies, so login would fail there. Through the proxy, the cookie is first-party.
// Because every request reaches us through a proxy, we trust it to pass the user's real IP
// (X-Forwarded-For). The login rate limit needs that IP, otherwise all users would share one limit.
app.set("trust proxy", 1);

app.use(express.json());

app.use(cookieParser());

app.get("/", (req, res) => {
  res.status(200).json({
    status: 200,
    message: "API RUN SUCCESSFULLY",
    data: null,
  });
});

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

app.use("/api/auth", authRoutes);
app.use("/api/donations", donationRoutes);
app.use("/api/requests", requestRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/hospitals", hospitalRoutes);

app.use((req, res) => {
  res.status(404).json({
    status: 404,
    message: "ROUTE NOT FOUND !",
    data: null,
  });
});

app.use(errorHandler);

module.exports = app;
