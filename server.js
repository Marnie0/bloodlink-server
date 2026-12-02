require("dotenv").config();
const app = require("./app");
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server on http://localhost:${PORT}`);
});

app.on("error", () => {
  console.log("app crashed");
  process.exit(1);
});
