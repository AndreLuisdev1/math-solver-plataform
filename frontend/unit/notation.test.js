import assert from 'node:assert/strict'
import { test } from 'node:test'
import { EQUATION_SEPARATOR, savedLatex, savedLatexes, toEditorLatex, toExpression } from '../src/notation.js'

test('converte a notação do editor no texto enviado à API', () => {
  assert.equal(toExpression(String.raw`(3+5)\times 2`), '(3+5)*2')
  assert.equal(toExpression(String.raw`\left(3+5\right)\cdot 2`), '(3+5)*2')
  assert.equal(toExpression(String.raw`8\div 4`), '8/4')
  assert.equal(toExpression(String.raw`\frac{1+2}{4}`), '((1+2)/(4))')
  assert.equal(toExpression('-2^{2}'), '-2^(2)')
  assert.equal(toExpression('0,1+0,2'), '0,1+0,2')
})

test('rejeita notação incompleta, desconhecida ou longa demais', () => {
  assert.throws(() => toExpression(String.raw`\frac{1}{}`), /Complete a fração ou a potência/)
  assert.throws(() => toExpression('2^{'), /Complete a fração ou a potência/)
  assert.throws(() => toExpression(String.raw`\sqrt{4}`), /Use números, parênteses, frações/)
  assert.throws(() => toExpression('z+1'), /Use números, parênteses, frações/)
  assert.throws(() => toExpression('1}'), /Confira os agrupamentos/)
  assert.throws(() => toExpression('1'.repeat(1025)), /longa demais/)
})

test('reconstrói frações, potências e agrupamentos de contas antigas', () => {
  assert.equal(toEditorLatex('(3+5)*2'), String.raw`(3+5)\times 2`)
  assert.equal(toEditorLatex('((1+2)/(4))'), String.raw`\frac{1+2}{4}`)
  assert.equal(toEditorLatex('2^(1+2)'), '2^{1+2}')
  assert.equal(toEditorLatex('-2^(2)'), '-2^{2}')
  assert.equal(toEditorLatex('(1+2)/(4)'), String.raw`(1+2)\div (4)`)
})

test('a notação reconstruída volta ao mesmo texto aritmético', () => {
  for (const expression of ['(3+5)*2', '((1+2)/(4))', '2^(1+2)', '-2^(2)', '1/3+1/3', '0,1+0,2']) {
    assert.equal(toExpression(toEditorLatex(expression)), expression)
  }
})

test('usa o LaTeX salvo só quando ele corresponde à expressão', () => {
  const latex = String.raw`\frac{1+2}{4}`
  assert.equal(savedLatex({ expression: '((1+2)/(4))', latex }), latex)
  assert.equal(savedLatex({ expression: '(3+5)*3', latex: String.raw`(3+5)\times 2` }), String.raw`(3+5)\times 3`)
  assert.equal(savedLatex({ expression: '2^(3)', latex: String.raw`\sqrt{8}` }), '2^{3}')
  assert.equal(savedLatex({ expression: '2+3', latex: null }), '2+3')
})

test('converte x, π e as funções trigonométricas', () => {
  assert.equal(toExpression(String.raw`\sin\left(30\right)+\frac{1}{2}`), 'sen(30)+((1)/(2))')
  assert.equal(toExpression(String.raw`\cos(60)\times 2`), 'cos(60)*2')
  assert.equal(toExpression(String.raw`\tan\left(45\right)`), 'tan(45)')
  assert.equal(toExpression(String.raw`2\times \pi`), '2*π')
  assert.equal(toExpression(String.raw`x^{2}+1`), 'x^(2)+1')
  assert.equal(toExpression(String.raw`\sin\left(x\right)`), 'sen(x)')
})

test('reconstrói x, π e funções de contas antigas', () => {
  assert.equal(toEditorLatex('sen(30)+1'), String.raw`\sin(30)+1`)
  assert.equal(toEditorLatex('2*π'), String.raw`2\times \pi`)
  assert.equal(toEditorLatex('cos(x)^2'), String.raw`\cos(x)^{2}`)
  assert.equal(toEditorLatex('2^sen(30)'), String.raw`2^{\sin(30)}`)
  assert.equal(toEditorLatex('2^π'), String.raw`2^{\pi}`)
  assert.equal(toExpression(toEditorLatex('2^sen(30)')), '2^(sen(30))')
  for (const expression of ['sen(30)+1/2', 'cos(x)^(2)', '2*π', 'tan(45)', 'sen(2*x)', 'x*x']) {
    assert.equal(toExpression(toEditorLatex(expression)), expression)
  }
})

test('mantém o LaTeX salvo com funções quando ele corresponde à expressão', () => {
  const latex = String.raw`\sin\left(30\right)`
  assert.equal(savedLatex({ expression: 'sen(30)', latex }), latex)
  assert.equal(savedLatex({ expression: 'sen(30)', latex: null }), String.raw`\sin(30)`)
})

test('converte equações e reconstrói o sinal de igual', () => {
  assert.equal(toExpression('2x+3=11'), '2x+3=11')
  assert.equal(toExpression('x^2-5x+6=0'), 'x^2-5x+6=0')
  assert.equal(toExpression(String.raw`\frac{x}{2}=3`), '((x)/(2))=3')
  assert.equal(toExpression(String.raw`3\left(x+1\right)=2x+7`), '3(x+1)=2x+7')
  assert.equal(toEditorLatex('2x+3=11'), '2x+3=11')
  assert.equal(toEditorLatex('x^2-5x+6=0'), 'x^{2}-5x+6=0')
  assert.equal(toEditorLatex('3(x+1)=2x+7'), '3(x+1)=2x+7')
  assert.equal(savedLatex({ expression: 'x^2-4=0', latex: null }), 'x^{2}-4=0')
  assert.equal(toExpression(savedLatex({ expression: 'x^2-4=0', latex: null })), 'x^(2)-4=0')
})

test('aceita y para descrever uma função a ser traçada', () => {
  assert.equal(toExpression('y=x^{2}-5x+6'), 'y=x^(2)-5x+6')
  assert.equal(toExpression(String.raw`y=\tan\left(x\right)`), 'y=tan(x)')
})

test('converte y e reconstrói as equações de um sistema salvo', () => {
  assert.equal(toExpression('x+y=5'), 'x+y=5')
  assert.equal(toEditorLatex('x+y=5'), 'x+y=5')
  assert.equal(toEditorLatex('2x-3y=0'), '2x-3y=0')
  assert.equal(toExpression(toEditorLatex('x/2+y=1')), 'x/2+y=1')
})

test('devolve uma notação por equação de um item salvo', () => {
  assert.deepEqual(savedLatexes({ expression: '2x+3=11', latex: '2x+3=11' }), ['2x+3=11'])
  assert.deepEqual(savedLatexes({ expression: '2+3', latex: null }), ['2+3'])
  const latex = String.raw`\frac{x}{2}+y=1` + EQUATION_SEPARATOR + 'x-y=2'
  assert.deepEqual(savedLatexes({ expression: '((x)/(2))+y=1; x-y=2', latex }), [String.raw`\frac{x}{2}+y=1`, 'x-y=2'])
  assert.deepEqual(savedLatexes({ expression: 'x+y=5; x-y=1', latex: null }), ['x+y=5', 'x-y=1'])
  assert.deepEqual(savedLatexes({ expression: 'x+y=5; x-y=1', latex: 'x+y=5' }), ['x+y=5', 'x-y=1'])
})
