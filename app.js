// --- Monaco Editor Loader ---
require.config({ paths: { 'vs': 'https://unpkg.com/monaco-editor@latest/min/vs' }});
window.MonacoEnvironment = { getWorkerUrl: () => proxy };

let proxy = URL.createObjectURL(new Blob([`
    self.MonacoEnvironment = {
        baseUrl: 'https://unpkg.com/monaco-editor@latest/min/'
    };
    importScripts('https://unpkg.com/monaco-editor@latest/min/vs/base/worker/workerMain.js');
`], { type: 'text/javascript' }));

// --- Application Logic ---
const connectionPanel = document.getElementById('connection-panel');
const editorContainer = document.getElementById('editor-container');
const sessionInfoPanel = document.getElementById('session-info');
const sessionIdDisplay = document.getElementById('session-id-display');
const createBtn = document.getElementById('create-session-btn');
const joinBtn = document.getElementById('join-session-btn');
const sessionInput = document.getElementById('session-id-input');
const copyBtn = document.getElementById('copy-session-btn');

let editor;
let socket;
let currentSessionId;
// This flag prevents sending updates that we just received from the server
let isUpdatingProgrammatically = false; 

// --- UI Event Listeners ---
createBtn.onclick = () => {
    const newSessionId = `session-${Math.random().toString(36).substr(2, 9)}`;
    window.history.pushState({}, '', `?session=${newSessionId}`);
    startEditorSession(newSessionId);
};

joinBtn.onclick = () => {
    const inputSessionId = sessionInput.value.trim();
    if (inputSessionId) {
        window.history.pushState({}, '', `?session=${inputSessionId}`);
        startEditorSession(inputSessionId);
    } else {
        alert("Please enter a Session ID.");
    }
};

copyBtn.onclick = () => {
    const sessionIdToCopy = sessionIdDisplay.textContent;
    const tempInput = document.createElement('textarea');
    tempInput.value = sessionIdToCopy;
    document.body.appendChild(tempInput);
    tempInput.select();
    document.execCommand('copy');
    document.body.removeChild(tempInput);
    alert('Session ID copied to clipboard!');
};


// --- Main Application Function ---
function startEditorSession(sessionId) {
    currentSessionId = sessionId;
    connectionPanel.style.display = 'none';
    editorContainer.style.display = 'block';
    sessionInfoPanel.style.display = 'block';
    sessionIdDisplay.textContent = sessionId;

    // !!! IMPORTANT: Replace this URL with your actual WebSocket API endpoint !!!
    const wsUrl = `wss://vkdah80ot0.execute-api.ap-south-1.amazonaws.com/production?sessionId=${sessionId}`;
    socket = new WebSocket(wsUrl);

    socket.onopen = () => console.log("WebSocket connection established.");

    require(["vs/editor/editor.main"], function () {
        editor = monaco.editor.create(editorContainer, {
            value: "// Connecting to session...",
            language: 'javascript',
            theme: 'vs' // <<< THEME CHANGED HERE to 'vs' for a light background
        });

        // SEND edits to the server
        editor.onDidChangeModelContent(() => {
            if (isUpdatingProgrammatically) {
                return;
            }
            if (socket.readyState !== WebSocket.OPEN) return;
            
            socket.send(JSON.stringify({
                action: 'edit',
                sessionId: currentSessionId, 
                data: editor.getValue()
            }));
        });

        // RECEIVE messages from the server
        socket.onmessage = (event) => {
            const message = JSON.parse(event.data);
            
            if (editor.getValue() === message.data) return;

            isUpdatingProgrammatically = true;

            if (message.type === 'initialState') {
                editor.setValue(message.data || "");
                const model = editor.getModel();
                const lineCount = model.getLineCount();
                const lastLineLength = model.getLineMaxColumn(lineCount);
                editor.setPosition({ lineNumber: lineCount, column: lastLineLength });
                editor.focus();
            } else if (message.type === 'edit') {
                const currentPosition = editor.getPosition();
                editor.setValue(message.data);
                editor.setPosition(currentPosition);
            }
            
            setTimeout(() => {
                isUpdatingProgrammatically = false;
            }, 0);
        };
    });
}

// --- On Page Load ---
const params = new URLSearchParams(window.location.search);
const existingSessionId = params.get('session');
if (existingSessionId) {
    startEditorSession(existingSessionId);
}
