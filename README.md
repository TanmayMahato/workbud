#  WorkBud — The Ultimate Intelligent Focus Suite

WorkBud is a premium, full-stack, AI-powered productivity workspace designed to eliminate distractions and help you achieve deep, focused work. It blends an **Intelligent Pomodoro Engine**, a **Step-by-Step Task Planner**, and an **Immersive YouTube-powered Scenery Player** into a single cohesive, high-performance interface.

---

##  Guided Tour & Interface

### 1. Immersive Focus Suite
*A beautiful minimalist focus chamber featuring a circular Pomodoro timer, integrated task breakdown checklists, and a live synchronized ambient video stream.*

![WorkBud Focus Suite](./src/assets/images/focus_screenshot_1782738111926.png)

### 2. Task Planner & AI Goal Assistant
*Formulate goals, break complex milestones into bite-sized actionable focus blocks, and get real-time strategic productivity guidance directly from the AI.*

![WorkBud Task Planner](./src/assets/images/planner_screenshot_1782738129482.png)

---

##  Features at a Glance

###  Responsive Pomodoro & Clock Layouts
- **Focused Simplicity**: When the video stream is set to `OFF`, the circular Pomodoro focus block centers perfectly in the screen with a wide, cinematic layout.
- **Side-by-Side Mode**: When background video is turned `ON`, the suite dynamically morphs into a side-by-side bento layout with the Pomodoro on the left, your chosen stream in the center, and your subtask tracker on the right.

###  Immersive Ambiance & Custom YouTube Scenery
- Includes 6 pre-configured high-fidelity study and ambiance video backdrops:
  - **Study Fireplace Cabin** 
  - **Rainy Night Café** 
  - **Cosmic Deep Space** 
  - **Zen Pond Waterfall** 
  - **Classic Lofi Girl Study** 
  - **Smooth Jazz Lounge** 
- **Paste Your Own Scenery**: Have a favorite 24/7 lofi livestream or ambient nature video? Easily paste any YouTube video URL or ID to immediately add it to your custom scenery rotation (fully persisted in your local workspace browser storage!).

###  Tactical Panic Compression (Sprint Mode)
- Feeling overwhelmed? Activate **Panic Mode** to trigger an automated AI-driven task decomposition. 
- It compresses intimidating work packages into bite-sized, high-intensity **15-minute sprints** to build immediate momentum and defeat procrastination.

###  Smart Focus Step Progression
- Track subtasks and milestones in real-time alongside your Pomodoro.
- Fluid status checkboxes, custom hour estimators, and high-contrast progress trackers.

---

##  Technology Stack

- **Frontend**: [React 18](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/) (type-safe, componentized architecture)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/) (fully responsive mobile-to-desktop design, custom themes)
- **Animations**: [Motion](https://motion.dev/) (fluid layout transitions, elegant fading entries, and modular spring animations)
- **Icons**: [Lucide React](https://lucide.dev/)
- **Backend & AI Proxy**: [Express](https://expressjs.com/) server running on Node.js, proxying the **Gemini 2.5/3.5 models** via `@google/genai` (maintaining total API key security).

---

##  Quick Start Guide

### Prerequisites
Make sure you have [Node.js](https://nodejs.org/) installed on your machine.

### 1. Install Dependencies
```bash
npm install
```

### 2. Set Up Environment Variables
Create a `.env` file in your root directory and add your Gemini API Key:
```env
GEMINI_API_KEY=your_gemini_api_key_here
```

### 3. Run the Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser to experience **WorkBud**.

### 4. Build for Production
To bundle and compile both the client-side single-page application (Vite) and the server-side proxy (esbuild CJS bundle):
```bash
npm run build
npm start
```

---

##  How to Use WorkBud

1. **Set Your Focus Target**: Input your core goal or select an active task from your workspace.
2. **Configure Your Setting**: 
   - Click the **Scenery select** dropdown in the header to switch visual backdrops.
   - Click the **Video On/Off Toggle** to activate/deactivate the live ambient YouTube window.
   - Toggle audio to play the lofi sounds directly.
3. **Add Custom Streams**: 
   - Click the **`+` icon** next to the Scenery dropdown.
   - Enter a name (e.g., "Cyberpunk Lofi Bar") and paste your favorite YouTube video link.
   - Click **Add Scenery** and watch your custom background instantly load!
4. **Trigger Panic Mode**: If a deadline is looming or you're stuck, use the panic action to compress your task into 15-minute intervals.

---

*Crafted for productivity enthusiasts, designed with complete aesthetic control.* 
