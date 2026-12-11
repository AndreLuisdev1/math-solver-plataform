import math
import time
import unittest

from engine import CalculationError
from plots import build_plot

WINDOW = dict(x_min=-10, x_max=10, y_min=-10, y_max=10)


def plot(expression, **window):
    return build_plot(expression, **{**WINDOW, **window})


def labels(result, kind):
    return [point["label"] for point in result["points"] if point["kind"] == kind]


class SystemPlotTest(unittest.TestCase):
    def test_two_lines_cross_where_the_system_is_solved(self):
        result = plot("x+y=5; x-y=1", y_min=-7, y_max=7)
        self.assertEqual(result["title"], "x + y = 5 e x − y = 1")
        self.assertEqual(len(result["segments"]), 2)
        self.assertEqual(result["points"], [{"kind": "intersection", "x": 3.0, "y": 2.0, "label": "(3, 2)"}])
        self.assertIn("As retas se cruzam em (3, 2).", result["description"])
        for segment in result["segments"]:
            (x1, y1), (x2, y2) = segment
            self.assertAlmostEqual((y2 - y1) / (x2 - x1), 1 if segment is result["segments"][1] else -1)

    def test_vertical_and_horizontal_lines(self):
        result = plot("x=3; y=2")
        self.assertEqual(result["segments"][0][0][0], 3.0)
        self.assertEqual(result["segments"][1][0][1], 2.0)
        self.assertEqual(labels(result, "intersection"), ["(3, 2)"])

    def test_parallel_and_coincident_lines_have_no_cross(self):
        result = plot("x+y=1; x+y=2")
        self.assertEqual(result["points"], [])
        self.assertIn("paralelas", result["description"])
        self.assertIn("mesma reta", plot("2x+2y=2; x+y=1")["description"])

    def test_a_cross_outside_the_window_is_described(self):
        result = plot("x+y=100; x-y=1")
        self.assertEqual(labels(result, "intersection"), ["(50,5; 49,5)"])
        self.assertIn("fora desta janela", result["description"])

    def test_a_line_outside_the_window_has_no_segment(self):
        self.assertEqual(len(plot("x+0y=500; y=2")["segments"]), 1)

    def test_invalid_system_uses_the_system_messages(self):
        with self.assertRaisesRegex(CalculationError, "duas equações"):
            plot("x+y=5; x-y=1; x=0")
        with self.assertRaisesRegex(CalculationError, "Use x e y"):
            plot("x=1; x=2")


class PlotTest(unittest.TestCase):
    def test_parabola_crosses_the_axis_at_the_roots_of_the_equation(self):
        result = plot("x^2-5x+6")
        self.assertEqual(result["title"], "y = x^2 − 5x + 6")
        self.assertEqual(labels(result, "root"), ["x = 2", "x = 3"])
        self.assertEqual(labels(result, "intercept"), ["y = 6"])
        self.assertEqual(len(result["segments"]), 1)
        self.assertIn("cruza o eixo x em x = 2 e x = 3", result["description"])
        self.assertIn("eixo y em y = 6", result["description"])
        self.assertEqual(result["angle_unit"], "rad")

    def test_cubic_roots_match_the_equation_solver(self):
        result = plot("x^3-6x^2+11x-6")
        self.assertEqual(labels(result, "root"), ["x = 1", "x = 2", "x = 3"])
        self.assertEqual(labels(result, "intercept"), ["y = -6"])
        self.assertEqual(labels(plot("x^3 = 2", y_min=-5, y_max=5), "root"), ["x = 1,259921"])

    def test_same_curve_as_function_and_as_equation(self):
        base = plot("x^2-5x+6")
        for expression in ("y = x^2-5x+6", "x^2-5x+6 = 0", "x^2 - 5x = -6"):
            with self.subTest(expression=expression):
                result = plot(expression)
                self.assertEqual(result["segments"], base["segments"])
                self.assertEqual(labels(result, "root"), ["x = 2", "x = 3"])
        self.assertEqual(plot("y = x^2-5x+6")["title"], "y = x^2 − 5x + 6")
        self.assertEqual(plot("x^2 = 4")["title"], "y = x^2 − 4")
        self.assertEqual(labels(plot("x^2 = 4"), "root"), ["x = -2", "x = 2"])
        self.assertEqual(plot("x^2 = x + 2")["title"], "y = x^2 − (x + 2)")

    def test_tangent_breaks_the_line_at_every_asymptote(self):
        result = plot("tan(x)")
        poles = [k * math.pi + math.pi / 2 for k in range(-3, 3)]
        self.assertEqual(len(result["segments"]), 7)
        for segment in result["segments"]:
            first, last = segment[0][0], segment[-1][0]
            for pole in poles:
                self.assertFalse(first < pole < last, (first, last, pole))
        self.assertEqual(labels(result, "root"), [
            "x = -9,424778", "x = -6,283185", "x = -3,141593", "x = 0", "x = 3,141593", "x = 6,283185", "x = 9,424778"])
        self.assertIn("interrompida", result["description"])

    def test_reciprocal_has_two_branches_and_no_intercept(self):
        result = plot("1/x")
        self.assertEqual(len(result["segments"]), 2)
        self.assertEqual(result["points"], [])
        self.assertIn("Não há cruzamento com o eixo x", result["description"])

    def test_touching_root_is_found(self):
        self.assertEqual(labels(plot("(x-2)^2"), "root"), ["x = 2"])
        self.assertEqual(labels(plot("x^2"), "root"), ["x = 0"])
        self.assertEqual(labels(plot("x^2+1"), "root"), [])

    def test_sine_and_functions_use_radians(self):
        result = plot("sen(x)")
        self.assertEqual(len(labels(result, "root")), 7)
        self.assertEqual(labels(result, "root")[3], "x = 0")
        self.assertEqual(labels(plot("sin(x)"), "root"), labels(result, "root"))
        peak = max(point[1] for point in result["segments"][0])
        self.assertAlmostEqual(peak, 1, places=2)
        self.assertEqual(labels(plot("cos(x)"), "intercept"), ["y = 1"])

    def test_domain_gaps(self):
        result = plot("x^0,5")
        self.assertEqual(len(result["segments"]), 1)
        self.assertGreaterEqual(result["segments"][0][0][0], 0)

    def test_implicit_multiplication_pi_and_unary_minus(self):
        result = plot("2x+1")
        self.assertEqual(labels(result, "root"), ["x = -0,5"])
        self.assertEqual(labels(result, "intercept"), ["y = 1"])
        self.assertEqual(labels(plot("-x^2+4"), "root"), ["x = -2", "x = 2"])
        self.assertEqual(labels(plot("x-pi"), "root"), ["x = 3,141593"])
        self.assertEqual(labels(plot("2(x-1)(x+3)"), "root"), ["x = -3", "x = 1"])

    def test_symbols_of_the_editor(self):
        self.assertEqual(labels(plot("2 × x − 4"), "root"), ["x = 2"])
        self.assertEqual(labels(plot("x ÷ 2 − 1"), "root"), ["x = 2"])

    def test_values_are_clamped_to_the_window(self):
        result = plot("x^2", x_min=-1000, x_max=1000)
        limit = 50 * 20 + 10
        for segment in result["segments"]:
            for _, y in segment:
                self.assertLessEqual(abs(y), limit)

    def test_window_follows_the_request(self):
        result = plot("x", x_min=5, x_max=6, y_min=5, y_max=6)
        self.assertEqual(result["points"], [])
        xs = [point[0] for segment in result["segments"] for point in segment]
        self.assertEqual((min(xs), max(xs)), (5, 6))

    def test_is_fast_enough_for_interaction(self):
        started = time.perf_counter()
        plot("(x^2-5x+6)*sen(x)/(1+x^2)+tan(x/3)")
        self.assertLess(time.perf_counter() - started, 0.5)

    def test_invalid_expressions(self):
        for expression, message in [
            ("x+", "Era esperado"),
            ("2+3", "Inclua x"),
            ("y = 2", "Inclua x"),
            ("y = x = 2", "único sinal de igual"),
            ("y = x + y", "Escreva a função"),
            ("x = y^2", "Escreva a função"),
            ("sen x", "parênteses"),
            ("a+x", "Use números, x"),
            ("(x+1", "parêntese"),
            ("x " * 90, "até 160 caracteres"),
            ("= x", "dos dois lados"),
        ]:
            with self.subTest(expression=expression), self.assertRaisesRegex(CalculationError, message):
                plot(expression)

    def test_invalid_window(self):
        for window in (dict(x_min=3, x_max=3), dict(x_min=5, x_max=1), dict(y_min=1, y_max=1), dict(x_min=0, x_max=1e7)):
            with self.subTest(window=window), self.assertRaisesRegex(CalculationError, "janela"):
                plot("x", **window)


if __name__ == "__main__":
    unittest.main()
