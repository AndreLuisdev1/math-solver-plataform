// Translate MathLive's supported LaTeX subset and preserve fraction grouping.
export function toExpression(latex) {
  if (latex.length > 1024) throw new Error('A expressão é longa demais.')
  const token = /\\(?:left|right|times|cdot|div|frac)\b|[0-9.,()+*/^{}-]|\s+/gy
  const tokens = []
  while (token.lastIndex < latex.length) {
    const match = token.exec(latex)
    if (!match) throw new Error('Use números, parênteses, frações e as operações disponíveis no editor.')
    if (match[0].trim()) tokens.push(match[0])
  }
  let index = 0
  const operators = { '\\times': '*', '\\cdot': '*', '\\div': '/' }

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
