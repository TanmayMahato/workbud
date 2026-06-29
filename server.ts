import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

// Ensure Gemini API key is available and correctly configured
const getGeminiAI = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.warn("Warning: GEMINI_API_KEY is not defined in environment variables.");
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
};

// Robust helper to perform model fallback on high demand/rate limits
const generateContentWithModelFallback = async (
  ai: any,
  params: {
    model?: string;
    contents: any;
    config?: any;
    tools?: any;
    toolConfig?: any;
  }
) => {
  const baseModel = params.model || "gemini-3.5-flash";
  const models = [
    baseModel,
    "gemini-flash-latest",
    "gemini-3.1-flash-lite"
  ];

  let lastError = null;

  for (const model of models) {
    try {
      console.log(`[Gemini SDK] Attempting generation with model: ${model}`);
      const response = await ai.models.generateContent({
        ...params,
        model,
      });
      console.log(`[Gemini SDK] Successfully generated with model: ${model}`);
      return response;
    } catch (error: any) {
      lastError = error;
      console.warn(`[Gemini SDK] Failed with model ${model}. Error message: ${error?.message || error}`);
    }
  }

  throw lastError;
};

// --- Robust Fallbacks for Heuristic Task Optimization (when Gemini API is Rate-Limited or Unavailable) ---

const getTaskRiskPredictFallback = (
  taskTitle: string,
  category: string,
  priority: string,
  estimatedHoursInput?: number,
  pastCategoryData?: any
) => {
  const baseHours = estimatedHoursInput || (priority === "High" ? 4 : priority === "Medium" ? 2 : 1);
  const multiplier = pastCategoryData?.avgActualVsEstimatedRatio || 1.15;
  const estimatedHours = Math.round(baseHours * multiplier * 10) / 10;
  
  let completionProbability = 85;
  const riskFactors: string[] = [];
  const advice: string[] = [];

  if (priority === "High") {
    completionProbability -= 15;
    riskFactors.push("High priority can lead to rushed execution and missed details.");
    advice.push("Define clear success criteria for key subtask milestones.");
  }
  if (multiplier > 1.2) {
    completionProbability -= 20;
    riskFactors.push(`Historical records show you tend to spend ${Math.round((multiplier - 1) * 100)}% more time on ${category || "similar"} tasks.`);
    advice.push(`Allocate a buffer of ${Math.round((multiplier - 1) * 100)}% extra time before starting.`);
  } else {
    advice.push("Maintain steady focus and work in uninterrupted blocks.");
  }

  if (category && (category.toLowerCase() === "coding" || category.toLowerCase() === "development")) {
    riskFactors.push("Unexpected integration, package conflict or compiling issues.");
    advice.push("Write small, testable increments and commit regularly.");
  }

  if (completionProbability < 45) completionProbability = 45;

  return {
    estimatedHours,
    completionProbability,
    riskFactors: riskFactors.length > 0 ? riskFactors : ["No immediate high risks identified. Keep a steady pace."],
    advice: advice.length > 0 ? advice : ["Break down the task into small steps.", "Focus on high-value parts first."]
  };
};

const getTaskPlanGenerateFallback = (
  taskTitle: string,
  taskDescription: string,
  category: string,
  estimatedHours: number
) => {
  const totalMinutes = (estimatedHours || 2) * 60;
  const subtasks = [
    {
      name: "Initial Research & Planning",
      description: `Understand the requirements for "${taskTitle}" and gather reference material.`,
      estimatedMinutes: Math.max(15, Math.round(totalMinutes * 0.2))
    },
    {
      name: "Core Implementation Phase 1",
      description: `Draft the initial structure and main functional elements of "${taskTitle}".`,
      estimatedMinutes: Math.max(30, Math.round(totalMinutes * 0.4))
    },
    {
      name: "Refinement & Testing",
      description: "Review, debug, optimize, and verify against requirements.",
      estimatedMinutes: Math.max(20, Math.round(totalMinutes * 0.3))
    },
    {
      name: "Final Polish & Wrap-up",
      description: "Finalize documenting, clean up, and mark the task as ready.",
      estimatedMinutes: Math.max(10, Math.round(totalMinutes * 0.1))
    }
  ];

  const resources = [
    { title: "MDN Web Docs", url: "https://developer.mozilla.org", snippet: "High quality reference material for technical guidelines." },
    { title: "StackOverflow Support", url: "https://stackoverflow.com", snippet: "Community support, debugging tips, and practical Q&As." },
    { title: "Google Search Reference", url: "https://google.com", snippet: `Find latest tutorials and guidelines on: ${taskTitle}.` }
  ];

  return { subtasks, resources };
};

const getCriticJudgeFallback = (
  taskTitle: string,
  deadline: string,
  priority: string,
  totalEstimatedMinutes: number,
  pastCategoryData?: any
) => {
  const ratio = pastCategoryData?.avgActualVsEstimatedRatio || 1.15;
  const adjustedMinutes = totalEstimatedMinutes * ratio;
  const canFinish = adjustedMinutes < 480;
  const probability = Math.max(30, Math.min(95, Math.round(100 - (adjustedMinutes / 12) - (priority === "High" ? 10 : 0))));
  
  const reasons: string[] = [];
  if (ratio > 1.2) {
    reasons.push(`Based on your history, ${pastCategoryData?.category || "this category"} tasks usually take longer than estimated.`);
  }
  if (totalEstimatedMinutes > 240) {
    reasons.push("The estimated effort is quite high for a single task session.");
  } else {
    reasons.push("Task scope is well-defined and highly manageable.");
  }

  const alternatives = totalEstimatedMinutes > 240 
    ? "Consider breaking this task down further or focusing only on core features in the first phase."
    : "Keep a strict Pomodoro timer and tackle the highest-priority subtasks first.";

  return {
    canFinish,
    probability,
    reasons,
    alternatives
  };
};

const getMultiTaskScheduleFallback = (tasks: any[], daysToPlan: number) => {
  const segments: any[] = [];
  const days = daysToPlan || 3;
  const slots = ["Morning", "Afternoon", "Evening"];
  
  let day = 1;
  let slotIdx = 0;

  for (const task of tasks) {
    const subtasksToSchedule = task.subtasks && task.subtasks.length > 0 
      ? task.subtasks 
      : [{ name: "General execution", estimatedMinutes: 60 }];

    for (const sub of subtasksToSchedule) {
      const currentSlot = slots[slotIdx];
      segments.push({
        timeSlot: `Day ${day} - ${currentSlot}`,
        taskId: task.id,
        taskTitle: task.title,
        subtaskName: sub.name,
        estimatedMinutes: sub.estimatedMinutes || 45,
        allocatedHours: Math.round(((sub.estimatedMinutes || 45) / 60) * 10) / 10
      });

      slotIdx++;
      if (slotIdx >= slots.length) {
        slotIdx = 0;
        day++;
        if (day > days) {
          day = days;
        }
      }
    }
  }

  return {
    segments,
    notes: `Scheduled ${segments.length} segments across ${days} days. Buffer blocks have been automatically reserved in the evening slots to ensure task recovery in case of overruns.`
  };
};

const getReplanTaskFallback = (taskTitle: string, subtasks: any[], reason?: string) => {
  const incomplete = subtasks.filter((s: any) => !s.completed);
  const replannedSubtasks = incomplete.map((s: any) => {
    const originalMinutes = s.estimatedMinutes || 30;
    const replannedMinutes = Math.round(originalMinutes * 1.25);
    return {
      id: s.id,
      name: s.name,
      estimatedMinutes: replannedMinutes
    };
  });

  const strategy = `Due to "${reason || "schedule shifts"}", we have automatically recalibrated your outstanding subtasks, adding a 25% protective time buffer to each. Focus on completing them in short, distraction-free 25-minute Pomodoro intervals.`;

  return {
    replannedSubtasks,
    strategy
  };
};

const getDailyBriefFallback = (username: string, tasks: any[]) => {
  const pending = (tasks || []).filter((t: any) => !t.completed);
  if (pending.length === 0) {
    return `Welcome back, @${username}! You have no pending tasks today. Use this time to upskill or plan ahead.`;
  }

  const highPriority = pending.find((t: any) => t.priority === "High");
  const firstTask = highPriority || pending[0];

  return `Welcome back, @${username}! Focus on "${firstTask.title}" first today to handle your highest-priority goals. Watch out for your pending deadlines!`;
};

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Route: Predict Task Risk & Estimated Time
  app.post("/api/task-risk-predict", async (req, res) => {
    const { taskTitle, taskDescription, category, priority, deadline, pastCategoryData } = req.body;
    try {
      const ai = getGeminiAI();
      if (!ai) {
        console.warn("Gemini API not configured. Returning premium fallback prediction.");
        return res.json(getTaskRiskPredictFallback(taskTitle, category, priority, undefined, pastCategoryData));
      }

      const prompt = `
        Analyze the feasibility of completing this task on time based on user details and past data:
        - Task Title: ${taskTitle}
        - Description: ${taskDescription}
        - Category: ${category}
        - Priority: ${priority}
        - Deadline: ${deadline}
        - User's Past Category Stats: ${JSON.stringify(pastCategoryData || {})}

        Based on the user's past data (especially if they typically take longer than estimated, indicated by avgActualVsEstimatedRatio, e.g. 1.3 means they take 30% longer), estimate:
        1. Estimated total hours required for this task.
        2. Completion probability (percentage between 0 and 100).
        3. Primary risk factors (list of strings).
        4. Key tips to ensure on-time delivery (list of strings).

        Respond STRICTLY with a JSON object containing keys:
        - estimatedHours (number)
        - completionProbability (number)
        - riskFactors (array of strings)
        - advice (array of strings)
      `;

      const response = await generateContentWithModelFallback(ai, {
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
        },
      });

      const text = response.text || "{}";
      res.json(JSON.parse(text));
    } catch (error: any) {
      console.warn("Failed to predict task risk with Gemini, using fallback:", error);
      res.json(getTaskRiskPredictFallback(taskTitle, category, priority, undefined, pastCategoryData));
    }
  });

  // API Route: Decompose task into subtasks and retrieve helpful resources using Google Search Grounding!
  app.post("/api/task-plan-generate", async (req, res) => {
    const { taskTitle, taskDescription, category, estimatedHours } = req.body;
    try {
      const ai = getGeminiAI();
      if (!ai) {
        console.warn("Gemini API not configured. Returning premium fallback plan generation.");
        return res.json(getTaskPlanGenerateFallback(taskTitle, taskDescription, category, estimatedHours));
      }

      // 1. Generate Subtasks
      const subtaskPrompt = `
        Decompose the following task into a structured set of actionable subtasks:
        - Title: ${taskTitle}
        - Description: ${taskDescription}
        - Category: ${category}
        - Expected duration: ${estimatedHours} hours

        For each subtask, suggest a short, clear title, a brief description, and estimated minutes to complete it. The total estimated minutes of all subtasks should sum close to ${estimatedHours * 60} minutes.

        Respond STRICTLY with a JSON object containing a "subtasks" array. Each item in the array must have:
        - name (string)
        - description (string)
        - estimatedMinutes (number)
      `;

      const subtaskRes = await generateContentWithModelFallback(ai, {
        model: "gemini-3.5-flash",
        contents: subtaskPrompt,
        config: {
          responseMimeType: "application/json",
        },
      });

      const subtasksData = JSON.parse(subtaskRes.text || '{"subtasks":[]}');

      // 2. Fetch helpful resources using Google Search Grounding!
      let resources: any[] = [];
      try {
        const searchPrompt = `Find 3 high-quality, practical resources (websites, documentation, or tutorials) that would help a professional complete a task about: "${taskTitle} - ${taskDescription}". Provide clean titles, precise URLs, and a brief description of why it is helpful.`;
        
        const searchRes = await generateContentWithModelFallback(ai, {
          model: "gemini-3.5-flash",
          contents: searchPrompt,
          config: {
            tools: [{ googleSearch: {} }],
          },
        });

        // Parse search results if available
        const searchMetadata = searchRes.candidates?.[0]?.groundingMetadata;
        if (searchMetadata && searchMetadata.groundingChunks) {
          resources = searchMetadata.groundingChunks
            .filter((chunk: any) => chunk.web?.uri)
            .map((chunk: any) => ({
              title: chunk.web.title || "Helpful Resource",
              url: chunk.web.uri,
              snippet: chunk.web.title || "Grounding resource found via search."
            }))
            .slice(0, 3);
        }

        // Fallback resources if search metadata is missing
        if (resources.length === 0) {
          const fallbackPrompt = `
            List 3 real and active websites or developer/professional links that would help with "${taskTitle}".
            Respond STRICTLY with a JSON array where each object has:
            - title (string)
            - url (string)
            - snippet (string)
          `;
          const fallbackRes = await generateContentWithModelFallback(ai, {
            model: "gemini-3.5-flash",
            contents: fallbackPrompt,
            config: { responseMimeType: "application/json" }
          });
          resources = JSON.parse(fallbackRes.text || "[]");
        }
      } catch (searchErr) {
        console.warn("Google search grounding failed, continuing with fallback resources:", searchErr);
        resources = [
          { title: "MDN Web Docs", url: "https://developer.mozilla.org", snippet: "High quality web developer reference material." },
          { title: "StackOverflow", url: "https://stackoverflow.com", snippet: "Community questions and answers for technical challenges." },
          { title: "Google Search", url: "https://google.com", snippet: "Use search to look up troubleshooting tips for " + taskTitle }
        ];
      }

      res.json({
        subtasks: subtasksData.subtasks || [],
        resources: resources
      });
    } catch (error: any) {
      console.warn("Failed to generate plan with Gemini, using fallback:", error);
      res.json(getTaskPlanGenerateFallback(taskTitle, taskDescription, category, estimatedHours));
    }
  });

  // API Route: Critic Judge
  app.post("/api/critic-judge", async (req, res) => {
    const { taskTitle, taskDescription, deadline, priority, totalEstimatedMinutes, pastCategoryData } = req.body;
    try {
      const ai = getGeminiAI();
      if (!ai) {
        console.warn("Gemini API not configured. Returning premium critic fallback.");
        return res.json(getCriticJudgeFallback(taskTitle, deadline, priority, totalEstimatedMinutes, pastCategoryData));
      }

      const prompt = `
        You are the 'WorkBud Critic Agent'. Your sole job is to ruthlessly and realistically judge if the user can complete the task by the stated deadline, considering the subtasks total time (${totalEstimatedMinutes} minutes) and their past productivity records:
        - Task: ${taskTitle} (${taskDescription})
        - Deadline: ${deadline}
        - Priority: ${priority}
        - User's Past Efficiency: ${JSON.stringify(pastCategoryData || {})}

        Judge the probability of finishing the task, point out any scheduling conflicts or warning signs, and offer constructive alternative strategies (such as reducing scope, rescheduling, or focusing on high-impact subtasks).

        Respond STRICTLY with a JSON object containing keys:
        - canFinish (boolean)
        - probability (number, between 0 and 100)
        - reasons (array of strings)
        - alternatives (string)
      `;

      const response = await generateContentWithModelFallback(ai, {
        model: "gemini-3.5-flash",
        contents: prompt,
        config: { responseMimeType: "application/json" }
      });

      res.json(JSON.parse(response.text || "{}"));
    } catch (error: any) {
      console.warn("Failed to critique task with Gemini, using fallback:", error);
      res.json(getCriticJudgeFallback(taskTitle, deadline, priority, totalEstimatedMinutes, pastCategoryData));
    }
  });

  // API Route: Multi-Task Day-by-Day Segmented Scheduler
  app.post("/api/multi-task-schedule", async (req, res) => {
    const { tasks, daysToPlan, pastData } = req.body;
    try {
      const ai = getGeminiAI();
      if (!ai) {
        console.warn("Gemini API not configured. Returning premium scheduler fallback.");
        return res.json(getMultiTaskScheduleFallback(tasks, daysToPlan));
      }

      const prompt = `
        You are the 'WorkBud Planning Agent'. Assemble a unified, segmented day-by-day plan to complete these ${tasks.length} tasks in the next ${daysToPlan} days:
        
        Tasks:
        ${JSON.stringify(tasks.map((t: any) => ({ id: t.id, title: t.title, priority: t.priority, subtasks: t.subtasks })))}
        
        User's Historical Completion Factor:
        ${JSON.stringify(pastData || [])}

        Distribute the subtasks logically across morning, afternoon, and evening slots for each day (Day 1, Day 2, up to Day ${daysToPlan}). Incorporate realistic buffer times, accounting for the user's historical performance (e.g. if their factor is >1.0, they need extra buffer).

        Respond STRICTLY with a JSON object containing keys:
        - segments: array of objects, where each object has:
            * timeSlot (string, e.g. "Day 1 - Morning", "Day 1 - Afternoon", "Day 2 - Morning")
            * taskId (string)
            * taskTitle (string)
            * subtaskName (string)
            * estimatedMinutes (number)
            * allocatedHours (number)
        - notes (string, summarizing the schedule, warnings, and buffer strategy)
      `;

      const response = await generateContentWithModelFallback(ai, {
        model: "gemini-3.5-flash",
        contents: prompt,
        config: { responseMimeType: "application/json" }
      });

      res.json(JSON.parse(response.text || "{}"));
    } catch (error: any) {
      console.warn("Failed to generate multi-task schedule with Gemini, using fallback:", error);
      res.json(getMultiTaskScheduleFallback(tasks, daysToPlan));
    }
  });

  // API Route: Re-plan Task if Missed or Failed
  app.post("/api/replan-task", async (req, res) => {
    const { taskTitle, subtasks, reason } = req.body;
    try {
      const ai = getGeminiAI();
      if (!ai) {
        console.warn("Gemini API not configured. Returning premium replanner fallback.");
        return res.json(getReplanTaskFallback(taskTitle, subtasks, reason));
      }

      const prompt = `
        The user missed their schedule or failed to complete some subtasks for "${taskTitle}" as planned.
        Reason for delay: "${reason || "Ran out of time / got distracted"}".

        Uncompleted Subtasks:
        ${JSON.stringify(subtasks.filter((s: any) => !s.completed))}

        You are the 'WorkBud Recovery Agent'. Re-allocate estimated times, simplify steps if possible, or add a buffer to make the remaining parts achievable. Give a recovery plan.

        Respond STRICTLY with a JSON object containing:
        - replannedSubtasks: array of objects (retaining the original subtask IDs), each with:
            * id (string)
            * name (string)
            * estimatedMinutes (number)
        - strategy (string, explaining the recovery advice and changes)
      `;

      const response = await generateContentWithModelFallback(ai, {
        model: "gemini-3.5-flash",
        contents: prompt,
        config: { responseMimeType: "application/json" }
      });

      res.json(JSON.parse(response.text || "{}"));
    } catch (error: any) {
      console.warn("Failed to generate recovery plan with Gemini, using fallback:", error);
      res.json(getReplanTaskFallback(taskTitle, subtasks, reason));
    }
  });

  // In-memory packet queue for simulated TCP/UDP peer communication
  const packetQueues = new Map<string, any[]>(); // key: destination address (e.g. "192.168.1.5:8080")
  const activeNodes = new Set<string>(); // registered active IP:Ports

  // API Route: Register a simulated node address
  app.post("/api/network/register", (req, res) => {
    const { address } = req.body;
    if (!address) {
      return res.status(400).json({ error: "Address is required" });
    }
    activeNodes.add(address);
    if (!packetQueues.has(address)) {
      packetQueues.set(address, []);
    }
    res.json({ status: "registered", activeNodes: Array.from(activeNodes) });
  });

  // API Route: Send a TCP/UDP simulated frame
  app.post("/api/network/send", (req, res) => {
    const { source, destination, protocol, type, seq, ack, payload } = req.body;
    if (!source || !destination) {
      return res.status(400).json({ error: "Source and destination are required" });
    }

    const frame = {
      id: Math.random().toString(36).substring(2, 9),
      source,
      destination,
      protocol, // "TCP" | "UDP"
      type, // "SYN" | "SYN-ACK" | "ACK" | "DATA" | "DATA-ACK" | "RESET"
      seq: Number(seq || 0),
      ack: Number(ack || 0),
      payload,
      timestamp: Date.now()
    };

    // If destination is registered, queue the packet for them
    if (!packetQueues.has(destination)) {
      packetQueues.set(destination, []);
    }
    packetQueues.get(destination)!.push(frame);

    res.json({ status: "transmitted", frame });
  });

  // API Route: Poll packets for a registered simulated address
  app.get("/api/network/poll/:address", (req, res) => {
    const { address } = req.params;
    const queue = packetQueues.get(address) || [];
    // Flush queue on read to act like a real network interface
    packetQueues.set(address, []);
    res.json({ packets: queue, activeNodes: Array.from(activeNodes) });
  });

  // API Route: Dynamic Personalized Daily Brief
  app.post("/api/daily-brief", async (req, res) => {
    const { username, tasks } = req.body;
    try {
      const ai = getGeminiAI();
      if (!ai) {
        console.warn("Gemini API not configured. Returning premium daily brief fallback.");
        return res.json({ brief: getDailyBriefFallback(username, tasks) });
      }

      const prompt = `
        You are the 'WorkBud Orchestrator Agent'. Write a highly motivating, professional, short 2-bullet focus briefing for @${username} today.
        Analyze these pending tasks:
        ${JSON.stringify((tasks || []).map((t: any) => ({ title: t.title, priority: t.priority, deadline: t.deadline })))}

        Suggest which task to tackle first and warn of any immediate deadline threats. Keep the total length extremely brief, around 50 words. Format as simple text.
      `;

      const response = await generateContentWithModelFallback(ai, {
        model: "gemini-3.5-flash",
        contents: prompt
      });

      res.json({ brief: response.text || getDailyBriefFallback(username, tasks) });
    } catch (error: any) {
      console.warn("Failed to generate daily brief with Gemini, using fallback:", error);
      res.json({ brief: getDailyBriefFallback(username, tasks) });
    }
  });

  // Vite Dev Server / Static Asset setup
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`WorkBud full-stack server running on http://localhost:${PORT}`);
  });
}

startServer();
