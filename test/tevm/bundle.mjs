/**
 * Bundle TEVM 2.0's memory client and its in-repo `packages/contract` copy from a source checkout.
 * TEVM 2.0 is not on npm, so the e2e suite runs the pinned source instead. This script never uses the network.
 *
 * Usage: node test/tevm/bundle.mjs <tevm checkout> [--allow-drift]
 */
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { build } from 'esbuild'

const here = import.meta.dirname
const [checkout, flag] = process.argv.slice(2)
if (!checkout) throw new Error('Usage: node test/tevm/bundle.mjs <tevm checkout> [--allow-drift]')
const root = resolve(checkout)
const { tevm: pin } = JSON.parse(readFileSync(join(here, 'package.json'), 'utf8'))
const source = (path) => join(root, 'packages', path)

const { metafile } = await build({
	absWorkingDir: root,
	entryPoints: {
		'memory-client': source('memory-client/src/index.js'),
		'tevm-contract-copy': source('contract/src/index.ts'),
	},
	alias: {
		'@tevm/actions': source('actions/src/index.js'),
		'@tevm/errors': source('errors/src/index.ts'),
		'@tevm/node': source('node/src/index.js'),
		'@tevm/utils': source('utils/src/index.ts'),
	},
	bundle: true,
	external: ['viem', 'viem/*', 'abitype', '@evmts/zevm', '@evmts/zevm/*', '@noble/*'],
	format: 'esm',
	metafile: true,
	outdir: join(here, 'dist'),
	outExtension: { '.js': '.mjs' },
	platform: 'node',
	// The checkout has no installed @tevm/tsconfig for its tsconfig files to extend.
	tsconfigRaw: {},
})

const hash = createHash('sha256')
for (const file of Object.keys(metafile.inputs).sort()) {
	const content = readFileSync(join(root, file))
	hash.update(`${relative(root, join(root, file))}\0${content.length}\0`).update(content)
}
const sourceDigest = hash.digest('hex')
const { version } = JSON.parse(readFileSync(source('memory-client/package.json'), 'utf8'))
writeFileSync(join(here, 'dist/manifest.json'), `${JSON.stringify({ version, sourceDigest })}\n`)
console.log(`Bundled TEVM ${version}, source digest ${sourceDigest}`)

if ((version !== pin.version || sourceDigest !== pin.sourceDigest) && flag !== '--allow-drift') {
	console.error(`Expected TEVM ${pin.version} at ${pin.commit}, source digest ${pin.sourceDigest}`)
	process.exitCode = 1
}
