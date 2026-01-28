use crate::error::{RamError, Result};
use crate::instruction::Instruction;
use std::collections::HashMap;

#[derive(Debug, Clone)]
pub struct Program {
    pub instructions: Vec<Instruction>,
    pub labels: HashMap<String, usize>,
}

impl Program {
    pub fn parse(source: &str) -> Result<Self> {
        let lines: Vec<&str> = source.lines().collect();
        let mut instructions = Vec::new();
        let mut labels = HashMap::new();
        let mut label_to_line = HashMap::new();

        for (line_num, line) in lines.iter().enumerate() {
            match Instruction::parse(line) {
                Some(Ok((label, instruction))) => {
                    if let Some(lbl) = label {
                        label_to_line.insert(lbl, instructions.len());
                    }
                    instructions.push(instruction);
                }
                Some(Err(msg)) => {
                    return Err(RamError::ParseError {
                        line: line_num + 1,
                        message: msg,
                    });
                }
                None => {
                    instructions.push(Instruction::Noop);
                }
            }
        }

        for instruction in instructions.iter() {
            match instruction {
                Instruction::Jump(target) | Instruction::Jgtz(target) | Instruction::Jzero(target) => {
                    if let crate::instruction::JumpTarget::Label(label) = target {
                        if let Some(&target_line) = label_to_line.get(label) {
                            labels.insert(label.clone(), target_line);
                        } else {
                            return Err(RamError::LabelNotFound(label.clone()));
                        }
                    }
                    // Operand-based jumps are resolved at runtime, no need to validate here
                }
                _ => {}
            }
        }

        Ok(Program {
            instructions,
            labels,
        })
    }
}
