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


class CubicEquationTest(unittest.TestCase):
    def test_three_rational_roots_with_the_steps(self):
        result = solve_equation("x^3 - 6x^2 + 11x - 6 = 0")
        self.assertEqual(result["result"], "x = 1 ou x = 2 ou x = 3")
        self.assertEqual(rules(result), [
            "Identificar os coeficientes", "Listar os candidatos a raiz racional", "Testar os candidatos",
            "Dividir pelo fator da raiz (Briot-Ruffini)", "Calcular o discriminante", "Calcular a raiz do discriminante",
            "Aplicar a fórmula de Bhaskara", "Aplicar a fórmula de Bhaskara", "Conferir a solução",
        ])
        self.assertEqual(equations(result)[:4], [
            "a = 1, b = -6, c = 11, d = -6",
            "±1, ±2, ±3, ±6",
            "P(1) = 0",
            "(x − 1)(x² − 5x + 6) = 0",
        ])
        self.assertIn("-6 + 1 × 1 = -5", result["steps"][3]["explanation"])
        self.assertEqual(equations(result)[-1], "x = 1: 0 = 0; x = 2: 0 = 0; x = 3: 0 = 0")

    def test_only_one_real_root(self):
        result = solve_equation("x^3 - 8 = 0")
        self.assertEqual(result["result"], "x = 2")
        self.assertEqual(equations(result)[3], "(x − 2)(x² + 2x + 4) = 0")
        self.assertEqual(result["steps"][-2]["equation"], "Δ < 0")
        self.assertIn("única solução real", result["steps"][-2]["explanation"])
        self.assertEqual(rules(result)[-1], "Conferir a solução")

    def test_repeated_roots_are_listed_once(self):
        self.assertEqual(solve_equation("x^3 = 0")["result"], "x = 0")
        self.assertEqual(solve_equation("x^3 + 3x^2 + 3x + 1 = 0")["result"], "x = -1")
        self.assertEqual(solve_equation("x^3 - 3x + 2 = 0")["result"], "x = -2 ou x = 1")

    def test_zero_constant_term_factors_out_x(self):
        result = solve_equation("x^3 - 4x = 0")
        self.assertEqual(result["result"], "x = -2 ou x = 0 ou x = 2")
        self.assertEqual(result["steps"][1]["equation"], "x = 0")
        self.assertIn("fator comum", result["steps"][1]["explanation"])

    def test_leading_coefficient_and_fractions(self):
        self.assertEqual(solve_equation("2x^3 - 3x^2 - 3x + 2 = 0")["result"], "x = -1 ou x = 0,5 ou x = 2")
        result = solve_equation("x^3/2 - 3x^2/2 + x = 0")
        self.assertEqual(result["result"], "x = 0 ou x = 1 ou x = 2")
        result = solve_equation("x^3/2 - 4 = 0")
        self.assertEqual(result["result"], "x = 2")
        self.assertIn("Obter coeficientes inteiros", rules(result))
        self.assertIn("x³ − 8 = 0", equations(result))

    def test_moves_everything_to_one_side_and_expands_products(self):
        result = solve_equation("x^3 = 6x^2 - 11x + 6")
        self.assertEqual(result["result"], "x = 1 ou x = 2 ou x = 3")
        self.assertEqual(result["steps"][0]["equation"], "x³ − 6x² + 11x − 6 = 0")
        self.assertEqual(solve_equation("(x - 1)(x - 2)(x - 3) = 0")["result"], "x = 1 ou x = 2 ou x = 3")
        self.assertEqual(solve_equation("x * x * x = 27")["result"], "x = 3")

    def test_irrational_real_root_is_approximate(self):
        result = solve_equation("x^3 - 2 = 0")
        self.assertEqual(result["result"], "x ≈ 1,259921049895")
        self.assertIn("Nenhum candidato zera o polinômio", equations(result))
        self.assertIn("Cardano", result["steps"][-1]["explanation"])
        self.assertNotIn("Conferir a solução", rules(result))

    def test_three_irrational_roots_use_the_trigonometric_method(self):
        result = solve_equation("x^3 - 3x + 1 = 0")
        self.assertEqual(result["result"], "x ≈ -1,879385241572 ou x ≈ 0,347296355334 ou x ≈ 1,532088886238")
        self.assertEqual(equations(result)[-4], "Δ = −(4p³ + 27q²) = 81")
        self.assertIn("trigonométrico", result["steps"][-3]["explanation"])

    def test_numeric_roots_leave_a_tiny_residual(self):
        for expression, coefficients in [
            ("x^3 + x + 1 = 0", (1, 0, 1, 1)),
            ("2x^3 - x^2 - 7x + 1 = 0", (2, -1, -7, 1)),
            ("x^3 - 10x^2 + 29x - 19 = 0", (1, -10, 29, -19)),
        ]:
            a, b, c, d = coefficients
            for part in solve_equation(expression)["result"].split(" ou "):
                x = float(part.split("≈")[1].replace(",", "."))
                with self.subTest(expression=expression, x=x):
                    self.assertAlmostEqual(((a * x + b) * x + c) * x + d, 0, places=9)

    def test_a_cubic_that_cancels_drops_to_a_lower_degree(self):
        result = solve_equation("x^3 + x = x^3 + 2")
        self.assertEqual(result["result"], "x = 2")
        self.assertEqual(result["steps"][0]["rule"], "Levar tudo para um lado")
        self.assertEqual(solve_equation("x^3 = x^3 + x^2 - 4")["result"], "x = -2 ou x = 2")

    def test_huge_coefficients_skip_the_rational_search(self):
        result = solve_equation("1000001x^3 + x + 1 = 0")
        self.assertIn("Coeficientes grandes", equations(result))
        self.assertTrue(result["result"].startswith("x ≈ "))


class InvalidEquationTest(unittest.TestCase):
    def test_messages(self):
        for expression, message in [
            ("x^4 = 16", "até o 3º grau"),
            ("x*x*x*x = 16", "até o 3º grau"),
            ("(x^2)^2 = 16", "até o 3º grau"),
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
