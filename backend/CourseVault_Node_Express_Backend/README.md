# CourseVault Backend — Node.js + Express + MySQL

## Role rules
- **University Admin:** upload, delete and manage official resources for their own university.
- **Teacher:** browse, search and download only.
- **Student:** browse, search and download only.
- Public registration allows Student and Teacher only. Use the private `create-admin` script to create a University Admin.

The server derives `university_id` from the authenticated admin account. A client cannot upload resources into another university by changing a form field.

## 1. Requirements
- Node.js 18 or newer
- MySQL 8
- VS Code

## 2. Database setup
1. Open MySQL Workbench.
2. Open `schema.sql` and execute it.
3. It creates the `coursevault` database, tables and sample university list.

## 3. Configure
In this folder, create a file named `.env` by copying `.env.example`.
Set your MySQL password and a long random `JWT_SECRET`. Do not share `.env`.

## 4. Install and run
Open terminal in this folder:

```bash
npm install
npm run dev
```

For normal run:

```bash
npm start
```

Check `http://127.0.0.1:5000/api/health`.

## 5. Create University Admin
In a second terminal:

```bash
npm run create-admin
```

Enter admin name, email, password and select the university ID. This is a private developer/admin command, not a public sign-up option.

## 6. API list
| Method | Endpoint | Purpose / access |
|---|---|---|
| GET | `/api/health` | Check server |
| GET | `/api/universities` | List active universities |
| POST | `/api/register` | Student/Teacher registration only |
| POST | `/api/login` | Login; returns JWT token |
| GET | `/api/me` | Current user; Bearer token |
| GET | `/api/resources` | Browse resources; optional university_id/course/category filters |
| GET | `/api/search?q=python` | Ranked search |
| POST | `/api/upload` | University Admin only; multipart form |
| DELETE | `/api/resource/:id` | Admin only, only own university |
| GET | `/api/download/:id` | Download a resource |

### Register JSON
```json
{
  "full_name": "Student Name",
  "email": "student@example.com",
  "password": "StrongPass123",
  "role": "STUDENT",
  "university_id": 1
}
```

Set role to `TEACHER` for a teacher. `UNIVERSITY_ADMIN` is rejected by public registration.

### Upload fields
Send `multipart/form-data` to `/api/upload` with:
- `title`
- `course`
- `category`: Notes, Question Paper, Assignment, Lab Manual, Syllabus, Timetable, College Circular, Study Material, Other
- `description` (optional)
- `tags` (comma-separated, optional)
- `files`: one or more PDF/PPT/PPTX/DOC/DOCX/ZIP files (repeat the `files` field)

Include header `Authorization: Bearer YOUR_TOKEN`.

## 7. Connect the existing frontend
Your current frontend is still a demo until its `app.js` is changed to call this API.

Login example:
```js
const response = await fetch("http://127.0.0.1:5000/api/login", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email, password })
});
const data = await response.json();
if (data.success) localStorage.setItem("coursevault_token", data.token);
```

Authenticated request:
```js
const token = localStorage.getItem("coursevault_token");
fetch("http://127.0.0.1:5000/api/me", {
  headers: { Authorization: `Bearer ${token}` }
});
```

Upload:
```js
const formData = new FormData();
formData.append("title", "DBMS Unit 1 Notes");
formData.append("course", "DBMS");
formData.append("category", "Notes");
for (const file of fileInput.files) formData.append("files", file);

fetch("http://127.0.0.1:5000/api/upload", {
  method: "POST",
  headers: { Authorization: `Bearer ${token}` },
  body: formData
});
```

Do not manually set `Content-Type` for FormData. The browser sets its multipart boundary.

## 8. Security notes
This is a local development backend starter. Before deployment, use HTTPS, protect JWT secrets, add CSRF strategy if switching to cookies, validate/scan uploaded files, store uploads outside a public directory, add audit logs and backups, and consider university-admin approval workflows. Never rely only on frontend checks; role enforcement is on the API.
