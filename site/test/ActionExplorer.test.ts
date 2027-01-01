// @vitest-environment happy-dom
import { createElement } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { expect, it } from 'vitest'
import { ActionExplorer } from '../src/components/ActionExplorer.js'

const holder = "'0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045'"
const spender = "'0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D'"
const dai = "'0x6B175474E89094C44Da98b954EedeAC495271d0F'"

const examples = [
	{ group: 'read', name: 'balanceOf', inputs: 'address account', args: holder },
	{ group: 'read', name: 'totalSupply', inputs: '', args: '' },
	{ group: 'read', name: 'allowance', inputs: 'address owner, address spender', args: `${holder}, ${spender}` },
	{
		group: 'write',
		name: 'transfer',
		inputs: 'address to, uint256 amount',
		args: `${spender}, 1000000000000000000n`,
	},
	{
		group: 'write',
		name: 'approve',
		inputs: 'address spender, uint256 amount',
		args: `${spender}, 2000000000000000000n`,
	},
	{
		group: 'events',
		name: 'Transfer',
		inputs: 'address indexed from, address indexed to, uint256 value',
		args: `fromBlock: 'latest', args: { from: ${holder} }`,
	},
	{
		group: 'events',
		name: 'Approval',
		inputs: 'address indexed owner, address indexed spender, uint256 value',
		args: "fromBlock: 'latest'",
	},
	{ group: 'deploy', name: 'deploy', args: '' },
] as const

type Example = (typeof examples)[number]

const consumers = {
	read: ['client.tevmContract(action)', 'viem readContract', 'wagmi useReadContract'],
	write: ['client.tevmContract(action)', 'viem writeContract', 'wagmi useWriteContract'],
	events: ['client.getContractEvents(filter)', 'viem getContractEvents', 'wagmi useWatchContractEvent'],
	deploy: ['client.tevmDeploy(action)', 'viem deployContract', 'wagmi useDeployContract'],
}

function checkResult(result: string, example: Example) {
	const { group, name, args } = example
	if (group === 'deploy') {
		expect(result).toMatch(/^\{ bytecode: '0x[0-9a-f]+…', abi: \/\* full DAI JSON ABI \*\/ \}$/)
		return
	}

	expect(result).toContain(`address: ${dai}`)
	expect(result).toContain(`abi: [ { type: '${group === 'events' ? 'event' : 'function'}', name: '${name}'`)
	// The displayed JSON ABI and signature must describe the same ordered parameters.
	const inputs = example.inputs
		.split(', ')
		.filter(Boolean)
		.map((input) => {
			const [type, nameOrModifier, indexedName] = input.split(' ')
			const indexed = group === 'events' ? `, indexed: ${nameOrModifier === 'indexed'}` : ''
			return `{ name: '${indexedName ?? nameOrModifier}', type: '${type}'${indexed} }`
		})
	expect(result).toContain(inputs.length ? `inputs: [ ${inputs.join(', ')} ]` : 'inputs: []')
	const signature = `${name}(${example.inputs})`
	if (group === 'events') {
		expect(result).toContain(`eventName: '${name}'`)
		expect(result).toContain(`humanReadableAbi: [ 'event ${signature}' ]`)
		expect(result).toContain(args)
		expect(result).not.toContain('to:')
		expect(result).not.toContain('functionName:')
	} else {
		const returns = group === 'read' ? 'view returns (uint256)' : 'returns (bool)'
		expect(result).toContain(`outputs: [ { name: '', type: '${group === 'read' ? 'uint256' : 'bool'}' } ]`)
		expect(result).toContain(`humanReadableAbi: [ 'function ${signature} ${returns}' ]`)
		expect(result).toContain(`functionName: '${name}'`)
		expect(result).toContain(`to: ${dai}`)
		expect(result).toContain(`stateMutability: '${group === 'read' ? 'view' : 'nonpayable'}'`)
		if (args) expect(result).toContain(`args: [ ${args} ]`)
	}
	if (name === 'Approval' || name === 'totalSupply') expect(result).not.toContain('args:')
}

function checkPane(host: HTMLElement, example: Example) {
	const { group, name, args } = example
	const method = group === 'deploy' ? name : `${group}.${name}`
	const params = group === 'events' ? `{ ${args} }` : args
	expect(host.querySelector('[aria-live="polite"]')?.textContent).toBe(`DAI.${method}(${params})`)
	expect(Array.from(host.querySelectorAll('.tevm-chip'), (chip) => chip.textContent)).toEqual(consumers[group])
	checkResult(host.querySelector('pre')?.textContent?.replace(/\s+/g, ' ') ?? '', example)
}

// Each destination must replace every previous selection, including itself.
it.each(examples)('shows the $name action after any of the eight methods', (destination) => {
	const host = document.createElement('div')
	const root = createRoot(host)

	function checkPressed(name: string) {
		const pressed = host.querySelectorAll('button[aria-pressed="true"]')
		expect(Array.from(pressed, (item) => item.textContent)).toEqual([name])
	}

	function select({ group, name }: Example) {
		const buttons = host.querySelectorAll(`[role="group"][aria-label="DAI.${group}"] button`)
		const button = Array.from(buttons).find((item) => item.textContent === name)
		if (!(button instanceof HTMLButtonElement)) throw new Error(`Missing ${group} button for ${name}`)
		flushSync(() => button.click())
		checkPressed(name)
	}

	try {
		flushSync(() => root.render(createElement(ActionExplorer)))
		expect(host.querySelectorAll('button')).toHaveLength(examples.length)
		checkPressed('balanceOf')
		checkPane(host, examples[0])
		for (const previous of examples) {
			select(previous)
			select(destination)
			checkPane(host, destination)
		}
	} finally {
		root.unmount()
	}
})
