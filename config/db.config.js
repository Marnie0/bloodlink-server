const mongoose = require("mongoose");
let alreadyConnected = null;

const connectDB = async () => {
  try {
    const MONOG_URL = process.env.MONGO_URI;
    if (!MONOG_URL) {
      throw new Error("ERROR IN DataBase LINK CONNECTION");
    }
    if (mongoose.connection.readyState == 1) {
      return mongoose.connection;
    }
    if (alreadyConnected) {
      return alreadyConnected;
    }
    alreadyConnected = mongoose
      .connect(MONOG_URL, {
        maxPoolSize: 5,
        serverSelectionTimeoutMS: 10000,
      })
      .then(() => {
        console.log("DATABASE CONNECTED");
        return mongoose.connection;
      })
      .catch((error) => {
        console.log("CONNECTION ERROR IS:", error.message);
        alreadyConnected = null;
        throw error;
      });
    return await alreadyConnected;
  } catch (e) {
    console.log("DB connection failed:", e.message);
  }
};

module.exports = connectDB;
