import express from "express";
import { getAvailability } from "../controller/availabilityController.js";

const availabilityRouter = express.Router();

// GET /api/availability/:serviceId/:date  (date = YYYY-MM-DD)
availabilityRouter.get("/:serviceId/:date", getAvailability);

export default availabilityRouter;