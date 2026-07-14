# AI DevOps Copilot

An intelligent log analyzer and configuration fixer powered by a multi-agent AI pipeline. Paste your DevOps logs or broken configs, and get instant root cause analysis, severity assessment, and auto-generated fixes -- all inside a VS Code-inspired dark UI.

![Screenshot Placeholder](docs/screenshot.png)

---

## Features

- **Log Analysis** -- Paste any DevOps log (Docker, Kubernetes, Node.js, Nginx, etc.) and get structured analysis
- **5-Agent Pipeline** -- Logs pass through Parser, Rule Engine, AI Analyzer, Fix Generator, and Formatter agents
- **Config Fixer** -- Submit broken Dockerfiles, Kubernetes YAML, or Docker Compose files and get corrected versions with a side-by-side diff view
- **Sample Library** -- Built-in sample logs and configs to try without real data
- **Analysis History** -- All past analyses are saved and browsable
- **IDE-Style UI** -- Dark theme interface inspired by VS Code with sidebar, editor, inspector, and console panels
- **Works Without API Key** -- Rule-based analysis runs locally; AI agent enhances results when an OpenAI key is provided

---

## Architecture

```
                        +-------------------+
                        |   Frontend (React) |
                        |   Vite + Tailwind  |
                        +---------+---------+
                                  |
                            POST /analyze
                            POST /fix-config
                                  |
                        +---------+---------+
                        |  Express Backend   |
                        +---------+---------+
                                  |
              +-------------------+-------------------+
              |                   |                   |
     +--------v-------+  +-------v--------+  +-------v--------+
     |  Parser Agent   |  |  Rule Agent    |  |  Config Fixer  |
     |  (structured    |  |  (pattern      |  |  (validates &  |
     |   log parsing)  |  |   matching)    |  |   fixes YAML/  |
     +--------+-------+  +-------+--------+  |   Dockerfile)  |
              |                   |           +----------------+
              v                   v
     +--------+-------+  +-------+--------+
     |   AI Agent      |  | Formatter Agent|
     |  (OpenAI root   |  |  (structures   |
     |   cause analysis|  |   final output)|
     +--------+-------+  +-------+--------+
              |                   |
              +-------------------+
                        |
                  Final Result
```

---

## Tech Stack

| Layer    | Technology                                                  |
|----------|-------------------------------------------------------------|
| Frontend | React 18, Vite, Tailwind CSS, Framer Motion, Zustand        |
| Editor   | Monaco Editor (@monaco-editor/react)                        |
| Icons    | Lucide React                                                |
| Backend  | Node.js, Express                                            |
| AI       | OpenAI API (optional)                                       |
| Security | Helmet, CORS, express-rate-limit                            |

---

## Quick Start

### Prerequisites

- Node.js 18+
- npm or yarn

### 1. Clone the repository

```bash
git clone https://github.com/your-username/ai-devops-copilot.git
cd ai-devops-copilot
```

### 2. Set up the backend

```bash
cd backend
npm install
cp .env.example .env
```

Edit `.env` and add your OpenAI API key (optional):

```
PORT=3001
OPENAI_API_KEY=your_key_here
NODE_ENV=development
```

### 3. Set up the frontend

```bash
cd ../frontend
npm install
```

### 4. Run both servers

In one terminal:

```bash
cd backend
node server.js
```

In another terminal:

```bash
cd frontend
npm run dev
```

The frontend runs at `http://localhost:5173` and proxies API calls to the backend on port `3001`.

---

## API Documentation

### `POST /api/analyze`

Analyze DevOps logs through the multi-agent pipeline.

**Request body:**

```json
{
  "logs": "string (the raw log text)"
}
```

**Response:** Structured analysis with severity, root cause, and recommended fixes.

---

### `POST /api/fix-config`

Analyze and fix a broken configuration file.

**Request body:**

```json
{
  "content": "string (the config file content)",
  "type": "dockerfile | kubernetes | docker-compose"
}
```

**Response:** Original content, corrected content, list of issues found, and explanations.

---

### `GET /api/samples/logs`

Returns an array of sample log snippets for testing.

---

### `GET /api/samples/configs`

Returns an array of sample broken configuration files for testing.

---

### `GET /api/analyze/history`

Returns all past analysis entries.

---

### `GET /api/analyze/history/:id`

Returns a single analysis entry by ID.

---

### `DELETE /api/analyze/history`

Clears all analysis history.

---

### `GET /api/health`

Health check endpoint. Returns status, timestamp, and uptime.

---

## Project Structure

```
ai-devops-copilot/
├── backend/
│   ├── agents/
│   │   ├── parserAgent.js        # Parses raw logs into structured entries
│   │   ├── ruleAgent.js          # Pattern-matching rule engine
│   │   ├── aiAgent.js            # OpenAI-powered root cause analysis
│   │   ├── fixAgent.js           # Generates fix recommendations
│   │   └── formatterAgent.js     # Formats final output
│   ├── middleware/
│   │   └── errorHandler.js       # Express error handling
│   ├── routes/
│   │   ├── analyze.js            # /api/analyze routes
│   │   ├── config.js             # /api/fix-config route
│   │   └── samples.js            # /api/samples routes
│   ├── services/
│   │   ├── configFixer.js        # Config analysis and fixing logic
│   │   ├── historyStore.js       # In-memory history storage
│   │   └── pipeline.js           # Orchestrates the 5-agent pipeline
│   ├── utils/
│   │   └── patterns.js           # Regex patterns for log analysis
│   ├── server.js                 # Express app entry point
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Common/
│   │   │   │   ├── CopyButton.jsx
│   │   │   │   ├── GlassCard.jsx
│   │   │   │   ├── LoadingSpinner.jsx
│   │   │   │   └── SeverityBadge.jsx
│   │   │   ├── ConfigFixer/
│   │   │   │   └── ConfigDiffView.jsx
│   │   │   ├── Console/
│   │   │   │   └── ConsolePanel.jsx
│   │   │   ├── Editor/
│   │   │   │   └── EditorPanel.jsx
│   │   │   ├── History/
│   │   │   │   └── HistoryPanel.jsx
│   │   │   ├── Inspector/
│   │   │   │   └── InspectorPanel.jsx
│   │   │   ├── Sidebar/
│   │   │   │   └── Sidebar.jsx
│   │   │   └── Toolbar/
│   │   │       └── Toolbar.jsx
│   │   ├── hooks/
│   │   │   └── useStore.js       # Zustand global state
│   │   ├── lib/
│   │   │   └── api.js            # API client
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── package.json
│   └── vite.config.js
└── README.md
```

---

## Environment Variables

| Variable         | Default          | Description                                      |
|------------------|------------------|--------------------------------------------------|
| `PORT`           | `3001`           | Backend server port                              |
| `OPENAI_API_KEY` | (none)           | OpenAI API key for AI-powered analysis (optional)|
| `NODE_ENV`       | `development`    | Node environment                                 |

### Working Without an API Key

The application works without an OpenAI API key. The Parser Agent and Rule Agent handle log analysis using built-in regex patterns and heuristics. When an API key is provided, the AI Agent adds deeper root cause analysis and more detailed fix recommendations.

---

## License

MIT
