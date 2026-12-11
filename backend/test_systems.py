import unittest

from engine import CalculationError
from systems import solve_system


def equations(result):
    return [step["equation"] for step in result["steps"]]


def rules(result):
    return [step["rule"] for step in result["steps"]]


class SubstitutionTest(unittest.TestCase):
    def test_unit_coefficient_isolates_a_variable(self):
        result = solve_system("x + y = 5; x - y = 1")
        self.assertEqual(result["result"], "x = 3 e y = 2")
        self.assertEqual(result["kind"], "system")
        self.assertEqual(result["expression"], "x + y = 5; x - y = 1")
        self.assertEqual(rules(result), [
            "Isolar x", "Substituir na outra equação", "Simplificar a equação",
            "Dividir pelo coeficiente", "Calcular x", "Conferir a solução",
        ])
        self.assertEqual(equations(result), [
            "x = 5 − y", "(5 − y) − y = 1", "-2y = -4", "y = 2", "x = 3", "5 = 5; 1 = 1",
        ])
        self.assertIn("Na equação 1, x tem coeficiente 1", result["steps"][0]["explanation"])

    def test_isolates_a_variable_of_the_second_equation(self):
        result = solve_system("2x + 3y = 12; x - y = 1")
        self.assertEqual(result["result"], "x = 3 e y = 2")
        self.assertEqual(equations(result)[:2], ["x = 1 + y", "2(1 + y) + 3y = 12"])
        self.assertEqual(equations(result)[2], "5y = 10")

    def test_negative_unit_coefficient(self):
        result = solve_system("-x + 2y = 3; 2x + y = 4")
        self.assertEqual(result["result"], "x = 1 e y = 2")
        self.assertIn("troque o sinal", result["steps"][0]["explanation"])

    def test_rewrites_equations_with_terms_on_both_sides(self):
        result = solve_system("x + 2 = 7 - y; y = x - 1")
        self.assertEqual(result["result"], "x = 3 e y = 2")
        self.assertEqual(result["steps"][0]["rule"], "Escrever na forma ax + by = c")
        self.assertEqual(result["steps"][0]["equation"], "x + y = 5; -x + y = -1")

    def test_fractions_decimals_and_parentheses(self):
        self.assertEqual(solve_system("x/2 + y/3 = 1; x - y = 0")["result"], "x = 1,2 e y = 1,2")
        self.assertEqual(solve_system("3x + 2y = 1; 2x + 5y = 4")["result"], "x = -3/11 e y = 10/11")
        self.assertEqual(solve_system("2(x + y) = 10; x - y = 0,5")["result"], "x = 2,75 e y = 2,25")

    def test_symbols_of_the_editor(self):
        self.assertEqual(solve_system("x + y = 5 ; x − y = 1")["result"], "x = 3 e y = 2")
        self.assertEqual(solve_system("2 × x + y = 4 ; x ÷ 2 − y = 0")["result"], "x = 1,6 e y = 0,8")


class EliminationTest(unittest.TestCase):
    def test_no_unit_coefficient(self):
        result = solve_system("2x + 3y = 13; 3x - 2y = 0")
        self.assertEqual(result["result"], "x = 2 e y = 3")
        self.assertEqual(rules(result), [
            "Igualar os coeficientes de x", "Subtrair as equações", "Dividir pelo coeficiente",
            "Calcular x", "Conferir a solução",
        ])
        self.assertEqual(equations(result), [
            "6x + 9y = 39; 6x − 4y = 0", "13y = 39", "y = 3", "x = (13 − 3 × 3) ÷ 2 = 2", "13 = 13; 0 = 0",
        ])
        self.assertIn("equação 1 por 3 e a equação 2 por 2", result["steps"][0]["explanation"])

    def test_opposite_signs_are_added(self):
        result = solve_system("2x + 3y = 8; -2x + 5y = 0")
        self.assertEqual(result["result"], "x = 2,5 e y = 1")
        self.assertEqual(result["steps"][0]["rule"], "Somar as equações")

    def test_equal_coefficients_need_no_multiplication(self):
        result = solve_system("2x + 3y = 8; 2x + 5y = 12")
        self.assertEqual(result["result"], "x = 1 e y = 2")
        self.assertEqual(rules(result)[0], "Subtrair as equações")


class SpecialCasesTest(unittest.TestCase):
    def test_parallel_lines_have_no_solution(self):
        result = solve_system("x + y = 1; x + y = 2")
        self.assertEqual(result["result"], "Sem solução")
        self.assertEqual(result["steps"][-1]["equation"], "0 ≠ 1")
        self.assertIn("paralelas", result["steps"][-1]["explanation"])
        self.assertEqual(solve_system("2x + 3y = 13; 6x + 9y = 0")["result"], "Sem solução")

    def test_same_line_has_infinite_solutions(self):
        result = solve_system("2x + 2y = 2; x + y = 1")
        self.assertEqual(result["result"], "Infinitas soluções")
        self.assertEqual(result["steps"][-1]["equation"], "0 = 0")
        self.assertIn("mesma reta", result["steps"][-1]["explanation"])
        self.assertEqual(solve_system("2x + 3y = 13; 4x + 6y = 26")["result"], "Infinitas soluções")

    def test_an_equation_with_one_unknown(self):
        result = solve_system("5y = 10; 2x + 3y = 12")
        self.assertEqual(result["result"], "x = 3 e y = 2")
        self.assertEqual(rules(result)[0], "Resolver a equação com uma só incógnita")
        self.assertEqual(equations(result)[:4], ["y = 2", "2x + 3 × 2 = 12", "2x = 6", "x = 3"])
        self.assertEqual(solve_system("x = 3; y = 2")["result"], "x = 3 e y = 2")
        self.assertEqual(solve_system("x = 3; 2x + y = 1")["result"], "x = 3 e y = -5")

    def test_an_equation_that_never_holds_or_always_holds(self):
        result = solve_system("x + y = x + y + 1; x = 1")
        self.assertEqual(result["result"], "Sem solução")
        self.assertIn("A equação 1 fica 0 = 1", result["steps"][-1]["explanation"])
        result = solve_system("x + y = x + y; x = 1")
        self.assertEqual(result["result"], "Infinitas soluções")
        self.assertIn("A equação 1 vale para quaisquer x e y", result["steps"][-1]["explanation"])

    def test_a_single_unknown_leaves_the_other_free_or_contradicts(self):
        self.assertEqual(solve_system("y = 2; 0x + 2y = 4")["result"], "Infinitas soluções")
        self.assertEqual(solve_system("y = 2; 0x + 2y = 5")["result"], "Sem solução")


class InvalidSystemTest(unittest.TestCase):
    def test_messages(self):
        for expression, message in [
            ("x + y = 5", "duas equações"),
            ("x + y = 5; x - y = 1; x = 0", "duas equações"),
            ("x + y = 5;", "duas equações"),
            ("; x + y = 5", "duas equações"),
            ("x + y; x - y = 1", "único sinal de igual"),
            ("x + y = 5 = 6; x - y = 1", "único sinal de igual"),
            ("x + y = ; x - y = 1", "dos dois lados"),
            ("x = 1; x = 2", "Use x e y"),
            ("y = 1; y = 2", "Use x e y"),
            ("x^2 + y = 5; x - y = 1", "1º grau"),
            ("x*y = 5; x - y = 1", "1º grau"),
            ("xy = 5; x - y = 1", "1º grau"),
            ("1/x + y = 5; x - y = 1", "Não dividimos"),
            ("x / 0 + y = 5; x - y = 1", "Divisão por zero"),
            ("sen(x) + y = 5; x - y = 1", "ainda não aceitam"),
            ("x + z = 5; x - y = 1", "Use números, x, y"),
            ("(x + y = 5; x - y = 1", "parêntese"),
            ("x^0,5 + y = 5; x - y = 1", "expoentes inteiros"),
            ("1" * 161 + "x + y = 1; x = 0", "até 160 caracteres"),
        ]:
            with self.subTest(expression=expression), self.assertRaisesRegex(CalculationError, message):
                solve_system(expression)

    def test_exponent_zero_and_one_stay_linear(self):
        self.assertEqual(solve_system("x^1 + y^1 = 5; x^0 + x - y = 2")["result"], "x = 3 e y = 2")


if __name__ == "__main__":
    unittest.main()
