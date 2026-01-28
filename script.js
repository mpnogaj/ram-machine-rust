let worker = null;
let breakpoints = new Set();
let isDebugging = false;
let workerReady = false;
let messageIdCounter = 0;
const pendingMessages = new Map();

window.updateLineNumbers = function() {
    const programText = document.getElementById('program').value;
    const lines = programText.split('\n');
    const lineNumbersDiv = document.getElementById('lineNumbers');
    lineNumbersDiv.innerHTML = '';
    
    for (let i = 0; i < lines.length; i++) {
        const lineNum = document.createElement('div');
        lineNum.className = 'line-number';
        lineNum.textContent = i + 1;
        lineNum.dataset.line = i;
        
        if (breakpoints.has(i)) {
            lineNum.classList.add('breakpoint');
        }
        
        lineNum.onclick = () => toggleBreakpoint(i);
        lineNumbersDiv.appendChild(lineNum);
    }
};

function initWorker() {
    if (!worker) {
        worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
        
        worker.addEventListener('message', (event) => {
            const { id, type, success, result, error } = event.data;
            
            if (type === 'response') {
                const pending = pendingMessages.get(id);
                if (pending) {
                    pendingMessages.delete(id);
                    const { resolve, reject, originalType } = pending;
                    
                    if (success) {
                        resolve(result);
                    } else {
                        reject(new Error(error || 'Unknown error'));
                    }
                }
            }
        });
        
        worker.addEventListener('error', (error) => {
            showError(new Error('Worker error: ' + error.message));
            setButtonsIdle();
        });
        
        workerReady = true;
    }
    return worker;
}

function sendWorkerMessage(type, data = {}) {
    return new Promise((resolve, reject) => {
        if (!workerReady) {
            initWorker();
        }
        
        const id = messageIdCounter++;
        pendingMessages.set(id, { resolve, reject, originalType: type });
        
        worker.postMessage({ type, id, data });
    });
}

function setButtonsIdle() {
    document.getElementById('stepBtn').disabled = true;
    document.getElementById('continueBtn').disabled = true;
    document.getElementById('stopBtn').disabled = true;
    document.getElementById('runBtn').disabled = false;
    document.getElementById('runFullSpeedBtn').disabled = false;
}

function setButtonsRunning() {
    document.getElementById('runBtn').disabled = true;
    document.getElementById('runFullSpeedBtn').disabled = true;
    document.getElementById('stopBtn').disabled = false;
}

function setButtonsDebugging() {
    document.getElementById('stepBtn').disabled = false;
    document.getElementById('continueBtn').disabled = false;
    document.getElementById('stopBtn').disabled = false;
}

function showError(error, showOutputError = false) {
    const errorDiv = document.getElementById('error');
    errorDiv.textContent = 'Error: ' + error.message;
    errorDiv.style.display = 'block';
    
    if (showOutputError) {
        const outputDiv = document.getElementById('output');
        outputDiv.textContent = 'Error occurred. See error message above.';
        outputDiv.style.color = '#d32f2f';
    }
    
    console.error('Error:', error);
}

function toggleBreakpoint(line) {
    if (breakpoints.has(line)) {
        breakpoints.delete(line);
        if (worker && workerReady) {
            sendWorkerMessage('remove_breakpoint', { line }).catch(e => console.error(e));
        }
    } else {
        breakpoints.add(line);
        if (worker && workerReady) {
            sendWorkerMessage('set_breakpoint', { line }).catch(e => console.error(e));
        }
    }
    if (editorMode === 'visual') {
        updateVisualEditorBreakpoints();
    } else {
        updateLineNumbers();
    }
    if (isDebugging && worker && workerReady) {
        refreshDebugView();
    }
}

function refreshCurrentLine(currentLine) {
    if (!isDebugging && currentLine === undefined) {
        document.getElementById('currentLineInfo').style.display = 'none';
        return;
    }
    
    if (currentLine !== undefined) {
        const lineInfo = document.getElementById('currentLineInfo');
        lineInfo.textContent = `Current line: ${currentLine + 1}`;
        lineInfo.style.display = 'block';
        
        if (editorMode === 'visual') {
            // Highlight in visual editor
            const editorLines = document.querySelectorAll('#visualEditorLines tr');
            editorLines.forEach((line, idx) => {
                line.classList.remove('current');
                if (idx === currentLine) {
                    line.classList.add('current');
                }
            });
        } else {
            // Highlight in text editor
            const lineNumbers = document.querySelectorAll('.line-number');
            lineNumbers.forEach((ln, idx) => {
                ln.classList.remove('current');
                if (idx === currentLine) {
                    ln.classList.add('current');
                }
            });
        }
    }
}

async function refreshDebugView() {
    if (!worker || !workerReady || !isDebugging) return;
    
    try {
        const [memoryResult, outputResult, lineResult] = await Promise.all([
            sendWorkerMessage('get_memory'),
            sendWorkerMessage('get_output'),
            sendWorkerMessage('get_current_line')
        ]);
        
        if (memoryResult && memoryResult.memory) {
            updateMemoryView(memoryResult.memory);
        }
        
        if (outputResult && outputResult.output) {
            const outputArray = outputResult.output;
            document.getElementById('output').textContent = outputArray.join(' ') || '(empty output)';
            document.getElementById('output').style.color = '#333';
        }
        
        if (lineResult && lineResult.line !== undefined) {
            refreshCurrentLine(lineResult.line);
        }
    } catch (e) {
        console.error('Error refreshing debug view:', e);
    }
}

function updateMemoryView(memoryArray) {
    const memoryBody = document.getElementById('memoryBody');
    memoryBody.innerHTML = '';
    
    if (memoryArray.length === 0) {
        memoryBody.innerHTML = '<tr><td colspan="2" style="text-align: center; padding: 20px; color: #999;">Memory is empty.</td></tr>';
        return;
    }
    
    for (let i = 0; i < memoryArray.length; i++) {
        const cell = memoryArray[i];
        const row = document.createElement('tr');
        
        if (cell.address === 0) {
            row.classList.add('accumulator');
        }
        
        const addrCell = document.createElement('td');
        addrCell.className = 'address-col';
        addrCell.textContent = cell.address;
        row.appendChild(addrCell);
        
        const valueCell = document.createElement('td');
        valueCell.className = 'value-col';
        valueCell.textContent = cell.value;
        row.appendChild(valueCell);
        
        memoryBody.appendChild(row);
    }
}

async function runProgramInternal(ignoreBreakpoints = false) {
    const runBtn = document.getElementById('runBtn');
    const runFullSpeedBtn = document.getElementById('runFullSpeedBtn');
    const errorDiv = document.getElementById('error');
    const infoDiv = document.getElementById('info');
    const outputDiv = document.getElementById('output');
    
    setButtonsRunning();
    errorDiv.style.display = 'none';
    infoDiv.style.display = 'none';
    outputDiv.textContent = 'Running...';

    try {
        initWorker();
        
        // Get program text from appropriate editor
        let programText;
        if (editorMode === 'visual') {
            const visualLines = getVisualEditorLines();
            programText = convertVisualToText(visualLines);
            // Also update the hidden textarea for consistency
            document.getElementById('program').value = programText;
        } else {
            programText = document.getElementById('program').value;
        }
        
        const inputText = document.getElementById('input').value;

        if (!programText.trim()) {
            throw new Error('Program cannot be empty');
        }

        await sendWorkerMessage('load_program', { program: programText });
        await sendWorkerMessage('set_input', { input: inputText });
        await sendWorkerMessage('clear_breakpoints');
        
        if (!ignoreBreakpoints) {
            for (const bp of breakpoints) {
                await sendWorkerMessage('set_breakpoint', { line: bp });
            }
        }
        
        if (!ignoreBreakpoints && breakpoints.size > 0) {
            isDebugging = true;
            setButtonsDebugging();
            
            const continueResult = await sendWorkerMessage('continue_execution');
            
            if (continueResult && continueResult.continuing) {
                await refreshDebugView();
            } else {
                const [memoryResult, outputResult] = await Promise.all([
                    sendWorkerMessage('get_memory'),
                    sendWorkerMessage('get_output')
                ]);
                
                if (memoryResult && memoryResult.memory) {
                    updateMemoryView(memoryResult.memory);
                }
                
                if (outputResult && outputResult.output) {
                    const outputArray = outputResult.output;
                    outputDiv.textContent = outputArray.join(' ') || '(empty output)';
                } else {
                    outputDiv.textContent = '(empty output)';
                }
                outputDiv.style.color = '#333';
                
                isDebugging = false;
                setButtonsIdle();
                document.getElementById('currentLineInfo').style.display = 'none';
            }
        } else {
            const runResult = await sendWorkerMessage('run');
            
            if (runResult && runResult.output !== undefined) {
                outputDiv.textContent = runResult.output || '(empty output)';
            } else {
                outputDiv.textContent = '(empty output)';
            }
            outputDiv.style.color = '#333';
            
            try {
                const memoryResult = await sendWorkerMessage('get_memory');
                if (memoryResult && memoryResult.memory) {
                    updateMemoryView(memoryResult.memory);
                } else {
                    updateMemoryView([]);
                }
            } catch (memError) {
                console.warn('Could not get memory view:', memError);
                updateMemoryView([]);
            }
            
            setButtonsIdle();
        }
        
    } catch (error) {
        showError(error, true);
        setButtonsIdle();
        isDebugging = false;
    }
}

window.runProgram = async function() {
    await runProgramInternal(false);
};

window.runProgramFullSpeed = async function() {
    await runProgramInternal(true);
};

window.stepProgram = async function() {
    if (!worker || !workerReady || !isDebugging) return;
    
    try {
        const stepResult = await sendWorkerMessage('step');
        
        await refreshDebugView();
        
        if (!stepResult || !stepResult.continuing) {
            const outputResult = await sendWorkerMessage('get_output');
            if (outputResult && outputResult.output) {
                const outputArray = outputResult.output;
                document.getElementById('output').textContent = outputArray.join(' ') || '(empty output)';
            }
            isDebugging = false;
            setButtonsIdle();
            document.getElementById('currentLineInfo').style.display = 'none';
        }
    } catch (error) {
        showError(error);
        isDebugging = false;
        setButtonsIdle();
    }
};

window.continueProgram = async function() {
    if (!worker || !workerReady || !isDebugging) return;
    
    try {
        const continueResult = await sendWorkerMessage('continue_execution');
        
        await refreshDebugView();
        
        if (!continueResult || !continueResult.continuing) {
            const outputResult = await sendWorkerMessage('get_output');
            if (outputResult && outputResult.output) {
                const outputArray = outputResult.output;
                document.getElementById('output').textContent = outputArray.join(' ') || '(empty output)';
            }
            isDebugging = false;
            setButtonsIdle();
            document.getElementById('currentLineInfo').style.display = 'none';
        }
    } catch (error) {
        showError(error);
        isDebugging = false;
        setButtonsIdle();
    }
};

window.stopProgram = async function() {
    if (!worker || !workerReady) return;
    
    try {
        await sendWorkerMessage('stop');
        isDebugging = false;
        
        setButtonsIdle();
        document.getElementById('currentLineInfo').style.display = 'none';
        
        await refreshDebugView();
    } catch (error) {
        console.error('Stop error:', error);
    }
};

let editorMode = 'visual'; // 'visual' or 'text'

const COMMANDS = [
    { value: '', label: '' },
    { value: 'LOAD', label: 'LOAD', needsArg: 'operand' },
    { value: 'STORE', label: 'STORE', needsArg: 'address' },
    { value: 'ADD', label: 'ADD', needsArg: 'operand' },
    { value: 'SUB', label: 'SUB', needsArg: 'operand' },
    { value: 'MULT', label: 'MULT', needsArg: 'operand' },
    { value: 'DIV', label: 'DIV', needsArg: 'operand' },
    { value: 'READ', label: 'READ', needsArg: 'address' },
    { value: 'WRITE', label: 'WRITE', needsArg: 'operand' },
    { value: 'JUMP', label: 'JUMP', needsArg: 'label' },
    { value: 'JGTZ', label: 'JGTZ', needsArg: 'label' },
    { value: 'JZERO', label: 'JZERO', needsArg: 'label' },
    { value: 'HALT', label: 'HALT', needsArg: false },
];

function parseTextToVisual(text) {
    const lines = text.split('\n');
    const visualLines = [];
    
    for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) {
            // Comment line or empty line
            if (trimmed.startsWith('#')) {
                visualLines.push({
                    label: '',
                    command: '',
                    argument: '',
                    comment: trimmed.substring(1).trim()
                });
            } else {
                visualLines.push({
                    label: '',
                    command: '',
                    argument: '',
                    comment: ''
                });
            }
            continue;
        }
        
        // Parse instruction line
        let label = '';
        let command = '';
        let argument = '';
        let comment = '';
        
        // Extract comment first
        let commentIndex = trimmed.indexOf('#');
        let instructionPart = trimmed;
        if (commentIndex !== -1) {
            comment = trimmed.substring(commentIndex + 1).trim();
            instructionPart = trimmed.substring(0, commentIndex).trim();
        }
        
        // Parse instruction part (without comment)
        if (!instructionPart) {
            // Only comment, no instruction
            visualLines.push({ label, command, argument, comment });
            continue;
        }
        
        const parts = instructionPart.split(/\s+/);
        
        if (parts[0].endsWith(':')) {
            label = parts[0].slice(0, -1);
            if (parts.length > 1) {
                command = parts[1].trim().toUpperCase();
                argument = parts.slice(2).join(' ');
            }
        } else {
            command = parts[0].trim().toUpperCase();
            argument = parts.slice(1).join(' ');
        }
        
        visualLines.push({ label, command, argument, comment });
    }
    
    return visualLines.length > 0 ? visualLines : [{ label: '', command: '', argument: '', comment: '' }];
}

function convertVisualToText(visualLines) {
    const lines = [];
    
    for (const line of visualLines) {
        if (!line.command && !line.comment && !line.label) {
            // Empty line
            lines.push('');
            continue;
        }
        
        let textLine = '';
        
        if (line.label) {
            textLine += line.label + ':';
        }
        
        if (line.command) {
            if (textLine) textLine += ' ';
            textLine += line.command;
        }
        
        if (line.argument) {
            if (textLine) textLine += ' ';
            textLine += line.argument;
        }
        
        if (line.comment) {
            if (textLine) textLine += ' ';
            textLine += '# ' + line.comment;
        }
        
        lines.push(textLine);
    }
    
    return lines.join('\n');
}

function getVisualEditorLines() {
    const container = document.getElementById('visualEditorLines');
    const lines = [];
    
    for (const row of container.children) {
        const labelInput = row.querySelector('.col-label input');
        const commandSelect = row.querySelector('.col-command select');
        const argumentInput = row.querySelector('.col-argument input');
        const commentInput = row.querySelector('.col-comment input');
        
        lines.push({
            label: labelInput ? labelInput.value.trim() : '',
            command: commandSelect ? commandSelect.value : '',
            argument: argumentInput ? argumentInput.value.trim() : '',
            comment: commentInput ? commentInput.value.trim() : ''
        });
    }
    
    return lines;
}

function updateProgramFromVisual() {
    const visualLines = getVisualEditorLines();
    const text = convertVisualToText(visualLines);
    document.getElementById('program').value = text;
    updateLineNumbers();
}

function createEditorLine(lineData = { label: '', command: '', argument: '', comment: '' }, index = -1) {
    const row = document.createElement('tr');
    //row.classList.add('editor-line');
    row.classList.add('visual-editor-line');
    if (index !== -1) {
        row.dataset.index = index;
        if (breakpoints.has(index)) {
            row.classList.add('breakpoint');
        }
    }
    
    // Add click handler for breakpoint toggling (double-click)
    if (index !== -1) {
        row.title = 'Double-click to toggle breakpoint';
        row.addEventListener('dblclick', () => {
            toggleBreakpoint(index);
        });
    }
    
    // Breakpoint indicator column
    const breakpointCell = document.createElement('td');
    breakpointCell.className = 'editor-col-breakpoint';
    if (index !== -1) {
        breakpointCell.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            toggleBreakpoint(index);
        });
        breakpointCell.style.cursor = 'pointer';
    }
    const breakpointIndicator = document.createElement('div');
    breakpointIndicator.className = 'breakpoint-indicator';
    breakpointIndicator.title = 'Click to toggle breakpoint';
    breakpointCell.appendChild(breakpointIndicator);
    row.appendChild(breakpointCell);
    
    // Label column
    const labelCell = document.createElement('td');
    labelCell.className = 'col-label';
    const labelInput = document.createElement('input');
    labelInput.type = 'text';
    labelInput.placeholder = 'label';
    labelInput.value = lineData.label || '';
    labelInput.spellcheck = false;
    labelInput.addEventListener('input', updateProgramFromVisual);
    labelCell.appendChild(labelInput);
    row.appendChild(labelCell);
    
    // Command column
    const commandCell = document.createElement('td');
    commandCell.className = 'col-command';
    const commandSelect = document.createElement('select');
    COMMANDS.forEach(cmd => {
        const option = document.createElement('option');
        option.value = cmd.value;
        option.textContent = cmd.label;
        if (cmd.value === lineData.command) {
            option.selected = true;
        }
        commandSelect.appendChild(option);
    });
    commandSelect.addEventListener('change', (e) => {
        const selectedCmd = COMMANDS.find(c => c.value === e.target.value);
        const argInput = row.querySelector('.col-argument input');
        if (argInput) {
            if (!selectedCmd || !selectedCmd.needsArg) {
                argInput.placeholder = '';
                argInput.disabled = true;
                argInput.value = ''; // Clear argument for commands that don't need it
            } else {
                argInput.disabled = false;
                if (selectedCmd.needsArg === 'operand') {
                    argInput.placeholder = '=value, addr, or ^addr';
                } else if (selectedCmd.needsArg === 'address') {
                    argInput.placeholder = 'addr or ^addr';
                } else if (selectedCmd.needsArg === 'label') {
                    argInput.placeholder = 'label name';
                }
            }
        }
        updateProgramFromVisual();
    });
    commandCell.appendChild(commandSelect);
    row.appendChild(commandCell);
    
    // Argument column
    const argumentCell = document.createElement('td');
    argumentCell.className = 'col-argument';
    const argumentInput = document.createElement('input');
    argumentInput.type = 'text';
    argumentInput.value = lineData.argument || '';
    argumentInput.spellcheck = false;
    const selectedCmd = COMMANDS.find(c => c.value === lineData.command);
    if (selectedCmd && selectedCmd.needsArg) {
        if (selectedCmd.needsArg === 'operand') {
            argumentInput.placeholder = '=value, addr, or ^addr';
        } else if (selectedCmd.needsArg === 'address') {
            argumentInput.placeholder = 'addr or ^addr';
        } else if (selectedCmd.needsArg === 'label') {
            argumentInput.placeholder = 'label name';
        }
    } else {
        argumentInput.disabled = true;
    }
    argumentInput.addEventListener('input', updateProgramFromVisual);
    argumentCell.appendChild(argumentInput);
    row.appendChild(argumentCell);
    
    // Comment column
    const commentCell = document.createElement('td');
    commentCell.className = 'col-comment';
    const commentInput = document.createElement('input');
    commentInput.type = 'text';
    commentInput.placeholder = 'comment';
    commentInput.value = lineData.comment || '';
    commentInput.spellcheck = false;
    commentInput.addEventListener('input', updateProgramFromVisual);
    commentCell.appendChild(commentInput);
    row.appendChild(commentCell);
    
    // Action column
    const actionCell = document.createElement('td');
    actionCell.className = 'col-action';
    const deleteBtn = document.createElement('button');
    deleteBtn.textContent = '×';
    deleteBtn.title = 'Delete line';
    deleteBtn.addEventListener('click', () => {
        row.remove();
        updateProgramFromVisual();
    });
    actionCell.appendChild(deleteBtn);
    row.appendChild(actionCell);
    
    return row;
}

function renderVisualEditor(text) {
    const container = document.getElementById('visualEditorLines');
    container.innerHTML = '';
    
    const visualLines = parseTextToVisual(text);
    visualLines.forEach((lineData, index) => {
        const row = createEditorLine(lineData, index);
        container.appendChild(row);
    });
    
    // Update breakpoint visual state
    updateVisualEditorBreakpoints();
}

function updateVisualEditorBreakpoints() {
    if (editorMode !== 'visual') return;
    
    const editorLines = document.querySelectorAll('#visualEditorLines tr');
    editorLines.forEach((line) => {
        const index = parseInt(line.dataset.index);
        if (!isNaN(index) && breakpoints.has(index)) {
            line.classList.add('breakpoint');
        } else {
            line.classList.remove('breakpoint');
        }
    });
}

function switchEditorMode() {
    if (editorMode === 'visual') {
        // Switch to text mode
        const visualLines = getVisualEditorLines();
        const text = convertVisualToText(visualLines);
        document.getElementById('program').value = text;
        
        document.getElementById('visualEditorContainer').style.display = 'none';
        document.getElementById('textEditorContainer').style.display = 'block';
        document.getElementById('toggleEditorMode').textContent = 'Switch to Visual Mode';
        editorMode = 'text';
        updateLineNumbers();
    } else {
        // Switch to visual mode
        const text = document.getElementById('program').value;
        renderVisualEditor(text);
        
        document.getElementById('textEditorContainer').style.display = 'none';
        document.getElementById('visualEditorContainer').style.display = 'block';
        document.getElementById('toggleEditorMode').textContent = 'Switch to Text Mode';
        editorMode = 'visual';
    }
}

function getCurrentProgramText() {
    if (editorMode === 'visual') {
        const visualLines = getVisualEditorLines();
        return convertVisualToText(visualLines);
    } else {
        return document.getElementById('program').value;
    }
}

async function downloadProgram() {
    const programText = getCurrentProgramText();
    
    // Try to use File System Access API for better UX (requires HTTPS or localhost)
    if ('showSaveFilePicker' in window) {
        try {
            const fileHandle = await window.showSaveFilePicker({
                suggestedName: 'program.ram',
                types: [{
                    description: 'RAM Machine Program',
                    accept: { 'text/plain': ['.ram'] }
                }]
            });
            const writable = await fileHandle.createWritable();
            await writable.write(programText);
            await writable.close();
            // Show success message
            const infoDiv = document.getElementById('info');
            infoDiv.textContent = 'File saved successfully!';
            infoDiv.style.display = 'block';
            setTimeout(() => {
                infoDiv.style.display = 'none';
            }, 3000);
            return;
        } catch (err) {
            // User cancelled - don't proceed with fallback
            if (err.name === 'AbortError') {
                return;
            }
            // API failed for other reasons, fall back to download method
            console.warn('File System Access API failed, using fallback:', err);
        }
    }
    
    // Fallback: use download attribute method
    const blob = new Blob([programText], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'program.ram';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

function setupEventListeners() {
    document.getElementById('program').addEventListener('input', updateLineNumbers);
    document.getElementById('runBtn').addEventListener('click', runProgram);
    document.getElementById('runFullSpeedBtn').addEventListener('click', runProgramFullSpeed);
    document.getElementById('stepBtn').addEventListener('click', stepProgram);
    document.getElementById('continueBtn').addEventListener('click', continueProgram);
    document.getElementById('stopBtn').addEventListener('click', stopProgram);
    document.getElementById('downloadBtn').addEventListener('click', downloadProgram);
    document.getElementById('toggleEditorMode').addEventListener('click', switchEditorMode);
    document.getElementById('addLineBtn').addEventListener('click', () => {
        const container = document.getElementById('visualEditorLines');
        const index = container.children.length;
        const row = createEditorLine({ label: '', command: '', argument: '', comment: '' }, index);
        container.appendChild(row);
        updateProgramFromVisual();
    });
}

window.addEventListener('load', async () => {
    setupEventListeners();
    try {
        initWorker();
        document.getElementById('info').textContent = 'WASM module loading in background worker...';
        document.getElementById('info').style.display = 'block';
        
        // Initialize visual editor with default content
        const defaultText = document.getElementById('program').value || '';
        if (editorMode === 'visual') {
            renderVisualEditor(defaultText);
        } else {
            updateLineNumbers();
        }
        
        setTimeout(() => {
            document.getElementById('info').textContent = 'WASM module loaded successfully. Ready to run programs.';
        }, 1000);
    } catch (error) {
        showError(new Error('Failed to initialize worker: ' + error.message));
    }
});
