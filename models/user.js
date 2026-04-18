import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  email: {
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

  password: {
    type: String,
    required: true,
  },

  role: {
    type: String,
    enum: ["admin", "customer"],
    default: "customer",
  },

  isBlocked: {
    type: Boolean,
    default: false,
  },

  isEmailVerified: {
    type: Boolean,
    default: false,
  },

  image: {
    type: String,
    default: "/picture/VIER PFOTEN_2019-03-15_001-2886x1999-1920x1330.jpg",
  },
});

const User = mongoose.model("user", userSchema);
export default User;