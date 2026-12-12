// The key lives only in the GEMINI_API_KEY environment variable. Never write it here.
const GEMINI_MODEL = process.env.GEMINI_IMAGE_MODEL || 'gemini-3.1-flash-lite-image';
const MAX_REFERENCES = 3;

export default async function handler(req, res) {
    if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        return res.status(405).json({ error: 'Method not allowed. Use POST.' });
    }

    try {
        const { prompt, width, height, model, seed, referenceImages } = req.body || {};

        const cleanPrompt = typeof prompt === 'string' ? prompt.trim() : '';
        if (!cleanPrompt) {
            return res.status(400).json({ error: 'Prompt is required.' });
        }

        const safeWidth = Math.min(Math.max(Number(width) || 1024, 256), 2048);
        const safeHeight = Math.min(Math.max(Number(height) || 1024, 256), 2048);

        let geminiError = 'GEMINI_API_KEY is not set on the server';
        const geminiKey = (process.env.GEMINI_API_KEY || '').trim();

        if (geminiKey) {
            try {
                const image = await generateWithGemini(geminiKey, cleanPrompt, safeWidth, safeHeight, referenceImages);
                return sendImage(res, image.buffer, image.mimeType, GEMINI_MODEL);
            } catch (err) {
                geminiError = err.message;
            }
        }

        // Visible in Vercel → Logs
        console.error('Gemini failed:', geminiError);

        try {
            const image = await generateWithPollinations(cleanPrompt, safeWidth, safeHeight, model, seed);
            return sendImage(res, image.buffer, image.mimeType, 'pollinations-fallback');
        } catch (err) {
            console.error('Pollinations failed:', err.message);
            return res.status(502).json({ error: `Gemini: ${geminiError}. Backup: ${err.message}` });
        }
    } catch (err) {
        return res.status(500).json({ error: err?.message || 'Server error.' });
    }
}

function sendImage(res, buffer, mimeType, provider) {
    res.setHeader('Content-Type', mimeType);
    res.setHeader('X-Image-Provider', provider);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).send(buffer);
}

async function generateWithGemini(key, prompt, width, height, referenceImages) {
    const parts = [{ text: prompt }];

    if (Array.isArray(referenceImages)) {
        for (const dataUrl of referenceImages.slice(0, MAX_REFERENCES)) {
            const parsed = parseDataUrl(dataUrl);
            if (parsed) {
                parts.push({ inlineData: { mimeType: parsed.mimeType, data: parsed.base64 } });
            }
        }
    }

    const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`,
        {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
            body: JSON.stringify({
                contents: [{ role: 'user', parts }],
                generationConfig: {
                    responseModalities: ['IMAGE'],
                    responseFormat: { image: { aspectRatio: getClosestAspectRatio(width, height) } }
                }
            }),
            signal: AbortSignal.timeout(35000)
        }
    );

    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new Error(payload?.error?.message || `HTTP ${response.status}`);
    }

    const output = payload?.candidates?.[0]?.content?.parts || [];
    const imagePart = output.filter((p) => !p.thought && p.inlineData?.data).pop();
    if (!imagePart) {
        throw new Error('No image returned (the prompt may have been blocked)');
    }

    return {
        buffer: Buffer.from(imagePart.inlineData.data, 'base64'),
        mimeType: imagePart.inlineData.mimeType || 'image/png'
    };
}

async function generateWithPollinations(prompt, width, height, model, seed) {
    const key = (process.env.POLLINATIONS_API_KEY || '').trim();
    const base = key ? 'https://gen.pollinations.ai/image/' : 'https://image.pollinations.ai/prompt/';
    const query = new URLSearchParams({
        width: String(width),
        height: String(height),
        model: typeof model === 'string' && model.trim() ? model.trim() : 'flux',
        seed: String(Number.isFinite(Number(seed)) ? Number(seed) : Math.floor(Math.random() * 9999999)),
        nologo: 'true'
    });

    const response = await fetch(`${base}${encodeURIComponent(prompt)}?${query}`, {
        headers: key ? { Authorization: `Bearer ${key}` } : {},
        signal: AbortSignal.timeout(20000)
    });

    const mimeType = response.headers.get('content-type') || '';
    if (!response.ok || !mimeType.startsWith('image/')) {
        throw new Error(`HTTP ${response.status}`);
    }

    return { buffer: Buffer.from(await response.arrayBuffer()), mimeType };
}

function parseDataUrl(dataUrl) {
    if (typeof dataUrl !== 'string') return null;
    const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (!match) return null;
    return { mimeType: match[1], base64: match[2] };
}

function getClosestAspectRatio(width, height) {
    const ratio = width / height;
    const candidates = [['1:1', 1], ['16:9', 16 / 9], ['9:16', 9 / 16], ['4:3', 4 / 3], ['3:4', 3 / 4]];
    return candidates.reduce((best, item) =>
        Math.abs(ratio - item[1]) < Math.abs(ratio - best[1]) ? item : best
    )[0];
}
