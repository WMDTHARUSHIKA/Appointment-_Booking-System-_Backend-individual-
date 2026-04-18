import mongoose from "mongoose";

const bookingSchema = new mongoose.Schema({
  bookingId: {
    type: String,
    required: true,
    unique: true,
  },

  firstName: {
    type: String,
    required: true,
  },

  lastName: {
    type: String,
    required: true,
  },

  email: {
    type: String,
    required: true,
    index: true,
  },

  phone: {
    type: String,
    required: true,
  },

  items: {
    type: [
      {
        serviceId: {
          type: String,
          required: true,
        },

        name: {
          type: String,
          required: true,
        },

        fee: {
          type: Number,
          required: true,
        },

        durationMinutes: {
          type: Number,
          required: true,
        },

        image: {
          type: String,
          default:
            "https://cdn.pixabay.com/photo/2017/01/31/13/14/calendar-2027121_1280.png",
        },

        scheduledStart: {
          type: Date,
          required: true,
        },

        scheduledEnd: {
          type: Date,
          required: true,
        },
      },
    ],
    required: true,
  },

  total: {
    type: Number,
    required: true,
  },

  status: {
    type: String,
    default: "Pending",
    required: true,
    enum: ["Pending", "Confirmed", "Completed", "Cancelled"],
  },

  date: {
    type: Date,
    default: Date.now,
  },

  notes: {
    type: String,
    default: "",
  },
});

// Helpful index for checking time-conflicts faster
bookingSchema.index({
  "items.serviceId": 1,
  "items.scheduledStart": 1,
  "items.scheduledEnd": 1,
  status: 1,
});

const Booking = mongoose.model("Booking", bookingSchema);
export default Booking;