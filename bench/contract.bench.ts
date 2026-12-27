import { bench, describe } from 'vitest'
import { createContract, ERC20, SimpleContract } from '../src/index.js'

const benchOpts = { time: 200, warmupTime: 50, warmupIterations: 5, throws: true }
const tokenAddress = '0x6B175474E89094C44Da98b954EedeAC495271d0F'
const userAddress = '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266'
const recipientAddress = '0x70997970C51812dc3A010C7d01b50e0d17dc79C8'

const erc20AtAddress = ERC20.withAddress(tokenAddress)

describe('@tevm/contract', () => {
	bench(
		'createContract from humanReadableAbi (ERC20)',
		() => {
			const c = createContract({
				name: 'BenchERC20',
				humanReadableAbi: ERC20.humanReadableAbi,
			})
			if (!c.read.balanceOf) throw new Error('unexpected')
		},
		benchOpts,
	)

	bench(
		'createContract from JSON abi (ERC20)',
		() => {
			const c = createContract({
				name: 'BenchERC20',
				abi: ERC20.abi,
			})
			if (!c.read.balanceOf) throw new Error('unexpected')
		},
		benchOpts,
	)

	bench(
		'ERC20.withAddress(addr)',
		() => {
			const bound = ERC20.withAddress(tokenAddress)
			if (bound.address !== tokenAddress) throw new Error('unexpected')
		},
		benchOpts,
	)

	bench(
		'contract.read.balanceOf(user) action creation',
		() => {
			const action = erc20AtAddress.read.balanceOf(userAddress)
			if (action.functionName !== 'balanceOf') throw new Error('unexpected')
		},
		benchOpts,
	)

	bench(
		'contract.write.transfer(to, amount) action creation',
		() => {
			const action = erc20AtAddress.write.transfer(recipientAddress, 1000n)
			if (action.functionName !== 'transfer') throw new Error('unexpected')
		},
		benchOpts,
	)

	bench(
		'contract.events.Transfer(filter) creation',
		() => {
			const ev = erc20AtAddress.events.Transfer({ fromBlock: 'latest' })
			if (ev.eventName !== 'Transfer') throw new Error('unexpected')
		},
		benchOpts,
	)

	bench(
		'SimpleContract.deploy(42n) action creation',
		() => {
			const d = SimpleContract.deploy(42n)
			if (!d.bytecode) throw new Error('unexpected')
		},
		benchOpts,
	)
})

describe('binding and overload workloads', () => {
	const mixed = createContract({
		humanReadableAbi: [
			'function lookup(uint256 id) view returns (bool)',
			'function lookup(bytes id) pure returns (bool)',
			'function lookup(address owner)',
			'function lookup(bool enabled) payable',
			'error Missing()',
			'error Denied(address owner)',
			'event Changed(address indexed sender)',
		] as const,
	})
	const errors = Array.from({ length: 64 }, (_, i) => `error Failed${i}(uint256 id)`)
	const large = createContract({ humanReadableAbi: ['function touch()', ...errors] })
	const touch = (large.write as { touch: () => { abi: readonly unknown[] } }).touch
	const wide = Array.from({ length: 128 }, (_, i) => `function read${i}() view returns (bytes)`)

	bench(
		'partition a wide ABI with distinct creator names',
		() => {
			const contract = createContract({ humanReadableAbi: wide })
			if (Object.keys(contract.read).length !== wide.length) throw new Error('missing read')
		},
		benchOpts,
	)

	bench(
		'copy a large custom error tail on each write',
		() => {
			if (touch().abi.length !== errors.length + 1) throw new Error('lost errors')
		},
		benchOpts,
	)

	bench(
		'select the read overloads and retain the shared errors',
		() => {
			const action = mixed.read.lookup(42n)
			if (action.abi.length !== 4 || action.abi[0].type !== 'function') throw new Error('invalid read')
		},
		benchOpts,
	)

	bench(
		'rebuild an address-bound contract with a runtime code override',
		() => {
			const action = erc20AtAddress.withCode('0x6000').read.balanceOf(userAddress)
			if (action.to !== tokenAddress || action.code !== '0x6000') throw new Error('missing binding')
		},
		benchOpts,
	)

	bench(
		'rebind a mixed ABI and prepare an indexed filter',
		() => {
			const filter = mixed.withAddress(tokenAddress).events.Changed({ args: { sender: userAddress }, strict: true })
			if (filter.address !== tokenAddress || !filter.strict) throw new Error('invalid filter')
		},
		benchOpts,
	)

	bench(
		'prepare an unbound read for caller-supplied execution defaults',
		() => {
			const merged = { to: tokenAddress, code: '0x00', ...SimpleContract.read.get() }
			if (merged.to !== tokenAddress || merged.code !== '0x00') throw new Error('lost defaults')
		},
		benchOpts,
	)

	bench(
		'create a deployment and separate read for the same artifact',
		() => {
			const { bytecode } = SimpleContract.deploy(0n)
			const call = SimpleContract.withCode(SimpleContract.deployedBytecode).read.get()
			if (call.code === bytecode || call.code !== SimpleContract.deployedBytecode) throw new Error('wrong code')
		},
		benchOpts,
	)
})
