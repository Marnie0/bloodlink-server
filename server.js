require("dotenv").config();
const app = require("./app");
const connectDB = require("./config/db.config");
const PORT = process.env.PORT || 3000;

const startServer = async () => {
  try {
    await connectDB();
    const server = app.listen(PORT, () => {
      console.log(`Server on http://localhost:${PORT}`);
    });
    server.on("error", (error) => {
      console.error("Server error:", error.message);
      process.exit(1);
    });
  } catch (error) {
    console.error("Application failed to start:", error.message);
    process.exit(1);
  }
};

startServer();
