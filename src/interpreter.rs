use crate::error::{RamError, Result};
use crate::instruction::{Instruction, JumpTarget};
use crate::machine::Machine;
use crate::operand::Operand;
use crate::parser::Program;
use num_bigint::BigInt;

fn bigint_to_usize(value: &BigInt) -> Result<usize> {
    if value < &BigInt::from(0) {
        let i64_val = value.to_string().parse::<i64>().unwrap_or(0);
        return Err(RamError::InvalidMemoryAddress(i64_val));
    }
    let i64_val = value
        .to_string()
        .parse::<i64>()
        .map_err(|_| RamError::InvalidMemoryAddress(0))?;
    if i64_val < 0 || i64_val > usize::MAX as i64 {
        return Err(RamError::InvalidMemoryAddress(i64_val));
    }
    Ok(i64_val as usize)
}

pub struct Interpreter {
    machine: Machine,
    program: Program,
    pc: usize,
    should_stop: bool,
}

impl Interpreter {
    pub fn new(program: Program, input_tape: Vec<BigInt>) -> Self {
        Interpreter {
            machine: Machine::new(input_tape),
            program,
            pc: 0,
            should_stop: false,
        }
    }

    pub fn stop(&mut self) {
        self.should_stop = true;
    }

    pub fn reset_stop_flag(&mut self) {
        self.should_stop = false;
    }

    pub fn run(&mut self) -> Result<()> {
        self.should_stop = false;
        loop {
            if self.should_stop {
                break;
            }

            if self.pc >= self.program.instructions.len() {
                break;
            }

            let instruction = &self.program.instructions[self.pc].clone();

            match self.execute_instruction(instruction)? {
                ControlFlow::Continue => {
                    self.pc += 1;
                }
                ControlFlow::Jump(target) => {
                    self.pc = target;
                }
                ControlFlow::Halt => {
                    break;
                }
            }
        }

        Ok(())
    }

    fn execute_instruction(&mut self, instruction: &Instruction) -> Result<ControlFlow> {
        match instruction {
            Instruction::Load(op) => {
                let value = self.resolve_operand(op)?;
                self.machine.set_accumulator(value);
                Ok(ControlFlow::Continue)
            }
            Instruction::Store(addr) => {
                let value = self.machine.get_accumulator();
                self.machine.set_memory(*addr, value);
                Ok(ControlFlow::Continue)
            }
            Instruction::StoreIndirect(addr) => {
                let indirect_addr = self.machine.get_memory(*addr);
                let indirect_addr_usize = bigint_to_usize(&indirect_addr)?;
                let value = self.machine.get_accumulator();
                self.machine.set_memory(indirect_addr_usize, value);
                Ok(ControlFlow::Continue)
            }
            Instruction::Add(op) => {
                let value = self.resolve_operand(op)?;
                let acc = self.machine.get_accumulator();
                self.machine.set_accumulator(acc + value);
                Ok(ControlFlow::Continue)
            }
            Instruction::Sub(op) => {
                let value = self.resolve_operand(op)?;
                let acc = self.machine.get_accumulator();
                self.machine.set_accumulator(acc - value);
                Ok(ControlFlow::Continue)
            }
            Instruction::Mult(op) => {
                let value = self.resolve_operand(op)?;
                let acc = self.machine.get_accumulator();
                self.machine.set_accumulator(acc * value);
                Ok(ControlFlow::Continue)
            }
            Instruction::Div(op) => {
                let value = self.resolve_operand(op)?;
                if value == BigInt::from(0) {
                    return Err(RamError::DivisionByZero);
                }
                let acc = self.machine.get_accumulator();
                self.machine.set_accumulator(acc / value);
                Ok(ControlFlow::Continue)
            }
            Instruction::Read(addr) => {
                let value = self.machine.read_input()?;
                self.machine.set_memory(*addr, value);
                Ok(ControlFlow::Continue)
            }
            Instruction::ReadIndirect(addr) => {
                let indirect_addr = self.machine.get_memory(*addr);
                let indirect_addr_usize = bigint_to_usize(&indirect_addr)?;
                let value = self.machine.read_input()?;
                self.machine.set_memory(indirect_addr_usize, value);
                Ok(ControlFlow::Continue)
            }
            Instruction::Write(op) => {
                let value = self.resolve_operand(op)?;
                self.machine.write_output(value);
                Ok(ControlFlow::Continue)
            }
            Instruction::Jump(target) => {
                let line = self.resolve_jump_target(target)?;
                Ok(ControlFlow::Jump(line))
            }
            Instruction::Jgtz(target) => {
                let acc = self.machine.get_accumulator();
                if acc > BigInt::from(0) {
                    let line = self.resolve_jump_target(target)?;
                    Ok(ControlFlow::Jump(line))
                } else {
                    Ok(ControlFlow::Continue)
                }
            }
            Instruction::Jzero(target) => {
                let acc = self.machine.get_accumulator();
                if acc == BigInt::from(0) {
                    let line = self.resolve_jump_target(target)?;
                    Ok(ControlFlow::Jump(line))
                } else {
                    Ok(ControlFlow::Continue)
                }
            }
            Instruction::Halt => Ok(ControlFlow::Halt),
            Instruction::Noop => Ok(ControlFlow::Continue),
        }
    }

    fn resolve_operand(&self, operand: &Operand) -> Result<BigInt> {
        match operand {
            Operand::Immediate(value) => Ok(value.clone()),
            Operand::Direct(addr) => Ok(self.machine.get_memory(*addr)),
            Operand::Indirect(addr) => {
                let indirect_addr = self.machine.get_memory(*addr);
                let indirect_addr_usize = bigint_to_usize(&indirect_addr)?;
                Ok(self.machine.get_memory(indirect_addr_usize))
            }
        }
    }

    fn resolve_jump_target(&self, target: &JumpTarget) -> Result<usize> {
        match target {
            JumpTarget::Label(label) => {
                self.program
                    .labels
                    .get(label)
                    .copied()
                    .ok_or_else(|| RamError::LabelNotFound(label.clone()))
            }
            JumpTarget::Operand(operand) => {
                let value = self.resolve_operand(operand)?;
                bigint_to_usize(&value)
            }
        }
    }

    pub fn get_output(&self) -> &[BigInt] {
        self.machine.get_output()
    }

    pub fn get_program(&self) -> Program {
        self.program.clone()
    }

    pub fn get_memory_view(&self) -> Vec<(usize, BigInt)> {
        self.machine.get_memory_view()
    }

    pub fn get_pc(&self) -> usize {
        self.pc
    }

    pub fn should_stop(&self) -> bool {
        self.should_stop
    }

    pub fn increment_pc(&mut self) {
        self.pc += 1;
    }

    pub fn set_pc(&mut self, pc: usize) {
        self.pc = pc;
    }

    pub fn run_chunk(&mut self, max_steps: usize) -> Result<(bool, usize)> {
        let mut steps_executed = 0;
        let mut finished = false;

        while steps_executed < max_steps {
            if self.should_stop {
                break;
            }

            if self.pc >= self.program.instructions.len() {
                finished = true;
                break;
            }

            let instruction = &self.program.instructions[self.pc].clone();

            match self.execute_instruction(instruction)? {
                ControlFlow::Continue => {
                    self.pc += 1;
                }
                ControlFlow::Jump(target) => {
                    self.pc = target;
                }
                ControlFlow::Halt => {
                    finished = true;
                    break;
                }
            }

            steps_executed += 1;
        }

        Ok((finished, steps_executed))
    }

    pub fn step(&mut self, breakpoints: &std::collections::HashSet<usize>) -> Result<bool> {
        if self.should_stop {
            return Ok(false);
        }

        if self.pc >= self.program.instructions.len() {
            return Ok(false);
        }

        let instruction = &self.program.instructions[self.pc].clone();

        match self.execute_instruction(instruction)? {
            ControlFlow::Continue => {
                self.pc += 1;
            }
            ControlFlow::Jump(target) => {
                self.pc = target;
            }
            ControlFlow::Halt => {
                return Ok(false);
            }
        }

        if self.should_stop {
            return Ok(false);
        }

        if self.pc >= self.program.instructions.len() {
            return Ok(false);
        }

        if breakpoints.contains(&self.pc) {
            return Ok(true);
        }

        Ok(true)
    }

    pub fn run_until_breakpoint(
        &mut self,
        breakpoints: &std::collections::HashSet<usize>,
    ) -> Result<bool> {
        self.should_stop = false;
        loop {
            if self.should_stop {
                return Ok(false);
            }

            if self.pc >= self.program.instructions.len() {
                return Ok(false);
            }

            let instruction = &self.program.instructions[self.pc].clone();

            match self.execute_instruction(instruction)? {
                ControlFlow::Continue => {
                    self.pc += 1;
                }
                ControlFlow::Jump(target) => {
                    self.pc = target;
                }
                ControlFlow::Halt => {
                    return Ok(false);
                }
            }

            if self.should_stop {
                return Ok(false);
            }

            if self.pc >= self.program.instructions.len() {
                return Ok(false);
            }

            if breakpoints.contains(&self.pc) {
                return Ok(true);
            }
        }
    }
}

enum ControlFlow {
    Continue,
    Jump(usize),
    Halt,
}
