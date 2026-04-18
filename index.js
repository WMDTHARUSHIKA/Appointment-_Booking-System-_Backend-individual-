import express from "express";
import mongoose from "mongoose";
import dotenv from "dotenv";
import cors from "cors";

import authorizeUser from "./lib/jwtMiddleware.js";

import userRouter from "./routers/userRouter.js";
import serviceRouter from "./routers/serviceRouter.js";
import bookingRouter from "./routers/bookingRouter.js";
// optional if you created it:
// import availabilityRouter from "./routers/availabilityRouter.js";

dotenv.config();

const app = express();

const PORT = process.env.PORT || 5000;
const mongoURL = process.env.MONGO_URI;

// middleware
app.use(cors()); // you can restrict origin later
app.use(express.json());
app.use(authorizeUser);

// test route
app.get("/", (req, res) => {
  res.send("Appointment Booking API is running");
});

// routes
app.use("/api/users", userRouter);
app.use("/api/services", serviceRouter);
app.use("/api/bookings", bookingRouter);

// optional
// app.use("/api/availability", availabilityRouter);

// database + start server
mongoose
  .connect(mongoURL)
  .then(() => {
    console.log("Connected to MongoDB");

    app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.log("MongoDB connection error:", err.message);
  });