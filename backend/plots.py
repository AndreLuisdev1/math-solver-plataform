import math
import re

from engine import SYMBOLS, CalculationError
from systems import equation_text, read_system

TOKEN = re.compile(r"[0-9]+(?:[.,][0-9]+)?|sen|sin|cos|tan|pi|π|x|y|[()+*/^\-=]|[ \t]+")
FUNCTIONS = {"sen": math.sin, "sin": math.sin, "cos": math.cos, "tan": math.tan}
SAMPLES = 800
MAX_BOUND = 1e9
MAX_SPAN = 1e6
MIN_SPAN = 1e-6
CLAMP_HEIGHTS = 50
MAX_POINTS = 20
NAN = float("nan")


class FunctionParser:
    """Turns one side of a plot expression into a function of x. Invalid values become NaN."""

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
        function = self.expression()
        if self.current:
            raise CalculationError("Confira os parênteses e use um operador entre os valores.")
        return function

    def expression(self):
        function = self.term()
        while self.current in ("+", "-"):
            plus = self.take() == "+"
            left, right = function, self.term()
            function = (lambda a, b: lambda x: a(x) + b(x))(left, right) if plus else (lambda a, b: lambda x: a(x) - b(x))(left, right)
        return function

    def term(self):
        function = self.unary()
        while self.current in ("*", "/", "x", "(", "pi", "π") or self.current in FUNCTIONS:
            divide = self.current == "/"
            if self.current in ("*", "/"):
                self.take()
            left, right = function, self.unary()
            function = (lambda a, b: lambda x: divide_values(a(x), b(x)))(left, right) if divide else (lambda a, b: lambda x: a(x) * b(x))(left, right)
        return function

    def unary(self):
        if self.current in ("+", "-"):
            negative = self.take() == "-"
            inner = self.unary()
            return (lambda a: lambda x: -a(x))(inner) if negative else inner
        return self.power()

    def power(self):
        base = self.atom()
        if self.current != "^":
            return base
        self.take()
        exponent = self.unary()
        return lambda x: power_values(base(x), exponent(x))

    def atom(self):
        token = self.take()
        if token == "(":
            inner = self.expression()
            if self.take() != ")":
                raise CalculationError("Feche o parêntese que ficou aberto.")
            return inner
        if token == "x":
            return lambda x: x
        if token in ("pi", "π"):
            return lambda x: math.pi
        if token in FUNCTIONS:
            if self.current != "(":
                name = "sen" if token == "sin" else token
                raise CalculationError(f"Use parênteses depois de {name}, por exemplo {name}(x).")
            self.take()
            inner = self.expression()
            if self.take() != ")":
                raise CalculationError("Feche o parêntese que ficou aberto.")
            function = FUNCTIONS[token]
            return lambda x: apply(function, inner(x))
        if token and token[0].isdigit():
            number = float(token.replace(",", "."))
            return lambda x: number
        raise CalculationError("Era esperado um número, x ou uma expressão entre parênteses.")


def divide_values(a, b):
    return NAN if b == 0 else a / b


def power_values(a, b):
    try:
        return math.pow(a, b)
    except (ValueError, OverflowError):
        return NAN


def apply(function, value):
    try:
        return function(value)
    except (ValueError, OverflowError):
        return NAN


def finite(value):
    return math.isfinite(value)


def number_text(value):
    text = f"{round(value, 6):.6f}".rstrip("0").rstrip(".")
    return "0" if text in ("", "-0") else text.replace(".", ",")


def pretty(tokens):
    parts = []
    for token in tokens:
        parts.append({"*": " × ", "/": " ÷ ", "-": " − ", "+": " + ", "=": " = ", "sin": "sen", "pi": "π"}.get(token, token))
    text = re.sub(r" {2,}", " ", "".join(parts)).strip()
    return re.sub(r"(^|[(^×÷]) ?− ", r"\1−", text)


def split_function(tokens):
    """Return the tokens of f(x) and its title. y = ... and an equation L = R (as L − R) are accepted."""
    if tokens.count("=") > 1:
        raise CalculationError("Use um único sinal de igual na equação.")
    if "=" not in tokens:
        body, title = tokens, pretty(tokens)
    else:
        cut = tokens.index("=")
        left, right = tokens[:cut], tokens[cut + 1:]
        if not left or not right:
            raise CalculationError("Escreva algo dos dois lados do sinal de igual.")
        if left == ["y"]:
            body, title = right, pretty(right)
        elif right == ["y"]:
            body, title = left, pretty(left)
        elif "y" in tokens:
            raise CalculationError("Escreva a função como y = ... ou use uma equação só com x.")
        else:
            body = ["("] + left + [")", "-", "("] + right + [")"]
            tail = "" if right == ["0"] else f" − {pretty(right)}" if len(right) == 1 else f" − ({pretty(right)})"
            title = pretty(left) + tail
    if "y" in body:
        raise CalculationError("Escreva a função como y = ... ou use uma equação só com x.")
    if "x" not in body:
        raise CalculationError("Inclua x para traçar o gráfico.")
    return body, f"y = {title}"


def sample(function, xs):
    values = []
    for x in xs:
        value = function(x)
        values.append(value if finite(value) and abs(value) < 1e12 else NAN)
    return values


def build_segments(xs, ys, y_min, y_max):
    height = y_max - y_min
    low, high = y_min - CLAMP_HEIGHTS * height, y_max + CLAMP_HEIGHTS * height
    segments, current, previous = [], [], None
    for x, y in zip(xs, ys):
        if not finite(y):
            segments.append(current)
            current, previous = [], None
            continue
        if previous is not None and previous * y < 0 and abs(y - previous) > height:
            segments.append(current)
            current = []
        current.append([round(x, 6), round(min(max(y, low), high), 6)])
        previous = y
    segments.append(current)
    return [segment for segment in segments if len(segment) > 1]


def bisect(function, low, high, f_low):
    for _ in range(60):
        middle = (low + high) / 2
        value = function(middle)
        if not finite(value):
            return None
        if value == 0:
            return middle
        if (f_low < 0) == (value < 0):
            low, f_low = middle, value
        else:
            high = middle
    return (low + high) / 2


def smallest(function, low, high):
    for _ in range(100):
        a, b = low + (high - low) / 3, high - (high - low) / 3
        fa, fb = function(a), function(b)
        if not (finite(fa) and finite(fb)):
            return None
        if abs(fa) < abs(fb):
            high = b
        else:
            low = a
    return (low + high) / 2


def find_roots(function, xs, ys):
    roots = []
    for i in range(len(xs) - 1):
        a, b = ys[i], ys[i + 1]
        if not (finite(a) and finite(b)):
            continue
        if a == 0:
            roots.append(xs[i])
        elif a * b < 0:
            root = bisect(function, xs[i], xs[i + 1], a)
            # Across an asymptote the search closes in on the pole, where the value is huge.
            if root is not None and abs(function(root)) <= 1e-6:
                roots.append(root)
    if finite(ys[-1]) and ys[-1] == 0:
        roots.append(xs[-1])
    for i in range(1, len(xs) - 1):
        a, b, c = ys[i - 1], ys[i], ys[i + 1]
        if not (finite(a) and finite(b) and finite(c)) or b == 0:
            continue
        # A local minimum of |f| that does not change sign; ties happen when the root sits between two samples.
        lowest = (abs(b) < abs(a) and abs(b) <= abs(c)) or (abs(b) <= abs(a) and abs(b) < abs(c))
        if a * b >= 0 and b * c >= 0 and lowest:
            root = smallest(function, xs[i - 1], xs[i + 1])
            if root is not None and abs(function(root)) <= 1e-9:
                roots.append(root)
    roots.sort()
    unique = []
    for root in roots:
        if not unique or abs(root - unique[-1]) > 1e-5 * max(1.0, abs(root)):
            unique.append(root)
    return unique[:MAX_POINTS]


def join_labels(items):
    return items[0] if len(items) == 1 else ", ".join(items[:-1]) + " e " + items[-1]


def describe(title, x_min, x_max, roots, intercept, broken):
    text = [f"Gráfico de {title} para x de {number_text(x_min)} a {number_text(x_max)}, com ângulos em radianos."]
    if roots:
        text.append("A curva cruza o eixo x em " + join_labels([f"x = {number_text(r)}" for r in roots[:8]]) + (" e em outros pontos." if len(roots) > 8 else "."))
    else:
        text.append("Não há cruzamento com o eixo x neste trecho.")
    if intercept is not None:
        text.append(f"Cruza o eixo y em y = {number_text(intercept)}.")
    if broken:
        text.append("A linha é interrompida onde a função não existe, como nas assíntotas.")
    return " ".join(text)


def clip_line(a, b, c, x_min, x_max, y_min, y_max):
    """Returns the part of ax + by = c inside the window enlarged by one window on each side, as a segment or None."""
    width, height = x_max - x_min, y_max - y_min
    xlo, xhi, ylo, yhi = x_min - width, x_max + width, y_min - height, y_max + height
    if b == 0:
        x = c / a
        return [[round(x, 6), round(ylo, 6)], [round(x, 6), round(yhi, 6)]] if xlo <= x <= xhi else None
    slope, offset = -a / b, c / b
    if slope == 0:
        return [[round(xlo, 6), round(offset, 6)], [round(xhi, 6), round(offset, 6)]] if ylo <= offset <= yhi else None
    ends = sorted(((ylo - offset) / slope, (yhi - offset) / slope))
    start, end = max(xlo, ends[0]), min(xhi, ends[1])
    if start > end:
        return None
    return [[round(x, 6), round(slope * x + offset, 6)] for x in (start, end)]


def pair_text(x, y):
    first, second = number_text(x), number_text(y)
    return f"({first}{'; ' if ',' in first + second else ', '}{second})"


def describe_system(title, x_min, x_max, y_min, y_max, equations, cross):
    text = [f"Gráfico de {title} para x de {number_text(x_min)} a {number_text(x_max)} e y de {number_text(y_min)} a {number_text(y_max)}."]
    a1, b1, _ = equations[0]
    a2, b2, _ = equations[1]
    if cross is not None:
        (x, y), inside = cross
        text.append(f"As retas se cruzam em {pair_text(x, y)}" + ("." if inside else ", fora desta janela."))
    elif any(a == 0 and b == 0 for a, b, _ in equations):
        text.append("Uma das equações não descreve uma reta.")
    elif a1 * equations[1][2] == a2 * equations[0][2] and b1 * equations[1][2] == b2 * equations[0][2]:
        text.append("As duas equações descrevem a mesma reta.")
    else:
        text.append("As retas são paralelas e não se cruzam.")
    return " ".join(text)


def build_system_plot(expression, x_min, x_max, y_min, y_max):
    _, _, equations = read_system(expression)
    title = " e ".join(equation_text(*equation) for equation in equations)
    segments = []
    for a, b, c in equations:
        if a != 0 or b != 0:
            segment = clip_line(float(a), float(b), float(c), x_min, x_max, y_min, y_max)
            if segment:
                segments.append(segment)
    (a1, b1, c1), (a2, b2, c2) = equations
    determinant = a1 * b2 - a2 * b1
    cross, points = None, []
    if determinant != 0:
        x, y = float((c1 * b2 - c2 * b1) / determinant), float((a1 * c2 - a2 * c1) / determinant)
        inside = x_min <= x <= x_max and y_min <= y <= y_max
        cross = (x, y), inside
        points.append({"kind": "intersection", "x": round(x, 6) + 0.0, "y": round(y, 6) + 0.0, "label": pair_text(x, y)})
    return {
        "title": title, "segments": segments, "points": points, "angle_unit": "rad",
        "description": describe_system(title, x_min, x_max, y_min, y_max, equations, cross),
    }


def build_plot(expression, x_min, x_max, y_min, y_max):
    for low, high in ((x_min, x_max), (y_min, y_max)):
        if not (finite(low) and finite(high)) or max(abs(low), abs(high)) > MAX_BOUND or not MIN_SPAN <= high - low <= MAX_SPAN:
            raise CalculationError("Use uma janela de visualização válida.")
    if ";" in expression:
        return build_system_plot(expression, x_min, x_max, y_min, y_max)
    expression = expression.strip()
    if not 1 <= len(expression) <= 160:
        raise CalculationError("Digite uma expressão com até 160 caracteres.")
    normalized = expression.translate(SYMBOLS)
    matches = TOKEN.findall(normalized)
    if "".join(matches) != normalized:
        raise CalculationError("Use números, x, π, sen, cos, tan, parênteses e os operadores +, −, ×, ÷ e ^.")
    body, title = split_function([token for token in matches if not token.isspace()])
    function = FunctionParser(body).parse()
    xs = [x_min + (x_max - x_min) * i / (SAMPLES - 1) for i in range(SAMPLES)]
    ys = sample(function, xs)
    segments = build_segments(xs, ys, y_min, y_max)
    roots = find_roots(function, xs, ys)
    points = [{"kind": "root", "x": round(root, 6) + 0.0, "y": 0, "label": f"x = {number_text(root)}"} for root in roots]
    intercept = None
    if x_min <= 0 <= x_max:
        value = function(0.0)
        if finite(value) and abs(value) >= 1e-9:
            intercept = value
            points.append({"kind": "intercept", "x": 0, "y": round(value, 6), "label": f"y = {number_text(value)}"})
    return {
        "title": title, "segments": segments, "points": points, "angle_unit": "rad",
        "description": describe(title, x_min, x_max, roots, intercept, len(segments) > 1),
    }
