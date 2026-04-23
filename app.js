/**
 * DINO OS — Main Application Logic
 * All 13 improvements integrated.
 */
document.addEventListener('DOMContentLoaded', () => {

    // ================================================================
    //  DOM References
    // ================================================================
    const connectionDot    = document.getElementById('connection-dot');
    const connectionText   = document.getElementById('connection-text');
    const modelSelect      = document.getElementById('model-select');
    const modelSkeleton    = document.getElementById('model-skeleton');
    const newChatBtn       = document.getElementById('new-chat-btn');
    const historyList      = document.getElementById('history-list');

    // Avatar
    const avatarContainer  = document.getElementById('avatar-container');
    const avatarFrame      = document.getElementById('avatar-frame');
    const dinoIdle         = document.getElementById('dino-idle');
    const dinoTalking      = document.getElementById('dino-talking');
    const dinoError        = document.getElementById('dino-error');
    const dinoFallback     = document.getElementById('dino-fallback');

    // Chat
    const welcomeScreen    = document.getElementById('welcome-screen');
    const chatMessages     = document.getElementById('chat-messages');
    const chatForm         = document.getElementById('chat-form');
    const chatInput        = document.getElementById('chat-input');
    const sendBtn          = document.getElementById('send-btn');
    const stopBtn          = document.getElementById('stop-btn');
    const suggestionChips  = document.getElementById('suggestion-chips');

    // Settings (#6)
    const systemPromptInput = document.getElementById('system-prompt-input');
    const temperatureSlider = document.getElementById('temperature-slider');
    const tempValueDisplay  = document.getElementById('temp-value');

    // ================================================================
    //  State
    // ================================================================
    const ollama           = new OllamaClient();
    let isConnected        = false;
    let isGenerating       = false;
    let currentConversation = [];
    let savedChats         = JSON.parse(localStorage.getItem('dino_chats')) || [];
    let currentChatId      = null;

    const AVATAR_STATE = { IDLE: 'idle', TALKING: 'talking', ERROR: 'error' };

    // ================================================================
    //  Marked.js config
    // ================================================================
    marked.setOptions({ breaks: true, gfm: true, headerIds: false });

    // ================================================================
    //  Floating Particles (Canvas)  — improvement #9
    // ================================================================
    function initParticles() {
        const canvas = document.getElementById('particles-canvas');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');

        let particles = [];
        const PARTICLE_COUNT = 60;

        function resize() {
            canvas.width  = window.innerWidth;
            canvas.height = window.innerHeight;
        }
        resize();
        window.addEventListener('resize', resize);

        function createParticle() {
            return {
                x: Math.random() * canvas.width,
                y: Math.random() * canvas.height,
                vx: (Math.random() - 0.5) * 0.3,
                vy: (Math.random() - 0.5) * 0.3,
                r: Math.random() * 2 + 0.5,
                alpha: Math.random() * 0.35 + 0.05
            };
        }

        for (let i = 0; i < PARTICLE_COUNT; i++) particles.push(createParticle());

        function draw() {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            for (const p of particles) {
                p.x += p.vx;
                p.y += p.vy;
                if (p.x < 0) p.x = canvas.width;
                if (p.x > canvas.width) p.x = 0;
                if (p.y < 0) p.y = canvas.height;
                if (p.y > canvas.height) p.y = 0;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
                ctx.fillStyle = `rgba(6, 182, 212, ${p.alpha})`;
                ctx.fill();
            }
            requestAnimationFrame(draw);
        }
        draw();
    }
    initParticles();

    // ================================================================
    //  Temperature slider live update (#6)
    // ================================================================
    temperatureSlider.addEventListener('input', () => {
        tempValueDisplay.textContent = temperatureSlider.value;
    });

    // ================================================================
    //  Initialization
    // ================================================================
    async function init() {
        renderHistory();
        showWelcome();
        await checkSystem();
        setInterval(checkSystem, 10000);
    }

    async function checkSystem() {
        const wasConnected = isConnected;
        isConnected = await ollama.checkConnection();

        if (isConnected) {
            connectionDot.className = 'dot connected';
            connectionText.textContent = 'System Online';
            chatInput.disabled = isGenerating;
            sendBtn.disabled = isGenerating || !chatInput.value.trim();

            if (!wasConnected) {
                await loadModels();
                setAvatarState(AVATAR_STATE.IDLE);
            }
        } else {
            connectionDot.className = 'dot disconnected';
            connectionText.textContent = 'System Offline';
            modelSelect.disabled = true;
            chatInput.disabled = true;
            sendBtn.disabled = true;

            if (wasConnected) {
                addSystemMessage("⚠ Lost connection to Ollama at localhost:11434");
                setAvatarState(AVATAR_STATE.ERROR);
            } else if (!wasConnected) {
                // First load, not yet connected — show fallback
                setAvatarState(AVATAR_STATE.ERROR);
            }
        }
    }

    // ================================================================
    //  Model Loading  (with skeleton #13)
    // ================================================================
    async function loadModels() {
        // Show skeleton, hide select
        modelSelect.style.display = 'none';
        modelSkeleton.style.display = 'block';

        try {
            const models = await ollama.listModels();
            modelSelect.innerHTML = '';

            if (models.length === 0) {
                const opt = document.createElement('option');
                opt.value = '';
                opt.textContent = 'No models found';
                modelSelect.appendChild(opt);
                modelSelect.disabled = true;
                addSystemMessage("Connected, but no models found. Run `ollama run <model>` in your terminal.");
            } else {
                models.forEach(model => {
                    const opt = document.createElement('option');
                    opt.value = model.name;
                    opt.textContent = model.name;
                    modelSelect.appendChild(opt);
                });
                modelSelect.disabled = false;
            }
        } catch (error) {
            console.error("Failed to load models", error);
        } finally {
            modelSkeleton.style.display = 'none';
            modelSelect.style.display = '';
        }
    }

    // ================================================================
    //  Welcome Screen  (#4)
    // ================================================================
    function showWelcome() {
        welcomeScreen.style.display = 'flex';
        chatMessages.style.display  = 'none';
    }

    function hideWelcome() {
        welcomeScreen.style.display = 'none';
        chatMessages.style.display  = 'flex';
    }

    // ================================================================
    //  Avatar State Machine  (#1 — fixed with version counter)
    // ================================================================
    let avatarStateVersion = 0;

    function setAvatarState(state) {
        const myVersion = ++avatarStateVersion;

        // Pause both videos first
        dinoIdle.pause();
        dinoTalking.pause();

        // Hide all media
        dinoIdle.classList.remove('active');
        dinoTalking.classList.remove('active');
        dinoError.classList.remove('active');
        dinoFallback.classList.remove('active');

        // Reset frame & container classes
        avatarFrame.className = 'avatar-frame';
        avatarContainer.className = 'avatar-container';

        switch(state) {
            case AVATAR_STATE.IDLE:
                dinoIdle.classList.add('active');
                dinoIdle.currentTime = 0;
                dinoIdle.play().catch(() => {
                    // Only modify DOM if this is still the current state
                    if (avatarStateVersion === myVersion) {
                        dinoIdle.classList.remove('active');
                        dinoFallback.classList.add('active');
                    }
                });
                break;

            case AVATAR_STATE.TALKING:
                dinoTalking.classList.add('active');
                avatarFrame.classList.add('generating');
                avatarContainer.classList.add('generating');
                dinoTalking.currentTime = 0;
                dinoTalking.play().catch(() => {
                    if (avatarStateVersion === myVersion) {
                        dinoTalking.classList.remove('active');
                        dinoFallback.classList.add('active');
                    }
                });
                break;

            case AVATAR_STATE.ERROR:
                dinoError.classList.add('active');
                avatarFrame.classList.add('error');
                avatarContainer.classList.add('error');
                break;
        }
    }

    // ================================================================
    //  Helpers
    // ================================================================
    function scrollToBottom() {
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    function formatTime(ts) {
        const d = ts ? new Date(ts) : new Date();
        return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }

    // ================================================================
    //  Message Builder  (#7 copy  #8 timestamp)
    // ================================================================
    function createMessageElement(role, content, timestamp) {
        const msgDiv = document.createElement('div');
        msgDiv.className = `message ${role}`;

        // Header row: timestamp + copy button
        if (role !== 'system') {
            const headerDiv = document.createElement('div');
            headerDiv.className = 'message-header';

            const timeSpan = document.createElement('span');
            timeSpan.textContent = formatTime(timestamp);
            headerDiv.appendChild(timeSpan);

            if (role === 'assistant' && content) {
                const copyBtn = document.createElement('button');
                copyBtn.className = 'copy-btn';
                copyBtn.textContent = '⧉ Copy';
                copyBtn.addEventListener('click', () => {
                    navigator.clipboard.writeText(content).then(() => {
                        copyBtn.textContent = '✓ Copied!';
                        setTimeout(() => { copyBtn.textContent = '⧉ Copy'; }, 1500);
                    });
                });
                headerDiv.appendChild(copyBtn);
            }

            msgDiv.appendChild(headerDiv);
        }

        const contentDiv = document.createElement('div');
        contentDiv.className = 'message-content';

        if (role === 'system') {
            contentDiv.innerHTML = `<p>${content}</p>`;
        } else if (role === 'user') {
            contentDiv.textContent = content;
        } else if (content) {
            contentDiv.innerHTML = marked.parse(content);
        }

        msgDiv.appendChild(contentDiv);
        return { msgDiv, contentDiv };
    }

    function addSystemMessage(text) {
        hideWelcome();
        const { msgDiv } = createMessageElement('system', text);
        chatMessages.appendChild(msgDiv);
        scrollToBottom();
    }

    function appendMessage(role, content) {
        hideWelcome();
        const ts = Date.now();
        const { msgDiv } = createMessageElement(role, content, ts);
        chatMessages.appendChild(msgDiv);
        scrollToBottom();

        currentConversation.push({ role, content, ts });
        saveCurrentChat();
    }

    // ================================================================
    //  Chat Handling  (#2 stop button)
    // ================================================================
    async function handleSubmission(e) {
        if (e) e.preventDefault();
        if (!isConnected || isGenerating) return;

        const text = chatInput.value.trim();
        if (!text) return;

        const activeModel = modelSelect.value;
        if (!activeModel) {
            addSystemMessage("Error: No model selected.");
            return;
        }

        // Lock UI
        chatInput.value = '';
        chatInput.style.height = 'auto';
        chatInput.disabled = true;
        sendBtn.style.display = 'none';
        stopBtn.style.display = 'flex';
        isGenerating = true;

        // User message
        appendMessage('user', text);

        // Build messages array for the API
        const apiMessages = [];

        // Prepend system prompt if set (#6)
        const sysPrompt = systemPromptInput.value.trim();
        if (sysPrompt) {
            apiMessages.push({ role: 'system', content: sysPrompt });
        }

        // Add conversation history (only user/assistant messages)
        currentConversation.forEach(m => {
            if (m.role === 'user' || m.role === 'assistant') {
                apiMessages.push({ role: m.role, content: m.content });
            }
        });

        // Prep assistant bubble
        hideWelcome();
        const ts = Date.now();
        const { msgDiv, contentDiv } = createMessageElement('assistant', '', ts);
        contentDiv.innerHTML = `
            <div class="typing-indicator">
                <div class="typing-dot"></div>
                <div class="typing-dot"></div>
                <div class="typing-dot"></div>
            </div>`;
        chatMessages.appendChild(msgDiv);
        scrollToBottom();

        setAvatarState(AVATAR_STATE.TALKING);

        let fullResponse = '';
        let isFirstChunk = true;

        try {
            const temp = parseFloat(temperatureSlider.value);
            await ollama.chatStream(
                activeModel,
                apiMessages,
                (chunk) => {
                    if (isFirstChunk) {
                        contentDiv.innerHTML = '';
                        isFirstChunk = false;
                    }
                    fullResponse += chunk;
                    contentDiv.innerHTML = marked.parse(fullResponse);
                    scrollToBottom();
                },
                { temperature: temp }
            );

            // Final: save & add copy button retroactively
            currentConversation.push({ role: 'assistant', content: fullResponse, ts });
            saveCurrentChat();

            // Add copy button to header
            const header = msgDiv.querySelector('.message-header');
            if (header && fullResponse) {
                const copyBtn = document.createElement('button');
                copyBtn.className = 'copy-btn';
                copyBtn.textContent = '⧉ Copy';
                copyBtn.addEventListener('click', () => {
                    navigator.clipboard.writeText(fullResponse).then(() => {
                        copyBtn.textContent = '✓ Copied!';
                        setTimeout(() => { copyBtn.textContent = '⧉ Copy'; }, 1500);
                    });
                });
                header.appendChild(copyBtn);
            }

            setAvatarState(AVATAR_STATE.IDLE);
        } catch (error) {
            contentDiv.innerHTML = `<p style="color: var(--error)">Error: ${error.message}</p>`;
            setAvatarState(AVATAR_STATE.ERROR);
        } finally {
            isGenerating = false;
            chatInput.disabled = false;
            stopBtn.style.display = 'none';
            sendBtn.style.display = 'flex';
            chatInput.focus();
            chatInput.dispatchEvent(new Event('input'));
        }
    }

    // Stop generating (#2)
    stopBtn.addEventListener('click', () => {
        ollama.abort();
    });

    // ================================================================
    //  History Management  (#3 delete  #8 timestamps)
    // ================================================================
    function generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    }

    function saveCurrentChat() {
        if (currentConversation.length === 0) return;

        const title = currentConversation.find(m => m.role === 'user')?.content.substring(0, 35) || 'New Chat';

        if (!currentChatId) {
            currentChatId = generateId();
            savedChats.unshift({
                id: currentChatId,
                title: title,
                messages: [...currentConversation],
                updatedAt: Date.now()
            });
        } else {
            const i = savedChats.findIndex(c => c.id === currentChatId);
            if (i > -1) {
                savedChats[i].messages = [...currentConversation];
                savedChats[i].updatedAt = Date.now();
                const chat = savedChats.splice(i, 1)[0];
                savedChats.unshift(chat);
            }
        }

        if (savedChats.length > 30) savedChats = savedChats.slice(0, 30);

        localStorage.setItem('dino_chats', JSON.stringify(savedChats));
        renderHistory();
    }

    function deleteChat(id) {
        savedChats = savedChats.filter(c => c.id !== id);
        localStorage.setItem('dino_chats', JSON.stringify(savedChats));

        if (currentChatId === id) {
            startNewChat();
        } else {
            renderHistory();
        }
    }

    function startNewChat() {
        currentConversation = [];
        currentChatId = null;
        chatMessages.innerHTML = '';
        showWelcome();
        renderHistory();
        chatInput.focus();
        setAvatarState(AVATAR_STATE.IDLE);
    }

    function loadChat(id) {
        const chat = savedChats.find(c => c.id === id);
        if (!chat) return;

        currentChatId = id;
        currentConversation = [...chat.messages];

        hideWelcome();
        chatMessages.innerHTML = '';
        currentConversation.forEach(msg => {
            const { msgDiv } = createMessageElement(msg.role, msg.content, msg.ts);
            chatMessages.appendChild(msgDiv);
        });

        scrollToBottom();
        renderHistory();
        setAvatarState(AVATAR_STATE.IDLE);
    }

    function renderHistory() {
        historyList.innerHTML = '';
        savedChats.forEach(chat => {
            const li = document.createElement('li');
            li.className = `history-item ${chat.id === currentChatId ? 'active' : ''}`;

            // Title text
            const textSpan = document.createElement('span');
            textSpan.className = 'history-item-text';
            textSpan.textContent = chat.title;
            textSpan.addEventListener('click', () => loadChat(chat.id));
            li.appendChild(textSpan);

            // Relative time (#8)
            const timeSpan = document.createElement('span');
            timeSpan.className = 'history-item-time';
            timeSpan.textContent = getRelativeTime(chat.updatedAt);
            li.appendChild(timeSpan);

            // Delete button (#3)
            const delBtn = document.createElement('button');
            delBtn.className = 'history-item-delete';
            delBtn.textContent = '✕';
            delBtn.title = 'Delete this chat';
            delBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                deleteChat(chat.id);
            });
            li.appendChild(delBtn);

            historyList.appendChild(li);
        });
    }

    function getRelativeTime(ts) {
        if (!ts) return '';
        const diff = (Date.now() - ts) / 1000;
        if (diff < 60)   return 'now';
        if (diff < 3600)  return Math.floor(diff / 60) + 'm';
        if (diff < 86400) return Math.floor(diff / 3600) + 'h';
        return Math.floor(diff / 86400) + 'd';
    }

    // ================================================================
    //  Event Listeners
    // ================================================================
    chatForm.addEventListener('submit', handleSubmission);

    chatInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSubmission();
        }
    });

    chatInput.addEventListener('input', () => {
        chatInput.style.height = 'auto';
        chatInput.style.height = Math.min(chatInput.scrollHeight, 150) + 'px';
        sendBtn.disabled = isGenerating || !chatInput.value.trim() || !isConnected;
    });

    modelSelect.addEventListener('change', () => {}); // no-op, removed redundant header

    newChatBtn.addEventListener('click', startNewChat);

    // Suggestion chips (#4)
    suggestionChips.addEventListener('click', (e) => {
        const chip = e.target.closest('.chip');
        if (!chip) return;
        const prompt = chip.dataset.prompt;
        if (prompt) {
            chatInput.value = prompt;
            chatInput.dispatchEvent(new Event('input'));
            handleSubmission();
        }
    });

    // ================================================================
    //  Bootstrap
    // ================================================================
    init();
});
