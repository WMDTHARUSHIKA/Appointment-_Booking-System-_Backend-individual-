import express from "express";
import {
  createBooking,
  getBookings,
  updateBookingStatusAndNotes,
  cancelMyBooking,
} from "../controller/bookingController.js";

const bookingRouter = express.Router();

// create booking (customer)
bookingRouter.post("/", createBooking);

// get bookings (customer gets own, admin gets all) with pagination
bookingRouter.get("/:pageSize/:pageNumber", getBookings);

// admin update booking status + notes
bookingRouter.patch("/:bookingId", updateBookingStatusAndNotes);

// optional: customer/admin cancel booking
bookingRouter.patch("/cancel/:bookingId", cancelMyBooking);

export default bookingRouter;