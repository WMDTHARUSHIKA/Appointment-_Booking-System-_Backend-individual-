import Service from "../models/service.js";
import { isAdmin } from "./userController.js";

const DEFAULT_IMAGES = ["/images/default-service-1.png", "/images/default-service-2.png"];

function parseBoolean(v) {
  return v === true || v === "true";
}

export async function createService(req, res) {
  if (!isAdmin(req)) {
    return res.status(403).json({ message: "Access denied. Admins only." });
  }

  try {
    const {
      serviceId,
      name,
      description,
      altNames,
      fee,
      labelledFee,
      category,
      provider,
      images,
      durationMinutes,
      isVisible,
    } = req.body;

    if (!serviceId || String(serviceId).trim() === "") {
      return res.status(400).json({ message: "Service ID is required" });
    }

    const existing = await Service.findOne({ serviceId: String(serviceId).trim() });
    if (existing) {
      return res.status(400).json({ message: "Service with given serviceId already exists" });
    }

    if (!name || String(name).trim() === "") {
      return res.status(400).json({ message: "Service name is required" });
    }

    if (!description || String(description).trim() === "") {
      return res.status(400).json({ message: "Service description is required" });
    }

    if (fee == null || String(fee).trim() === "" || Number(fee) < 0) {
      return res.status(400).json({ message: "Service fee is required" });
    }

    if (
      durationMinutes == null ||
      String(durationMinutes).trim() === "" ||
      Number(durationMinutes) <= 0
    ) {
      return res.status(400).json({ message: "durationMinutes is required" });
    }

    const data = {
      serviceId: String(serviceId).trim(),
      name: String(name).trim(),
      description: String(description).trim(),
      altNames: Array.isArray(altNames) ? altNames : [],
      fee: Number(fee),

      labelledFee:
        labelledFee != null && String(labelledFee).trim() !== ""
          ? Number(labelledFee)
          : null,

      provider: provider ? String(provider) : "",

      durationMinutes: Number(durationMinutes),
      category: category || "Others",

      images: Array.isArray(images) && images.length > 0 ? images : DEFAULT_IMAGES,
      isVisible: parseBoolean(isVisible),
    };

    const newService = new Service(data);
    await newService.save();

    return res.status(201).json({
      message: "Service created successfully",
      service: newService,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Error creating service",
      error: error.message,
    });
  }
}

export async function getServices(req, res) {
  try {
    if (isAdmin(req)) {
      const services = await Service.find().sort({ createdAt: -1 });
      return res.status(200).json(services);
    }

    const services = await Service.find({ isVisible: true }).sort({ createdAt: -1 });
    return res.status(200).json(services);
  } catch (error) {
    return res.status(500).json({
      message: "Error fetching services",
      error: error.message,
    });
  }
}

export async function deleteService(req, res) {
  if (!isAdmin(req)) {
    return res.status(403).json({ message: "Access denied. Admins only." });
  }

  try {
    const serviceId = req.params.serviceId;
    await Service.deleteOne({ serviceId });
    return res.status(200).json({ message: "Service deleted successfully" });
  } catch (error) {
    return res.status(500).json({
      message: "Error deleting service",
      error: error.message,
    });
  }
}

export async function updateService(req, res) {
  if (!isAdmin(req)) {
    return res.status(403).json({ message: "Access denied. Admins only." });
  }

  try {
    const serviceId = req.params.serviceId;

    if (!req.body.name || String(req.body.name).trim() === "") {
      return res.status(400).json({ message: "Service name is required" });
    }

    if (!req.body.description || String(req.body.description).trim() === "") {
      return res.status(400).json({ message: "Service description is required" });
    }

    if (req.body.fee == null || String(req.body.fee).trim() === "" || Number(req.body.fee) < 0) {
      return res.status(400).json({ message: "Service fee is required" });
    }

    if (
      req.body.durationMinutes == null ||
      String(req.body.durationMinutes).trim() === "" ||
      Number(req.body.durationMinutes) <= 0
    ) {
      return res.status(400).json({ message: "durationMinutes is required" });
    }

    const data = {
      name: String(req.body.name).trim(),
      description: String(req.body.description).trim(),
      altNames: Array.isArray(req.body.altNames) ? req.body.altNames : [],
      fee: Number(req.body.fee),

      labelledFee:
        req.body.labelledFee != null && String(req.body.labelledFee).trim() !== ""
          ? Number(req.body.labelledFee)
          : null,

      provider: req.body.provider ? String(req.body.provider) : "",

      durationMinutes: Number(req.body.durationMinutes),
      category: req.body.category || "Others",

      images:
        Array.isArray(req.body.images) && req.body.images.length > 0
          ? req.body.images
          : DEFAULT_IMAGES,

      isVisible: parseBoolean(req.body.isVisible),
    };

    const updated = await Service.findOneAndUpdate(
      { serviceId },
      { $set: data },
      { new: true }
    );

    if (!updated) return res.status(404).json({ message: "Service not found" });

    return res.status(200).json({ message: "Service updated successfully", service: updated });
  } catch (error) {
    return res.status(500).json({
      message: "Error updating service",
      error: error.message,
    });
  }
}

export async function getServiceById(req, res) {
  try {
    const serviceId = req.params.serviceId;
    const service = await Service.findOne({ serviceId });

    if (!service) return res.status(404).json({ message: "Service not found" });

    if (!service.isVisible && !isAdmin(req)) {
      return res.status(404).json({ message: "Service not found." });
    }

    return res.status(200).json(service);
  } catch (error) {
    return res.status(500).json({
      message: "Error fetching service",
      error: error.message,
    });
  }
}

export async function searchServices(req, res) {
  const query = req.params?.query || "";

  try {
    const services = await Service.find({
      $or: [
        { name: { $regex: query, $options: "i" } },
        { description: { $regex: query, $options: "i" } },
        { altNames: { $elemMatch: { $regex: query, $options: "i" } } },
      ],
      isVisible: true,
    });

    return res.status(200).json(services);
  } catch (error) {
    return res.status(500).json({
      message: "Error searching services",
      error: error.message,
    });
  }
}