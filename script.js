const CODAPI_URL = 'https://api.codapi.org/v1/exec';
const REQUEST_TIMEOUT_MS = 15000;
const JS_WORKER_TIMEOUT_MS = 5000;

const languageConfigs = {
    python: {
        sandbox: 'python',
        fileName: 'main.py',
        badge: 'PY',
        color: '#3b82f6',
        monacoLang: 'python',
        defaultCode: `def greet(name: str) -> str:\n    return f"Hello, {name}!"\n\nfor i in range(1, 6):\n    print(f"{i}. {greet('World')}")`
    },
    javascript: {
        runner: 'worker',
        fileName: 'index.js',
        badge: 'JS',
        color: '#eab308',
        monacoLang: 'javascript',
        defaultCode: `const nums = [1, 2, 3, 4, 5];\nconst squares = nums.map(n => n * n);\n\nconsole.log("Squares:", squares);`
    },
    typescript: {
        sandbox: 'typescript',
        fileName: 'main.ts',
        badge: 'TS',
        color: '#0ea5e9',
        monacoLang: 'typescript',
        defaultCode: `interface User {\n    name: string;\n    role: string;\n}\n\nconst user: User = { name: "Alex", role: "Developer" };\nconsole.log(\`\${user.name} — \${user.role}\`);`
    },
    java: {
        sandbox: 'java',
        fileName: 'Main.java',
        badge: 'JAVA',
        color: '#f97316',
        monacoLang: 'java',
        defaultCode: `public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello from Java!");\n        for (int i = 1; i <= 5; i++) {\n            System.out.println("Step " + i);\n        }\n    }\n}`
    },
    cpp: {
        sandbox: 'cpp',
        fileName: 'main.cpp',
        badge: 'C++',
        color: '#6366f1',
        monacoLang: 'cpp',
        defaultCode: `#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "Hello from C++!" << endl;\n    for (int i = 1; i <= 5; i++) {\n        cout << "Count: " << i << endl;\n    }\n    return 0;\n}`
    },
    c: {
        sandbox: 'gcc',
        fileName: 'main.c',
        badge: 'C',
        color: '#64748b',
        monacoLang: 'c',
        defaultCode: `#include <stdio.h>\n\nint main(void) {\n    printf("Hello from C!\\n");\n    for (int i = 1; i <= 5; i++) {\n        printf("Count: %d\\n", i);\n    }\n    return 0;\n}`
    },
    go: {
        sandbox: 'go',
        fileName: 'main.go',
        badge: 'GO',
        color: '#06b6d4',
        monacoLang: 'go',
        defaultCode: `package main\n\nimport "fmt"\n\nfunc main() {\n    fmt.Println("Hello from Go!")\n    for i := 1; i <= 5; i++ {\n        fmt.Printf("Step %d\\n", i)\n    }\n}`
    },
    rust: {
        sandbox: 'rust',
        fileName: 'main.rs',
        badge: 'RS',
        color: '#ea580c',
        monacoLang: 'rust',
        defaultCode: `fn main() {\n    println!("Hello from Rust!");\n    for i in 1..=5 {\n        println!("Step {}", i);\n    }\n}`
    },
    php: {
        sandbox: 'php',
        fileName: 'index.php',
        badge: 'PHP',
        color: '#8b5cf6',
        monacoLang: 'php',
        defaultCode: `<?php\necho "Hello from PHP!\\n";\nfor ($i = 1; $i <= 5; $i++) {\n    echo "Step $i\\n";\n}\n`
    },
    ruby: {
        sandbox: 'ruby',
        fileName: 'main.rb',
        badge: 'RB',
        color: '#e11d48',
        monacoLang: 'ruby',
        defaultCode: `puts "Hello from Ruby!"\n\n(1..5).each do |i|\n  puts "Step #{i}"\nend`
    }
};

// State
let editor = null;
let currentLanguage = localStorage.getItem('codex-lang') || 'python';
if (!languageConfigs[currentLanguage]) currentLanguage = 'python';
let isRunning = false;
let lastOutputText = '';
let editorFontSize = Number(localStorage.getItem('codex-fontsize')) || (window.innerWidth <= 768 ? 14 : 14.5);
let wordWrapEnabled = localStorage.getItem('codex-wrap') === 'true' || window.innerWidth <= 768;
const codeBuffers = {};

// DOM Elements
const languageSelect = document.getElementById('languageSelect');
const fileNameLabel = document.getElementById('fileNameLabel');
const fileBadge = document.getElementById('fileBadge');
const quickLangs = document.getElementById('quickLangs');
const cursorPos = document.getElementById('cursorPos');
const engineLabel = document.getElementById('engineLabel');
const savedStateLabel = document.getElementById('savedStateLabel');
const fontDecBtn = document.getElementById('fontDecBtn');
const fontIncBtn = document.getElementById('fontIncBtn');
const wrapToggleBtn = document.getElementById('wrapToggleBtn');
const downloadBtn = document.getElementById('downloadBtn');
const runBtn = document.getElementById('runBtn');
const runBtnLabel = document.getElementById('runBtnLabel');
const runIcon = runBtn.querySelector('.run-icon');
const btnSpinner = runBtn.querySelector('.btn-spinner');
const clearBtn = document.getElementById('clearBtn');
const clearOutputBtn = document.getElementById('clearOutputBtn');
const copyOutputBtn = document.getElementById('copyOutput');
const copyLabel = document.getElementById('copyLabel');
const outputArea = document.getElementById('output');
const execTimeEl = document.getElementById('execTime');
const exitBadge = document.getElementById('exitBadge');
const statusBadge = document.getElementById('statusBadge');
const statusText = document.getElementById('statusText');
const themeToggle = document.getElementById('themeToggle');
const themeIconSun = document.getElementById('themeIconSun');
const themeIconMoon = document.getElementById('themeIconMoon');

// Mobile tabs
const tabEditor = document.getElementById('tabEditor');
const tabOutput = document.getElementById('tabOutput');
const editorPane = document.getElementById('editorPane');
const outputPane = document.getElementById('outputPane');
const outputUnreadDot = document.getElementById('outputUnreadDot');

// Split resizer
const workspace = document.getElementById('workspace');
const splitHandle = document.getElementById('splitHandle');

// Initialize theme
function initTheme() {
    const saved = localStorage.getItem('codex-theme') || 'dark';
    applyTheme(saved);
}

function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('codex-theme', theme);

    if (theme === 'light') {
        themeIconSun.classList.add('hidden');
        themeIconMoon.classList.remove('hidden');
    } else {
        themeIconSun.classList.remove('hidden');
        themeIconMoon.classList.add('hidden');
    }

    if (window.monaco) {
        monaco.editor.setTheme(theme === 'light' ? 'codex-light' : 'codex-dark');
    }
}

themeToggle.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme') || 'dark';
    applyTheme(current === 'dark' ? 'light' : 'dark');
});

initTheme();

// Initialize Monaco Editor
require.config({
    paths: { vs: 'https://cdnjs.cloudflare.com/ajax/libs/monaco-editor/0.44.0/min/vs' }
});

require(['vs/editor/editor.main'], function () {
    monaco.editor.defineTheme('codex-dark', {
        base: 'vs-dark',
        inherit: true,
        rules: [
            { token: 'comment', foreground: '64748b', fontStyle: 'italic' },
            { token: 'keyword', foreground: '38bdf8', fontStyle: 'bold' },
            { token: 'string', foreground: '34d399' },
            { token: 'number', foreground: 'fbbf24' },
            { token: 'type', foreground: 'a78bfa' },
            { token: 'identifier', foreground: 'e2e8f0' }
        ],
        colors: {
            'editor.background': '#0f1624',
            'editor.foreground': '#f1f5f9',
            'editor.lineHighlightBackground': '#162033',
            'editorLineNumber.foreground': '#475569',
            'editorLineNumber.activeForeground': '#38bdf8',
            'editor.selectionBackground': '#1e3a5f',
            'editorCursor.foreground': '#06b6d4',
            'editorGutter.background': '#0f1624'
        }
    });

    monaco.editor.defineTheme('codex-light', {
        base: 'vs',
        inherit: true,
        rules: [],
        colors: {
            'editor.background': '#ffffff',
            'editor.lineHighlightBackground': '#f1f5f9',
            'editorLineNumber.activeForeground': '#2563eb'
        }
    });

    const savedTheme = document.documentElement.getAttribute('data-theme') || 'dark';
    const initialConfig = languageConfigs[currentLanguage];
    const savedCode = localStorage.getItem(`codex-code-${currentLanguage}`) ?? initialConfig.defaultCode;

    editor = monaco.editor.create(document.getElementById('monacoEditor'), {
        value: savedCode,
        language: initialConfig.monacoLang,
        theme: savedTheme === 'light' ? 'codex-light' : 'codex-dark',
        fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
        fontLigatures: true,
        fontSize: editorFontSize,
        lineHeight: 22,
        minimap: { enabled: false },
        scrollBeyondLastLine: false,
        automaticLayout: true,
        padding: { top: 14, bottom: 14 },
        renderLineHighlight: 'line',
        scrollbar: {
            verticalScrollbarSize: 8,
            horizontalScrollbarSize: 8
        },
        tabSize: 4,
        wordWrap: wordWrapEnabled ? 'on' : 'off'
    });

    wrapToggleBtn.classList.toggle('is-active', wordWrapEnabled);
    wrapToggleBtn.setAttribute('aria-pressed', String(wordWrapEnabled));

    // Sync initial language UI
    languageSelect.value = currentLanguage;
    fileNameLabel.textContent = initialConfig.fileName;
    fileBadge.textContent = initialConfig.badge;
    engineLabel.textContent = initialConfig.runner === 'worker' ? 'JS Web Worker' : 'Codapi Sandbox';
    document.documentElement.style.setProperty('--lang-accent', initialConfig.color);
    if (quickLangs) {
        quickLangs.querySelectorAll('.lang-chip').forEach((chip) => {
            chip.classList.toggle('active', chip.dataset.lang === currentLanguage);
        });
    }

    editor.onDidChangeCursorPosition((e) => {
        cursorPos.textContent = `Ln ${e.position.lineNumber}, Col ${e.position.column}`;
    });

    let saveTimer = null;
    editor.onDidChangeModelContent(() => {
        savedStateLabel.textContent = 'Saving...';
        clearTimeout(saveTimer);
        saveTimer = setTimeout(() => {
            localStorage.setItem(`codex-code-${currentLanguage}`, editor.getValue());
            savedStateLabel.textContent = 'Auto-saved';
        }, 300);
    });

    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
        runCode();
    });
});

// Language switching (preserves per-language buffer & updates color accent)
function switchLanguage(nextLang) {
    if (!languageConfigs[nextLang]) return;

    if (editor) {
        const val = editor.getValue();
        codeBuffers[currentLanguage] = val;
        localStorage.setItem(`codex-code-${currentLanguage}`, val);
    }

    currentLanguage = nextLang;
    localStorage.setItem('codex-lang', currentLanguage);
    const config = languageConfigs[currentLanguage];

    languageSelect.value = currentLanguage;
    fileNameLabel.textContent = config.fileName;
    fileBadge.textContent = config.badge;
    engineLabel.textContent = config.runner === 'worker' ? 'JS Web Worker' : 'Codapi Sandbox';
    document.documentElement.style.setProperty('--lang-accent', config.color);

    if (quickLangs) {
        quickLangs.querySelectorAll('.lang-chip').forEach((chip) => {
            chip.classList.toggle('active', chip.dataset.lang === currentLanguage);
        });
    }

    if (editor) {
        const nextCode = codeBuffers[currentLanguage] ?? localStorage.getItem(`codex-code-${currentLanguage}`) ?? config.defaultCode;
        monaco.editor.setModelLanguage(editor.getModel(), config.monacoLang);
        editor.setValue(nextCode);
        editor.setPosition({ lineNumber: 1, column: 1 });
        editor.focus();
    }

    setStatus('idle', 'Ready');
}

languageSelect.addEventListener('change', (e) => {
    switchLanguage(e.target.value);
});

if (quickLangs) {
    quickLangs.addEventListener('click', (e) => {
        const chip = e.target.closest('.lang-chip');
        if (chip && chip.dataset.lang) {
            switchLanguage(chip.dataset.lang);
        }
    });
}

// Execute JavaScript safely inside a Blob Web Worker
function runJavaScriptInWorker(code) {
    return new Promise((resolve) => {
        const workerSource = `
            const logs = [];
            const formatArg = (arg) => {
                if (typeof arg === 'string') return arg;
                if (arg instanceof Error) return arg.stack || arg.message;
                try { return JSON.stringify(arg, null, 2); } catch { return String(arg); }
            };
            const pushLog = (prefix, args) => {
                const line = args.map(formatArg).join(' ');
                logs.push(prefix ? prefix + ' ' + line : line);
            };
            console.log = (...a) => pushLog('', a);
            console.info = (...a) => pushLog('', a);
            console.warn = (...a) => pushLog('[warn]', a);
            console.error = (...a) => pushLog('[error]', a);

            self.onmessage = async (e) => {
                const start = performance.now();
                try {
                    const fn = new Function(e.data);
                    const result = fn();
                    if (result && typeof result.then === 'function') {
                        await result;
                    }
                    self.postMessage({
                        ok: true,
                        stdout: logs.join('\\n'),
                        stderr: '',
                        duration: Math.round(performance.now() - start)
                    });
                } catch (err) {
                    self.postMessage({
                        ok: false,
                        stdout: logs.join('\\n'),
                        stderr: err && err.stack ? err.stack : String(err),
                        duration: Math.round(performance.now() - start)
                    });
                }
            };
        `;

        const blob = new Blob([workerSource], { type: 'application/javascript' });
        const workerUrl = URL.createObjectURL(blob);
        const worker = new Worker(workerUrl);

        const timer = setTimeout(() => {
            worker.terminate();
            URL.revokeObjectURL(workerUrl);
            resolve({
                ok: false,
                stdout: '',
                stderr: `Execution timed out after ${JS_WORKER_TIMEOUT_MS / 1000}s (possible infinite loop).`,
                duration: JS_WORKER_TIMEOUT_MS
            });
        }, JS_WORKER_TIMEOUT_MS);

        worker.onmessage = (e) => {
            clearTimeout(timer);
            worker.terminate();
            URL.revokeObjectURL(workerUrl);
            resolve(e.data);
        };

        worker.onerror = (err) => {
            clearTimeout(timer);
            worker.terminate();
            URL.revokeObjectURL(workerUrl);
            resolve({
                ok: false,
                stdout: '',
                stderr: err.message || 'Runtime error',
                duration: 0
            });
        };

        worker.postMessage(code);
    });
}

// Execute code via Codapi
async function runViaCodapi(sandbox, code) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
        const response = await fetch(CODAPI_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                sandbox,
                command: 'run',
                files: { '': code }
            }),
            signal: controller.signal
        });

        if (!response.ok) {
            let detail = `HTTP ${response.status}`;
            try {
                const errJson = await response.json();
                if (errJson && errJson.message) detail = errJson.message;
            } catch {
                // ignore non-JSON error body
            }
            throw new Error(`Compiler service error (${detail})`);
        }

        return await response.json();
    } catch (err) {
        if (err.name === 'AbortError') {
            throw new Error('Request timed out. Please try again.');
        }
        throw err;
    } finally {
        clearTimeout(timer);
    }
}

// Main Run handler
async function runCode() {
    if (isRunning || !editor) return;

    const code = editor.getValue();
    if (!code.trim()) {
        renderOutput('Editor is empty. Write some code before running.', 'error');
        setStatus('error', 'Empty');
        return;
    }

    setRunningState(true);
    setStatus('running', 'Running');
    execTimeEl.classList.add('hidden');
    exitBadge.classList.add('hidden');

    try {
        const config = languageConfigs[currentLanguage];
        const result = config.runner === 'worker'
            ? await runJavaScriptInWorker(code)
            : await runViaCodapi(config.sandbox, code);

        if (typeof result.duration === 'number') {
            execTimeEl.textContent = `${result.duration} ms`;
            execTimeEl.classList.remove('hidden');
        }

        exitBadge.textContent = result.ok ? 'Exit 0' : 'Exit 1';
        exitBadge.className = `exit-badge ${result.ok ? 'is-ok' : 'is-fail'}`;

        const stdout = (result.stdout || '').trimEnd();
        const stderr = (result.stderr || '').trimEnd();

        if (!result.ok || stderr) {
            const combined = [stdout, stderr].filter(Boolean).join('\n\n');
            renderOutput(combined || 'Execution failed with no output.', result.ok ? 'success' : 'error');
            setStatus(result.ok ? 'success' : 'error', result.ok ? 'Done' : 'Error');
        } else if (stdout) {
            renderOutput(stdout, 'success');
            setStatus('success', 'Done');
        } else {
            renderOutput('Program exited with code 0 (no output).', 'muted');
            setStatus('success', 'Done');
        }
    } catch (err) {
        renderOutput(err.message || 'Failed to execute code.', 'error');
        setStatus('error', 'Failed');
    } finally {
        setRunningState(false);
        if (window.innerWidth <= 768) {
            switchMobileTab('output');
        } else if (!outputPane.classList.contains('active-pane')) {
            outputUnreadDot.classList.remove('hidden');
        }
    }
}

function setRunningState(running) {
    isRunning = running;
    runBtn.disabled = running;
    runBtnLabel.textContent = running ? 'Running...' : 'Run';
    runIcon.classList.toggle('hidden', running);
    btnSpinner.classList.toggle('hidden', !running);
}

function setStatus(state, label) {
    statusBadge.setAttribute('data-state', state);
    statusText.textContent = label;
}

function renderOutput(text, variant) {
    lastOutputText = text;
    outputArea.innerHTML = '';
    const pre = document.createElement('pre');
    pre.className = `output-pre is-${variant}`;
    pre.textContent = text;
    outputArea.appendChild(pre);
}

function clearOutput() {
    lastOutputText = '';
    execTimeEl.classList.add('hidden');
    exitBadge.classList.add('hidden');
    outputArea.innerHTML = `
        <div class="output-empty">
            <div class="empty-terminal-card">
                <div class="empty-dots" aria-hidden="true">
                    <span class="dot-red"></span>
                    <span class="dot-amber"></span>
                    <span class="dot-green"></span>
                </div>
                <p class="empty-prompt"><span class="prompt-symbol">$</span> Ready to execute</p>
                <p class="empty-sub">Press <kbd>Ctrl + Enter</kbd> or click <strong>Run</strong> to see output here.</p>
            </div>
        </div>
    `;
    setStatus('idle', 'Ready');
}

function resetCode() {
    if (!editor) return;
    const defaultCode = languageConfigs[currentLanguage].defaultCode;
    codeBuffers[currentLanguage] = defaultCode;
    localStorage.removeItem(`codex-code-${currentLanguage}`);
    editor.setValue(defaultCode);
    clearOutput();
}

function updateFontSize(delta) {
    if (!editor) return;
    editorFontSize = Math.min(24, Math.max(11, editorFontSize + delta));
    localStorage.setItem('codex-fontsize', String(editorFontSize));
    editor.updateOptions({ fontSize: editorFontSize });
}

function toggleWordWrap() {
    if (!editor) return;
    wordWrapEnabled = !wordWrapEnabled;
    localStorage.setItem('codex-wrap', String(wordWrapEnabled));
    editor.updateOptions({ wordWrap: wordWrapEnabled ? 'on' : 'off' });
    wrapToggleBtn.classList.toggle('is-active', wordWrapEnabled);
    wrapToggleBtn.setAttribute('aria-pressed', String(wordWrapEnabled));
}

function downloadCurrentFile() {
    if (!editor) return;
    const config = languageConfigs[currentLanguage];
    const blob = new Blob([editor.getValue()], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = config.fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
}

async function copyOutputText() {
    if (!lastOutputText) return;
    try {
        await navigator.clipboard.writeText(lastOutputText);
        copyLabel.textContent = 'Copied';
        setTimeout(() => {
            copyLabel.textContent = 'Copy';
        }, 1500);
    } catch (err) {
        console.error('Copy failed:', err);
    }
}

// Mobile Tab Switching
function switchMobileTab(target) {
    const isEditor = target === 'editor';
    tabEditor.classList.toggle('active', isEditor);
    tabOutput.classList.toggle('active', !isEditor);
    tabEditor.setAttribute('aria-selected', String(isEditor));
    tabOutput.setAttribute('aria-selected', String(!isEditor));

    editorPane.classList.toggle('active-pane', isEditor);
    outputPane.classList.toggle('active-pane', !isEditor);

    if (!isEditor) {
        outputUnreadDot.classList.add('hidden');
    } else if (editor) {
        requestAnimationFrame(() => editor.layout());
    }
}

tabEditor.addEventListener('click', () => switchMobileTab('editor'));
tabOutput.addEventListener('click', () => switchMobileTab('output'));

// Desktop Draggable Split Pane
let isResizing = false;

splitHandle.addEventListener('mousedown', () => {
    isResizing = true;
    splitHandle.classList.add('dragging');
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
});

window.addEventListener('mousemove', (e) => {
    if (!isResizing) return;
    const rect = workspace.getBoundingClientRect();
    const offset = e.clientX - rect.left;
    const minWidth = 280;
    const maxWidth = rect.width - 260;

    if (offset >= minWidth && offset <= maxWidth) {
        const leftPct = (offset / rect.width) * 100;
        editorPane.style.flex = `0 0 ${leftPct}%`;
        outputPane.style.flex = `1 1 ${100 - leftPct}%`;
        if (editor) editor.layout();
    }
});

window.addEventListener('mouseup', () => {
    if (!isResizing) return;
    isResizing = false;
    splitHandle.classList.remove('dragging');
    document.body.style.cursor = '';
    document.body.style.userSelect = '';
});

// Button Listeners
runBtn.addEventListener('click', runCode);
clearBtn.addEventListener('click', resetCode);
clearOutputBtn.addEventListener('click', clearOutput);
copyOutputBtn.addEventListener('click', copyOutputText);
fontDecBtn.addEventListener('click', () => updateFontSize(-1));
fontIncBtn.addEventListener('click', () => updateFontSize(1));
wrapToggleBtn.addEventListener('click', toggleWordWrap);
downloadBtn.addEventListener('click', downloadCurrentFile);
