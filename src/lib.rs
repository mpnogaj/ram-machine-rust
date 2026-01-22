mod error;
mod operand;
mod instruction;
mod machine;
mod parser;
mod interpreter;

use wasm_bindgen::prelude::*;
use js_sys;
use crate::parser::Program;
use crate::interpreter::Interpreter;
use num_bigint::BigInt;

#[wasm_bindgen]
pub struct RamMachine {
    interpreter: Option<Interpreter>,
}

#[wasm_bindgen]
impl RamMachine {
    #[wasm_bindgen(constructor)]
    pub fn new() -> RamMachine {
        RamMachine {
            interpreter: None,
        }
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
