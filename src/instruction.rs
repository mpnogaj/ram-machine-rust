use crate::operand::Operand;

#[derive(Debug, Clone, PartialEq)]
pub enum JumpTarget {
    Label(String),
    Operand(Operand),
}

#[derive(Debug, Clone, PartialEq)]
pub enum Instruction {
    Load(Operand),
    Store(usize),
    StoreIndirect(usize),
    Add(Operand),
    Sub(Operand),
    Mult(Operand),
    Div(Operand),
    Read(usize),
    ReadIndirect(usize),
    Write(Operand),
    Jump(JumpTarget),
    Jgtz(JumpTarget),
    Jzero(JumpTarget),
    Halt,
    Noop,
}

impl Instruction {
    pub fn parse(line: &str) -> Option<Result<(Option<String>, Self), String>> {
        let line = line.trim();

        if line.is_empty() || line.starts_with('#') {
            return None;
        }

        let parts: Vec<&str> = line.split_whitespace().collect();
        if parts.is_empty() {
            return None;
        }

        let (label, opcode, args) = if parts[0].ends_with(':') {
            let label = parts[0][..parts[0].len() - 1].to_string();
            if parts.len() < 2 {
                return Some(Err(format!("Missing instruction after label: {}", label)));
            }
            (Some(label), parts[1], &parts[2..])
        } else {
            (None, parts[0], &parts[1..])
        };

        let instruction = match opcode.to_uppercase().as_str() {
            "LOAD" => {
                if args.is_empty() {
                    return Some(Err("LOAD requires an operand".to_string()));
                }
                match Operand::parse(args[0]) {
                    Ok(op) => Instruction::Load(op),
                    Err(e) => return Some(Err(format!("{}", e))),
                }
            }
            "STORE" => {
                if args.is_empty() {
                    return Some(Err("STORE requires an address".to_string()));
                }
                let addr_str = args[0];
                if addr_str.starts_with('^') {
                    let addr = match addr_str[1..].parse::<usize>() {
                        Ok(a) => a,
                        Err(_) => {
                            return Some(Err(format!("Invalid indirect address: {}", addr_str)))
                        }
                    };
                    Instruction::StoreIndirect(addr)
                } else {
                    let addr = match addr_str.parse::<usize>() {
                        Ok(a) => a,
                        Err(_) => {
                            return Some(Err(format!("Invalid direct address: {}", addr_str)))
                        }
                    };
                    Instruction::Store(addr)
                }
            }
            "ADD" => {
                if args.is_empty() {
                    return Some(Err("ADD requires an operand".to_string()));
                }
                match Operand::parse(args[0]) {
                    Ok(op) => Instruction::Add(op),
                    Err(e) => return Some(Err(format!("{}", e))),
                }
            }
            "SUB" => {
                if args.is_empty() {
                    return Some(Err("SUB requires an operand".to_string()));
                }
                match Operand::parse(args[0]) {
                    Ok(op) => Instruction::Sub(op),
                    Err(e) => return Some(Err(format!("{}", e))),
                }
            }
            "MULT" => {
                if args.is_empty() {
                    return Some(Err("MULT requires an operand".to_string()));
                }
                match Operand::parse(args[0]) {
                    Ok(op) => Instruction::Mult(op),
                    Err(e) => return Some(Err(format!("{}", e))),
                }
            }
            "DIV" => {
                if args.is_empty() {
                    return Some(Err("DIV requires an operand".to_string()));
                }
                match Operand::parse(args[0]) {
                    Ok(op) => Instruction::Div(op),
                    Err(e) => return Some(Err(format!("{}", e))),
                }
            }
            "READ" => {
                if args.is_empty() {
                    return Some(Err("READ requires an address".to_string()));
                }
                let addr_str = args[0];
                if addr_str.starts_with('^') {
                    let addr = match addr_str[1..].parse::<usize>() {
                        Ok(a) => a,
                        Err(_) => {
                            return Some(Err(format!("Invalid indirect address: {}", addr_str)))
                        }
                    };
                    Instruction::ReadIndirect(addr)
                } else {
                    let addr = match addr_str.parse::<usize>() {
                        Ok(a) => a,
                        Err(_) => {
                            return Some(Err(format!("Invalid direct address: {}", addr_str)))
                        }
                    };
                    Instruction::Read(addr)
                }
            }
            "WRITE" => {
                if args.is_empty() {
                    return Some(Err("WRITE requires an operand".to_string()));
                }
                match Operand::parse(args[0]) {
                    Ok(op) => Instruction::Write(op),
                    Err(e) => return Some(Err(format!("{}", e))),
                }
            }
            "JUMP" => {
                if args.is_empty() {
                    return Some(Err("JUMP requires a label or operand".to_string()));
                }
                let target = if let Ok(op) = Operand::parse(args[0]) {
                    JumpTarget::Operand(op)
                } else {
                    // If it doesn't parse as an operand, treat it as a label
                    JumpTarget::Label(args[0].to_string())
                };
                Instruction::Jump(target)
            }
            "JGTZ" => {
                if args.is_empty() {
                    return Some(Err("JGTZ requires a label or operand".to_string()));
                }
                let target = if let Ok(op) = Operand::parse(args[0]) {
                    JumpTarget::Operand(op)
                } else {
                    // If it doesn't parse as an operand, treat it as a label
                    JumpTarget::Label(args[0].to_string())
                };
                Instruction::Jgtz(target)
            }
            "JZERO" => {
                if args.is_empty() {
                    return Some(Err("JZERO requires a label or operand".to_string()));
                }
                let target = if let Ok(op) = Operand::parse(args[0]) {
                    JumpTarget::Operand(op)
                } else {
                    // If it doesn't parse as an operand, treat it as a label
                    JumpTarget::Label(args[0].to_string())
                };
                Instruction::Jzero(target)
            }
            "HALT" => Instruction::Halt,
            _ => {
                return Some(Err(format!("Unknown instruction: {}", opcode)));
            }
        };

        Some(Ok((label, instruction)))
    }
}
