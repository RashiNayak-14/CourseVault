
require("dotenv").config();

const readline = require("readline");
const bcrypt = require("bcryptjs");

const connectDB = require("../db");
const mongoose = require("mongoose");

const University = require("../models/University");
const User = require("../models/User");

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

const ask = question =>
  new Promise(resolve => rl.question(question, resolve));

async function main() {
  try {
    await connectDB();

    const name = (await ask("University Admin full name: ")).trim();
    const email = (await ask("Email: ")).trim().toLowerCase();
    const password = await ask("Password (minimum 8 characters): ");

    if (!name || !email || password.length < 8) {
      throw new Error(
        "Enter valid details; password must be at least 8 characters."
      );
    }

    const existing = await User.findOne({ email });

    if (existing) {
      throw new Error("An account with this email already exists.");
    }

    const universities = await University.find({
      is_active: true
    }).sort({ name: 1 });

    if (!universities.length) {
      throw new Error("No universities found in MongoDB.");
    }

    console.log("\nUniversities:");

    universities.forEach((university, index) => {
      console.log(`${index + 1}. ${university.name}`);
    });

    const choice = Number(
      await ask("Choose university number: ")
    );

    if (
      !Number.isInteger(choice) ||
      choice < 1 ||
      choice > universities.length
    ) {
      throw new Error("Invalid university selection.");
    }

    const selectedUniversity = universities[choice - 1];

    const hash = await bcrypt.hash(password, 12);

    await User.create({
      full_name: name,
      email,
      password_hash: hash,
      role: "UNIVERSITY_ADMIN",
      university_id: selectedUniversity._id
    });

    console.log(
      "\nUniversity Admin account created successfully!"
    );

    console.log("University:", selectedUniversity.name);

  } catch (error) {
    console.error("\nCould not create admin:", error.message);
    process.exitCode = 1;

  } finally {
    rl.close();
    await mongoose.disconnect();
  }
}

main();
