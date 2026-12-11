import math
import re
from fractions import Fraction

from engine import SYMBOLS, CalculationError, display, operand
from equations import UNSUPPORTED, canonical, check_size, step

TOKEN = re.compile(r"[0-9]+(?:[.,][0-9]+)?|x|y|[()+*/^\-=]|[ \t]+")
NAMES = ("x", "y")
DEGREE_ERROR = "Só resolvemos sistemas de equações de 1º grau, sem potências nem produtos entre x e y."
IMPOSSIBLE = "Sem solução"
INFINITE = "Infinitas soluções"


# A linear form is (c0, cx, cy) for c0 + cx·x + cy·y.
def constant(value):
    return (Fraction(value), Fraction(0), Fraction(0))


def is_constant(p):
    return p[1] == 0 and p[2] == 0


def add(p, q):
    return tuple(a + b for a, b in zip(p, q))


def scale(p, factor):
    return tuple(a * factor for a in p)


def mul(p, q):
    if is_constant(p):
        return scale(q, p[0])
    if is_constant(q):
        return scale(p, q[0])
    raise CalculationError(DEGREE_ERROR)


class LinearParser:
    """Reads one side of an equation in x and y. A number, x, y or ( may follow another factor as a product."""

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
            value = check_size(add(value, right if operator == "+" else scale(right, -1)))
        return value

    def term(self):
        value = self.unary()
        while self.current in ("*", "/", "x", "y", "("):
            if self.current == "/":
                self.take()
                divisor = self.unary()
                if not is_constant(divisor):
                    raise CalculationError("Não dividimos por expressões com x ou y.")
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
            raise CalculationError("Use expoentes inteiros, como 2^3.")
        n = int(exponent[0])
        if is_constant(base):
            if abs(n) > 100:
                raise CalculationError("Use um expoente inteiro entre −100 e 100.")
            if base[0] == 0 and n <= 0:
                raise CalculationError("Zero elevado a zero ou a um expoente negativo não é aceito.")
            return check_size(constant(base[0] ** n))
        if n == 0:
            return constant(1)
        if n == 1:
            return base
        raise CalculationError(DEGREE_ERROR)

    def atom(self):
        token = self.take()
        if token == "(":
            value = self.expression()
            if self.take() != ")":
                raise CalculationError("Feche o parêntese que ficou aberto.")
            return value
        if token == "x":
            return (Fraction(0), Fraction(1), Fraction(0))
        if token == "y":
            return (Fraction(0), Fraction(0), Fraction(1))
        if token and token[0].isdigit():
            return constant(Fraction(token.replace(",", ".")))
        raise CalculationError("Era esperado um número, x, y ou uma expressão entre parênteses.")


def lin_text(terms):
    """Writes coefficient·name terms, the name None being a plain number."""
    parts = []
    for coefficient, name in terms:
        if coefficient == 0:
            continue
        magnitude = abs(coefficient)
        if name is None:
            text = display(magnitude)
        else:
            text = "" if magnitude == 1 else display(magnitude)
            if "/" in text:
                text = f"({text})"
            text += name
        if not parts:
            parts.append(("-" if coefficient < 0 else "") + text)
        else:
            parts.append(("− " if coefficient < 0 else "+ ") + text)
    return " ".join(parts) or "0"


def equation_text(a, b, c):
    return f"{lin_text([(a, 'x'), (b, 'y')])} = {display(c)}"


def read_equation(text):
    normalized = text.translate(SYMBOLS)
    if UNSUPPORTED.search(normalized):
        raise CalculationError("Sistemas ainda não aceitam sen, cos, tan nem π.")
    matches = TOKEN.findall(normalized)
    if "".join(matches) != normalized:
        raise CalculationError("Use números, x, y, parênteses e os operadores +, −, ×, ÷ e ^ nas equações.")
    tokens = [token for token in matches if not token.isspace()]
    if tokens.count("=") != 1:
        raise CalculationError("Use um único sinal de igual em cada equação.")
    cut = tokens.index("=")
    if cut == 0 or cut == len(tokens) - 1:
        raise CalculationError("Escreva algo dos dois lados do sinal de igual.")
    return LinearParser(tokens[:cut]).parse(), LinearParser(tokens[cut + 1:]).parse(), tokens


def conclude_zero(steps, k):
    if k == 0:
        steps.append(step(
            "Concluir", "0 = 0",
            "As duas equações descrevem a mesma reta, então todo par (x, y) que satisfaz uma satisfaz a outra: há infinitas soluções.",
        ))
        return INFINITE, steps
    steps.append(step(
        "Concluir", f"0 ≠ {display(k)}",
        "As equações descrevem retas paralelas que nunca se cruzam, então o sistema não tem solução.",
    ))
    return IMPOSSIBLE, steps


def value_of(form, x, y):
    return form[0] + form[1] * x + form[2] * y


def conferir(originals, x, y):
    pairs = []
    for left, right in originals:
        l, r = value_of(left, x, y), value_of(right, x, y)
        assert l == r, "a solução não confere"
        pairs.append(f"{display(l)} = {display(r)}")
    return step(
        "Conferir a solução", "; ".join(pairs),
        f"Troque x por {display(x)} e y por {display(y)} nas duas equações originais: em cada uma, os dois lados dão o mesmo valor.",
    )


def answer(x, y):
    return f"x = {display(x)} e y = {display(y)}"


def solve_single(steps, equations, originals, index):
    """One equation has a single unknown: solve it and carry the value to the other equation."""
    a, b, c = equations[index]
    wi = 1 if a == 0 else 0
    w, v = NAMES[wi], NAMES[1 - wi]
    coefficient = equations[index][wi]
    w_value = c / coefficient
    steps.append(step(
        "Resolver a equação com uma só incógnita", f"{w} = {display(w_value)}",
        f"A equação {index + 1} tem só {w}, então já dá o valor de {w}." if coefficient == 1
        else f"A equação {index + 1} tem só {w}: divida os dois lados por {display(coefficient)}: {operand(c)} ÷ {operand(coefficient)} = {display(w_value)}.",
    ))
    other = equations[1 - index]
    ew, fv, c2 = other[wi], other[1 - wi], other[2]
    if fv == 0:
        if ew * w_value == c2:
            steps.append(step(
                "Concluir", f"{display(ew * w_value)} = {display(c2)}",
                f"A outra equação não depende de {v} e é verdadeira com {w} = {display(w_value)}, então {v} pode ser qualquer número: há infinitas soluções.",
            ))
            return INFINITE, steps
        steps.append(step(
            "Concluir", f"{display(ew * w_value)} ≠ {display(c2)}",
            f"Com {w} = {display(w_value)}, a outra equação não é verdadeira, então o sistema não tem solução.",
        ))
        return IMPOSSIBLE, steps
    rhs = c2 - ew * w_value
    if ew != 0:
        magnitude = operand(w_value) if abs(ew) == 1 else f"{display(abs(ew))} × {operand(w_value)}"
        steps.append(step(
            "Substituir na outra equação",
            f"{lin_text([(fv, v)])} {'−' if ew < 0 else '+'} {magnitude} = {display(c2)}",
            f"Troque {w} por {display(w_value)} na outra equação.",
        ))
        if ew * w_value != 0:
            term = ew * w_value
            explanation = (
                f"Subtraia {display(term)} dos dois lados. Do lado direito, {operand(c2)} − {display(term)} = {display(rhs)}." if term > 0
                else f"Some {display(-term)} aos dois lados. Do lado direito, {operand(c2)} + {display(-term)} = {display(rhs)}."
            )
            steps.append(step("Isolar o termo com " + v, f"{lin_text([(fv, v)])} = {display(rhs)}", explanation))
    v_value = rhs / fv
    if fv != 1:
        steps.append(step(
            "Dividir pelo coeficiente", f"{v} = {display(v_value)}",
            f"Divida os dois lados por {display(fv)}: {operand(rhs)} ÷ {operand(fv)} = {display(v_value)}.",
        ))
    x, y = (w_value, v_value) if wi == 0 else (v_value, w_value)
    steps.append(conferir(originals, x, y))
    return answer(x, y), steps


def solve_by_substitution(steps, equations, originals, index, vi):
    a, b, c = equations[index]
    wi = 1 - vi
    v, w = NAMES[vi], NAMES[wi]
    s, o = equations[index][vi], equations[index][wi]
    e0, ew = c / s, -o / s
    expression = lin_text([(e0, None), (ew, w)])
    steps.append(step(
        f"Isolar {v}", f"{v} = {expression}",
        f"Na equação {index + 1}, {v} tem coeficiente {display(s)}. Passe os outros termos para o lado direito"
        + (" e troque o sinal dos dois lados." if s < 0 else "."),
    ))
    other = equations[1 - index]
    fv, fw, c2 = other[vi], other[wi], other[2]
    coefficient = display(fv)
    head = f"({expression})" if fv == 1 else f"-({expression})" if fv == -1 else (
        f"({coefficient})({expression})" if "/" in coefficient else f"{coefficient}({expression})")
    steps.append(step(
        "Substituir na outra equação",
        f"{head} {'−' if fw < 0 else '+'} {lin_text([(abs(fw), w)])} = {display(c2)}",
        f"Troque {v} por {expression} na equação {2 - index}.",
    ))
    m, k = fv * ew + fw, c2 - fv * e0
    steps.append(step(
        "Simplificar a equação", f"{lin_text([(m, w)])} = {display(k)}",
        f"Distribua e junte os termos com {w} e os números.",
    ))
    if m == 0:
        return conclude_zero(steps, k)
    w_value = k / m
    if m != 1:
        steps.append(step(
            "Dividir pelo coeficiente", f"{w} = {display(w_value)}",
            f"Divida os dois lados por {display(m)}: {operand(k)} ÷ {operand(m)} = {display(w_value)}.",
        ))
    v_value = e0 + ew * w_value
    steps.append(step(
        f"Calcular {v}", f"{v} = {display(v_value)}",
        f"Troque {w} por {display(w_value)} em {v} = {expression}.",
    ))
    x, y = (v_value, w_value) if vi == 0 else (w_value, v_value)
    steps.append(conferir(originals, x, y))
    return answer(x, y), steps


def solve_by_elimination(steps, equations, originals):
    (a1, b1, c1), (a2, b2, c2) = equations
    denominator = math.lcm(a1.denominator, a2.denominator)
    p, q = int(a1 * denominator), int(a2 * denominator)
    g = math.gcd(abs(p), abs(q))
    m1, m2 = abs(q) // g, abs(p) // g
    if (m1, m2) != (1, 1):
        steps.append(step(
            "Igualar os coeficientes de x",
            f"{equation_text(m1 * a1, m1 * b1, m1 * c1)}; {equation_text(m2 * a2, m2 * b2, m2 * c2)}",
            f"Multiplique a equação 1 por {m1} e a equação 2 por {m2} para que x tenha o mesmo valor, sem o sinal, nas duas.",
        ))
    subtract = (a1 > 0) == (a2 > 0)
    sign = -1 if subtract else 1
    b, c = m1 * b1 + sign * m2 * b2, m1 * c1 + sign * m2 * c2
    steps.append(step(
        "Subtrair as equações" if subtract else "Somar as equações", f"{lin_text([(b, 'y')])} = {display(c)}",
        ("Subtraia a equação 2 da equação 1" if subtract else "Some as duas equações")
        + " para eliminar x e ficar só com y.",
    ))
    if b == 0:
        return conclude_zero(steps, c)
    y = c / b
    if b != 1:
        steps.append(step(
            "Dividir pelo coeficiente", f"y = {display(y)}",
            f"Divida os dois lados por {display(b)}: {operand(c)} ÷ {operand(b)} = {display(y)}.",
        ))
    x = (c1 - b1 * y) / a1
    steps.append(step(
        "Calcular x", f"x = ({display(c1)} − {operand(b1)} × {operand(y)}) ÷ {operand(a1)} = {display(x)}",
        f"Troque y por {display(y)} na equação 1 e isole x.",
    ))
    steps.append(conferir(originals, x, y))
    return answer(x, y), steps


def read_system(expression):
    """Returns the equation texts, the parsed sides and each equation as (a, b, c) for ax + by = c."""
    expression = expression.strip()
    if not 1 <= len(expression) <= 160:
        raise CalculationError("Digite um sistema com até 160 caracteres.")
    texts = [text.strip() for text in expression.split(";")]
    if len(texts) != 2 or not all(texts):
        raise CalculationError("Escreva duas equações separadas por ponto e vírgula.")
    parsed = [read_equation(text) for text in texts]
    tokens = [token for *_, equation_tokens in parsed for token in equation_tokens]
    if "x" not in tokens or "y" not in tokens:
        raise CalculationError("Use x e y no sistema para encontrar a solução.")
    originals = [(left, right) for left, right, _ in parsed]
    equations = []
    for left, right in originals:
        both = add(left, scale(right, -1))
        equations.append((both[1], both[2], -both[0]))
    return texts, originals, equations


def solve_system(expression):
    texts, originals, equations = read_system(expression)
    steps = []
    if any(canonical(text) != canonical(equation_text(*equation)) for text, equation in zip(texts, equations)):
        steps.append(step(
            "Escrever na forma ax + by = c", "; ".join(equation_text(*equation) for equation in equations),
            "Passe os termos com x e y para o lado esquerdo e os números para o direito, em cada equação.",
        ))
    for index, (a, b, c) in enumerate(equations):
        if a == 0 and b == 0 and c != 0:
            steps.append(step(
                "Concluir", f"0 ≠ {display(c)}",
                f"A equação {index + 1} fica 0 = {display(c)}, que nunca é verdadeira, então o sistema não tem solução.",
            ))
            return system_item(texts, IMPOSSIBLE, steps)
    for index, (a, b, c) in enumerate(equations):
        if a == 0 and b == 0:
            steps.append(step(
                "Concluir", "0 = 0",
                f"A equação {index + 1} vale para quaisquer x e y e não restringe nada, então o sistema tem infinitas soluções.",
            ))
            return system_item(texts, INFINITE, steps)
    single = next((i for i, (a, b, _) in enumerate(equations) if (a == 0) != (b == 0)), None)
    if single is not None:
        result, steps = solve_single(steps, equations, originals, single)
    else:
        unit = next(((i, vi) for i in (0, 1) for vi in (0, 1) if abs(equations[i][vi]) == 1), None)
        if unit is not None:
            result, steps = solve_by_substitution(steps, equations, originals, *unit)
        else:
            result, steps = solve_by_elimination(steps, equations, originals)
    return system_item(texts, result, steps)


def system_item(texts, result, steps):
    return {
        "expression": "; ".join(texts), "result": result, "steps": steps,
        "x": None, "angle": None, "kind": "system",
    }
