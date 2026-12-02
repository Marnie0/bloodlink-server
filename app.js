const express = require("express");
const cookieParser = require("cookie-parser");
const app = express();
const connectDB = require("./config/db.config.js");
const authRoutes = require("./routes/auth/auth.routes");
const donationRoutes = require("./routes/donations/donation.routes");
const requestRoutes = require("./routes/requests/request.routes");
const dashboardRoutes = require("./routes/dashboard/dashboard.routes");
require("dotenv").config();

app.use(express.json());

app.use(cookieParser());

app.use(async (req, res, next) => {
  await connectDB();
  next();
});

app.get("/", (req, res) => {
  res.status(200).json({
    status: 200,
    message: "API RUN SUCCESSFULLY",
    data: null,
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/donations", donationRoutes);
app.use("/api/requests", requestRoutes);
app.use("/api/dashboard", dashboardRoutes);

app.use((req, res) => {
  res.status(404).json({
    status: 404,
    message: "ROUTE NOT FOUND !",
    data: null,
  });
});

app.use((err, req, res, next) => {
  const status = err.status || 500;
  if (status === 500) console.error(err);
  res.status(status).json({
    status,
    message: status === 500 ? "INTERNAL SERVER ERROR" : err.message,
    data: null,
  });
});

module.exports = app;
