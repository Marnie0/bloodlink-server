const express = require("express");
const app = express();
const connectDB = require("./config/db.config.js");
const authRoutes = require("./routes/auth/auth.routes");
const donationRoutes = require("./routes/donations/donation.routes");
const requestRoutes = require("./routes/requests/request.routes");
const dashboardRoutes = require("./routes/dashboard/dashboard.routes");
require("dotenv").config();

app.use(express.json());

connectDB();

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

module.exports = app;
