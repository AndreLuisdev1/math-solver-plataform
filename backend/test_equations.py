import unittest

from engine import CalculationError
from equations import solve_equation


def equations(result):
    return [step["equation"] for step in result["steps"]]


def rules(result):
    return [step["rule"] for step in result["steps"]]


class LinearEquationTest(unittest.TestCase):
    def test_two_steps_and_check(self):
        result = solve_equation("2x + 3 = 11")
        self.assertEqual(result["result"], "x = 4")
        self.assertEqual(result["kind"], "equation")
        self.assertEqual(rules(result), ["Isolar o termo com x", "Dividir pelo coeficiente", "Conferir a solução"])
        self.assertEqual(equations(result), ["2x = 8", "x = 4", "11 = 11"])
        self.assertIn("Subtraia 3 dos dois lados", result["steps"][0]["explanation"])
        self.assertIn("11 − 3 = 8", result["steps"][0]["explanation"])
        self.assertIn("Divida os dois lados por 2", result["steps"][1]["explanation"])

    def test_negative_constant_is_added_to_both_sides(self):
        result = solve_equation("x - 5 = 2")
        self.assertEqual(result["result"], "x = 7")
        self.assertEqual(equations(result), ["x = 7", "2 = 2"])
        self.assertIn("Some 5 aos dois lados", result["steps"][0]["explanation"])

    def test_x_on_both_sides_and_parentheses(self):
        result = solve_equation("3(x + 1) = 2x + 7")
        self.assertEqual(result["result"], "x = 4")
        self.assertEqual(rules(result), ["Simplificar os lados", "Juntar os termos com x", "Isolar o termo com x", "Conferir a solução"])
        self.assertEqual(equations(result), ["3x + 3 = 2x + 7", "x + 3 = 7", "x = 4", "15 = 15"])
        self.assertIn("Subtraia 2x dos dois lados", result["steps"][1]["explanation"])

    def test_adds_a_negative_term_with_x(self):
        result = solve_equation("x = 10 - 4x")
        self.assertEqual(result["result"], "x = 2")
        self.assertEqual(result["steps"][0]["rule"], "Simplificar os lados")
        self.assertIn("Some 4x aos dois lados", result["steps"][1]["explanation"])

    def test_fractions_decimals_and_negative_coefficient(self):
        self.assertEqual(solve_equation("x/2 = 3")["result"], "x = 6")
        self.assertEqual(solve_equation("0,5x = 3")["result"], "x = 6")
        self.assertEqual(solve_equation("-x = 5")["result"], "x = -5")
        self.assertEqual(solve_equation("3x = 1")["result"], "x = 1/3")
        self.assertEqual(solve_equation("((x)/(2)) + 1 = 4")["result"], "x = 6")

    def test_symbols_of_the_editor(self):
        self.assertEqual(solve_equation("2 × x − 3 = 1")["result"], "x = 2")
        self.assertEqual(solve_equation("x ÷ 2 = 4")["result"], "x = 8")

    def test_no_solution_and_every_number(self):
        result = solve_equation("x + 1 = x + 2")
        self.assertEqual(result["result"], "Sem solução")
        self.assertEqual(result["steps"][-1]["equation"], "1 ≠ 2")
        self.assertIn("nunca ficam iguais", result["steps"][-1]["explanation"])
        result = solve_equation("2(x + 1) = 2x + 2")
        self.assertEqual(result["result"], "Qualquer número real")
        self.assertEqual(result["steps"][-1]["equation"], "2 = 2")

    def test_squares_that_cancel_leave_a_first_degree_equation(self):
        result = solve_equation("x^2 + x = x^2 + 3")
        self.assertEqual(result["result"], "x = 3")
        self.assertEqual(result["steps"][0]["rule"], "Levar tudo para um lado")
        self.assertEqual(result["steps"][0]["equation"], "x − 3 = 0")


class QuadraticEquationTest(unittest.TestCase):
    def test_two_rational_roots(self):
        result = solve_equation("x^2 - 5x + 6 = 0")
        self.assertEqual(result["result"], "x = 2 ou x = 3")
        self.assertEqual(rules(result), [
            "Identificar os coeficientes", "Calcular o discriminante", "Calcular a raiz do discriminante",
            "Aplicar a fórmula de Bhaskara", "Aplicar a fórmula de Bhaskara", "Conferir a solução",
        ])
        self.assertEqual(equations(result), [
            "a = 1, b = -5, c = 6",
            "Δ = (-5)² − 4 × 1 × 6 = 1",
            "√1 = 1",
            "x₁ = (5 + 1) ÷ (2 × 1) = 3",
            "x₂ = (5 − 1) ÷ (2 × 1) = 2",
            "x = 3: 0 = 0; x = 2: 0 = 0",
        ])

    def test_moves_everything_to_one_side(self):
        result = solve_equation("x^2 = 4 - 3x")
        self.assertEqual(result["result"], "x = -4 ou x = 1")
        self.assertEqual(result["steps"][0]["rule"], "Levar tudo para um lado")
        self.assertEqual(result["steps"][0]["equation"], "x² + 3x − 4 = 0")

    def test_single_root(self):
        result = solve_equation("x^2 - 4x + 4 = 0")
        self.assertEqual(result["result"], "x = 2")
        self.assertEqual(equations(result)[2], "x = 4 ÷ (2 × 1) = 2")
        self.assertIn("Δ = 0", result["steps"][2]["explanation"])

    def test_no_real_solution(self):
        result = solve_equation("x^2 + 4 = 0")
        self.assertEqual(result["result"], "Sem solução real")
        self.assertEqual(result["steps"][-1]["equation"], "Δ < 0")

    def test_irrational_roots_are_approximate(self):
        result = solve_equation("x^2 - 2 = 0")
        self.assertEqual(result["result"], "x ≈ -1,414213562373 ou x ≈ 1,414213562373")
        self.assertIn("√8 ≈ 2,828427124746", equations(result))
        self.assertNotIn("Conferir a solução", rules(result))

    def test_negative_leading_coefficient_and_fractions(self):
        self.assertEqual(solve_equation("-x^2 + 1 = 0")["result"], "x = -1 ou x = 1")
        self.assertEqual(solve_equation("2x^2 - 3x + 1 = 0")["result"], "x = 0,5 ou x = 1")
        self.assertEqual(solve_equation("x * x = 9")["result"], "x = -3 ou x = 3")
        self.assertEqual(solve_equation("(x - 1)^2 = 4")["result"], "x = -1 ou x = 3")
        self.assertEqual(solve_equation("(x + 1)(x - 1) = 0")["result"], "x = -1 ou x = 1")


class InvalidEquationTest(unittest.TestCase):
    def test_messages(self):
        for expression, message in [
            ("x^3 = 8", "até o 2º grau"),
            ("x*x*x = 8", "até o 2º grau"),
            ("2 = 3", "Inclua x"),
            ("x + 1 =", "dos dois lados"),
            ("= 2", "dos dois lados"),
            ("x = = 2", "único sinal de igual"),
            ("1/x = 2", "expressões com x"),
            ("x / 0 = 2", "Divisão por zero"),
            ("sen(x) = 0", "ainda não aceitam"),
            ("x + pi = 3", "ainda não aceitam"),
            ("2x3 = 1", "operador"),
            ("x^0,5 = 2", "expoentes inteiros"),
            ("x^x = 2", "expoentes inteiros"),
            ("(x + 1 = 2", "parêntese"),
            ("y + 1 = 2", "Use números, x"),
            ("1" * 161 + "x = 1", "até 160 caracteres"),
        ]:
            with self.subTest(expression=expression), self.assertRaisesRegex(CalculationError, message):
                solve_equation(expression)


if __name__ == "__main__":
    unittest.main()
