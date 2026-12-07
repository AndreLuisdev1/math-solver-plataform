import unittest

from engine import calculate, CalculationError


class EngineTest(unittest.TestCase):
    def test_precedence_and_steps(self):
        result = calculate("(3 + 5) × 2")
        self.assertEqual(result["result"], "16")
        self.assertEqual([step["equation"] for step in result["steps"]], ["3 + 5 = 8", "8 × 2 = 16"])
        self.assertIn("primeiro o que está entre parênteses", result["steps"][0]["explanation"])

        result = calculate("3 + 5 × 2")
        self.assertEqual(result["result"], "13")
        self.assertEqual([step["equation"] for step in result["steps"]], ["5 × 2 = 10", "3 + 10 = 13"])
        self.assertIn("antes de somar", result["steps"][0]["explanation"])

    def test_power_and_negation_explanations(self):
        steps = calculate("-2^2")["steps"]
        self.assertEqual([step["equation"] for step in steps], ["2 ^ 2 = 4", "−4 = -4"])
        self.assertIn("Calcule a potência antes", steps[0]["explanation"])
        self.assertIn("depois de calcular a potência", steps[1]["explanation"])

    def test_exact_decimal_and_fraction(self):
        self.assertEqual(calculate("0,1 + 0,2")["result"], "0,3")
        self.assertEqual(calculate("1/3 + 1/3")["result"], "2/3")

    def test_fraction_preserves_numerator_grouping(self):
        result = calculate("((1+2)/(4))")
        self.assertEqual(result["result"], "0,75")
        self.assertEqual(result["steps"], [
            {"rule": "Somar", "equation": "1 + 2 = 3", "explanation": "Resolva primeiro o que está entre parênteses."},
            {"rule": "Dividir", "equation": "3 ÷ 4 = 0,75", "explanation": "Divida antes de somar ou subtrair no mesmo grupo."},
        ])

    def test_expression_length(self):
        expression = "10" + "+1" * 79
        self.assertEqual(calculate(expression)["result"], "89")
        for invalid in ("   ", expression + "0"):
            with self.subTest(invalid=invalid), self.assertRaisesRegex(CalculationError, "até 160 caracteres"):
                calculate(invalid)

    def test_powers_and_signs(self):
        for expression, result in [("2^3^2", "512"), ("-2^2", "-4"), ("(-2)^2", "4"), ("2^-3", "0,125")]:
            with self.subTest(expression=expression):
                self.assertEqual(calculate(expression)["result"], result)

    def test_invalid_and_out_of_scope(self):
        for expression in ["1/0", "()", "2(3)", "x+1", "1 2", "2^101", "4^0.5", "0^0", "2**3", "2+" ]:
            with self.subTest(expression=expression), self.assertRaises(CalculationError):
                calculate(expression)
