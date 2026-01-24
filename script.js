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
    updateLineNumbers();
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
        
        const lineNumbers = document.querySelectorAll('.line-number');
        lineNumbers.forEach((ln, idx) => {
            ln.classList.remove('current');
            if (idx === currentLine) {
                ln.classList.add('current');
            }
        });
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
        
        const programText = document.getElementById('program').value;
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

function setupEventListeners() {
    document.getElementById('program').addEventListener('input', updateLineNumbers);
    document.getElementById('runBtn').addEventListener('click', runProgram);
    document.getElementById('runFullSpeedBtn').addEventListener('click', runProgramFullSpeed);
    document.getElementById('stepBtn').addEventListener('click', stepProgram);
    document.getElementById('continueBtn').addEventListener('click', continueProgram);
    document.getElementById('stopBtn').addEventListener('click', stopProgram);
}

window.addEventListener('load', async () => {
    setupEventListeners();
    try {
        initWorker();
        document.getElementById('info').textContent = 'WASM module loading in background worker...';
        document.getElementById('info').style.display = 'block';
        updateLineNumbers();
        
        setTimeout(() => {
            document.getElementById('info').textContent = 'WASM module loaded successfully. Ready to run programs.';
        }, 1000);
    } catch (error) {
        showError(new Error('Failed to initialize worker: ' + error.message));
    }
});
