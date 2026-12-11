import assert from 'node:assert/strict'
import { test } from 'node:test'
import { savedLatex, toEditorLatex, toExpression } from '../src/notation.js'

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
  assert.throws(() => toExpression('x+1'), /Use números, parênteses, frações/)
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
