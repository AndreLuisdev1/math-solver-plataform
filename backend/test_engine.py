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
        for expression in ["1/0", "()", "2(3)", "x+1", "1 2", "sen", "sen 30", "sen()", "tan(90)", "y+1", "pi(2)", "2^101", "4^0.5", "0^0", "2**3", "2+" ]:
            with self.subTest(expression=expression), self.assertRaises(CalculationError):
                calculate(expression)


class TrigonometryAndVariableTest(unittest.TestCase):
    def test_rational_values_are_exact(self):
        for expression, result in [("sen(30)", "0,5"), ("cos(60)", "0,5"), ("tan(45)", "1"), ("sen(90)", "1"),
                                   ("cos(180)", "-1"), ("sen(210)", "-0,5"), ("tan(135)", "-1"), ("sen(0)", "0")]:
            with self.subTest(expression=expression):
                self.assertEqual(calculate(expression)["result"], result)

    def test_sine_step_is_explained(self):
        result = calculate("sen(30) + 1/2")
        self.assertEqual(result["result"], "1")
        self.assertEqual([step["equation"] for step in result["steps"]],
                         ["sen(30°) = 0,5", "1 ÷ 2 = 0,5", "0,5 + 0,5 = 1"])
        self.assertEqual(result["steps"][0]["rule"], "Calcular o seno")
        self.assertIn("O seno de 30° vale 0,5", result["steps"][0]["explanation"])

    def test_irrational_values_are_marked_as_approximate(self):
        result = calculate("sen(45)")
        self.assertEqual(result["result"], "≈ 0,707106781187")
        self.assertEqual(result["steps"][0]["equation"], "sen(45°) ≈ 0,707106781187")
        self.assertIn("aproximação", result["steps"][0]["explanation"])
        self.assertEqual(calculate("sin(45)")["result"], result["result"])
        self.assertEqual(calculate("cos(20)")["result"], "≈ 0,939692620786")

    def test_exact_results_stay_exact_next_to_approximate_ones(self):
        self.assertEqual(calculate("sen(30) * 2")["result"], "1")
        self.assertTrue(calculate("sen(30) + sen(45)")["result"].startswith("≈ "))

    def test_pi_is_an_approximation(self):
        result = calculate("2 * pi")
        self.assertEqual(result["result"], "≈ 6,28318530718")
        self.assertEqual(result["steps"][0]["rule"], "Usar o valor de π")
        self.assertEqual(calculate("π")["result"], "≈ 3,14159265359")

    def test_radians(self):
        self.assertEqual(calculate("sen(0)", angle="rad")["result"], "0")
        result = calculate("cos(0)", angle="rad")
        self.assertEqual(result["result"], "1")
        result = calculate("sen(1)", angle="rad")
        self.assertEqual(result["result"], "≈ 0,841470984808")
        self.assertEqual(result["steps"][0]["equation"], "sen(1 rad) ≈ 0,841470984808")

    def test_angle_expression_and_negative_angle(self):
        self.assertEqual(calculate("sen(20 + 10)")["result"], "0,5")
        self.assertEqual(calculate("sen(-30)")["result"], "-0,5")
        self.assertEqual(calculate("-sen(30)")["result"], "-0,5")
        self.assertEqual(calculate("sen(30)^2")["result"], "0,25")

    def test_variable_needs_a_value(self):
        with self.assertRaisesRegex(CalculationError, "Informe o valor de x"):
            calculate("x + 1")
        result = calculate("x + 1", x="3")
        self.assertEqual(result["result"], "4")
        self.assertEqual([step["equation"] for step in result["steps"]], ["x = 3", "3 + 1 = 4"])
        self.assertEqual(calculate("2 * x", x="-1,5")["result"], "-3")
        self.assertEqual(calculate("sen(x)", x="30")["result"], "0,5")

    def test_invalid_value_of_x_and_angle_unit(self):
        for value in ("abc", "1/2", "--1", "1,2,3"):
            with self.subTest(value=value), self.assertRaisesRegex(CalculationError, "valor de x"):
                calculate("x", x=value)
        with self.assertRaisesRegex(CalculationError, "graus ou radianos"):
            calculate("sen(30)", angle="grad")

    def test_tangent_is_undefined_at_90_degrees(self):
        for expression in ("tan(90)", "tan(270)", "tan(-90)"):
            with self.subTest(expression=expression), self.assertRaisesRegex(CalculationError, "tangente"):
                calculate(expression)

    def test_angle_limit(self):
        with self.assertRaisesRegex(CalculationError, "ângulo"):
            calculate("sen(1000001)")
