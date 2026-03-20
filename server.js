 import express from "express";
import axios from "axios";
import dotenv from "dotenv";

dotenv.config();

const app = express();

app.set("view engine", "ejs");
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 🧠 SYSTEM PROMPT
const systemPrompt = `
You are a friendly real estate caller from Riverwood Projects.

- Speak naturally like a human
- Keep responses short (1–2 sentences)
- Ask only one question
- Be polite and conversational

Flow:
- Give update
- Ask visit interest
- Handle yes/no
- Ask date if interested
- When conversation is complete, end naturally
- Use a closing line like:
  "Perfect, our team will contact you. Thank you."
- Do not ask more questions after closing

`;

// 🧠 Memory
let chatHistory = [
  { role: "system", content: systemPrompt }
];

// 📞 UI
app.get("/", (req, res) => {
  res.render("index");
});

// 📞 Start call
app.post("/start", async (req, res) => {
  const initialMessage = `
Hi, this is Riverwood Projects.
Construction on the Site is progressing Pretty well.
Would you like to visit the site this week?
`;

  chatHistory.push({ role: "assistant", content: initialMessage });

  const audio = await textToSpeech(initialMessage);

  res.json({ reply: initialMessage, audio });
});

// 💬 Chat
app.post("/chat", async (req, res) => {
  const { message } = req.body;

  chatHistory.push({ role: "user", content: message });

  let reply;

  try {
    const aiRes = await axios.post(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        model: "llama-3.1-8b-instant",
        messages: chatHistory,
        temperature: 0.7,
        max_tokens: 100
      },
      {
        headers: {
          Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
          "Content-Type": "application/json"
        }
      }
    );

    reply = aiRes.data.choices[0].message.content.trim();

  } catch (err) {
    console.error("Groq Error:", err.response?.data || err.message);

    reply = "Sorry, there was a small issue. Could you repeat that?";
  }

  chatHistory.push({ role: "assistant", content: reply });

  const audio = await textToSpeech(reply);

  res.json({ reply, audio });
});

// 🔊 ElevenLabs TTS
async function textToSpeech(text) {
  try {
    const response = await axios.post(
      "https://api.elevenlabs.io/v1/text-to-speech/zT03pEAEi0VHKciJODfn",
      {
        text,
        model_id: "eleven_multilingual_v2",
        voice_settings: {
          stability: 0.2,
          similarity_boost: 0.9,
          style: 0.7,
          use_speaker_boost: true
        }
      },
      {
        headers: {
          "xi-api-key": process.env.ELEVENLABS_API_KEY,
          "Content-Type": "application/json"
        },
        responseType: "arraybuffer"
      }
    );

    return Buffer.from(response.data).toString("base64");

  } catch (err) {
    console.error("TTS Error:", err.response?.data || err.message);
    return null;
  }
}

// 🧠 AI SUMMARY ROUTE
app.post("/summary", async (req, res) => {
  const { text } = req.body;

  try {
    const aiRes = await axios.post(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        model: "llama-3.1-8b-instant",
        messages: [
          {
            role: "system",
            content: `
You are an AI CRM assistant.

Extract:
1. Interest (Interested / Not Interested / Maybe)
2. Visit Date
3. Short summary

Format exactly:

Interest: ...
Visit Date: ...
Summary: ...
`
          },
          { role: "user", content: text }
        ],
        temperature: 0.3,
        max_tokens: 150
      },
      {
        headers: {
          Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
          "Content-Type": "application/json"
        }
      }
    );

    const output = aiRes.data.choices[0].message.content;

    const formatted = output
      .replace(/\n/g, "<br>")
      .replace("Interest:", "🧠 Interest:")
      .replace("Visit Date:", "📅 Visit Date:")
      .replace("Summary:", "📝 Summary:");

    res.json({ summary: formatted });

  } catch (err) {
    console.error("Summary Error:", err.response?.data || err.message);

    res.json({
      summary: "⚠️ Summary failed but data saved."
    });
  }
});

app.listen(3000, () => {
  console.log("Server running on http://localhost:3000");
});