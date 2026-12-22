
const mongoose = require("mongoose");

const ratingSchema = new mongoose.Schema({
  resource_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Resource",
    required: true
  },
  user_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  },
  rating: {
    type: Number,
    required: true,
    min: 1,
    max: 5
  }
}, { timestamps: true });

// One rating per user for each resource
ratingSchema.index(
  { resource_id: 1, user_id: 1 },
  { unique: true }
);

module.exports = mongoose.model("Rating", ratingSchema);
