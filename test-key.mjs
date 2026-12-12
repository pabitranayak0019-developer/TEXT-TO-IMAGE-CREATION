// Run: node test-key.mjs   (Node 18 or newer)
import { readFileSync, writeFileSync } from 'node:fs';

const env = readFileSync(new URL('.env.local', import.meta.url), 'utf8');
const key = env.match(/^GEMINI_API_KEY=(.+)$/m)?.[1].trim();
const model = 'gemini-3.1-flash-lite-image';

try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: 'A red apple on a wooden table' }] }],
            generationConfig: { responseModalities: ['IMAGE'] }
        })
    });
    const data = await res.json().catch(() => ({}));
    const image = data.candidates?.[0]?.content?.parts?.filter((p) => !p.thought && p.inlineData).pop();
    if (image) {
        const file = image.inlineData.mimeType === 'image/jpeg' ? 'test-image.jpg' : 'test-image.png';
        writeFileSync(file, Buffer.from(image.inlineData.data, 'base64'));
        console.log(`SUCCESS: key works. Open ${file}`);
    } else {
        console.log(`FAILED (HTTP ${res.status}): ${data.error?.message || 'no image returned'}`);
    }
} catch (err) {
    console.log(`FAILED: could not reach Google (${err.cause?.code || err.message})`);
}
