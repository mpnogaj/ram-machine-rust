/* tslint:disable */
/* eslint-disable */

export class RamMachine {
    free(): void;
    [Symbol.dispose](): void;
    clear_breakpoints(): void;
    continue_execution(): boolean;
    get_breakpoints(): Array<any>;
    get_current_line(): number;
    get_memory(): Array<any>;
    get_output(): Array<any>;
    load_program(program_source: string): void;
    constructor();
    remove_breakpoint(line: number): void;
    reset_stop_flag(): void;
    run(): string;
    run_chunk(chunk_size: number): object;
    set_breakpoint(line: number): void;
    set_input(input: string): void;
    step(): boolean;
    stop(): void;
}

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly __wbg_rammachine_free: (a: number, b: number) => void;
    readonly rammachine_new: () => number;
    readonly rammachine_set_breakpoint: (a: number, b: number) => void;
    readonly rammachine_remove_breakpoint: (a: number, b: number) => void;
    readonly rammachine_clear_breakpoints: (a: number) => void;
    readonly rammachine_get_breakpoints: (a: number) => any;
    readonly rammachine_load_program: (a: number, b: number, c: number) => [number, number];
    readonly rammachine_set_input: (a: number, b: number, c: number) => [number, number];
    readonly rammachine_run: (a: number) => [number, number, number, number];
    readonly rammachine_run_chunk: (a: number, b: number) => [number, number, number];
    readonly rammachine_step: (a: number) => [number, number, number];
    readonly rammachine_continue_execution: (a: number) => [number, number, number];
    readonly rammachine_get_current_line: (a: number) => [number, number, number];
    readonly rammachine_get_memory: (a: number) => [number, number, number];
    readonly rammachine_get_output: (a: number) => [number, number, number];
    readonly rammachine_stop: (a: number) => [number, number];
    readonly rammachine_reset_stop_flag: (a: number) => [number, number];
    readonly __wbindgen_exn_store: (a: number) => void;
    readonly __externref_table_alloc: () => number;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __externref_table_dealloc: (a: number) => void;
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
