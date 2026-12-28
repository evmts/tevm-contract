import assert from 'node:assert/strict'
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { build } from 'tsup'
import { AdvancedContract, ERC20, ERC721, ErrorContract, SimpleContract } from '../dist/index.js'

const packageEntry = fileURLToPath(new URL('../dist/index.js', import.meta.url))

/** Bundles a consumer that uses a single export of the built package. */
async function bundle(name) {
	const directory = await mkdtemp(join(tmpdir(), 'tevm-contract-'))
	try {
		const consumer = join(directory, 'consumer.js')
		const outDir = join(directory, 'out')
		await writeFile(consumer, `export { ${name} } from ${JSON.stringify(packageEntry)}\n`)
		await build({ config: false, entry: { consumer }, outDir, format: ['esm'], minify: true, silent: true })
		const files = await readdir(outDir)
		assert.equal(files.length, 1)
		return await readFile(join(outDir, files[0]), 'utf8')
	} finally {
		await rm(directory, { recursive: true, force: true })
	}
}

test('unused prebuilt contracts are removed from consumer bundles', async () => {
	const output = await bundle('createContract')
	for (const contract of [AdvancedContract, ERC20, ERC721, ErrorContract, SimpleContract]) {
		assert.equal(output.includes(contract.bytecode), false, contract.name)
	}
})

test('a used prebuilt contract keeps its bytecode', async () => {
	const output = await bundle('AdvancedContract')
	assert.equal(output.includes(AdvancedContract.bytecode), true)
	assert.equal(output.includes(SimpleContract.bytecode), false)
})
