import Booking from "../models/booking.js";
import Service from "../models/service.js";
import { isAdmin } from "./userController.js";

function toDateOrNull(v) {
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

async function hasConflict(serviceId, start, end) {
  // overlap rule: start < existingEnd && end > existingStart
  const conflict = await Booking.findOne({
    status: { $nin: ["Cancelled"] },
    items: {
      $elemMatch: {
        serviceId,
        scheduledStart: { $lt: end },
        scheduledEnd: { $gt: start },
      },
    },
  });

  return Boolean(conflict);
}

export async function createBooking(req, res) {
  try {
    if (req.user == null) {
      return res.status(401).json({
        message: "Unauthorized. Please log in to book an appointment.",
      });
    }

    if (!req.body.items || !Array.isArray(req.body.items) || req.body.items.length === 0) {
      return res.status(400).json({ message: "Booking items are required." });
    }

    const bookingData = {
      bookingId: "BK000001",
      firstName: req.body.firstName || req.user.firstName || "",
      lastName: req.body.lastName || req.user.lastName || "",
      email: req.user.email,
      phone: req.body.phone || "",
      items: [],
      total: 0,
      notes: req.body.notes || "",
      status: "Pending",
      createdAt: new Date(),
    };

    if (!bookingData.phone) return res.status(400).json({ message: "Phone is required" });

    // Generate bookingId like BK000001
    const lastBooking = await Booking.findOne().sort({ createdAt: -1 });
    if (lastBooking?.bookingId) {
      const lastNum = parseInt(String(lastBooking.bookingId).replace("BK", ""), 10);
      if (!Number.isNaN(lastNum)) {
        bookingData.bookingId = "BK" + String(lastNum + 1).padStart(6, "0");
      }
    }

    for (const item of req.body.items) {
      if (!item.serviceId || !item.scheduledStart) {
        return res.status(400).json({
          message: "Each booking item must include serviceId and scheduledStart.",
        });
      }

      const serviceId = String(item.serviceId).trim();
      const service = await Service.findOne({ serviceId });

      if (!service) {
        return res.status(404).json({
          message: `Service with id ${serviceId} not found.`,
        });
      }

      if (service.isVisible === false && !isAdmin(req)) {
        return res.status(404).json({
          message: `Service with id ${serviceId} is not available.`,
        });
      }

      const start = toDateOrNull(item.scheduledStart);
      if (!start) return res.status(400).json({ message: "Invalid scheduledStart" });

      const durationMinutes = Number(service.durationMinutes);
      if (!Number.isFinite(durationMinutes) || durationMinutes <= 0) {
        return res.status(400).json({ message: "Service durationMinutes is invalid" });
      }

      const end = new Date(start.getTime() + durationMinutes * 60 * 1000);

      // Prevent booking past time (customers)
      if (!isAdmin(req) && start.getTime() < Date.now()) {
        return res.status(400).json({ message: "Cannot book a past time slot" });
      }

      // Prevent double-booking
      const conflict = await hasConflict(serviceId, start, end);
      if (conflict) {
        return res.status(409).json({
          message: `Selected time slot is not available for service ${serviceId}.`,
        });
      }

      const fee = Number(service.fee);
      if (!Number.isFinite(fee) || fee < 0) {
        return res.status(400).json({ message: "Service fee is invalid" });
      }

      bookingData.items.push({
        serviceId: service.serviceId,
        name: service.name,
        fee,
        durationMinutes,
        image: service.images?.[0] || "",
        scheduledStart: start,
        scheduledEnd: end,
      });

      bookingData.total += fee;
    }

    const booking = new Booking(bookingData);
    await booking.save();

    return res.status(201).json({
      message: "Booking created successfully",
      bookingId: booking.bookingId,
    });
  } catch (error) {
    console.log("Error creating booking", error);
    return res.status(500).json({
      message: "Error creating booking",
      error: error.message,
    });
  }
}

export async function getBookings(req, res) {
  try {
    if (req.user == null) {
      return res.status(401).json({
        message: "Unauthorized. Please log in to view your bookings.",
      });
    }

    const pageSize = parseInt(req.params.pageSize || "10", 10);
    const pageNumber = parseInt(req.params.pageNumber || "1", 10);

    if (isAdmin(req)) {
      const numberOfBookings = await Booking.countDocuments();
      const totalPages = Math.ceil(numberOfBookings / pageSize);

      const bookings = await Booking.find()
        .sort({ createdAt: -1 })
        .skip((pageNumber - 1) * pageSize)
        .limit(pageSize);

      return res.json({ bookings, totalPages });
    }

    const filter = { email: req.user.email };
    const numberOfBookings = await Booking.countDocuments(filter);
    const totalPages = Math.ceil(numberOfBookings / pageSize);

    const bookings = await Booking.find(filter)
      .sort({ createdAt: -1 })
      .skip((pageNumber - 1) * pageSize)
      .limit(pageSize);

    return res.json({ bookings, totalPages });
  } catch (error) {
    console.log("Error fetching bookings", error);
    return res.status(500).json({
      message: "Error fetching bookings",
      error: error.message,
    });
  }
}

export async function updateBookingStatusAndNotes(req, res) {
  try {
    if (!isAdmin(req)) {
      return res.status(403).json({
        message: "Forbidden. Only admins can update booking status and notes.",
      });
    }

    const { bookingId } = req.params;
    const { status, notes } = req.body;

    const allowed = ["Pending", "Confirmed", "Completed", "Cancelled"];
    if (status != null && !allowed.includes(status)) {
      return res.status(400).json({ message: "Invalid status value" });
    }

    const update = {};
    if (status != null) update.status = status;
    if (notes != null) update.notes = String(notes);

    const updatedBooking = await Booking.findOneAndUpdate(
      { bookingId },
      { $set: update },
      { new: true }
    );

    if (!updatedBooking) {
      return res.status(404).json({ message: "Booking not found" });
    }

    return res.json({
      message: "Booking status and notes updated successfully",
      booking: updatedBooking,
    });
  } catch (error) {
    console.log("Error updating booking status and notes", error);
    return res.status(500).json({
      message: "Error updating booking status and notes",
      error: error.message,
    });
  }
}

/**
 * Option B: Export cancelMyBooking so bookingRouter.js can import it
 * Route example: PATCH /api/bookings/cancel/:bookingId
 */
export async function cancelMyBooking(req, res) {
  try {
    if (req.user == null) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const { bookingId } = req.params;

    const booking = await Booking.findOne({ bookingId });
    if (!booking) {
      return res.status(404).json({ message: "Booking not found" });
    }

    // Only admin or booking owner can cancel
    if (!isAdmin(req) && booking.email !== req.user.email) {
      return res.status(403).json({ message: "Forbidden" });
    }

    if (booking.status === "Cancelled") {
      return res.status(400).json({ message: "Booking already cancelled" });
    }

    booking.status = "Cancelled";
    await booking.save();

    return res.json({ message: "Booking cancelled successfully" });
  } catch (error) {
    console.log("Error cancelling booking", error);
    return res.status(500).json({
      message: "Error cancelling booking",
      error: error.message,
    });
  }
}