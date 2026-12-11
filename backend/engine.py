import math
import operator
import re
from fractions import Fraction


class CalculationError(ValueError):
    pass


TOKEN = re.compile(r"[0-9]+(?:[.,][0-9]+)?|sen|sin|cos|tan|pi|π|x|[()+*/^\-]|[ \t]+")
SYMBOLS = str.maketrans({"×": "*", "·": "*", "÷": "/", "−": "-"})
POWER_RULE = "Elevar à potência"
PLACES = 12
PI = Fraction("3.141592653590")
MAX_ANGLE = 1_000_000
FUNCTIONS = {
    "sen": ("sen", "seno", math.sin), "sin": ("sen", "seno", math.sin),
    "cos": ("cos", "cosseno", math.cos), "tan": ("tan", "tangente", math.tan),
}
NUMBER = re.compile(r"-?[0-9]+(?:[.,][0-9]+)?")
OPERATORS = {
    "+": (10, operator.add, "+", "Somar", "Some os valores após resolver as operações com prioridade."),
    "-": (10, operator.sub, "−", "Subtrair", "Subtraia após resolver as operações com prioridade."),
    "*": (20, operator.mul, "×", "Multiplicar", "Multiplique antes de somar ou subtrair no mesmo grupo."),
    "/": (20, operator.truediv, "÷", "Dividir", "Divida antes de somar ou subtrair no mesmo grupo."),
    "^": (40, operator.pow, "^", POWER_RULE, "Calcule a potência antes de usar seu valor nas outras operações."),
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


def trigonometry(name, function, angle, unit):
    """Return the value and whether it is exact. Irrational values keep PLACES decimals."""
    if abs(angle) > MAX_ANGLE:
        raise CalculationError("Use um ângulo com no máximo 1.000.000.")
    if name == "tan" and unit == "deg" and angle % 180 == 90:
        raise CalculationError("A tangente não existe para este ângulo.")
    value = function(float(angle) * (math.pi / 180 if unit == "deg" else 1))
    # Only whole degrees can be exact: sen and cos are 0, ±1/2 or ±1 and tan is 0 or ±1 (Niven's theorem).
    if (unit == "deg" and angle.denominator == 1) or angle == 0:
        twice = value * 2
        if name != "tan" and abs(twice - round(twice)) < 1e-12:
            return Fraction(round(twice), 2), True
        if name == "tan" and abs(value - round(value)) < 1e-12:
            return Fraction(round(value)), True
    return Fraction(f"{value:.{PLACES}f}"), False


class Parser:
    def __init__(self, tokens, x=None, unit="deg"):
        self.tokens = iter(tokens)
        self.current = next(self.tokens, "")
        self.steps = []
        self.x = x
        self.unit = unit
        self.approximate = False
        self.noted = set()

    def note(self, key, rule, equation, explanation):
        if key not in self.noted:
            self.noted.add(key)
            self.steps.append({"rule": rule, "equation": equation, "explanation": explanation})

    def take(self):
        token = self.current
        self.current = next(self.tokens, "")
        return token

    def function(self, token):
        name, noun, function = FUNCTIONS[token]
        if self.current != "(":
            raise CalculationError(f"Use parênteses depois de {name}, por exemplo {name}(30).")
        self.take()
        angle = self.expression(grouped=True)
        if self.take() != ")":
            raise CalculationError("Feche o parêntese que ficou aberto.")
        value, exact = trigonometry(name, function, angle, self.unit)
        unit = "°" if self.unit == "deg" else " rad"
        shown = f"{display(angle)}{unit}"
        if exact:
            explanation = f"O {noun} de {shown} vale {display(value)}."
        else:
            self.approximate = True
            explanation = f"O {noun} de {shown} não é um número racional, então usamos a aproximação com {PLACES} casas decimais."
        self.steps.append({
            "rule": f"Calcular o {noun}",
            "equation": f"{name}({shown}) {'=' if exact else '≈'} {display(value)}",
            "explanation": explanation,
        })
        return value

    def expression(self, minimum=0, *, grouped=False):
        token = self.take()
        if token == "(":
            value = self.expression(grouped=True)
            if self.take() != ")":
                raise CalculationError("Feche o parêntese que ficou aberto.")
        elif token in ("+", "-"):
            first_step = len(self.steps)
            value = self.expression(30, grouped=grouped)
            if token == "-":
                explanation = "Troque o sinal do valor obtido."
                if len(self.steps) > first_step and self.steps[-1]["rule"] == POWER_RULE:
                    explanation = "Aplique o sinal negativo depois de calcular a potência."
                self.steps.append({
                    "rule": "Aplicar o sinal negativo",
                    "equation": f"−{operand(value)} = {display(-value)}",
                    "explanation": explanation,
                })
                value = -value
        elif token in FUNCTIONS:
            value = self.function(token)
        elif token == "x":
            if self.x is None:
                raise CalculationError("Informe o valor de x para calcular.")
            value = self.x
            self.note("x", "Substituir x", f"x = {display(value)}", "Troque x pelo valor informado.")
        elif token in ("pi", "π"):
            value = PI
            self.approximate = True
            self.note("pi", "Usar o valor de π", f"π ≈ {display(PI)}",
                      f"π é irracional, então usamos a aproximação com {PLACES} casas decimais.")
        elif token and token[0].isdigit():
            value = Fraction(token.replace(",", "."))
        else:
            raise CalculationError("Era esperado um número ou uma expressão entre parênteses.")

        while self.current in OPERATORS:
            symbol = self.current
            precedence, operation, glyph, rule, explanation = OPERATORS[symbol]
            if precedence < minimum:
                break
            self.take()
            right = self.expression(precedence if symbol == "^" else precedence + 1, grouped=grouped)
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
            if grouped and symbol in ("+", "-"):
                explanation = "Resolva primeiro o que está entre parênteses."
            self.steps.append({
                "rule": rule,
                "equation": f"{operand(value)} {glyph} {operand(right)} = {display(result)}",
                "explanation": explanation,
            })
            value = result
        return value


def parse_x(text):
    if text is None or not text.strip():
        return None
    text = text.strip().translate(SYMBOLS)
    if not NUMBER.fullmatch(text):
        raise CalculationError("Digite o valor de x como um número, por exemplo 3 ou -1,5.")
    return Fraction(text.replace(",", "."))


def calculate(expression, x=None, angle="deg"):
    if angle not in ("deg", "rad"):
        raise CalculationError("Escolha graus ou radianos para os ângulos.")
    value_of_x = parse_x(x)
    expression = expression.strip()
    if not 1 <= len(expression) <= 160:
        raise CalculationError("Digite uma expressão com até 160 caracteres.")
    normalized = expression.translate(SYMBOLS)
    matches = TOKEN.findall(normalized)
    if "".join(matches) != normalized:
        raise CalculationError("Use números, x, π, sen, cos, tan, parênteses e os operadores +, −, ×, ÷ e ^.")
    parser = Parser([token for token in matches if not token.isspace()], value_of_x, angle)
    value = parser.expression()
    if parser.current:
        raise CalculationError("Confira os parênteses e use um operador entre os valores.")
    result = ("≈ " if parser.approximate else "") + display(value)
    return {
        "expression": expression, "result": result, "steps": parser.steps,
        "x": display(value_of_x) if value_of_x is not None else None, "angle": angle,
        "kind": "calculation",
    }
