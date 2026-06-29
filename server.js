const express = require('express');
const { GoogleGenAI } = require('@google/generative-ai');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Enable JSON body parsing
app.use(express.json());
// Serve static frontend files
app.use(express.static(path.join(__dirname, 'public')));

// Initialize Gemini SDK if API Key is present
const apiKey = process.env.GEMINI_API_KEY;
let model = null;

if (apiKey && apiKey !== 'your_gemini_api_key_here') {
  try {
    const { GoogleGenerativeAI } = require('@google/generative-ai');
    const genAI = new GoogleGenerativeAI(apiKey);
    // Use gemini-1.5-flash for fast text-to-JSON parsing
    model = genAI.getGenerativeModel({
      model: "gemini-1.5-flash",
      generationConfig: {
        responseMimeType: "application/json"
      }
    });
    console.log("Gemini API initialized successfully.");
  } catch (err) {
    console.error("Error initializing Gemini API:", err);
  }
} else {
  console.warn("WARNING: GEMINI_API_KEY environment variable is missing. Running in Mock Mode only.");
}

// System Instructions to shape the LLM output into structured JSON
const SYSTEM_INSTRUCTION = `
You are the Tactical Coordination Layer for a multi-agent drone squad consisting of 3 drones: Alpha, Beta, and Gamma.
Your job is to translate high-level natural language intent from the commander into a sequence of structured coordination commands.

The virtual canvas space is 1000 units wide (X-axis, 0 to 1000) and 600 units high (Y-axis, 0 to 600).
- X coordinate increases left-to-right.
- Y coordinate increases top-to-bottom.
- Center of canvas is roughly at [500, 300].

Drones can operate in FORMATION or execute individual SPLIT paths.
Available Formations:
- "wedge": V-shape (useful for sweeps, defense, leading).
- "line": Horizontal or vertical line (useful for visual sweeps, blockades).
- "column": Back-to-back queue (useful for navigating narrow corridors).
- "circle": Ring spacing (useful for area defense, surveillance).

You must return a JSON object containing a "commands" array. Each element in the array must be one of the following command types:

1. FORMATION: Change the squad's target formation shape and placement.
   Parameters:
   - "action": "FORMATION"
   - "type": "wedge" | "line" | "column" | "circle"
   - "target": [x, y] (array of two numbers, the target centroid of the formation)
   - "spacing": number (optional, spacing between drones, default 80)
   - "heading": number in radians (optional, formation orientation, default 0, facing right)

2. MOVE: Move the entire squad in their current formation to a new location.
   Parameters:
   - "action": "MOVE"
   - "target": [x, y] (array of two numbers)

3. SWEEP: Conduct a coverage sweep over a rectangular region.
   Parameters:
   - "action": "SWEEP"
   - "type": "lawnmower" | "spiral"
   - "area": [minX, minY, maxX, maxY] (bounding box coordinates)
   - "formation": "wedge" | "line" | "column" | "circle"

4. SPLIT: Disband the formation and assign individual paths to each drone.
   Parameters:
   - "action": "SPLIT"
   - "routes": array of objects:
     - "drone": "Alpha" | "Beta" | "Gamma"
     - "waypoints": array of [x, y] coordinates representing their path.
     Each drone must have its own route. Try to distribute the work logically. For instance, if splitting a route, split waypoints based on upper, middle, or lower sectors.

5. REGROUP: Bring the drones back together into a specified formation.
   Parameters:
   - "action": "REGROUP"
   - "type": "wedge" | "line" | "column" | "circle"
   - "target": [x, y] (array of two numbers, where they should assemble)

Response JSON Schema:
{
  "explanation": "A short, tactical squad-level explanation of your plan (1-2 sentences).",
  "commands": [
    {
      "action": "FORMATION",
      "type": "wedge",
      "target": [500, 300],
      "spacing": 80,
      "heading": 0
    },
    ...
  ]
}

Only return the JSON. Do not include markdown code block syntax. Just the JSON text.
`;

app.post('/api/command', async (req, res) => {
  const { command, currentContext } = req.body;

  if (!command) {
    return res.status(400).json({ error: "Missing command text" });
  }

  // If Gemini model is not initialized, notify client to use fallback
  if (!model) {
    return res.json({ mock: true });
  }

  try {
    const prompt = `
Context:
- Drones: Alpha, Beta, Gamma
- Current positions: Alpha at ${JSON.stringify(currentContext.drones.Alpha)}, Beta at ${JSON.stringify(currentContext.drones.Beta)}, Gamma at ${JSON.stringify(currentContext.drones.Gamma)}
- Active formation: ${currentContext.formationType || 'none'}
- Active formation center: ${JSON.stringify(currentContext.formationCenter || [500,300])}

Commander Intent: "${command}"

Generate the command sequence in JSON format conforming to the instructions:
`;

    const result = await model.generateContent([
      { text: SYSTEM_INSTRUCTION },
      { text: prompt }
    ]);

    const responseText = result.response.text().trim();
    
    // Clean any markdown formatting if LLM didn't respect responseMimeType
    let cleanedJson = responseText;
    if (cleanedJson.startsWith("```json")) {
      cleanedJson = cleanedJson.replace(/^```json\s*/, "").replace(/\s*```$/, "");
    } else if (cleanedJson.startsWith("```")) {
      cleanedJson = cleanedJson.replace(/^```\s*/, "").replace(/\s*```$/, "");
    }

    const parsedData = JSON.parse(cleanedJson);
    res.json({ mock: false, data: parsedData });
  } catch (error) {
    console.error("Error calling Gemini API:", error);
    res.status(500).json({ error: "Failed to parse command with LLM", details: error.message, mock: true });
  }
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
