# 🎓 AetherEd Intelligence
### AI-Powered Education & Career Intelligence Platform

**AetherEd Intelligence** is an AI-powered educational ecosystem designed to transform traditional student management into a personalized, intelligent and data-driven experience.

The platform connects academic performance, student management, career guidance, personalized learning and AI-powered assistance through a unified **Student Digital Twin** architecture.

---

## 🚀 Key Features

### 1. AI Admission Assistant
- Intelligent admission guidance.
- Document-based question answering.
- Admission eligibility and outcome simulation.
- English and Hindi support.

### 2. Smart Student Management
- Student registration and enrollment.
- Attendance and academic records.
- Marks and fee management.
- Early academic risk detection.
- Student intervention recommendations.

### 3. Student Performance Prediction
- Academic performance forecasting.
- Feature importance analysis.
- What-if scenario simulation.
- Bias and fairness monitoring.

### 4. AI Resume Analyzer
- PDF and DOCX resume analysis.
- Resume improvement suggestions.
- Job description keyword matching.
- Skill gap identification.

### 5. Career Recommendation Engine
- Personalized career recommendations.
- Skill gap analysis.
- Career suitability assessment.
- Future career resilience insights.

### 6. Personalized Learning Paths
- Adaptive learning schedules.
- Personalized daily and weekly plans.
- Interactive mastery quizzes.
- Learning progress tracking.

### 7. AI Interview Assistant
- Technical and HR interview preparation.
- Behavioural interview practice.
- Resume-based mock interviews.
- Interview performance feedback.

---

## 🧠 Student Digital Twin

The Student Digital Twin acts as the central intelligence layer of the platform.

It connects student information across different modules to create a continuously updated student profile.

**Example workflows:**

- Resume Upload → Skill Extraction → Career Recommendations.
- Attendance Update → Risk Detection → Intervention Suggestions.
- Marks Update → Performance Prediction → Academic Insights.
- Interview Practice → Skill Gap Detection → Personalized Learning.

---

## 🛠️ Technology Stack

| Technology | Purpose |
|---|---|
| React 19 | Frontend development |
| TypeScript | Type safety |
| Tailwind CSS v4 | UI styling |
| Node.js | Backend runtime |
| Express.js | REST API |
| Google Gemini API | AI-powered features |
| Recharts | Data visualization |
| Lucide React | Icons |
| Vite | Development and build tool |

---

## 📂 Project Structure

```text
AetherEd-Intelligence/
│
├── src/
│   ├── assets/
│   ├── components/
│   ├── services/
│   ├── types/
│   ├── App.tsx
│   ├── main.tsx
│   └── index.css
│
├── server/
│   ├── ai.ts
│   ├── auth.ts
│   ├── db.ts
│   ├── intelligence.ts
│   ├── routes.ts
│   └── seedData.ts
│
├── server.ts
├── package.json
├── vite.config.ts
├── tsconfig.json
├── .env.example
└── README.md
```

---

## ⚙️ Installation & Setup

### Prerequisites

- Node.js
- npm
- Git
- Google Gemini API key (for AI-powered features)

### Step 1: Clone the repository

```bash
git clone https://github.com/ansarisaifullah068-beep/ATHERED.git
```

### Step 2: Navigate to the project folder

```bash
cd ATHERED/aethered-project
```

### Step 3: Install dependencies

```bash
npm install
```

### Step 4: Configure environment variables

Create a `.env` file in the project directory.

```env
GEMINI_API_KEY=your_gemini_api_key
APP_URL=http://localhost:3000
PORT=3000
```

Never upload your actual `.env` file or API keys to GitHub.

### Step 5: Start the application

```bash
npm run dev
```

Open your browser:

```text
http://localhost:3000
```

---

## 🏗️ Build & Development

Type-check the project:

```bash
npm run lint
```

Build the frontend:

```bash
npm run build
```

Start the production server:

```bash
npm start
```

---

## 🔐 Security & Data Management

- Server-side authentication.
- Password hashing.
- Role-based access control.
- Server-side AI API integration.
- User AI-consent controls.

**Note:** The current development version uses file-based JSON persistence. A persistent production database and production hosting configuration are required before handling real student information.

---

## 🎯 Project Vision

Our vision is to build an intelligent education ecosystem where every student receives personalized academic insights, career guidance and learning recommendations.

AetherEd aims to bridge the gap between education, skills and employability through artificial intelligence.

---

## 🔮 Future Scope

- Cloud-based database integration.
- Production-ready deployment.
- Advanced predictive analytics.
- Institutional dashboard integration.
- Improved AI-driven student recommendations.
- Scalable multi-institution support.

---

## 👨‍💻 Project Repository

**GitHub:** https://github.com/ansarisaifullah068-beep/ATHERED

---

### Built with ❤️ using React, TypeScript, Node.js and Google Gemini AI.

*Empowering students. Connecting education. Building smarter futures.*
