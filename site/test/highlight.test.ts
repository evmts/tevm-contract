import { isValidElement } from 'react'
import { describe, expect, it } from 'vitest'
import { highlightTs } from '../src/components/highlight.js'

type Token = [offset: number, style: string, text: string]

function inspect(code: string) {
	let text = ''
	const tokens: Token[] = []
	for (const node of highlightTs(code)) {
		if (typeof node === 'string') {
			text += node
		} else if (isValidElement<{ className: string; children: string }>(node) && node.type === 'span') {
			tokens.push([text.length, node.props.className, node.props.children])
			text += node.props.children
		} else {
			throw new Error('Unexpected highlighter output')
		}
	}
	return { text, tokens }
}

// Only strings and comments can start in this alphabet. Consume escaped pairs
// inside a quote, but commit to a string only if it closes on the same line.
function model(code: string) {
	const tokens: Token[] = []
	let i = 0
	while (i < code.length) {
		if (code.startsWith('//', i)) {
			const newline = code.indexOf('\n', i)
			const end = newline < 0 ? code.length : newline
			tokens.push([i, 'tok-com', code.slice(i, end)])
			i = end
			continue
		}
		const quote = code[i]
		if (quote === "'" || quote === '"') {
			let end = i + 1
			while (end < code.length && code[end] !== '\n' && code[end] !== quote) {
				if (code[end] === '\\' && code[end + 1] !== '\n') end++
				end++
			}
			if (code[end] === quote) {
				tokens.push([i, 'tok-str', code.slice(i, end + 1)])
				i = end + 1
				continue
			}
		}
		i++
	}
	return { text: code + '\n', tokens }
}

describe('highlightTs', () => {
	it('preserves text and matches the line-local quote/comment model for all 9,331 inputs', () => {
		let checked = 0
		function visit(code: string) {
			expect(inspect(code), JSON.stringify(code)).toEqual(model(code))
			checked++
			if (code.length < 5) {
				for (const char of ["'", '"', '\\', '/', '\n', 'x']) visit(code + char)
			}
		}
		visit('')
		expect(checked).toBe(9331)
	})

	it('honors word boundaries and gives keywords priority over calls and properties', () => {
		const code = 'const xconst = await f_2 (0xAf, 1_000, 42n, 0xZZ)\nreturn: { $key : "let //", fn: new() } // 7'
		const { text, tokens } = inspect(code)
		expect(text).toBe(code + '\n')
		expect(tokens.map(([, style, token]) => [style, token])).toEqual([
			['tok-key', 'const'],
			['tok-key', 'await'],
			['tok-fn', 'f_2'],
			['tok-num', '0xAf'],
			['tok-num', '1_000'],
			['tok-key', 'return'],
			['tok-prop', '$key'],
			['tok-str', '"let //"'],
			['tok-prop', 'fn'],
			['tok-key', 'new'],
			['tok-com', '// 7'],
		])
	})
})
