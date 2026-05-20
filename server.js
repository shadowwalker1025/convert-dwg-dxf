const express = require("express");
require("dotenv").config();
const conversionRoutes = require("./app/routes/conversionRoutes");

const app = express();

const PORT = Number(process.env.PORT || 4000);
const HOST = process.env.HOST || "127.0.0.1";
app.use(conversionRoutes);

app.listen(PORT, HOST, () => {
  console.log(`DWG->DXF API server running on http://${HOST}:${PORT}`);
});
