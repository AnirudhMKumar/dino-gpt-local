/**
 * Client for interacting with the local Ollama API.
 * Supports streaming chat with abort capability.
 */
class OllamaClient {
    constructor(baseUrl = 'http://localhost:11434') {
        this.baseUrl = baseUrl;
        this._abortController = null;
    }

    /**
     * Check if the Ollama server is running and accessible
     * @returns {Promise<boolean>}
     */
    async checkConnection() {
        try {
            const response = await fetch(`${this.baseUrl}/`, {
                method: 'GET',
                signal: AbortSignal.timeout(2000)
            });
            return response.ok;
        } catch (error) {
            return false;
        }
    }

    /**
     * Get the list of downloaded models
     * @returns {Promise<Array>}
     */
    async listModels() {
        try {
            const response = await fetch(`${this.baseUrl}/api/tags`);
            if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

            const data = await response.json();
            return data.models || [];
        } catch (error) {
            console.error('Error fetching models:', error);
            throw error;
        }
    }

    /**
     * Send a message and stream the response back.
     * @param {string} model
     * @param {Array} messages - Array of {role, content}
     * @param {Function} onChunk - Called with each text token
     * @param {object} options - Optional {temperature, systemPrompt}
     * @returns {Promise<void>}
     */
    async chatStream(model, messages, onChunk, options = {}) {
        // Create a fresh AbortController so callers can cancel
        this._abortController = new AbortController();

        const body = {
            model: model,
            messages: messages,
            stream: true
        };

        // Inject options
        if (options.temperature !== undefined) {
            body.options = { temperature: options.temperature };
        }

        try {
            const response = await fetch(`${this.baseUrl}/api/chat`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
                signal: this._abortController.signal
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
            }

            const reader = response.body.getReader();
            const decoder = new TextDecoder('utf-8');
            let done = false;

            while (!done) {
                const { value, done: readerDone } = await reader.read();
                done = readerDone;

                if (value) {
                    const chunkStr = decoder.decode(value, { stream: true });
                    const lines = chunkStr.split('\n').filter(l => l.trim());

                    for (const line of lines) {
                        try {
                            const parsed = JSON.parse(line);
                            if (parsed.message && parsed.message.content) {
                                onChunk(parsed.message.content);
                            }
                        } catch (e) {
                            // Ignore malformed chunks
                        }
                    }
                }
            }
        } catch (error) {
            if (error.name === 'AbortError') {
                // Graceful cancellation — not a real error
                return;
            }
            console.error('Chat stream error:', error);
            throw error;
        } finally {
            this._abortController = null;
        }
    }

    /**
     * Abort the currently running chat stream, if any.
     */
    abort() {
        if (this._abortController) {
            this._abortController.abort();
        }
    }
}
