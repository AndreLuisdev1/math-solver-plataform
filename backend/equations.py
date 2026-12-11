import math
import re
from fractions import Fraction

from engine import PLACES, SYMBOLS, CalculationError, display, operand

TOKEN = re.compile(r"[0-9]+(?:[.,][0-9]+)?|x|[()+*/^\-=]|[ \t]+")
UNSUPPORTED = re.compile(r"sen|sin|cos|tan|pi|π")
MAX_BITS = 384
DEGREE_ERROR = "Só resolvemos equações até o 2º grau."

# A polynomial is (c0, c1, c2) for c0 + c1·x + c2·x².
ZERO = (Fraction(0), Fraction(0), Fraction(0))


def constant(value):
    return (Fraction(value), Fraction(0), Fraction(0))


def is_constant(p):
    return p[1] == 0 and p[2] == 0


def degree(p):
    return 2 if p[2] else 1 if p[1] else 0


def add(p, q):
    return tuple(a + b for a, b in zip(p, q))


def sub(p, q):
    return tuple(a - b for a, b in zip(p, q))


def scale(p, factor):
    return tuple(a * factor for a in p)


def mul(p, q):
    product = [Fraction(0)] * 5
    for i, a in enumerate(p):
        for j, b in enumerate(q):
            product[i + j] += a * b
    if product[3] or product[4]:
        raise CalculationError(DEGREE_ERROR)
    return tuple(product[:3])


def check_size(p):
    if any(max(c.numerator.bit_length(), c.denominator.bit_length()) > MAX_BITS for c in p):
        raise CalculationError("O resultado intermediário excede o limite de tamanho.")
    return p


class PolynomialParser:
    """Reads one side of an equation. A number or x may be followed by x or ( as a product."""

    def __init__(self, tokens):
        self.tokens = tokens
        self.index = 0

    @property
    def current(self):
        return self.tokens[self.index] if self.index < len(self.tokens) else ""

    def take(self):
        token = self.current
        self.index += 1
        return token

    def parse(self):
        value = self.expression()
        if self.current:
            raise CalculationError("Confira os parênteses e use um operador entre os valores.")
        return value

    def expression(self):
        value = self.term()
        while self.current in ("+", "-"):
            operator = self.take()
            right = self.term()
            value = check_size(add(value, right) if operator == "+" else sub(value, right))
        return value

    def term(self):
        value = self.unary()
        while self.current in ("*", "/", "x", "("):
            if self.current == "/":
                self.take()
                divisor = self.unary()
                if not is_constant(divisor):
                    raise CalculationError("Não dividimos por expressões com x.")
                if divisor[0] == 0:
                    raise CalculationError("Divisão por zero não é permitida.")
                value = scale(value, 1 / divisor[0])
            else:
                if self.current == "*":
                    self.take()
                value = mul(value, self.unary())
            check_size(value)
        return value

    def unary(self):
        if self.current in ("+", "-"):
            sign = self.take()
            value = self.unary()
            return scale(value, -1) if sign == "-" else value
        return self.power()

    def power(self):
        base = self.atom()
        if self.current != "^":
            return base
        self.take()
        exponent = self.unary()
        if not is_constant(exponent) or exponent[0].denominator != 1:
            raise CalculationError("Use expoentes inteiros, como x^2 ou 2^3.")
        n = int(exponent[0])
        if is_constant(base):
            if abs(n) > 100:
                raise CalculationError("Use um expoente inteiro entre −100 e 100.")
            if base[0] == 0 and n <= 0:
                raise CalculationError("Zero elevado a zero ou a um expoente negativo não é aceito.")
            return check_size(constant(base[0] ** n))
        if not 0 <= n <= 2:
            raise CalculationError(DEGREE_ERROR)
        result = constant(1)
        for _ in range(n):
            result = mul(result, base)
        return result

    def atom(self):
        token = self.take()
        if token == "(":
            value = self.expression()
            if self.take() != ")":
                raise CalculationError("Feche o parêntese que ficou aberto.")
            return value
        if token == "x":
            return (Fraction(0), Fraction(1), Fraction(0))
        if token and token[0].isdigit():
            return constant(Fraction(token.replace(",", ".")))
        raise CalculationError("Era esperado um número, x ou uma expressão entre parênteses.")


def term_text(coefficient, power):
    magnitude = abs(coefficient)
    if power == 0:
        return display(magnitude)
    text = "" if magnitude == 1 else display(magnitude)
    if "/" in text:
        text = f"({text})"
    return text + ("x" if power == 1 else "x²")


def poly_text(p):
    parts = []
    for power in (2, 1, 0):
        if p[power] == 0:
            continue
        text = term_text(p[power], power)
        if not parts:
            parts.append(("-" if p[power] < 0 else "") + text)
        else:
            parts.append(("− " if p[power] < 0 else "+ ") + text)
    return " ".join(parts) or "0"


def canonical(text):
    return (text.translate(SYMBOLS).replace(" ", "").replace(",", ".").replace("²", "^2"))


def evaluate(p, value):
    return p[0] + p[1] * value + p[2] * value * value


def approximate(value):
    return Fraction(f"{float(value):.{PLACES}f}")


def step(rule, equation, explanation):
    return {"rule": rule, "equation": equation, "explanation": explanation}


def conferir(left, right, roots):
    pairs = []
    for root in roots:
        l, r = evaluate(left, root), evaluate(right, root)
        assert l == r, "a solução não confere"
        pairs.append(f"{display(l)} = {display(r)}")
    if len(roots) == 1:
        equation = pairs[0]
        explanation = f"Troque x por {display(roots[0])} na equação original: os dois lados dão o mesmo valor."
    else:
        equation = "; ".join(f"x = {display(root)}: {pair}" for root, pair in zip(roots, pairs))
        explanation = "Troque x por cada solução na equação original: os dois lados dão o mesmo valor."
    return step("Conferir a solução", equation, explanation)


def solve_linear(expression, left, right):
    steps = []
    if degree(left) == 2 or degree(right) == 2:
        both = sub(left, right)
        steps.append(step(
            "Levar tudo para um lado", f"{poly_text(both)} = 0",
            "Os termos com x² se anulam, então a equação é de 1º grau. Passe todos os termos para o lado esquerdo.",
        ))
        a, b, c, d = both[1], both[0], Fraction(0), Fraction(0)
    else:
        a, b, c, d = left[1], left[0], right[1], right[0]
        if canonical(expression) != canonical(f"{poly_text(left)} = {poly_text(right)}"):
            steps.append(step(
                "Simplificar os lados", f"{poly_text(left)} = {poly_text(right)}",
                "Resolva as operações e junte os termos iguais em cada lado.",
            ))
    k = a - c
    if c != 0:
        side = "dos dois lados" if c > 0 else "aos dois lados"
        verb = "Subtraia" if c > 0 else "Some"
        steps.append(step(
            "Juntar os termos com x", f"{poly_text((b, k, Fraction(0)))} = {display(d)}",
            f"{verb} {term_text(c, 1)} {side} para deixar os termos com x no mesmo lado.",
        ))
    if k == 0:
        if b == d:
            steps.append(step(
                "Concluir", f"{display(b)} = {display(d)}",
                "Os dois lados são iguais para qualquer valor de x, então todo número real é solução.",
            ))
            return "Qualquer número real", steps
        steps.append(step(
            "Concluir", f"{display(b)} ≠ {display(d)}",
            "Os dois lados nunca ficam iguais, então a equação não tem solução.",
        ))
        return "Sem solução", steps
    rhs = d - b
    if b != 0:
        if b > 0:
            explanation = f"Subtraia {display(b)} dos dois lados. Do lado direito, {operand(d)} − {display(b)} = {display(rhs)}."
        else:
            explanation = f"Some {display(-b)} aos dois lados. Do lado direito, {operand(d)} + {display(-b)} = {display(rhs)}."
        steps.append(step("Isolar o termo com x", f"{poly_text((Fraction(0), k, Fraction(0)))} = {display(rhs)}", explanation))
    root = rhs / k
    if k != 1:
        steps.append(step(
            "Dividir pelo coeficiente", f"x = {display(root)}",
            f"Divida os dois lados por {display(k)}: {operand(rhs)} ÷ {operand(k)} = {display(root)}.",
        ))
    steps.append(conferir(left, right, [root]))
    return f"x = {display(root)}", steps


def root_of(value):
    n, m = math.isqrt(value.numerator), math.isqrt(value.denominator)
    if n * n == value.numerator and m * m == value.denominator:
        return Fraction(n, m), True
    return approximate(math.sqrt(value)), False


def solve_quadratic(expression, left, right):
    steps = []
    both = sub(left, right)
    a, b, c = both[2], both[1], both[0]
    if canonical(expression) != canonical(f"{poly_text(both)} = 0"):
        steps.append(step(
            "Levar tudo para um lado", f"{poly_text(both)} = 0",
            "Passe todos os termos para o lado esquerdo, deixando o lado direito igual a zero.",
        ))
    steps.append(step(
        "Identificar os coeficientes", f"a = {display(a)}, b = {display(b)}, c = {display(c)}",
        "Na forma ax² + bx + c = 0, a acompanha x², b acompanha x e c é o número sem x.",
    ))
    delta = b * b - 4 * a * c
    check_size((delta, Fraction(0), Fraction(0)))
    steps.append(step(
        "Calcular o discriminante",
        f"Δ = {operand(b)}² − 4 × {operand(a)} × {operand(c)} = {display(delta)}",
        "O discriminante Δ = b² − 4ac mostra quantas soluções reais existem: duas se for positivo, uma se for zero e nenhuma se for negativo.",
    ))
    if delta < 0:
        steps.append(step(
            "Concluir sem solução real", "Δ < 0",
            "Não existe raiz quadrada real de um número negativo, então a equação não tem solução entre os números reais.",
        ))
        return "Sem solução real", steps
    if delta == 0:
        root = -b / (2 * a)
        steps.append(step(
            "Aplicar a fórmula", f"x = {operand(-b)} ÷ (2 × {operand(a)}) = {display(root)}",
            "Com Δ = 0, as duas raízes são iguais e a equação tem uma solução só: x = −b ÷ 2a.",
        ))
        steps.append(conferir(left, right, [root]))
        return f"x = {display(root)}", steps
    sqrt, exact = root_of(delta)
    steps.append(step(
        "Calcular a raiz do discriminante", f"√{operand(delta)} {'=' if exact else '≈'} {display(sqrt)}",
        "A raiz de Δ é exata." if exact else f"A raiz de Δ não é um número racional, então usamos a aproximação com {PLACES} casas decimais.",
    ))
    roots = []
    for index, (sign, verb) in enumerate((("+", "Some"), ("−", "Subtraia"))):
        numerator = -b + sqrt if sign == "+" else -b - sqrt
        root = numerator / (2 * a) if exact else approximate(numerator / (2 * a))
        roots.append(root)
        steps.append(step(
            "Aplicar a fórmula de Bhaskara",
            f"x{'₁₂'[index]} = ({display(-b)} {sign} {display(sqrt)}) ÷ (2 × {operand(a)}) {'=' if exact else '≈'} {display(root)}",
            f"{verb} a raiz {'ao' if sign == '+' else 'do'} oposto de b e divida por 2a.",
        ))
    if exact:
        steps.append(conferir(left, right, roots))
    sign = "=" if exact else "≈"
    low, high = sorted(roots)
    return f"x {sign} {display(low)} ou x {sign} {display(high)}", steps


def solve_equation(expression):
    expression = expression.strip()
    if not 1 <= len(expression) <= 160:
        raise CalculationError("Digite uma equação com até 160 caracteres.")
    normalized = expression.translate(SYMBOLS)
    if UNSUPPORTED.search(normalized):
        raise CalculationError("Equações ainda não aceitam sen, cos, tan nem π.")
    matches = TOKEN.findall(normalized)
    if "".join(matches) != normalized:
        raise CalculationError("Use números, x, parênteses e os operadores +, −, ×, ÷ e ^ na equação.")
    tokens = [token for token in matches if not token.isspace()]
    if tokens.count("=") != 1:
        raise CalculationError("Use um único sinal de igual na equação.")
    cut = tokens.index("=")
    if cut == 0 or cut == len(tokens) - 1:
        raise CalculationError("Escreva algo dos dois lados do sinal de igual.")
    if "x" not in tokens:
        raise CalculationError("Inclua x na equação para encontrar a solução.")
    left = PolynomialParser(tokens[:cut]).parse()
    right = PolynomialParser(tokens[cut + 1:]).parse()
    both = sub(left, right)
    solver = solve_quadratic if degree(both) == 2 else solve_linear
    result, steps = solver(expression, left, right)
    return {"expression": expression, "result": result, "steps": steps, "x": None, "angle": None, "kind": "equation"}
