import express from "express";
import {
  createService,
  deleteService,
  getServiceById,
  getServices,
  searchServices,
  updateService,
} from "../controller/serviceController.js";

const serviceRouter = express.Router();

serviceRouter.post("/", createService);
serviceRouter.get("/", getServices);
serviceRouter.get("/search/:query", searchServices);
serviceRouter.delete("/:serviceId", deleteService);
serviceRouter.put("/:serviceId", updateService);
serviceRouter.get("/:serviceId", getServiceById);

export default serviceRouter;