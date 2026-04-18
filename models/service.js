import mongoose from "mongoose";

const serviceSchema = new mongoose.Schema(
  {
    serviceId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      required: true,
      trim: true,
    },

    altNames: {
      type: [String],
      default: [],
    },

    fee: {
      type: Number,
      required: true,
    },

    labelledFee: {
      type: Number,
      default: null,
    },

    provider: {
      type: String,
      default: "",
    },

    durationMinutes: {
      type: Number,
      required: true,
      default: 30,
    },

    category: {
      type: String,
      default: "Others",
    },

    images: {
      type: [String],
      default: ["/images/default-service-1.png", "/images/default-service-2.png"],
    },

    isVisible: {
      type: Boolean,
      default: true,
      required: true,
    },
  },
  { timestamps: true }
);

const Service = mongoose.model("Service", serviceSchema);
export default Service;