# CourseVault – Multi-University Frontend Demo

## Run
1. Extract this folder.
2. Open the `CourseVault_Frontend_Updated` folder in VS Code.
3. Open `index.html` and click **Go Live** (Live Server).

## Demo features
- Browse a directory of universities and view resources by university.
- Search resources across universities, with university, course and file-type filters.
- Student and Teacher demo accounts.
- University Admin demo role with a university-specific dashboard and upload form.
- University Admin resources are shown and managed only for the university selected at registration.
- Upload multiple PDF, PPTX, DOCX or ZIP files in the demo UI.

## Important demo limitation
This is still a browser-only frontend demo. Registration, role selection, uploads and resource records are stored/demoed in the browser; files are not permanently uploaded to a server. Do not use this demo role selector as real security. In the final Flask + MySQL application, a system-level owner must create/approve University Admin accounts, map each admin to one university, and enforce permissions on the server. The backend must store each resource with a `university_id` and only allow that university's admin to upload, edit or delete its resources.

## Suggested backend data model
- `universities(id, name, code)`
- `users(id, name, email, password_hash, role, university_id)`
- `resources(id, university_id, course_id, uploaded_by, title, description, file_path, file_type, uploaded_at, download_count)`

Suggested roles: `STUDENT`, `TEACHER`, `UNIVERSITY_ADMIN`, and optionally `SUPER_ADMIN` (system owner).


## Role permissions (updated)
- **University Admin:** only role allowed to upload, delete, and manage official resources for its own university.
- **Teacher:** can browse, search, and download published resources; cannot upload or delete.
- **Student:** can browse, search, and download published resources.
- University Admin self-registration is disabled in the sign-up form; in the real Flask/MySQL system, the system owner must create or approve Admin accounts.
- Resource categories: Question Paper, Assignment, Notes, Lab Manual, Syllabus, Timetable, College Circular, Study Material, and Other.

This is still a frontend demo. The Flask backend must enforce these permissions on every upload/delete API request; hiding buttons in JavaScript is not security.
