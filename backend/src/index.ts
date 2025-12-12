import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { jobsRouter } from "./routes/jobs";
import { customersRouter } from "./routes/customers";
import { billingProfilesRouter } from "./routes/billing-profiles";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

app.get("/", (_req, res) => {
  res.json({
    status: "ok",
    message: "The Service Department backend is running.",
  });
});

app.use("/api/jobs", jobsRouter);
app.use("/api/customers", customersRouter);
app.use("/api", billingProfilesRouter); // Mount at /api to handle both /api/billing-profiles and /api/customers/:id/billing-profiles

const port = process.env.PORT || 4000;
app.listen(port, () => {
  console.log(`The Service Department backend listening on port ${port}`);
});
