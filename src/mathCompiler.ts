// Simple Math Expression to GLSL Compiler

type TokenType = 'NUMBER' | 'IDENTIFIER' | 'OPERATOR' | 'LPAREN' | 'RPAREN' | 'EOF';

interface Token {
    type: TokenType;
    value: string;
}

class Lexer {
    private pos = 0;
    constructor(private input: string) {}

    getNextToken(): Token {
        while (this.pos < this.input.length) {
            const char = this.input[this.pos];
            if (/\s/.test(char)) {
                this.pos++;
                continue;
            }
            if (/[a-zA-Z]/.test(char)) {
                let val = '';
                while (this.pos < this.input.length && /[a-zA-Z0-9]/.test(this.input[this.pos])) {
                    val += this.input[this.pos++];
                }
                return { type: 'IDENTIFIER', value: val };
            }
            if (/[0-9.]/.test(char)) {
                let val = '';
                while (this.pos < this.input.length && /[0-9.]/.test(this.input[this.pos])) {
                    val += this.input[this.pos++];
                }
                return { type: 'NUMBER', value: val };
            }
            if (['+', '-', '*', '/', '^'].includes(char)) {
                this.pos++;
                return { type: 'OPERATOR', value: char };
            }
            if (char === '(') {
                this.pos++;
                return { type: 'LPAREN', value: '(' };
            }
            if (char === ')') {
                this.pos++;
                return { type: 'RPAREN', value: ')' };
            }
            throw new Error(`Unexpected character: ${char}`);
        }
        return { type: 'EOF', value: '' };
    }
}

interface ASTNode {
    toGLSL(): string;
}

class NumberNode implements ASTNode {
    constructor(private value: string) {}
    toGLSL() {
        return this.value.includes('.') ? this.value : `${this.value}.0`;
    }
}

class VariableNode implements ASTNode {
    constructor(private name: string) {}
    toGLSL() {
        if (this.name === 'x') return 'worldPos.x';
        if (this.name === 'y') return 'worldPos.y';
        if (this.name === 't' || this.name === 'uTime' || this.name === 'time') return 'uTime';
        throw new Error(`Unknown variable: ${this.name}`);
    }
}

class BinaryOpNode implements ASTNode {
    constructor(private op: string, private left: ASTNode, private right: ASTNode) {}
    toGLSL() {
        if (this.op === '^') {
            return `pow(${this.left.toGLSL()}, ${this.right.toGLSL()})`;
        }
        return `(${this.left.toGLSL()} ${this.op} ${this.right.toGLSL()})`;
    }
}

class UnaryOpNode implements ASTNode {
    constructor(private op: string, private arg: ASTNode) {}
    toGLSL() {
        return `(${this.op}${this.arg.toGLSL()})`;
    }
}

class FunctionNode implements ASTNode {
    constructor(private name: string, private arg: ASTNode) {}
    toGLSL() {
        const validFuncs = ['sin', 'cos', 'tan', 'exp', 'log', 'sqrt', 'abs'];
        if (!validFuncs.includes(this.name)) throw new Error(`Unknown function: ${this.name}`);
        return `${this.name}(${this.arg.toGLSL()})`;
    }
}

class Parser {
    private currentToken: Token;
    constructor(private lexer: Lexer) {
        this.currentToken = this.lexer.getNextToken();
    }

    private eat(type: TokenType) {
        if (this.currentToken.type === type) {
            this.currentToken = this.lexer.getNextToken();
        } else {
            throw new Error(`Expected ${type}, got ${this.currentToken.type}`);
        }
    }

    parse(): ASTNode {
        const node = this.expr();
        if (this.currentToken.type !== 'EOF') {
            throw new Error('Unexpected tokens after expression');
        }
        return node;
    }

    private expr(): ASTNode {
        let node = this.term();
        while (this.currentToken.type === 'OPERATOR' && ['+', '-'].includes(this.currentToken.value)) {
            const op = this.currentToken.value;
            this.eat('OPERATOR');
            node = new BinaryOpNode(op, node, this.term());
        }
        return node;
    }

    private term(): ASTNode {
        let node = this.power();
        while (this.currentToken.type === 'OPERATOR' && ['*', '/'].includes(this.currentToken.value)) {
            const op = this.currentToken.value;
            this.eat('OPERATOR');
            node = new BinaryOpNode(op, node, this.power());
        }
        return node;
    }

    private power(): ASTNode {
        let node = this.factor();
        while (this.currentToken.type === 'OPERATOR' && this.currentToken.value === '^') {
            this.eat('OPERATOR');
            node = new BinaryOpNode('^', node, this.power()); // Right-associative
        }
        return node;
    }

    private factor(): ASTNode {
        const token = this.currentToken;
        if (token.type === 'OPERATOR' && ['+', '-'].includes(token.value)) {
            this.eat('OPERATOR');
            return new UnaryOpNode(token.value, this.factor());
        }
        if (token.type === 'NUMBER') {
            this.eat('NUMBER');
            return new NumberNode(token.value);
        }
        if (token.type === 'LPAREN') {
            this.eat('LPAREN');
            const node = this.expr();
            this.eat('RPAREN');
            return node;
        }
        if (token.type === 'IDENTIFIER') {
            this.eat('IDENTIFIER');
            if (this.currentToken.type === 'LPAREN') {
                this.eat('LPAREN');
                const arg = this.expr();
                this.eat('RPAREN');
                return new FunctionNode(token.value, arg);
            }
            return new VariableNode(token.value);
        }
        throw new Error(`Unexpected token in factor: ${token.value}`);
    }
}

export function compileMathToGLSL(expression: string): string {
    const lexer = new Lexer(expression);
    const parser = new Parser(lexer);
    const ast = parser.parse();
    return ast.toGLSL();
}
