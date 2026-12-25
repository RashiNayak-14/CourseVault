
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const path = require("path");
const fs = require("fs");
const multer = require("multer");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const connectDB = require("./db");
const University = require("./models/University");
const User = require("./models/User");
const Resource = require("./models/Resource");
const Rating = require("./models/Rating");

const { authenticate, allowRoles } = require("./middleware/auth");
const upload = require("./middleware/upload");

const app = express();
const PORT = Number(process.env.PORT || 5000);
const uploadDir = path.join(__dirname, "uploads");

const categories = [
  "Notes",
  "Question Paper",
  "Assignment",
  "Lab Manual",
  "Syllabus",
  "Timetable",
  "College Circular",
  "Study Material",
  "Other"
];

app.use(helmet());

app.use(cors({
  origin: process.env.FRONTEND_ORIGIN || "http://127.0.0.1:5500",
  methods: ["GET", "POST", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"]
}));

app.use(express.json({ limit: "2mb" }));

app.use("/api/login", rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20
}));

function fail(res, status, message) {
  return res.status(status).json({
    success: false,
    message
  });
}

// Validate YouTube video URLs
function validateYoutubeUrl(value) {
  const link = String(value || "").trim();

  if (!link) return "";

  try {
    const url = new URL(link);

    if (url.protocol !== "https:") {
      return null;
    }

    const hostname = url.hostname.toLowerCase();

    const isYoutube =
      hostname === "youtube.com" ||
      hostname.endsWith(".youtube.com") ||
      hostname === "youtu.be";

    if (!isYoutube) return null;

    const isVideo =
      (hostname === "youtu.be" && url.pathname.length > 1) ||
      (url.pathname === "/watch" && Boolean(url.searchParams.get("v"))) ||
      /^\/(embed|shorts|live)\/[^/]+/.test(url.pathname);

    if (!isVideo) return null;

    return url.toString();

  } catch {
    return null;
  }
}

// Format resource data for frontend
function publicResource(resource) {
  return {
    id: resource._id.toString(),
    title: resource.title,
    description: resource.description,
    tags: resource.tags || [],
    course: resource.course,
    university: resource.university_id?.name || "",
    university_id: resource.university_id?._id?.toString() || "",
    category: resource.category,
    file_type: resource.file_type || "",
    original_filename: resource.original_filename || "",
    youtube_url: resource.youtube_url || "",
    has_file: Boolean(resource.stored_filename),
    downloads: resource.downloads || 0,
    created_at: resource.createdAt,
    uploaded_by_name: resource.uploaded_by?.full_name || ""
  };
}

// Calculate resource ratings
async function addRatingDetails(resources) {
  if (!resources.length) return resources;

  const summaries = await Rating.aggregate([
    {
      $match: {
        resource_id: {
          $in: resources.map(resource => resource._id)
        }
      }
    },
    {
      $group: {
        _id: "$resource_id",
        average_rating: { $avg: "$rating" },
        rating_count: { $sum: 1 }
      }
    }
  ]);

  const summaryMap = new Map(
    summaries.map(item => [
      item._id.toString(),
      {
        average_rating: Number(item.average_rating.toFixed(1)),
        rating_count: item.rating_count
      }
    ])
  );

  return resources.map(resource => ({
    ...publicResource(resource),
    ...(summaryMap.get(resource._id.toString()) || {
      average_rating: 0,
      rating_count: 0
    })
  }));
}

// Health check
app.get("/api/health", (_req, res) => {
  res.json({
    success: true,
    message: "CourseVault API is running"
  });
});

// Get universities
app.get("/api/universities", async (_req, res, next) => {
  try {
    const universities = await University.find({
      is_active: true
    }).sort({ name: 1 });

    res.json({
      success: true,
      universities: universities.map(university => ({
        id: university._id.toString(),
        name: university.name,
        short_name: university.short_name
      }))
    });

  } catch (err) {
    next(err);
  }
});

// Student and Teacher registration
app.post("/api/register", async (req, res, next) => {
  try {
    const {
      full_name,
      email,
      password,
      role = "STUDENT",
      university_id
    } = req.body;

    const name = String(full_name || "").trim();
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanRole = String(role).toUpperCase();

    if (
      !name ||
      !cleanEmail ||
      !password ||
      String(password).length < 8 ||
      !university_id
    ) {
      return fail(
        res,
        400,
        "Name, email, university and password (minimum 8 characters) are required."
      );
    }

    if (!["STUDENT", "TEACHER"].includes(cleanRole)) {
      return fail(
        res,
        403,
        "Public registration is available only for Student and Teacher accounts."
      );
    }

    if (!mongoose.Types.ObjectId.isValid(university_id)) {
      return fail(res, 400, "Select a valid university.");
    }

    const university = await University.findOne({
      _id: university_id,
      is_active: true
    });

    if (!university) {
      return fail(res, 400, "Select a valid university.");
    }

    const existing = await User.findOne({
      email: cleanEmail
    });

    if (existing) {
      return fail(res, 409, "An account with this email already exists.");
    }

    const hash = await bcrypt.hash(String(password), 12);

    await User.create({
      full_name: name,
      email: cleanEmail,
      password_hash: hash,
      role: cleanRole,
      university_id
    });

    res.status(201).json({
      success: true,
      message: "Account created. Please sign in."
    });

  } catch (err) {
    if (err.code === 11000) {
      return fail(res, 409, "An account with this email already exists.");
    }

    next(err);
  }
});

// Login
app.post("/api/login", async (req, res, next) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");

    const user = await User.findOne({
      email,
      is_active: true
    }).populate("university_id", "name");

    if (
      !user ||
      !(await bcrypt.compare(password, user.password_hash))
    ) {
      return fail(res, 401, "Invalid email or password.");
    }

    const token = jwt.sign(
      { userId: user._id.toString() },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || "8h" }
    );

    const university = user.university_id;

    res.json({
      success: true,
      message: "Signed in successfully.",
      token,
      user: {
        id: user._id.toString(),
        full_name: user.full_name,
        email: user.email,
        role: user.role,
        university_id: university
          ? (
              university._id
                ? university._id.toString()
                : university.toString()
            )
          : null,
        university: university?.name || ""
      }
    });

  } catch (err) {
    next(err);
  }
});

// Current logged-in user
app.get("/api/me", authenticate, (req, res) => {
  res.json({
    success: true,
    user: req.user
  });
});

// Get resources
app.get("/api/resources", async (req, res, next) => {
  try {
    const filter = { is_active: true };

    if (req.query.university_id) {
      if (!mongoose.Types.ObjectId.isValid(req.query.university_id)) {
        return fail(res, 400, "Invalid university ID.");
      }

      filter.university_id = req.query.university_id;
    }

    if (req.query.course) {
      filter.course = req.query.course;
    }

    if (req.query.category) {
      filter.category = req.query.category;
    }

    const resources = await Resource.find(filter)
      .populate("university_id", "name")
      .populate("uploaded_by", "full_name")
      .sort({ createdAt: -1 });

    const resourcesWithRatings = await addRatingDetails(resources);

    res.json({
      success: true,
      resources: resourcesWithRatings
    });

  } catch (err) {
    next(err);
  }
});

// Search and rank resources
app.get("/api/search", async (req, res, next) => {
  try {
    const q = String(req.query.q || "").trim().toLowerCase();

    const resources = await Resource.find({
      is_active: true
    })
      .populate("university_id", "name")
      .populate("uploaded_by", "full_name");

    const now = Date.now();

    const resourcesWithRatings = await addRatingDetails(resources);

    const results = resourcesWithRatings.map(row => {
      const title = (row.title || "").toLowerCase();
      const tags = (row.tags || []).join(",").toLowerCase();
      const description = (row.description || "").toLowerCase();

      const titleScore = q && title.includes(q) ? 3 : 0;
      const tagScore = q && tags.includes(q) ? 2 : 0;
      const descriptionScore = q && description.includes(q) ? 1 : 0;

      const ageDays = Math.max(
        0,
        (now - new Date(row.created_at).getTime()) / 86400000
      );

      const recencyScore = 0.5 * Math.exp(-ageDays / 180);
      const downloadScore = 0.3 * Math.log1p(row.downloads || 0);

      const score =
        titleScore +
        tagScore +
        descriptionScore +
        recencyScore +
        downloadScore;

      return {
        ...row,
        score: Number(score.toFixed(3)),
        score_breakdown: {
          title: titleScore,
          tag: tagScore,
          description: descriptionScore,
          recency: Number(recencyScore.toFixed(3)),
          downloads: Number(downloadScore.toFixed(3))
        }
      };
    })
    .filter(resource =>
      !q ||
      resource.score_breakdown.title ||
      resource.score_breakdown.tag ||
      resource.score_breakdown.description
    )
    .sort((a, b) => b.score - a.score);

    res.json({
      success: true,
      results
    });

  } catch (err) {
    next(err);
  }
});

// Student and Teacher rating API
app.post(
  "/api/resource/:id/rating",
  authenticate,
  allowRoles("STUDENT", "TEACHER"),
  async (req, res, next) => {
    try {
      const resourceId = req.params.id;
      const ratingValue = Number(req.body.rating);

      if (!mongoose.Types.ObjectId.isValid(resourceId)) {
        return fail(res, 400, "Invalid resource ID.");
      }

      if (
        !Number.isInteger(ratingValue) ||
        ratingValue < 1 ||
        ratingValue > 5
      ) {
        return fail(res, 400, "Rating must be between 1 and 5.");
      }

      const resource = await Resource.findOne({
        _id: resourceId,
        is_active: true
      });

      if (!resource) {
        return fail(res, 404, "Resource not found.");
      }

      await Rating.findOneAndUpdate(
        {
          resource_id: resourceId,
          user_id: req.user.id
        },
        {
          $set: { rating: ratingValue },
          $setOnInsert: {
            resource_id: resourceId,
            user_id: req.user.id
          }
        },
        {
          upsert: true,
          new: true,
          runValidators: true
        }
      );

      const summary = await Rating.aggregate([
        {
          $match: {
            resource_id: new mongoose.Types.ObjectId(resourceId)
          }
        },
        {
          $group: {
            _id: "$resource_id",
            average_rating: { $avg: "$rating" },
            rating_count: { $sum: 1 }
          }
        }
      ]);

      res.json({
        success: true,
        message: "Rating saved successfully.",
        average_rating: Number(
          (summary[0]?.average_rating || 0).toFixed(1)
        ),
        rating_count: summary[0]?.rating_count || 0
      });

    } catch (err) {
      next(err);
    }
  }
);

// University Admin upload: file only, YouTube only, or both
app.post(
  "/api/upload",
  authenticate,
  allowRoles("UNIVERSITY_ADMIN"),
  upload.array("files", 20),
  async (req, res, next) => {
    const savedFiles = (req.files || []).map(file => file.filename);

    try {
      const {
        title,
        course,
        category,
        description = "",
        tags = "",
        youtube_url = ""
      } = req.body;

      const cleanTitle = String(title || "").trim();
      const cleanCourse = String(course || "").trim();
      const cleanDescription = String(description || "").trim();

      const cleanYoutubeUrl = validateYoutubeUrl(youtube_url);

      if (
        !cleanTitle ||
        !cleanCourse ||
        !categories.includes(category)
      ) {
        savedFiles.forEach(name => {
          fs.unlink(path.join(uploadDir, name), () => {});
        });

        return fail(
          res,
          400,
          "Title, course and a valid resource category are required."
        );
      }

      if (String(youtube_url || "").trim() && !cleanYoutubeUrl) {
        savedFiles.forEach(name => {
          fs.unlink(path.join(uploadDir, name), () => {});
        });

        return fail(
          res,
          400,
          "Enter a valid HTTPS YouTube video link."
        );
      }

      const hasFiles = savedFiles.length > 0;
      const hasYoutube = Boolean(cleanYoutubeUrl);

      if (!hasFiles && !hasYoutube) {
        return fail(
          res,
          400,
          "Please select at least one file or enter a YouTube video link."
        );
      }

      const tagList = Array.isArray(tags)
        ? tags
        : String(tags).split(",");

      const cleanTags = tagList
        .map(tag => String(tag).trim())
        .filter(Boolean);

      let documents = [];

      if (hasFiles) {
        // Create one resource document for each uploaded file.
        documents = req.files.map(file => ({
          title: cleanTitle,
          description: cleanDescription,
          tags: cleanTags,
          course: cleanCourse,
          university_id: req.user.university_id,
          category,
          file_type: path.extname(file.originalname)
            .slice(1)
            .toUpperCase(),
          original_filename: file.originalname,
          stored_filename: file.filename,
          youtube_url: cleanYoutubeUrl,
          uploaded_by: req.user.id
        }));

      } else {
        // Create a video-only resource when no file is selected.
        documents = [{
          title: cleanTitle,
          description: cleanDescription,
          tags: cleanTags,
          course: cleanCourse,
          university_id: req.user.university_id,
          category,
          file_type: "YOUTUBE",
          original_filename: "",
          stored_filename: "",
          youtube_url: cleanYoutubeUrl,
          uploaded_by: req.user.id
        }];
      }

      await Resource.insertMany(documents);

      res.status(201).json({
        success: true,
        message: hasFiles && hasYoutube
          ? `${documents.length} resource(s) uploaded with YouTube video link.`
          : hasFiles
            ? `${documents.length} resource(s) uploaded successfully.`
            : "YouTube video resource added successfully.",
        count: documents.length
      });

    } catch (err) {
      savedFiles.forEach(name => {
        fs.unlink(path.join(uploadDir, name), () => {});
      });

      next(err);
    }
  }
);

// Only University Admin can delete resources from their university
app.delete(
  "/api/resource/:id",
  authenticate,
  allowRoles("UNIVERSITY_ADMIN"),
  async (req, res, next) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return fail(res, 400, "Invalid resource ID.");
      }

      const resource = await Resource.findOne({
        _id: req.params.id,
        university_id: req.user.university_id,
        is_active: true
      });

      if (!resource) {
        return fail(res, 404, "Resource not found in your university.");
      }

      resource.is_active = false;
      await resource.save();

      // Delete only when a physical file exists.
      if (resource.stored_filename) {
        fs.unlink(
          path.join(uploadDir, resource.stored_filename),
          () => {}
        );
      }

      res.json({
        success: true,
        message: "Resource deleted."
      });

    } catch (err) {
      next(err);
    }
  }
);

// Download resource
app.get("/api/download/:id", async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return fail(res, 400, "Invalid resource ID.");
    }

    const resource = await Resource.findOne({
      _id: req.params.id,
      is_active: true
    });

    if (!resource) {
      return fail(res, 404, "Resource not found.");
    }

    // YouTube-only resources cannot be downloaded as files.
    if (!resource.stored_filename) {
      return fail(
        res,
        400,
        "This resource has no downloadable file. Use Watch Video instead."
      );
    }

    const filePath = path.join(uploadDir, resource.stored_filename);

    if (!fs.existsSync(filePath)) {
      return fail(res, 404, "The uploaded file is missing.");
    }

    resource.downloads = (resource.downloads || 0) + 1;
    await resource.save();

    res.download(filePath, resource.original_filename);

  } catch (err) {
    next(err);
  }
});

// Error handling
app.use((err, _req, res, _next) => {
  console.error(err);

  if (err.code === "LIMIT_FILE_SIZE") {
    return fail(
      res,
      413,
      `Each file must be no larger than ${process.env.MAX_FILE_MB || 50} MB.`
    );
  }

  if (err instanceof multer.MulterError) {
    return fail(res, 400, err.message);
  }

  res.status(500).json({
    success: false,
    message: "Server error. Check the backend terminal."
  });
});

// Connect MongoDB before starting the server
async function startServer() {
  try {
    await connectDB();

    app.listen(PORT, () => {
      console.log(
        `CourseVault API running at http://127.0.0.1:${PORT}`
      );
    });

  } catch (err) {
    console.error("Unable to start CourseVault:", err.message);
    process.exit(1);
  }
}

startServer();
