mod error;
mod operand;
mod instruction;
mod machine;
mod parser;
mod interpreter;

use wasm_bindgen::prelude::*;
use js_sys;
use std::collections::HashSet;
use crate::parser::Program;
use crate::interpreter::Interpreter;
use num_bigint::BigInt;

#[wasm_bindgen]
pub struct RamMachine {
    interpreter: Option<Interpreter>,
    breakpoints: std::collections::HashSet<usize>,
    is_debugging: bool,
}

#[wasm_bindgen]
impl RamMachine {
    #[wasm_bindgen(constructor)]
    pub fn new() -> RamMachine {
        RamMachine {
            interpreter: None,
            breakpoints: std::collections::HashSet::new(),
            is_debugging: false,
        }
    }

    #[wasm_bindgen]
    pub fn set_breakpoint(&mut self, line: usize) {
        self.breakpoints.insert(line);
    }

    #[wasm_bindgen]
    pub fn remove_breakpoint(&mut self, line: usize) {
        self.breakpoints.remove(&line);
    }

    #[wasm_bindgen]
    pub fn clear_breakpoints(&mut self) {
        self.breakpoints.clear();
    }

    #[wasm_bindgen]
    pub fn get_breakpoints(&self) -> js_sys::Array {
        let array = js_sys::Array::new();
        let mut sorted: Vec<usize> = self.breakpoints.iter().cloned().collect();
        sorted.sort();
        for line in sorted {
            array.push(&JsValue::from(line as u32));
        }
        array
    }

    #[wasm_bindgen]
    pub fn load_program(&mut self, program_source: &str) -> std::result::Result<(), JsValue> {
        let program = match Program::parse(program_source) {
            Ok(p) => p,
            Err(e) => return Err(JsValue::from_str(&format!("{}", e))),
        };
        self.interpreter = Some(Interpreter::new(program, Vec::new()));
        Ok(())
    }

    #[wasm_bindgen]
    pub fn set_input(&mut self, input: &str) -> std::result::Result<(), JsValue> {
        let input_tape = match parse_input_tape(input) {
            Ok(t) => t,
            Err(e) => return Err(JsValue::from_str(&format!("{}", e))),
        };
        
        if let Some(interpreter) = &self.interpreter {
            let program = interpreter.get_program();
            self.interpreter = Some(Interpreter::new(program, input_tape));
        } else {
            return Err(JsValue::from_str("Program not loaded"));
        }
        Ok(())
    }

    #[wasm_bindgen]
    pub fn run(&mut self) -> std::result::Result<String, JsValue> {
        let interpreter = match self.interpreter.as_mut() {
            Some(i) => i,
            None => return Err(JsValue::from_str("Program not loaded")),
        };
        
        match interpreter.run() {
            Ok(_) => {},
            Err(e) => return Err(JsValue::from_str(&format!("{}", e))),
        }
        
        let output: Vec<String> = interpreter.get_output()
            .iter()
            .map(|v| v.to_string())
            .collect();
        
        Ok(output.join(" "))
    }

    #[wasm_bindgen]
    pub fn step(&mut self) -> std::result::Result<bool, JsValue> {
        let interpreter = match self.interpreter.as_mut() {
            Some(i) => i,
            None => return Err(JsValue::from_str("Program not loaded")),
        };
        
        match interpreter.step(&self.breakpoints) {
            Ok(continuing) => Ok(continuing),
            Err(e) => Err(JsValue::from_str(&format!("{}", e))),
        }
    }

    #[wasm_bindgen]
    pub fn continue_execution(&mut self) -> std::result::Result<bool, JsValue> {
        let interpreter = match self.interpreter.as_mut() {
            Some(i) => i,
            None => return Err(JsValue::from_str("Program not loaded")),
        };
        
        match interpreter.run_until_breakpoint(&self.breakpoints) {
            Ok(continuing) => Ok(continuing),
            Err(e) => Err(JsValue::from_str(&format!("{}", e))),
        }
    }

    #[wasm_bindgen]
    pub fn get_current_line(&self) -> std::result::Result<usize, JsValue> {
        let interpreter = match &self.interpreter {
            Some(i) => i,
            None => return Err(JsValue::from_str("Program not loaded")),
        };
        Ok(interpreter.get_pc())
    }

    #[wasm_bindgen]
    pub fn get_memory(&self) -> std::result::Result<js_sys::Array, JsValue> {
        let interpreter = match &self.interpreter {
            Some(i) => i,
            None => return Err(JsValue::from_str("Program not loaded")),
        };
        
        let memory_view = interpreter.get_memory_view();
        let array = js_sys::Array::new();
        
        for (addr, value) in memory_view {
            let obj = js_sys::Object::new();
            js_sys::Reflect::set(&obj, &JsValue::from_str("address"), &JsValue::from(addr as u32))?;
            js_sys::Reflect::set(&obj, &JsValue::from_str("value"), &JsValue::from_str(&value.to_string()))?;
            array.push(&obj);
        }
        
        Ok(array)
    }

    #[wasm_bindgen]
    pub fn get_output(&self) -> std::result::Result<js_sys::Array, JsValue> {
        let interpreter = match &self.interpreter {
            Some(i) => i,
            None => return Err(JsValue::from_str("Program not loaded")),
        };
        
        let output = interpreter.get_output();
        let array = js_sys::Array::new();
        
        for value in output {
            array.push(&JsValue::from_str(&value.to_string()));
        }
        
        Ok(array)
    }

    #[wasm_bindgen]
    pub fn stop(&mut self) -> std::result::Result<(), JsValue> {
        let interpreter = match self.interpreter.as_mut() {
            Some(i) => i,
            None => return Err(JsValue::from_str("Program not loaded")),
        };
        interpreter.stop();
        Ok(())
    }
}

fn parse_input_tape(input: &str) -> crate::error::Result<Vec<BigInt>> {
    let mut tape = Vec::new();
    for token in input.split_whitespace() {
        let value = token.parse::<i64>()
            .map(BigInt::from)
            .map_err(|_| crate::error::RamError::ParseError {
                line: 0,
                message: format!("Invalid input value: {}", token),
            })?;
        tape.push(value);
    }
    Ok(tape)
}
