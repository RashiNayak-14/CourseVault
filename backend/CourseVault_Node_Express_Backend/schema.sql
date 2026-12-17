CREATE DATABASE IF NOT EXISTS coursevault CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE coursevault;

CREATE TABLE IF NOT EXISTS universities (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(200) NOT NULL UNIQUE,
  short_name VARCHAR(40),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('STUDENT','TEACHER','UNIVERSITY_ADMIN') NOT NULL,
  university_id INT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_users_university FOREIGN KEY (university_id) REFERENCES universities(id)
);

CREATE TABLE IF NOT EXISTS resources (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(250) NOT NULL,
  description TEXT,
  tags TEXT,
  course VARCHAR(150) NOT NULL,
  university_id INT NOT NULL,
  category ENUM('Notes','Question Paper','Assignment','Lab Manual','Syllabus','Timetable','College Circular','Study Material','Other') NOT NULL,
  file_type VARCHAR(12) NOT NULL,
  original_filename VARCHAR(255) NOT NULL,
  stored_filename VARCHAR(255) NOT NULL UNIQUE,
  uploaded_by INT NOT NULL,
  downloads INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_resources_university FOREIGN KEY (university_id) REFERENCES universities(id),
  CONSTRAINT fk_resources_user FOREIGN KEY (uploaded_by) REFERENCES users(id),
  INDEX idx_resources_university (university_id),
  INDEX idx_resources_course (course),
  INDEX idx_resources_category (category)
);

INSERT IGNORE INTO universities(name,short_name) VALUES
('KLE Technological University','KLE Tech'),
('Karnatak University','KU'),
('Visvesvaraya Technological University','VTU'),
('University of Mysore','UoM'),
('Bangalore University','BU'),
('Tumkur University','TU');
