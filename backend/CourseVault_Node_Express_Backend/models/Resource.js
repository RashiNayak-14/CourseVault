
const mongoose = require("mongoose");

const resourceSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    default: ""
  },
  tags: {
    type: [String],
    default: []
  },
  course: {
    type: String,
    required: true
  },
  university_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "University",
    required: true
  },
  category: {
    type: String,
    required: true
  },
  file_type: String,
  original_filename: String,
  stored_filename: String,

  // Optional YouTube video link
  youtube_url: {
    type: String,
    default: ""
  },

  uploaded_by: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  },
  downloads: {
    type: Number,
    default: 0
  },
  is_active: {
    type: Boolean,
    default: true
  }
}, { timestamps: true });

module.exports = mongoose.model("Resource", resourceSchema);
