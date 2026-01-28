/* tslint:disable */
/* eslint-disable */
export const memory: WebAssembly.Memory;
export const __wbg_rammachine_free: (a: number, b: number) => void;
export const rammachine_new: () => number;
export const rammachine_set_breakpoint: (a: number, b: number) => void;
export const rammachine_remove_breakpoint: (a: number, b: number) => void;
export const rammachine_clear_breakpoints: (a: number) => void;
export const rammachine_get_breakpoints: (a: number) => any;
export const rammachine_load_program: (a: number, b: number, c: number) => [number, number];
export const rammachine_set_input: (a: number, b: number, c: number) => [number, number];
export const rammachine_run: (a: number) => [number, number, number, number];
export const rammachine_run_chunk: (a: number, b: number) => [number, number, number];
export const rammachine_step: (a: number) => [number, number, number];
export const rammachine_continue_execution: (a: number) => [number, number, number];
export const rammachine_get_current_line: (a: number) => [number, number, number];
export const rammachine_get_memory: (a: number) => [number, number, number];
export const rammachine_get_output: (a: number) => [number, number, number];
export const rammachine_stop: (a: number) => [number, number];
export const rammachine_reset_stop_flag: (a: number) => [number, number];
export const __wbindgen_exn_store: (a: number) => void;
export const __externref_table_alloc: () => number;
export const __wbindgen_externrefs: WebAssembly.Table;
export const __externref_table_dealloc: (a: number) => void;
export const __wbindgen_malloc: (a: number, b: number) => number;
export const __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
export const __wbindgen_free: (a: number, b: number, c: number) => void;
export const __wbindgen_start: () => void;
