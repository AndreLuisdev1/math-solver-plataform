import operator
import re
from fractions import Fraction


class CalculationError(ValueError):
    pass


TOKEN = re.compile(r"[0-9]+(?:[.,][0-9]+)?|[()+*/^\-]|[ \t]+")
SYMBOLS = str.maketrans({"×": "*", "·": "*", "÷": "/", "−": "-"})
OPERATORS = {
    "+": (10, operator.add, "+", "Somar"),
    "-": (10, operator.sub, "−", "Subtrair"),
    "*": (20, operator.mul, "×", "Multiplicar"),
    "/": (20, operator.truediv, "÷", "Dividir"),
    "^": (40, operator.pow, "^", "Elevar à potência"),
}


def display(value):
    if value.denominator == 1:
        return str(value.numerator)
    for places in range(1, 19):
        scaled, remainder = divmod(abs(value.numerator) * 10**places, value.denominator)
        if not remainder:
            digits = str(scaled).zfill(places + 1)
            sign = "-" if value < 0 else ""
            return f"{sign}{digits[:-places]},{digits[-places:]}"
    return str(value)


def operand(value):
    text = display(value)
    return f"({text})" if value < 0 or "/" in text else text


class Parser:
    def __init__(self, tokens):
        self.tokens = iter(tokens)
        self.current = next(self.tokens, "")
        self.steps = []

    def take(self):
        token = self.current
        self.current = next(self.tokens, "")
        return token

    def expression(self, minimum=0):
        token = self.take()
        if token == "(":
            value = self.expression()
            if self.take() != ")":
                raise CalculationError("Feche o parêntese que ficou aberto.")
        elif token in ("+", "-"):
            value = self.expression(30)
            if token == "-":
                self.steps.append({"rule": "Aplicar o sinal negativo", "equation": f"−{operand(value)} = {display(-value)}"})
                value = -value
        elif token and token[0].isdigit():
            value = Fraction(token.replace(",", "."))
        else:
            raise CalculationError("Era esperado um número ou uma expressão entre parênteses.")

        while self.current in OPERATORS:
            symbol = self.current
            precedence, operation, glyph, rule = OPERATORS[symbol]
            if precedence < minimum:
                break
            self.take()
            right = self.expression(precedence if symbol == "^" else precedence + 1)
            if symbol == "^":
                if right.denominator != 1 or abs(right) > 100:
                    raise CalculationError("Use um expoente inteiro entre −100 e 100.")
                if value == right == 0:
                    raise CalculationError("Zero elevado a zero não é aceito.")
            try:
                result = operation(value, int(right) if symbol == "^" else right)
            except ZeroDivisionError:
                raise CalculationError("Divisão por zero não é permitida.") from None
            if max(result.numerator.bit_length(), result.denominator.bit_length()) > 384:
                raise CalculationError("O resultado intermediário excede o limite de tamanho.")
            self.steps.append({"rule": rule, "equation": f"{operand(value)} {glyph} {operand(right)} = {display(result)}"})
            value = result
        return value


def calculate(expression):
    expression = expression.strip()
    if not 1 <= len(expression) <= 160:
        raise CalculationError("Digite uma expressão com até 160 caracteres.")
    normalized = expression.translate(SYMBOLS)
    matches = TOKEN.findall(normalized)
    if "".join(matches) != normalized:
        raise CalculationError("Use números, parênteses e os operadores +, −, ×, ÷ e ^.")
    parser = Parser([token for token in matches if not token.isspace()])
    value = parser.expression()
    if parser.current:
        raise CalculationError("Confira os parênteses e use um operador entre os valores.")
    return {"expression": expression, "result": display(value), "steps": parser.steps}
