// Translate MathLive's supported LaTeX subset and preserve fraction grouping.
export function toExpression(latex) {
  if (latex.length > 1024) throw new Error('A expressão é longa demais.')
  const token = /\\(?:left|right|times|cdot|div|frac|sin|cos|tan|pi)(?![a-zA-Z])|[0-9.,()+*/^{}xy=-]|\s+/gy
  const tokens = []
  while (token.lastIndex < latex.length) {
    const match = token.exec(latex)
    if (!match) throw new Error('Use números, parênteses, frações e as operações disponíveis no editor.')
    if (match[0].trim()) tokens.push(match[0])
  }
  let index = 0
  const operators = { '\\times': '*', '\\cdot': '*', '\\div': '/', '\\sin': 'sen', '\\cos': 'cos', '\\tan': 'tan', '\\pi': 'π' }

  function group() {
    if (tokens[index++] !== '{') throw new Error('Complete a fração ou a potência.')
    const expression = read()
    if (!expression || tokens[index++] !== '}') throw new Error('Complete a fração ou a potência.')
    return '(' + expression + ')'
  }

  function read() {
    let result = ''
    while (index < tokens.length && tokens[index] !== '}') {
      const part = tokens[index++]
      if (part === '\\frac') {
        result += '(' + group() + '/' + group() + ')'
      } else if (part === '{') {
        index--
        result += group()
      } else if (part !== '\\left' && part !== '\\right') {
        result += operators[part] ?? part
      }
    }
    return result
  }

  const expression = read()
  if (index !== tokens.length) throw new Error('Confira os agrupamentos da expressão.')
  return expression
}

// Older records only have the arithmetic text accepted by the API.
export function toEditorLatex(expression) {
  const tokens = expression.match(/[0-9]+(?:[.,][0-9]+)?|sen|sin|cos|tan|pi|π|x|y|[()+*/^−×·÷=-]/g) ?? []
  const functions = { sen: '\\sin', sin: '\\sin', cos: '\\cos', tan: '\\tan' }
  const operators = {
    ...functions, '*': '\\times ', '×': '\\times ', '·': '\\cdot ', '/': '\\div ', '÷': '\\div ', '−': '-', pi: '\\pi', 'π': '\\pi',
  }
  let index = 0

  function group() {
    index++
    const content = read()
    index++
    return content
  }

  function exponent() {
    const prefix = tokens[index]
    if (prefix === '-' || prefix === '−' || prefix === '+') {
      index++
      return (operators[prefix] ?? prefix) + exponent()
    }
    let base
    if (prefix === '(') base = group()
    else if (functions[prefix] && tokens[index + 1] === '(') {
      index++
      base = functions[prefix] + '(' + group() + ')'
    } else {
      base = operators[prefix] ?? prefix
      index++
    }
    if (tokens[index] !== '^') return base
    index++
    const operand = prefix === '(' ? '(' + base + ')' : base
    return operand + '^{' + exponent() + '}'
  }

  function closingParenthesis(start) {
    let depth = 1
    for (let end = start + 1; end < tokens.length; end++) {
      if (tokens[end] === '(') depth++
      if (tokens[end] === ')' && --depth === 0) return end
    }
    return tokens.length
  }

  function fraction() {
    // The editor serialized a stacked fraction as ((numerator)/(denominator)).
    if (tokens[index + 1] !== '(') return null
    const division = closingParenthesis(index + 1) + 1
    if (tokens[division] !== '/' || tokens[division + 1] !== '(') return null
    if (tokens[closingParenthesis(division + 1) + 1] !== ')') return null
    index++
    const numerator = group()
    index++
    const denominator = group()
    index++
    return '\\frac{' + numerator + '}{' + denominator + '}'
  }

  function read() {
    let latex = ''
    while (index < tokens.length && tokens[index] !== ')') {
      const token = tokens[index]
      if (token === '(') {
        latex += fraction() ?? ('(' + group() + ')')
        continue
      }
      index++
      latex += token === '^' ? '^{' + exponent() + '}' : (operators[token] ?? token)
    }
    return latex
  }

  return read()
}

// A system stores its equations as "first; second" and their notations joined by this separator.
export const EQUATION_SEPARATOR = String.raw`\\`

export function savedLatex({ expression, latex }) {
  try {
    if (latex && toExpression(latex) === expression) return latex
  } catch {
    // Use the validated arithmetic text when the stored notation cannot be read.
  }
  return toEditorLatex(expression)
}

// One notation per equation of a saved item, so a system gets one editor field for each.
export function savedLatexes({ expression, latex }) {
  const parts = expression.split(';').map(part => part.trim())
  const saved = (latex ?? '').split(EQUATION_SEPARATOR)
  return parts.map((part, index) => savedLatex({ expression: part, latex: saved.length === parts.length ? saved[index] : null }))
}
