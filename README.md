<div align="center">
  <img src="assets/dino.jpeg" alt="Dino OS Logo" width="150" height="150" style="border-radius: 20px;">
  
  # Dino GPT Local
  
  **A retro-cyberpunk AI terminal powered by local Ollama models.**<br>
  *Features a dynamic pixel-art dino avatar, CRT scanline effects, and a glassmorphism UI for a premium, private, and offline-first chatting experience.*
</div>

---

![Dino Chat Interface](assets/screenshot_chat.png)

## ✨ Key Features

*   🔒 **Privacy First:** Runs 100% locally and offline using [Ollama](https://ollama.com/).
*   🕹️ **Retro Aesthetic:** Immersive CRT scanline overlays, pixel typography, and a floating particle background.
*   🦖 **Dynamic Avatar:** Interactive dino mascot that dynamically changes states (Idle / Talking / Error) in real-time as the AI generates responses.
*   ⚡ **Real-time Streaming:** Smooth text generation with full Markdown formatting and code syntax support.
*   ⚙️ **Full Control:** Customizable system prompts and adjustable temperature settings for fine-tuning AI behavior.
*   🛑 **Stop Generation:** Gracefully abort generation mid-stream with a dedicated stop button.
*   💾 **Persistent History:** Auto-saved conversations stored locally in your browser with delete options.
*   📋 **Quick Copy:** One-click copy buttons for assistant messages to easily grab code and text.

## 🛠️ Technology Stack

- **Frontend:** Vanilla HTML5, CSS3 (Custom Properties, Glassmorphism, Flexbox/Grid), Vanilla JavaScript (ES6+).
- **Backend/AI:** Local [Ollama](https://ollama.com/) REST API (`http://localhost:11434`).
- **Dependencies:** [Marked.js](https://marked.js.org/) (for Markdown parsing) via CDN.

---

## 🚀 Setup & Run Instructions

### 1. Install Ollama
Download and install Ollama from [ollama.com](https://ollama.com/).

### 2. Download a Model
Open your terminal and pull a model (e.g., Llama 3 or Gemma):
```bash
ollama run llama3.2
# Or for a smaller, faster model:
ollama run gemma:2b
```
*(Wait for it to download and test it in the terminal, then you can type `/bye` to exit. The model is now available to the app).*

### 3. Serve the Web App
This is a vanilla web application, so you just need to serve the static files. You can use any local web server.

**Using Node.js (npx):**
```bash
npx serve .
```

**Using Python:**
```bash
python -m http.server 8000
```

### 4. Chat!
Open `http://localhost:3000` (or `http://localhost:8000` for Python) in your browser. Select your installed model from the dropdown on the left, and start chatting!

---

## 🔧 Troubleshooting

- **"System Offline" / Connection Issues:** Ensure Ollama is running in the background. By default, the Ollama API runs on `localhost:11434`. Note that Ollama must be allowed to accept cross-origin requests (CORS) if you are running the UI on a different port.
- **No Models Found:** You must pull at least one model using the `ollama pull <model_name>` or `ollama run <model_name>` command in your terminal.

---

## 📝 License
This project is open-source and free to use. Have fun building!
