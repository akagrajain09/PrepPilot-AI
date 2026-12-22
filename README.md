# PrepPilot AI

PrepPilot AI turns a job description and a candidate profile into an interview practice plan. It suggests technical and behavioral questions, explains what each question tests, and builds a five-day study roadmap. Candidates can revisit saved plans and download a resume tailored to each role.

**[Open PrepPilot AI](https://prep-pilot-ai-inky.vercel.app/)** · [Local setup](#local-setup) · [API](#api) · [Troubleshooting](#troubleshooting)

## Try it

1. Register or sign in. Paste the job description with the role on the first line. The form accepts up to 5,000 characters.
2. Upload a text-based PDF or DOCX up to 5 MB, write a self-description, or provide both.
3. Select **Generate My Interview Strategy**. Review the estimated match score, skill gaps, practice questions, model answers, and daily tasks.
4. Open **Resume details** to optionally set a name and contact line for this download. Choose **Download Resume** to save the PDF.
5. Select **PrepPilot AI** to return to **My Recent Interview Plans**. Use **Log out** in the top-right corner to end the session.

### Example inputs

**Job description**

> **Backend Developer**
>
> Build REST APIs with Node.js and Express. Design MongoDB collections, implement authentication, and write integration tests. Experience with Docker is a plus.

**Self-description**

> I built an Express API for a campus events app and stored registrations in MongoDB. I implemented JWT authentication and wrote integration tests for sign-in. I am currently learning Docker.

## How it works

| Component | Responsibility |
| --- | --- |
| [Frontend](Frontend/src) | React, React Router, Vite, Sass, and Axios handle forms, session state, saved plans, and downloads. |
| [Backend](Backend/src) | Express authenticates requests using an HTTP-only JWT cookie. Multer receives uploads, and PDF Parse or Mammoth extracts the text. |
| [Interview generation](Backend/src/services/ai.service.js) | Gemini receives the job description and candidate text. The prompt requests five technical questions, three behavioral questions, skill gaps, a match score, and a five-day plan. |
| [Storage](Backend/src/models) | Mongoose stores accounts, interview reports, and revoked tokens in MongoDB. |
| [Resume export](Backend/src/services/resume.service.js) | PDFKit renders selectable text from the saved candidate profile. Keyword overlap with the job description helps prioritize skills and relevant work. Export runs without a browser or a second Gemini call. |

**Data and accuracy.** The backend sends extracted resume text, self-description, and job description to Gemini when creating a plan. It saves these inputs with the report in MongoDB. Use sample data when testing. Review suggested answers, scores, and the exported resume before relying on them.

## Local setup

Use Node.js 24 and npm, a running MongoDB database, and a Gemini API key. The frontend and backend have separate lockfiles. Run the following commands from the directory where you want to clone the project.

```sh
git clone https://github.com/akagrajain09/PrepPilot-AI.git
cd PrepPilot-AI
npm ci --prefix Backend
npm ci --prefix Frontend
```

### 1. Configure the backend

Create `Backend/.env`. The example uses a local MongoDB instance. For Atlas, replace `MONGO_URI` with your own connection string including the database name.

```dotenv
PORT=3000
CLIENT_URL=http://localhost:5173
MONGO_URI=mongodb://127.0.0.1:27017/preppilot
JWT_SECRET=replace_with_a_random_secret
GOOGLE_GENAI_API_KEY=replace_with_your_gemini_api_key
```

Generate a value for `JWT_SECRET` with the command below. Keep the secret and API key in the backend environment. Git ignores `Backend/.env`.

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

### 2. Point the frontend at your local API

**The frontend defaults to the deployed Render API.** To use your local database, change `baseURL` to `"http://localhost:3000"` in both Axios clients before entering any data.

- [Authentication client](Frontend/src/features/auth/services/auth.api.js)
- [Interview and resume client](Frontend/src/features/interview/services/interview.api.js)

Keep these edits local. If you change the backend port, update both addresses to match.

### 3. Start both services

Run each command in a separate terminal from the repository root.

| Service | Command | Ready when |
| --- | --- | --- |
| API | `npm run dev --prefix Backend` | The terminal prints `connected to database`. |
| Frontend | `npm run dev --prefix Frontend` | Vite serves [localhost:5173](http://localhost:5173). |

Use `localhost` consistently for the browser and API. If Vite selects another port, update `CLIENT_URL` to that exact origin and restart the backend.

## Checks

Run these commands from the repository root.

```sh
npm run lint --prefix Frontend
npm run build --prefix Frontend
node --test Backend/test/resume.test.js
```

The resume tests cover job-specific ranking, PDF text extraction, pagination, optional contact details, and report ownership. They use synthetic data and run without MongoDB or a Gemini key.

## API

The backend listens on port 3000 by default. Send the session cookie with authenticated requests. Registration and login set the cookie, and logout clears it and revokes the token.

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/auth/register` | Register with `username`, `email`, and `password`. |
| POST | `/api/auth/login` | Sign in with `email` and `password`. |
| GET | `/api/auth/get-me` | Get the signed-in user. |
| GET | `/api/auth/logout` | End the current session. |
| POST | `/api/interview/` | Create a plan using multipart fields `jobDescription`, `resume` (file), and `selfDescription`. Include at least one candidate input. |
| GET | `/api/interview/` | List the current user's plans, newest first. |
| GET | `/api/interview/report/:interviewId` | Open a saved plan. |
| POST | `/api/interview/resume/pdf/:interviewReportId` | Download a PDF for a saved plan. Optional JSON fields `name` and `contact` customize the header. |

## Deployment

| Host | Root directory | Build | Output or start command |
| --- | --- | --- | --- |
| Vercel | `Frontend` | `npm run build` | `dist` |
| Render | `Backend` | `npm ci` | `npm start` |

For a new deployment, configure the backend environment variables on Render and set `CLIENT_URL` to the Vercel origin without a trailing slash. Update both Axios clients to use the deployed API origin. [Vercel rewrites](Frontend/vercel.json) let the browser open saved plan URLs directly.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Login or registration times out after about 10 seconds | Check the backend logs for `querySrv ENOTFOUND` or `users.findOne()` timeouts. Verify the MongoDB address and cluster status. If the initial connection failed, restart the backend once the database is reachable. |
| Sign-in succeeds but a refresh returns to login | Verify both Axios clients use the same API origin, `CLIENT_URL` matches the browser origin, and the browser accepts the session cookie. |
| Resume upload has no readable text | Use a text-based PDF or DOCX, or paste the candidate details into the self-description field. |
| Interview generation fails | Check the Gemini API key and backend logs. If the model is temporarily busy, try again later. Existing plans can still export PDFs while the API and database are available. |
