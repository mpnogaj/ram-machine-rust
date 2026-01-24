use crate::error::{RamError, Result};
use num_bigint::BigInt;
use std::collections::HashMap;

#[derive(Debug, Clone)]
pub struct Machine {
    memory: HashMap<usize, BigInt>,
    input_tape: Vec<BigInt>,
    input_head: usize,
    output_tape: Vec<BigInt>,
    output_head: usize,
}

impl Machine {
    pub fn new(input_tape: Vec<BigInt>) -> Self {
        Machine {
            memory: HashMap::new(),
            input_tape,
            input_head: 0,
            output_tape: Vec::new(),
            output_head: 0,
        }
    }

    pub fn get_accumulator(&self) -> BigInt {
        self.memory
            .get(&0)
            .cloned()
            .unwrap_or_else(|| BigInt::from(0))
    }

    pub fn set_accumulator(&mut self, value: BigInt) {
        self.memory.insert(0, value);
    }

    pub fn get_memory(&self, addr: usize) -> BigInt {
        self.memory
            .get(&addr)
            .cloned()
            .unwrap_or_else(|| BigInt::from(0))
    }

    pub fn set_memory(&mut self, addr: usize, value: BigInt) {
        self.memory.insert(addr, value);
    }

    pub fn read_input(&mut self) -> Result<BigInt> {
        if self.input_head >= self.input_tape.len() {
            return Err(RamError::EmptyInputTape);
        }
        let value = self.input_tape[self.input_head].clone();
        self.input_head += 1;
        Ok(value)
    }

    pub fn write_output(&mut self, value: BigInt) {
        self.output_tape.push(value);
        self.output_head += 1;
    }

    pub fn get_output(&self) -> &[BigInt] {
        &self.output_tape
    }

    pub fn get_memory_view(&self) -> Vec<(usize, BigInt)> {
        let mut cells: Vec<(usize, BigInt)> = self
            .memory
            .iter()
            .map(|(addr, value)| (*addr, value.clone()))
            .collect();
        cells.sort_by_key(|(addr, _)| *addr);
        cells
    }
}
