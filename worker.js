import initRamMachine, { RamMachine } from './pkg/ram_machine.js';

let machine = null;
let wasmInitialized = false;

async function initWasm() {
    if (!wasmInitialized) {
        await initRamMachine();
        wasmInitialized = true;
    }
    if (!machine) {
        machine = new RamMachine();
    }
}

self.addEventListener('message', async (event) => {
    const { type, id, data = {} } = event.data;

    if (id === undefined) {
        console.error('Received message without id:', event.data);
        return;
    }

    try {
        await initWasm();

        let result;
        let error = null;
        try {
            switch (type) {
                case 'load_program':
                    machine.load_program(data.program);
                    result = {};
                    break;

                case 'set_input':
                    machine.set_input(data.input);
                    result = {};
                    break;

                case 'run':
                    // Reset stop flag at the start of a new run
                    machine.reset_stop_flag();
                    
                    // Use chunked execution to allow stop messages to be processed
                    const CHUNK_SIZE = 1000; // Execute 1000 instructions per chunk
                    let runFinished = false;
                    
                    // Run in chunks with setTimeout to yield control
                    const runChunked = () => {
                        return new Promise((resolve, reject) => {
                            const executeChunk = () => {
                                try {
                                    if (runFinished) {
                                        const output = machine.get_output();
                                        resolve({ output: Array.from(output).map(v => String(v)) });
                                        return;
                                    }
                                    
                                    const chunkResult = machine.run_chunk(CHUNK_SIZE);
                                    runFinished = chunkResult.finished;
                                    
                                    if (runFinished) {
                                        const output = machine.get_output();
                                        resolve({ output: Array.from(output).map(v => String(v)) });
                                    } else {
                                        // Yield control and continue - this allows stop messages to be processed
                                        setTimeout(executeChunk, 0);
                                    }
                                } catch (e) {
                                    reject(e);
                                }
                            };
                            
                            executeChunk();
                        });
                    };
                    
                    result = await runChunked();
                    break;

                case 'step':
                    const stepContinuing = machine.step();
                    result = { continuing: stepContinuing };
                    break;

                case 'continue_execution':
                    const continuing2 = machine.continue_execution();
                    result = { continuing: continuing2 };
                    break;

                case 'get_current_line':
                    const line = machine.get_current_line();
                    result = { line };
                    break;

                case 'get_memory':
                    const memory = machine.get_memory();
                    const memoryArray = Array.from(memory).map(cell => ({
                        address: cell.address,
                        value: cell.value
                    }));
                    result = { memory: memoryArray };
                    break;

                case 'get_output':
                    const getOutputArray = machine.get_output();
                    result = { output: Array.from(getOutputArray).map(v => String(v)) };
                    break;

                case 'stop':
                    machine.stop();
                    result = {};
                    break;

                case 'set_breakpoint':
                    machine.set_breakpoint(data.line);
                    result = {};
                    break;

                case 'remove_breakpoint':
                    machine.remove_breakpoint(data.line);
                    result = {};
                    break;

                case 'clear_breakpoints':
                    machine.clear_breakpoints();
                    result = {};
                    break;

                default:
                    error = `Unknown message type: ${type}`;
            }
        } catch (e) {
            error = e.message || String(e);
        }

        self.postMessage({
            id,
            type: 'response',
            success: error === null,
            result: error === null ? result : null,
            error
        });
    } catch (e) {
        self.postMessage({
            id,
            type: 'response',
            success: false,
            result: null,
            error: e.message || String(e)
        });
    }
});
