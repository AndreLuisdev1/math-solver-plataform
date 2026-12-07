import unittest

from engine import calculate, CalculationError


class EngineTest(unittest.TestCase):
    def test_precedence_and_steps(self):
        result = calculate("(3 + 5) × 2")
        self.assertEqual(result["result"], "16")
        self.assertEqual([step["equation"] for step in result["steps"]], ["3 + 5 = 8", "8 × 2 = 16"])

    def test_exact_decimal_and_fraction(self):
        self.assertEqual(calculate("0,1 + 0,2")["result"], "0,3")
        self.assertEqual(calculate("1/3 + 1/3")["result"], "2/3")

    def test_powers_and_signs(self):
        for expression, result in [("2^3^2", "512"), ("-2^2", "-4"), ("(-2)^2", "4"), ("2^-3", "0,125")]:
            with self.subTest(expression=expression):
                self.assertEqual(calculate(expression)["result"], result)

    def test_invalid_and_out_of_scope(self):
        for expression in ["1/0", "()", "2(3)", "x+1", "1 2", "2^101", "4^0.5", "0^0", "2**3", "2+" ]:
            with self.subTest(expression=expression), self.assertRaises(CalculationError):
                calculate(expression)
