const promptTextarea = document.getElementById('prompt');
const dimensionSelect = document.getElementById('dimension-select');
const modelSelect = document.getElementById('model-select');

const imageUpload = document.getElementById('image-upload');
const uploadPreviewContainer = document.getElementById('upload-preview-container');
const removeAllUploadsBtn = document.getElementById('remove-all-uploads-btn');
const uploadCountBadge = document.getElementById('upload-count');

const generateBtn = document.getElementById('generate-btn');
const clearBtn = document.getElementById('clear-btn');
const copyBtn = document.getElementById('copy-btn');
const downloadBtn = document.getElementById('download-btn');
const themeToggle = document.getElementById('theme-toggle');

const generatedImage = document.getElementById('generated-image');
const imageActions = document.getElementById('image-actions');
const placeholderBox = document.querySelector('.placeholder-box');
const errorDisplay = document.getElementById('error-display');
const errorText = document.getElementById('error-text');

const btnText = generateBtn.querySelector('.btn-text');
const spinner = generateBtn.querySelector('.spinner-border');

const sunIcon = document.querySelector('.sun-icon');
const moonIcon = document.querySelector('.moon-icon');

let currentImageUrl = null;
let uploadedImagesList = [];
let vantaEffect = null;
let isGenerating = false;

// ============================================
// 3D VANTA NET BACKGROUND INITIALIZATION
// ============================================

function initVantaBackground(theme = 'dark') {
    if (typeof VANTA === 'undefined' || !VANTA.NET) return;
    if (vantaEffect) vantaEffect.destroy();

    const isDark = theme === 'dark';

    vantaEffect = VANTA.NET({
        el: '#vanta-bg',
        mouseControls: true,
        touchControls: true,
        gyroControls: false,
        minHeight: 200.00,
        minWidth: 200.00,
        scale: 1.00,
        scaleMobile: 1.00,
        color: isDark ? 0x8b5cf6 : 0x7c3aed,
        backgroundColor: isDark ? 0x0c0e14 : 0xe2e8f0,
        points: 10.00,
        maxDistance: 22.00,
        spacing: 16.00
    });
}

// ============================================
// THEME MANAGEMENT
// ============================================

function initializeTheme() {
    const savedTheme = localStorage.getItem('theme') || 'dark';
    document.documentElement.setAttribute('data-bs-theme', savedTheme);
    updateThemeIcons(savedTheme);
    initVantaBackground(savedTheme);
}

function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-bs-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';

    document.documentElement.setAttribute('data-bs-theme', newTheme);
    localStorage.setItem('theme', newTheme);
    updateThemeIcons(newTheme);
    initVantaBackground(newTheme);
}

function updateThemeIcons(theme) {
    if (theme === 'light') {
        sunIcon.classList.add('d-none');
        moonIcon.classList.remove('d-none');
    } else {
        sunIcon.classList.remove('d-none');
        moonIcon.classList.add('d-none');
    }
}

// ============================================
// FILE UPLOADS HANDLER
// ============================================

if (imageUpload) {
    imageUpload.addEventListener('change', (e) => {
        const files = Array.from(e.target.files);
        if (files.length === 0) return;

        let processedCount = 0;

        files.forEach((file) => {
            if (!file.type.startsWith('image/')) {
                showError('One or more selected files are not valid images.');
                return;
            }

            const reader = new FileReader();
            reader.onload = (event) => {
                uploadedImagesList.push({
                    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
                    dataUrl: event.target.result
                });

                processedCount++;
                if (processedCount === files.length) {
                    renderImagePreviews();
                    hideError();
                }
            };
            reader.readAsDataURL(file);
        });

        imageUpload.value = '';
    });
}

function renderImagePreviews() {
    uploadPreviewContainer.innerHTML = '';

    if (uploadedImagesList.length === 0) {
        uploadPreviewContainer.classList.add('d-none');
        removeAllUploadsBtn.classList.add('d-none');
        uploadCountBadge.classList.add('d-none');
        return;
    }

    uploadPreviewContainer.classList.remove('d-none');
    removeAllUploadsBtn.classList.remove('d-none');
    uploadCountBadge.classList.remove('d-none');
    uploadCountBadge.textContent = `${uploadedImagesList.length} photo${uploadedImagesList.length > 1 ? 's' : ''}`;

    uploadedImagesList.forEach((imgObj) => {
        const previewWrapper = document.createElement('div');
        previewWrapper.className = 'position-relative preview-card';

        const img = document.createElement('img');
        img.src = imgObj.dataUrl;
        img.alt = 'Reference Preview';
        img.className = 'img-thumbnail bg-dark border-secondary rounded-3';
        img.style.cssText = 'width: 85px; height: 85px; object-fit: cover;';

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'btn btn-danger btn-sm position-absolute top-0 end-0 rounded-circle p-0 d-flex align-items-center justify-content-center shadow';
        delBtn.style.cssText = 'width: 22px; height: 22px; transform: translate(30%, -30%);';
        delBtn.title = 'Remove image';
        delBtn.innerHTML = '&times;';
        delBtn.addEventListener('click', () => removeSingleImage(imgObj.id));

        previewWrapper.appendChild(img);
        previewWrapper.appendChild(delBtn);
        uploadPreviewContainer.appendChild(previewWrapper);
    });
}

function removeSingleImage(id) {
    uploadedImagesList = uploadedImagesList.filter(img => img.id !== id);
    renderImagePreviews();
}

function resetFileUploads() {
    if (imageUpload) imageUpload.value = '';
    uploadedImagesList = [];
    renderImagePreviews();
}

if (removeAllUploadsBtn) {
    removeAllUploadsBtn.addEventListener('click', resetFileUploads);
}

// ============================================
// UI HELPERS & EXAMPLE PROMPT CLICKERS
// ============================================

function setupExamplePrompts() {
    const chips = document.querySelectorAll('.prompt-chip');
    chips.forEach(chip => {
        chip.addEventListener('click', () => {
            const promptText = chip.getAttribute('data-prompt');
            promptTextarea.value = promptText;
            promptTextarea.focus();
        });
    });
}

function showLoading() {
    isGenerating = true;
    resetImageDisplay();
    hideError();
    btnText.textContent = 'Generating...';
    spinner.classList.remove('d-none');
    generateBtn.disabled = true;
}

function hideLoading() {
    isGenerating = false;
    btnText.textContent = 'Generate Image';
    spinner.classList.add('d-none');
    generateBtn.disabled = false;
}

function showError(message) {
    errorText.textContent = message;
    errorDisplay.classList.remove('d-none');
}

function hideError() {
    errorDisplay.classList.add('d-none');
    errorText.textContent = '';
}

function displayImage(imageUrl) {
    hideError();
    if (placeholderBox) placeholderBox.classList.add('d-none');
    generatedImage.src = imageUrl;
    generatedImage.classList.remove('d-none');
    imageActions.classList.remove('d-none');
}

function resetImageDisplay() {
    hideError();
    if (placeholderBox) placeholderBox.classList.remove('d-none');
    generatedImage.classList.add('d-none');
    generatedImage.src = '';
    imageActions.classList.add('d-none');
    if (currentImageUrl && currentImageUrl.startsWith('blob:')) {
        URL.revokeObjectURL(currentImageUrl);
    }
    currentImageUrl = null;
}

// Keeps the request under Vercel's 4.5 MB body limit
function shrinkImage(dataUrl, maxSide = 1024) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
            const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(img.width * scale);
            canvas.height = Math.round(img.height * scale);
            canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
            resolve(canvas.toDataURL('image/jpeg', 0.85));
        };
        img.onerror = () => reject(new Error('Could not read a reference photo'));
        img.src = dataUrl;
    });
}

// ============================================
// SERVERLESS + BROWSER FALLBACK GENERATOR
// ============================================

async function tryServerlessApi({ prompt, width, height, model, seed, referenceImages }) {
    if (window.location.protocol === 'file:') {
        throw new Error('Local file mode');
    }

    const res = await fetch('/api/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, width, height, model, seed, referenceImages })
    });

    if (!res.ok) {
        let message = `API HTTP ${res.status}`;
        try {
            const errData = await res.json();
            if (errData && errData.error) message = errData.error;
        } catch (_) {
            // Non-JSON error (e.g. 404 from VS Code Live Server)
        }
        throw new Error(message);
    }

    const blob = await res.blob();
    if (!blob.type.startsWith('image/')) {
        throw new Error('Invalid image from API');
    }
    return blob;
}

async function tryDirectBrowserGeneration({ prompt, width, height, model, seed }) {
    const directUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=${width}&height=${height}&model=${encodeURIComponent(model)}&seed=${seed}&nologo=true`;
    const res = await fetch(directUrl);
    if (!res.ok) {
        throw new Error(`Direct provider HTTP ${res.status}`);
    }
    const blob = await res.blob();
    if (!blob.type.startsWith('image/')) {
        throw new Error('Direct provider returned non-image');
    }
    return blob;
}

async function generateImage(prompt) {
    if (isGenerating) return;

    const cleanedPrompt = prompt.trim();
    if (!cleanedPrompt && uploadedImagesList.length === 0) {
        showError('Please enter a prompt or click an example prompt.');
        return;
    }

    showLoading();

    const [widthStr, heightStr] = dimensionSelect ? dimensionSelect.value.split('x') : ['1024', '1024'];
    const width = Number(widthStr) || 1024;
    const height = Number(heightStr) || 1024;
    const selectedModel = modelSelect ? modelSelect.value : 'flux';

    let finalPrompt = cleanedPrompt || 'creative digital artwork';
    if (uploadedImagesList.length > 0) {
        finalPrompt += ', using the style of the reference photos';
    }

    const randomSeed = Math.floor(Math.random() * 9999999);

    let blob = null;
    let apiErrorMsg = '';

    try {
        const referenceImages = await Promise.all(
            uploadedImagesList.slice(0, 3).map(item => shrinkImage(item.dataUrl))
        );
        blob = await tryServerlessApi({
            prompt: finalPrompt,
            width,
            height,
            model: selectedModel,
            seed: randomSeed,
            referenceImages
        });
    } catch (apiErr) {
        apiErrorMsg = apiErr.message || '';
        try {
            blob = await tryDirectBrowserGeneration({
                prompt: finalPrompt,
                width,
                height,
                model: selectedModel,
                seed: randomSeed
            });
        } catch (directErr) {
            showError(`Generation failed (${apiErrorMsg || directErr.message}). If running locally, use "vercel dev" or wait 45s if rate-limited.`);
            hideLoading();
            return;
        }
    }

    currentImageUrl = URL.createObjectURL(blob);
    displayImage(currentImageUrl);
    hideLoading();
}

// ============================================
// EVENT LISTENERS & ACTION HANDLERS
// ============================================

async function downloadImage() {
    if (!currentImageUrl) return;

    try {
        const response = await fetch(currentImageUrl);
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `ai-generated-${Date.now()}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
        window.open(currentImageUrl, '_blank');
    }
}

async function copyPrompt() {
    const text = promptTextarea.value.trim();
    if (!text) return;
    await navigator.clipboard.writeText(text);

    const originalText = copyBtn.innerHTML;
    copyBtn.innerHTML = `<i class="bi bi-check2 me-1"></i> Copied!`;
    setTimeout(() => { copyBtn.innerHTML = originalText; }, 2000);
}

function clearForm() {
    promptTextarea.value = '';
    resetFileUploads();
    resetImageDisplay();
    promptTextarea.focus();
}

generateBtn.addEventListener('click', () => {
    generateImage(promptTextarea.value);
});

promptTextarea.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        generateImage(promptTextarea.value);
    }
});

clearBtn.addEventListener('click', clearForm);
copyBtn.addEventListener('click', copyPrompt);
downloadBtn.addEventListener('click', downloadImage);
themeToggle.addEventListener('click', toggleTheme);

initializeTheme();
setupExamplePrompts();