
require("dotenv").config();

const connectDB = require("../db");
const mongoose = require("mongoose");
const University = require("../models/University");

const universities = [
  { name: "KLE Technological University", short_name: "KLE Tech" },
  { name: "Visvesvaraya Technological University", short_name: "VTU" },
  { name: "University of Mysore", short_name: "UOM" },
  { name: "Bangalore University", short_name: "BU" },
  { name: "Tumkur University", short_name: "TU" },
  { name: "Mangalore University", short_name: "MU" },
  { name: "Rani channamma University", short_name: "RCU" },
  { name: "GM University", short_name: "GMU" },
  { name: "Reva University", short_name: "RU" },
  { name: "Dayananda sagar University", short_name: "DSU" },
  { name: "CMRIT University", short_name: "CMRIT" },
  { name: "PES University", short_name: "PES" }
];

async function seedUniversities() {
  try {
    await connectDB();

    for (const university of universities) {
      await University.updateOne(
        { name: university.name },
        { $set: university },
        { upsert: true }
      );
    }

    console.log("Universities added successfully!");

    const allUniversities = await University.find({ is_active: true });
    console.log("Total universities:", allUniversities.length);

  } catch (error) {
    console.error("Seeding failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seedUniversities();
